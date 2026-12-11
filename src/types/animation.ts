export type EntranceAnimationType =
  | 'none'
  | 'fadeIn'
  | 'slideUp'
  | 'slideDown'
  | 'slideLeft'
  | 'slideRight'
  | 'zoomIn'
  | 'popIn'
  | 'typewriter'
  | 'letterReveal'
  | 'wordReveal'
  | 'maskReveal'
  | 'scaleReveal'
  | 'rotateIn'
  | 'blurReveal'

export type ExitAnimationType =
  | 'none'
  | 'fadeOut'
  | 'slideOut'
  | 'zoomOut'
  | 'shrink'
  | 'blurOut'
  | 'rotateOut'
  | 'letterDisappear'
  | 'wordDisappear'

export type ContinuousAnimationType =
  | 'none'
  | 'floating'
  | 'pulse'
  | 'bounce'
  | 'shake'
  | 'wave'
  | 'swing'
  | 'rotate'
  | 'glowPulse'
  | 'neonFlicker'
  | 'trackingAnimation'
  | 'glitchLoop'

export type EasingName =
  | 'linear'
  | 'easeIn'
  | 'easeOut'
  | 'easeInOut'
  | 'cubicBezier'

export type CubicBezierPoints = [number, number, number, number]

export type AnimationGranularity = 'sentence' | 'word' | 'letter' | 'line'
export type AnimationDirection = 'normal' | 'reverse' | 'alternate'
export type TransformOrigin = 'center' | 'top' | 'bottom' | 'left' | 'right'

export interface KaraokeSettings {
  enabled: boolean
  activeWordColor: string
  activeWordBg: string
  activeWordScale: number
  activeWordGlow: number
  progressiveReveal: boolean
}

export interface LayerAnimationConfig {
  entrance: EntranceAnimationType
  entranceDuration: number
  entranceDelay: number

  exit: ExitAnimationType
  exitDuration: number

  continuous: ContinuousAnimationType
  continuousSpeed: number
  continuousIntensity: number

  easing: EasingName
  cubicBezier: CubicBezierPoints
  direction: AnimationDirection
  loop: boolean
  repeatCount: number
  transformOrigin: TransformOrigin

  granularity: AnimationGranularity
  staggerOrder: 'forward' | 'reverse' | 'center'
  wordStaggerDelay: number
  letterStaggerDelay: number
  animateWordSpacing: number
  animateLetterSpacing: number

  karaoke: KaraokeSettings
}

export type KeyframeProperty =
  | 'x'
  | 'y'
  | 'scale'
  | 'rotation'
  | 'opacity'
  | 'blur'
  | 'glowBlur'
  | 'shadowBlur'
  | 'color'

export interface KeyframePoint {
  id: string
  /** Time in seconds relative to the layer's startTime */
  time: number
  property: KeyframeProperty
  value: number | string
  easing: EasingName
  cubicBezier?: CubicBezierPoints
}

export interface WordTimestamp {
  id: string
  text: string
  start: number
  end: number
  source: 'manual' | 'estimated' | 'onset' | 'tts'
}

export interface EvaluatedTransform {
  x: number
  y: number
  scaleX: number
  scaleY: number
  rotation: number
  opacity: number
  blur: number
  glowBlur: number
  shadowBlur: number
  colorOverride?: string
  letterSpacingDelta: number
  wordSpacingDelta: number
  maskProgress: number // 0..1
  glitchShift: number
}

export const DEFAULT_LAYER_ANIMATION: LayerAnimationConfig = {
  entrance: 'fadeIn',
  entranceDuration: 0.65,
  entranceDelay: 0,
  exit: 'fadeOut',
  exitDuration: 0.45,
  continuous: 'none',
  continuousSpeed: 1,
  continuousIntensity: 0.5,
  easing: 'easeOut',
  cubicBezier: [0.22, 1, 0.36, 1],
  direction: 'normal',
  loop: false,
  repeatCount: 1,
  transformOrigin: 'center',
  granularity: 'sentence',
  staggerOrder: 'forward',
  wordStaggerDelay: 0.08,
  letterStaggerDelay: 0.035,
  animateWordSpacing: 0,
  animateLetterSpacing: 0,
  karaoke: {
    enabled: false,
    activeWordColor: '#22FF88',
    activeWordBg: 'rgba(0, 229, 255, 0.22)',
    activeWordScale: 1.12,
    activeWordGlow: 14,
    progressiveReveal: false,
  },
}