import {
  CAPTION_FONTS,
  DEFAULT_PLAIN_STYLE,
  type CaptionAnimation,
  type CaptionDisplayMode,
  type CaptionStyle,
  type TemplateCategory,
} from '../types/captions'

export const TEMPLATE_CATEGORIES: Array<{ id: TemplateCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'plain', label: 'Plain Default' },
  { id: 'mixed', label: 'Mixed Font' },
  { id: 'lyrics', label: 'Lyrics' },
  { id: 'viral', label: 'Viral Reels' },
  { id: 'neon', label: 'Neon Glow' },
  { id: 'box', label: 'Box & Pill' },
  { id: 'gujarati', label: 'Gujarati' },
  { id: 'hindi', label: 'Hindi' },
  { id: 'retro', label: 'Retro & Cinema' },
]

const f = (idx: number) => (CAPTION_FONTS[idx] || CAPTION_FONTS[0]).value

function makeTemplate(overrides: Partial<CaptionStyle> & { presetName: string }): CaptionStyle {
  return {
    ...DEFAULT_PLAIN_STYLE,
    mode: 'word',
    animation: 'pop',
    fontFamily: f(0),
    fontWeight: '800',
    fontSize: 5.4,
    textColor: '#FFFFFF',
    highlightColor: '#22FF88',
    strokeColor: '#000000',
    strokeWidth: 4,
    positionX: 50,
    positionY: 78,
    shadow: true,
    ...overrides,
  }
}

