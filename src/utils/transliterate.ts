// Deterministic Indic cleaner & Hindi/Gujarati/Urdu -> English ABC transliterator.
// Zero external APIs; preserves original script, punctuation, numbers, and mixed English.

const INDIC_COMBINING_MARKS =
  /[\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962-\u0963\u0A81-\u0A83\u0ABC-\u0ACD\u0AE2-\u0AE3]/

export function cleanIndicText(input: string, stripUrdu = false): string {
  if (!input) return ''
  let text = input.normalize('NFC')

  // Reattach detached Devanagari/Gujarati matras, anusvara, halant, nukta (fixes ◌ dotted circle)
  text = text.replace(
    /\s+([\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962-\u0963\u0A81-\u0A83\u0ABC-\u0ACD\u0AE2-\u0AE3])/g,
    '$1'
  )

  // Drop orphan combining marks that have no preceding base character
  text = text.replace(
    /(^|[\s.,!?;:\-("'“”\[\]{}])[\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962-\u0963\u0A81-\u0A83\u0ABC-\u0ACD\u0AE2-\u0AE3]+/g,
    '$1'
  )

  // Normalize Indic danda spacing
  text = text.replace(/\s+([।॥,!?;:])/g, '$1')

  if (stripUrdu) {
    text = text.replace(/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]+/g, '')
  }

  return text.replace(/\s{2,}/g, ' ').trim()
}

const HI_VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo',
  'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
  'ऑ': 'o', 'ॲ': 'ae', 'ऎ': 'e', 'ऒ': 'o', 'ऍ': 'ae',
}

const HI_CONSONANTS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'ऩ': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ऱ': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  // Composed NFC nukta consonants
  'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'd', 'ढ़': 'dh', 'फ़': 'f', 'य़': 'y',
  '\u0958': 'q', '\u0959': 'kh', '\u095A': 'g', '\u095B': 'z',
  '\u095C': 'd', '\u095D': 'dh', '\u095E': 'f', '\u095F': 'y',
}

const HI_MATRAS: Record<string, string> = {
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u',
  'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
  'ॉ': 'o', 'ॅ': 'e', 'ॆ': 'e', 'ॊ': 'o', 'ॎ': 'e', 'ॕ': 'e', 'ऺ': 'o', 'ऻ': 'o', 'ॏ': 'au',
  'ं': 'n', 'ँ': 'n', 'ः': 'h',
}

const GU_VOWELS: Record<string, string> = {
  'અ': 'a', 'આ': 'aa', 'ઇ': 'i', 'ઈ': 'ee', 'ઉ': 'u', 'ઊ': 'oo',
  'ઋ': 'ri', 'એ': 'e', 'ઐ': 'ai', 'ઓ': 'o', 'ઔ': 'au', 'ઍ': 'ae', 'ઑ': 'o',
}

const GU_CONSONANTS: Record<string, string> = {
  'ક': 'k', 'ખ': 'kh', 'ગ': 'g', 'ઘ': 'gh', 'ઙ': 'ng',
  'ચ': 'ch', 'છ': 'chh', 'જ': 'j', 'ઝ': 'jh', 'ઞ': 'ny',
  'ટ': 't', 'ઠ': 'th', 'ડ': 'd', 'ઢ': 'dh', 'ણ': 'n',
  'ત': 't', 'થ': 'th', 'દ': 'd', 'ધ': 'dh', 'ન': 'n',
  'પ': 'p', 'ફ': 'f', 'બ': 'b', 'ભ': 'bh', 'મ': 'm',
  'ય': 'y', 'ર': 'r', 'લ': 'l', 'ળ': 'l', 'વ': 'v',
  'શ': 'sh', 'ષ': 'sh', 'સ': 's', 'હ': 'h',
}

const GU_MATRAS: Record<string, string> = {
  'ા': 'a', 'િ': 'i', 'ી': 'i', 'ુ': 'u', 'ૂ': 'u',
  'ૃ': 'ri', 'ે': 'e', 'ૈ': 'ai', 'ો': 'o', 'ૌ': 'au',
  'ૅ': 'e', 'ૉ': 'o', 'ં': 'n', 'ઁ': 'n', 'ઃ': 'h',
}

const INDIC_DIGITS: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
  '૦': '0', '૧': '1', '૨': '2', '૩': '3', '૪': '4',
  '૫': '5', '૬': '6', '૭': '7', '૮': '8', '૯': '9',
}

