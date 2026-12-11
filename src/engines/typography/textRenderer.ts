import type { EvaluatedTransform } from '../../types/animation'
import type { ColorFillConfig, TextLayer } from '../../types/typography'
import { evaluateUnitMotion, getActiveKaraokeWordIndex } from './animationEngine'
import { splitGraphemes, splitWordsSafe } from './grapheme'

export interface LayerScreenBounds {
  layerId: string
  x: number
  y: number
  width: number
  height: number
  centerX: number
  centerY: number
  rotation: number
}

function applyTextCase(text: string, mode: TextLayer['textCase']): string {
  if (mode === 'uppercase') return text.toUpperCase()
  if (mode === 'lowercase') return text.toLowerCase()
  return text
}

function createFillStyle(
  ctx: CanvasRenderingContext2D,
  fill: ColorFillConfig,
  material: TextLayer['effects']['material'],
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  colorOverride?: string
): string | CanvasGradient {
  if (colorOverride) return colorOverride

  if (material === 'metallicGold') {
    const g = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH)
    g.addColorStop(0, '#FFF7CC')
    g.addColorStop(0.22, '#F5D061')
    g.addColorStop(0.48, '#B87A14')
    g.addColorStop(0.54, '#FFF2A6')
    g.addColorStop(0.78, '#D49421')
    g.addColorStop(1, '#7A4C07')
    return g
  }

  if (material === 'silver') {
    const g = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH)
    g.addColorStop(0, '#FFFFFF')
    g.addColorStop(0.28, '#D1D5DB')
    g.addColorStop(0.5, '#6B7280')
    g.addColorStop(0.55, '#F3F4F6')
    g.addColorStop(0.82, '#9CA3AF')
    g.addColorStop(1, '#374151')
    return g
  }

  if (material === 'chrome') {
    const g = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH)
    g.addColorStop(0, '#E0F2FE')
    g.addColorStop(0.25, '#93C5FD')
    g.addColorStop(0.46, '#1E293B')
    g.addColorStop(0.5, '#FFFFFF')
    g.addColorStop(0.68, '#38BDF8')
    g.addColorStop(0.88, '#0F172A')
    g.addColorStop(1, '#CBD5E1')
    return g
  }

  if (material === 'glass') {
    const g = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH)
    g.addColorStop(0, 'rgba(255, 255, 255, 0.78)')
    g.addColorStop(0.45, 'rgba(224, 242, 254, 0.34)')
    g.addColorStop(0.55, 'rgba(255, 255, 255, 0.56)')
    g.addColorStop(1, 'rgba(186, 230, 253, 0.28)')
    return g
  }

  if (material === 'fire') {
    const g = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH)
    g.addColorStop(0, '#FEF08A')
    g.addColorStop(0.35, '#FACC15')
    g.addColorStop(0.65, '#F97316')
    g.addColorStop(1, '#DC2626')
    return g
  }

  if (fill.type === 'linearGradient' && fill.stops.length >= 2) {
    const rad = ((fill.angle - 90) * Math.PI) / 180
    const cx = boxX + boxW / 2
    const cy = boxY + boxH / 2
    const r = Math.max(boxW, boxH) * 0.55
    const g = ctx.createLinearGradient(
      cx - Math.cos(rad) * r,
      cy - Math.sin(rad) * r,
      cx + Math.cos(rad) * r,
      cy + Math.sin(rad) * r
    )
    for (const stop of fill.stops) {
      g.addColorStop(Math.max(0, Math.min(1, stop.offset)), stop.color)
    }
    return g
  }

  if (fill.type === 'radialGradient' && fill.stops.length >= 2) {
    const cx = boxX + boxW / 2
    const cy = boxY + boxH / 2
    const r = Math.max(boxW, boxH) * 0.65
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r)
    for (const stop of fill.stops) {
      g.addColorStop(Math.max(0, Math.min(1, stop.offset)), stop.color)
    }
    return g
  }

  return fill.color
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.arcTo(x + w, y, x + w, y + h, rad)
  ctx.arcTo(x + w, y + h, x, y + h, rad)
  ctx.arcTo(x, y + h, x, y, rad)
  ctx.arcTo(x, y, x + w, y, rad)
  ctx.closePath()
}

function measureWithTracking(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacing: number
): number {
  if (Math.abs(letterSpacing) < 0.05) return ctx.measureText(text).width
  const clusters = splitGraphemes(text)
  let total = 0
  for (let i = 0; i < clusters.length; i++) {
    total += ctx.measureText(clusters[i]).width
    if (i < clusters.length - 1) total += letterSpacing
  }
  return total
}

function wrapTextIntoLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  letterSpacing: number,
  wordSpacing: number
): string[] {
  const paragraphs = text.split(/\r?\n/)
  const lines: string[] = []
  const spaceW = ctx.measureText(' ').width + wordSpacing

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean)
    if (!words.length) {
      lines.push('')
      continue
    }
    let current = words[0]
    let currentW = measureWithTracking(ctx, current, letterSpacing)

    for (let i = 1; i < words.length; i++) {
      const nextWordW = measureWithTracking(ctx, words[i], letterSpacing)
      if (currentW + spaceW + nextWordW <= maxWidth) {
        current += ' ' + words[i]
        currentW += spaceW + nextWordW
      } else {
        lines.push(current)
        current = words[i]
        currentW = nextWordW
      }
    }
    lines.push(current)
  }

  return lines.length ? lines : ['']
}

function drawStyledGlyphRun(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fillStyle: string | CanvasGradient,
  layer: TextLayer,
  extraGlow: number,
  extraShadow: number,
  glitchShift: number,
  scaleFactor: number
): void {
  const fx = layer.effects

  // 1. 3D Extrusion Stack (real directional depth layers)
  if (fx.extrusion3DEnabled && fx.extrusionDepth > 0) {
    const steps = Math.max(2, Math.min(28, Math.round(fx.extrusionDepth * scaleFactor)))
    const rad = (fx.extrusionAngle * Math.PI) / 180
    const dx = Math.cos(rad)
    const dy = Math.sin(rad)
    ctx.save()
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    for (let s = steps; s >= 1; s--) {
      ctx.globalAlpha = 0.85
      ctx.fillStyle = fx.extrusionColor
      ctx.fillText(text, x + dx * s, y + dy * s)
    }
    ctx.restore()
  }

  // 2. Glitch RGB split
  const activeGlitch = fx.glitchEnabled ? fx.glitchIntensity * 12 * scaleFactor : 0
  const totalGlitch = Math.abs(glitchShift) > 0.4 ? glitchShift : activeGlitch
  if (Math.abs(totalGlitch) > 0.4) {
    ctx.save()
    ctx.shadowBlur = 0
    ctx.fillStyle = 'rgba(0, 229, 255, 0.85)'
    ctx.fillText(text, x - totalGlitch, y)
    ctx.fillStyle = 'rgba(255, 42, 133, 0.85)'
    ctx.fillText(text, x + totalGlitch, y)
    ctx.restore()
  }

  // 3. Emboss / Bevel directional lighting passes
  if (fx.embossEnabled || fx.bevelEnabled) {
    const depth = Math.max(1, (fx.embossEnabled ? fx.embossDepth : fx.bevelStrength) * scaleFactor)
    ctx.save()
    ctx.shadowBlur = 0
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
    ctx.fillText(text, x - depth, y - depth)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)'
    ctx.fillText(text, x + depth, y + depth)
    ctx.restore()
  }

  // 4. Outer / Neon Glow bloom pass
  const neonBlur = fx.neonGlowEnabled ? fx.neonGlowIntensity * scaleFactor : 0
  const outerBlur = fx.outerGlowEnabled ? fx.outerGlowBlur * scaleFactor : 0
  const fireBlur = fx.material === 'fire' ? 20 * scaleFactor : 0
  const totalGlow = neonBlur + outerBlur + fireBlur + extraGlow * scaleFactor

  if (totalGlow > 0.5) {
    ctx.save()
    ctx.shadowColor = fx.neonGlowEnabled
      ? fx.neonGlowColor
      : fx.material === 'fire'
        ? '#F97316'
        : fx.outerGlowColor
    ctx.shadowBlur = totalGlow
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 0
    ctx.fillStyle = fillStyle
    ctx.fillText(text, x, y)
    if (fx.neonGlowEnabled) {
      ctx.shadowBlur = totalGlow * 0.45
      ctx.fillText(text, x, y)
    }
    ctx.restore()
  }

  // 5. Drop shadow + Stroke + Main Fill
  ctx.save()
  if (fx.dropShadowEnabled || extraShadow > 0) {
    ctx.shadowColor = fx.dropShadowColor
    ctx.shadowBlur = (fx.dropShadowBlur + extraShadow) * scaleFactor
    ctx.shadowOffsetX = fx.dropShadowOffsetX * scaleFactor
    ctx.shadowOffsetY = fx.dropShadowOffsetY * scaleFactor
  }

  if (fx.strokeEnabled && fx.strokeWidth > 0) {
    ctx.lineWidth = fx.strokeWidth * scaleFactor
    ctx.strokeStyle = fx.strokeColor
    ctx.lineJoin = 'round'
    ctx.strokeText(text, x, y)
  } else if (fx.material === 'glass') {
    ctx.lineWidth = 1.6 * scaleFactor
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)'
    ctx.lineJoin = 'round'
    ctx.strokeText(text, x, y)
  } else if (fx.material === 'chrome' || fx.material === 'metallicGold') {
    ctx.lineWidth = 1.2 * scaleFactor
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
    ctx.lineJoin = 'round'
    ctx.strokeText(text, x, y)
  }

  ctx.fillStyle = fillStyle
  ctx.fillText(text, x, y)

  // 6. Inner shadow approximation (crisp dark top-left inset rim)
  if (fx.innerShadowEnabled) {
    ctx.shadowColor = fx.innerShadowColor
    ctx.shadowBlur = fx.innerShadowBlur * scaleFactor
    ctx.shadowOffsetX = 1.5 * scaleFactor
    ctx.shadowOffsetY = 1.5 * scaleFactor
    ctx.lineWidth = Math.max(1, 1.5 * scaleFactor)
    ctx.strokeStyle = fx.innerShadowColor
    ctx.strokeText(text, x, y)
  }

  ctx.restore()
}

