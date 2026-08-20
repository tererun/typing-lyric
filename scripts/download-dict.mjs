import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const files = [
  'base.dat.gz',
  'check.dat.gz',
  'tid.dat.gz',
  'tid_pos.dat.gz',
  'tid_map.dat.gz',
  'cc.dat.gz',
  'unk.dat.gz',
  'unk_pos.dat.gz',
  'unk_map.dat.gz',
  'unk_char.dat.gz',
  'unk_compat.dat.gz',
  'unk_invoke.dat.gz',
]

const destDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/dict')
const baseUrl = 'https://cdn.jsdelivr.net/gh/takuyaa/kuromoji.js@master/dict/'

fs.mkdirSync(destDir, { recursive: true })

const missing = files.filter((name) => !fs.existsSync(path.join(destDir, name)))
if (missing.length === 0) {
  console.log('kuromoji dict already present')
  process.exit(0)
}

for (const name of missing) {
  const url = baseUrl + name
  process.stdout.write(`download ${name} ... `)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`failed to download ${url}: ${res.status}`)
  const data = Buffer.from(await res.arrayBuffer())
  fs.writeFileSync(path.join(destDir, name), data)
  console.log(`${data.length} bytes`)
}
