const YOON: Record<string, string> = {
  きゃ: 'kya',
  きぃ: 'kyi',
  きゅ: 'kyu',
  きぇ: 'kye',
  きょ: 'kyo',
  ぎゃ: 'gya',
  ぎぃ: 'gyi',
  ぎゅ: 'gyu',
  ぎぇ: 'gye',
  ぎょ: 'gyo',
  しゃ: 'sha',
  しぃ: 'syi',
  しゅ: 'shu',
  しぇ: 'she',
  しょ: 'sho',
  じゃ: 'ja',
  じぃ: 'jyi',
  じゅ: 'ju',
  じぇ: 'je',
  じょ: 'jo',
  ちゃ: 'cha',
  ちぃ: 'tyi',
  ちゅ: 'chu',
  ちぇ: 'che',
  ちょ: 'cho',
  ぢゃ: 'dya',
  ぢゅ: 'dyu',
  ぢょ: 'dyo',
  にゃ: 'nya',
  にぃ: 'nyi',
  にゅ: 'nyu',
  にぇ: 'nye',
  にょ: 'nyo',
  ひゃ: 'hya',
  ひぃ: 'hyi',
  ひゅ: 'hyu',
  ひぇ: 'hye',
  ひょ: 'hyo',
  びゃ: 'bya',
  びゅ: 'byu',
  びぇ: 'bye',
  びょ: 'byo',
  ぴゃ: 'pya',
  ぴゅ: 'pyu',
  ぴぇ: 'pye',
  ぴょ: 'pyo',
  みゃ: 'mya',
  みゅ: 'myu',
  みぇ: 'mye',
  みょ: 'myo',
  りゃ: 'rya',
  りゅ: 'ryu',
  りぇ: 'rye',
  りょ: 'ryo',
  ふぁ: 'fa',
  ふぃ: 'fi',
  ふぇ: 'fe',
  ふぉ: 'fo',
  ふゃ: 'fya',
  ふゅ: 'fyu',
  ふょ: 'fyo',
  てぃ: 'thi',
  てぇ: 'the',
  てゅ: 'thu',
  でぃ: 'dhi',
  でぇ: 'dhe',
  でゅ: 'dhu',
  とぅ: 'twu',
  どぅ: 'dwu',
  うぃ: 'wi',
  うぇ: 'we',
  うぉ: 'who',
  ゔぁ: 'va',
  ゔぃ: 'vi',
  ゔぇ: 've',
  ゔぉ: 'vo',
  ゔゅ: 'vyu',
  いぇ: 'ye',
  くぁ: 'qa',
  くぃ: 'qi',
  くぇ: 'qe',
  くぉ: 'qo',
}

const KANA: Record<string, string> = {
  あ: 'a',
  い: 'i',
  う: 'u',
  え: 'e',
  お: 'o',
  か: 'ka',
  き: 'ki',
  く: 'ku',
  け: 'ke',
  こ: 'ko',
  さ: 'sa',
  し: 'shi',
  す: 'su',
  せ: 'se',
  そ: 'so',
  た: 'ta',
  ち: 'chi',
  つ: 'tsu',
  て: 'te',
  と: 'to',
  な: 'na',
  に: 'ni',
  ぬ: 'nu',
  ね: 'ne',
  の: 'no',
  は: 'ha',
  ひ: 'hi',
  ふ: 'fu',
  へ: 'he',
  ほ: 'ho',
  ま: 'ma',
  み: 'mi',
  む: 'mu',
  め: 'me',
  も: 'mo',
  や: 'ya',
  ゆ: 'yu',
  よ: 'yo',
  ら: 'ra',
  り: 'ri',
  る: 'ru',
  れ: 're',
  ろ: 'ro',
  わ: 'wa',
  を: 'wo',
  ん: 'n',
  が: 'ga',
  ぎ: 'gi',
  ぐ: 'gu',
  げ: 'ge',
  ご: 'go',
  ざ: 'za',
  じ: 'ji',
  ず: 'zu',
  ぜ: 'ze',
  ぞ: 'zo',
  だ: 'da',
  ぢ: 'di',
  づ: 'du',
  で: 'de',
  ど: 'do',
  ば: 'ba',
  び: 'bi',
  ぶ: 'bu',
  べ: 'be',
  ぼ: 'bo',
  ぱ: 'pa',
  ぴ: 'pi',
  ぷ: 'pu',
  ぺ: 'pe',
  ぽ: 'po',
  ぁ: 'xa',
  ぃ: 'xi',
  ぅ: 'xu',
  ぇ: 'xe',
  ぉ: 'xo',
  ゃ: 'xya',
  ゅ: 'xyu',
  ょ: 'xyo',
  ゎ: 'xwa',
  ゐ: 'wyi',
  ゑ: 'wye',
  ゔ: 'vu',
  ー: '-',
  ヵ: 'xka',
  ヶ: 'xke',
}

const VOWEL_OR_Y = /[あいうえおやゆよぁぃぅぇぉ]/

export function hiraganaToRomaji(hiragana: string): string {
  let i = 0
  let out = ''
  const chars = [...hiragana]

  while (i < chars.length) {
    const ch = chars[i] ?? ''

    if (ch === 'っ') {
      const rest = hiraganaToRomaji(chars.slice(i + 1).join(''))
      const consonant = rest.match(/^[bcdfghjklmpqrstvwxyz]/i)?.[0]
      if (consonant) {
        return out + consonant + rest
      }
      return out + 'xtu' + rest
    }

    if (ch === 'ん') {
      const next = chars[i + 1] ?? ''
      if (!next || VOWEL_OR_Y.test(next) || next === 'ん') {
        out += next ? 'nn' : 'n'
      } else {
        out += 'n'
      }
      i += 1
      continue
    }

    const two = (chars[i] ?? '') + (chars[i + 1] ?? '')
    if (two.length === 2 && YOON[two]) {
      out += YOON[two]
      i += 2
      continue
    }

    if (KANA[ch]) {
      out += KANA[ch]
      i += 1
      continue
    }

    out += ch
    i += 1
  }

  return out
}
