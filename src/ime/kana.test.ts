import { describe, expect, it } from 'vitest'
import { needsKanjiConversion } from './kana'
import { buildTimeline, cueAt, snapshotAt } from '../timeline/build'
import type { Line } from '../types'

describe('needsKanjiConversion', () => {
  it('is true only for kanji surfaces', () => {
    expect(needsKanjiConversion('今日', 'きょう')).toBe(true)
    expect(needsKanjiConversion('桜', 'さくら')).toBe(true)
    expect(needsKanjiConversion('は', 'は')).toBe(false)
    expect(needsKanjiConversion('いい', 'いい')).toBe(false)
    expect(needsKanjiConversion('です', 'です')).toBe(false)
    expect(needsKanjiConversion('テレビ', 'てれび')).toBe(false)
  })
})

describe('buildTimeline kanji highlight', () => {
  const speeds = { typingMs: 10, convertMs: 50, newlineMs: 20, endHoldMs: 0 }

  it('highlights kanji conversion but not hiragana-only words', () => {
    const lines: Line[] = [
      {
        id: 'l1',
        tokens: [
          {
            id: 't1',
            surface: '今日',
            reading: 'きょう',
            romaji: 'kyou',
            kind: 'ime',
            readingManual: false,
            romajiManual: false,
          },
          {
            id: 't2',
            surface: 'は',
            reading: 'は',
            romaji: 'ha',
            kind: 'ime',
            readingManual: false,
            romajiManual: false,
          },
        ],
      },
    ]
    const timeline = buildTimeline(lines, speeds)
    const kinds = timeline.events.flatMap((event) =>
      event.snap.lines.flatMap((line) => line.runs.map((run) => `${run.kind}:${run.text}`)),
    )
    expect(kinds.some((item) => item === 'highlight:今日')).toBe(true)
    expect(kinds.some((item) => item.startsWith('highlight:は'))).toBe(false)

    const midHa = snapshotAt(timeline, 10 * 4 + 50 + 10)
    const haRuns = midHa.lines[0]?.runs ?? []
    expect(haRuns.some((run) => run.kind === 'highlight')).toBe(false)
  })

  it('records token cues in playback order', () => {
    const lines: Line[] = [
      {
        id: 'l1',
        tokens: [
          {
            id: 't1',
            surface: '今日',
            reading: 'きょう',
            romaji: 'kyou',
            kind: 'ime',
            readingManual: false,
            romajiManual: false,
          },
          {
            id: 't2',
            surface: 'は',
            reading: 'は',
            romaji: 'ha',
            kind: 'ime',
            readingManual: false,
            romajiManual: false,
          },
        ],
      },
    ]
    const timeline = buildTimeline(lines, speeds)
    expect(timeline.cues.map((cue) => cue.tokenId)).toEqual(['t1', 't2'])
    expect(timeline.cues[0]?.startMs).toBe(0)
    expect(timeline.cues[1]?.startMs).toBe(timeline.cues[0]?.endMs)
    expect(cueAt(timeline.cues, 0)?.tokenId).toBe('t1')
    expect(cueAt(timeline.cues, timeline.cues[1]!.startMs)?.tokenId).toBe('t2')
  })
})
