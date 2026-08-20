import type { Settings, Snapshot, TextRun } from '../types'

function fontCss(settings: Settings): string {
  const family = settings.fontFamily.includes(',')
    ? settings.fontFamily
    : `"${settings.fontFamily.replaceAll('"', '')}", "Hiragino Sans", "Hiragino Kaku Gothic ProN", sans-serif`
  return `${settings.fontWeight} ${settings.fontSize}px ${family}`
}

function applyFont(ctx: CanvasRenderingContext2D, settings: Settings) {
  ctx.font = fontCss(settings)
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'
  if ('letterSpacing' in ctx) {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      `${settings.letterSpacing}px`
  }
}

function measureRuns(ctx: CanvasRenderingContext2D, runs: TextRun[]): number {
  return runs.reduce((sum, run) => sum + ctx.measureText(run.text).width, 0)
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function colorFor(run: TextRun, settings: Settings): string {
  if (run.kind === 'highlight') return settings.highlightTextColor
  if (run.kind === 'pending') return settings.pendingColor
  if (run.kind === 'kana') return settings.composingColor
  return settings.textColor
}

function shouldShowCursor(settings: Settings, timeMs: number, playing: boolean): boolean {
  if (!settings.cursorEnabled) return false
  if (!settings.cursorBlink || !playing) return true
  return Math.floor(timeMs / Math.max(80, settings.cursorBlinkMs)) % 2 === 0
}

export function prepareCanvas(canvas: HTMLCanvasElement, settings: Settings, pixelRatio = 1) {
  const w = Math.max(1, Math.round(settings.width))
  const h = Math.max(1, Math.round(settings.height))
  canvas.width = Math.round(w * pixelRatio)
  canvas.height = Math.round(h * pixelRatio)
  canvas.style.removeProperty('width')
  canvas.style.removeProperty('height')
  canvas.style.aspectRatio = `${w} / ${h}`
  const ctx = canvas.getContext('2d', { alpha: true })
  if (!ctx) throw new Error('2D canvas を初期化できませんでした')
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  return ctx
}

export async function waitForFont(settings: Settings): Promise<void> {
  if (!('fonts' in document)) return
  const css = fontCss(settings)
  const timeout = new Promise<void>((resolve) => {
    window.setTimeout(resolve, 1200)
  })
  try {
    await Promise.race([document.fonts.load(css).then(() => undefined), timeout])
  } catch {
    // システムフォント名が load に失敗しても描画は続行する
  }
}

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  snapshot: Snapshot,
  settings: Settings,
  timeMs: number,
  playing = false,
) {
  const width = settings.width
  const height = settings.height
  ctx.save()
  ctx.setTransform(ctx.getTransform())
  ctx.clearRect(0, 0, width, height)

  if (!settings.transparent) {
    ctx.fillStyle = settings.backgroundColor
    ctx.fillRect(0, 0, width, height)
  }

  applyFont(ctx, settings)
  const lineStep = settings.fontSize * settings.lineHeight
  const visible = settings.displayMode === 'currentLine'
    ? snapshot.lines.slice(snapshot.activeLine, snapshot.activeLine + 1)
    : snapshot.lines
  const activeVisibleIndex =
    settings.displayMode === 'currentLine' ? 0 : snapshot.activeLine

  const contentHeight = visible.length * lineStep
  let originY =
    settings.verticalAlign === 'center'
      ? (height - contentHeight) / 2
      : settings.paddingY

  if (originY < settings.paddingY) {
    const activeY = settings.paddingY + activeVisibleIndex * lineStep
    const overflow = contentHeight + settings.paddingY * 2 - height
    originY = settings.paddingY - Math.min(overflow, Math.max(0, activeY - height / 2))
  }

  visible.forEach((line, i) => {
    const y = originY + i * lineStep
    const total = measureRuns(ctx, line.runs)
    let x =
      settings.align === 'center'
        ? (width - total) / 2
        : settings.paddingX

    for (const run of line.runs) {
      const w = ctx.measureText(run.text).width
      if (run.kind === 'highlight') {
        ctx.fillStyle = settings.highlightColor
        roundRect(ctx, x - 6, y - 6, w + 12, settings.fontSize * 1.28, 6)
        ctx.fill()
      }
      ctx.fillStyle = colorFor(run, settings)
      ctx.fillText(run.text, x, y)
      if (
        settings.composingUnderline &&
        (run.kind === 'kana' || run.kind === 'pending')
      ) {
        ctx.strokeStyle = run.kind === 'pending' ? settings.pendingColor : settings.composingColor
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(x, y + settings.fontSize + 6)
        ctx.lineTo(x + w, y + settings.fontSize + 6)
        ctx.stroke()
      }
      x += w
    }

    if (i === activeVisibleIndex && shouldShowCursor(settings, timeMs, playing)) {
      ctx.fillStyle = settings.cursorColor
      if (settings.cursorStyle === 'underscore') {
        const caretW = Math.max(settings.fontSize * 0.55, 14)
        ctx.fillRect(x, y + settings.fontSize + 4, caretW, Math.max(3, settings.cursorWidth))
      } else {
        ctx.fillRect(x, y - 2, settings.cursorWidth, settings.fontSize * 1.2)
      }
    }
  })

  ctx.restore()
}