// 24 Handcrafted Flagship Templates (Plain Default + AutoCap Dual-Font + Viral Reels + Indic)
const FLAGSHIP_TEMPLATES: CaptionStyle[] = [
  // --- PLAIN / DEFAULT (NO TEMPLATE EFFECTS, PURE LYRICS) ---
  {
    ...DEFAULT_PLAIN_STYLE,
    presetName: 'Default (Plain Text)',
    templateTag: 'Pure White · No Effect',
    templateCategory: 'plain',
  },
  {
    ...DEFAULT_PLAIN_STYLE,
    presetName: 'Plain Lyric Center (Dark)',
    templateTag: 'Sunset Lyric Video',
    templateCategory: 'plain',
    fontFamily: f(4),
    fontSize: 6.4,
    fontWeight: '700',
    letterSpacing: 1.5,
    textColor: '#1E1410',
    highlightColor: '#1E1410',
    uppercase: true,
    positionY: 48,
  },
  {
    ...DEFAULT_PLAIN_STYLE,
    presetName: 'Plain Clean Fade',
    templateTag: 'Soft Lyric Fade',
    templateCategory: 'plain',
    animation: 'fade',
    fontFamily: f(5),
    fontSize: 5.4,
    fontWeight: '600',
    shadow: true,
    positionY: 50,
  },
  {
    ...DEFAULT_PLAIN_STYLE,
    presetName: 'Plain Slide Up',
    templateTag: 'Smooth Line Slide',
    templateCategory: 'plain',
    animation: 'slide',
    fontFamily: f(4),
    fontSize: 5.2,
    fontWeight: '700',
    shadow: true,
    positionY: 76,
  },
  {
    ...DEFAULT_PLAIN_STYLE,
    presetName: 'Plain Serif Poetry',
    templateTag: 'Aesthetic Pure Text',
    templateCategory: 'plain',
    animation: 'fade',
    fontFamily: f(10),
    fontStyle: 'italic',
    fontSize: 5.8,
    fontWeight: '700',
    positionY: 50,
    shadow: true,
  },
  {
    ...DEFAULT_PLAIN_STYLE,
    presetName: 'Plain Word Build',
    templateTag: 'Clean Word-by-Word',
    templateCategory: 'plain',
    mode: 'word',
    animation: 'build',
    progressiveBuild: true,
    fontFamily: f(0),
    fontSize: 5.2,
    fontWeight: '800',
    textColor: '#FFFFFF',
    highlightColor: '#FFFFFF',
    shadow: true,
    positionY: 78,
  },

  // --- MIXED-FONT VIRAL (AUTOCAP STYLE DUAL FONT ACCENT) ---
  makeTemplate({
    presetName: 'Scribble Crimson',
    templateTag: 'Mixed Script · Build',
    templateCategory: 'mixed',
    animation: 'build',
    progressiveBuild: true,
    fontFamily: f(0),
    accentFontFamily: f(11),
    accentFontStyle: 'italic',
    accentScale: 1.24,
    fontWeight: '900',
    fontSize: 5.6,
    textColor: '#FFFFFF',
    highlightColor: '#EF4444',
    strokeWidth: 0,
    glowColor: '#EF4444',
    glowBlur: 8,
    positionY: 74,
  }),
  makeTemplate({
    presetName: 'Rose Petal',
    templateTag: 'Clean Build · Bold',
    templateCategory: 'mixed',
    animation: 'build',
    progressiveBuild: true,
    fontFamily: f(5),
    accentFontFamily: f(10),
    accentFontStyle: 'italic',
    accentScale: 1.15,
    fontWeight: '800',
    fontSize: 5.4,
    textColor: '#FFFFFF',
    highlightColor: '#FB7185',
    strokeWidth: 0,
    glowColor: '#FB7185',
    glowBlur: 10,
    positionY: 74,
  }),
  makeTemplate({
    presetName: 'Signature Mixed Neon',
    templateTag: 'Brush Accent · Pop',
    templateCategory: 'mixed',
    animation: 'pop',
    fontFamily: f(0),
    accentFontFamily: f(14),
    accentFontStyle: 'normal',
    accentScale: 1.26,
    fontWeight: '900',
    fontSize: 5.6,
    textColor: '#FFFFFF',
    highlightColor: '#22FF88',
    strokeWidth: 4,
    glowColor: '#22FF88',
    glowBlur: 14,
  }),
  makeTemplate({
    presetName: 'Velvet Gold Script',
    templateTag: 'Luxury Dual Font',
    templateCategory: 'mixed',
    animation: 'highlight',
    fontFamily: f(13),
    accentFontFamily: f(17),
    accentFontStyle: 'normal',
    accentScale: 1.32,
    fontWeight: '700',
    fontSize: 5.5,
    textColor: '#F8FAFC',
    highlightColor: '#FACC15',
    strokeWidth: 2,
    glowColor: '#FACC15',
    glowBlur: 12,
  }),
  makeTemplate({
    presetName: 'Cyber Brush Cyan',
    templateTag: 'Sci-Fi Dual Font',
    templateCategory: 'mixed',
    animation: 'build',
    progressiveBuild: true,
    fontFamily: f(7),
    accentFontFamily: f(12),
    accentFontStyle: 'normal',
    accentScale: 1.18,
    fontWeight: '700',
    fontSize: 5.4,
    textColor: '#E2E8F0',
    highlightColor: '#00E5FF',
    strokeWidth: 3,
    glowColor: '#00E5FF',
    glowBlur: 16,
  }),
  makeTemplate({
    presetName: 'Indie Italic Mix',
    templateTag: 'Editorial Serif Mix',
    templateCategory: 'mixed',
    animation: 'highlight',
    fontFamily: f(4),
    accentFontFamily: f(10),
    accentFontStyle: 'italic',
    accentScale: 1.18,
    fontWeight: '700',
    fontSize: 5.4,
    textColor: '#FFFFFF',
    highlightColor: '#38BDF8',
    strokeWidth: 2,
    glowBlur: 0,
  }),

  // --- VIRAL REELS & SHORTS ---
  makeTemplate({
    presetName: 'Signature Neon',
    templateTag: 'Flagship Glow',
    templateCategory: 'neon',
    animation: 'pop',
    fontFamily: f(0),
    fontWeight: '900',
    textColor: '#FFFFFF',
    highlightColor: '#22FF88',
    strokeWidth: 5,
    glowColor: '#22FF88',
    glowBlur: 14,
  }),
  makeTemplate({
    presetName: 'Hormozi Viral',
    templateTag: 'Yellow Punch',
    templateCategory: 'viral',
    animation: 'pop',
    fontFamily: f(1),
    fontWeight: '900',
    fontStyle: 'italic',
    fontSize: 6.8,
    letterSpacing: 1,
    textColor: '#FFFFFF',
    highlightColor: '#FFE600',
    strokeWidth: 7,
    uppercase: true,
    positionY: 74,
  }),
  makeTemplate({
    presetName: '1-Word Reels Pro',
    templateTag: 'Single Beat Pop',
    templateCategory: 'viral',
    mode: 'single',
    animation: 'bounce',
    fontFamily: f(0),
    fontWeight: '900',
    fontStyle: 'italic',
    fontSize: 8.2,
    letterSpacing: 1,
    textColor: '#FFFFFF',
    highlightColor: '#00E5FF',
    strokeWidth: 7,
    glowColor: '#00E5FF',
    glowBlur: 16,
    uppercase: true,
    positionY: 66,
  }),
  makeTemplate({
    presetName: 'MrBeast Comic',
    templateTag: 'Comic Bounce',
    templateCategory: 'viral',
    animation: 'bounce',
    fontFamily: f(3),
    fontSize: 7.0,
    letterSpacing: 2,
    textColor: '#FFFFFF',
    highlightColor: '#FF3B30',
    strokeWidth: 8,
    uppercase: true,
  }),
  makeTemplate({
    presetName: 'Retro Ad Stack',
    templateTag: 'Retro Bold Build',
    templateCategory: 'retro',
    animation: 'build',
    progressiveBuild: true,
    fontFamily: f(1),
    fontSize: 6.6,
    letterSpacing: 1.5,
    textColor: '#FEF08A',
    highlightColor: '#FB923C',
    strokeColor: '#1E1B4B',
    strokeWidth: 7,
    uppercase: true,
  }),

  // --- LYRICS & KARAOKE ---
  makeTemplate({
    presetName: 'Aesthetic Karaoke',
    templateTag: 'Smooth Sweep',
    templateCategory: 'lyrics',
    animation: 'karaoke',
    fontFamily: f(10),
    fontStyle: 'italic',
    fontWeight: '700',
    fontSize: 5.8,
    textColor: '#E2E8F0',
    highlightColor: '#00E5FF',
    strokeWidth: 2,
    glowColor: '#00E5FF',
    glowBlur: 14,
  }),
  makeTemplate({
    presetName: 'Romantic Script',
    templateTag: 'Love Song Glow',
    templateCategory: 'lyrics',
    animation: 'glow',
    fontFamily: f(11),
    fontWeight: '700',
    fontSize: 7.0,
    textColor: '#FFF7ED',
    highlightColor: '#FDE047',
    strokeColor: '#1E1B4B',
    strokeWidth: 2,
    glowColor: '#F472B6',
    glowBlur: 18,
  }),

  // --- BOX & PILL ---
  makeTemplate({
    presetName: 'Karaoke Neon Pill',
    templateTag: 'Active Pill',
    templateCategory: 'box',
    animation: 'box',
    fontFamily: f(5),
    fontSize: 5.0,
    textColor: '#FFFFFF',
    highlightColor: '#22FF88',
    strokeWidth: 0,
    bgColor: '#080D10',
    bgOpacity: 0.72,
    boxRadius: 0.35,
    shadow: false,
    positionY: 82,
  }),
  makeTemplate({
    presetName: 'Breaking News',
    templateTag: 'Red Ticker Box',
    templateCategory: 'box',
    animation: 'box',
    fontFamily: f(6),
    fontWeight: '700',
    fontSize: 5.2,
    letterSpacing: 1,
    textColor: '#FFFFFF',
    highlightColor: '#FACC15',
    strokeWidth: 0,
    bgColor: '#DC2626',
    bgOpacity: 0.9,
    boxRadius: 0.12,
    uppercase: true,
    shadow: false,
    positionY: 84,
  }),

  // --- GUJARATI & HINDI FLAGSHIPS ---
  makeTemplate({
    presetName: 'Gujarati Shrikhand',
    templateTag: 'Gujarati Pro',
    templateCategory: 'gujarati',
    animation: 'pop',
    fontFamily: f(18),
    fontWeight: '700',
    fontSize: 6.0,
    textColor: '#FFFFFF',
    highlightColor: '#FFB703',
    strokeColor: '#1B140A',
    strokeWidth: 5,
    bgColor: '#0D1A20',
    bgOpacity: 0.45,
    glowColor: '#FFB703',
    glowBlur: 10,
  }),
  makeTemplate({
    presetName: 'Gujarati Plain Lyric',
    templateTag: 'Clean Gujarati',
    templateCategory: 'gujarati',
    mode: 'sentence',
    animation: 'fade',
    fontFamily: f(21),
    fontWeight: '700',
    fontSize: 5.6,
    textColor: '#FFFFFF',
    highlightColor: '#FFFFFF',
    strokeWidth: 0,
    positionY: 50,
  }),
  makeTemplate({
    presetName: 'Hindi Royal Cinema',
    templateTag: 'Devanagari Pro',
    templateCategory: 'hindi',
    animation: 'karaoke',
    fontFamily: f(26),
    fontWeight: '700',
    fontSize: 6.2,
    textColor: '#FEF9C3',
    highlightColor: '#F59E0B',
    strokeWidth: 4,
    bgColor: '#000000',
    bgOpacity: 0.35,
    glowColor: '#F59E0B',
    glowBlur: 12,
  }),
]

