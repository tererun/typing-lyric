const HIRA_START = 0x3041
const HIRA_END = 0x3096
const KATA_START = 0x30a1
const KATA_END = 0x30f6

export function isHiraganaChar(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0
  return (code >= HIRA_START && code <= HIRA_END) || ch === 'ー' || ch === 'ゔ'
}

export function isKatakanaChar(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0
  return (code >= KATA_START && code <= KATA_END) || ch === 'ー' || ch === 'ヴ'
}

export function katakanaToHiragana(input: string): string {
  let out = ''
  for (const ch of input) {
    const code = ch.codePointAt(0) ?? 0
    if (code >= KATA_START && code <= KATA_END) {
      out += String.fromCodePoint(code - 0x60)
    } else if (ch === 'ヴ') {
      out += 'ゔ'
    } else {
      out += ch
    }
  }
  return out
}

export function isKanaString(input: string): boolean {
  if (!input) return false
  return [...input].every((ch) => isHiraganaChar(ch) || isKatakanaChar(ch) || ch === 'ー' || ch === '・')
}

export function isMostlyAscii(input: string): boolean {
  return /^[\x00-\x7F]+$/.test(input) && /[A-Za-z0-9]/.test(input)
}

const PUNCT_RE = /^[\s\p{P}\p{S}]+$/u

export function isPunctuation(input: string): boolean {
  return PUNCT_RE.test(input)
}

export function needsKanjiConversion(surface: string, reading: string): boolean {
  if (!surface) return false
  if (isKanaString(surface)) return false
  if (reading && katakanaToHiragana(surface) === reading) return false
  return surface !== reading
}
