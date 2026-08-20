import { DEFAULT_SETTINGS, SAMPLE_TEXT } from './defaults'
import type { Line, Settings } from '../types'

const KEY = 'typing-lyric-v1'

type Stored = {
  version: 1
  text: string
  lines: Line[]
  settings: Settings
}

export function loadProject(): Stored {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) throw new Error('empty')
    const parsed = JSON.parse(raw) as Stored
    if (parsed.version !== 1 || typeof parsed.text !== 'string') throw new Error('invalid')
    return {
      version: 1,
      text: parsed.text,
      lines: Array.isArray(parsed.lines) ? parsed.lines : [],
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
    }
  } catch {
    return {
      version: 1,
      text: SAMPLE_TEXT,
      lines: [],
      settings: DEFAULT_SETTINGS,
    }
  }
}

export function saveProject(project: Omit<Stored, 'version'>) {
  const payload: Stored = { version: 1, ...project }
  localStorage.setItem(KEY, JSON.stringify(payload))
}

export function downloadJson(project: Omit<Stored, 'version'>, filename = 'typing-lyric.json') {
  const blob = new Blob([JSON.stringify({ version: 1, ...project }, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
