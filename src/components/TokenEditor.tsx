import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { mergeTokens, refreshDerived, tokenFromParts } from '../nlp/analyze'
import { cueAt } from '../timeline/build'
import type { Line, Token, TokenCue, TokenKind } from '../types'

type TokenEditorProps = {
  lines: Line[]
  onChange: (lines: Line[]) => void
  cues: TokenCue[]
  playing: boolean
  clockRef: MutableRefObject<number>
  onJump: (ms: number) => void
}

const KIND_OPTIONS: { value: TokenKind; label: string; hint: string }[] = [
  { value: 'ime', label: 'IME', hint: 'ローマ字 → かな → 漢字' },
  { value: 'raw', label: 'そのまま打つ', hint: '表記をそのまま入力する' },
  { value: 'instant', label: '即座に表示', hint: 'タイピングせずに出す' },
]

function updateToken(lines: Line[], lineIndex: number, tokenIndex: number, token: Token): Line[] {
  return lines.map((line, li) =>
    li === lineIndex
      ? { ...line, tokens: line.tokens.map((item, ti) => (ti === tokenIndex ? token : item)) }
      : line,
  )
}

function replaceLineTokens(lines: Line[], lineIndex: number, tokens: Token[]): Line[] {
  return lines.map((line, li) => (li === lineIndex ? { ...line, tokens } : line))
}

function insertToken(lines: Line[], lineIndex: number, at: number): Line[] {
  const line = lines[lineIndex]
  if (!line) return lines
  const tokens = [...line.tokens]
  tokens.splice(at, 0, tokenFromParts('', '', 'ime'))
  return replaceLineTokens(lines, lineIndex, tokens)
}

function nextCard(
  lines: Line[],
  lineIndex: number,
  tokenIndex: number,
): { lineIndex: number; tokenIndex: number } | null {
  const same = lines[lineIndex]?.tokens[tokenIndex + 1]
  if (same) return { lineIndex, tokenIndex: tokenIndex + 1 }
  for (let li = lineIndex + 1; li < lines.length; li++) {
    if (lines[li]?.tokens[0]) return { lineIndex: li, tokenIndex: 0 }
  }
  return null
}

function mergeNeighbors(
  lines: Line[],
  leftLine: number,
  leftAt: number,
  rightLine: number,
  rightAt: number,
): Line[] {
  const leftTok = lines[leftLine]?.tokens[leftAt]
  const rightTok = lines[rightLine]?.tokens[rightAt]
  if (!leftTok || !rightTok) return lines
  const merged = mergeTokens(leftTok, rightTok)
  return lines.map((line, li) => {
    if (leftLine === rightLine && li === leftLine) {
      return {
        ...line,
        tokens: [...line.tokens.slice(0, leftAt), merged, ...line.tokens.slice(rightAt + 1)],
      }
    }
    if (li === leftLine) {
      return {
        ...line,
        tokens: [...line.tokens.slice(0, leftAt), merged, ...line.tokens.slice(leftAt + 1)],
      }
    }
    if (li === rightLine) {
      return { ...line, tokens: line.tokens.filter((_, i) => i !== rightAt) }
    }
    return line
  })
}

type RowItem =
  | { type: 'gap'; key: string; insertLine: number; insertAt: number; merge?: { lineIndex: number; tokenIndex: number } }
  | { type: 'card'; key: string; lineIndex: number; tokenIndex: number; token: Token }
  | { type: 'empty'; key: string; lineIndex: number }

