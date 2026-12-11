import type { EvaluatedTransform, LayerAnimationConfig, WordTimestamp } from '../../types/animation'
import type { BaseLayer } from '../../types/typography'
import { applyEasing, clamp01, easeOutBack, evaluateKeyframes } from './keyframeEngine'

export interface UnitMotionTransform {
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
  opacity: number
  blur: number
  visible: boolean
}

/**
 * Evaluates the overall layer transform at project time `projectTime`
 * combining base properties, keyframes, entrance, exit, and continuous motion.
 */
export function evaluateLayerTransform(
  layer: BaseLayer,
  projectTime: number,
  canvasWidth: number,
  canvasHeight: number
): EvaluatedTransform {
  const duration = Math.max(0.1, layer.endTime - layer.startTime)
  let localT = projectTime - layer.startTime

  const anim = layer.animation
  if (anim.loop && localT > 0) {
    const cycleCount = Math.floor(localT / duration)
    if (anim.repeatCount <= 1 || cycleCount < anim.repeatCount) {
      const modT = localT % duration
      if (anim.direction === 'alternate' && cycleCount % 2 === 1) {
        localT = duration - modT
      } else if (anim.direction === 'reverse') {
        localT = duration - modT
      } else {
        localT = modT
      }
    }
  } else if (anim.direction === 'reverse') {
    localT = duration - clamp01(localT / duration) * duration
  }

  const kf = evaluateKeyframes(layer.keyframes, Math.max(0, localT))

  let x = ((kf.x ?? layer.x) / 100) * canvasWidth
  let y = ((kf.y ?? layer.y) / 100) * canvasHeight
  let scaleX = kf.scale ?? layer.scale
  let scaleY = kf.scale ?? layer.scale
  let rotation = kf.rotation ?? layer.rotation
  let opacity = kf.opacity ?? layer.opacity
  let blur = kf.blur ?? 0
  let glowBlur = kf.glowBlur ?? 0
  const shadowBlur = kf.shadowBlur ?? 0
  let letterSpacingDelta = 0
  let wordSpacingDelta = 0
  let maskProgress = 1
  let glitchShift = 0

  // 1. Entrance Phase (for sentence-level animations)
  const enterStart = Math.max(0, anim.entranceDelay)
  const enterDur = Math.max(0.05, anim.entranceDuration)
  const rawEnter = (localT - enterStart) / enterDur

  if (anim.entrance !== 'none' && anim.granularity === 'sentence') {
    if (rawEnter <= 0) {
      opacity = 0
      maskProgress = 0
    } else if (rawEnter < 1) {
      const p = applyEasing(rawEnter, anim.easing, anim.cubicBezier)
      switch (anim.entrance) {
        case 'fadeIn':
          opacity *= p
          break
        case 'slideUp':
          y += (1 - p) * canvasHeight * 0.1
          opacity *= p
          break
        case 'slideDown':
          y -= (1 - p) * canvasHeight * 0.1
          opacity *= p
          break
        case 'slideLeft':
          x += (1 - p) * canvasWidth * 0.14
          opacity *= p
          break
        case 'slideRight':
          x -= (1 - p) * canvasWidth * 0.14
          opacity *= p
          break
        case 'zoomIn': {
          const s = 0.55 + 0.45 * p
          scaleX *= s
          scaleY *= s
          opacity *= p
          break
        }
        case 'popIn': {
          const s = 0.35 + 0.65 * easeOutBack(rawEnter)
          scaleX *= s
          scaleY *= s
          opacity *= Math.min(1, rawEnter * 2.2)
          break
        }
        case 'scaleReveal': {
          scaleX *= 0.2 + 0.8 * p
          scaleY *= 0.85 + 0.15 * p
          opacity *= p
          break
        }
        case 'rotateIn':
          rotation += (1 - p) * -28
          scaleX *= 0.75 + 0.25 * p
          scaleY *= 0.75 + 0.25 * p
          opacity *= p
          break
        case 'blurReveal':
          blur += (1 - p) * 18
          opacity *= p
          break
        case 'maskReveal':
          maskProgress = p
          break
        case 'typewriter':
        case 'letterReveal':
        case 'wordReveal':
          // Handled per-unit in textRenderer
          break
      }
      letterSpacingDelta += (1 - p) * anim.animateLetterSpacing
      wordSpacingDelta += (1 - p) * anim.animateWordSpacing
    }
  }

  // 2. Exit Phase
  const exitDur = Math.max(0.05, anim.exitDuration)
  const exitStart = Math.max(enterStart + 0.05, duration - exitDur)
  if (anim.exit !== 'none' && localT > exitStart) {
    const rawExit = clamp01((localT - exitStart) / exitDur)
    const p = applyEasing(rawExit, anim.easing, anim.cubicBezier)
    switch (anim.exit) {
      case 'fadeOut':
        opacity *= 1 - p
        break
      case 'slideOut':
        y -= p * canvasHeight * 0.1
        opacity *= 1 - p
        break
      case 'zoomOut': {
        const s = 1 + p * 0.35
        scaleX *= s
        scaleY *= s
        opacity *= 1 - p
        break
      }
      case 'shrink': {
        const s = Math.max(0.05, 1 - p * 0.85)
        scaleX *= s
        scaleY *= s
        opacity *= 1 - p
        break
      }
      case 'blurOut':
        blur += p * 18
        opacity *= 1 - p
        break
      case 'rotateOut':
        rotation += p * 26
        opacity *= 1 - p
        break
      case 'letterDisappear':
      case 'wordDisappear':
        // Handled per-unit in textRenderer
        break
    }
  }

  // 3. Continuous Motion
  if (anim.continuous !== 'none') {
    const spd = Math.max(0.1, anim.continuousSpeed)
    const amp = Math.max(0, anim.continuousIntensity)
    const phase = localT * spd * Math.PI * 2
    switch (anim.continuous) {
      case 'floating':
        y += Math.sin(phase * 0.5) * canvasHeight * 0.018 * amp
        break
      case 'pulse': {
        const ps = 1 + Math.sin(phase) * 0.08 * amp
        scaleX *= ps
        scaleY *= ps
        break
      }
      case 'bounce':
        y -= Math.abs(Math.sin(phase * 0.75)) * canvasHeight * 0.028 * amp
        break
      case 'shake':
        x += Math.sin(phase * 4.5) * canvasWidth * 0.008 * amp
        y += Math.cos(phase * 5.2) * canvasHeight * 0.005 * amp
        break
      case 'wave':
        y += Math.sin(phase * 0.8) * canvasHeight * 0.012 * amp
        rotation += Math.cos(phase * 0.8) * 3.5 * amp
        break
      case 'swing':
        rotation += Math.sin(phase * 0.6) * 9 * amp
        break
      case 'rotate':
        rotation += localT * 36 * spd * amp
        break
      case 'glowPulse':
        glowBlur += (0.5 + 0.5 * Math.sin(phase)) * 22 * amp
        break
      case 'neonFlicker': {
        const flick = Math.sin(localT * 37 * spd) * Math.sin(localT * 13 * spd)
        if (flick > 0.72) opacity *= 0.45
        glowBlur += flick > 0 ? 14 * amp : 4 * amp
        break
      }
      case 'trackingAnimation':
        letterSpacingDelta += Math.sin(phase * 0.5) * 6 * amp
        break
      case 'glitchLoop': {
        const trigger = Math.sin(localT * 19 * spd)
        if (trigger > 0.78) {
          glitchShift = Math.sin(localT * 120) * 10 * amp
        }
        break
      }
    }
  }

  return {
    x,
    y,
    scaleX,
    scaleY,
    rotation,
    opacity: clamp01(opacity),
    blur: Math.max(0, blur),
    glowBlur: Math.max(0, glowBlur),
    shadowBlur: Math.max(0, shadowBlur),
    colorOverride: kf.color,
    letterSpacingDelta,
    wordSpacingDelta,
    maskProgress: clamp01(maskProgress),
    glitchShift,
  }
}

