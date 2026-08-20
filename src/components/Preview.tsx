import { useEffect, useRef, type MutableRefObject } from 'react'
import { formatTimecode, snapshotAt } from '../timeline/build'
import { drawFrame, prepareCanvas, waitForFont } from '../render/draw'
import type { Settings, Timeline } from '../types'

type PreviewProps = {
  timeline: Timeline
  settings: Settings
  playing: boolean
  seek: { ms: number; nonce: number }
  clockRef: MutableRefObject<number>
  onPlayingChange: (playing: boolean) => void
  onSeek: (ms: number) => void
}

export function Preview({
  timeline,
  settings,
  playing,
  seek,
  clockRef,
  onPlayingChange,
  onSeek,
}: PreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sliderRef = useRef<HTMLInputElement>(null)
  const displayRef = useRef<HTMLSpanElement>(null)
  const playingRef = useRef(playing)
  const lastStampRef = useRef<number | null>(null)
  const onPlayingChangeRef = useRef(onPlayingChange)
  const onSeekRef = useRef(onSeek)

  playingRef.current = playing
  onPlayingChangeRef.current = onPlayingChange
  onSeekRef.current = onSeek

  useEffect(() => {
    clockRef.current = seek.ms
    lastStampRef.current = null
    if (sliderRef.current) sliderRef.current.value = String(seek.ms)
    if (displayRef.current) {
      displayRef.current.textContent = `${formatTimecode(seek.ms)} / ${formatTimecode(timeline.durationMs)}`
    }
  }, [clockRef, seek.nonce, seek.ms, timeline.durationMs])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let raf = 0
    let cancelled = false

    const syncHud = () => {
      if (sliderRef.current) sliderRef.current.value = String(clockRef.current)
      if (displayRef.current) {
        displayRef.current.textContent = `${formatTimecode(clockRef.current)} / ${formatTimecode(timeline.durationMs)}`
      }
    }

    const render = (now: number) => {
      if (cancelled) return
      if (playingRef.current) {
        if (lastStampRef.current == null) lastStampRef.current = now
        const delta = Math.min(50, Math.max(0, now - lastStampRef.current))
        lastStampRef.current = now
        clockRef.current = Math.min(timeline.durationMs, clockRef.current + delta)
        if (clockRef.current >= timeline.durationMs) {
          clockRef.current = timeline.durationMs
          playingRef.current = false
          onPlayingChangeRef.current(false)
        }
        syncHud()
      } else {
        lastStampRef.current = null
      }

      const ctx = canvas.getContext('2d')
      if (ctx) {
        drawFrame(
          ctx,
          snapshotAt(timeline, clockRef.current),
          settings,
          clockRef.current,
          playingRef.current,
        )
      }
      raf = requestAnimationFrame(render)
    }

    prepareCanvas(canvas, settings, 1)
    raf = requestAnimationFrame(render)
    void waitForFont(settings)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
    }
  }, [clockRef, settings, timeline])

  return (
    <section className="preview">
      <div className="preview-stage">
        <canvas
          ref={canvasRef}
          className={settings.transparent ? 'preview-canvas transparent' : 'preview-canvas'}
        />
      </div>
      <div className="transport">
        <button
          type="button"
          className="icon-btn"
          onClick={() => {
            if (clockRef.current >= timeline.durationMs) onSeek(0)
            onPlayingChange(!playing)
          }}
        >
          {playing ? '一時停止' : '再生'}
        </button>
        <button
          type="button"
          className="icon-btn ghost"
          onClick={() => {
            onPlayingChange(false)
            onSeek(0)
          }}
        >
          停止
        </button>
        <input
          ref={sliderRef}
          type="range"
          min={0}
          max={Math.max(1, timeline.durationMs)}
          defaultValue={0}
          onChange={(event) => {
            onPlayingChange(false)
            onSeek(Number(event.target.value))
          }}
        />
        <span ref={displayRef} className="timecode">
          {formatTimecode(0)} / {formatTimecode(timeline.durationMs)}
        </span>
      </div>
    </section>
  )
}
