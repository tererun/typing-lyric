import { ROMAJI_PREFIXES, ROMAJI_RULES } from './table'

export type FeedResult = {
  produced: string
  buffer: string
}

export type ComposeStep = {
  kana: string
  pending: string
  display: string
}

const MAX_RULE_LEN = [...ROMAJI_RULES.keys()].reduce((max, key) => Math.max(max, key.length), 1)

function longestRule(rest: string): { input: string; output: string; pending: string } | null {
  const max = Math.min(MAX_RULE_LEN, rest.length)
  for (let len = max; len >= 1; len--) {
    const input = rest.slice(0, len)
    const rule = ROMAJI_RULES.get(input)
    if (rule) return { input, output: rule.output, pending: rule.pending }
  }
  return null
}

function isPrefix(value: string): boolean {
  return ROMAJI_PREFIXES.has(value)
}

function isUnstablePrefix(slice: string): boolean {
  const current = ROMAJI_RULES.get(slice)
  if (!current) return true
  for (const [input, rule] of ROMAJI_RULES) {
    if (input.length > slice.length && input.startsWith(slice) && !rule.output.startsWith(current.output)) {
      return true
    }
  }
  return false
}

export function convertRomaji(input: string, flush = false): { kana: string; pending: string } {
  let rest = input
  let kana = ''

  while (rest.length > 0) {
    const best = longestRule(rest)
    if (!best) {
      if (!flush && isPrefix(rest)) {
        return { kana, pending: rest }
      }
      kana += rest[0] ?? ''
      rest = rest.slice(1)
      continue
    }

    const after = rest.slice(best.input.length)
    if (after.length === 0 && !flush && isPrefix(best.input) && isUnstablePrefix(best.input)) {
      return { kana, pending: rest }
    }

    kana += best.output
    const next = best.pending + after
    if (next === rest) {
      kana += rest[0] ?? ''
      rest = rest.slice(1)
      continue
    }
    rest = next
  }

  return { kana, pending: '' }
}

export function feedRomaji(buffer: string, rawChar: string): FeedResult {
  const ch = rawChar.length === 1 && rawChar >= 'A' && rawChar <= 'Z' ? rawChar.toLowerCase() : rawChar
  const converted = convertRomaji(buffer + ch, false)
  return { produced: converted.kana, buffer: converted.pending }
}

export function flushRomaji(buffer: string): FeedResult {
  const converted = convertRomaji(buffer, true)
  return { produced: converted.kana, buffer: converted.pending }
}

export function composeRomajiSteps(romaji: string): ComposeStep[] {
  const chars = [...romaji]
  const steps: ComposeStep[] = []
  for (let i = 1; i <= chars.length; i++) {
    const converted = convertRomaji(chars.slice(0, i).join(''), i === chars.length)
    steps.push({
      kana: converted.kana,
      pending: converted.pending,
      display: converted.kana + converted.pending,
    })
  }
  return steps
}

export class RomajiComposer {
  raw = ''

  input(ch: string) {
    const next = ch.length === 1 && ch >= 'A' && ch <= 'Z' ? ch.toLowerCase() : ch
    this.raw += next
  }

  flush() {
    const converted = convertRomaji(this.raw, true)
    this.raw = converted.kana
  }

  get kana() {
    return convertRomaji(this.raw, false).kana
  }

  get buffer() {
    return convertRomaji(this.raw, false).pending
  }

  get display() {
    const converted = convertRomaji(this.raw, false)
    return converted.kana + converted.pending
  }
}
