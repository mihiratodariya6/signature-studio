export interface WordTiming {
  word: string
  start: number
  end: number
}

export interface CaptionSegment {
  id: string
  start: number
  end: number
  text: string
  originalText?: string
  words: WordTiming[]
}

export type CaptionDisplayMode = 'single' | 'word' | 'sentence'
export type CaptionAnimation = 'highlight' | 'pop' | 'box' | 'karaoke'
export type CaptionOutputMode = 'hinglish' | 'original' | 'translate'

export interface FontOption {
  label: string
  value: string
  tag: string
}

export const CAPTION_FONTS: FontOption[] = [
  {
    label: 'Plus Jakarta Bold',
    value: '"Plus Jakarta Sans", "Noto Sans Gujarati", "Noto Sans Devanagari", sans-serif',
    tag: 'Modern',
  },
  {
    label: 'Montserrat Black',
    value: '"Montserrat", "Noto Sans Gujarati", "Noto Sans Devanagari", sans-serif',
    tag: 'Reels Viral',
  },
  {
    label: 'Bebas Neue',
    value: '"Bebas Neue", "Noto Sans Gujarati", "Noto Sans Devanagari", sans-serif',
    tag: 'Tall Impact',
  },
  {
    label: 'Poppins Bold',
    value: '"Poppins", "Noto Sans Gujarati", "Noto Sans Devanagari", sans-serif',
    tag: 'Clean',
  },
  {
    label: 'Oswald Bold',
    value: '"Oswald", "Noto Sans Gujarati", "Noto Sans Devanagari", sans-serif',
    tag: 'News / Shorts',
  },
  {
    label: 'Playfair Aesthetic',
    value: '"Playfair Display", "Noto Sans Gujarati", "Noto Sans Devanagari", serif',
    tag: 'Lyrics Vibe',
  },
  {
    label: 'Caveat Handwritten',
    value: '"Caveat", "Noto Sans Gujarati", "Noto Sans Devanagari", cursive',
    tag: 'Aesthetic',
  },
  {
    label: 'Gujarati / Hindi Crisp',
    value: '"Noto Sans Gujarati", "Noto Sans Devanagari", sans-serif',
    tag: 'Indic Native',
  },
]

export interface CaptionStyle {
  presetName: string
  mode: CaptionDisplayMode
  animation: CaptionAnimation
  fontFamily: string
  fontSize: number
  textColor: string
  highlightColor: string
  strokeColor: string
  strokeWidth: number
  bgColor: string
  bgOpacity: number
  positionY: number
  uppercase: boolean
  shadow: boolean
}

export const CAPTION_PRESETS: CaptionStyle[] = [
  {
    presetName: 'Signature Neon',
    mode: 'word',
    animation: 'pop',
    fontFamily: CAPTION_FONTS[1].value,
    fontSize: 5.2,
    textColor: '#FFFFFF',
    highlightColor: '#22FF88',
    strokeColor: '#000000',
    strokeWidth: 5,
    bgColor: '#080D10',
    bgOpacity: 0,
    positionY: 78,
    uppercase: false,
    shadow: true,
  },
  {
    presetName: 'Reels Yellow Pop',
    mode: 'word',
    animation: 'pop',
    fontFamily: CAPTION_FONTS[2].value,
    fontSize: 6.2,
    textColor: '#FFFFFF',
    highlightColor: '#FFE600',
    strokeColor: '#000000',
    strokeWidth: 6,
    bgColor: '#000000',
    bgOpacity: 0,
    positionY: 75,
    uppercase: true,
    shadow: true,
  },
  {
    presetName: 'Aesthetic Song Lyrics',
    mode: 'word',
    animation: 'highlight',
    fontFamily: CAPTION_FONTS[5].value,
    fontSize: 5.4,
    textColor: '#F1F5F9',
    highlightColor: '#00E5FF',
    strokeColor: '#000000',
    strokeWidth: 2,
    bgColor: '#000000',
    bgOpacity: 0,
    positionY: 78,
    uppercase: false,
    shadow: true,
  },
  {
    presetName: 'Karaoke Box',
    mode: 'word',
    animation: 'box',
    fontFamily: CAPTION_FONTS[3].value,
    fontSize: 4.8,
    textColor: '#FFFFFF',
    highlightColor: '#00E5FF',
    strokeColor: '#000000',
    strokeWidth: 0,
    bgColor: '#080D10',
    bgOpacity: 0.72,
    positionY: 82,
    uppercase: false,
    shadow: false,
  },
  {
    presetName: 'Gujarati / Hindi Bold',
    mode: 'word',
    animation: 'highlight',
    fontFamily: CAPTION_FONTS[7].value,
    fontSize: 5.4,
    textColor: '#FFFFFF',
    highlightColor: '#22FF88',
    strokeColor: '#080D10',
    strokeWidth: 5,
    bgColor: '#0D1A20',
    bgOpacity: 0.55,
    positionY: 80,
    uppercase: false,
    shadow: true,
  },
  {
    presetName: 'Clean Sentence',
    mode: 'sentence',
    animation: 'highlight',
    fontFamily: CAPTION_FONTS[0].value,
    fontSize: 4.4,
    textColor: '#FFFFFF',
    highlightColor: '#22FF88',
    strokeColor: '#000000',
    strokeWidth: 3,
    bgColor: '#000000',
    bgOpacity: 0.65,
    positionY: 84,
    uppercase: false,
    shadow: false,
  },
]