import type {
  ProjectMediaAsset,
  S2VSubtitleCue,
  S2VSubtitleStyle,
  S2VTextOverlay,
  ScriptScene,
  ScriptToVideoProject,
} from '../../types/scriptToVideo'
import { splitWordsSafe } from '../typography/grapheme'

export type S2VMediaElementMap = Map<string, HTMLImageElement | HTMLVideoElement>

export interface SceneTimelineRange {
  scene: ScriptScene
  index: number
  startTime: number
  endTime: number
}

export interface RenderS2VFrameOptions {
  mediaElements: S2VMediaElementMap
  includeSubtitles?: boolean
  showSafeGuides?: boolean
}

export function getSceneTimelineRanges(scenes: ScriptScene[]): SceneTimelineRange[] {
  const ranges: SceneTimelineRange[] = []
  let cursor = 0
  for (let i = 0; i < scenes.length; i++) {
    const dur = Math.max(0.5, scenes[i].durationSec)
    ranges.push({
      scene: scenes[i],
      index: i,
      startTime: Number(cursor.toFixed(3)),
      endTime: Number((cursor + dur).toFixed(3)),
    })
    cursor += dur
  }
  return ranges
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

function easeOutCubic(t: number): number {
  const x = clamp01(t)
  return 1 - Math.pow(1 - x, 3)
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  let r = 0
  let g = 0
  let b = 0
  if (clean.length === 3) {
    r = parseInt(clean[0] + clean[0], 16)
    g = parseInt(clean[1] + clean[1], 16)
    b = parseInt(clean[2] + clean[2], 16)
  } else if (clean.length === 6) {
    r = parseInt(clean.slice(0, 2), 16)
    g = parseInt(clean.slice(2, 4), 16)
    b = parseInt(clean.slice(4, 6), 16)
  }
  return `rgba(${r}, ${g}, ${b}, ${clamp01(alpha)})`
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const tokens = splitWordsSafe(text)
  if (!tokens.length) return []
  const lines: string[] = []
  let current = tokens[0].word
  for (let i = 1; i < tokens.length; i++) {
    const candidate = `${current} ${tokens[i].word}`
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = tokens[i].word
    }
  }
  lines.push(current)
  return lines
}

function getMediaDimensions(
  el: HTMLImageElement | HTMLVideoElement
): { mw: number; mh: number; ready: boolean } {
  if (el instanceof HTMLVideoElement) {
    return {
      mw: el.videoWidth,
      mh: el.videoHeight,
      ready: el.readyState >= 2 && el.videoWidth > 0 && el.videoHeight > 0,
    }
  }
  return {
    mw: el.naturalWidth,
    mh: el.naturalHeight,
    ready: el.complete && el.naturalWidth > 0 && el.naturalHeight > 0,
  }
}

function drawSingleScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: ScriptScene,
  localTime: number,
  sceneDuration: number,
  globalTime: number,
  mediaLibrary: ProjectMediaAsset[],
  mediaElements: S2VMediaElementMap
): void {
  const progress = clamp01(localTime / Math.max(0.2, sceneDuration))

  ctx.save()

  // 1. Backdrop dark gradient (always rendered as base layer)
  const bgGrad = ctx.createLinearGradient(0, 0, w, h)
  bgGrad.addColorStop(0, scene.backdropColors[0] || '#090D16')
  bgGrad.addColorStop(1, scene.backdropColors[1] || '#1E293B')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, w, h)

  // 2. Build CSS filter string for basic effects (Blur, Brightness, Contrast, Saturation)
  const fx = scene.effects
  const filters: string[] = []
  if (fx.blur > 0.1) filters.push(`blur(${(fx.blur * (w / 1080)).toFixed(1)}px)`)
  if (Math.abs(fx.brightness - 1) > 0.01) filters.push(`brightness(${fx.brightness.toFixed(2)})`)
  if (Math.abs(fx.contrast - 1) > 0.01) filters.push(`contrast(${fx.contrast.toFixed(2)})`)
  if (Math.abs(fx.saturation - 1) > 0.01) filters.push(`saturate(${fx.saturation.toFixed(2)})`)
  if (fx.colorGradePreset === 'noir') filters.push('grayscale(1) contrast(1.22)')

  // 3. Draw assigned image or video asset with transform & motion
  const asset = scene.mediaAssetId
    ? mediaLibrary.find((m) => m.id === scene.mediaAssetId) ?? null
    : null
  const mediaEl = asset ? mediaElements.get(asset.id) : undefined

  if (mediaEl) {
    const { mw, mh, ready } = getMediaDimensions(mediaEl)
    if (ready) {
      const tr = scene.mediaTransform
      let motionScale = 1
      let motionPanX = 0
      let motionPanY = 0

      if (scene.mediaMotion === 'zoom-in') {
        motionScale = 1 + 0.12 * progress
      } else if (scene.mediaMotion === 'zoom-out') {
        motionScale = 1.12 - 0.12 * progress
      } else if (scene.mediaMotion === 'pan-left') {
        motionScale = 1.12
        motionPanX = w * 0.04 * (0.5 - progress)
      } else if (scene.mediaMotion === 'pan-right') {
        motionScale = 1.12
        motionPanX = w * 0.04 * (progress - 0.5)
      } else if (scene.mediaMotion === 'ken-burns') {
        motionScale = 1.02 + 0.12 * progress
        motionPanX = w * 0.025 * (progress - 0.5)
        motionPanY = h * 0.02 * (0.5 - progress)
      }

      const mediaRatio = mw / mh
      const canvasRatio = w / h
      let drawW = w
      let drawH = h
      if (tr.fit === 'cover') {
        if (mediaRatio > canvasRatio) {
          drawH = h
          drawW = h * mediaRatio
        } else {
          drawW = w
          drawH = w / mediaRatio
        }
      } else {
        if (mediaRatio > canvasRatio) {
          drawW = w
          drawH = w / mediaRatio
        } else {
          drawH = h
          drawW = h * mediaRatio
        }
      }

      ctx.save()
      if (filters.length && 'filter' in ctx) {
        ctx.filter = filters.join(' ')
      }
      ctx.globalAlpha = clamp01(tr.opacity)
      const cx = (tr.x / 100) * w + motionPanX
      const cy = (tr.y / 100) * h + motionPanY
      const finalScale = Math.max(0.2, tr.scale * motionScale)
      ctx.translate(cx, cy)
      ctx.scale(finalScale, finalScale)
      ctx.drawImage(mediaEl, -drawW / 2, -drawH / 2, drawW, drawH)
      ctx.restore()
    }
  } else {
    // Stylish subtle scene ambient glow when no image/video is assigned yet
    ctx.save()
    const glow = ctx.createRadialGradient(
      w * (0.4 + 0.2 * Math.sin(globalTime * 0.6)),
      h * 0.38,
      w * 0.05,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72
    )
    glow.addColorStop(0, 'rgba(0, 229, 255, 0.14)')
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }

  // 4. Color Grading Presets (Future Pro — unlocked in Phase 1)
  if (fx.colorGradePreset === 'cinematic-teal') {
    ctx.fillStyle = 'rgba(6, 78, 99, 0.18)'
    ctx.fillRect(0, 0, w, h)
  } else if (fx.colorGradePreset === 'warm-film') {
    ctx.fillStyle = 'rgba(180, 83, 9, 0.16)'
    ctx.fillRect(0, 0, w, h)
  } else if (fx.colorGradePreset === 'vibrant') {
    ctx.fillStyle = 'rgba(168, 85, 247, 0.09)'
    ctx.fillRect(0, 0, w, h)
  }

  // 5. Light Leak Effect
  if (fx.lightLeakEnabled) {
    ctx.save()
    const lx = w * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(globalTime * 0.9)))
    const leak = ctx.createRadialGradient(lx, h * 0.18, 0, lx, h * 0.18, w * 0.65)
    leak.addColorStop(0, 'rgba(251, 146, 60, 0.28)')
    leak.addColorStop(0.5, 'rgba(244, 114, 182, 0.12)')
    leak.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = leak
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }

  // 6. Deterministic Floating Particles Effect
  if (fx.particlesEnabled) {
    ctx.save()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
    const count = 28
    for (let i = 0; i < count; i++) {
      const seed = (i + 1) * 9301
      const baseX = ((seed * 49297) % 1000) / 1000
      const baseY = ((seed * 233280) % 1000) / 1000
      const speed = 0.04 + (i % 5) * 0.015
      const px = ((baseX + Math.sin(globalTime * 0.6 + i) * 0.025 + 1) % 1) * w
      const py = ((baseY - globalTime * speed + 10) % 1) * h
      const radius = (1.5 + (i % 4) * 0.9) * (w / 1080)
      ctx.beginPath()
      ctx.arc(px, py, radius, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  // 7. Vignette Overlay
  if (fx.vignette > 0.01) {
    ctx.save()
    const vig = ctx.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.3,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.72
    )
    vig.addColorStop(0, 'rgba(0,0,0,0)')
    vig.addColorStop(1, `rgba(0,0,0,${clamp01(fx.vignette)})`)
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }

  ctx.restore()
}

function drawTextOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scaleFactor: number,
  overlay: S2VTextOverlay,
  timeSec: number
): void {
  if (!overlay.visible || timeSec < overlay.startTime || timeSec > overlay.endTime) return
  const elapsed = timeSec - overlay.startTime
  const animProgress = easeOutCubic(elapsed / 0.35)

  let alpha = overlay.opacity
  let dy = 0
  let animScale = 1

  if (overlay.animation === 'fade') {
    alpha *= animProgress
  } else if (overlay.animation === 'slide-up') {
    alpha *= animProgress
    dy = (1 - animProgress) * 32 * scaleFactor
  } else if (overlay.animation === 'pop') {
    alpha *= animProgress
    animScale = 0.75 + 0.25 * animProgress
  }

  ctx.save()
  const cx = (overlay.x / 100) * w
  const cy = (overlay.y / 100) * h + dy
  ctx.translate(cx, cy)
  ctx.scale(overlay.scale * animScale, overlay.scale * animScale)
  ctx.globalAlpha = clamp01(alpha)

  const fontSize = Math.max(12, overlay.fontSize * scaleFactor)
  ctx.font = `${overlay.fontWeight} ${fontSize}px ${overlay.fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const lines = wrapTextLines(ctx, overlay.text, w * 0.84)
  const lineH = fontSize * 1.25
  const maxLineW = lines.reduce((m, ln) => Math.max(m, ctx.measureText(ln).width), 0)
  const padX = fontSize * 0.55
  const padY = fontSize * 0.32
  const boxW = maxLineW + padX * 2
  const boxH = lines.length * lineH + padY * 2

  if (overlay.bgOpacity > 0.01) {
    ctx.fillStyle = hexToRgba(overlay.bgColor, overlay.bgOpacity)
    drawRoundedRectPath(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 14 * scaleFactor)
    ctx.fill()
  }

  ctx.shadowColor = 'rgba(0,0,0,0.65)'
  ctx.shadowBlur = 10 * scaleFactor
  ctx.fillStyle = overlay.color

  const startY = -((lines.length - 1) * lineH) / 2
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, 0, startY + idx * lineH)
  })
  ctx.restore()
}

function drawActiveSubtitle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scaleFactor: number,
  cues: S2VSubtitleCue[],
  style: S2VSubtitleStyle,
  timeSec: number
): void {
  if (!style.enabled || !cues.length) return
  const cue = cues.find((c) => timeSec >= c.startTime && timeSec <= c.endTime)
  if (!cue || !cue.text.trim()) return

  const elapsed = timeSec - cue.startTime
  const dur = Math.max(0.2, cue.endTime - cue.startTime)
  const progress = clamp01(elapsed / dur)
  const enter = easeOutCubic(elapsed / 0.2)

  let alpha = 1
  let dy = 0
  let scale = 1
  if (style.animation === 'fade') alpha = enter
  else if (style.animation === 'pop') scale = 0.86 + 0.14 * enter
  else if (style.animation === 'slide-up') {
    alpha = enter
    dy = (1 - enter) * 26 * scaleFactor
  }

  ctx.save()
  const cx = w / 2
  const cy = (style.positionY / 100) * h + dy
  ctx.translate(cx, cy)
  ctx.scale(scale, scale)
  ctx.globalAlpha = clamp01(alpha)

  const fontSize = Math.max(14, style.fontSize * scaleFactor)
  ctx.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'

  const lines = wrapTextLines(ctx, cue.text, w * 0.86)
  const lineH = fontSize * 1.28
  const maxLineW = lines.reduce((m, ln) => Math.max(m, ctx.measureText(ln).width), 0)
  const padX = fontSize * 0.55
  const padY = fontSize * 0.3
  const boxW = maxLineW + padX * 2
  const boxH = lines.length * lineH + padY * 2

  if (style.bgEnabled && style.bgOpacity > 0.01) {
    ctx.fillStyle = hexToRgba(style.bgColor, style.bgOpacity)
    drawRoundedRectPath(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 16 * scaleFactor)
    ctx.fill()
  }

  const startY = -((lines.length - 1) * lineH) / 2

  if (style.animation === 'karaoke') {
    const allWords = splitWordsSafe(cue.text)
    const activeWordIndex = Math.min(
      allWords.length - 1,
      Math.floor(progress * allWords.length)
    )
    let globalWordCursor = 0

    lines.forEach((line, lIdx) => {
      const words = splitWordsSafe(line).map((t) => t.word)
      const spaceW = ctx.measureText(' ').width
      const wordWidths = words.map((wd) => ctx.measureText(wd).width)
      const totalLineW =
        wordWidths.reduce((a, b) => a + b, 0) + Math.max(0, words.length - 1) * spaceW
      let xCursor = -totalLineW / 2
      const y = startY + lIdx * lineH

      words.forEach((wd, wIdx) => {
        const isActive = globalWordCursor === activeWordIndex
        const wordCenterX = xCursor + wordWidths[wIdx] / 2

        ctx.save()
        if (style.shadowBlur > 0) {
          ctx.shadowColor = 'rgba(0,0,0,0.85)'
          ctx.shadowBlur = style.shadowBlur * scaleFactor
        }
        if (style.outlineWidth > 0) {
          ctx.strokeStyle = style.outlineColor
          ctx.lineWidth = style.outlineWidth * scaleFactor
          ctx.strokeText(wd, wordCenterX, y)
        }
        ctx.fillStyle = isActive ? style.highlightColor : style.textColor
        ctx.fillText(wd, wordCenterX, y)
        ctx.restore()

        xCursor += wordWidths[wIdx] + spaceW
        globalWordCursor++
      })
    })
  } else {
    lines.forEach((line, lIdx) => {
      const y = startY + lIdx * lineH
      if (style.shadowBlur > 0) {
        ctx.shadowColor = 'rgba(0,0,0,0.85)'
        ctx.shadowBlur = style.shadowBlur * scaleFactor
      }
      if (style.outlineWidth > 0) {
        ctx.strokeStyle = style.outlineColor
        ctx.lineWidth = style.outlineWidth * scaleFactor
        ctx.strokeText(line, 0, y)
      }
      ctx.fillStyle = style.textColor
      ctx.fillText(line, 0, y)
    })
  }

  ctx.restore()
}

/**
 * Renders a complete Script to Video frame at `timeSec` onto any target Canvas 2D context.
 * Zero React state updates; safe for 60fps preview and full-resolution video export.
 */
export function renderS2VFrame(
  ctx: CanvasRenderingContext2D,
  project: ScriptToVideoProject,
  timeSec: number,
  options: RenderS2VFrameOptions
): void {
  const w = ctx.canvas.width
  const h = ctx.canvas.height
  const scaleFactor = w / Math.max(1, project.width)

  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#05080D'
  ctx.fillRect(0, 0, w, h)

  const ranges = getSceneTimelineRanges(project.scenes)
  if (!ranges.length) {
    ctx.fillStyle = '#94A3B8'
    ctx.font = `700 ${Math.round(28 * scaleFactor)}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('Generate or add scenes to preview your video', w / 2, h / 2)
    return
  }

  const activeIdx = Math.max(
    0,
    ranges.findIndex((r, idx) => timeSec < r.endTime || idx === ranges.length - 1)
  )
  const currentRange = ranges[activeIdx]
  const localTime = Math.max(0, timeSec - currentRange.startTime)
  const sceneDur = Math.max(0.5, currentRange.endTime - currentRange.startTime)
  const transDur = Math.min(sceneDur * 0.45, Math.max(0.15, currentRange.scene.transitionDurationSec || 0.45))

  const inTransition =
    currentRange.scene.transition !== 'none' && localTime < transDur
  const transProgress = inTransition ? easeOutCubic(localTime / transDur) : 1

  // Render outgoing previous scene underneath during transition
  if (inTransition && activeIdx > 0) {
    const prevRange = ranges[activeIdx - 1]
    const prevDur = Math.max(0.5, prevRange.endTime - prevRange.startTime)
    drawSingleScene(
      ctx,
      w,
      h,
      prevRange.scene,
      prevDur,
      prevDur,
      timeSec,
      project.mediaLibrary,
      options.mediaElements
    )
  }

  // Render incoming/current scene with real visual transition transform
  ctx.save()
  if (inTransition) {
    const trType = currentRange.scene.transition
    if (trType === 'fade' || trType === 'dissolve') {
      ctx.globalAlpha = transProgress
    } else if (trType === 'slide-left') {
      ctx.translate(w * (1 - transProgress), 0)
    } else if (trType === 'slide-right') {
      ctx.translate(-w * (1 - transProgress), 0)
    } else if (trType === 'slide-up') {
      ctx.translate(0, h * (1 - transProgress))
    } else if (trType === 'zoom-in') {
      ctx.globalAlpha = transProgress
      const sc = 0.84 + 0.16 * transProgress
      ctx.translate(w / 2, h / 2)
      ctx.scale(sc, sc)
      ctx.translate(-w / 2, -h / 2)
    } else if (trType === 'zoom-out') {
      ctx.globalAlpha = transProgress
      const sc = 1.18 - 0.18 * transProgress
      ctx.translate(w / 2, h / 2)
      ctx.scale(sc, sc)
      ctx.translate(-w / 2, -h / 2)
    }
  }

  drawSingleScene(
    ctx,
    w,
    h,
    currentRange.scene,
    localTime,
    sceneDur,
    timeSec,
    project.mediaLibrary,
    options.mediaElements
  )
  ctx.restore()

  // Draw Text Overlays
  for (const overlay of project.textOverlays) {
    drawTextOverlay(ctx, w, h, scaleFactor, overlay, timeSec)
  }

  // Draw Subtitles / Captions
  if (options.includeSubtitles !== false) {
    drawActiveSubtitle(
      ctx,
      w,
      h,
      scaleFactor,
      project.subtitles,
      project.subtitleStyle,
      timeSec
    )
  }

  // Optional subtle safe-zone guide in editor mode
  if (options.showSafeGuides) {
    ctx.save()
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.2)'
    ctx.setLineDash([6 * scaleFactor, 6 * scaleFactor])
    ctx.lineWidth = Math.max(1, scaleFactor)
    ctx.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88)
    ctx.restore()
  }
}