import { useEffect, useState } from 'react'
import { zipSync } from 'fflate'
import { assembleApng } from '../export/apng'
import { canvasToPng, downloadBlob, downloadBytes } from '../export/download'
import {
  finishFfmpegJob,
  getFfmpegStatus,
  pushFfmpegFrame,
  startFfmpegJob,
  type FfmpegStatus,
} from '../export/ffmpegClient'
import { exportSettings, forEachExportFrame } from '../export/renderFrames'
import { createMp4Sink, createWebmSink } from '../export/webcodecs'
import type { ExportFormat, Settings, Timeline } from '../types'

type ExportPanelProps = {
  timeline: Timeline
  settings: Settings
}

const FORMAT_LABEL: Record<ExportFormat, string> = {
  png: '連番 PNG（zip）',
  apng: 'APNG（透過可）',
  webm: 'WebM（透過可）',
  mp4: 'MP4（背景あり）',
  avi: '透過 AVI（qtrle / ffmpeg）',
  mov: '透過 MOV（PNG / ffmpeg）',
}

export function ExportPanel({ timeline, settings }: ExportPanelProps) {
  const [format, setFormat] = useState<ExportFormat>('png')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [ffmpeg, setFfmpeg] = useState<FfmpegStatus>({ available: false, path: null })

  useEffect(() => {
    void getFfmpegStatus().then(setFfmpeg)
  }, [])

  const needsFfmpeg = format === 'avi' || format === 'mov'
  const frameCount = Math.max(1, Math.ceil((timeline.durationMs / 1000) * settings.fps))

  async function exportProject() {
    setBusy(true)
    setError('')
    setProgress(0)
    setMessage('描画を開始します...')
    const renderSettings = exportSettings(settings, format === 'mp4' ? 'mp4' : format)

    try {
      if (format === 'png') {
        const files: Record<string, Uint8Array> = {}
        await forEachExportFrame(
          timeline,
          renderSettings,
          async (canvas, index) => {
            files[`frame_${String(index + 1).padStart(6, '0')}.png`] = await canvasToPng(canvas)
          },
          (value) => {
            setProgress(value)
            setMessage('連番 PNG を書き出しています...')
          },
        )
        setMessage('zip を作成しています...')
        const zipped = zipSync(files, { level: 0 })
        downloadBytes(zipped, 'typing-lyric-frames.zip', 'application/zip')
      } else if (format === 'apng' && !ffmpeg.available) {
        const frames: Uint8Array[] = []
        await forEachExportFrame(
          timeline,
          renderSettings,
          async (canvas) => {
            frames.push(await canvasToPng(canvas))
          },
          (value) => {
            setProgress(value * 0.9)
            setMessage('APNG フレームを描画しています...')
          },
        )
        setMessage('APNG を組み立てています...')
        const apng = assembleApng(frames, renderSettings.fps)
        downloadBytes(apng, 'typing-lyric.apng', 'image/apng')
        setProgress(1)
      } else if (ffmpeg.available) {
        const jobId = await startFfmpegJob()
        await forEachExportFrame(
          timeline,
          renderSettings,
          async (canvas, index, total) => {
            await pushFfmpegFrame(jobId, await canvasToPng(canvas))
            setProgress(0.8 * ((index + 1) / total))
            setMessage(`フレーム送信 ${index + 1}/${total}`)
          },
        )
        setMessage('ffmpeg でエンコード中...')
        const blob = await finishFfmpegJob(jobId, {
          format,
          fps: renderSettings.fps,
          transparent: renderSettings.transparent && format !== 'mp4',
        })
        downloadBlob(blob, `typing-lyric.${format}`)
        setProgress(1)
      } else if (format === 'mp4' || format === 'webm') {
        const sink =
          format === 'mp4'
            ? createMp4Sink({
                width: renderSettings.width,
                height: renderSettings.height,
                fps: renderSettings.fps,
              })
            : createWebmSink({
                width: renderSettings.width,
                height: renderSettings.height,
                fps: renderSettings.fps,
                alpha: renderSettings.transparent,
              })
        await forEachExportFrame(
          timeline,
          renderSettings,
          async (canvas, index, total) => {
            sink.encode(canvas)
            setProgress(0.9 * ((index + 1) / total))
            setMessage(`${format.toUpperCase()} をエンコードしています...`)
          },
        )
        const blob = await sink.finish()
        downloadBlob(blob, `typing-lyric.${format}`)
        setProgress(1)
      } else {
        throw new Error(
          'この形式には ffmpeg が必要です。ターミナルで brew install ffmpeg を実行してから npm run dev し直してください。',
        )
      }
      setMessage('書き出しが完了しました')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setMessage('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="export-panel">
      <label>
        形式
        <select value={format} onChange={(e) => setFormat(e.target.value as ExportFormat)}>
          {Object.entries(FORMAT_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <p className="muted">
        約 {frameCount} フレーム / {(timeline.durationMs / 1000).toFixed(1)} 秒
        {settings.transparent && format !== 'mp4'
          ? ' / 背景は透過で書き出します'
          : ' / MP4 は背景色で塗りつぶします'}
      </p>
      <p className={ffmpeg.available ? 'muted' : 'warn'}>
        {ffmpeg.available
          ? `ffmpeg: ${ffmpeg.path}`
          : 'ffmpeg 未検出。透過 AVI / MOV には Homebrew の ffmpeg が必要です。連番 PNG・APNG・MP4・WebM はブラウザだけでも書き出せます。'}
      </p>
      {needsFfmpeg && !ffmpeg.available ? (
        <p className="warn">この形式は今は使えません。先に ffmpeg を入れて npm run dev し直してください。</p>
      ) : null}
      <button
        type="button"
        className="primary"
        disabled={busy || timeline.events.length === 0}
        onClick={() => void exportProject()}
      >
        {busy ? '書き出し中...' : '書き出す'}
      </button>
      {busy || progress > 0 ? (
        <div className="progress">
          <div className="progress-bar" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      ) : null}
      {message ? <p className="muted">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}
    </div>
  )
}
