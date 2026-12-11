import { CAPTION_FONTS, type FontCategory } from '../../types/captions'

export interface StudioFontOption {
  label: string
  value: string
  sample: string
  tag: string
  category: Exclude<FontCategory, 'all'>
  isCustom?: boolean
}

const BUILTIN_STUDIO_FONTS: StudioFontOption[] = CAPTION_FONTS.map((f) => ({
  label: f.label,
  value: f.value,
  sample: f.sample,
  tag: f.tag,
  category: f.category,
}))

const customUploadedFonts: StudioFontOption[] = []

export const STUDIO_FONTS: StudioFontOption[] = BUILTIN_STUDIO_FONTS

const loadedFontCache = new Set<string>()

export function getAllStudioFonts(): StudioFontOption[] {
  return [...customUploadedFonts, ...BUILTIN_STUDIO_FONTS]
}

/**
 * Loads a user-uploaded .ttf, .otf, .woff, or .woff2 font locally in browser memory.
 */
export async function uploadCustomFontFile(file: File): Promise<StudioFontOption> {
  const cleanName = file.name
    .replace(/\.[^.]+$/, '')
    .replace(/['"\\]/g, '')
    .trim()
  const familyName = cleanName || `CustomFont-${Date.now()}`

  const buffer = await file.arrayBuffer()
  const fontFace = new FontFace(familyName, buffer)
  const loaded = await fontFace.load()
  document.fonts.add(loaded)

  const option: StudioFontOption = {
    label: familyName,
    value: `'${familyName}', sans-serif`,
    sample: familyName.slice(0, 18),
    tag: 'Custom Upload',
    category: 'stylish',
    isCustom: true,
  }

  const existingIdx = customUploadedFonts.findIndex((f) => f.label === familyName)
  if (existingIdx >= 0) {
    customUploadedFonts[existingIdx] = option
  } else {
    customUploadedFonts.unshift(option)
  }

  loadedFontCache.add(`normal-700-${familyName}`)
  return option
}

export async function ensureFontLoaded(
  fontFamily: string,
  fontWeight: number = 700,
  italic: boolean = false
): Promise<boolean> {
  if (typeof document === 'undefined' || !('fonts' in document)) return false
  const primaryName = fontFamily.split(',')[0]?.replace(/['"]/g, '').trim()
  if (!primaryName) return false

  const cacheKey = `${italic ? 'italic' : 'normal'}-${fontWeight}-${primaryName}`
  if (loadedFontCache.has(cacheKey)) return true

  try {
    await document.fonts.load(`${italic ? 'italic ' : ''}${fontWeight} 32px "${primaryName}"`)
    loadedFontCache.add(cacheKey)
    return true
  } catch {
    return false
  }
}

export function filterStudioFonts(
  category: FontCategory,
  searchQuery: string
): StudioFontOption[] {
  const q = searchQuery.trim().toLowerCase()
  return getAllStudioFonts().filter((f) => {
    const catMatch = category === 'all' || f.category === category
    const queryMatch =
      !q ||
      f.label.toLowerCase().includes(q) ||
      f.tag.toLowerCase().includes(q) ||
      f.category.toLowerCase().includes(q)
    return catMatch && queryMatch
  })
}