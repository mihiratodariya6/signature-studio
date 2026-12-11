import type {
  CaptionOutputMode,
  CaptionSegment,
  TimingSource,
  TranscriptionMode,
  WordTiming,
} from '../types/captions'
import { buildSafeAudioChunks } from './audioVAD'
import { encodeFloat32ToWavBlob } from './audioExtract'
import { estimateWordTimings, sanitizeAndRepairSegments } from './captionValidation'
import { cleanIndicText, transliterateToEnglishABC } from './transliterate'

interface GroqWord {
  word: string
  start: number
  end: number
}

interface GroqSegment {
  text: string
  start: number
  end: number
}

interface GroqVerboseResponse {
  text?: string
  language?: string
  duration?: number
  words?: GroqWord[]
  segments?: GroqSegment[]
  error?: string | { message?: string }
}

export interface CloudTranscribeParams {
  samples: Float32Array
  duration: number
  language: 'auto' | 'gu' | 'hi' | 'en'
  outputMode: CaptionOutputMode
  transcriptionMode: TranscriptionMode
  model: 'whisper-large-v3-turbo' | 'whisper-large-v3'
  signal?: AbortSignal
  onProgress?: (progress: number, message: string) => void
}

export interface CloudTranscribeResult {
  segments: CaptionSegment[]
  timingSource: TimingSource
}

export async function transcribeViaCloud(
  params: CloudTranscribeParams
): Promise<CloudTranscribeResult> {
  const {
    samples,
    duration,
    language,
    outputMode,
    transcriptionMode,
    model,
    signal,
    onProgress,
  } = params

  const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || ''

  // Chunk into ~85s slices (~2.7 MB WAV each) so even long videos stay inside Vercel's 4.5 MB body cap
  const slices = buildSafeAudioChunks(samples, 16000, 85, 2)
  const stripUrdu = outputMode === 'original' && (language === 'hi' || language === 'gu')
  const wordsPerGroup = transcriptionMode === 'song' ? 5 : 4

  const allWords: Array<{ orig: string; display: string; start: number; end: number }> = []
  const fallbackSegments: CaptionSegment[] = []
  let gotWordTimestamps = false
  let committedBoundary = 0

  for (let sIdx = 0; sIdx < slices.length; sIdx++) {
    if (signal?.aborted) throw new Error('Transcription cancelled.')

    const slice = slices[sIdx]
    const basePct = 15 + Math.round((sIdx / Math.max(1, slices.length)) * 75)
    onProgress?.(
      basePct,
      slices.length > 1
        ? `Cloud AI: processing part ${sIdx + 1} of ${slices.length}...`
        : 'Cloud AI: generating exact word-by-word captions...'
    )

    const wavBlob = encodeFloat32ToWavBlob(slice.samples, 16000)
    const query = new URLSearchParams({
      language,
      mode: transcriptionMode,
      task: outputMode === 'translate' ? 'translate' : 'transcribe',
      model,
    })

    const res = await fetch(`${apiBase}/api/transcribe?${query.toString()}`, {
      method: 'POST',
      headers: { 'Content-Type': 'audio/wav' },
      body: wavBlob,
      signal,
    })

    const data = (await res.json().catch(() => ({}))) as GroqVerboseResponse
    if (!res.ok) {
      const errMsg =
        typeof data.error === 'string'
          ? data.error
          : data.error?.message || `Cloud AI error (HTTP ${res.status})`
      throw new Error(errMsg)
    }

    let maxEnd = committedBoundary

    if (Array.isArray(data.words) && data.words.length > 0) {
      gotWordTimestamps = true
      for (const w of data.words) {
        const gStart = Number((slice.offsetSeconds + (w.start || 0)).toFixed(2))
        const gEnd = Number(
          Math.min(duration, slice.offsetSeconds + Math.max((w.start || 0) + 0.08, w.end || 0)).toFixed(2)
        )
        if (sIdx > 0 && gStart < committedBoundary - 0.15) continue

        const orig = cleanIndicText(w.word || '', stripUrdu)
        if (!orig) continue
        const display = outputMode === 'hinglish' ? transliterateToEnglishABC(orig) : orig
        if (!display) continue

        const dispTokens = display.split(/\s+/).filter(Boolean)
        const origTokens = orig.split(/\s+/).filter(Boolean)
        const step = Math.max(0.08, gEnd - gStart) / Math.max(1, dispTokens.length)

        dispTokens.forEach((dt, idx) => {
          allWords.push({
            orig: origTokens[idx] || dt,
            display: dt,
            start: Number((gStart + idx * step).toFixed(2)),
            end: Number((gStart + (idx + 1) * step).toFixed(2)),
          })
        })
        if (gEnd > maxEnd) maxEnd = gEnd
      }
    } else if (Array.isArray(data.segments) && data.segments.length > 0) {
      for (let i = 0; i < data.segments.length; i++) {
        const seg = data.segments[i]
        const gStart = Number((slice.offsetSeconds + (seg.start || 0)).toFixed(2))
        const gEnd = Number(
          Math.min(duration, slice.offsetSeconds + Math.max((seg.start || 0) + 0.35, seg.end || 0)).toFixed(2)
        )
        if (sIdx > 0 && gStart < committedBoundary - 0.15) continue

        const orig = cleanIndicText(seg.text || '', stripUrdu)
        if (!orig) continue
        const display = outputMode === 'hinglish' ? transliterateToEnglishABC(orig) : orig
        if (!display) continue

        fallbackSegments.push({
          id: `cloud-seg-${sIdx}-${i}-${Date.now()}`,
          start: gStart,
          end: gEnd,
          text: display,
          originalText: orig,
          words: estimateWordTimings(display, gStart, gEnd, 'whisper-chunk'),
          timingSource: 'whisper-chunk',
        })
        if (gEnd > maxEnd) maxEnd = gEnd
      }
    }

    committedBoundary = Math.max(
      committedBoundary,
      Math.min(maxEnd, slice.offsetSeconds + slice.durationSeconds - 0.5)
    )
  }

  if (gotWordTimestamps && allWords.length > 0) {
    const grouped: CaptionSegment[] = []
    let current: typeof allWords = []
    let counter = 0

    const flush = () => {
      if (!current.length) return
      const sStart = current[0].start
      const sEnd = Math.max(current[current.length - 1].end, sStart + 0.3)
      const words: WordTiming[] = current.map((w) => ({
        word: w.display,
        start: w.start,
        end: w.end,
        timingSource: 'whisper-word',
      }))

      grouped.push({
        id: `cloud-w-${counter++}-${Date.now()}`,
        start: sStart,
        end: sEnd,
        text: current.map((w) => w.display).join(' '),
        originalText: current.map((w) => w.orig).join(' '),
        words,
        timingSource: 'whisper-word',
      })
      current = []
    }

    for (let i = 0; i < allWords.length; i++) {
      const w = allWords[i]
      const prev = current[current.length - 1]
      const pauseGap = prev ? w.start - prev.end : 0

      if (current.length > 0 && (pauseGap > 0.55 || current.length >= wordsPerGroup)) {
        flush()
      }
      current.push(w)
      if (/[.!?।॥]$/.test(w.display)) {
        flush()
      }
    }
    flush()

    return {
      segments: sanitizeAndRepairSegments(grouped, duration),
      timingSource: 'whisper-word',
    }
  }

  return {
    segments: sanitizeAndRepairSegments(fallbackSegments, duration),
    timingSource: 'whisper-chunk',
  }
}