const URDU_MAP: Record<string, string> = {
  'ا': 'a', 'آ': 'aa', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ٹ': 't', 'ث': 's',
  'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ڈ': 'd', 'ذ': 'z',
  'ر': 'r', 'ڑ': 'r', 'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's',
  'ض': 'z', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q',
  'ک': 'k', 'ك': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ں': 'n',
  'و': 'o', 'ہ': 'h', 'ھ': 'h', 'ۃ': 'h', 'ء': '', 'ی': 'i', 'ي': 'i', 'ے': 'e',
  'َ': 'a', 'ِ': 'i', 'ُ': 'u',
}

// High-frequency conversational/lyric Hinglish & Gujlish overrides for natural spelling
const COMMON_WORD_OVERRIDES: Record<string, string> = {
  'मैं': 'main',
  'में': 'mein',
  'हैं': 'hain',
  'है': 'hai',
  'हूँ': 'hoon',
  'हूं': 'hoon',
  'नहीं': 'nahi',
  'नहि': 'nahi',
  'क्यों': 'kyun',
  'क्या': 'kya',
  'तुम्हें': 'tumhein',
  'तुम्हारा': 'tumhara',
  'मेरा': 'mera',
  'तेरा': 'tera',
  'दिल': 'dil',
  'प्यार': 'pyaar',
  'ज़िंदगी': 'zindagi',
  'जिंदगी': 'zindagi',
  'छु': 'chhu',
  'છે': 'chhe',
  'છું': 'chhu',
  'હું': 'hu',
  'તમે': 'tame',
  'અને': 'ane',
  'મારું': 'maru',
  'તારું': 'taru',
  'ગુજરાતી': 'gujarati',
  'સુરત': 'surat',
}

const ALL_CONSONANTS: Record<string, string> = { ...HI_CONSONANTS, ...GU_CONSONANTS }
const ALL_VOWELS: Record<string, string> = { ...HI_VOWELS, ...GU_VOWELS }
const ALL_MATRAS: Record<string, string> = { ...HI_MATRAS, ...GU_MATRAS }
const HALANTS = new Set(['्', '્'])
const NUKTAS = new Set(['\u093C', '\u0ABC'])
const LABIALS = new Set(['प', 'फ', 'ब', 'भ', 'म', 'પ', 'ફ', 'બ', 'ભ', 'મ'])

const CONJUNCT_PREFIXES: Array<[string, string]> = [
  ['क्ष', 'ksh'],
  ['ज्ञ', 'gy'],
  ['त्र', 'tr'],
  ['श्र', 'shr'],
  ['ક્ષ', 'ksh'],
  ['જ્ઞ', 'gy'],
  ['ત્ર', 'tr'],
  ['શ્ર', 'shr'],
]

