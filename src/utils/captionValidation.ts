import type {
  CaptionSegment,
  CaptionValidationIssue,
  TimingSource,
  WordTiming,
} from '../types/captions'

/**
 * Estimates syllable-weighted word timestamps inside a segment boundary.
 * Always explicitly tagged with timingSource: 'estimated' unless overridden.
 */
export function estimateWordTimings(
  text: string,
  start: number,
  end: number,
  timingSource: TimingSource = 'estimated'
): WordTiming[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean)
  if (!tokens.length) return []

  const safeStart = Math.max(0, start)
  const safeEnd = Math.max(safeStart + 0.15, end)
  const totalDur = safeEnd - safeStart

  // Weight duration proportionally by alphanumeric/Indic character count (minimum 2)
  const weights = tokens.map((t) => Math.max(2, t.replace(/[^\p{L}\p{N}]/gu, '').length))
  const totalWeight = weights.reduce((a, b) => a + b, 0)

  let cursor = safeStart
  return tokens.map((word, idx) => {
    const share = (weights[idx] / totalWeight) * totalDur
    const wStart = Number(cursor.toFixed(2))
    const wEnd =
      idx === tokens.length - 1
        ? Number(safeEnd.toFixed(2))
        : Number(Math.max(wStart + 0.05, cursor + share).toFixed(2))
    cursor = wEnd
    return { word, start: wStart, end: wEnd, timingSource }
  })
}

/**
 * Preserves existing aligned/manual word timings when a user edits caption text.
 * Unchanged words retain their exact timestamps; inserted/edited words interpolate smoothly.
 */
export function preserveWordTimingsOnEdit(
  segment: CaptionSegment,
  newText: string
): WordTiming[] {
  const newTokens = newText.trim().split(/\s+/).filter(Boolean)
  if (!newTokens.length) return []

  const oldWords = segment.words
  if (!oldWords || oldWords.length === 0) {
    return estimateWordTimings(newText, segment.start, segment.end, 'estimated')
  }

  // Same word count: update labels in place and preserve exact per-word start/end
  if (oldWords.length === newTokens.length) {
    return newTokens.map((word, i) => ({
      word,
      start: oldWords[i].start,
      end: oldWords[i].end,
      timingSource: oldWords[i].timingSource ?? segment.timingSource ?? 'estimated',
    }))
  }

  // Match anchor words using case-insensitive normalized LCS
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const m = oldWords.length
  const n = newTokens.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (norm(oldWords[i - 1].word) && norm(oldWords[i - 1].word) === norm(newTokens[j - 1])) {
        dp[i][j] = dp[i - 1][j - 1] + 1
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1])
      }
    }
  }

  // Backtrack matched indices: newIdx -> oldWord
  const matched = new Map<number, WordTiming>()
  let i = m
  let j = n
  while (i > 0 && j > 0) {
    if (norm(oldWords[i - 1].word) && norm(oldWords[i - 1].word) === norm(newTokens[j - 1])) {
      matched.set(j - 1, oldWords[i - 1])
      i--
      j--
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      i--
    } else {
      j--
    }
  }

  if (matched.size === 0) {
    return estimateWordTimings(newText, segment.start, segment.end, 'estimated')
  }

  // Fill gaps between matched anchor words
  const result: WordTiming[] = new Array(n)
  let cursorIdx = 0

  while (cursorIdx < n) {
    if (matched.has(cursorIdx)) {
      const mWord = matched.get(cursorIdx)!
      result[cursorIdx] = {
        word: newTokens[cursorIdx],
        start: mWord.start,
        end: mWord.end,
        timingSource: mWord.timingSource ?? segment.timingSource,
      }
      cursorIdx++
      continue
    }

    let gapEnd = cursorIdx
    while (gapEnd < n && !matched.has(gapEnd)) gapEnd++

    const rangeStart = cursorIdx > 0 ? result[cursorIdx - 1].end : segment.start
    const rangeEnd =
      gapEnd < n ? matched.get(gapEnd)!.start : Math.max(rangeStart + 0.2, segment.end)
    const gapTokens = newTokens.slice(cursorIdx, gapEnd)
    const estimated = estimateWordTimings(
      gapTokens.join(' '),
      rangeStart,
      Math.max(rangeStart + 0.1 * gapTokens.length, rangeEnd),
      'estimated'
    )

    for (let k = 0; k < estimated.length; k++) {
      result[cursorIdx + k] = estimated[k]
    }
    cursorIdx = gapEnd
  }

  return clampWordsToSegment(result, segment.start, segment.end)
}

export function clampWordsToSegment(
  words: WordTiming[],
  segStart: number,
  segEnd: number
): WordTiming[] {
  if (!words.length) return []
  const safeStart = Math.max(0, segStart)
  const safeEnd = Math.max(safeStart + 0.1, segEnd)

  let prevEnd = safeStart
  return words.map((w, idx) => {
    const start = Number(Math.max(prevEnd, Math.min(w.start, safeEnd - 0.04)).toFixed(2))
    const rawEnd = idx === words.length - 1 ? Math.min(safeEnd, Math.max(start + 0.04, w.end)) : w.end
    const end = Number(Math.max(start + 0.04, Math.min(safeEnd, rawEnd)).toFixed(2))
    prevEnd = end
    return { ...w, start, end }
  })
}