// Curated Generator Matrix: adds 84 distinct pro designs across every category
interface PaletteSpec {
  name: string
  text: string
  accent: string
  stroke: string
  bg: string
  glow: string
}

const PALETTES: PaletteSpec[] = [
  { name: 'Emerald Pulse', text: '#FFFFFF', accent: '#22FF88', stroke: '#052E16', bg: '#080D10', glow: '#22FF88' },
  { name: 'Electric Cyan', text: '#F0F9FF', accent: '#00E5FF', stroke: '#082F49', bg: '#09151E', glow: '#00E5FF' },
  { name: 'Solar Gold', text: '#FFFBEB', accent: '#FACC15', stroke: '#1C1917', bg: '#181209', glow: '#F59E0B' },
  { name: 'Crimson Flame', text: '#FFFFFF', accent: '#FF3B5C', stroke: '#2A0810', bg: '#16070B', glow: '#FF3B5C' },
  { name: 'Royal Violet', text: '#F5F3FF', accent: '#C084FC', stroke: '#1E1033', bg: '#130B24', glow: '#A855F7' },
  { name: 'Sunset Coral', text: '#FFF7ED', accent: '#FB923C', stroke: '#271105', bg: '#1A0E08', glow: '#F97316' },
  { name: 'Mint Ice', text: '#ECFDF5', accent: '#34D399', stroke: '#064E3B', bg: '#081C18', glow: '#10B981' },
  { name: 'Sakura Pink', text: '#FDF2F8', accent: '#F472B6', stroke: '#3B0726', bg: '#1F0A18', glow: '#EC4899' },
  { name: 'Ivory Cream', text: '#FEF9C3', accent: '#FDE047', stroke: '#1E1B18', bg: '#141210', glow: '#FDE047' },
  { name: 'Arctic White', text: '#FFFFFF', accent: '#38BDF8', stroke: '#0F172A', bg: '#0B1120', glow: '#38BDF8' },
  { name: 'Lime Shock', text: '#FFFFFF', accent: '#A3E635', stroke: '#1A2E05', bg: '#0E1705', glow: '#84CC16' },
  { name: 'Amber Copper', text: '#FFFBEB', accent: '#F59E0B', stroke: '#291706', bg: '#1C1005', glow: '#D97706' },
]

