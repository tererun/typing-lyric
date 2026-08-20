import type { IpadicFeatures, Tokenizer } from 'kuromoji'
import { composeRomajiSteps } from '../ime/composer'
import { hiraganaToRomaji } from '../ime/toRomaji'
import { isKanaString, isMostlyAscii, isPunctuation, katakanaToHiragana } from '../ime/kana'
import { uid } from '../lib/id'
import type { Line, Token, TokenKind } from '../types'

let tokenizerPromise: Promise<Tokenizer<IpadicFeatures>> | null = null

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms)
    promise.then(
      (value) => {
        window.clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        window.clearTimeout(timer)
        reject(error)
      },
    )
  })
}

function buildTokenizer(): Promise<Tokenizer<IpadicFeatures>> {
  return import('kuromoji').then(
    (mod) =>
      new Promise<Tokenizer<IpadicFeatures>>((resolve, reject) => {
        const kuromoji = (mod.default ?? mod) as typeof import('kuromoji')
        kuromoji.builder({ dicPath: '/kuromoji-dict' }).build((err, tokenizer) => {
          if (err || !tokenizer) {
            reject(err ?? new Error('kuromoji の初期化に失敗しました'))
            return
          }
          resolve(tokenizer)
        })
      }),
  )
}

export function loadTokenizer(): Promise<Tokenizer<IpadicFeatures>> {
  if (!tokenizerPromise) {
    tokenizerPromise = withTimeout(
      buildTokenizer(),
      20000,
      '形態素解析辞書の読み込みがタイムアウトしました',
    ).catch((error: unknown) => {
      tokenizerPromise = null
      throw error
    })
  }
  return tokenizerPromise
}

function classify(surface: string, pos: string): TokenKind {
  if (!surface) return 'instant'
  if (pos === '記号' || isPunctuation(surface)) return 'instant'
  if (isMostlyAscii(surface)) return 'raw'
  return 'ime'
}

function readingOf(token: IpadicFeatures, surface: string): string {
  if (isKanaString(surface)) return katakanaToHiragana(surface)
  const raw = token.reading && token.reading !== '*' ? token.reading : ''
  if (raw) return katakanaToHiragana(raw)
  return ''
}

export function tokenFromParts(
  surface: string,
  reading: string,
  kind: TokenKind,
  opts?: Partial<Pick<Token, 'romaji' | 'readingManual' | 'romajiManual'>>,
): Token {
  const normalizedReading = reading || (isKanaString(surface) ? katakanaToHiragana(surface) : '')
  const romaji =
    opts?.romaji ??
    (kind === 'raw' ? surface : kind === 'ime' && normalizedReading ? hiraganaToRomaji(normalizedReading) : '')
  return {
    id: uid('tok'),
    surface,
    reading: normalizedReading,
    romaji,
    kind,
    readingManual: opts?.readingManual ?? false,
    romajiManual: opts?.romajiManual ?? false,
  }
}

export function refreshDerived(token: Token): Token {
  const reading =
    token.readingManual || !isKanaString(token.surface)
      ? token.reading
      : katakanaToHiragana(token.surface)
  const romaji =
    token.romajiManual
      ? token.romaji
      : token.kind === 'raw'
        ? token.surface
        : token.kind === 'ime' && reading
          ? hiraganaToRomaji(reading)
          : token.romaji
  return { ...token, reading, romaji }
}

function fallbackSegmentLine(line: string): Token[] {
  if (!line) return []
  const tokens: Token[] = []
  let buf = ''
  let mode: TokenKind | null = null

  const flush = () => {
    if (!buf || !mode) return
    const reading = isKanaString(buf) ? katakanaToHiragana(buf) : ''
    tokens.push(tokenFromParts(buf, reading, mode))
    buf = ''
    mode = null
  }

  for (const ch of line) {
    const next: TokenKind = isPunctuation(ch)
      ? 'instant'
      : /[A-Za-z0-9]/.test(ch)
        ? 'raw'
        : 'ime'
    if (mode && next !== mode) flush()
    mode = next
    buf += ch
  }
  flush()
  return tokens
}

export async function analyzeText(text: string): Promise<Line[]> {
  let tokenizer: Tokenizer<IpadicFeatures> | null = null
  try {
    tokenizer = await loadTokenizer()
  } catch {
    tokenizer = null
  }

  return text.split(/\r?\n/).map((lineText) => {
    let tokens: Token[]
    if (tokenizer && lineText) {
      tokens = tokenizer.tokenize(lineText).map((item) => {
        const surface = item.surface_form
        const kind = classify(surface, item.pos)
        return tokenFromParts(surface, readingOf(item, surface), kind)
      })
    } else {
      tokens = fallbackSegmentLine(lineText)
    }
    return { id: uid('line'), tokens }
  })
}

export function linesToText(lines: Line[]): string {
  return lines.map((line) => line.tokens.map((t) => t.surface).join('')).join('\n')
}

export function mergeTokens(left: Token, right: Token): Token {
  const kind: TokenKind =
    left.kind === 'ime' || right.kind === 'ime'
      ? 'ime'
      : left.kind === 'raw' || right.kind === 'raw'
        ? 'raw'
        : 'instant'
  const readingManual = left.readingManual || right.readingManual
  const romajiManual = left.romajiManual || right.romajiManual
  return refreshDerived({
    id: uid('tok'),
    surface: left.surface + right.surface,
    reading: left.reading + right.reading,
    romaji: romajiManual ? left.romaji + right.romaji : '',
    kind,
    readingManual,
    romajiManual,
  })
}

export function splitToken(token: Token, index: number): [Token, Token] | null {
  if (index <= 0 || index >= token.surface.length) return null
  const leftSurface = token.surface.slice(0, index)
  const rightSurface = token.surface.slice(index)
  const canSplitReading = token.reading.length === token.surface.length
  const left = refreshDerived({
    ...token,
    id: uid('tok'),
    surface: leftSurface,
    reading: canSplitReading ? token.reading.slice(0, index) : token.reading,
    romaji: '',
    romajiManual: false,
    readingManual: token.readingManual && canSplitReading,
  })
  const right = refreshDerived({
    ...token,
    id: uid('tok'),
    surface: rightSurface,
    reading: canSplitReading ? token.reading.slice(index) : '',
    romaji: '',
    romajiManual: false,
    readingManual: token.readingManual && canSplitReading,
  })
  return [left, right]
}

export function previewCompose(romaji: string): string {
  const steps = composeRomajiSteps(romaji)
  return steps.at(-1)?.display ?? ''
}