/**
 * Computes the stagger index according to forward / reverse / center ordering.
 */
export function getOrderedStaggerIndex(
  index: number,
  total: number,
  order: LayerAnimationConfig['staggerOrder']
): number {
  if (order === 'reverse') return Math.max(0, total - 1 - index)
  if (order === 'center') return Math.abs(index - (total - 1) / 2)
  return index
}

/**
 * Evaluates per-word or per-grapheme unit animation for staggered reveals,
 * typewriter, word/letter disappear, and wave motion.
 */
export function evaluateUnitMotion(
  unitIndex: number,
  totalUnits: number,
  localTime: number,
  layerDuration: number,
  anim: LayerAnimationConfig,
  unitKind: 'word' | 'letter' | 'line',
  fontSizePx: number
): UnitMotionTransform {
  const orderedIdx = getOrderedStaggerIndex(unitIndex, totalUnits, anim.staggerOrder)
  const stepDelay =
    unitKind === 'letter'
      ? Math.max(0.01, anim.letterStaggerDelay)
      : Math.max(0.02, anim.wordStaggerDelay)

  const unitStart = anim.entranceDelay + orderedIdx * stepDelay
  const unitDur = Math.max(0.12, anim.entranceDuration * 0.7)

  let offsetX = 0
  let offsetY = 0
  let scale = 1
  let rotation = 0
  let opacity = 1
  let blur = 0
  let visible = true

  // Entrance per unit
  const isTypewriter = anim.entrance === 'typewriter'
  const isLetterOrWord =
    anim.granularity === 'word' ||
    anim.granularity === 'letter' ||
    anim.granularity === 'line' ||
    anim.entrance === 'letterReveal' ||
    anim.entrance === 'wordReveal' ||
    isTypewriter

  if (anim.entrance !== 'none' && isLetterOrWord) {
    if (isTypewriter) {
      const typeTotal = Math.max(0.2, anim.entranceDuration)
      const threshold = anim.entranceDelay + (orderedIdx / Math.max(1, totalUnits)) * typeTotal
      if (localTime < threshold) {
        return { offsetX: 0, offsetY: 0, scale: 1, rotation: 0, opacity: 0, blur: 0, visible: false }
      }
    } else {
      const raw = (localTime - unitStart) / unitDur
      if (raw <= 0) {
        return { offsetX: 0, offsetY: 0, scale: 0.8, rotation: 0, opacity: 0, blur: 0, visible: false }
      }
      if (raw < 1) {
        const p = applyEasing(raw, anim.easing, anim.cubicBezier)
        switch (anim.entrance) {
          case 'slideUp':
          case 'wordReveal':
          case 'letterReveal':
            offsetY += (1 - p) * fontSizePx * 0.55
            opacity *= p
            break
          case 'slideDown':
            offsetY -= (1 - p) * fontSizePx * 0.55
            opacity *= p
            break
          case 'slideLeft':
            offsetX += (1 - p) * fontSizePx * 0.7
            opacity *= p
            break
          case 'slideRight':
            offsetX -= (1 - p) * fontSizePx * 0.7
            opacity *= p
            break
          case 'popIn':
            scale *= 0.35 + 0.65 * easeOutBack(raw)
            opacity *= Math.min(1, raw * 2.2)
            break
          case 'zoomIn':
          case 'scaleReveal':
            scale *= 0.45 + 0.55 * p
            opacity *= p
            break
          case 'rotateIn':
            rotation += (1 - p) * -25
            opacity *= p
            break
          case 'blurReveal':
            blur += (1 - p) * 12
            opacity *= p
            break
          default:
            opacity *= p
            break
        }
      }
    }
  }

  // Exit per unit (letterDisappear / wordDisappear)
  if (
    (anim.exit === 'letterDisappear' && unitKind === 'letter') ||
    (anim.exit === 'wordDisappear' && unitKind === 'word')
  ) {
    const exitDur = Math.max(0.15, anim.exitDuration)
    const exitBase = Math.max(0, layerDuration - exitDur)
    const unitExitStart = exitBase + (orderedIdx / Math.max(1, totalUnits)) * (exitDur * 0.6)
    const rawExit = (localTime - unitExitStart) / Math.max(0.08, exitDur * 0.45)
    if (rawExit >= 1) {
      visible = false
      opacity = 0
    } else if (rawExit > 0) {
      const p = applyEasing(rawExit, anim.easing, anim.cubicBezier)
      opacity *= 1 - p
      offsetY -= p * fontSizePx * 0.35
      scale *= 1 - p * 0.25
    }
  }

  // Per-unit wave when continuous === 'wave'
  if (anim.continuous === 'wave' && (unitKind === 'letter' || unitKind === 'word')) {
    const phase = localTime * anim.continuousSpeed * Math.PI * 2 - unitIndex * 0.45
    offsetY += Math.sin(phase) * fontSizePx * 0.16 * anim.continuousIntensity
  }

  return {
    offsetX,
    offsetY,
    scale,
    rotation,
    opacity: clamp01(opacity),
    blur,
    visible,
  }
}

/**
 * Determines which word index is currently active for Karaoke highlighting
 * using explicit WordTimestamps when present, or evenly distributed timing across the layer.
 */
export function getActiveKaraokeWordIndex(
  totalWords: number,
  localTime: number,
  layerDuration: number,
  wordTimestamps?: WordTimestamp[]
): number {
  if (totalWords <= 0) return -1
  if (wordTimestamps && wordTimestamps.length > 0) {
    for (let i = 0; i < wordTimestamps.length; i++) {
      if (localTime >= wordTimestamps[i].start && localTime <= wordTimestamps[i].end) {
        return i
      }
    }
    // If between words, hold the last spoken word slightly
    let lastPassed = -1
    for (let i = 0; i < wordTimestamps.length; i++) {
      if (localTime >= wordTimestamps[i].start) lastPassed = i
    }
    return lastPassed
  }

  if (localTime < 0) return -1
  const ratio = clamp01(localTime / Math.max(0.1, layerDuration))
  return Math.min(totalWords - 1, Math.floor(ratio * totalWords))
}