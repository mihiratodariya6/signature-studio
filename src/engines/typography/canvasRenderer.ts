import type {
  BackgroundConfig,
  ColorFillConfig,
  MediaLayer,
  SceneVisualEffects,
  ShapeLayer,
  TypographyProject,
} from '../../types/typography'
import { evaluateLayerTransform } from './animationEngine'
import { renderTextLayer, type LayerScreenBounds } from './textRenderer'

export interface RenderOptions {
  showTransparentCheckerboard?: boolean
  selectedLayerId?: string | null
  snapGuides?: { centerX: boolean; centerY: boolean }
  mediaElements?: Map<string, HTMLImageElement | HTMLVideoElement>
}

export interface SceneRenderResult {
  boundsMap: Map<string, LayerScreenBounds>
}

function drawCheckerboard(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const size = Math.max(16, Math.round(Math.min(w, h) / 32))
  for (let y = 0; y < h; y += size) {
    for (let x = 0; x < w; x += size) {
      const dark = ((x / size + y / size) | 0) % 2 === 0
      ctx.fillStyle = dark ? '#11161C' : '#1B232C'
      ctx.fillRect(x, y, size, size)
    }
  }
}

function drawCoverMedia(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  fit: 'cover' | 'contain' = 'cover'
): void {
  const nw =
    media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth
  const nh =
    media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight
  if (!nw || !nh) return

  const mediaRatio = nw / nh
  const boxRatio = dw / dh
  let rw = dw
  let rh = dh
  let ox = dx
  let oy = dy

  if (fit === 'cover') {
    if (mediaRatio > boxRatio) {
      rw = dh * mediaRatio
      ox = dx + (dw - rw) / 2
    } else {
      rh = dw / mediaRatio
      oy = dy + (dh - rh) / 2
    }
  } else {
    if (mediaRatio > boxRatio) {
      rh = dw / mediaRatio
      oy = dy + (dh - rh) / 2
    } else {
      rw = dh * mediaRatio
      ox = dx + (dw - rw) / 2
    }
  }

  ctx.drawImage(media, ox, oy, rw, rh)
}

export function renderBackground(
  ctx: CanvasRenderingContext2D,
  bg: BackgroundConfig,
  w: number,
  h: number,
  time: number,
  opts: RenderOptions
): void {
  if (bg.type === 'transparent') {
    ctx.clearRect(0, 0, w, h)
    if (opts.showTransparentCheckerboard) {
      drawCheckerboard(ctx, w, h)
    }
    return
  }

  if (bg.type === 'solid') {
    ctx.fillStyle = bg.color
    ctx.fillRect(0, 0, w, h)
    return
  }

  if (bg.type === 'gradient' || bg.type === 'animatedGradient') {
    const dynamicShift =
      bg.type === 'animatedGradient' ? Math.sin(time * bg.animationSpeed) * 35 : 0
    const rad = (((bg.gradientAngle + dynamicShift) - 90) * Math.PI) / 180
    const cx = w / 2
    const cy = h / 2
    const r = Math.hypot(w, h) * 0.55
    const grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * r,
      cy - Math.sin(rad) * r,
      cx + Math.cos(rad) * r,
      cy + Math.sin(rad) * r
    )
    const stops = bg.gradientStops.length >= 2
      ? bg.gradientStops
      : [
          { offset: 0, color: '#070B10' },
          { offset: 1, color: '#111C28' },
        ]
    for (const s of stops) {
      grad.addColorStop(Math.max(0, Math.min(1, s.offset)), s.color)
    }
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
    return
  }

  if ((bg.type === 'image' || bg.type === 'video') && bg.mediaSrc) {
    const el = opts.mediaElements?.get(bg.mediaSrc)
    ctx.fillStyle = bg.color || '#080D10'
    ctx.fillRect(0, 0, w, h)
    if (el) {
      ctx.save()
      if (bg.blur > 0.2) ctx.filter = `blur(${bg.blur}px)`
      drawCoverMedia(ctx, el, 0, 0, w, h, 'cover')
      ctx.restore()
      if (bg.dimOpacity > 0) {
        ctx.fillStyle = `rgba(0,0,0,${bg.dimOpacity})`
        ctx.fillRect(0, 0, w, h)
      }
    }
    return
  }

  ctx.fillStyle = '#080D10'
  ctx.fillRect(0, 0, w, h)
}

