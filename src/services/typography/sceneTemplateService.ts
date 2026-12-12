import { DEFAULT_LAYER_ANIMATION, type LayerAnimationConfig } from '../../types/animation'
import {
  DEFAULT_BACKGROUND,
  DEFAULT_SCENE_VFX,
  DEFAULT_TEXT_EFFECTS,
  type BackgroundConfig,
  type ColorFillConfig,
  type SceneVisualEffects,
  type ShapeLayer,
  type StudioLayer,
  type TextEffectsConfig,
  type TextLayer,
  type TypographyProject,
} from '../../types/typography'
import { renderTypographyScene } from '../../engines/typography/canvasRenderer'

export interface SceneTemplate {
  id: string
  name: string
  categoryLabel: string
  description: string
  tier: 'FREE' | 'FUTURE_PRO'
  recommendedDuration: number
  background: BackgroundConfig
  visualEffects: SceneVisualEffects
  layers: StudioLayer[]
}

function solidFill(color: string): ColorFillConfig {
  return {
    type: 'solid',
    color,
    angle: 135,
    stops: [
      { offset: 0, color },
      { offset: 1, color },
    ],
  }
}

function linearFill(angle: number, c1: string, c2: string, c3?: string): ColorFillConfig {
  return {
    type: 'linearGradient',
    color: c1,
    angle,
    stops: c3
      ? [
          { offset: 0, color: c1 },
          { offset: 0.5, color: c2 },
          { offset: 1, color: c3 },
        ]
      : [
          { offset: 0, color: c1 },
          { offset: 1, color: c2 },
        ],
  }
}

function anim(overrides: Partial<LayerAnimationConfig>): LayerAnimationConfig {
  return {
    ...DEFAULT_LAYER_ANIMATION,
    karaoke: { ...DEFAULT_LAYER_ANIMATION.karaoke, ...(overrides.karaoke || {}) },
    ...overrides,
  }
}

function fx(overrides: Partial<TextEffectsConfig>): TextEffectsConfig {
  return { ...DEFAULT_TEXT_EFFECTS, ...overrides }
}

function bgGrad(c1: string, c2: string, c3: string, angle: number = 135): BackgroundConfig {
  return {
    ...DEFAULT_BACKGROUND,
    type: 'animatedGradient',
    color: c1,
    gradientAngle: angle,
    gradientStops: [
      { offset: 0, color: c1 },
      { offset: 0.5, color: c2 },
      { offset: 1, color: c3 },
    ],
  }
}

function makeText(overrides: Partial<TextLayer> & { id: string; name: string; text: string }): TextLayer {
  return {
    kind: 'text',
    role: 'heading',
    visible: true,
    locked: false,
    x: 50,
    y: 50,
    width: 84,
    height: 24,
    rotation: 0,
    opacity: 1,
    scale: 1,
    startTime: 0,
    endTime: 6,
    zIndex: 1,
    fontFamily: "'Montserrat', sans-serif",
    fontSize: 72,
    fontWeight: 800,
    italic: false,
    underline: false,
    textCase: 'none',
    textAlign: 'center',
    letterSpacing: 1,
    wordSpacing: 0,
    lineHeight: 1.18,
    fill: solidFill('#FFFFFF'),
    effects: { ...DEFAULT_TEXT_EFFECTS },
    animation: { ...DEFAULT_LAYER_ANIMATION },
    keyframes: [],
    ...overrides,
  }
}

function makeShape(overrides: Partial<ShapeLayer> & { id: string; name: string }): ShapeLayer {
  return {
    kind: 'shape',
    shapeType: 'roundedRect',
    visible: true,
    locked: false,
    x: 50,
    y: 50,
    width: 60,
    height: 10,
    rotation: 0,
    opacity: 0.9,
    scale: 1,
    startTime: 0,
    endTime: 6,
    zIndex: 1,
    fill: solidFill('#0EA5E9'),
    strokeColor: '#FFFFFF',
    strokeWidth: 0,
    borderRadius: 16,
    glowBlur: 0,
    glowColor: '#00E5FF',
    animation: { ...DEFAULT_LAYER_ANIMATION },
    keyframes: [],
    ...overrides,
  }
}

