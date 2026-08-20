export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function downloadBytes(data: Uint8Array, filename: string, mime: string) {
  const copy = new Uint8Array(data.byteLength)
  copy.set(data)
  downloadBlob(new Blob([copy], { type: mime }), filename)
}

export async function canvasToPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => {
      if (value) resolve(value)
      else reject(new Error('PNG の生成に失敗しました'))
    }, 'image/png')
  })
  return new Uint8Array(await blob.arrayBuffer())
}
