# Typing Lyric

日本語の歌詞・文章を、IME で打っている映像として書き出すツールです。

ローマ字 → ひらがな →（青背景で）漢字、という流れを、行ごとの Enter 改行つきで再現します。

## 使い方

```bash
npm install
npm run dev
```

初回の `npm install` で日本語解析用の辞書（約 18MB）をダウンロードします。失敗した場合は `npm run dict` を実行してください。

ブラウザで http://localhost:5173 を開きます。

1. 左に漢字の文章を一行ずつ入れる
2. **単語に分割** を押す
3. 単語カードで切れ目・読み・ローマ字を直す
4. 中央でプレビュー
5. **書き出し** から連番 PNG / APNG / WebM / MP4、または ffmpeg 経由の透過 AVI・MOV を保存

透過 AVI / MOV を使う場合は、先に ffmpeg を入れてください。

```bash
brew install ffmpeg
```

## 書き出し形式

| 形式 | 透過 | 必要環境 |
| --- | --- | --- |
| 連番 PNG (zip) | 可 | ブラウザのみ |
| APNG | 可 | ブラウザのみ |
| WebM | 可 | ブラウザのみ（Chrome 推奨） |
| MP4 | 不可（背景色で塗る） | ブラウザのみ |
| 透過 AVI (qtrle) | 可 | `npm run dev` + ffmpeg |
| 透過 MOV (PNG) | 可 | `npm run dev` + ffmpeg |

設定と単語分割はブラウザに自動保存されます。**プロジェクト保存** で JSON としても残せます。
