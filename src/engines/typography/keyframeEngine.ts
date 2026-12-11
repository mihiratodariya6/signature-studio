import type {
  CubicBezierPoints,
  EasingName,
  KeyframePoint,
  KeyframeProperty,
} from '../../types/animation'

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

/**
 * Solves cubic-bezier(p1x, p1y, p2x, p2y) for progress x in [0, 1]
 * using Newton-Raphson iterations with bisection fallback.
 */
export function evaluateCubicBezier(points: CubicBezierPoints, x: number): number {
  const [p1x, p1y, p2x, p2y] = points
  if (x <= 0) return 0
  if (x >= 1) return 1

  const sampleCurveX = (t: number) => ((1 - 3 * p2x + 3 * p1x) * t + (3 * p2x - 6 * p1x)) * t * t + 3 * p1x * t
  const sampleCurveY = (t: number) => ((1 - 3 * p2y + 3 * p1y) * t + (3 * p2y - 6 * p1y)) * t * t + 3 * p1y * t
  const sampleDerivX = (t: number) => (3 * (1 - 3 * p2x + 3 * p1x) * t + 2 * (3 * p2x - 6 * p1x)) * t + 3 * p1x

  let t = x
  for (let i = 0; i < 6; i++) {
    const err = sampleCurveX(t) - x
    if (Math.abs(err) < 1e-5) return sampleCurveY(t)
    const d = sampleDerivX(t)
    if (Math.abs(d) < 1e-5) break
    t = clamp01(t - err / d)
  }

  let lo = 0
  let hi = 1
  t = x
  for (let i = 0; i < 12; i++) {
    const val = sampleCurveX(t)
    if (Math.abs(val - x) < 1e-5) break
    if (val < x) lo = t
    else hi = t
    t = (lo + hi) * 0.5
  }
  return sampleCurveY(t)
}

export function applyEasing(
  t: number,
  easing: EasingName,
  bezier: CubicBezierPoints = [0.22, 1, 0.36, 1]
): number {
  const u = clamp01(t)
  switch (easing) {
    case 'linear':
      return u
    case 'easeIn':
      return u * u * u
    case 'easeOut':
      return 1 - Math.pow(1 - u, 3)
    case 'easeInOut':
      return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
    case 'cubicBezier':
      return evaluateCubicBezier(bezier, u)
    default:
      return u
  }
}

export function easeOutBack(t: number): number {
  const u = clamp01(t)
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2)
}

export function easeOutBounce(t: number): number {
  let u = clamp01(t)
  const n1 = 7.5625
  const d1 = 2.75
  if (u < 1 / d1) return n1 * u * u
  if (u < 2 / d1) return n1 * (u -= 1.5 / d1) * u + 0.75
  if (u < 2.5 / d1) return n1 * (u -= 2.25 / d1) * u + 0.9375
  return n1 * (u -= 2.625 / d1) * u + 0.984375
}

function parseHexColor(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '')
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16)
    const g = parseInt(clean[1] + clean[1], 16)
    const b = parseInt(clean[2] + clean[2], 16)
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null
    return [r, g, b]
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16)
    const g = parseInt(clean.slice(2, 4), 16)
    const b = parseInt(clean.slice(4, 6), 16)
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null
    return [r, g, b]
  }
  return null
}

function lerpHexColor(a: string, b: string, t: number): string {
  const ca = parseHexColor(a)
  const cb = parseHexColor(b)
  if (!ca || !cb) return t < 0.5 ? a : b
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * t)
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * t)
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t)
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`
}

export interface KeyframeEvaluation {
  x?: number
  y?: number
  scale?: number
  rotation?: number
  opacity?: number
  blur?: number
  glowBlur?: number
  shadowBlur?: number
  color?: string
}

export function evaluateKeyframes(
  keyframes: KeyframePoint[],
  localTime: number
): KeyframeEvaluation {
  if (!keyframes.length) return {}

  const grouped = new Map<KeyframeProperty, KeyframePoint[]>()
  for (const kf of keyframes) {
    const list = grouped.get(kf.property)
    if (list) list.push(kf)
    else grouped.set(kf.property, [kf])
  }

  const result: KeyframeEvaluation = {}

  grouped.forEach((points, prop) => {
    points.sort((a, b) => a.time - b.time)
    if (points.length === 1) {
      assignEvaluatedProp(result, prop, points[0].value)
      return
    }
    if (localTime <= points[0].time) {
      assignEvaluatedProp(result, prop, points[0].value)
      return
    }
    const last = points[points.length - 1]
    if (localTime >= last.time) {
      assignEvaluatedProp(result, prop, last.value)
      return
    }

    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i]
      const b = points[i + 1]
      if (localTime >= a.time && localTime <= b.time) {
        const span = Math.max(0.0001, b.time - a.time)
        const rawT = (localTime - a.time) / span
        const eased = applyEasing(rawT, b.easing, b.cubicBezier)
        if (prop === 'color') {
          result.color = lerpHexColor(String(a.value), String(b.value), eased)
        } else {
          const va = Number(a.value)
          const vb = Number(b.value)
          assignEvaluatedProp(result, prop, va + (vb - va) * eased)
        }
        return
      }
    }
  })

  return result
}

function assignEvaluatedProp(
  target: KeyframeEvaluation,
  prop: KeyframeProperty,
  val: number | string
): void {
  if (prop === 'color') {
    target.color = String(val)
    return
  }
  const num = Number(val)
  if (Number.isNaN(num)) return
  switch (prop) {
    case 'x':
      target.x = num
      break
    case 'y':
      target.y = num
      break
    case 'scale':
      target.scale = num
      break
    case 'rotation':
      target.rotation = num
      break
    case 'opacity':
      target.opacity = clamp01(num)
      break
    case 'blur':
      target.blur = Math.max(0, num)
      break
    case 'glowBlur':
      target.glowBlur = Math.max(0, num)
      break
    case 'shadowBlur':
      target.shadowBlur = Math.max(0, num)
      break
  }
}