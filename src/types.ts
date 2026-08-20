export type TokenKind = 'ime' | 'raw' | 'instant'

export type Token = {
  id: string
  surface: string
  reading: string
  romaji: string
  kind: TokenKind
  readingManual: boolean
  romajiManual: boolean
}

export type Line = {
  id: string
  tokens: Token[]
}

export type CursorStyle = 'bar' | 'underscore'
export type Align = 'left' | 'center'
export type VerticalAlign = 'top' | 'center'
export type DisplayMode = 'document' | 'currentLine'

export type Settings = {
  width: number
  height: number
  fps: number
  typingMs: number
  convertMs: number
  newlineMs: number
  endHoldMs: number
  fontFamily: string
  fontSize: number
  fontWeight: number
  letterSpacing: number
  lineHeight: number
  paddingX: number
  paddingY: number
  align: Align
  verticalAlign: VerticalAlign
  displayMode: DisplayMode
  textColor: string
  backgroundColor: string
  transparent: boolean
  highlightColor: string
  highlightTextColor: string
  composingColor: string
  pendingColor: string
  composingUnderline: boolean
  cursorEnabled: boolean
  cursorStyle: CursorStyle
  cursorBlink: boolean
  cursorBlinkMs: number
  cursorColor: string
  cursorWidth: number
}

export type RunKind = 'committed' | 'kana' | 'pending' | 'highlight'

export type TextRun = {
  text: string
  kind: RunKind
}

export type LineSnapshot = {
  runs: TextRun[]
}

export type Snapshot = {
  lines: LineSnapshot[]
  activeLine: number
}

export type TimelineEvent = {
  t: number
  snap: Snapshot
}

export type TokenCue = {
  tokenId: string
  startMs: number
  endMs: number
}

export type Timeline = {
  durationMs: number
  events: TimelineEvent[]
  cues: TokenCue[]
}

export type ExportFormat = 'png' | 'apng' | 'mp4' | 'webm' | 'avi' | 'mov'
