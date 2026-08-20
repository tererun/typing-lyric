import { composeRomajiSteps } from '../ime/composer'
import { needsKanjiConversion } from '../ime/kana'
import type { Line, Settings, Snapshot, TextRun, Timeline, TokenCue } from '../types'

function cloneSnap(snap: Snapshot): Snapshot {
  return {
    activeLine: snap.activeLine,
    lines: snap.lines.map((line) => ({
      runs: line.runs.map((run) => ({ ...run })),
    })),
  }
}

function setLineRuns(snap: Snapshot, lineIndex: number, runs: TextRun[]) {
  const line = snap.lines[lineIndex]
  if (line) line.runs = runs
}

function emptySnapshot(lineCount: number): Snapshot {
  return {
    activeLine: 0,
    lines: Array.from({ length: lineCount }, () => ({ runs: [] })),
  }
}

function wordRuns(committed: string, step?: { kana: string; pending: string }): TextRun[] {
  const runs: TextRun[] = []
  if (committed) runs.push({ text: committed, kind: 'committed' })
  if (!step) return runs
  if (step.kana) runs.push({ text: step.kana, kind: 'kana' })
  if (step.pending) runs.push({ text: step.pending, kind: 'pending' })
  return runs
}

function highlightRuns(committed: string, surface: string): TextRun[] {
  const runs: TextRun[] = []
  if (committed) runs.push({ text: committed, kind: 'committed' })
  if (surface) runs.push({ text: surface, kind: 'highlight' })
  return runs
}

export type SpeedSettings = Pick<
  Settings,
  'typingMs' | 'convertMs' | 'newlineMs' | 'endHoldMs'
>

export function buildTimeline(lines: Line[], speeds: SpeedSettings): Timeline {
  const events: Timeline['events'] = []
  const cues: TokenCue[] = []
  let t = 0
  const snap = emptySnapshot(lines.length)

  const push = () => {
    events.push({ t, snap: cloneSnap(snap) })
  }

  push()

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    snap.activeLine = lineIndex
    const line = lines[lineIndex]
    if (!line) continue
    if (lineIndex > 0) {
      t += speeds.newlineMs
      push()
    }

    let committed = ''

    for (const token of line.tokens) {
      const startMs = t
      const finish = () => {
        cues.push({ tokenId: token.id, startMs, endMs: t })
      }

      if (!token.surface) {
        finish()
        continue
      }

      if (token.kind === 'instant') {
        t += Math.max(16, Math.round(speeds.typingMs * 0.35))
        committed += token.surface
        setLineRuns(snap, lineIndex, [{ text: committed, kind: 'committed' }])
        push()
        finish()
        continue
      }

      if (token.kind === 'raw') {
        let typed = ''
        for (const ch of token.surface) {
          t += speeds.typingMs
          typed += ch
          setLineRuns(snap, lineIndex, wordRuns(committed, { kana: typed, pending: '' }))
          push()
        }
        committed += token.surface
        setLineRuns(snap, lineIndex, [{ text: committed, kind: 'committed' }])
        push()
        finish()
        continue
      }

      const romaji = token.romaji || token.surface
      const steps = composeRomajiSteps(romaji)
      const convertToKanji = needsKanjiConversion(token.surface, token.reading)

      if (steps.length === 0) {
        if (convertToKanji) {
          t += speeds.typingMs
          setLineRuns(snap, lineIndex, highlightRuns(committed, token.surface))
          push()
          t += speeds.convertMs
        } else {
          t += speeds.typingMs
        }
        committed += token.surface
        setLineRuns(snap, lineIndex, [{ text: committed, kind: 'committed' }])
        push()
        finish()
        continue
      }

      for (const [index, step] of steps.entries()) {
        t += speeds.typingMs
        const last = index === steps.length - 1
        if (last && !convertToKanji) {
          committed += token.surface
          setLineRuns(snap, lineIndex, [{ text: committed, kind: 'committed' }])
        } else {
          setLineRuns(snap, lineIndex, wordRuns(committed, step))
        }
        push()
      }

      if (!convertToKanji) {
        finish()
        continue
      }

      t += speeds.typingMs
      setLineRuns(snap, lineIndex, highlightRuns(committed, token.surface))
      push()

      t += speeds.convertMs
      committed += token.surface
      setLineRuns(snap, lineIndex, [{ text: committed, kind: 'committed' }])
      push()
      finish()
    }
  }

  if (speeds.endHoldMs > 0) {
    t += speeds.endHoldMs
    push()
  }

  return { durationMs: t, events, cues }
}

export function cueAt(cues: TokenCue[], timeMs: number): TokenCue | null {
  if (cues.length === 0) return null
  let lo = 0
  let hi = cues.length - 1
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    const cue = cues[mid]
    if (!cue || cue.startMs <= timeMs) lo = mid
    else hi = mid - 1
  }
  const cue = cues[lo]
  if (!cue || cue.startMs > timeMs) return null
  return cue
}

export function snapshotAt(timeline: Timeline, timeMs: number): Snapshot {
  const events = timeline.events
  if (events.length === 0) {
    return { activeLine: 0, lines: [] }
  }
  let lo = 0
  let hi = events.length - 1
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    const event = events[mid]
    if (!event || event.t <= timeMs) lo = mid
    else hi = mid - 1
  }
  return events[lo]?.snap ?? events[0]!.snap
}

export function formatTimecode(ms: number): string {
  const totalSec = Math.max(0, ms) / 1000
  const m = Math.floor(totalSec / 60)
  const s = Math.floor(totalSec % 60)
  const frac = Math.floor((ms % 1000) / 100)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${frac}`
}
