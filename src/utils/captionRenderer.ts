import type { CaptionSegment, CaptionStyle, WordTiming } from '../types/captions'
import { estimateWordTimings } from './captionValidation'

export interface CaptionBounds {
  x: number
  y: number
  width: number
  height: number
  handleX: number
  handleY: number
  handleRadius: number
}

export interface CaptionRenderOverlayOptions {
  showSelectionBox?: boolean
  snapCenterX?: boolean
  snapCenterY?: boolean
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6)
  const bigint = parseInt(normalized, 16)
  const r = (bigint >> 16) & 255
  const g = (bigint >> 8) & 255
  const b = bigint & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2))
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

function applyLetterSpacing(ctx: CanvasRenderingContext2D, px: number) {
  const extended = ctx as CanvasRenderingContext2D & { letterSpacing?: string }
  if ('letterSpacing' in extended) {
    extended.letterSpacing = `${px}px`
  }
}

export function rebuildWordsForSegment(seg: CaptionSegment): WordTiming[] {
  return estimateWordTimings(seg.text, seg.start, seg.end, seg.timingSource ?? 'estimated')
}

export function getCaptionRenderKey(
  width: number,
  height: number,
  currentTime: number,
  segments: CaptionSegment[],
  style: CaptionStyle,
  overlay?: CaptionRenderOverlayOptions
): string {
  const active = segments.find((s) => currentTime >= s.start && currentTime <= s.end)
  if (!active) return `empty|${width}x${height}`

  const isHighFpsAnim =
    style.animation === 'karaoke' ||
    style.animation === 'pop' ||
    style.animation === 'bounce' ||
    style.animation === 'glow' ||
    style.animation === 'build' ||
    style.animation === 'fade' ||
    style.animation === 'slide' ||
    Boolean(style.progressiveBuild)

  const qTime = isHighFpsAnim ? Math.round(currentTime * 30) : Math.round(currentTime * 15)
  const emphSig = active.words.map((w) => (w.emphasized ? '1' : '0')).join('')

  return [
    active.id,
    active.text,
    active.start,
    active.end,
    emphSig,
    qTime,
    width,
    height,
    style.mode,
    style.animation,
    style.progressiveBuild ? 1 : 0,
    style.fontFamily,
    style.accentFontFamily || '',
    style.accentFontStyle || '',
    style.accentScale || 1,
    style.fontSize,
    style.fontWeight,
    style.fontStyle,
    style.underline ? 1 : 0,
    style.letterSpacing,
    style.textAlign,
    style.textColor,
    style.highlightColor,
    style.strokeColor,
    style.strokeWidth,
    style.bgColor,
    style.bgOpacity,
    style.boxRadius,
    style.glowColor,
    style.glowBlur,
    style.positionX,
    style.positionY,
    style.uppercase ? 1 : 0,
    style.shadow ? 1 : 0,
    overlay?.showSelectionBox ? 1 : 0,
    overlay?.snapCenterX ? 1 : 0,
    overlay?.snapCenterY ? 1 : 0,
  ].join('|')
}

