import { pipeline, env } from '@huggingface/transformers'
import type {
  CaptionOutputMode,
  CaptionSegment,
  TimingSource,
  TranscriptionMode,
  WordTiming,
} from '../types/captions'
import { cleanIndicText, transliterateToEnglishABC } from '../utils/transliterate'
import { buildSafeAudioChunks } from '../utils/audioVAD'
import { sanitizeAndRepairSegments } from '../utils/captionValidation'

env.allowLocalModels = false

// Prevent multi-thread WASM heap multiplication ("Array buffer allocation failed")
const onnxWasm = (
  env.backends as { onnx?: { wasm?: { numThreads?: number; proxy?: boolean } } }
)?.onnx?.wasm
if (onnxWasm) {
  onnxWasm.numThreads = 1
  onnxWasm.proxy = false
}

type ASRChunk = { text: string; timestamp: [number, number | null] }

type ASRRunner = ((
  audio: Float32Array,
  options: Record<string, unknown>
) => Promise<{
  text?: string
  chunks?: ASRChunk[]
}>) & {
  dispose?: () => Promise<void>
}

let cachedModelId: string | null = null
let transcriber: ASRRunner | null = null

const LANG_MAP: Record<string, string> = {
  en: 'english',
  hi: 'hindi',
  gu: 'gujarati',
}

