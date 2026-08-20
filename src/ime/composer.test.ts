import { describe, expect, it } from 'vitest'
import { composeRomajiSteps } from './composer'
import { hiraganaToRomaji } from './toRomaji'

function finalKana(romaji: string): string {
  return composeRomajiSteps(romaji).at(-1)?.display ?? ''
}

describe('composeRomajiSteps', () => {
  it('converts common words incrementally', () => {
    const steps = composeRomajiSteps('konnichiha').map((step) => step.display)
    expect(steps[0]).toBe('k')
    expect(steps).toContain('こ')
    expect(steps).toContain('こんに')
    expect(steps.at(-1)).toBe('こんにちは')
  })

  it('handles youon, sokuon and n', () => {
    expect(finalKana('toukyou')).toBe('とうきょう')
    expect(finalKana('kyou')).toBe('きょう')
    expect(finalKana('gakkou')).toBe('がっこう')
    expect(finalKana('wo')).toBe('を')
    expect(finalKana('ja')).toBe('じゃ')
    expect(finalKana('naka')).toBe('なか')
    expect(finalKana('shinbun')).toBe('しんぶん')
  })

  it('keeps n pending until it cannot continue', () => {
    const steps = composeRomajiSteps('naka')
    expect(steps[0]?.display).toBe('n')
    expect(steps[1]?.display).toBe('な')
  })
})

describe('hiraganaToRomaji', () => {
  it('uses IME-friendly hepburn', () => {
    expect(hiraganaToRomaji('こんにちは')).toBe('konnichiha')
    expect(hiraganaToRomaji('とうきょう')).toBe('toukyou')
    expect(hiraganaToRomaji('がっこう')).toBe('gakkou')
    expect(hiraganaToRomaji('きょう')).toBe('kyou')
    expect(hiraganaToRomaji('しんぶん')).toBe('shinbun')
    expect(hiraganaToRomaji('んあ')).toBe('nna')
  })

  it('round-trips generated romaji through the composer', () => {
    const words = ['さくら', 'がっこう', 'とうきょう', 'こんにちは', 'きょうは', 'ました']
    for (const word of words) {
      expect(finalKana(hiraganaToRomaji(word))).toBe(word)
    }
  })
})
