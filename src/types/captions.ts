export type TimingSource =
  | 'whisper-word'
  | 'whisper-chunk'
  | 'audio-onset'
  | 'estimated'
  | 'manual'
  | 'lrc'
  | 'srt'

export type TranscriptionMode = 'speech' | 'song'

export interface WordTiming {
  word: string
  start: number
  end: number
  timingSource?: TimingSource
  emphasized?: boolean
}

export interface CaptionSegment {
  id: string
  start: number
  end: number
  text: string
  originalText?: string
  words: WordTiming[]
  timingSource?: TimingSource
}

export type CaptionDisplayMode = 'single' | 'word' | 'sentence'
export type CaptionAnimation =
  | 'none'
  | 'build'
  | 'fade'
  | 'slide'
  | 'highlight'
  | 'pop'
  | 'box'
  | 'karaoke'
  | 'bounce'
  | 'glow'
export type CaptionOutputMode = 'hinglish' | 'original' | 'translate'
export type CaptionTextAlign = 'left' | 'center' | 'right'
export type FontCategory = 'all' | 'english' | 'stylish' | 'hindi' | 'gujarati'
export type TemplateCategory =
  | 'all'
  | 'plain'
  | 'mixed'
  | 'lyrics'
  | 'viral'
  | 'neon'
  | 'box'
  | 'gujarati'
  | 'hindi'
  | 'retro'

export interface CaptionValidationIssue {
  segmentId: string
  index: number
  type: 'negative-time' | 'invalid-range' | 'overlap' | 'too-short' | 'too-long' | 'empty-text'
  message: string
}

export interface ExportFormatOption {
  label: string
  mimeType: string
  extension: 'mp4' | 'webm'
}

export interface ExportSettings {
  scale: 1 | 0.75 | 0.5
  fps: 24 | 30 | 60
  mimeType: string
}

export interface FontOption {
  label: string
  value: string
  tag: string
  category: Exclude<FontCategory, 'all'>
  sample: string
}

const INDIC_FALLBACK = '"Noto Sans Gujarati", "Noto Sans Devanagari", sans-serif'

