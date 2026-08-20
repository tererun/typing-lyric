export type FfmpegStatus = {
  available: boolean
  path: string | null
}

export async function getFfmpegStatus(): Promise<FfmpegStatus> {
  try {
    const res = await fetch('/api/ffmpeg-status')
    if (!res.ok) return { available: false, path: null }
    return (await res.json()) as FfmpegStatus
  } catch {
    return { available: false, path: null }
  }
}

export async function startFfmpegJob(): Promise<string> {
  const start = await fetch('/api/encode/start', { method: 'POST' })
  if (!start.ok) throw new Error('ffmpeg ジョブを開始できませんでした')
  const { id } = (await start.json()) as { id: string }
  return id
}

export async function pushFfmpegFrame(id: string, png: Uint8Array): Promise<void> {
  const res = await fetch(`/api/encode/${id}/frame`, {
    method: 'POST',
    headers: { 'Content-Type': 'image/png' },
    body: png.slice().buffer as ArrayBuffer,
  })
  if (!res.ok) throw new Error('フレーム送信に失敗しました')
}

export async function finishFfmpegJob(
  id: string,
  opts: { format: 'avi' | 'mov' | 'mp4' | 'webm' | 'apng'; fps: number; transparent: boolean },
): Promise<Blob> {
  const params = new URLSearchParams({
    format: opts.format,
    fps: String(opts.fps),
    transparent: opts.transparent ? '1' : '0',
  })
  const finish = await fetch(`/api/encode/${id}/finish?${params}`, { method: 'POST' })
  if (!finish.ok) {
    const err = await finish.json().catch(() => ({ error: finish.statusText }))
    throw new Error((err as { error?: string }).error ?? 'ffmpeg エンコードに失敗しました')
  }
  return await finish.blob()
}