function buildRow(lines: Line[]): RowItem[] {
  const items: RowItem[] = []
  let prevCard: { lineIndex: number; tokenIndex: number } | null = null

  const pushGap = (insertLine: number, insertAt: number, key: string) => {
    items.push({
      type: 'gap',
      key,
      insertLine,
      insertAt,
      merge: prevCard ?? undefined,
    })
  }

  lines.forEach((line, lineIndex) => {
    if (line.tokens.length === 0) {
      items.push({ type: 'empty', key: `empty-${line.id}`, lineIndex })
      return
    }
    line.tokens.forEach((token, tokenIndex) => {
      pushGap(lineIndex, tokenIndex, `gap-${token.id}`)
      items.push({ type: 'card', key: token.id, lineIndex, tokenIndex, token })
      prevCard = { lineIndex, tokenIndex }
    })
  })

  const lastIndex = lines.length - 1
  const last = lines[lastIndex]
  if (last && last.tokens.length > 0) {
    items.push({
      type: 'gap',
      key: 'gap-end',
      insertLine: lastIndex,
      insertAt: last.tokens.length,
    })
  }

  return items
}

export function TokenEditor({ lines, onChange, cues, playing, clockRef, onJump }: TokenEditorProps) {
  const items = buildRow(lines)
  const rowRef = useRef<HTMLDivElement>(null)
  const playingRef = useRef(playing)
  const interactingRef = useRef(false)
  const programmaticRef = useRef(false)
  const idleTimerRef = useRef(0)
  const lastIdRef = useRef<string | null>(null)
  const cuesRef = useRef(cues)
  const startById = useMemo(() => {
    const map = new Map<string, number>()
    for (const cue of cues) map.set(cue.tokenId, cue.startMs)
    return map
  }, [cues])

  playingRef.current = playing
  cuesRef.current = cues

  useEffect(() => {
    if (playing) {
      interactingRef.current = false
      lastIdRef.current = null
    }
  }, [playing])

  useEffect(() => {
    const row = rowRef.current
    if (!row) return

    const markInteracting = () => {
      if (programmaticRef.current) return
      interactingRef.current = true
      window.clearTimeout(idleTimerRef.current)
      idleTimerRef.current = window.setTimeout(() => {
        interactingRef.current = false
      }, 1400)
    }

    const scrollCardToLeft = (card: HTMLElement) => {
      const rowRect = row.getBoundingClientRect()
      const cardRect = card.getBoundingClientRect()
      programmaticRef.current = true
      row.scrollTo({
        left: Math.max(0, row.scrollLeft + (cardRect.left - rowRect.left)),
        behavior: 'auto',
      })
      window.setTimeout(() => {
        programmaticRef.current = false
      }, 80)
    }

    const applyCurrent = (id: string | null, follow: boolean) => {
      if (lastIdRef.current && lastIdRef.current !== id) {
        row
          .querySelector(`[data-token-id="${CSS.escape(lastIdRef.current)}"]`)
          ?.classList.remove('is-current')
      }
      lastIdRef.current = id
      if (!id) return
      const card = row.querySelector(`[data-token-id="${CSS.escape(id)}"]`)
      if (!(card instanceof HTMLElement)) return
      card.classList.add('is-current')
      if (follow) scrollCardToLeft(card)
    }

    row.addEventListener('wheel', markInteracting, { passive: true })
    row.addEventListener('scroll', markInteracting, { passive: true })

    let raf = 0
    const tick = () => {
      const cue = cueAt(cuesRef.current, clockRef.current)
      const id = cue?.tokenId ?? null
      const follow = playingRef.current && !interactingRef.current
      if (id !== lastIdRef.current) applyCurrent(id, follow)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(idleTimerRef.current)
      row.removeEventListener('wheel', markInteracting)
      row.removeEventListener('scroll', markInteracting)
    }
  }, [clockRef])

  function jumpToToken(tokenId: string) {
    const start = startById.get(tokenId)
    if (start == null) return
    interactingRef.current = false
    window.clearTimeout(idleTimerRef.current)
    onJump(start)
    const row = rowRef.current
    const card = row?.querySelector(`[data-token-id="${CSS.escape(tokenId)}"]`)
    if (!(card instanceof HTMLElement) || !row) return
    if (lastIdRef.current) {
      row
        .querySelector(`[data-token-id="${CSS.escape(lastIdRef.current)}"]`)
        ?.classList.remove('is-current')
    }
    lastIdRef.current = tokenId
    card.classList.add('is-current')
    programmaticRef.current = true
    const rowRect = row.getBoundingClientRect()
    const cardRect = card.getBoundingClientRect()
    row.scrollTo({
      left: Math.max(0, row.scrollLeft + (cardRect.left - rowRect.left)),
      behavior: 'auto',
    })
    window.setTimeout(() => {
      programmaticRef.current = false
    }, 80)
  }

  return (
    <div className="token-editor">
      <div ref={rowRef} className="token-row">
        {items.map((item) => {
          if (item.type === 'gap') {
            const mergeFrom = item.merge
            const mergeTo = mergeFrom ? nextCard(lines, mergeFrom.lineIndex, mergeFrom.tokenIndex) : null
            return (
              <TokenGap
                key={item.key}
                onInsert={() => onChange(insertToken(lines, item.insertLine, item.insertAt))}
                onMerge={
                  mergeFrom && mergeTo
                    ? () =>
                        onChange(
                          mergeNeighbors(
                            lines,
                            mergeFrom.lineIndex,
                            mergeFrom.tokenIndex,
                            mergeTo.lineIndex,
                            mergeTo.tokenIndex,
                          ),
                        )
                    : undefined
                }
              />
            )
          }
          if (item.type === 'empty') {
            return (
              <div key={item.key} className="token-empty" title="空行">
                <TokenGap onInsert={() => onChange(insertToken(lines, item.lineIndex, 0))} />
              </div>
            )
          }
          return (
            <div key={item.key} className="token-unit">
              <TokenCard
                token={item.token}
                onSelect={() => jumpToToken(item.token.id)}
                onChange={(next) => onChange(updateToken(lines, item.lineIndex, item.tokenIndex, next))}
                onDelete={() =>
                  onChange(
                    replaceLineTokens(
                      lines,
                      item.lineIndex,
                      lines[item.lineIndex]?.tokens.filter((_, i) => i !== item.tokenIndex) ?? [],
                    ),
                  )
                }
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}

function TokenCard({
  token,
  onSelect,
  onChange,
  onDelete,
}: {
  token: Token
  onSelect: () => void
  onChange: (token: Token) => void
  onDelete: () => void
}) {
  const [kindOpen, setKindOpen] = useState(false)

  return (
    <article
      data-token-id={token.id}
      className={`token-card kind-${token.kind}${kindOpen ? ' is-open' : ''}`}
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest('.token-card-tools, .kind-modal')) return
        event.stopPropagation()
        onSelect()
      }}
    >
      <span className="token-card-measure" aria-hidden>
        <span className="is-romaji">{token.romaji || '　　'}</span>
        <span className="is-kana">{token.reading || '　　'}</span>
        <span className="is-kanji">{token.surface || '　'}</span>
      </span>
      <div
        className="token-card-tools"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <IconButton label="入力方法" onClick={() => setKindOpen(true)}>
          <GearIcon />
        </IconButton>
        <IconButton label="削除" danger onClick={onDelete}>
          <CloseIcon />
        </IconButton>
      </div>
      <div className="token-card-fields">
        <TokenField
          className="is-romaji"
          ariaLabel="ローマ字"
          value={token.romaji}
          onChange={(romaji) => onChange({ ...token, romaji, romajiManual: true })}
        />
        <TokenField
          className="is-kana"
          ariaLabel="ひらがな"
          value={token.reading}
          onChange={(reading) =>
            onChange(refreshDerived({ ...token, reading, readingManual: true }))
          }
        />
        <TokenField
          className="is-kanji"
          ariaLabel="漢字"
          value={token.surface}
          onChange={(surface) => onChange(refreshDerived({ ...token, surface }))}
        />
      </div>
      {kindOpen ? (
        <KindModal
          kind={token.kind}
          onChange={(kind) => onChange(refreshDerived({ ...token, kind }))}
          onClose={() => setKindOpen(false)}
        />
      ) : null}
    </article>
  )
}

function TokenField({
  className,
  ariaLabel,
  value,
  onChange,
}: {
  className: string
  ariaLabel: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className={`token-field ${className}`}>
      <input
        value={value}
        size={1}
        spellCheck={false}
        aria-label={ariaLabel}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

function TokenGap({ onInsert, onMerge }: { onInsert: () => void; onMerge?: () => void }) {
  return (
    <div className="token-gap">
      <div className="token-gap-buttons">
        <IconButton label="単語を挿入" onClick={onInsert}>
          <PlusIcon />
        </IconButton>
        {onMerge ? (
          <IconButton label="左右の単語を結合" onClick={onMerge}>
            <MergeIcon />
          </IconButton>
        ) : null}
      </div>
    </div>
  )
}

function KindModal({
  kind,
  onChange,
  onClose,
}: {
  kind: TokenKind
  onChange: (kind: TokenKind) => void
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    const onCancel = (event: Event) => {
      event.preventDefault()
      onClose()
    }
    dialog.addEventListener('cancel', onCancel)
    return () => dialog.removeEventListener('cancel', onCancel)
  }, [onClose])

  return (
    <dialog
      ref={dialogRef}
      className="kind-modal"
      aria-labelledby="kind-modal-title"
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose()
      }}
    >
      <div className="kind-modal-body">
        <h3 id="kind-modal-title">入力方法</h3>
        <div className="kind-options">
          {KIND_OPTIONS.map((option) => (
            <label key={option.value} className={kind === option.value ? 'active' : ''}>
              <input
                type="radio"
                name="token-kind"
                value={option.value}
                checked={kind === option.value}
                onChange={() => onChange(option.value)}
              />
              <span>
                <strong>{option.label}</strong>
                <small>{option.hint}</small>
              </span>
            </label>
          ))}
        </div>
        <button type="button" className="primary" onClick={onClose}>
          閉じる
        </button>
      </div>
    </dialog>
  )
}

function IconButton({
  label,
  onClick,
  children,
  danger,
}: {
  label: string
  onClick: () => void
  children: ReactNode
  danger?: boolean
}) {
  return (
    <button
      type="button"
      className={`token-icon-btn${danger ? ' danger' : ''}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden>
      <path
        fill="currentColor"
        d="M3.2 2.3 8 7.1l4.8-4.8 1 1L9 8.1l4.8 4.8-1 1L8 9.1l-4.8 4.8-1-1L7 8.1 2.2 3.3z"
      />
    </svg>
  )
}

function GearIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden>
      <path
        fill="currentColor"
        d="M6.4 1.2h3.2l.4 1.6a5 5 0 0 1 1.4.8l1.6-.5 1.6 2.8-1.3 1c.1.3.1.6.1 1s0 .7-.1 1l1.3 1-1.6 2.8-1.6-.5a5 5 0 0 1-1.4.8l-.4 1.6H6.4l-.4-1.6a5 5 0 0 1-1.4-.8l-1.6.5L1.4 10l1.3-1a5 5 0 0 1-.1-1 5 5 0 0 1 .1-1L1.4 6l1.6-2.8 1.6.5a5 5 0 0 1 1.4-.8ZM8 6.2A1.8 1.8 0 1 0 8 9.8 1.8 1.8 0 0 0 8 6.2Z"
      />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden>
      <path fill="currentColor" d="M7.2 2.5h1.6v4.7h4.7v1.6H8.8v4.7H7.2V8.8H2.5V7.2h4.7z" />
    </svg>
  )
}

function MergeIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden>
      <rect x="1.5" y="3" width="5" height="10" rx="1.2" fill="currentColor" />
      <rect x="9.5" y="3" width="5" height="10" rx="1.2" fill="currentColor" />
      <rect x="5" y="6.5" width="6" height="3" rx="0.8" fill="currentColor" />
    </svg>
  )
}
