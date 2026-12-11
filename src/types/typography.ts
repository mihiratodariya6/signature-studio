import type { KeyframePoint, LayerAnimationConfig, WordTimestamp } from './animation'
import type { AudioTrackClip } from './voice'

export type AspectRatioPreset = '9:16' | '16:9' | '1:1' | '4:5' | 'custom'
export type LayerKind = 'text' | 'shape' | 'image' | 'video'
export type TextRole = 'heading' | 'subtitle' | 'paragraph' | 'custom'
export type TextAlignMode = 'left' | 'center' | 'right'
export type TextCaseMode = 'none' | 'uppercase' | 'lowercase'

export type FillType = 'solid' | 'linearGradient' | 'radialGradient'

export interface GradientStop {
  offset: number // 0..1
  color: string
}

export interface ColorFillConfig {
  type: FillType
  color: string
  angle: number // degrees for linear gradient
  stops: GradientStop[]
}

export type MaterialEffectPreset =
  | 'none'
  | 'metallicGold'
  | 'silver'
  | 'chrome'
  | 'glass'
  | 'fire'

export interface TextEffectsConfig {
  material: MaterialEffectPreset
  strokeEnabled: boolean
  strokeColor: string
  strokeWidth: number

  dropShadowEnabled: boolean
  dropShadowColor: string
  dropShadowBlur: number
  dropShadowOffsetX: number
  dropShadowOffsetY: number

  innerShadowEnabled: boolean
  innerShadowColor: string
  innerShadowBlur: number

  outerGlowEnabled: boolean
  outerGlowColor: string
  outerGlowBlur: number

  neonGlowEnabled: boolean
  neonGlowColor: string
  neonGlowIntensity: number

  blur: number

  backgroundBoxEnabled: boolean
  backgroundBoxColor: string
  backgroundBoxOpacity: number
  backgroundBoxRadius: number
  backgroundBoxPaddingX: number
  backgroundBoxPaddingY: number

  embossEnabled: boolean
  embossDepth: number

  bevelEnabled: boolean
  bevelStrength: number

  extrusion3DEnabled: boolean
  extrusionDepth: number
  extrusionAngle: number
  extrusionColor: string

  glitchEnabled: boolean
  glitchIntensity: number

  distortionEnabled: boolean
  distortionAmplitude: number
  distortionFrequency: number
}

export interface BaseLayer {
  id: string
  name: string
  kind: LayerKind
  visible: boolean
  locked: boolean
  /** Normalized canvas coordinates (0..100%) */
  x: number
  y: number
  /** Normalized width / height (percentage of canvas) */
  width: number
  height: number
  rotation: number
  opacity: number // 0..1
  scale: number
  startTime: number
  endTime: number
  zIndex: number
  animation: LayerAnimationConfig
  keyframes: KeyframePoint[]
}

export interface TextLayer extends BaseLayer {
  kind: 'text'
  role: TextRole
  text: string
  fontFamily: string
  /** Font size in reference 1080p pixels (scales cleanly to export resolution) */
  fontSize: number
  fontWeight: number
  italic: boolean
  underline: boolean
  textCase: TextCaseMode
  textAlign: TextAlignMode
  letterSpacing: number
  wordSpacing: number
  lineHeight: number
  fill: ColorFillConfig
  effects: TextEffectsConfig
  wordTimestamps?: WordTimestamp[]
}

export type ShapeType = 'rectangle' | 'roundedRect' | 'circle' | 'line' | 'star' | 'badge'

export interface ShapeLayer extends BaseLayer {
  kind: 'shape'
  shapeType: ShapeType
  fill: ColorFillConfig
  strokeColor: string
  strokeWidth: number
  borderRadius: number
  glowBlur: number
  glowColor: string
}

export interface MediaLayer extends BaseLayer {
  kind: 'image' | 'video'
  src: string
  fileName: string
  fit: 'cover' | 'contain'
  borderRadius: number
  mediaOffset: number
}

export type StudioLayer = TextLayer | ShapeLayer | MediaLayer

export type BackgroundType =
  | 'solid'
  | 'gradient'
  | 'animatedGradient'
  | 'image'
  | 'video'
  | 'transparent'

export interface BackgroundConfig {
  type: BackgroundType
  color: string
  gradientAngle: number
  gradientStops: GradientStop[]
  animationSpeed: number
  mediaSrc: string | null
  mediaFileName: string | null
  blur: number
  dimOpacity: number
}

export interface SceneVisualEffects {
  particlesEnabled: boolean
  particlesDensity: number // 0..100
  particlesColor: string

  lightLeaksEnabled: boolean
  lightLeaksIntensity: number // 0..1
  lightLeaksColor: string

  filmGrainEnabled: boolean
  filmGrainIntensity: number // 0..1