export function renderTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: TextLayer,
  transform: EvaluatedTransform,
  projectTime: number,
  canvasWidth: number,
  canvasHeight: number
): LayerScreenBounds | null {
  if (!layer.visible || transform.opacity <= 0.005) return null

  const scaleFactor = Math.min(canvasWidth, canvasHeight) / 1080
  const fontSizePx = Math.max(12, layer.fontSize * scaleFactor)
  const letterSpacing = (layer.letterSpacing + transform.letterSpacingDelta) * scaleFactor
  const wordSpacing = (layer.wordSpacing + transform.wordSpacingDelta) * scaleFactor
  const maxBoxWidth = Math.max(80, (layer.width / 100) * canvasWidth)
  const localTime = projectTime - layer.startTime
  const layerDuration = Math.max(0.1, layer.endTime - layer.startTime)

  ctx.save()
  ctx.font = `${layer.italic ? 'italic ' : ''}${layer.fontWeight} ${fontSizePx}px ${layer.fontFamily}`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'

  const rawText = applyTextCase(layer.text || 'Signature Studio', layer.textCase)
  const lines = wrapTextIntoLines(ctx, rawText, maxBoxWidth, letterSpacing, wordSpacing)
  const lineH = fontSizePx * Math.max(0.85, layer.lineHeight)

  const lineWidths = lines.map((ln) => {
    const words = splitWordsSafe(ln)
    if (!words.length) return 0
    const spaceW = ctx.measureText(' ').width + wordSpacing
    let w = 0
    for (let i = 0; i < words.length; i++) {
      w += measureWithTracking(ctx, words[i].word, letterSpacing)
      if (i < words.length - 1) w += spaceW
    }
    return w
  })

  const contentW = Math.max(fontSizePx * 1.2, ...lineWidths)
  const contentH = Math.max(lineH, lines.length * lineH)
  const padX = layer.effects.backgroundBoxEnabled
    ? layer.effects.backgroundBoxPaddingX * scaleFactor
    : 12 * scaleFactor
  const padY = layer.effects.backgroundBoxEnabled
    ? layer.effects.backgroundBoxPaddingY * scaleFactor
    : 8 * scaleFactor

  const boxW = contentW + padX * 2
  const boxH = contentH + padY * 2

  // Apply layer transform around center
  ctx.translate(transform.x, transform.y)
  ctx.rotate((transform.rotation * Math.PI) / 180)
  ctx.scale(transform.scaleX, transform.scaleY)
  ctx.globalAlpha = transform.opacity

  const totalBlur = layer.effects.blur + transform.blur
  if (totalBlur > 0.25) {
    ctx.filter = `blur(${(totalBlur * scaleFactor).toFixed(1)}px)`
  }

  // Mask Reveal Clip
  if (transform.maskProgress < 0.999) {
    ctx.beginPath()
    ctx.rect(-boxW / 2 - 40, -boxH / 2 - 40, (boxW + 80) * transform.maskProgress, boxH + 80)
    ctx.clip()
  }

  // Background Box (Rounded)
  if (layer.effects.backgroundBoxEnabled && layer.effects.backgroundBoxOpacity > 0) {
    ctx.save()
    ctx.globalAlpha = transform.opacity * layer.effects.backgroundBoxOpacity
    ctx.fillStyle = layer.effects.backgroundBoxColor
    drawRoundedRectPath(
      ctx,
      -boxW / 2,
      -boxH / 2,
      boxW,
      boxH,
      layer.effects.backgroundBoxRadius * scaleFactor
    )
    ctx.fill()
    ctx.restore()
  }

  const baseFill = createFillStyle(
    ctx,
    layer.fill,
    layer.effects.material,
    -contentW / 2,
    -contentH / 2,
    contentW,
    contentH,
    transform.colorOverride
  )

  const anim = layer.animation
  const allWordsFlat = lines.flatMap((ln) => splitWordsSafe(ln))
  const totalWordsCount = allWordsFlat.length
  const totalGraphemesCount = allWordsFlat.reduce((sum, w) => sum + w.graphemes.length, 0)
  const activeKaraokeIdx = anim.karaoke.enabled
    ? getActiveKaraokeWordIndex(totalWordsCount, localTime, layerDuration, layer.wordTimestamps)
    : -1

  const useLetterMode =
    anim.granularity === 'letter' ||
    anim.entrance === 'letterReveal' ||
    anim.entrance === 'typewriter' ||
    anim.exit === 'letterDisappear' ||
    layer.effects.distortionEnabled

  const useWordMode =
    anim.granularity === 'word' ||
    anim.entrance === 'wordReveal' ||
    anim.exit === 'wordDisappear' ||
    anim.karaoke.enabled

  const spaceW = ctx.measureText(' ').width + wordSpacing
  let globalWordIdx = 0
  let globalGraphemeIdx = 0

  lines.forEach((lineText, lineIdx) => {
    const lineY = -contentH / 2 + lineIdx * lineH + lineH / 2
    const lw = lineWidths[lineIdx]
    let cursorX =
      layer.textAlign === 'left'
        ? -contentW / 2
        : layer.textAlign === 'right'
          ? contentW / 2 - lw
          : -lw / 2

    const lineMotion =
      anim.granularity === 'line'
        ? evaluateUnitMotion(
            lineIdx,
            lines.length,
            localTime,
            layerDuration,
            anim,
            'line',
            fontSizePx
          )
        : null

    if (lineMotion && !lineMotion.visible) return

    const words = splitWordsSafe(lineText)
    words.forEach((token, wInLine) => {
      const myWordIdx = globalWordIdx++
      const wordW = measureWithTracking(ctx, token.word, letterSpacing)

      // Progressive Karaoke Hide
      if (
        anim.karaoke.enabled &&
        anim.karaoke.progressiveReveal &&
        activeKaraokeIdx >= 0 &&
        myWordIdx > activeKaraokeIdx
      ) {
        globalGraphemeIdx += token.graphemes.length
        cursorX += wordW + (wInLine < words.length - 1 ? spaceW : 0)
        return
      }

      const isKaraokeActive = anim.karaoke.enabled && myWordIdx === activeKaraokeIdx
      const wordMotion = useWordMode
        ? evaluateUnitMotion(
            myWordIdx,
            totalWordsCount,
            localTime,
            layerDuration,
            anim,
            'word',
            fontSizePx
          )
        : null

      if (wordMotion && !wordMotion.visible) {
        globalGraphemeIdx += token.graphemes.length
        cursorX += wordW + (wInLine < words.length - 1 ? spaceW : 0)
        return
      }

      const wordCenterX = cursorX + wordW / 2
      const wordScale = (wordMotion?.scale ?? 1) * (isKaraokeActive ? anim.karaoke.activeWordScale : 1)
      const wordOffsetX = (wordMotion?.offsetX ?? 0) + (lineMotion?.offsetX ?? 0)
      const wordOffsetY = (wordMotion?.offsetY ?? 0) + (lineMotion?.offsetY ?? 0)
      const wordRot = (wordMotion?.rotation ?? 0) + (lineMotion?.rotation ?? 0)
      const wordAlpha = (wordMotion?.opacity ?? 1) * (lineMotion?.opacity ?? 1)

      ctx.save()
      ctx.globalAlpha = transform.opacity * wordAlpha
      ctx.translate(wordCenterX + wordOffsetX, lineY + wordOffsetY)
      if (Math.abs(wordRot) > 0.05) ctx.rotate((wordRot * Math.PI) / 180)
      if (Math.abs(wordScale - 1) > 0.005) ctx.scale(wordScale, wordScale)

      // Karaoke active word pill background
      if (isKaraokeActive && anim.karaoke.activeWordBg && anim.karaoke.activeWordBg !== 'transparent') {
        const kPadX = 10 * scaleFactor
        const kPadY = 5 * scaleFactor
        ctx.save()
        ctx.fillStyle = anim.karaoke.activeWordBg
        drawRoundedRectPath(
          ctx,
          -wordW / 2 - kPadX,
          -fontSizePx * 0.56 - kPadY,
          wordW + kPadX * 2,
          fontSizePx * 1.12 + kPadY * 2,
          10 * scaleFactor
        )
        ctx.fill()
        ctx.restore()
      }

      const activeFill = isKaraokeActive ? anim.karaoke.activeWordColor : baseFill
      const activeGlow =
        transform.glowBlur + (isKaraokeActive ? anim.karaoke.activeWordGlow : 0)

      if (useLetterMode) {
        let gx = -wordW / 2
        for (let g = 0; g < token.graphemes.length; g++) {
          const cluster = token.graphemes[g]
          const cw = ctx.measureText(cluster).width
          const myGIdx = globalGraphemeIdx++

          const gMotion = evaluateUnitMotion(
            myGIdx,
            totalGraphemesCount,
            localTime,
            layerDuration,
            anim,
            'letter',
            fontSizePx
          )
          if (gMotion.visible) {
            const waveY = layer.effects.distortionEnabled
              ? Math.sin(
                  projectTime * layer.effects.distortionFrequency * Math.PI + myGIdx * 0.7
                ) *
                layer.effects.distortionAmplitude *
                scaleFactor
              : 0

            ctx.save()
            ctx.globalAlpha = transform.opacity * wordAlpha * gMotion.opacity
            ctx.translate(gx + cw / 2 + gMotion.offsetX, gMotion.offsetY + waveY)
            if (Math.abs(gMotion.rotation) > 0.05) {
              ctx.rotate((gMotion.rotation * Math.PI) / 180)
            }
            if (Math.abs(gMotion.scale - 1) > 0.005) {
              ctx.scale(gMotion.scale, gMotion.scale)
            }
            drawStyledGlyphRun(
              ctx,
              cluster,
              -cw / 2,
              0,
              activeFill,
              layer,
              activeGlow,
              transform.shadowBlur,
              transform.glitchShift,
              scaleFactor
            )
            ctx.restore()
          }
          gx += cw + letterSpacing
        }
      } else {
        globalGraphemeIdx += token.graphemes.length
        if (Math.abs(letterSpacing) < 0.05) {
          drawStyledGlyphRun(
            ctx,
            token.word,
            -wordW / 2,
            0,
            activeFill,
            layer,
            activeGlow,
            transform.shadowBlur,
            transform.glitchShift,
            scaleFactor
          )
        } else {
          let gx = -wordW / 2
          for (const cluster of token.graphemes) {
            const cw = ctx.measureText(cluster).width
            drawStyledGlyphRun(
              ctx,
              cluster,
              gx,
              0,
              activeFill,
              layer,
              activeGlow,
              transform.shadowBlur,
              transform.glitchShift,
              scaleFactor
            )
            gx += cw + letterSpacing
          }
        }
      }

      // Underline
      if (layer.underline) {
        ctx.save()
        ctx.strokeStyle = typeof activeFill === 'string' ? activeFill : layer.fill.color
        ctx.lineWidth = Math.max(2, fontSizePx * 0.065)
        ctx.beginPath()
        ctx.moveTo(-wordW / 2, fontSizePx * 0.48)
        ctx.lineTo(wordW / 2, fontSizePx * 0.48)
        ctx.stroke()
        ctx.restore()
      }

      ctx.restore()
      cursorX += wordW + (wInLine < words.length - 1 ? spaceW : 0)
    })
  })

  ctx.restore()

  const scaledW = boxW * Math.abs(transform.scaleX)
  const scaledH = boxH * Math.abs(transform.scaleY)
  return {
    layerId: layer.id,
    x: transform.x - scaledW / 2,
    y: transform.y - scaledH / 2,
    width: scaledW,
    height: scaledH,
    centerX: transform.x,
    centerY: transform.y,
    rotation: transform.rotation,
  }
}