export const CAPTION_FONTS: FontOption[] = [
  // English & Viral Reels Fonts (0 - 9)
  { label: 'Montserrat Black', value: `"Montserrat", ${INDIC_FALLBACK}`, tag: 'Reels Viral', category: 'english', sample: 'Viral Style' },
  { label: 'Anton Impact', value: `"Anton", ${INDIC_FALLBACK}`, tag: 'Hormozi Bold', category: 'english', sample: 'BIG PUNCH' },
  { label: 'Bebas Neue', value: `"Bebas Neue", ${INDIC_FALLBACK}`, tag: 'Tall Reels', category: 'english', sample: 'TALL IMPACT' },
  { label: 'Bangers Comic', value: `"Bangers", ${INDIC_FALLBACK}`, tag: 'MrBeast Vibe', category: 'english', sample: 'SUPER POP!' },
  { label: 'Plus Jakarta Sans', value: `"Plus Jakarta Sans", ${INDIC_FALLBACK}`, tag: 'Modern Clean', category: 'english', sample: 'Clean Studio' },
  { label: 'Poppins Bold', value: `"Poppins", ${INDIC_FALLBACK}`, tag: 'Creator Pro', category: 'english', sample: 'Smooth Text' },
  { label: 'Oswald Bold', value: `"Oswald", ${INDIC_FALLBACK}`, tag: 'News / Shorts', category: 'english', sample: 'BREAKING' },
  { label: 'Space Grotesk', value: `"Space Grotesk", ${INDIC_FALLBACK}`, tag: 'High-Tech AI', category: 'english', sample: 'Future Tech' },
  { label: 'Syne ExtraBold', value: `"Syne", ${INDIC_FALLBACK}`, tag: 'Futuristic', category: 'english', sample: 'NEON WAVE' },
  { label: 'Rubik Black', value: `"Rubik", ${INDIC_FALLBACK}`, tag: 'Rounded Bold', category: 'english', sample: 'Soft Punch' },

  // Stylish, Aesthetic & Script Fonts (10 - 17)
  { label: 'Playfair Display', value: `"Playfair Display", ${INDIC_FALLBACK}`, tag: 'Luxury Serif', category: 'stylish', sample: 'Aesthetic Lyrics' },
  { label: 'Dancing Script', value: `"Dancing Script", ${INDIC_FALLBACK}`, tag: 'Romantic Script', category: 'stylish', sample: 'Dil Se Lyrics' },
  { label: 'Pacifico', value: `"Pacifico", ${INDIC_FALLBACK}`, tag: 'Retro Brush', category: 'stylish', sample: 'Vibe Check' },
  { label: 'Cinzel Royal', value: `"Cinzel", ${INDIC_FALLBACK}`, tag: 'Cinema Title', category: 'stylish', sample: 'EPIC CINEMA' },
  { label: 'Caveat Brush', value: `"Caveat", ${INDIC_FALLBACK}`, tag: 'Handwritten', category: 'stylish', sample: 'Handwritten' },
  { label: 'Lobster Display', value: `"Lobster", ${INDIC_FALLBACK}`, tag: 'Bold Script', category: 'stylish', sample: 'Signature' },
  { label: 'Satisfy Cursive', value: `"Satisfy", ${INDIC_FALLBACK}`, tag: 'Soft Cursive', category: 'stylish', sample: 'Dreamy Song' },
  { label: 'Great Vibes', value: `"Great Vibes", ${INDIC_FALLBACK}`, tag: 'Wedding / Love', category: 'stylish', sample: 'Pure Love' },

  // Gujarati Fonts (18 - 25)
  { label: 'Shrikhand Stylish', value: `"Shrikhand", "Noto Sans Gujarati", sans-serif`, tag: 'Gujarati Display', category: 'gujarati', sample: 'ગુજરાતી સ્ટાઇલ' },
  { label: 'Baloo Bhai 2', value: `"Baloo Bhai 2", "Noto Sans Gujarati", sans-serif`, tag: 'Gujarati Rounded', category: 'gujarati', sample: 'મસ્ત ગુજરાતી' },
  { label: 'Anek Gujarati', value: `"Anek Gujarati", "Noto Sans Gujarati", sans-serif`, tag: 'Modern Gujarati', category: 'gujarati', sample: 'સુરત સ્ટુડિયો' },
  { label: 'Noto Sans Gujarati', value: `"Noto Sans Gujarati", sans-serif`, tag: 'Crisp Native', category: 'gujarati', sample: 'સ્પષ્ટ ગુજરાતી' },
  { label: 'Noto Serif Gujarati', value: `"Noto Serif Gujarati", serif`, tag: 'Royal Gujarati', category: 'gujarati', sample: 'સાહિત્ય શૈલી' },
  { label: 'Hind Vadodara', value: `"Hind Vadodara", "Noto Sans Gujarati", sans-serif`, tag: 'Clean Subtitle', category: 'gujarati', sample: 'વડોદરા સ્ટાઇલ' },
  { label: 'Mukta Vaani', value: `"Mukta Vaani", "Noto Sans Gujarati", sans-serif`, tag: 'Bold Reels GU', category: 'gujarati', sample: 'મુક્તા વાણી' },
  { label: 'Rasa Aesthetic', value: `"Rasa", "Noto Sans Gujarati", serif`, tag: 'Poetic Gujarati', category: 'gujarati', sample: 'કવિતા શૈલી' },

  // Hindi (Devanagari) Fonts (26 - 33)
  { label: 'Rozha One', value: `"Rozha One", "Noto Sans Devanagari", serif`, tag: 'Hindi Royal', category: 'hindi', sample: 'शाही हिन्दी' },
  { label: 'Yatra One', value: `"Yatra One", "Noto Sans Devanagari", serif`, tag: 'Hindi Stylish', category: 'hindi', sample: 'दिल की बात' },
  { label: 'Kalam Handwritten', value: `"Kalam", "Noto Sans Devanagari", cursive`, tag: 'Hindi Brush', category: 'hindi', sample: 'कलम स्टाइल' },
  { label: 'Teko Condensed', value: `"Teko", "Noto Sans Devanagari", sans-serif`, tag: 'Hindi Tall Bold', category: 'hindi', sample: 'तेको बोल्ड' },
  { label: 'Tillana Creative', value: `"Tillana", "Noto Sans Devanagari", cursive`, tag: 'Hindi Lyrics', category: 'hindi', sample: 'संगीत लिरिक्स' },
  { label: 'Noto Sans Hindi', value: `"Noto Sans Devanagari", sans-serif`, tag: 'Crisp Hindi', category: 'hindi', sample: 'साफ़ हिन्दी' },
  { label: 'Noto Serif Hindi', value: `"Noto Serif Devanagari", serif`, tag: 'Cinema Hindi', category: 'hindi', sample: 'सिनेमा हिन्दी' },
  { label: 'Hind Bold', value: `"Hind", "Noto Sans Devanagari", sans-serif`, tag: 'Clean Shorts', category: 'hindi', sample: 'हिन्द स्टाइल' },
]

export interface CaptionStyle {
  presetName: string
  templateTag?: string
  templateCategory?: Exclude<TemplateCategory, 'all'>
  mode: CaptionDisplayMode
  animation: CaptionAnimation
  progressiveBuild?: boolean
  fontFamily: string
  accentFontFamily?: string
  accentFontStyle?: 'normal' | 'italic'
  accentScale?: number
  fontSize: number
  fontWeight: '500' | '600' | '700' | '800' | '900'
  fontStyle: 'normal' | 'italic'
  underline: boolean
  letterSpacing: number
  textAlign: CaptionTextAlign
  textColor: string
  highlightColor: string
  strokeColor: string
  strokeWidth: number
  bgColor: string
  bgOpacity: number
  boxRadius: number
  glowColor: string
  glowBlur: number
  positionX: number
  positionY: number
  uppercase: boolean
  shadow: boolean
}

export const DEFAULT_PLAIN_STYLE: CaptionStyle = {
  presetName: 'Default (Plain Text)',
  templateTag: 'Pure Lyrics · No Effect',
  templateCategory: 'plain',
  mode: 'sentence',
  animation: 'none',
  progressiveBuild: false,
  fontFamily: CAPTION_FONTS[4].value,
  accentFontFamily: '',
  accentFontStyle: 'italic',
  accentScale: 1.0,
  fontSize: 5.2,
  fontWeight: '700',
  fontStyle: 'normal',
  underline: false,
  letterSpacing: 0.5,
  textAlign: 'center',
  textColor: '#FFFFFF',
  highlightColor: '#FFFFFF',
  strokeColor: '#000000',
  strokeWidth: 0,
  bgColor: '#000000',
  bgOpacity: 0,
  boxRadius: 0.25,
  glowColor: '#000000',
  glowBlur: 0,
  positionX: 50,
  positionY: 50,
  uppercase: false,
  shadow: false,
}