import { FONT_PRESETS } from '../lib/defaults'
import type { Settings } from '../types'

type SettingsPanelProps = {
  settings: Settings
  onChange: (settings: Settings) => void
}

export function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  const patch = (partial: Partial<Settings>) => onChange({ ...settings, ...partial })

  return (
    <div className="settings">
      <fieldset>
        <legend>速度</legend>
        <label>
          タイピング速度（1キーあたり ms）
          <input
            type="number"
            min={16}
            step={10}
            value={settings.typingMs}
            onChange={(e) => patch({ typingMs: Number(e.target.value) })}
          />
        </label>
        <label>
          変換速度（青背景の表示 ms）
          <input
            type="number"
            min={0}
            step={10}
            value={settings.convertMs}
            onChange={(e) => patch({ convertMs: Number(e.target.value) })}
          />
        </label>
        <label>
          改行速度（Enter 後の待ち ms）
          <input
            type="number"
            min={0}
            step={10}
            value={settings.newlineMs}
            onChange={(e) => patch({ newlineMs: Number(e.target.value) })}
          />
        </label>
        <label>
          終了後の余韻（ms）
          <input
            type="number"
            min={0}
            step={50}
            value={settings.endHoldMs}
            onChange={(e) => patch({ endHoldMs: Number(e.target.value) })}
          />
        </label>
        <div className="preset-row">
          <button type="button" onClick={() => patch({ typingMs: 160, convertMs: 420, newlineMs: 500 })}>
            ゆっくり
          </button>
          <button type="button" onClick={() => patch({ typingMs: 90, convertMs: 280, newlineMs: 350 })}>
            標準
          </button>
          <button type="button" onClick={() => patch({ typingMs: 45, convertMs: 160, newlineMs: 180 })}>
            速い
          </button>
        </div>
      </fieldset>

      <fieldset>
        <legend>画面</legend>
        <div className="inline-fields">
          <label>
            幅
            <input
              type="number"
              min={320}
              value={settings.width}
              onChange={(e) => patch({ width: Number(e.target.value) })}
            />
          </label>
          <label>
            高さ
            <input
              type="number"
              min={180}
              value={settings.height}
              onChange={(e) => patch({ height: Number(e.target.value) })}
            />
          </label>
          <label>
            FPS
            <input
              type="number"
              min={1}
              max={60}
              value={settings.fps}
              onChange={(e) => patch({ fps: Number(e.target.value) })}
            />
          </label>
        </div>
        <div className="preset-row">
          <button type="button" onClick={() => patch({ width: 1920, height: 1080 })}>
            1080p
          </button>
          <button type="button" onClick={() => patch({ width: 1280, height: 720 })}>
            720p
          </button>
          <button type="button" onClick={() => patch({ width: 1080, height: 1080 })}>
            正方形
          </button>
          <button type="button" onClick={() => patch({ width: 1080, height: 1920 })}>
            縦動画
          </button>
        </div>
        <label>
          表示
          <select
            value={settings.displayMode}
            onChange={(e) => patch({ displayMode: e.target.value as Settings['displayMode'] })}
          >
            <option value="document">全文（改行で次の行へ）</option>
            <option value="currentLine">現在の行だけ</option>
          </select>
        </label>
        <div className="inline-fields">
          <label>
            左右
            <select
              value={settings.align}
              onChange={(e) => patch({ align: e.target.value as Settings['align'] })}
            >
              <option value="left">左</option>
              <option value="center">中央</option>
            </select>
          </label>
          <label>
            上下
            <select
              value={settings.verticalAlign}
              onChange={(e) => patch({ verticalAlign: e.target.value as Settings['verticalAlign'] })}
            >
              <option value="top">上</option>
              <option value="center">中央</option>
            </select>
          </label>
        </div>
        <div className="inline-fields">
          <label>
            余白 X
            <input
              type="number"
              min={0}
              value={settings.paddingX}
              onChange={(e) => patch({ paddingX: Number(e.target.value) })}
            />
          </label>
          <label>
            余白 Y
            <input
              type="number"
              min={0}
              value={settings.paddingY}
              onChange={(e) => patch({ paddingY: Number(e.target.value) })}
            />
          </label>
          <label>
            字間
            <input
              type="number"
              value={settings.letterSpacing}
              onChange={(e) => patch({ letterSpacing: Number(e.target.value) })}
            />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>フォント</legend>
        <label>
          フォント名
          <input
            list="font-presets"
            value={settings.fontFamily}
            onChange={(e) => patch({ fontFamily: e.target.value })}
          />
          <datalist id="font-presets">
            {FONT_PRESETS.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>
        <label>
          フォントファイル
          <input
            type="file"
            accept=".ttf,.otf,.otc,.woff,.woff2"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (!file) return
              void (async () => {
                const buffer = await file.arrayBuffer()
                const family = `UserFont_${file.name.replace(/\W/g, '_')}`
                const face = new FontFace(family, buffer)
                await face.load()
                document.fonts.add(face)
                patch({ fontFamily: family })
              })()
            }}
          />
        </label>
        <div className="inline-fields">
          <label>
            サイズ
            <input
              type="number"
              min={12}
              value={settings.fontSize}
              onChange={(e) => patch({ fontSize: Number(e.target.value) })}
            />
          </label>
          <label>
            太さ
            <input
              type="number"
              min={100}
              max={900}
              step={100}
              value={settings.fontWeight}
              onChange={(e) => patch({ fontWeight: Number(e.target.value) })}
            />
          </label>
          <label>
            行間
            <input
              type="number"
              min={1}
              step={0.05}
              value={settings.lineHeight}
              onChange={(e) => patch({ lineHeight: Number(e.target.value) })}
            />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>色</legend>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.transparent}
            onChange={(e) => patch({ transparent: e.target.checked })}
          />
          背景を透過する
        </label>
        <div className="inline-fields">
          <label>
            文字色
            <input
              type="color"
              value={settings.textColor}
              onChange={(e) => patch({ textColor: e.target.value })}
            />
          </label>
          <label>
            背景色
            <input
              type="color"
              value={settings.backgroundColor}
              onChange={(e) => patch({ backgroundColor: e.target.value })}
            />
          </label>
          <label>
            変換の背景
            <input
              type="color"
              value={settings.highlightColor}
              onChange={(e) => patch({ highlightColor: e.target.value })}
            />
          </label>
          <label>
            変換中の文字
            <input
              type="color"
              value={settings.highlightTextColor}
              onChange={(e) => patch({ highlightTextColor: e.target.value })}
            />
          </label>
        </div>
        <div className="inline-fields">
          <label>
            かな色
            <input
              type="color"
              value={settings.composingColor}
              onChange={(e) => patch({ composingColor: e.target.value })}
            />
          </label>
          <label>
            未確定ローマ字
            <input
              type="color"
              value={settings.pendingColor}
              onChange={(e) => patch({ pendingColor: e.target.value })}
            />
          </label>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.composingUnderline}
            onChange={(e) => patch({ composingUnderline: e.target.checked })}
          />
          入力中に下線を付ける
        </label>
      </fieldset>

      <fieldset>
        <legend>カーソル</legend>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.cursorEnabled}
            onChange={(e) => patch({ cursorEnabled: e.target.checked })}
          />
          カーソルを表示する
        </label>
        <label>
          スタイル
          <select
            value={settings.cursorStyle}
            onChange={(e) => patch({ cursorStyle: e.target.value as Settings['cursorStyle'] })}
          >
            <option value="bar">棒（I ビーム）</option>
            <option value="underscore">アンダーバー</option>
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.cursorBlink}
            onChange={(e) => patch({ cursorBlink: e.target.checked })}
          />
          点滅させる
        </label>
        <div className="inline-fields">
          <label>
            点滅間隔（ms）
            <input
              type="number"
              min={80}
              value={settings.cursorBlinkMs}
              onChange={(e) => patch({ cursorBlinkMs: Number(e.target.value) })}
            />
          </label>
          <label>
            太さ
            <input
              type="number"
              min={1}
              max={12}
              value={settings.cursorWidth}
              onChange={(e) => patch({ cursorWidth: Number(e.target.value) })}
            />
          </label>
          <label>
            色
            <input
              type="color"
              value={settings.cursorColor}
              onChange={(e) => patch({ cursorColor: e.target.value })}
            />
          </label>
        </div>
      </fieldset>
    </div>
  )
}
