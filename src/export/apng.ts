function crcTable(): Uint32Array {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
}

const CRC_TABLE = crcTable()

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ (data[i] ?? 0)) & 0xff]! ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function u32(value: number): Uint8Array {
  return new Uint8Array([(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff])
}

function u16(value: number): Uint8Array {
  return new Uint8Array([(value >>> 8) & 0xff, value & 0xff])
}

function concat(parts: Uint8Array[]): Uint8Array {
  const length = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(length)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type)
  const crcInput = concat([typeBytes, data])
  return concat([u32(data.length), crcInput, u32(crc32(crcInput))])
}

type PngParts = {
  ihdr: Uint8Array
  idats: Uint8Array[]
}

function parsePng(png: Uint8Array): PngParts {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10]
  for (let i = 0; i < 8; i++) {
    if (png[i] !== sig[i]) throw new Error('PNG シグネチャが不正です')
  }
  const idats: Uint8Array[] = []
  let ihdr: Uint8Array | null = null
  let offset = 8
  while (offset + 8 <= png.length) {
    const length = (png[offset]! << 24) | (png[offset + 1]! << 16) | (png[offset + 2]! << 8) | png[offset + 3]!
    const type = String.fromCharCode(png[offset + 4]!, png[offset + 5]!, png[offset + 6]!, png[offset + 7]!)
    const data = png.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') ihdr = data.slice()
    if (type === 'IDAT') idats.push(data.slice())
    offset += 12 + length
    if (type === 'IEND') break
  }
  if (!ihdr || idats.length === 0) throw new Error('PNG チャンクを解析できませんでした')
  return { ihdr, idats }
}

function fcTL(seq: number, width: number, height: number, delayNum: number, delayDen: number): Uint8Array {
  return concat([
    u32(seq),
    u32(width),
    u32(height),
    u32(0),
    u32(0),
    u16(delayNum),
    u16(delayDen),
    new Uint8Array([0, 0]),
  ])
}

export function assembleApng(pngFrames: Uint8Array[], fps: number): Uint8Array {
  if (pngFrames.length === 0) throw new Error('フレームがありません')
  const first = parsePng(pngFrames[0]!)
  const width = (first.ihdr[0]! << 24) | (first.ihdr[1]! << 16) | (first.ihdr[2]! << 8) | first.ihdr[3]!
  const height = (first.ihdr[4]! << 24) | (first.ihdr[5]! << 16) | (first.ihdr[6]! << 8) | first.ihdr[7]!
  const den = Math.max(1, Math.round(fps))

  const out: Uint8Array[] = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', first.ihdr),
    chunk('acTL', concat([u32(pngFrames.length), u32(0)])),
  ]

  let seq = 0
  out.push(chunk('fcTL', fcTL(seq, width, height, 1, den)))
  seq += 1
  for (const idat of first.idats) {
    out.push(chunk('IDAT', idat))
  }

  for (let i = 1; i < pngFrames.length; i++) {
    const parsed = parsePng(pngFrames[i]!)
    out.push(chunk('fcTL', fcTL(seq, width, height, 1, den)))
    seq += 1
    for (const idat of parsed.idats) {
      out.push(chunk('fdAT', concat([u32(seq), idat])))
      seq += 1
    }
  }

  out.push(chunk('IEND', new Uint8Array()))
  return concat(out)
}