interface FamilyBlueprint {
  prefix: string
  tag: string
  category: Exclude<TemplateCategory, 'all'>
  baseFontIdx: number
  accentFontIdx?: number
  accentScale?: number
  mode: CaptionDisplayMode
  animation: CaptionAnimation
  progressiveBuild?: boolean
  fontSize: number
  fontWeight: CaptionStyle['fontWeight']
  fontStyle: 'normal' | 'italic'
  uppercase: boolean
  strokeWidth: number
  bgOpacity: number
  boxRadius: number
  glowBlur: number
  underline?: boolean
  letterSpacing?: number
  positionY?: number
}

const BLUEPRINTS: FamilyBlueprint[] = [
  // Mixed-font viral series (12 templates)
  {
    prefix: 'Dual Script',
    tag: 'Mixed Font · Build',
    category: 'mixed',
    baseFontIdx: 0,
    accentFontIdx: 11,
    accentScale: 1.24,
    mode: 'word',
    animation: 'build',
    progressiveBuild: true,
    fontSize: 5.6,
    fontWeight: '900',
    fontStyle: 'normal',
    uppercase: false,
    strokeWidth: 2,
    bgOpacity: 0,
    boxRadius: 0.3,
    glowBlur: 10,
  },
  // Mixed serif editorial (12 templates)
  {
    prefix: 'Editorial Mix',
    tag: 'Serif Accent · Pop',
    category: 'mixed',
    baseFontIdx: 5,
    accentFontIdx: 10,
    accentScale: 1.18,
    mode: 'word',
    animation: 'pop',
    fontSize: 5.5,
    fontWeight: '800',
    fontStyle: 'normal',
    uppercase: false,
    strokeWidth: 3,
    bgOpacity: 0,
    boxRadius: 0.3,
    glowBlur: 8,
  },
  // Lyric karaoke sweep (12 templates)
  {
    prefix: 'Lyric Sweep',
    tag: 'Karaoke Lyrics',
    category: 'lyrics',
    baseFontIdx: 10,
    mode: 'word',
    animation: 'karaoke',
    fontSize: 5.8,
    fontWeight: '700',
    fontStyle: 'italic',
    uppercase: false,
    strokeWidth: 2,
    bgOpacity: 0,
    boxRadius: 0.3,
    glowBlur: 12,
    positionY: 76,
  },
  // Viral 1-Word Pop (12 templates)
  {
    prefix: 'Pulse 1-Word',
    tag: 'Single Word Impact',
    category: 'viral',
    baseFontIdx: 2,
    mode: 'single',
    animation: 'pop',
    fontSize: 8.4,
    fontWeight: '900',
    fontStyle: 'normal',
    uppercase: true,
    strokeWidth: 6,
    bgOpacity: 0,
    boxRadius: 0.25,
    glowBlur: 10,
    letterSpacing: 1.5,
    positionY: 64,
  },
  // Cyberpunk / Neon Glow (12 templates)
  {
    prefix: 'Neon Wave',
    tag: 'High-Tech Glow',
    category: 'neon',
    baseFontIdx: 8,
    mode: 'word',
    animation: 'glow',
    fontSize: 5.6,
    fontWeight: '800',
    fontStyle: 'italic',
    uppercase: true,
    strokeWidth: 3,
    bgOpacity: 0.28,
    boxRadius: 0.35,
    glowBlur: 22,
    letterSpacing: 1,
  },
  // Modern Box & Pill (12 templates)
  {
    prefix: 'Studio Pill',
    tag: 'Active Pill Box',
    category: 'box',
    baseFontIdx: 9,
    mode: 'word',
    animation: 'box',
    fontSize: 5.1,
    fontWeight: '800',
    fontStyle: 'normal',
    uppercase: false,
    strokeWidth: 0,
    bgOpacity: 0.75,
    boxRadius: 0.38,
    glowBlur: 4,
    positionY: 82,
  },
  // Gujarati + Hindi + Retro Pack (12 templates — 4 Gujarati, 4 Hindi, 4 Retro)
  {
    prefix: 'Heritage',
    tag: 'Regional & Cinema',
    category: 'retro',
    baseFontIdx: 13,
    mode: 'word',
    animation: 'slide',
    fontSize: 5.8,
    fontWeight: '700',
    fontStyle: 'normal',
    uppercase: true,
    strokeWidth: 3,
    bgOpacity: 0.2,
    boxRadius: 0.25,
    glowBlur: 8,
    letterSpacing: 1.5,
  },
]