function createShapeFill(
  ctx: CanvasRenderingContext2D,
  fill: ColorFillConfig,
  w: number,
  h: number
): string | CanvasGradient {
  if (fill.type === 'linearGradient' && fill.stops.length >= 2) {
    const rad = ((fill.angle - 90) * Math.PI) / 180
    const r = Math.max(w, h) * 0.6
    const g = ctx.createLinearGradient(
      -Math.cos(rad) * r,
      -Math.sin(rad) * r,
      Math.cos(rad) * r,
      Math.sin(rad) * r
    )
    for (const s of fill.stops) g.addColorStop(Math.max(0, Math.min(1, s.offset)), s.color)
    return g
  }
  if (fill.type === 'radialGradient' && fill.stops.length >= 2) {
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, Math.max(w, h) * 0.6)
    for (const s of fill.stops) g.addColorStop(Math.max(0, Math.min(1, s.offset)), s.color)
    return g
  }
  return fill.color
}

function renderShapeLayer(
  ctx: CanvasRenderingContext2D,
  layer: ShapeLayer,
  projectTime: number,
  canvasWidth: number,
  canvasHeight: number
): LayerScreenBounds | null {
  if (!layer.visible) return null
  const tr = evaluateLayerTransform(layer, projectTime, canvasWidth, canvasHeight)
  if (tr.opacity <= 0.005) return null

  const w = Math.max(12, (layer.width / 100) * canvasWidth)
  const h = Math.max(6, (layer.height / 100) * canvasHeight)
  const scaleFactor = Math.min(canvasWidth, canvasHeight) / 1080

  ctx.save()
  ctx.translate(tr.x, tr.y)
  ctx.rotate((tr.rotation * Math.PI) / 180)
  ctx.scale(tr.scaleX, tr.scaleY)
  ctx.globalAlpha = tr.opacity

  if (layer.glowBlur > 0 || tr.glowBlur > 0) {
    ctx.shadowColor = layer.glowColor
    ctx.shadowBlur = (layer.glowBlur + tr.glowBlur) * scaleFactor
  }

  ctx.fillStyle = createShapeFill(ctx, layer.fill, w, h)
  ctx.strokeStyle = layer.strokeColor
  ctx.lineWidth = layer.strokeWidth * scaleFactor

  ctx.beginPath()
  if (layer.shapeType === 'circle') {
    ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2)
  } else if (layer.shapeType === 'line') {
    ctx.rect(-w / 2, -Math.max(2, h / 2), w, Math.max(4, h))
  } else if (layer.shapeType === 'star') {
    const spikes = 5
    const outerR = Math.min(w, h) / 2
    const innerR = outerR * 0.45
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR
      const a = (i * Math.PI) / spikes - Math.PI / 2
      const px = Math.cos(a) * r
      const py = Math.sin(a) * r
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
  } else {
    const rad =
      layer.shapeType === 'rectangle'
        ? 0
        : layer.shapeType === 'badge'
          ? Math.min(w, h) / 2
          : Math.min(layer.borderRadius * scaleFactor, w / 2, h / 2)
    ctx.moveTo(-w / 2 + rad, -h / 2)
    ctx.arcTo(w / 2, -h / 2, w / 2, h / 2, rad)
    ctx.arcTo(w / 2, h / 2, -w / 2, h / 2, rad)
    ctx.arcTo(-w / 2, h / 2, -w / 2, -h / 2, rad)
    ctx.arcTo(-w / 2, -h / 2, w / 2, -h / 2, rad)
    ctx.closePath()
  }

  ctx.fill()
  if (layer.strokeWidth > 0) ctx.stroke()
  ctx.restore()

  const sw = w * Math.abs(tr.scaleX)
  const sh = h * Math.abs(tr.scaleY)
  return {
    layerId: layer.id,
    x: tr.x - sw / 2,
    y: tr.y - sh / 2,
    width: sw,
    height: sh,
    centerX: tr.x,
    centerY: tr.y,
    rotation: tr.rotation,
  }
}

