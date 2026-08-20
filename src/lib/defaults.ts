import type { Settings } from '../types'

export const SAMPLE_TEXT = `今日はいい天気ですね
桜の花が咲きました`

export const DEFAULT_SETTINGS: Settings = {
  width: 1920,
  height: 1080,
  fps: 30,
  typingMs: 90,
  convertMs: 280,
  newlineMs: 350,
  endHoldMs: 1200,
  fontFamily: 'Hiragino Sans',
  fontSize: 64,
  fontWeight: 500,
  letterSpacing: 0,
  lineHeight: 1.7,
  paddingX: 120,
  paddingY: 120,
  align: 'left',
  verticalAlign: 'center',
  displayMode: 'document',
  textColor: '#ffffff',
  backgroundColor: '#000000',
  transparent: true,
  highlightColor: '#1d4ed8',
  highlightTextColor: '#ffffff',
  composingColor: '#ffffff',
  pendingColor: '#93c5fd',
  composingUnderline: true,
  cursorEnabled: true,
  cursorStyle: 'bar',
  cursorBlink: true,
  cursorBlinkMs: 530,
  cursorColor: '#ffffff',
  cursorWidth: 3,
}

export const FONT_PRESETS = [
  'Hiragino Sans',
  'Hiragino Kaku Gothic ProN',
  'Hiragino Mincho ProN',
  'Yu Gothic',
  'Yu Mincho',
  'Osaka',
  'sans-serif',
  'serif',
  'monospace',
]