const GENERATED_TEMPLATES: CaptionStyle[] = []

BLUEPRINTS.forEach((bp, bpIdx) => {
  PALETTES.forEach((pal, palIdx) => {
    // Specialize the last blueprint into 4 Gujarati + 4 Hindi + 4 Retro Cinema styles
    if (bpIdx === 6) {
      if (palIdx < 4) {
        const guFonts = [18, 19, 20, 24]
        const guAnims: CaptionAnimation[] = ['pop', 'karaoke', 'build', 'box']
        GENERATED_TEMPLATES.push(
          makeTemplate({
            presetName: `Gujarati ${pal.name}`,
            templateTag: 'Gujarati Pro',
            templateCategory: 'gujarati',
            fontFamily: f(guFonts[palIdx]),
            mode: 'word',
            animation: guAnims[palIdx],
            progressiveBuild: guAnims[palIdx] === 'build',
            fontSize: 5.9,
            fontWeight: '700',
            textColor: pal.text,
            highlightColor: pal.accent,
            strokeColor: pal.stroke,
            strokeWidth: guAnims[palIdx] === 'box' ? 0 : 4,
            bgColor: pal.bg,
            bgOpacity: guAnims[palIdx] === 'box' ? 0.72 : 0.25,
            glowColor: pal.glow,
            glowBlur: 10,
          })
        )
        return
      }
      if (palIdx < 8) {
        const hiIdx = palIdx - 4
        const hiFonts = [26, 27, 28, 29]
        const hiAnims: CaptionAnimation[] = ['karaoke', 'pop', 'build', 'glow']
        GENERATED_TEMPLATES.push(
          makeTemplate({
            presetName: `Hindi ${pal.name}`,
            templateTag: 'Hindi Pro',
            templateCategory: 'hindi',
            fontFamily: f(hiFonts[hiIdx]),
            mode: 'word',
            animation: hiAnims[hiIdx],
            progressiveBuild: hiAnims[hiIdx] === 'build',
            fontSize: 6.0,
            fontWeight: '700',
            textColor: pal.text,
            highlightColor: pal.accent,
            strokeColor: pal.stroke,
            strokeWidth: 4,
            bgColor: pal.bg,
            bgOpacity: 0.22,
            glowColor: pal.glow,
            glowBlur: 12,
          })
        )
        return
      }
      const retroIdx = palIdx - 8
      const retroFonts = [13, 12, 15, 3]
      const retroNames = ['Cinema Gold', 'Retro Groove', 'Vintage Poster', 'Arcade Pop']
      GENERATED_TEMPLATES.push(
        makeTemplate({
          presetName: `${retroNames[retroIdx]} · ${pal.name.split(' ')[0]}`,
          templateTag: 'Retro Cinema',
          templateCategory: 'retro',
          fontFamily: f(retroFonts[retroIdx]),
          mode: 'word',
          animation: retroIdx % 2 === 0 ? 'slide' : 'bounce',
          fontSize: 6.2,
          fontWeight: '800',
          letterSpacing: 1.5,
          textColor: pal.text,
          highlightColor: pal.accent,
          strokeColor: pal.stroke,
          strokeWidth: 5,
          bgColor: pal.bg,
          bgOpacity: retroIdx === 0 ? 0.35 : 0,
          glowColor: pal.glow,
          glowBlur: 12,
          uppercase: retroIdx !== 1,
        })
      )
      return
    }

    GENERATED_TEMPLATES.push(
      makeTemplate({
        presetName: `${bp.prefix} · ${pal.name}`,
        templateTag: bp.tag,
        templateCategory: bp.category,
        mode: bp.mode,
        animation: bp.animation,
        progressiveBuild: bp.progressiveBuild ?? false,
        fontFamily: f(bp.baseFontIdx),
        accentFontFamily: bp.accentFontIdx !== undefined ? f(bp.accentFontIdx) : '',
        accentFontStyle: bp.accentFontIdx !== undefined ? 'italic' : 'normal',
        accentScale: bp.accentScale ?? 1.0,
        fontSize: bp.fontSize,
        fontWeight: bp.fontWeight,
        fontStyle: bp.fontStyle,
        uppercase: bp.uppercase,
        letterSpacing: bp.letterSpacing ?? 0,
        textColor: pal.text,
        highlightColor: pal.accent,
        strokeColor: pal.stroke,
        strokeWidth: bp.strokeWidth,
        bgColor: pal.bg,
        bgOpacity: bp.bgOpacity,
        boxRadius: bp.boxRadius,
        glowColor: pal.glow,
        glowBlur: bp.glowBlur,
        positionY: bp.positionY ?? 78,
        shadow: bp.bgOpacity < 0.5,
      })
    )
  })
})

