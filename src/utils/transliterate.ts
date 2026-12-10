// Fixes broken detached matras (eliminates dotted circle ◌) and removes Urdu/control garbage
export function cleanIndicText(input: string, stripUrdu = false): string {
  let text = input.normalize('NFC')

  // Remove space before Devanagari / Gujarati combining vowel signs (matras), nukta, halant, anusvara
  text = text.replace(
    /\s+([\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962-\u0963\u0A81-\u0A83\u0ABC-\u0ACD\u0AE2-\u0AE3])/g,
    '$1'
  )

  // Remove orphan combining marks at the very start of a string or after punctuation
  text = text.replace(
    /(^|[\s.,!?;:\-("'“])[\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962-\u0963\u0A81-\u0A83\u0ABC-\u0ACD\u0AE2-\u0AE3]+/g,
    '$1'
  )

  if (stripUrdu) {
    // Strip Arabic/Urdu block characters if user explicitly wants pure Hindi/Gujarati script
    text = text.replace(/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]+/g, '')
  }

  return text.replace(/\s{2,}/g, ' ').trim()
}

const HI_VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo',
  'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'अं': 'an', 'अः': 'ah',
  'ऑ': 'o', 'ॲ': 'ae', 'ऎ': 'e', 'ऒ': 'o',
}

const HI_CONSONANTS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'ऩ': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ऱ': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'd', 'ढ़': 'dh', 'फ़': 'f', 'य़': 'y',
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

const URDU_MAP: Record<string, string> = {
  'ا': 'a', 'آ': 'aa', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ٹ': 't', 'ث': 's',
  'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ڈ': 'd', 'ذ': 'z',
  'ر': 'r', 'ڑ': 'r', 'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's',
  'ض': 'z', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q',
  'ک': 'k', 'ك': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ں': 'n',
  'و': 'o', 'ہ': 'h', 'ھ': 'h', 'ۃ': 'h', 'ء': '', 'ی': 'i', 'ي': 'i', 'ے': 'e',
  'َ': 'a', 'ِ': 'i', 'ُ': 'u',
}

const ALL_CONSONANTS: Record<string, string> = { ...HI_CONSONANTS, ...GU_CONSONANTS }
const ALL_VOWELS: Record<string, string> = { ...HI_VOWELS, ...GU_VOWELS }
const ALL_MATRAS: Record<string, string> = { ...HI_MATRAS, ...GU_MATRAS }
const HALANTS = new Set(['्', '્'])
const NUKTAS = new Set(['\u093C', '\u0ABC'])

function transliterateWord(word: string): string {
  // If already pure English/ASCII, keep as-is
  if (/^[\x20-\x7E]+$/.test(word)) return word

  // Common special conjunct replacements before char loop
  const normalized = word
    .replace(/क्ष/g, 'ksh')
    .replace(/ज्ञ/g, 'gy')
    .replace(/त्र/g, 'tr')
    .replace(/શ્ર/g, 'shr')
    .replace(/ક્ષ/g, 'ksh')
    .replace(/જ્ઞ/g, 'gy')
    .replace(/ત્ર/g, 'tr')
    .replace(/श्र/g, 'shr')

  const chars = Array.from(normalized)
  let out = ''

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    const next = chars[i + 1]

    // Handle consonant + nukta pair (e.g. ज़, फ़)
    if (next && NUKTAS.has(next)) {
      const pair = ch + next
      const mapped = ALL_CONSONANTS[pair] || ALL_CONSONANTS[ch]
      if (mapped) {
        out += mapped
        i++
        const afterNukta = chars[i + 1]
        if (!afterNukta) {
          if (chars.length <= 2) out += 'a'
        } else if (!ALL_MATRAS[afterNukta] && !HALANTS.has(afterNukta)) {
          out += 'a'
        }
        continue
      }
    }

    if (ALL_CONSONANTS[ch]) {
      out += ALL_CONSONANTS[ch]
      if (!next) {
        // Drop trailing schwa on multi-character words (e.g. दिल -> dil), keep on 1-char words (न -> na)
        if (chars.length === 1) out += 'a'
      } else if (HALANTS.has(next)) {
        i++ // consume halant, suppress inherent 'a'
      } else if (ALL_MATRAS[next]) {
        // matra handled in next iteration
      } else if (ALL_CONSONANTS[next] || ALL_VOWELS[next]) {
        out += 'a'
      }
      continue
    }

    if (ALL_VOWELS[ch]) {
      out += ALL_VOWELS[ch]
      continue
    }

    if (ALL_MATRAS[ch]) {
      // Turn anusvara before p/b/m into 'm' (e.g. मुंबई -> mumbai)
      if (
        (ch === 'ं' || ch === 'ં') &&
        next &&
        ['प', 'फ', 'ब', 'भ', 'म', 'પ', 'ફ', 'બ', 'ભ', 'મ'].includes(next)
      ) {
        out += 'm'
      } else {
        out += ALL_MATRAS[ch]
      }
      continue
    }

    if (HALANTS.has(ch) || NUKTAS.has(ch)) continue

    if (URDU_MAP[ch] !== undefined) {
      out += URDU_MAP[ch]
      continue
    }

    // Remove danda / stray Devanagari punctuation
    if (ch === '।' || ch === '॥') continue

    out += ch
  }

  return out
}

export function transliterateToEnglishABC(input: string): string {
  const cleaned = cleanIndicText(input, false)
  if (!cleaned) return ''

  const converted = cleaned
    .split(/\s+/)
    .map(transliterateWord)
    // Strip any leftover non-English symbols or broken matra circles
    .map((w) => w.replace(/[^A-Za-z0-9'",.?!\-]/g, ''))
    .filter(Boolean)
    .join(' ')

  if (!converted) return ''
  return converted.charAt(0).toUpperCase() + converted.slice(1)
}