import type { CaptionSegment, WordTiming } from '../types/captions'
import { detectLocalOnsets, detectSpeechRegions } from '../utils/audioVAD'
import { clampWordsToSegment, estimateWordTimings } from '../utils/captionValidation'

interface AlignRequestMessage {
  type: 'align'
  audio: Float32Array
  sampleRate?: number
  segments: CaptionSegment[]
  language: string
  duration: number
}

function alignSingleSegment(
  seg: CaptionSegment,
  audio: Float32Array,
  sampleRate: number,
  speechRegions: ReturnType<typeof detectSpeechRegions>,
  minAllowedStart: number,
  maxAllowedEnd: number
): { segment: CaptionSegment; usedAudioOnset: boolean } {
  const tokens = seg.text.trim().split(/\s+/).filter(Boolean)
  if (!tokens.length) {
    return { segment: seg, usedAudioOnset: false }
  }

  // Find active vocal regions overlapping this segment's window
  const overlappingRegions = speechRegions.filter(
    (r) => r.end > seg.start - 0.2 && r.start < seg.end + 0.2
  )

  let activeStart = seg.start
  let activeEnd = seg.end

  if (overlappingRegions.length > 0) {
    const vocalFirst = overlappingRegions[0].start
    const vocalLast = overlappingRegions[overlappingRegions.length - 1].end

    // Gently tighten leading/trailing silence without shifting beyond +/- 0.35s or colliding with neighbors
    if (vocalFirst > seg.start && vocalFirst < seg.end - 0.25) {
      activeStart = Math.min(seg.start + 0.35, vocalFirst)
    } else if (vocalFirst < seg.start && seg.start - vocalFirst <= 0.25) {
      activeStart = Math.max(minAllowedStart, vocalFirst)
    }

    if (vocalLast < seg.end && vocalLast > activeStart + 0.25) {
      activeEnd = Math.max(seg.end - 0.35, vocalLast)
    } else if (vocalLast > seg.end && vocalLast - seg.end <= 0.25) {
      activeEnd = Math.min(maxAllowedEnd, vocalLast)
    }
  }

  activeStart = Number(Math.max(minAllowedStart, activeStart).toFixed(2))
  activeEnd = Number(Math.max(activeStart + 0.2, Math.min(maxAllowedEnd, activeEnd)).toFixed(2))

  // Compute baseline syllable-weighted targets first
  const baselineWords = estimateWordTimings(seg.text, activeStart, activeEnd, 'estimated')

  // Detect real amplitude/energy onsets inside the active vocal window
  const onsets = detectLocalOnsets(audio, activeStart, activeEnd, sampleRate)
  const hasSufficientOnsets =
    tokens.length === 1
      ? onsets.length >= 1
      : onsets.length >= Math.max(1, Math.floor(tokens.length * 0.45))

  if (!hasSufficientOnsets) {
    // Honest fallback: keep tagged as 'estimated', never pretend it is forced alignment
    return {
      segment: {
        ...seg,
        start: activeStart,
        end: activeEnd,
        words: clampWordsToSegment(baselineWords, activeStart, activeEnd),
        timingSource: 'estimated',
      },
      usedAudioOnset: false,
    }
  }

  // Snap each word's start time toward the closest unused acoustic onset within +/- 0.22s
  const usedOnsetIdx = new Set<number>()
  const snappedStarts: number[] = []
  let prevStart = activeStart

  for (let i = 0; i < baselineWords.length; i++) {
    const target = baselineWords[i].start
    let bestIdx = -1
    let bestDist = 0.22

    for (let o = 0; o < onsets.length; o++) {
      if (usedOnsetIdx.has(o)) continue
      const candidate = onsets[o]
      if (i > 0 && candidate <= prevStart + 0.07) continue
      const dist = Math.abs(candidate - target)
      if (dist < bestDist) {
        bestDist = dist
        bestIdx = o
      }
    }

    if (bestIdx !== -1) {
      usedOnsetIdx.add(bestIdx)
      const snapped = Number(Math.max(prevStart + (i === 0 ? 0 : 0.06), onsets[bestIdx]).toFixed(2))
      snappedStarts.push(snapped)
      prevStart = snapped
    } else {
      const fallbackStart = Number(Math.max(prevStart + (i === 0 ? 0 : 0.06), target).toFixed(2))
      snappedStarts.push(fallbackStart)
      prevStart = fallbackStart
    }
  }

  const alignedWords: WordTiming[] = baselineWords.map((bw, idx) => {
    const wStart = snappedStarts[idx]
    const wEnd =
      idx + 1 < snappedStarts.length
        ? Math.max(wStart + 0.05, snappedStarts[idx + 1])
        : Math.max(wStart + 0.08, activeEnd)

    return {
      word: bw.word, // Original word and punctuation preserved
      start: Number(wStart.toFixed(2)),
      end: Number(Math.min(activeEnd, wEnd).toFixed(2)),
      timingSource: 'audio-onset',
    }
  })

  return {
    segment: {
      ...seg,
      start: activeStart,
      end: activeEnd,
      words: clampWordsToSegment(alignedWords, activeStart, activeEnd),
      timingSource: 'audio-onset',
    },
    usedAudioOnset: true,
  }
}