export function validateSegments(
  segments: CaptionSegment[],
  maxDuration?: number
): CaptionValidationIssue[] {
  const issues: CaptionValidationIssue[] = []

  segments.forEach((seg, index) => {
    if (!seg.text.trim()) {
      issues.push({
        segmentId: seg.id,
        index,
        type: 'empty-text',
        message: `Line #${index + 1} has empty caption text.`,
      })
    }
    if (seg.start < 0 || seg.end < 0) {
      issues.push({
        segmentId: seg.id,
        index,
        type: 'negative-time',
        message: `Line #${index + 1} has a negative timestamp.`,
      })
    }
    if (seg.end <= seg.start) {
      issues.push({
        segmentId: seg.id,
        index,
        type: 'invalid-range',
        message: `Line #${index + 1} end time (${seg.end}s) must be greater than start (${seg.start}s).`,
      })
    } else {
      const dur = seg.end - seg.start
      if (dur < 0.2) {
        issues.push({
          segmentId: seg.id,
          index,
          type: 'too-short',
          message: `Line #${index + 1} is very short (${dur.toFixed(2)}s).`,
        })
      } else if (dur > 10) {
        issues.push({
          segmentId: seg.id,
          index,
          type: 'too-long',
          message: `Line #${index + 1} lasts ${dur.toFixed(1)}s — consider splitting.`,
        })
      }
    }

    if (index > 0 && seg.start < segments[index - 1].end - 0.01) {
      issues.push({
        segmentId: seg.id,
        index,
        type: 'overlap',
        message: `Line #${index + 1} overlaps Line #${index} (${seg.start}s < ${segments[index - 1].end}s).`,
      })
    }

    if (maxDuration && seg.end > maxDuration + 0.1) {
      issues.push({
        segmentId: seg.id,
        index,
        type: 'invalid-range',
        message: `Line #${index + 1} exceeds video duration (${maxDuration.toFixed(1)}s).`,
      })
    }
  })

  return issues
}

/**
 * Repairs negative times, inverted ranges, overlaps, and out-of-bounds end times
 * while preserving repeated lyrics and word-level timestamps.
 */
export function sanitizeAndRepairSegments(
  segments: CaptionSegment[],
  maxDuration?: number
): CaptionSegment[] {
  const sorted = [...segments]
    .filter((s) => s.text.trim().length > 0)
    .sort((a, b) => a.start - b.start)

  const repaired: CaptionSegment[] = []

  for (let i = 0; i < sorted.length; i++) {
    const seg = sorted[i]
    const prev = repaired[repaired.length - 1]

    let start = Math.max(0, Number.isFinite(seg.start) ? seg.start : 0)
    if (prev && start < prev.end) {
      // Trim previous end slightly if possible; otherwise shift current start forward
      if (prev.end - prev.start > 0.45 && start > prev.start + 0.25) {
        prev.end = Number(start.toFixed(2))
        prev.words = clampWordsToSegment(prev.words, prev.start, prev.end)
      } else {
        start = prev.end
      }
    }

    let end = Number.isFinite(seg.end) ? seg.end : start + 1.5
    if (end <= start + 0.15) end = start + 0.4
    if (maxDuration && maxDuration > 0.2) {
      start = Math.min(start, Math.max(0, maxDuration - 0.2))
      end = Math.min(maxDuration, Math.max(start + 0.15, end))
    }

    const cleanStart = Number(start.toFixed(2))
    const cleanEnd = Number(end.toFixed(2))
    const words =
      seg.words && seg.words.length
        ? clampWordsToSegment(seg.words, cleanStart, cleanEnd)
        : estimateWordTimings(seg.text, cleanStart, cleanEnd, seg.timingSource ?? 'estimated')

    repaired.push({
      ...seg,
      start: cleanStart,
      end: cleanEnd,
      words,
    })
  }

  return repaired
}