  vignetteEnabled: boolean
  vignetteIntensity: number // 0..1

  noiseEnabled: boolean
  noiseIntensity: number // 0..1

  motionBlurEnabled: boolean
  motionBlurStrength: number // 0..1

  gradientOverlayEnabled: boolean
  gradientOverlayOpacity: number // 0..1
  gradientOverlayColors: [string, string]
}

export interface TypographyProject {
  schemaVersion: 1
  id: string
  name: string
  createdAt: number
  updatedAt: number
  aspectRatio: AspectRatioPreset
  width: number
  height: number
  fps: 24 | 30 | 60
  duration: number
  background: BackgroundConfig
  visualEffects: SceneVisualEffects
  layers: StudioLayer[]
  audioTracks: AudioTrackClip[]
}

export type PresetCategoryId =
  | 'luxury-gold'
  | 'silver-chrome'
  | 'neon-cyberpunk'
  | 'romantic-lyrics'
  | 'cinematic-titles'
  | 'bold-news'
  | 'documentary-titles'
  | 'gaming-typography'
  | 'motivational-quotes'
  | 'social-reels'
  | 'business-promo'
  | 'festival-greetings'
  | 'minimal-modern'
  | 'glass-typography'
  | 'fire-typography'
  | 'glitch-typography'
  | '3d-extruded'
  | 'retro-typography'
  | 'gradient-typography'
  | 'elegant-wedding'

export interface TypographyPreset {
  id: string
  name: string
  category: PresetCategoryId
  categoryLabel: string
  sampleText: string
  tier: 'FREE' | 'FUTURE_PRO'
  isCustom?: boolean
  fontFamily: string
  fontSize: number
  fontWeight: number
  italic: boolean
  underline: boolean
  textCase: TextCaseMode
  letterSpacing: number
  lineHeight: number
  fill: ColorFillConfig
  effects: TextEffectsConfig
  animation: LayerAnimationConfig
  recommendedBg: BackgroundConfig
}

export const DEFAULT_TEXT_EFFECTS: TextEffectsConfig = {
  material: 'none',
  strokeEnabled: false,
  strokeColor: '#000000',
  strokeWidth: 4,
  dropShadowEnabled: true,
  dropShadowColor: 'rgba(0,0,0,0.75)',
  dropShadowBlur: 14,
  dropShadowOffsetX: 0,
  dropShadowOffsetY: 6,
  innerShadowEnabled: false,
  innerShadowColor: 'rgba(0,0,0,0.65)',
  innerShadowBlur: 8,
  outerGlowEnabled: false,
  outerGlowColor: '#00E5FF',
  outerGlowBlur: 18,
  neonGlowEnabled: false,
  neonGlowColor: '#22FF88',
  neonGlowIntensity: 22,
  blur: 0,
  backgroundBoxEnabled: false,
  backgroundBoxColor: '#0B1218',
  backgroundBoxOpacity: 0.72,
  backgroundBoxRadius: 16,
  backgroundBoxPaddingX: 28,
  backgroundBoxPaddingY: 16,
  embossEnabled: false,
  embossDepth: 2,
  bevelEnabled: false,
  bevelStrength: 2,
  extrusion3DEnabled: false,
  extrusionDepth: 10,
  extrusionAngle: 135,
  extrusionColor: '#0E1726',
  glitchEnabled: false,
  glitchIntensity: 0.4,
  distortionEnabled: false,
  distortionAmplitude: 8,
  distortionFrequency: 2.5,
}

export const DEFAULT_BACKGROUND: BackgroundConfig = {
  type: 'animatedGradient',
  color: '#080D10',
  gradientAngle: 135,
  gradientStops: [
    { offset: 0, color: '#060A0F' },
    { offset: 0.5, color: '#0D1C26' },
    { offset: 1, color: '#0A0F1D' },
  ],
  animationSpeed: 0.45,
  mediaSrc: null,
  mediaFileName: null,
  blur: 0,
  dimOpacity: 0.3,
}

export const DEFAULT_SCENE_VFX: SceneVisualEffects = {
  particlesEnabled: false,
  particlesDensity: 35,
  particlesColor: '#00E5FF',
  lightLeaksEnabled: false,
  lightLeaksIntensity: 0.35,
  lightLeaksColor: '#A855F7',
  filmGrainEnabled: false,
  filmGrainIntensity: 0.2,
  vignetteEnabled: true,
  vignetteIntensity: 0.35,
  noiseEnabled: false,
  noiseIntensity: 0.15,
  motionBlurEnabled: false,
  motionBlurStrength: 0.25,
  gradientOverlayEnabled: false,
  gradientOverlayOpacity: 0.25,
  gradientOverlayColors: ['#00E5FF', '#8B5CF6'],
}