export const BUILTIN_SCENE_TEMPLATES: SceneTemplate[] = [
  {
    id: 'scene-breaking-news',
    name: 'Breaking News Broadcast',
    categoryLabel: 'News',
    description: 'Live badge, lower-third bar, bold headline & ticker.',
    tier: 'FREE',
    recommendedDuration: 6,
    background: bgGrad('#070B14', '#162036', '#05080F', 150),
    visualEffects: { ...DEFAULT_SCENE_VFX, vignetteIntensity: 0.45 },
    layers: [
      makeShape({
        id: 'bn-bar',
        name: 'News Bar Backdrop',
        shapeType: 'roundedRect',
        x: 50,
        y: 66,
        width: 88,
        height: 22,
        opacity: 0.92,
        fill: linearFill(90, '#0F172A', '#1E293B'),
        strokeColor: '#EF4444',
        strokeWidth: 3,
        borderRadius: 18,
        zIndex: 1,
        animation: anim({ entrance: 'slideLeft', entranceDuration: 0.45 }),
      }),
      makeShape({
        id: 'bn-pill',
        name: 'LIVE Red Pill',
        shapeType: 'badge',
        x: 24,
        y: 52,
        width: 28,
        height: 5.5,
        fill: solidFill('#DC2626'),
        glowBlur: 14,
        glowColor: '#EF4444',
        zIndex: 2,
        animation: anim({ entrance: 'popIn', entranceDuration: 0.4, continuous: 'pulse', continuousIntensity: 0.3 }),
      }),
      makeText({
        id: 'bn-live',
        name: 'LIVE Label',
        role: 'subtitle',
        text: '● LIVE BREAKING',
        x: 24,
        y: 52,
        width: 30,
        fontSize: 28,
        fontWeight: 900,
        textCase: 'uppercase',
        letterSpacing: 2,
        zIndex: 3,
        effects: fx({ dropShadowEnabled: false }),
        animation: anim({ entrance: 'fadeIn', entranceDuration: 0.35 }),
      }),
      makeText({
        id: 'bn-head',
        name: 'Breaking Headline',
        role: 'heading',
        text: 'MAJOR UPDATE TODAY',
        x: 50,
        y: 63,
        width: 80,
        fontFamily: "'Anton', sans-serif",
        fontSize: 78,
        fontWeight: 800,
        textCase: 'uppercase',
        letterSpacing: 2,
        zIndex: 4,
        animation: anim({ entrance: 'slideLeft', entranceDelay: 0.15, entranceDuration: 0.5 }),
      }),
      makeText({
        id: 'bn-sub',
        name: 'Ticker Subline',
        role: 'subtitle',
        text: 'Exclusive Report · Full Details Inside',
        x: 50,
        y: 72,
        width: 78,
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        fontSize: 34,
        fontWeight: 700,
        fill: solidFill('#FDE047'),
        zIndex: 5,
        animation: anim({ entrance: 'fadeIn', entranceDelay: 0.35, entranceDuration: 0.45 }),
      }),
    ],
  },
  {
    id: 'scene-cinematic-intro',
    name: 'Epic Cinema Title Intro',
    categoryLabel: 'Cinematic',
    description: 'Tracked studio credit, metallic title, accent divider & grain.',
    tier: 'FUTURE_PRO',
    recommendedDuration: 7,
    background: bgGrad('#030508', '#101B28', '#020305', 165),
    visualEffects: {
      ...DEFAULT_SCENE_VFX,
      filmGrainEnabled: true,
      filmGrainIntensity: 0.25,
      lightLeaksEnabled: true,
      lightLeaksIntensity: 0.3,
      lightLeaksColor: '#38BDF8',
      vignetteIntensity: 0.55,
    },
    layers: [
      makeText({
        id: 'cin-kicker',
        name: 'Studio Presents',
        role: 'subtitle',
        text: 'SIGNATURE STUDIO PRESENTS',
        x: 50,
        y: 38,
        width: 82,
        fontFamily: "'Space Grotesk', sans-serif",
        fontSize: 28,
        fontWeight: 600,
        letterSpacing: 12,
        fill: solidFill('#94A3B8'),
        zIndex: 1,
        animation: anim({ entrance: 'fadeIn', entranceDuration: 0.9 }),
      }),
      makeText({
        id: 'cin-title',
        name: 'Main Cinema Title',
        role: 'heading',
        text: 'THE ORIGIN',
        x: 50,
        y: 49,
        width: 88,
        fontFamily: "'Cinzel', serif",
        fontSize: 96,
        fontWeight: 800,
        textCase: 'uppercase',
        letterSpacing: 10,
        zIndex: 2,
        effects: fx({
          material: 'metallicGold',
          bevelEnabled: true,
          bevelStrength: 2,
          dropShadowBlur: 24,
        }),
        animation: anim({
          entrance: 'blurReveal',
          entranceDelay: 0.25,
          entranceDuration: 1.1,
          animateLetterSpacing: 14,
          continuous: 'trackingAnimation',
          continuousIntensity: 0.25,
        }),
      }),
      makeShape({
        id: 'cin-line',
        name: 'Gold Accent Line',
        shapeType: 'line',
        x: 50,
        y: 57,
        width: 36,
        height: 0.5,
        fill: linearFill(90, '#78350F', '#F5D061', '#78350F'),
        glowBlur: 10,
        glowColor: '#F59E0B',
        zIndex: 3,
        animation: anim({ entrance: 'scaleReveal', entranceDelay: 0.5, entranceDuration: 0.7 }),
      }),
      makeText({
        id: 'cin-foot',
        name: 'Release Subtitle',
        role: 'paragraph',
        text: 'A VISUAL STORY · 2026',
        x: 50,
        y: 63,
        width: 72,
        fontFamily: "'Space Grotesk', sans-serif",
        fontSize: 26,
        fontWeight: 600,
        letterSpacing: 8,
        fill: solidFill('#E2E8F0'),
        zIndex: 4,
        animation: anim({ entrance: 'slideUp', entranceDelay: 0.75, entranceDuration: 0.7 }),
      }),
    ],
  },
  {
    id: 'scene-motivational-reels',
    name: 'Viral Reels Mindset Stack',
    categoryLabel: 'Social Reels',
    description: 'Hook, Karaoke word-pop headline, CTA pill & particles.',
    tier: 'FREE',
    recommendedDuration: 6,
    background: bgGrad('#060B10', '#0F2533', '#070E14', 135),
    visualEffects: {
      ...DEFAULT_SCENE_VFX,
      particlesEnabled: true,
      particlesDensity: 40,
      particlesColor: '#22FF88',
      vignetteIntensity: 0.35,
    },
    layers: [
      makeText({
        id: 'mot-hook',
        name: 'Top Hook',
        role: 'subtitle',
        text: 'STOP WAITING',
        x: 50,
        y: 35,
        width: 80,
        fontFamily: "'Montserrat', sans-serif",
        fontSize: 42,
        fontWeight: 800,
        letterSpacing: 6,
        fill: solidFill('#00E5FF'),
        zIndex: 1,
        animation: anim({ entrance: 'slideDown', entranceDuration: 0.5 }),
      }),
      makeText({
        id: 'mot-main',
        name: 'Karaoke Impact Quote',
        role: 'heading',
        text: 'BUILD YOUR OWN FUTURE',
        x: 50,
        y: 50,
        width: 86,
        fontFamily: "'Montserrat', sans-serif",
        fontSize: 88,
        fontWeight: 900,
        textCase: 'uppercase',
        lineHeight: 1.15,
        zIndex: 2,
        effects: fx({
          strokeEnabled: true,
          strokeColor: '#000000',
          strokeWidth: 6,
          dropShadowBlur: 18,
        }),
        animation: anim({
          entrance: 'popIn',
          granularity: 'word',
          wordStaggerDelay: 0.14,
          karaoke: {
            enabled: true,
            activeWordColor: '#080D10',
            activeWordBg: '#22FF88',
            activeWordScale: 1.14,
            activeWordGlow: 14,
            progressiveReveal: false,
          },
        }),
      }),
      makeShape({
        id: 'mot-cta-bg',
        name: 'CTA Pill Shape',
        shapeType: 'badge',
        x: 50,
        y: 67,
        width: 44,
        height: 6,
        fill: linearFill(90, '#00E5FF', '#22FF88'),
        glowBlur: 16,
        glowColor: '#22FF88',
        zIndex: 3,
        animation: anim({ entrance: 'zoomIn', entranceDelay: 0.65, entranceDuration: 0.45 }),
      }),
      makeText({
        id: 'mot-cta-txt',
        name: 'CTA Label',
        role: 'subtitle',
        text: 'START TODAY →',
        x: 50,
        y: 67,
        width: 44,
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        fontSize: 32,
        fontWeight: 900,
        fill: solidFill('#05080D'),
        effects: fx({ dropShadowEnabled: false }),
        zIndex: 4,
        animation: anim({ entrance: 'fadeIn', entranceDelay: 0.75, entranceDuration: 0.35 }),
      }),
    ],
  },
  {
    id: 'scene-business-promo',
    name: 'Brand Sale Promo Card',
    categoryLabel: 'Business',
    description: 'Glass promo card, offer badge, 3D discount & shop CTA.',
    tier: 'FREE',
    recommendedDuration: 6,
    background: bgGrad('#071224', '#16355C', '#081426', 145),
    visualEffects: { ...DEFAULT_SCENE_VFX, vignetteIntensity: 0.3 },
    layers: [
      makeShape({
        id: 'biz-card',
        name: 'Promo Card Box',
        shapeType: 'roundedRect',
        x: 50,
        y: 50,
        width: 82,
        height: 44,
        opacity: 0.85,
        fill: linearFill(135, '#0F172A', '#1E293B'),
        strokeColor: '#38BDF8',
        strokeWidth: 3,
        borderRadius: 32,
        glowBlur: 24,
        glowColor: '#0EA5E9',
        zIndex: 1,
        animation: anim({ entrance: 'zoomIn', entranceDuration: 0.55 }),
      }),
      makeText({
        id: 'biz-tag',
        name: 'Offer Tag',
        role: 'subtitle',
        text: 'LIMITED TIME OFFER',
        x: 50,
        y: 37,
        width: 72,
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        fontSize: 30,
        fontWeight: 800,
        letterSpacing: 5,
        fill: solidFill('#38BDF8'),
        zIndex: 2,
        animation: anim({ entrance: 'slideDown', entranceDelay: 0.2, entranceDuration: 0.45 }),
      }),
      makeText({
        id: 'biz-main',
        name: 'Discount Headline',
        role: 'heading',
        text: 'FLAT 50% OFF',
        x: 50,
        y: 49,
        width: 76,
        fontFamily: "'Montserrat', sans-serif",
        fontSize: 84,
        fontWeight: 900,
        fill: linearFill(180, '#FFFFFF', '#7DD3FC'),
        effects: fx({
          extrusion3DEnabled: true,
          extrusionDepth: 8,
          extrusionColor: '#0369A1',
        }),
        zIndex: 3,
        animation: anim({ entrance: 'popIn', entranceDelay: 0.35, entranceDuration: 0.55 }),
      }),
      makeText({
        id: 'biz-sub',
        name: 'Website / Contact',
        role: 'paragraph',
        text: 'Order Now · Free Home Delivery',
        x: 50,
        y: 61,
        width: 74,
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        fontSize: 34,
        fontWeight: 600,
        fill: solidFill('#E2E8F0'),
        zIndex: 4,
        animation: anim({ entrance: 'slideUp', entranceDelay: 0.55, entranceDuration: 0.45 }),
      }),
    ],
  },
  {
    id: 'scene-romantic-lyrics',
    name: 'Aesthetic Lyrics Video',
    categoryLabel: 'Lyrics',
    description: 'Now Playing tag, cursive lyric reveal, second line & warm glow.',
    tier: 'FUTURE_PRO',
    recommendedDuration: 7,
    background: bgGrad('#1D0919', '#5A193A', '#260B1E', 135),
    visualEffects: {
      ...DEFAULT_SCENE_VFX,
      particlesEnabled: true,
      particlesDensity: 35,
      particlesColor: '#F9A8D4',
      lightLeaksEnabled: true,
      lightLeaksIntensity: 0.35,
      lightLeaksColor: '#FB7185',
      vignetteIntensity: 0.45,
    },
    layers: [
      makeText({
        id: 'lyr-tag',
        name: 'Now Playing Label',
        role: 'subtitle',
        text: '♪  NOW PLAYING',
        x: 50,
        y: 35,
        width: 68,
        fontFamily: "'Space Grotesk', sans-serif",
        fontSize: 28,
        fontWeight: 700,
        letterSpacing: 6,
        fill: solidFill('#F9A8D4'),
        zIndex: 1,
        animation: anim({ entrance: 'fadeIn', entranceDuration: 0.6 }),
      }),
      makeText({
        id: 'lyr-line1',
        name: 'Primary Lyric Line',
        role: 'heading',
        text: 'Dil Se Mehsoos Karo',
        x: 50,
        y: 48,
        width: 86,
        fontFamily: "'Great Vibes', cursive",
        fontSize: 98,
        fontWeight: 700,
        fill: solidFill('#FFF1F2'),
        effects: fx({
          outerGlowEnabled: true,
          outerGlowColor: '#FB7185',
          outerGlowBlur: 20,
        }),
        zIndex: 2,
        animation: anim({
          entrance: 'slideUp',
          granularity: 'word',
          wordStaggerDelay: 0.22,
          entranceDuration: 0.75,
        }),
      }),
      makeShape({
        id: 'lyr-line',
        name: 'Soft Glow Divider',
        shapeType: 'line',
        x: 50,
        y: 57,
        width: 30,
        height: 0.4,
        fill: linearFill(90, '#BE185D', '#FBCFE8', '#BE185D'),
        zIndex: 3,
        animation: anim({ entrance: 'scaleReveal', entranceDelay: 0.6, entranceDuration: 0.6 }),
      }),
      makeText({
        id: 'lyr-line2',
        name: 'Second Lyric Line',
        role: 'subtitle',
        text: 'Har Lamha Khaas Hai',
        x: 50,
        y: 63,
        width: 80,
        fontFamily: "'Playfair Display', serif",
        fontSize: 46,
        fontWeight: 700,
        italic: true,
        fill: solidFill('#FDE68A'),
        zIndex: 4,
        animation: anim({
          entrance: 'fadeIn',
          entranceDelay: 1.2,
          entranceDuration: 0.85,
          continuous: 'floating',
          continuousIntensity: 0.25,
        }),
      }),
    ],
  },
  {
    id: 'scene-festival-gujarati',
    name: 'Shubh Festival Greeting (GU/HI)',
    categoryLabel: 'Festival',
    description: 'Gujarati/Hindi Unicode-safe festive gold title, star badge & wish.',
    tier: 'FUTURE_PRO',
    recommendedDuration: 6,
    background: bgGrad('#24070D', '#6E141C', '#1C060A', 150),
    visualEffects: {
      ...DEFAULT_SCENE_VFX,
      particlesEnabled: true,
      particlesDensity: 48,
      particlesColor: '#FDE047',
      lightLeaksEnabled: true,
      lightLeaksIntensity: 0.3,
      lightLeaksColor: '#F59E0B',
      vignetteIntensity: 0.42,
    },
    layers: [
      makeShape({
        id: 'fest-star',
        name: 'Golden Star Ornament',
        shapeType: 'star',
        x: 50,
        y: 31,
        width: 12,
        height: 7,
        fill: linearFill(180, '#FEF08A', '#F59E0B'),
        glowBlur: 18,
        glowColor: '#F59E0B',
        zIndex: 1,
        animation: anim({ entrance: 'popIn', continuous: 'rotate', continuousSpeed: 0.35, continuousIntensity: 0.5 }),
      }),
      makeText({
        id: 'fest-top',
        name: 'Top Greeting (GU)',
        role: 'subtitle',
        text: 'હાર્દિક શુભેચ્છાઓ',
        x: 50,
        y: 41,
        width: 82,
        fontFamily: "'Noto Sans Gujarati', sans-serif",
        fontSize: 44,
        fontWeight: 700,
        fill: solidFill('#FEF3C7'),
        zIndex: 2,
        animation: anim({ entrance: 'fadeIn', entranceDelay: 0.2, entranceDuration: 0.65 }),
      }),
      makeText({
        id: 'fest-main',
        name: 'Main Festival Title',
        role: 'heading',
        text: 'શુભ ઉત્સવ',
        x: 50,
        y: 52,
        width: 86,
        fontFamily: "'Shrikhand', 'Rozha One', serif",
        fontSize: 102,
        fontWeight: 700,
        lineHeight: 1.3,
        effects: fx({
          material: 'metallicGold',
          strokeEnabled: true,
          strokeColor: '#450A0A',
          strokeWidth: 4,
          outerGlowEnabled: true,
          outerGlowColor: '#F59E0B',
          outerGlowBlur: 22,
        }),
        zIndex: 3,
        animation: anim({
          entrance: 'zoomIn',
          entranceDelay: 0.35,
          entranceDuration: 0.8,
          continuous: 'floating',
          continuousIntensity: 0.3,
        }),
      }),
      makeText({
        id: 'fest-wish',
        name: 'Bottom Wish Line',
        role: 'paragraph',
        text: 'તમારું જીવન ખુશીઓથી ભરાઈ જાય',
        x: 50,
        y: 65,
        width: 82,
        fontFamily: "'Noto Sans Gujarati', sans-serif",
        fontSize: 36,
        fontWeight: 600,
        fill: solidFill('#FDE68A'),
        zIndex: 4,
        animation: anim({ entrance: 'slideUp', entranceDelay: 0.7, entranceDuration: 0.65 }),
      }),
    ],
  },
]