export function splitCaptionSegment(
  seg: CaptionSegment,
  splitIndex?: number
): [CaptionSegment, CaptionSegment] | null {
  const words =
    seg.words && seg.words.length
      ? seg.words
      : estimateWordTimings(seg.text, seg.start, seg.end, seg.timingSource ?? 'estimated')

  if (words.length < 2) return null
  const mid =
    typeof splitIndex === 'number' && splitIndex > 0 && splitIndex < words.length
      ? splitIndex
      : Math.ceil(words.length / 2)

  const firstWords = words.slice(0, mid)
  const secondWords = words.slice(mid)
  const splitTime = Number(
    Math.max(
      seg.start + 0.15,
      Math.min(seg.end - 0.15, firstWords[firstWords.length - 1].end)
    ).toFixed(2)
  )

  const origTokens = (seg.originalText || seg.text).trim().split(/\s+/).filter(Boolean)
  const origMid = Math.min(origTokens.length - 1, Math.max(1, Math.round((mid / words.length) * origTokens.length)))

  const first: CaptionSegment = {
    id: `${seg.id}-a-${Date.now()}`,
    start: seg.start,
    end: splitTime,
    text: firstWords.map((w) => w.word).join(' '),
    originalText: origTokens.length >= 2 ? origTokens.slice(0, origMid).join(' ') : seg.originalText,
    words: clampWordsToSegment(firstWords, seg.start, splitTime),
    timingSource: seg.timingSource,
  }

  const second: CaptionSegment = {
    id: `${seg.id}-b-${Date.now()}`,
    start: splitTime,
    end: Math.max(splitTime + 0.2, seg.end),
    text: secondWords.map((w) => w.word).join(' '),
    originalText: origTokens.length >= 2 ? origTokens.slice(origMid).join(' ') : seg.originalText,
    words: clampWordsToSegment(secondWords, splitTime, Math.max(splitTime + 0.2, seg.end)),
    timingSource: seg.timingSource,
  }

  return [first, second]
}

export function mergeCaptionSegments(
  first: CaptionSegment,
  second: CaptionSegment
): CaptionSegment {
  const start = Math.min(first.start, second.start)
  const end = Math.max(first.end, second.end)
  const w1 =
    first.words.length > 0
      ? first.words
      : estimateWordTimings(first.text, first.start, first.end, first.timingSource ?? 'estimated')
  const w2 =
    second.words.length > 0
      ? second.words
      : estimateWordTimings(second.text, second.start, second.end, second.timingSource ?? 'estimated')

  return {
    id: first.id,
    start,
    end,
    text: `${first.text.trim()} ${second.text.trim()}`.trim(),
    originalText: `${(first.originalText || first.text).trim()} ${(second.originalText || second.text).trim()}`.trim(),
    words: clampWordsToSegment([...w1, ...w2], start, end),
    timingSource: first.timingSource === second.timingSource ? first.timingSource : 'manual',
  }
}

export function autoBreakLongSegments(
  segments: CaptionSegment[],
  maxWordsPerSegment = 5
): CaptionSegment[] {
  const out: CaptionSegment[] = []

  for (const seg of segments) {
    const words =
      seg.words.length > 0
        ? seg.words
        : estimateWordTimings(seg.text, seg.start, seg.end, seg.timingSource ?? 'estimated')

    if (words.length <= maxWordsPerSegment) {
      out.push(seg)
      continue
    }

    const origTokens = (seg.originalText || seg.text).trim().split(/\s+/).filter(Boolean)

    for (let i = 0; i < words.length; i += maxWordsPerSegment) {
      const slice = words.slice(i, i + maxWordsPerSegment)
      const ratioStart = Math.floor((i / words.length) * origTokens.length)
      const ratioEnd = Math.ceil(((i + slice.length) / words.length) * origTokens.length)
      const origSlice = origTokens.slice(ratioStart, Math.max(ratioStart + 1, ratioEnd))

      const sStart = slice[0].start
      const sEnd = Math.max(sStart + 0.25, slice[slice.length - 1].end)

      out.push({
        id: `${seg.id}-brk-${i}`,
        start: sStart,
        end: sEnd,
        text: slice.map((w) => w.word).join(' '),
        originalText: origSlice.length ? origSlice.join(' ') : slice.map((w) => w.word).join(' '),
        words: clampWordsToSegment(slice, sStart, sEnd),
        timingSource: seg.timingSource,
      })
    }
  }

  return out
}

export function autoPunctuateSegments(segments: CaptionSegment[]): CaptionSegment[] {
  return segments.map((seg, idx) => {
    let text = seg.text.trim().replace(/\s+/g, ' ')
    if (!text) return seg

    // Capitalize first Latin letter
    text = text.replace(/^[a-z]/, (c) => c.toUpperCase())
    // Fix stray spaces before punctuation
    text = text.replace(/\s+([.,!?;:])/g, '$1')

    // Add terminal period on clear pauses (>0.8s gap to next line) if no punctuation exists
    const next = segments[idx + 1]
    const gap = next ? next.start - seg.end : 1.0
    if (gap >= 0.8 && !/[.,!?;:।॥…]$/.test(text)) {
      text = `${text}.`
    }

    return {
      ...seg,
      text,
      words: preserveWordTimingsOnEdit(seg, text),
    }
  })
}

export function searchAndReplaceInSegments(
  segments: CaptionSegment[],
  query: string,
  replacement: string,
  caseSensitive = false
): { segments: CaptionSegment[]; replacedCount: number } {
  if (!query) return { segments, replacedCount: 0 }
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(escaped, caseSensitive ? 'g' : 'gi')

  let replacedCount = 0
  const updated = segments.map((seg) => {
    const matches = seg.text.match(regex)
    if (!matches) return seg
    replacedCount += matches.length
    const newText = seg.text.replace(regex, replacement)
    return {
      ...seg,
      text: newText,
      words: preserveWordTimingsOnEdit(seg, newText),
    }
  })

  return { segments: updated, replacedCount }
}