export function drawCaptionsOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  currentTime: number,
  segments: CaptionSegment[],
  style: CaptionStyle,
  overlay?: CaptionRenderOverlayOptions
): CaptionBounds | null {
  const active = segments.find((s) => currentTime >= s.start && currentTime <= s.end)
  if (!active || !active.text.trim()) return null

  const rawWords = active.words.length ? active.words : rebuildWordsForSegment(active)
  if (!rawWords.length) return null

  // Single Mode: render nothing during silent gaps between words
  let words: WordTiming[] = rawWords
  if (style.mode === 'single') {
    const activeWord = rawWords.find(
      (w) => currentTime >= w.start && currentTime <= w.end + 0.03
    )
    if (!activeWord) return null
    words = [activeWord]
  }

  const isPlainNone = style.animation === 'none'
  const isBuildMode = style.animation === 'build' || Boolean(style.progressiveBuild)
  const hasExplicitEmphasis = words.some((w) => w.emphasized)

  let fontSizePx = Math.max(16, Math.round((style.fontSize / 100) * height))
  const maxLineWidth = width * 0.86

  const makeBaseFont = (px: number) => `${style.fontStyle} ${style.fontWeight} ${px}px ${style.fontFamily}`
  const makeAccentFont = (px: number) => {
    const family = style.accentFontFamily || style.fontFamily
    const aStyle = style.accentFontStyle || 'italic'
    const aSize = Math.round(px * (style.accentScale || 1.15))
    return `${aStyle} ${style.fontWeight} ${aSize}px ${family}`
  }

  const shouldUseAccentStyle = (w: WordTiming, isSpoken: boolean): boolean => {
    if (isPlainNone) return false
    if (w.emphasized) return true
    if (style.accentFontFamily && hasExplicitEmphasis) return false
    return Boolean(style.accentFontFamily && isSpoken)
  }

  const isWordSpoken = (w: WordTiming): boolean => {
    if (isPlainNone) return false
    if (style.mode === 'single') return true
    if (style.mode === 'sentence') return false
    return currentTime >= w.start && currentTime <= w.end + 0.03
  }

  ctx.save()
  ctx.font = makeBaseFont(fontSizePx)
  applyLetterSpacing(ctx, style.letterSpacing)

  // Shrink font safely if any single unbreakable word exceeds maxLineWidth
  let widestSingleWord = 0
  for (const w of words) {
    const spoken = isWordSpoken(w)
    ctx.font = shouldUseAccentStyle(w, spoken) ? makeAccentFont(fontSizePx) : makeBaseFont(fontSizePx)
    const label = style.uppercase ? w.word.toUpperCase() : w.word
    widestSingleWord = Math.max(widestSingleWord, ctx.measureText(label).width)
  }
  if (widestSingleWord > maxLineWidth && widestSingleWord > 0) {
    fontSizePx = Math.max(14, Math.floor(fontSizePx * (maxLineWidth / widestSingleWord)))
  }

  ctx.font = makeBaseFont(fontSizePx)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  const spaceWidth = Math.max(fontSizePx * 0.28, ctx.measureText(' ').width)

  // Wrap words cleanly using each word's exact measured width
  const lines: WordTiming[][] = []
  let currentLine: WordTiming[] = []
  let currentLineWidth = 0

  for (const w of words) {
    const spoken = isWordSpoken(w)
    ctx.font = shouldUseAccentStyle(w, spoken) ? makeAccentFont(fontSizePx) : makeBaseFont(fontSizePx)
    const label = style.uppercase ? w.word.toUpperCase() : w.word
    const wordWidth = ctx.measureText(label).width

    if (currentLine.length > 0 && currentLineWidth + spaceWidth + wordWidth > maxLineWidth) {
      lines.push(currentLine)
      currentLine = [w]
      currentLineWidth = wordWidth
    } else {
      currentLine.push(w)
      currentLineWidth += (currentLine.length > 1 ? spaceWidth : 0) + wordWidth
    }
  }
  if (currentLine.length) lines.push(currentLine)

  const accentMult = style.accentFontFamily ? Math.max(1, style.accentScale || 1.15) : 1
  const lineHeight = fontSizePx * Math.max(1.36, 1.24 * accentMult)
  const totalHeight = lines.length * lineHeight
  const padX = fontSizePx * 0.55
  const padY = fontSizePx * 0.35

  const lineLabels = lines.map((line) =>
    line.map((w) => (style.uppercase ? w.word.toUpperCase() : w.word))
  )
  const lineWordWidths = lines.map((line, lIdx) =>
    line.map((w, wIdx) => {
      const spoken = isWordSpoken(w)
      ctx.font = shouldUseAccentStyle(w, spoken) ? makeAccentFont(fontSizePx) : makeBaseFont(fontSizePx)
      return ctx.measureText(lineLabels[lIdx][wIdx]).width
    })
  )
  const lineTotalWidths = lineWordWidths.map(
    (widths) => widths.reduce((sum, w) => sum + w, 0) + Math.max(0, widths.length - 1) * spaceWidth
  )
  const maxMeasuredWidth = Math.max(40, ...lineTotalWidths)

  const boxW = Math.min(width * 0.94, maxMeasuredWidth + padX * 2)
  const boxH = totalHeight + padY * 2

  const minCenterX = boxW / 2 + 8
  const maxCenterX = width - boxW / 2 - 8
  const rawAnchorX = (style.positionX / 100) * width
  const anchorX =
    minCenterX <= maxCenterX
      ? Math.max(minCenterX, Math.min(maxCenterX, rawAnchorX))
      : width / 2

  const minCenterY = boxH / 2 + 8
  const maxCenterY = height - boxH / 2 - 8
  const rawAnchorY = (style.positionY / 100) * height
  const anchorY =
    minCenterY <= maxCenterY
      ? Math.max(minCenterY, Math.min(maxCenterY, rawAnchorY))
      : height / 2

  const boxX = anchorX - boxW / 2
  const boxY = anchorY - boxH / 2

  // Line-level entrance alpha / slide offset for 'fade' and 'slide' animations
  const segElapsed = Math.max(0, currentTime - active.start)
  const segRemain = Math.max(0, active.end - currentTime)
  let lineAlpha = 1
  let lineOffsetY = 0

  if (style.animation === 'fade') {
    const fadeIn = Math.min(1, segElapsed / 0.22)
    const fadeOut = Math.min(1, segRemain / 0.16)
    lineAlpha = Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut)))
  } else if (style.animation === 'slide') {
    const p = Math.min(1, segElapsed / 0.24)
    const easeOut = 1 - Math.pow(1 - p, 3)
    lineAlpha = Math.min(1, p * 1.4)
    lineOffsetY = (1 - easeOut) * fontSizePx * 0.65
  }

  const startY = anchorY - totalHeight / 2 + lineHeight / 2 + lineOffsetY

  // Snap-to-center alignment guidelines (interactive preview ONLY)
  if (overlay?.snapCenterX) {
    ctx.save()
    ctx.strokeStyle = 'rgba(34, 255, 136, 0.65)'
    ctx.lineWidth = Math.max(1.5, width * 0.002)
    ctx.setLineDash([8, 6])
    ctx.beginPath()
    ctx.moveTo(width / 2, 0)
    ctx.lineTo(width / 2, height)
    ctx.stroke()
    ctx.restore()
  }
  if (overlay?.snapCenterY) {
    ctx.save()
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)'
    ctx.lineWidth = Math.max(1.5, width * 0.002)
    ctx.setLineDash([8, 6])
    ctx.beginPath()
    ctx.moveTo(0, height / 2)
    ctx.lineTo(width, height / 2)
    ctx.stroke()
    ctx.restore()
  }

  // Optional background box behind caption block
  if (style.bgOpacity > 0) {
    ctx.save()
    ctx.globalAlpha = lineAlpha
    ctx.fillStyle = hexToRgba(style.bgColor, style.bgOpacity)
    drawRoundedRect(ctx, boxX, boxY + lineOffsetY, boxW, boxH, fontSizePx * style.boxRadius)
    ctx.fill()
    ctx.restore()
  }

  // Render lines & words
  lines.forEach((line, lineIdx) => {
    const y = startY + lineIdx * lineHeight
    const labels = lineLabels[lineIdx]
    const widths = lineWordWidths[lineIdx]
    const totalLineWidth = lineTotalWidths[lineIdx]

    let x = anchorX - totalLineWidth / 2
    if (style.textAlign === 'left') {
      x = anchorX - maxMeasuredWidth / 2
    } else if (style.textAlign === 'right') {
      x = anchorX + maxMeasuredWidth / 2 - totalLineWidth
    }

    line.forEach((w, idx) => {
      const label = labels[idx]
      const wWidth = widths[idx]

      // Progressive Word Build: keep layout fixed so text never jumps, reveal each word on beat
      if (isBuildMode && currentTime < w.start - 0.02) {
        x += wWidth + spaceWidth
        return
      }

      const wordDur = Math.max(0.06, w.end - w.start)
      const wordElapsed = Math.max(0, currentTime - w.start)
      const wordProgress = Math.max(0, Math.min(1, wordElapsed / wordDur))

      const isActiveWord = isWordSpoken(w)
      const isEmphasized = !isPlainNone && Boolean(w.emphasized)
      const isAccentFont = shouldUseAccentStyle(w, isActiveWord)
      const isHighlighted = !isPlainNone && (isActiveWord || isEmphasized)
      const isAlreadySung =
        !isPlainNone &&
        style.mode === 'word' &&
        style.animation === 'karaoke' &&
        currentTime > w.end + 0.03

      ctx.save()
      ctx.font = isAccentFont ? makeAccentFont(fontSizePx) : makeBaseFont(fontSizePx)
      applyLetterSpacing(ctx, style.letterSpacing)

      // Smooth fade-in per word when Build mode reveals a new word
      let wordAlpha = lineAlpha
      if (isBuildMode) {
        wordAlpha *= Math.min(1, Math.max(0.15, wordElapsed / 0.1))
      }
      ctx.globalAlpha = wordAlpha

      // Active Pill Box
      if (isHighlighted && style.animation === 'box') {
        const pillPadX = fontSizePx * 0.24
        const pillPadY = fontSizePx * 0.16
        ctx.fillStyle = style.highlightColor
        drawRoundedRect(
          ctx,
          x - pillPadX,
          y - fontSizePx / 2 - pillPadY,
          wWidth + pillPadX * 2,
          fontSizePx + pillPadY * 2,
          fontSizePx * Math.max(0.16, style.boxRadius)
        )
        ctx.fill()
      }

      // Pop scale
      if (isHighlighted && (style.animation === 'pop' || (isBuildMode && isActiveWord && wordElapsed < 0.14))) {
        const easeOut = 1 - Math.pow(1 - Math.min(1, wordProgress * 3.2), 3)
        const boost = style.animation === 'pop' ? 0.14 : 0.08
        const scale = 1.0 + boost * (1 - 0.35 * easeOut)
        const cx = x + wWidth / 2
        ctx.translate(cx, y)
        ctx.scale(scale, scale)
        ctx.translate(-cx, -y)
      }

      // Bounce hop
      let wordY = y
      if (isHighlighted && style.animation === 'bounce') {
        const hop = Math.sin(Math.min(1, wordProgress * 2.6) * Math.PI)
        wordY = y - hop * fontSizePx * 0.22
        const cx = x + wWidth / 2
        ctx.translate(cx, wordY)
        ctx.scale(1 + hop * 0.1, 1 + hop * 0.1)
        ctx.translate(-cx, -wordY)
      }

      if (style.shadow) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)'
        ctx.shadowBlur = fontSizePx * 0.24
        ctx.shadowOffsetY = fontSizePx * 0.09
      }

      if (style.strokeWidth > 0) {
        ctx.lineWidth = (style.strokeWidth / 50) * fontSizePx * 2.2
        ctx.strokeStyle = style.strokeColor
        ctx.lineJoin = 'round'
        ctx.miterLimit = 2
        ctx.strokeText(label, x, wordY)
      }

      const effectiveGlow = isPlainNone
        ? 0
        : style.animation === 'glow' && isHighlighted
          ? Math.max(18, style.glowBlur * 1.4)
          : isHighlighted
            ? style.glowBlur
            : style.glowBlur * 0.35

      if (effectiveGlow > 0) {
        ctx.shadowColor = style.glowColor || style.highlightColor
        ctx.shadowBlur = effectiveGlow * (fontSizePx / 34)
        ctx.shadowOffsetX = 0
        ctx.shadowOffsetY = 0
      } else if (!style.shadow) {
        ctx.shadowColor = 'transparent'
        ctx.shadowBlur = 0
        ctx.shadowOffsetY = 0
      }

      if (!isPlainNone && isActiveWord && style.animation === 'karaoke') {
        ctx.fillStyle = style.textColor
        ctx.fillText(label, x, wordY)

        ctx.save()
        ctx.beginPath()
        ctx.rect(x - 2, wordY - lineHeight, (wWidth + 4) * wordProgress, lineHeight * 2)
        ctx.clip()
        ctx.fillStyle = style.highlightColor
        ctx.fillText(label, x, wordY)
        ctx.restore()
      } else if (!isPlainNone && isHighlighted && style.animation === 'box') {
        ctx.fillStyle = '#080D10'
        ctx.fillText(label, x, wordY)
      } else if (!isPlainNone && (isHighlighted || isAlreadySung)) {
        ctx.fillStyle = style.highlightColor
        ctx.fillText(label, x, wordY)
      } else {
        ctx.fillStyle = style.textColor
        ctx.fillText(label, x, wordY)
      }

      if (style.underline) {
        const lineThick = Math.max(2, fontSizePx * 0.075)
        ctx.fillStyle =
          !isPlainNone && isHighlighted && style.animation === 'box'
            ? '#080D10'
            : !isPlainNone && (isHighlighted || isAlreadySung)
              ? style.highlightColor
              : style.textColor
        ctx.fillRect(x, wordY + fontSizePx * 0.44, wWidth, lineThick)
      }

      ctx.restore()

      x += wWidth + spaceWidth
    })
  })

  const handleRadius = Math.max(10, Math.min(18, Math.round(width * 0.015)))
  const bounds: CaptionBounds = {
    x: boxX,
    y: boxY,
    width: boxW,
    height: boxH,
    handleX: boxX + boxW,
    handleY: boxY + boxH,
    handleRadius,
  }

  // Interactive selection outline + corner resize handle (preview ONLY, never exported)
  if (overlay?.showSelectionBox) {
    ctx.save()
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.9)'
    ctx.lineWidth = Math.max(2, width * 0.0025)
    ctx.setLineDash([8, 5])
    drawRoundedRect(ctx, boxX - 4, boxY - 4, boxW + 8, boxH + 8, 10)
    ctx.stroke()
    ctx.setLineDash([])

    ctx.fillStyle = '#22FF88'
    ctx.strokeStyle = '#080D10'
    ctx.lineWidth = Math.max(2, width * 0.003)
    ctx.beginPath()
    ctx.arc(bounds.handleX + 4, bounds.handleY + 4, handleRadius, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    ctx.strokeStyle = '#080D10'
    ctx.lineWidth = Math.max(1.8, handleRadius * 0.16)
    ctx.beginPath()
    ctx.moveTo(bounds.handleX + 4 - handleRadius * 0.35, bounds.handleY + 4 - handleRadius * 0.35)
    ctx.lineTo(bounds.handleX + 4 + handleRadius * 0.35, bounds.handleY + 4 + handleRadius * 0.35)
    ctx.stroke()
    ctx.restore()
  }

  ctx.restore()
  return bounds
}