self.addEventListener('message', (event: MessageEvent<AlignRequestMessage>) => {
  const { type, audio, sampleRate = 16000, segments, duration } = event.data
  if (type !== 'align') return

  try {
    if (!segments.length) {
      self.postMessage({
        status: 'complete',
        segments: [],
        alignedCount: 0,
        estimatedCount: 0,
        note: 'No captions to align.',
      })
      return
    }

    self.postMessage({
      status: 'aligning',
      progress: 10,
      message: 'Analyzing vocal activity regions (VAD)...',
    })

    const speechRegions = detectSpeechRegions(audio, sampleRate)

    if (speechRegions.length === 0) {
      // Silent or unresolvable audio: transparent fallback to estimated timings
      const fallbackSegments = segments.map((seg) => ({
        ...seg,
        words: estimateWordTimings(seg.text, seg.start, seg.end, 'estimated'),
        timingSource: 'estimated' as const,
      }))

      self.postMessage({
        status: 'complete',
        segments: fallbackSegments,
        alignedCount: 0,
        estimatedCount: fallbackSegments.length,
        note: 'Audio energy was too flat/silent for onset alignment. Applied estimated timings — use Tap-to-Sync for manual precision.',
      })
      return
    }

    const resultSegments: CaptionSegment[] = []
    let alignedCount = 0
    let estimatedCount = 0
    const batchSize = 15

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]
      const prevEnd = i > 0 ? resultSegments[i - 1].end : 0
      const nextStart = i + 1 < segments.length ? segments[i + 1].start : duration

      const { segment, usedAudioOnset } = alignSingleSegment(
        seg,
        audio,
        sampleRate,
        speechRegions,
        prevEnd,
        Math.max(seg.end, nextStart)
      )

      resultSegments.push(segment)
      if (usedAudioOnset) alignedCount++
      else estimatedCount++

      if (i % batchSize === 0 || i === segments.length - 1) {
        const progress = 20 + Math.round(((i + 1) / segments.length) * 75)
        self.postMessage({
          status: 'aligning',
          progress,
          message: `Aligning word timings (${i + 1}/${segments.length})...`,
        })
      }
    }

    self.postMessage({
      status: 'complete',
      segments: resultSegments,
      alignedCount,
      estimatedCount,
      note:
        alignedCount > 0
          ? `Audio-onset aligned ${alignedCount} line(s); ${estimatedCount} line(s) used estimated timing fallback.`
          : `Used syllable-weighted estimated timing for ${estimatedCount} line(s). For heavy music tracks, use Tap-to-Sync.`,
    })
  } catch (err) {
    self.postMessage({
      status: 'error',
      error: err instanceof Error ? err.message : 'Word alignment failed.',
    })
  }
})