function normToken(w: string): string {
  return w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

/**
 * Strips runaway 1-word, 2-word, and 3-word decoder hallucination loops
 * (e.g. "To Laga To Laga To Laga...") while keeping real 2x lyric repeats.
 */
function stripRunawayWordLoops<T extends { display: string }>(words: T[]): T[] {
  const out: T[] = []
  let i = 0

  while (i < words.length) {
    let skipped = false

    for (const patLen of [1, 2, 3]) {
      if (i + patLen * 3 <= words.length) {
        const pat = words.slice(i, i + patLen).map((w) => normToken(w.display))
        if (pat.every((p) => p.length > 0)) {
          let reps = 1
          while (i + (reps + 1) * patLen <= words.length) {
            const nextPat = words
              .slice(i + reps * patLen, i + (reps + 1) * patLen)
              .map((w) => normToken(w.display))
            if (nextPat.every((p, idx) => p === pat[idx])) {
              reps++
            } else {
              break
            }
          }
          // 3+ consecutive identical repetitions = Whisper decoder loop; drop extras
          if (reps >= 3) {
            out.push(...words.slice(i, i + patLen))
            i += reps * patLen
            skipped = true
            break
          }
        }
      }
    }

    if (!skipped) {
      out.push(words[i])
      i++
    }
  }

  return out
}

function isRunawayLoopArtifact(text: string): boolean {
  const tokens = text
    .trim()
    .split(/\s+/)
    .map(normToken)
    .filter(Boolean)

  if (tokens.length < 4) return false

  const unique = new Set(tokens)
  // Catch 1-word loop (e.g. "to to to to")
  if (unique.size === 1) return true

  // Catch 2-word loop inside a single 4-5 word line (e.g. "to laga to laga to")
  if (
    unique.size === 2 &&
    tokens.length >= 4 &&
    tokens[0] === tokens[2] &&
    tokens[1] === tokens[3]
  ) {
    return true
  }

  return false
}

function buildSegmentsFromChunks(
  chunks: ASRChunk[],
  audioDuration: number,
  outputMode: CaptionOutputMode,
  language: string,
  transcriptionMode: TranscriptionMode,
  usedWordTimestamps: boolean
): CaptionSegment[] {
  const segments: CaptionSegment[] = []
  const stripUrdu = outputMode === 'original' && (language === 'hi' || language === 'gu')
  const timingSource: TimingSource = usedWordTimestamps ? 'whisper-word' : 'whisper-chunk'
  const wordsPerGroup = transcriptionMode === 'song' ? 5 : 4

  const isWordLevel =
    usedWordTimestamps &&
    chunks.length > 4 &&
    chunks.filter((c) => c.text.trim().split(/\s+/).length <= 2).length > chunks.length * 0.6

  if (isWordLevel) {
    const rawWords: Array<{ orig: string; display: string; start: number; end: number }> = []

    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i]
      const orig = cleanIndicText(c.text, stripUrdu)
      if (!orig) continue

      const start = typeof c.timestamp?.[0] === 'number' ? c.timestamp[0] : 0
      const nextStart =
        i + 1 < chunks.length && typeof chunks[i + 1].timestamp?.[0] === 'number'
          ? chunks[i + 1].timestamp[0]
          : audioDuration
      const end =
        typeof c.timestamp?.[1] === 'number'
          ? c.timestamp[1]
          : Math.min(audioDuration, Math.max(start + 0.3, nextStart))

      const display = outputMode === 'hinglish' ? transliterateToEnglishABC(orig) : orig
      if (!display) continue

      const dispTokens = display.split(/\s+/).filter(Boolean)
      const origTokens = orig.split(/\s+/).filter(Boolean)
      const safeStart = Math.max(0, start)
      const safeEnd = Math.max(safeStart + 0.1, Math.min(audioDuration, end))
      const step = (safeEnd - safeStart) / Math.max(1, dispTokens.length)

      dispTokens.forEach((dt, idx) => {
        rawWords.push({
          orig: origTokens[idx] || dt,
          display: dt,
          start: Number((safeStart + idx * step).toFixed(2)),
          end: Number((safeStart + (idx + 1) * step).toFixed(2)),
        })
      })
    }

    const cleanedWords = stripRunawayWordLoops(rawWords)
    let currentGroup: typeof cleanedWords = []
    let segCounter = 0
    let sameLineStreak = 0
    let prevLineNorm = ''

    const flushGroup = () => {
      if (!currentGroup.length) return
      const text = currentGroup.map((w) => w.display).join(' ')
      const originalText = currentGroup.map((w) => w.orig).join(' ')
      const lineNorm = text.toLowerCase().trim()

      if (lineNorm === prevLineNorm) {
        sameLineStreak++
      } else {
        sameLineStreak = 1
        prevLineNorm = lineNorm
      }

      // Allow up to 2 consecutive identical chorus lines, block 3+ runaway hallucination streaks
      if (!isRunawayLoopArtifact(text) && sameLineStreak <= 2) {
        const sStart = currentGroup[0].start
        const sEnd = Math.max(currentGroup[currentGroup.length - 1].end, sStart + 0.3)
        segments.push({
          id: `seg-w-${segCounter++}-${Date.now()}`,
          start: sStart,
          end: sEnd,
          text,
          originalText,
          words: currentGroup.map((w) => ({
            word: w.display,
            start: w.start,
            end: w.end,
            timingSource: 'whisper-word',
          })),
          timingSource: 'whisper-word',
        })
      }
      currentGroup = []
    }

    for (let i = 0; i < cleanedWords.length; i++) {
      const w = cleanedWords[i]
      const prev = currentGroup[currentGroup.length - 1]
      const pauseGap = prev ? w.start - prev.end : 0

      if (currentGroup.length > 0 && (pauseGap > 0.55 || currentGroup.length >= wordsPerGroup)) {
        flushGroup()
      }
      currentGroup.push(w)

      if (/[.!?।॥]$/.test(w.display)) {
        flushGroup()
      }
    }
    flushGroup()

    return sanitizeAndRepairSegments(segments, audioDuration)
  }

  let sameChunkStreak = 0
  let lastChunkText = ''

  for (let idx = 0; idx < chunks.length; idx++) {
    const chunk = chunks[idx]
    const origClean = cleanIndicText(chunk.text, stripUrdu)
    if (!origClean || isRunawayLoopArtifact(origClean)) continue

    const displayClean =
      outputMode === 'hinglish' ? transliterateToEnglishABC(origClean) : origClean
    if (!displayClean || isRunawayLoopArtifact(displayClean)) continue

    const norm = displayClean.toLowerCase().trim()
    if (norm === lastChunkText) {
      sameChunkStreak++
    } else {
      sameChunkStreak = 1
      lastChunkText = norm
    }

    // Speech Mode blocks immediate duplicate; Song Mode keeps 2x chorus repeats, blocks 3+ loop
    const maxAllowedStreak = transcriptionMode === 'song' ? 2 : 1
    if (sameChunkStreak > maxAllowedStreak) continue

    const rawStart = typeof chunk.timestamp?.[0] === 'number' ? chunk.timestamp[0] : 0
    const nextStart =
      idx + 1 < chunks.length && typeof chunks[idx + 1].timestamp?.[0] === 'number'
        ? chunks[idx + 1].timestamp[0]
        : audioDuration
    const rawEnd =
      typeof chunk.timestamp?.[1] === 'number'
        ? chunk.timestamp[1]
        : Math.min(audioDuration, Math.max(rawStart + 1.5, nextStart))

    const safeStart = Math.max(0, rawStart)
    const safeEnd = Math.max(safeStart + 0.35, Math.min(audioDuration, rawEnd))

    const tokens = displayClean.split(/\s+/).filter(Boolean)
    const origTokens = origClean.split(/\s+/).filter(Boolean)
    const totalDur = safeEnd - safeStart
    const wordDur = totalDur / Math.max(1, tokens.length)

    for (let i = 0; i < tokens.length; i += wordsPerGroup) {
      const slice = tokens.slice(i, i + wordsPerGroup)
      const origSlice = origTokens.slice(i, i + wordsPerGroup)
      const segStart = Number((safeStart + i * wordDur).toFixed(2))
      const segEnd = Number(
        Math.max(segStart + 0.3, safeStart + (i + slice.length) * wordDur).toFixed(2)
      )

      const words: WordTiming[] = slice.map((w, wIdx) => ({
        word: w,
        start: Number((segStart + wIdx * wordDur).toFixed(2)),
        end: Number((segStart + (wIdx + 1) * wordDur).toFixed(2)),
        timingSource: 'estimated',
      }))

      segments.push({
        id: `seg-${idx}-${i}-${Date.now()}`,
        start: segStart,
        end: segEnd,
        text: slice.join(' '),
        originalText: origSlice.length ? origSlice.join(' ') : slice.join(' '),
        words,
        timingSource,
      })
    }
  }

  return sanitizeAndRepairSegments(segments, audioDuration)
}

