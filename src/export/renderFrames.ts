import { snapshotAt } from '../timeline/build'
import { drawFrame, prepareCanvas, waitForFont } from '../render/draw'
import type { Settings, Timeline } from '../types'

export async function forEachExportFrame(
  timeline: Timeline,
  settings: Settings,
  onFrame: (canvas: HTMLCanvasElement, index: number, total: number) => Promise<void>,
  onProgress?: (progress: number) => void,
) {
  await waitForFont(settings)
  const canvas = document.createElement('canvas')
  const ctx = prepareCanvas(canvas, settings, 1)
  const total = Math.max(1, Math.ceil((timeline.durationMs / 1000) * settings.fps))

  for (let i = 0; i < total; i++) {
    const timeMs = (i / settings.fps) * 1000
    drawFrame(ctx, snapshotAt(timeline, timeMs), settings, timeMs, true)
    await onFrame(canvas, i, total)
    if (i % 3 === 0) {
      onProgress?.((i + 1) / total)
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
  }
  onProgress?.(1)
}

export function exportSettings(settings: Settings, format: 'mp4' | 'png' | 'apng' | 'webm' | 'avi' | 'mov'): Settings {
  if (format === 'mp4') {
    return { ...settings, transparent: false }
  }
  return settings
}