function renderMediaLayer(
  ctx: CanvasRenderingContext2D,
  layer: MediaLayer,
  projectTime: number,
  canvasWidth: number,
  canvasHeight: number,
  opts: RenderOptions
): LayerScreenBounds | null {
  if (!layer.visible) return null
  const el = opts.mediaElements?.get(layer.src)
  const tr = evaluateLayerTransform(layer, projectTime, canvasWidth, canvasHeight)
  if (tr.opacity <= 0.005) return null

  const w = Math.max(24, (layer.width / 100) * canvasWidth)
  const h = Math.max(24, (layer.height / 100) * canvasHeight)
  const scaleFactor = Math.min(canvasWidth, canvasHeight) / 1080
  const rad = Math.min(layer.borderRadius * scaleFactor, w / 2, h / 2)

  ctx.save()
  ctx.translate(tr.x, tr.y)
  ctx.rotate((tr.rotation * Math.PI) / 180)
  ctx.scale(tr.scaleX, tr.scaleY)
  ctx.globalAlpha = tr.opacity

  ctx.beginPath()
  ctx.moveTo(-w / 2 + rad, -h / 2)
  ctx.arcTo(w / 2, -h / 2, w / 2, h / 2, rad)
  ctx.arcTo(w / 2, h / 2, -w / 2, h / 2, rad)
  ctx.arcTo(-w / 2, h / 2, -w / 2, -h / 2, rad)
  ctx.arcTo(-w / 2, -h / 2, w / 2, -h / 2, rad)
  ctx.closePath()
  ctx.clip()

  if (el) {
    drawCoverMedia(ctx, el, -w / 2, -h / 2, w, h, layer.fit)
  } else {
    ctx.fillStyle = 'rgba(30, 41, 59, 0.7)'
    ctx.fillRect(-w / 2, -h / 2, w, h)
  }
  ctx.restore()

  const sw = w * Math.abs(tr.scaleX)
  const sh = h * Math.abs(tr.scaleY)
  return {
    layerId: layer.id,
    x: tr.x - sw / 2,
    y: tr.y - sh / 2,
    width: sw,
    height: sh,
    centerX: tr.x,
    centerY: tr.y,
    rotation: tr.rotation,
  }
}

function renderSceneVisualEffects(
  ctx: CanvasRenderingContext2D,
  vfx: SceneVisualEffects,
  w: number,
  h: number,
  time: number
): void {
  // 1. Floating Particles
  if (vfx.particlesEnabled && vfx.particlesDensity > 0) {
    const count = Math.max(8, Math.min(80, Math.round(vfx.particlesDensity * 0.75)))
    ctx.save()
    for (let i = 0; i < count; i++) {
      const seed = i * 73.17
      const px = ((seed * 19.3 + time * (16 + (i % 5) * 7)) % (w + 40)) - 20
      const py =
        (((seed * 31.7 - time * (22 + (i % 4) * 9)) % (h + 40)) + (h + 40)) % (h + 40) - 20
      const radius = (1.4 + (i % 3) * 1.5) * (Math.min(w, h) / 1080)
      ctx.globalAlpha = 0.14 + 0.16 * (0.5 + 0.5 * Math.sin(time * 2.2 + i))
      ctx.fillStyle = vfx.particlesColor
      ctx.beginPath()
      ctx.arc(px, py, Math.max(1, radius), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  // 2. Light Leaks
  if (vfx.lightLeaksEnabled && vfx.lightLeaksIntensity > 0) {
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    const lx = w * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(time * 0.45)))
    const ly = h * (0.25 + 0.4 * (0.5 + 0.5 * Math.cos(time * 0.35)))
    const rad = Math.max(w, h) * 0.55
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, rad)
    g.addColorStop(0, vfx.lightLeaksColor)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalAlpha = vfx.lightLeaksIntensity * 0.48
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }

  // 3. Gradient Overlay
  if (vfx.gradientOverlayEnabled && vfx.gradientOverlayOpacity > 0) {
    ctx.save()
    ctx.globalAlpha = vfx.gradientOverlayOpacity
    const g = ctx.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, vfx.gradientOverlayColors[0])
    g.addColorStop(1, vfx.gradientOverlayColors[1])
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }

  // 4. Film Grain / Noise (fast deterministic speckles — zero ImageData lag on mobile)
  const grainAmp =
    (vfx.filmGrainEnabled ? vfx.filmGrainIntensity : 0) +
    (vfx.noiseEnabled ? vfx.noiseIntensity : 0)
  if (grainAmp > 0.02) {
    const speckles = Math.min(240, Math.round(grainAmp * 180))
    const frameSeed = Math.floor(time * 24) * 17.3
    ctx.save()
    for (let i = 0; i < speckles; i++) {
      const gx = (Math.abs(Math.sin(frameSeed + i * 12.9898) * 43758.5453) % 1) * w
      const gy = (Math.abs(Math.sin(frameSeed + i * 78.233) * 24634.6345) % 1) * h
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.2)'
      ctx.fillRect(gx, gy, 2, 2)
    }
    ctx.restore()
  }

  // 5. Vignette
  if (vfx.vignetteEnabled && vfx.vignetteIntensity > 0) {
    ctx.save()
    const outerR = Math.hypot(w, h) * 0.56
    const g = ctx.createRadialGradient(w / 2, h / 2, outerR * 0.42, w / 2, h / 2, outerR)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, `rgba(0,0,0,${Math.min(0.92, vfx.vignetteIntensity)})`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }
}

function drawSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  bounds: LayerScreenBounds,
  w: number,
  h: number,
  snapGuides?: { centerX: boolean; centerY: boolean }
): void {
  const sf = Math.min(w, h) / 1080
  ctx.save()

  if (snapGuides?.centerX) {
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.7)'
    ctx.lineWidth = Math.max(1.5, 2 * sf)
    ctx.setLineDash([8 * sf, 6 * sf])
    ctx.beginPath()
    ctx.moveTo(w / 2, 0)
    ctx.lineTo(w / 2, h)
    ctx.stroke()
  }
  if (snapGuides?.centerY) {
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.7)'
    ctx.lineWidth = Math.max(1.5, 2 * sf)
    ctx.setLineDash([8 * sf, 6 * sf])
    ctx.beginPath()
    ctx.moveTo(0, h / 2)
    ctx.lineTo(w, h / 2)
    ctx.stroke()
  }
  ctx.setLineDash([])

  ctx.translate(bounds.centerX, bounds.centerY)
  ctx.rotate((bounds.rotation * Math.PI) / 180)
  const hw = bounds.width / 2
  const hh = bounds.height / 2

  ctx.strokeStyle = '#00E5FF'
  ctx.lineWidth = Math.max(1.5, 2.2 * sf)
  ctx.strokeRect(-hw, -hh, bounds.width, bounds.height)

  // Corner resize handles
  const hr = Math.max(6, 9 * sf)
  const corners: Array<[number, number]> = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ]
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#080D10'
    ctx.strokeStyle = '#22FF88'
    ctx.lineWidth = Math.max(1.5, 2.4 * sf)
    ctx.beginPath()
    ctx.arc(cx, cy, hr, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }

  // Rotation handle above top edge
  const rotDist = Math.max(26, 38 * sf)
  ctx.strokeStyle = '#A855F7'
  ctx.lineWidth = Math.max(1.5, 2 * sf)
  ctx.beginPath()
  ctx.moveTo(0, -hh)
  ctx.lineTo(0, -hh - rotDist)
  ctx.stroke()

  ctx.fillStyle = '#A855F7'
  ctx.beginPath()
  ctx.arc(0, -hh - rotDist, hr * 0.95, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
}

/**
 * Unified Scene Compositor — shared identically between live preview and export.
 */
export function renderTypographyScene(
  ctx: CanvasRenderingContext2D,
  project: TypographyProject,
  projectTime: number,
  opts: RenderOptions = {}
): SceneRenderResult {
  const w = ctx.canvas.width
  const h = ctx.canvas.height
  const boundsMap = new Map<string, LayerScreenBounds>()

  // 1. Background
  renderBackground(ctx, project.background, w, h, projectTime, opts)

  // 2. Active Layers sorted by zIndex
  const sortedLayers = [...project.layers].sort((a, b) => a.zIndex - b.zIndex)

  for (const layer of sortedLayers) {
    if (!layer.visible) continue
    if (projectTime < layer.startTime || projectTime > layer.endTime) continue

    let bounds: LayerScreenBounds | null = null
    if (layer.kind === 'text') {
      const tr = evaluateLayerTransform(layer, projectTime, w, h)
      bounds = renderTextLayer(ctx, layer, tr, projectTime, w, h)
    } else if (layer.kind === 'shape') {
      bounds = renderShapeLayer(ctx, layer, projectTime, w, h)
    } else if (layer.kind === 'image' || layer.kind === 'video') {
      bounds = renderMediaLayer(ctx, layer, projectTime, w, h, opts)
    }

    if (bounds) {
      boundsMap.set(layer.id, bounds)
    }
  }

  // 3. Global Scene Visual Effects
  renderSceneVisualEffects(ctx, project.visualEffects, w, h, projectTime)

  // 4. Preview-Only Selection Handles
  if (opts.selectedLayerId) {
    const selBounds = boundsMap.get(opts.selectedLayerId)
    if (selBounds) {
      drawSelectionOverlay(ctx, selBounds, w, h, opts.snapGuides)
    }
  }

  return { boundsMap }
}