self.addEventListener('message', async (event: MessageEvent) => {
  const {
    type,
    audio,
    modelId,
    language,
    outputMode,
    transcriptionMode = 'speech',
    duration,
  } = event.data as {
    type: string
    audio: Float32Array
    modelId: string
    language: string
    outputMode: CaptionOutputMode
    transcriptionMode?: TranscriptionMode
    duration: number
  }

  if (type !== 'transcribe') return

  try {
    if (!transcriber || cachedModelId !== modelId) {
      if (transcriber) {
        try {
          await transcriber.dispose?.()
        } catch {
          // ignore dispose error
        }
        transcriber = null
        cachedModelId = null
      }

      self.postMessage({
        status: 'loading',
        message: `Loading ${modelId.split('/')[1]} (low-RAM mode, cached locally)...`,
        progress: 5,
      })

      const dtypeConfig =
        modelId === 'onnx-community/whisper-large-v3-turbo'
          ? { encoder_model: 'q8', decoder_model_merged: 'q4' }
          : 'q8'

      transcriber = (await pipeline('automatic-speech-recognition', modelId, {
        dtype: dtypeConfig as unknown as 'q8',
        progress_callback: (info: { status?: string; progress?: number; file?: string }) => {
          if (info.status === 'progress' && typeof info.progress === 'number') {
            self.postMessage({
              status: 'loading',
              message: `Downloading ${info.file?.split('/').pop() || 'AI model'}...`,
              progress: Math.min(45, Math.round(info.progress * 0.45)),
            })
          }
        },
      })) as unknown as ASRRunner

      cachedModelId = modelId
    }

    // Shorter 16s chunks in Song Mode prevent instrumental intros from locking the whole track in a loop
    const chunkSec = transcriptionMode === 'song' ? 16 : 28
    const audioSlices = buildSafeAudioChunks(audio, 16000, chunkSec, 2)
    const mergedChunks: ASRChunk[] = []
    const rawTextParts: string[] = []
    let anyWordTimestamps = false
    let committedTimeBoundary = 0

    for (let sliceIdx = 0; sliceIdx < audioSlices.length; sliceIdx++) {
      const slice = audioSlices[sliceIdx]
      const pct = 48 + Math.round((sliceIdx / Math.max(1, audioSlices.length)) * 46)

      self.postMessage({
        status: 'transcribing',
        message:
          audioSlices.length > 1
            ? `${transcriptionMode === 'song' ? 'Song Mode' : 'Speech Mode'}: transcribing part ${sliceIdx + 1} of ${audioSlices.length}...`
            : outputMode === 'translate'
              ? 'Translating audio into English captions...'
              : transcriptionMode === 'song'
                ? 'Song Mode: transcribing lyrics...'
                : 'Speech Mode: transcribing audio with timestamps...',
        progress: pct,
      })

      const baseOptions: Record<string, unknown> = {
        chunk_length_s: transcriptionMode === 'song' ? 18 : 30,
        stride_length_s: 3,
        task: outputMode === 'translate' ? 'translate' : 'transcribe',
        // Gentle anti-loop guard in Song Mode stops "To Laga To Laga" loops while allowing chorus repeats
        repetition_penalty: transcriptionMode === 'speech' ? 1.18 : 1.1,
        no_repeat_ngram_size: transcriptionMode === 'speech' ? 3 : 4,
      }

      if (language && language !== 'auto' && LANG_MAP[language]) {
        baseOptions.language = LANG_MAP[language]
      }

      let result: { text?: string; chunks?: ASRChunk[] }
      let gotWordTs = false

      try {
        result = await transcriber(slice.samples, { ...baseOptions, return_timestamps: 'word' })
        gotWordTs = true
        anyWordTimestamps = true
      } catch {
        result = await transcriber(slice.samples, { ...baseOptions, return_timestamps: true })
      }

      if (result.text?.trim()) {
        rawTextParts.push(result.text.trim())
      }

      const localChunks: ASRChunk[] =
        result.chunks && result.chunks.length > 0
          ? result.chunks
          : result.text?.trim()
            ? [{ text: result.text.trim(), timestamp: [0, slice.durationSeconds] }]
            : []

      let maxSliceEnd = committedTimeBoundary
      for (const lc of localChunks) {
        const localStart = typeof lc.timestamp?.[0] === 'number' ? lc.timestamp[0] : 0
        const localEnd =
          typeof lc.timestamp?.[1] === 'number'
            ? lc.timestamp[1]
            : Math.min(slice.durationSeconds, localStart + (gotWordTs ? 0.35 : 1.5))

        const globalStart = Number((slice.offsetSeconds + localStart).toFixed(2))
        const globalEnd = Number(
          Math.min(duration, slice.offsetSeconds + Math.max(localStart + 0.08, localEnd)).toFixed(2)
        )

        if (sliceIdx > 0 && globalStart < committedTimeBoundary - 0.15) {
          continue
        }

        mergedChunks.push({
          text: lc.text,
          timestamp: [globalStart, globalEnd],
        })
        if (globalEnd > maxSliceEnd) maxSliceEnd = globalEnd
      }

      committedTimeBoundary = Math.max(
        committedTimeBoundary,
        Math.min(maxSliceEnd, slice.offsetSeconds + slice.durationSeconds - 0.5)
      )
    }

    const segments = buildSegmentsFromChunks(
      mergedChunks,
      duration,
      outputMode,
      language,
      transcriptionMode,
      anyWordTimestamps
    )

    self.postMessage({
      status: 'complete',
      segments,
      rawText: rawTextParts.join(' '),
      timingSource: anyWordTimestamps ? 'whisper-word' : 'whisper-chunk',
    })
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Whisper transcription failed.'
    const isOom = /array buffer allocation failed|out of memory|oom/i.test(rawMsg)
    self.postMessage({
      status: 'error',
      error: isOom
        ? 'Browser RAM is full. Close extra heavy tabs, hard-refresh (Ctrl+Shift+R), or try Whisper Base (~75MB).'
        : rawMsg,
    })
  }
})