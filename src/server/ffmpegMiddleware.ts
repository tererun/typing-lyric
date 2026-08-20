import type { IncomingMessage, ServerResponse } from 'node:http'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import type { Connect } from 'vite'

const execFileAsync = promisify(execFile)

type Job = {
  dir: string
  index: number
  created: number
}

const jobs = new Map<string, Job>()
const JOB_TTL_MS = 30 * 60 * 1000

function cleanupJobs() {
  const now = Date.now()
  for (const [id, job] of jobs) {
    if (now - job.created > JOB_TTL_MS) {
      fs.rmSync(job.dir, { recursive: true, force: true })
      jobs.delete(id)
    }
  }
}

export async function resolveFfmpeg(): Promise<string | null> {
  const candidates = [
    process.env.FFMPEG_PATH,
    '/opt/homebrew/bin/ffmpeg',
    '/usr/local/bin/ffmpeg',
    'ffmpeg',
  ].filter((value): value is string => Boolean(value))

  for (const candidate of candidates) {
    try {
      await execFileAsync(candidate, ['-version'], { timeout: 5000 })
      return candidate
    } catch {
      // try next
    }
  }
  return null
}

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk) => chunks.push(chunk as Buffer))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

function buildFfmpegArgs(opts: {
  dir: string
  outFile: string
  format: string
  fps: number
  transparent: boolean
}): string[] {
  const input = ['-y', '-framerate', String(opts.fps), '-i', path.join(opts.dir, 'frame_%06d.png')]
  switch (opts.format) {
    case 'apng':
      return [...input, '-plays', '0', opts.outFile]
    case 'avi':
      return [
        ...input,
        '-c:v',
        'qtrle',
        '-pix_fmt',
        opts.transparent ? 'argb' : 'rgb24',
        opts.outFile,
      ]
    case 'mov':
      return [
        ...input,
        '-c:v',
        'png',
        '-pix_fmt',
        opts.transparent ? 'rgba' : 'rgb24',
        opts.outFile,
      ]
    case 'webm':
      return [
        ...input,
        '-c:v',
        'libvpx-vp9',
        '-pix_fmt',
        opts.transparent ? 'yuva420p' : 'yuv420p',
        '-auto-alt-ref',
        '0',
        '-b:v',
        '0',
        '-crf',
        '30',
        opts.outFile,
      ]
    case 'mp4':
    default:
      return [
        ...input,
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '18',
        '-movflags',
        '+faststart',
        opts.outFile,
      ]
  }
}

function mimeFor(format: string): string {
  switch (format) {
    case 'apng':
      return 'image/apng'
    case 'avi':
      return 'video/x-msvideo'
    case 'mov':
      return 'video/quicktime'
    case 'webm':
      return 'video/webm'
    default:
      return 'video/mp4'
  }
}

export function createFfmpegMiddleware(_rootDir: string): Connect.NextHandleFunction {
  return (req, res, next) => {
    const rawUrl = req.url ?? ''
    if (!rawUrl.startsWith('/api/')) {
      next()
      return
    }

    const url = new URL(rawUrl, 'http://localhost')
    void handle(req, res, url).catch((error) => {
      sendJson(res, 500, { error: error instanceof Error ? error.message : String(error) })
    })
  }
}

async function handle(req: IncomingMessage, res: ServerResponse, url: URL) {
  cleanupJobs()

  if (req.method === 'GET' && url.pathname === '/api/ffmpeg-status') {
    const ffmpeg = await resolveFfmpeg()
    sendJson(res, 200, { available: Boolean(ffmpeg), path: ffmpeg })
    return
  }

  if (req.method === 'POST' && url.pathname === '/api/encode/start') {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `typing-lyric-${id}-`))
    jobs.set(id, { dir, index: 0, created: Date.now() })
    sendJson(res, 200, { id })
    return
  }

  const frameMatch = url.pathname.match(/^\/api\/encode\/([^/]+)\/frame$/)
  if (req.method === 'POST' && frameMatch) {
    const job = jobs.get(frameMatch[1] ?? '')
    if (!job) {
      sendJson(res, 404, { error: 'encode job not found' })
      return
    }
    const body = await readBody(req)
    job.index += 1
    const file = path.join(job.dir, `frame_${String(job.index).padStart(6, '0')}.png`)
    fs.writeFileSync(file, body)
    sendJson(res, 200, { index: job.index })
    return
  }

  const finishMatch = url.pathname.match(/^\/api\/encode\/([^/]+)\/finish$/)
  if (req.method === 'POST' && finishMatch) {
    const id = finishMatch[1] ?? ''
    const job = jobs.get(id)
    if (!job) {
      sendJson(res, 404, { error: 'encode job not found' })
      return
    }
    const ffmpeg = await resolveFfmpeg()
    if (!ffmpeg) {
      sendJson(res, 400, { error: 'ffmpeg が見つかりません。brew install ffmpeg を実行してください。' })
      return
    }
    const format = url.searchParams.get('format') ?? 'mp4'
    const fps = Number(url.searchParams.get('fps') ?? '30')
    const transparent = url.searchParams.get('transparent') === '1'
    const outFile = path.join(job.dir, `out.${format}`)
    const args = buildFfmpegArgs({ dir: job.dir, outFile, format, fps, transparent })
    try {
      await execFileAsync(ffmpeg, args, { timeout: 10 * 60 * 1000, maxBuffer: 16 * 1024 * 1024 })
      const data = fs.readFileSync(outFile)
      res.statusCode = 200
      res.setHeader('Content-Type', mimeFor(format))
      res.setHeader('Content-Disposition', `attachment; filename="typing-lyric.${format}"`)
      res.end(data)
    } finally {
      fs.rmSync(job.dir, { recursive: true, force: true })
      jobs.delete(id)
    }
    return
  }

  sendJson(res, 404, { error: 'not found' })
}