// ============================================================================
// PROCEDURAL 1,000+ TEMPLATE GENERATOR (16 Base Styles × 10 Color Themes × 8 Animations = 1,280)
// ============================================================================
interface BaseTemplateRecipe {
  id: string
  name: string
  category: Exclude<TemplateCategory, 'all'>
  fontFamily: string
  accentFontFamily?: string
  fontWeight: CaptionStyle['fontWeight']
  fontStyle: CaptionStyle['fontStyle']
  mode: CaptionDisplayMode
  fontSize: number
  uppercase: boolean
  strokeWidth: number
  bgOpacity: number
  boxRadius: number
  glowBlur: number
  shadow: boolean
  letterSpacing: number
  positionY: number
  progressiveBuild: boolean
  tag: string
}

interface ColorThemeRecipe {
  id: string
  name: string
  textColor: string
  highlightColor: string
  strokeColor: string
  glowColor: string
  bgColor: string
}

interface AnimationRecipe {
  id: CaptionAnimation
  label: string
  progressive?: boolean
}

const PROCEDURAL_BASE_STYLES: BaseTemplateRecipe[] = [
  { id: 'neon-pulse', name: 'Neon Pulse', category: 'neon', fontFamily: '"Montserrat", sans-serif', fontWeight: '900', fontStyle: 'normal', mode: 'word', fontSize: 5.6, uppercase: true, strokeWidth: 3, bgOpacity: 0, boxRadius: 0.3, glowBlur: 18, shadow: true, letterSpacing: 1, positionY: 78, progressiveBuild: false, tag: 'Neon Glow' },
  { id: 'karaoke-stage', name: 'Karaoke Stage', category: 'lyrics', fontFamily: '"Poppins", sans-serif', fontWeight: '800', fontStyle: 'normal', mode: 'word', fontSize: 5.4, uppercase: false, strokeWidth: 4, bgOpacity: 0.35, boxRadius: 0.32, glowBlur: 8, shadow: true, letterSpacing: 0.5, positionY: 80, progressiveBuild: false, tag: 'Karaoke' },
  { id: 'box-pill', name: 'Box Pill', category: 'box', fontFamily: '"Inter", sans-serif', fontWeight: '800', fontStyle: 'normal', mode: 'word', fontSize: 5.0, uppercase: false, strokeWidth: 0, bgOpacity: 0.85, boxRadius: 0.38, glowBlur: 0, shadow: false, letterSpacing: 0, positionY: 78, progressiveBuild: false, tag: 'Box & Pill' },
  { id: 'cinema-scope', name: 'Cinema Scope', category: 'retro', fontFamily: '"Cinzel", serif', fontWeight: '700', fontStyle: 'normal', mode: 'sentence', fontSize: 4.6, uppercase: true, strokeWidth: 1, bgOpacity: 0, boxRadius: 0.2, glowBlur: 4, shadow: true, letterSpacing: 3, positionY: 84, progressiveBuild: false, tag: 'Cinema' },
  { id: 'handwritten-diary', name: 'Handwritten Diary', category: 'lyrics', fontFamily: '"Caveat", cursive', fontWeight: '700', fontStyle: 'normal', mode: 'sentence', fontSize: 6.0, uppercase: false, strokeWidth: 2, bgOpacity: 0, boxRadius: 0.25, glowBlur: 6, shadow: true, letterSpacing: 0.5, positionY: 50, progressiveBuild: false, tag: 'Handwritten' },
  { id: 'viral-punch', name: 'Viral Punch', category: 'viral', fontFamily: '"Anton", sans-serif', fontWeight: '900', fontStyle: 'normal', mode: 'single', fontSize: 7.4, uppercase: true, strokeWidth: 6, bgOpacity: 0, boxRadius: 0.25, glowBlur: 10, shadow: true, letterSpacing: 1.5, positionY: 54, progressiveBuild: false, tag: 'Viral Reels' },
  { id: 'mixed-aesthetic', name: 'Mixed Aesthetic', category: 'mixed', fontFamily: '"Montserrat", sans-serif', accentFontFamily: '"Dancing Script", cursive', fontWeight: '800', fontStyle: 'normal', mode: 'word', fontSize: 5.4, uppercase: false, strokeWidth: 2, bgOpacity: 0, boxRadius: 0.3, glowBlur: 8, shadow: true, letterSpacing: 0.5, positionY: 52, progressiveBuild: true, tag: 'Mixed Font' },
  { id: 'clean-minimal', name: 'Clean Minimal', category: 'plain', fontFamily: '"DM Sans", sans-serif', fontWeight: '600', fontStyle: 'normal', mode: 'sentence', fontSize: 4.6, uppercase: false, strokeWidth: 0, bgOpacity: 0, boxRadius: 0.25, glowBlur: 0, shadow: true, letterSpacing: 0, positionY: 82, progressiveBuild: false, tag: 'Plain Clean' },
  { id: 'retro-vhs', name: 'Retro VHS', category: 'retro', fontFamily: '"VT323", monospace', fontWeight: '700', fontStyle: 'normal', mode: 'word', fontSize: 5.8, uppercase: true, strokeWidth: 2, bgOpacity: 0.5, boxRadius: 0.16, glowBlur: 12, shadow: true, letterSpacing: 2, positionY: 80, progressiveBuild: false, tag: 'Retro VHS' },
  { id: 'lyric-poetry', name: 'Lyric Poetry', category: 'lyrics', fontFamily: '"Playfair Display", serif', accentFontFamily: '"Great Vibes", cursive', fontWeight: '700', fontStyle: 'italic', mode: 'sentence', fontSize: 5.2, uppercase: false, strokeWidth: 1, bgOpacity: 0, boxRadius: 0.25, glowBlur: 6, shadow: true, letterSpacing: 0.5, positionY: 50, progressiveBuild: false, tag: 'Poetry' },
  { id: 'podcast-card', name: 'Podcast Card', category: 'box', fontFamily: '"Plus Jakarta Sans", sans-serif', fontWeight: '800', fontStyle: 'normal', mode: 'word', fontSize: 4.8, uppercase: false, strokeWidth: 0, bgOpacity: 0.88, boxRadius: 0.36, glowBlur: 0, shadow: false, letterSpacing: 0, positionY: 78, progressiveBuild: true, tag: 'Podcast' },
  { id: 'cyber-hud', name: 'Cyber HUD', category: 'neon', fontFamily: '"Orbitron", sans-serif', fontWeight: '800', fontStyle: 'normal', mode: 'word', fontSize: 4.8, uppercase: true, strokeWidth: 2, bgOpacity: 0.4, boxRadius: 0.22, glowBlur: 20, shadow: true, letterSpacing: 2.5, positionY: 75, progressiveBuild: false, tag: 'Sci-Fi' },
  { id: 'street-marker', name: 'Street Marker', category: 'viral', fontFamily: '"Permanent Marker", cursive', fontWeight: '700', fontStyle: 'normal', mode: 'word', fontSize: 5.8, uppercase: false, strokeWidth: 4, bgOpacity: 0, boxRadius: 0.25, glowBlur: 8, shadow: true, letterSpacing: 1, positionY: 64, progressiveBuild: true, tag: 'Street' },
  { id: 'comic-action', name: 'Comic Action', category: 'viral', fontFamily: '"Bangers", cursive', fontWeight: '800', fontStyle: 'normal', mode: 'single', fontSize: 7.2, uppercase: true, strokeWidth: 6, bgOpacity: 0, boxRadius: 0.25, glowBlur: 6, shadow: true, letterSpacing: 2, positionY: 56, progressiveBuild: false, tag: 'Comic' },
  { id: 'gujarati-festive', name: 'Gujarati Festive', category: 'gujarati', fontFamily: '"Shrikhand", cursive', fontWeight: '700', fontStyle: 'normal', mode: 'word', fontSize: 5.6, uppercase: false, strokeWidth: 3, bgOpacity: 0.25, boxRadius: 0.3, glowBlur: 10, shadow: true, letterSpacing: 0.5, positionY: 78, progressiveBuild: false, tag: 'Gujarati' },
  { id: 'hindi-shayari', name: 'Hindi Shayari', category: 'hindi', fontFamily: '"Rozha One", serif', accentFontFamily: '"Kalam", cursive', fontWeight: '700', fontStyle: 'normal', mode: 'word', fontSize: 5.6, uppercase: false, strokeWidth: 3, bgOpacity: 0.22, boxRadius: 0.3, glowBlur: 10, shadow: true, letterSpacing: 0.5, positionY: 78, progressiveBuild: false, tag: 'Hindi' },
]

