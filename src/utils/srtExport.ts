import type { CaptionSegment } from '../types/captions'
import { cleanIndicText, transliterateToEnglishABC } from './transliterate'
import { estimateWordTimings, sanitizeAndRepairSegments } from './captionValidation'

function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, seconds)
  const hrs = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = Math.floor(safe % 60)
  const ms = Math.floor((safe % 1) * 1000)

  const pad = (n: number, len = 2) => n.toString().padStart(len, '0')
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`
}

function parseSrtTime(raw: string): number {
  const m = raw.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/)
  if (!m) return Number.NaN
  const h = parseInt(m[1], 10)
  const min = parseInt(m[2], 10)
  const sec = parseInt(m[3], 10)
  const ms = parseInt(m[4].padEnd(3, '0').slice(0, 3), 10)
  return Number((h * 3600 + min * 60 + sec + ms / 1000).toFixed(2))
}

export function generateSRT(segments: CaptionSegment[]): string {
  return segments
    .map((seg, idx) => {
      const start = formatSrtTime(seg.start)
      const end = formatSrtTime(seg.end)
      return `${idx + 1}\n${start} --> ${end}\n${seg.text.trim()}\n`
    })
    .join('\n')
}

export function downloadSRT(segments: CaptionSegment[], baseName = 'signature-captions') {
  const content = '\uFEFF' + generateSRT(segments) // UTF-8 BOM for Gujarati/Hindi
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${baseName.replace(/\.[^/.]+$/, '')}.srt`
  a.click()
  URL.revokeObjectURL(url)
}

export function parseSRT(
  raw: string,
  totalDuration?: number,
  convertToABC = false
): CaptionSegment[] {
  const cleanedRaw = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim()
  if (!cleanedRaw) return []

  const blocks = cleanedRaw.split(/\n{2,}/)
  const segments: CaptionSegment[] = []

  blocks.forEach((block, idx) => {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines.length < 2) return

    const timeLineIdx = lines.findIndex((l) => l.includes('-->'))
    if (timeLineIdx === -1) return

    const [rawStart, rawEnd] = lines[timeLineIdx].split('-->')
    if (!rawStart || !rawEnd) return

    const start = parseSrtTime(rawStart)
    const end = parseSrtTime(rawEnd.split(/\s+/)[0])
    if (Number.isNaN(start) || Number.isNaN(end)) return

    const origText = cleanIndicText(lines.slice(timeLineIdx + 1).join(' '))
    if (!origText) return

    const displayText = convertToABC ? transliterateToEnglishABC(origText) : origText
    const safeEnd = Math.max(start + 0.2, end)

    segments.push({
      id: `srt-${idx}-${Date.now()}`,
      start,
      end: safeEnd,
      text: displayText || origText,
      originalText: origText,
      words: estimateWordTimings(displayText || origText, start, safeEnd, 'srt'),
      timingSource: 'srt',
    })
  })

  return sanitizeAndRepairSegments(segments, totalDuration)
}