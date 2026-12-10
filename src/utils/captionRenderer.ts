import type { CaptionSegment, CaptionStyle, WordTiming } from '../types/captions'

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  const bigint = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16)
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
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

export function rebuildWordsForSegment(seg: CaptionSegment): WordTiming[] {
  const tokens = seg.text.trim().split(/\s+/).filter(Boolean)
  if (!tokens.length) return []
  const dur = Math.max(0.2, seg.end - seg.start)
  const step = dur / tokens.length
  return tokens.map((word, i) => ({
    word,
    start: Number((seg.start + i * step).toFixed(2)),
    end: Number((seg.start + (i + 1) * step).toFixed(2)),
  }))
}

export function drawCaptionsOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  currentTime: number,
  segments: CaptionSegment[],
  style: CaptionStyle
) {
  const active = segments.find((s) => currentTime >= s.start && currentTime <= s.end)
  if (!active || !active.text.trim()) return

  const fontSizePx = Math.max(16, Math.round((style.fontSize / 100) * height))
  ctx.save()
  ctx.font = `800 ${fontSizePx}px ${style.fontFamily}`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'

  const maxLineWidth = width * 0.86
  const rawWords = active.words.length ? active.words : rebuildWordsForSegment(active)
const words =
  style.mode === 'single'
    ? [
        rawWords.find((w) => currentTime >= w.start && currentTime <= w.end + 0.06) ||
          rawWords[rawWords.length - 1],
      ].filter(Boolean)
    : rawWords

  // Wrap words into lines
  const lines: WordTiming[][] = []
  let currentLine: WordTiming[] = []
  let currentLineWidth = 0
  const spaceWidth = ctx.measureText(' ').width

  for (const w of words) {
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

  const lineHeight = fontSizePx * 1.32
  const totalHeight = lines.length * lineHeight
  const anchorY = (style.positionY / 100) * height
  const startY = anchorY - totalHeight / 2 + lineHeight / 2

  // Optional background box behind caption block
  if (style.bgOpacity > 0) {
    let maxMeasured = 0
    for (const line of lines) {
      const txt = line.map((w) => (style.uppercase ? w.word.toUpperCase() : w.word)).join(' ')
      maxMeasured = Math.max(maxMeasured, ctx.measureText(txt).width)
    }
    const padX = fontSizePx * 0.55
    const padY = fontSizePx * 0.35
    const boxW = Math.min(width * 0.94, maxMeasured + padX * 2)
    const boxH = totalHeight + padY * 2
    const boxX = (width - boxW) / 2
    const boxY = anchorY - boxH / 2

    ctx.fillStyle = hexToRgba(style.bgColor, style.bgOpacity)
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, fontSizePx * 0.3)
    ctx.fill()
  }

  // Draw each line word-by-word
  lines.forEach((line, lineIdx) => {
    const y = startY + lineIdx * lineHeight
    const labels = line.map((w) => (style.uppercase ? w.word.toUpperCase() : w.word))
    const widths = labels.map((l) => ctx.measureText(l).width)
    const totalLineWidth =
      widths.reduce((sum, w) => sum + w, 0) + Math.max(0, line.length - 1) * spaceWidth

    let x = (width - totalLineWidth) / 2

    line.forEach((w, idx) => {
      const label = labels[idx]
      const wWidth = widths[idx]
      const isSpoken =
        style.mode === 'single' ||
        (style.mode === 'word' && currentTime >= w.start && currentTime <= w.end + 0.05)
      const isPassed =
        style.mode === 'word' && style.animation === 'karaoke' && currentTime >= w.start

      ctx.save()

      // Highlight pill behind active word for "box" animation
      if (isSpoken && style.animation === 'box') {
        const pillPadX = fontSizePx * 0.22
        const pillPadY = fontSizePx * 0.14
        ctx.fillStyle = style.highlightColor
        drawRoundedRect(
          ctx,
          x - pillPadX,
          y - fontSizePx / 2 - pillPadY,
          wWidth + pillPadX * 2,
          fontSizePx + pillPadY * 2,
          fontSizePx * 0.22
        )
        ctx.fill()
      }

      // Subtle pop scale on active spoken word
      if (isSpoken && style.animation === 'pop') {
        const cx = x + wWidth / 2
        ctx.translate(cx, y)
        ctx.scale(1.12, 1.12)
        ctx.translate(-cx, -y)
      }

      if (style.shadow) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)'
        ctx.shadowBlur = fontSizePx * 0.22
        ctx.shadowOffsetY = fontSizePx * 0.08
      }

      if (style.strokeWidth > 0) {
        ctx.lineWidth = (style.strokeWidth / 50) * fontSizePx * 2.2
        ctx.strokeStyle = style.strokeColor
        ctx.lineJoin = 'round'
        ctx.strokeText(label, x, y)
      }

      if (isSpoken && style.animation === 'box') {
        ctx.fillStyle = '#080D10'
      } else if (isSpoken || isPassed) {
        ctx.fillStyle = style.highlightColor
      } else {
        ctx.fillStyle = style.textColor
      }

      ctx.fillText(label, x, y)
      ctx.restore()

      x += wWidth + spaceWidth
    })
  })

  ctx.restore()
}