const PROCEDURAL_COLOR_THEMES: ColorThemeRecipe[] = [
  { id: 'sig-neon', name: 'Signature Neon', textColor: '#FFFFFF', highlightColor: '#22FF88', strokeColor: '#04120B', glowColor: '#22FF88', bgColor: '#08120E' },
  { id: 'cyber-cyan', name: 'Cyber Cyan', textColor: '#F0FDFF', highlightColor: '#00E5FF', strokeColor: '#04141D', glowColor: '#00E5FF', bgColor: '#06151C' },
  { id: 'sunset-gold', name: 'Sunset Gold', textColor: '#FFFBEB', highlightColor: '#FACC15', strokeColor: '#1C1104', glowColor: '#F59E0B', bgColor: '#1C1406' },
  { id: 'rose-velvet', name: 'Rose Velvet', textColor: '#FFF1F2', highlightColor: '#FB7185', strokeColor: '#22060D', glowColor: '#F43F5E', bgColor: '#1D0810' },
  { id: 'pure-mono', name: 'Pure Mono', textColor: '#FFFFFF', highlightColor: '#E2E8F0', strokeColor: '#000000', glowColor: '#FFFFFF', bgColor: '#0B0F14' },
  { id: 'electric-violet', name: 'Electric Violet', textColor: '#F5F3FF', highlightColor: '#C084FC', strokeColor: '#160624', glowColor: '#A855F7', bgColor: '#140921' },
  { id: 'crimson-fire', name: 'Crimson Fire', textColor: '#FEF2F2', highlightColor: '#FF4D4D', strokeColor: '#1F0404', glowColor: '#EF4444', bgColor: '#1C0707' },
  { id: 'ocean-blue', name: 'Ocean Blue', textColor: '#EFF6FF', highlightColor: '#38BDF8', strokeColor: '#051226', glowColor: '#0EA5E9', bgColor: '#071426' },
  { id: 'warm-cream', name: 'Warm Cream', textColor: '#1E1410', highlightColor: '#EA580C', strokeColor: '#FFF7ED', glowColor: '#FB923C', bgColor: '#FFEDD5' },
  { id: 'acid-lime', name: 'Acid Lime', textColor: '#F7FEE7', highlightColor: '#A3E635', strokeColor: '#0D1903', glowColor: '#84CC16', bgColor: '#0E1706' },
]

