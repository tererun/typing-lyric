import { useEffect, useMemo, useRef, useState } from 'react'
import { ExportPanel } from './components/ExportPanel'
import { Preview } from './components/Preview'
import { SettingsPanel } from './components/SettingsPanel'
import { TokenEditor } from './components/TokenEditor'
import { analyzeText, linesToText, loadTokenizer } from './nlp/analyze'
import { DEFAULT_SETTINGS } from './lib/defaults'
import { downloadJson, loadProject, saveProject } from './lib/storage'
import { buildTimeline } from './timeline/build'
import type { Line, Settings } from './types'

type Tab = 'settings' | 'export'

export function App() {
  const initial = useMemo(() => loadProject(), [])
  const [text, setText] = useState(initial.text)
  const [lines, setLines] = useState<Line[]>(initial.lines)
  const [settings, setSettings] = useState<Settings>(initial.settings ?? DEFAULT_SETTINGS)
  const [dirty, setDirty] = useState(initial.lines.length === 0)
  const [analyzing, setAnalyzing] = useState(false)
  const [dictReady, setDictReady] = useState(false)
  const [dictError, setDictError] = useState('')
  const [tab, setTab] = useState<Tab>('settings')
  const [playing, setPlaying] = useState(false)
  const [seek, setSeek] = useState({ ms: 0, nonce: 0 })
  const clockRef = useRef(0)

  const timeline = useMemo(
    () =>
      buildTimeline(lines, {
        typingMs: settings.typingMs,
        convertMs: settings.convertMs,
        newlineMs: settings.newlineMs,
        endHoldMs: settings.endHoldMs,
      }),
    [lines, settings.typingMs, settings.convertMs, settings.newlineMs, settings.endHoldMs],
  )

  useEffect(() => {
    void loadTokenizer()
      .then(() => setDictReady(true))
      .catch((error) => {
        setDictReady(true)
        setDictError(error instanceof Error ? error.message : String(error))
      })
  }, [])

  useEffect(() => {
    if (initial.lines.length === 0 && dictReady) {
      void runAnalyze(initial.text)
    }
  }, [dictReady, initial.lines.length, initial.text])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveProject({ text, lines, settings })
    }, 400)
    return () => window.clearTimeout(timer)
  }, [text, lines, settings])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (event.code === 'Space') {
        event.preventDefault()
        setPlaying((current) => !current)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  async function runAnalyze(source = text) {
    setAnalyzing(true)
    try {
      const next = await analyzeText(source)
      setLines(next)
      setDirty(false)
      setSeek({ ms: 0, nonce: Date.now() })
      setPlaying(false)
    } finally {
      setAnalyzing(false)
    }
  }

  function seekTo(ms: number) {
    clockRef.current = ms
    setSeek((current) => ({ ms, nonce: current.nonce + 1 }))
  }

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <p className="eyebrow">IME typing renderer</p>
          <h1>Typing Lyric</h1>
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            onClick={() => downloadJson({ text, lines, settings })}
          >
            プロジェクト保存
          </button>
          <label className="file-btn">
            読み込む
            <input
              type="file"
              accept="application/json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                void file.text().then((raw) => {
                  const parsed = JSON.parse(raw) as {
                    text?: string
                    lines?: Line[]
                    settings?: Settings
                  }
                  if (parsed.text) setText(parsed.text)
                  if (parsed.lines) {
                    setLines(parsed.lines)
                    setDirty(false)
                  }
                  if (parsed.settings) setSettings({ ...DEFAULT_SETTINGS, ...parsed.settings })
                  setPlaying(false)
                  seekTo(0)
                })
              }}
            />
          </label>
        </div>
      </header>

      <main className="workspace">
        <aside className="panel source-panel">
          <div className="panel-head">
            <h2>歌詞 / テキスト</h2>
            <button
              type="button"
              className="primary"
              disabled={analyzing}
              onClick={() => void runAnalyze()}
            >
              {analyzing ? '解析中...' : '単語に分割'}
            </button>
          </div>
          <textarea
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setDirty(true)
            }}
            spellCheck={false}
            placeholder="漢字の文章を、一行ごとに入力してください"
          />
          {dictReady ? null : <p className="muted">形態素解析の辞書を読み込んでいます...</p>}
          {dirty ? (
            <p className="warn">テキストが変わっています。単語分割をやり直してください。</p>
          ) : null}
          {dictError ? (
            <p className="warn">
              形態素解析辞書を読めませんでした。簡易分割にフォールバックします。読みとローマ字は手で直してください。
            </p>
          ) : null}
          <p className="muted">
            一行がそのまま映像の一行になります。単語の切れ目やローマ字がおかしいときはプレビュー下のカードで直してください。
          </p>
        </aside>

        <section className="preview-wrap">
          <Preview
            timeline={timeline}
            settings={settings}
            playing={playing}
            seek={seek}
            clockRef={clockRef}
            onPlayingChange={setPlaying}
            onSeek={seekTo}
          />
          <div className="token-rail">
            {lines.length === 0 ? (
              <p className="muted">左のテキストを解析すると、単語カードが並びます。</p>
            ) : (
              <TokenEditor
                lines={lines}
                cues={timeline.cues}
                playing={playing}
                clockRef={clockRef}
                onJump={seekTo}
                onChange={(next) => {
                  setLines(next)
                  setText(linesToText(next))
                  setDirty(false)
                }}
              />
            )}
          </div>
        </section>

        <aside className="panel side-panel">
          <div className="tabs">
            <button type="button" className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}>
              設定
            </button>
            <button type="button" className={tab === 'export' ? 'active' : ''} onClick={() => setTab('export')}>
              書き出し
            </button>
          </div>
          <div className="side-body">
            {tab === 'settings' ? <SettingsPanel settings={settings} onChange={setSettings} /> : null}
            {tab === 'export' ? <ExportPanel timeline={timeline} settings={settings} /> : null}
          </div>
        </aside>
      </main>
    </div>
  )
}