/**
 * Clones a SceneTemplate into fresh layers with unique IDs scaled to target duration.
 */
export function instantiateSceneTemplate(template: SceneTemplate): {
  duration: number
  background: BackgroundConfig
  visualEffects: SceneVisualEffects
  layers: StudioLayer[]
} {
  const stamp = Date.now()
  const clonedLayers = (JSON.parse(JSON.stringify(template.layers)) as StudioLayer[]).map(
    (layer, idx) => ({
      ...layer,
      id: `${layer.id}-${stamp}-${idx}`,
      endTime: template.recommendedDuration,
    })
  )

  return {
    duration: template.recommendedDuration,
    background: JSON.parse(JSON.stringify(template.background)) as BackgroundConfig,
    visualEffects: JSON.parse(JSON.stringify(template.visualEffects)) as SceneVisualEffects,
    layers: clonedLayers,
  }
}

const sceneThumbCache = new Map<string, string>()

/**
 * Generates an actual Canvas-rendered thumbnail of the full multi-layer scene.
 */
export function renderSceneTemplateThumbnail(template: SceneTemplate): string {
  const cached = sceneThumbCache.get(template.id)
  if (cached) return cached
  if (typeof document === 'undefined') return ''

  const canvas = document.createElement('canvas')
  canvas.width = 360
  canvas.height = 200
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const miniProject: TypographyProject = {
    schemaVersion: 1,
    id: template.id,
    name: template.name,
    createdAt: 0,
    updatedAt: 0,
    aspectRatio: '16:9',
    width: 360,
    height: 200,
    fps: 30,
    duration: template.recommendedDuration,
    background: template.background,
    visualEffects: template.visualEffects,
    layers: template.layers.map((l) => ({
      ...l,
      animation: {
        ...l.animation,
        entrance: 'none',
        exit: 'none',
        continuous: 'none',
      },
    })),
    audioTracks: [],
  }

  renderTypographyScene(ctx, miniProject, 2.0, { showTransparentCheckerboard: true })
  const dataUrl = canvas.toDataURL('image/png')
  sceneThumbCache.set(template.id, dataUrl)
  return dataUrl
}