const PROCEDURAL_ANIMATIONS: AnimationRecipe[] = [
  { id: 'pop', label: 'Pop' },
  { id: 'karaoke', label: 'Karaoke' },
  { id: 'glow', label: 'Glow' },
  { id: 'build', label: 'Build', progressive: true },
  { id: 'fade', label: 'Fade' },
  { id: 'slide', label: 'Slide' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'box', label: 'Pill' },
]

/**
 * Procedurally generates 16 × 10 × 8 = 1,280 unique CaptionStyle templates.
 */
export function generateCaptionTemplates(): CaptionStyle[] {
  const generated: CaptionStyle[] = []

  for (const base of PROCEDURAL_BASE_STYLES) {
    for (const theme of PROCEDURAL_COLOR_THEMES) {
      for (const anim of PROCEDURAL_ANIMATIONS) {
        const effectiveBgOpacity = anim.id === 'box' ? Math.max(0.75, base.bgOpacity) : base.bgOpacity
        generated.push(
          makeTemplate({
            presetName: `${base.name} · ${theme.name} (${anim.label})`,
            templateCategory: base.category,
            templateTag: `${base.tag} · ${anim.label}`,
            fontFamily: base.fontFamily,
            accentFontFamily: base.accentFontFamily || '',
            accentFontStyle: base.accentFontFamily ? 'italic' : 'normal',
            accentScale: base.accentFontFamily ? 1.18 : 1.0,
            fontWeight: base.fontWeight,
            fontStyle: base.fontStyle,
            mode: base.mode,
            animation: anim.id,
            textColor: theme.textColor,
            highlightColor: theme.highlightColor,
            strokeColor: theme.strokeColor,
            strokeWidth: anim.id === 'box' ? 0 : base.strokeWidth,
            glowColor: theme.glowColor,
            glowBlur: anim.id === 'glow' ? Math.max(16, base.glowBlur) : base.glowBlur,
            bgColor: theme.bgColor,
            bgOpacity: effectiveBgOpacity,
            boxRadius: base.boxRadius,
            fontSize: base.fontSize,
            positionX: 50,
            positionY: base.positionY,
            letterSpacing: base.letterSpacing,
            progressiveBuild: Boolean(anim.progressive ?? base.progressiveBuild),
            uppercase: base.uppercase,
            shadow: effectiveBgOpacity < 0.5 && base.shadow,
          })
        )
      }
    }
  }

  return generated
}

const PROCEDURAL_TEMPLATES: CaptionStyle[] = generateCaptionTemplates()

// Merge all templates with deduplication by presetName (24 Flagship + 84 Curated + 1,280 Procedural = 1,388)
export const ALL_CAPTION_TEMPLATES: CaptionStyle[] = (() => {
  const seen = new Set<string>()
  const merged: CaptionStyle[] = []
  for (const t of [...FLAGSHIP_TEMPLATES, ...GENERATED_TEMPLATES, ...PROCEDURAL_TEMPLATES]) {
    if (seen.has(t.presetName)) continue
    seen.add(t.presetName)
    merged.push(t)
  }
  return merged
})()