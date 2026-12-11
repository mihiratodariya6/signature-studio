import type { CaptionSegment } from '../types/captions'
import { cleanIndicText, transliterateToEnglishABC } from './transliterate'
import { estimateWordTimings, sanitizeAndRepairSegments } from './captionValidation'

export interface LrcParseResult {
  segments: CaptionSegment[]
  warnings: string[]
  metadata: Record<string, string>
}

const MULTI_TIMESTAMP_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g
const META_TAG_RE = /^\[(ar|ti|al|au|by|length|re|ve|offset):([^\]]*)\]$/i

export function parseLrcContent(
  raw: string,
  totalDuration: number,
  convertToABC = false
): LrcParseResult {
  const warnings: string[] = []
  const metadata: Record<string, string> = {}
  const entries: Array<{ time: number; originalText: string }> = []

  const lines = raw.split(/\r?\n/)
  let offsetSeconds = 0

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const trimmed = lines[lineIdx].trim()
    if (!trimmed) continue

    const metaMatch = trimmed.match(META_TAG_RE)
    if (metaMatch) {
      const key = metaMatch[1].toLowerCase()
      const val = metaMatch[2].trim()
      metadata[key] = val
      if (key === 'offset') {
        const ms = parseInt(val, 10)
        if (!Number.isNaN(ms)) offsetSeconds = ms / 1000
      }
      continue
    }

    const timestamps: number[] = []
    let match: RegExpExecArray | null
    MULTI_TIMESTAMP_RE.lastIndex = 0

    while ((match = MULTI_TIMESTAMP_RE.exec(trimmed)) !== null) {
      const mins = parseInt(match[1], 10)
      const secs = parseInt(match[2], 10)
      if (secs >= 60) {
        warnings.push(`Line ${lineIdx + 1}: invalid seconds "${match[2]}" skipped.`)
        continue
      }
      const fracRaw = match[3] || '0'
      const ms =
        fracRaw.length === 1
          ? parseInt(fracRaw, 10) * 100
          : fracRaw.length === 2
            ? parseInt(fracRaw, 10) * 10
            : parseInt(fracRaw.slice(0, 3), 10)

      const secVal = Number((mins * 60 + secs + ms / 1000 + offsetSeconds).toFixed(2))
      if (secVal < 0) {
        warnings.push(`Line ${lineIdx + 1}: timestamp clamped from ${secVal}s to 0s.`)
        timestamps.push(0)
      } else if (totalDuration > 0 && secVal >= totalDuration) {
        warnings.push(
          `Line ${lineIdx + 1}: timestamp ${secVal}s exceeds video duration (${totalDuration.toFixed(1)}s) and was skipped.`
        )
      } else {
        timestamps.push(secVal)
      }
    }

    if (!timestamps.length) continue

    const lyricBody = cleanIndicText(trimmed.replace(MULTI_TIMESTAMP_RE, '').trim())
    if (!lyricBody) continue

    // Support multiple timestamps on one LRC line (e.g. repeated song chorus)
    for (const t of timestamps) {
      entries.push({ time: t, originalText: lyricBody })
    }
  }

  entries.sort((a, b) => a.time - b.time)

  const rawSegments: CaptionSegment[] = entries.map((entry, idx) => {
    const nextTime = idx + 1 < entries.length ? entries[idx + 1].time : null
    // Fix last caption edge case: cap default tail duration to 4.5s or video end
    const fallbackEnd =
      totalDuration > 0
        ? Math.min(totalDuration, entry.time + 4.5)
        : entry.time + 3.5
    const end =
      nextTime !== null && nextTime > entry.time + 0.2
        ? Math.min(nextTime, totalDuration > 0 ? totalDuration : nextTime)
        : fallbackEnd

    const safeEnd = Number(Math.max(entry.time + 0.3, end).toFixed(2))
    const displayText = convertToABC
      ? transliterateToEnglishABC(entry.originalText)
      : entry.originalText

    return {
      id: `lrc-${idx}-${Date.now()}`,
      start: entry.time,
      end: safeEnd,
      text: displayText || entry.originalText,
      originalText: entry.originalText,
      words: estimateWordTimings(displayText || entry.originalText, entry.time, safeEnd, 'lrc'),
      timingSource: 'lrc',
    }
  })

  return {
    segments: sanitizeAndRepairSegments(rawSegments, totalDuration > 0 ? totalDuration : undefined),
    warnings,
    metadata,
  }
}