function splitTokenPunctuation(token: string): {
  leading: string
  core: string
  trailing: string
} {
  const match = token.match(/^([("'“”‘’\[{¿¡]*)(.*?)([.,!?;:)"'“”‘’\]}।॥…]*)$/)
  if (!match) return { leading: '', core: token, trailing: '' }
  return {
    leading: match[1] || '',
    core: match[2] || '',
    trailing: (match[3] || '').replace(/[।॥]/g, '.'),
  }
}

function transliterateCore(core: string): string {
  if (!core) return ''
  // Pure English / ASCII / numbers stay untouched
  if (/^[\x20-\x7E]+$/.test(core)) return core

  // Exact common word override
  if (COMMON_WORD_OVERRIDES[core]) {
    return COMMON_WORD_OVERRIDES[core]
  }

  const chars = Array.from(core)
  let out = ''
  let i = 0

  while (i < chars.length) {
    // Check 3-char special conjuncts (e.g. क्ष = क + ् + ष)
    const tri = chars.slice(i, i + 3).join('')
    const conjunctHit = CONJUNCT_PREFIXES.find(([seq]) => seq === tri)
    if (conjunctHit) {
      out += conjunctHit[1]
      i += 3
      const afterConj = chars[i]
      if (afterConj && HALANTS.has(afterConj)) {
        i++
      } else if (afterConj && (ALL_CONSONANTS[afterConj] || ALL_VOWELS[afterConj])) {
        out += 'a'
      } else if (!afterConj && chars.length <= 3) {
        out += 'a'
      }
      continue
    }

    const ch = chars[i]
    const next = chars[i + 1]

    if (INDIC_DIGITS[ch] !== undefined) {
      out += INDIC_DIGITS[ch]
      i++
      continue
    }

    // Consonant + decomposed Nukta pair
    if (next && NUKTAS.has(next)) {
      const pair = ch + next
      const mapped = ALL_CONSONANTS[pair] || ALL_CONSONANTS[ch]
      if (mapped) {
        out += mapped
        i += 2
        const afterNukta = chars[i]
        if (!afterNukta) {
          if (chars.length <= 2) out += 'a'
        } else if (HALANTS.has(afterNukta)) {
          i++
        } else if (!ALL_MATRAS[afterNukta]) {
          out += 'a'
        }
        continue
      }
    }

    if (ALL_CONSONANTS[ch]) {
      out += ALL_CONSONANTS[ch]
      if (!next) {
        // Keep inherent 'a' on single-consonant words (न -> na, त -> ta), drop final schwa on longer words
        if (chars.length === 1) out += 'a'
      } else if (HALANTS.has(next)) {
        i++ // consume halant, suppress inherent 'a'
      } else if (ALL_MATRAS[next]) {
        // vowel sign will be emitted on next loop
      } else if (ALL_CONSONANTS[next] || ALL_VOWELS[next]) {
        // Preserve medial 'a' unless this is the final syllable before a trailing consonant cluster
        out += 'a'
      }
      i++
      continue
    }

    if (ALL_VOWELS[ch]) {
      out += ALL_VOWELS[ch]
      i++
      continue
    }

    if (ALL_MATRAS[ch]) {
      if ((ch === 'ं' || ch === 'ં') && next && LABIALS.has(next)) {
        out += 'm'
      } else if (ch === 'ँ' || ch === 'ઁ') {
        out += 'n'
      } else {
        out += ALL_MATRAS[ch]
      }
      i++
      continue
    }

    if (HALANTS.has(ch) || NUKTAS.has(ch)) {
      i++
      continue
    }

    if (URDU_MAP[ch] !== undefined) {
      out += URDU_MAP[ch]
      i++
      continue
    }

    // Preserve valid ASCII characters inside mixed tokens (e.g., hyphenated words)
    if (/^[A-Za-z0-9\-_'/&@#%+:]$/.test(ch)) {
      out += ch
    } else if (!INDIC_COMBINING_MARKS.test(ch)) {
      // Ignore stray unmapped symbols instead of emitting broken glyphs
    }
    i++
  }

  return out
}

export function transliterateToEnglishABC(input: string): string {
  const cleaned = cleanIndicText(input, false)
  if (!cleaned) return ''

  const tokens = cleaned.split(/\s+/).filter(Boolean)
  const convertedTokens = tokens
    .map((token) => {
      const { leading, core, trailing } = splitTokenPunctuation(token)
      const transliterated = transliterateCore(core)
      if (!transliterated && !leading && !trailing) return ''
      return `${leading}${transliterated}${trailing}`
    })
    .filter(Boolean)

  if (!convertedTokens.length) return ''

  const joined = convertedTokens.join(' ')
  // Capitalize first alphabetic letter while keeping leading punctuation intact
  return joined.replace(/[a-zA-Z]/, (c) => c.toUpperCase())
}

export interface TransliterationTestCase {
  category: string
  input: string
  expectedContains: string[]
}

export const TRANSLITERATION_TEST_CASES: TransliterationTestCase[] = [
  {
    category: 'Gujarati words',
    input: 'હું સુરત થી ગુજરાતી છું',
    expectedContains: ['Hu', 'surat', 'gujarati', 'chhu'],
  },
  {
    category: 'Hindi words',
    input: 'मेरा दिल तुमसे प्यार करता है',
    expectedContains: ['Mera', 'dil', 'pyaar', 'hai'],
  },
  {
    category: 'Mixed Hindi-English',
    input: 'Main 2026 में React coding सीख रहा हूँ!',
    expectedContains: ['Main', '2026', 'mein', 'React', 'coding', '!'],
  },
  {
    category: 'Mixed Gujarati-English',
    input: 'Signature Studio માં auto captions mast છે.',
    expectedContains: ['Signature', 'Studio', 'auto', 'captions', 'chhe.'],
  },
  {
    category: 'Repeated lyrics',
    input: 'तुम ही हो, तुम ही हो',
    expectedContains: ['Tum', 'hi', 'ho,'],
  },
  {
    category: 'Punctuation preservation',
    input: '(नमस्ते!) क्या हाल है?',
    expectedContains: ['(', '!', ')', 'kya', '?'],
  },
  {
    category: 'Conjunct & nukta letters',
    input: 'क्षमा ज्ञान प्रेम ज़िंदगी',
    expectedContains: ['Ksh', 'gy', 'pr', 'zindagi'],
  },
]

export function runTransliterationTests(): Array<{
  category: string
  passed: boolean
  output: string
}> {
  return TRANSLITERATION_TEST_CASES.map((tc) => {
    const output = transliterateToEnglishABC(tc.input)
    const lower = output.toLowerCase()
    const passed = tc.expectedContains.every((part) => lower.includes(part.toLowerCase()))
    return { category: tc.category, passed, output }
  })
}