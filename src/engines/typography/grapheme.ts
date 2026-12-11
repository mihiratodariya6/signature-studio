/**
 * Unicode-aware grapheme and word segmentation for Gujarati, Hindi (Devanagari),
 * and English text. Uses Intl.Segmenter when available and falls back to an
 * Indic combining-mark-aware regex so dependent vowel signs (matras), virama/halant,
 * anusvara, and ZWJ conjuncts are never broken apart during letter animations.
 */

interface SegmenterLike {
  segment(input: string): Iterable<{ segment: string }>
}

type IntlWithSegmenter = typeof Intl & {
  Segmenter?: new (
    locales?: string | string[],
    options?: { granularity: 'grapheme' | 'word' | 'sentence' }
  ) => SegmenterLike
}

let cachedGraphemeSegmenter: SegmenterLike | null | undefined

function getGraphemeSegmenter(): SegmenterLike | null {
  if (cachedGraphemeSegmenter !== undefined) return cachedGraphemeSegmenter
  const intlObj = Intl as IntlWithSegmenter
  if (typeof intlObj.Segmenter === 'function') {
    cachedGraphemeSegmenter = new intlObj.Segmenter(undefined, { granularity: 'grapheme' })
  } else {
    cachedGraphemeSegmenter = null
  }
  return cachedGraphemeSegmenter
}

/**
 * Splits a string into visual grapheme clusters without splitting Indic matras or emojis.
 */
export function splitGraphemes(text: string): string[] {
  if (!text) return []
  const segmenter = getGraphemeSegmenter()
  if (segmenter) {
    const out: string[] = []
    for (const item of segmenter.segment(text)) {
      out.push(item.segment)
    }
    return out
  }

  // Fallback for older browsers: keeps base char + Indic matras/halant/ZWJ/combining marks together
  const matches = text.match(
    /(?:[\u0900-\u097F\u0A80-\u0AFF](?:[\u093C\u094D\u0ABC\u0ACD]\u200D?[\u0900-\u097F\u0A80-\u0AFF])*[\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962-\u0963\u0A81-\u0A83\u0ABC\u0ABE-\u0ACD\u0AE2-\u0AE3]*)|(?:.[\u0300-\u036F\uFE0E\uFE0F]*)/gu
  )
  return matches ? Array.from(matches) : Array.from(text)
}

export interface WordToken {
  word: string
  graphemes: string[]
  index: number
}

/**
 * Splits a line into word tokens while keeping each word's grapheme clusters intact.
 */
export function splitWordsSafe(text: string): WordToken[] {
  const rawWords = text.trim().split(/\s+/).filter(Boolean)
  return rawWords.map((word, index) => ({
    word,
    graphemes: splitGraphemes(word),
    index,
  }))
}