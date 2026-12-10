import { pipeline, env } from '@huggingface/transformers'
import type { CaptionOutputMode, CaptionSegment, WordTiming } from '../types/captions'
import { cleanIndicText, transliterateToEnglishABC } from '../utils/transliterate'

env.allowLocalModels = false

type ASRChunk = { text: string; timestamp: [number, number | null] }

type ASRRunner = (
  audio: Float32Array,
  options: Record<string, unknown>
) => Promise<{
  text?: string
  chunks?: ASRChunk[]
}>

let cachedModelId: string | null = null
let transcriber: ASRRunner | null = null

const LANG_MAP: Record<string, string> = {
  en: 'english',
  hi: 'hindi',
  gu: 'gujarati',
}

function buildSegmentsFromChunks(
  chunks: ASRChunk[],
  audioDuration: number,
  outputMode: CaptionOutputMode,
  language: string
): CaptionSegment[] {
  const segments: CaptionSegment[] = []
  let lastText = ''
  const stripUrdu = outputMode === 'original' && (language === 'hi' || language === 'gu')

  // Merge tiny word-level chunks (if word timestamps returned) into clean 4-word beat groups
  const isWordLevel =
    chunks.length > 6 &&
    chunks.filter((c) => c.text.trim().split(/\s+/).length === 1).length > chunks.length * 0.6

  if (isWordLevel) {
    const cleanedWords: Array<{ orig: string; display: string; start: number; end: number }> = []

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
          : Math.min(audioDuration, Math.max(start + 0.35, nextStart))

      const display =
        outputMode === 'hinglish' ? transliterateToEnglishABC(orig) : orig

      if (!display) continue
      cleanedWords.push({
        orig,
        display,
        start: Number(Math.max(0, start).toFixed(2)),
        end: Number(Math.max(start + 0.15, Math.min(audioDuration, end)).toFixed(2)),
      })
    }

    const GROUP_SIZE = 4
    for (let i = 0; i < cleanedWords.length; i += GROUP_SIZE) {
      const slice = cleanedWords.slice(i, i + GROUP_SIZE)
      if (!slice.length) continue
      const text = slice.map((w) => w.display).join(' ')
      const originalText = slice.map((w) => w.orig).join(' ')
      if (text.toLowerCase() === lastText.toLowerCase()) continue
      lastText = text

      segments.push({
        id: `seg-w-${i}-${Date.now()}`,
        start: slice[0].start,
        end: Math.max(slice[slice.length - 1].end, slice[0].start + 0.35),
        text,
        originalText,
        words: slice.map((w) => ({ word: w.display, start: w.start, end: w.end })),
      })
    }

    return segments
  }

  // Fallback for sentence/chunk timestamps
  for (let idx = 0; idx < chunks.length; idx++) {
    const chunk = chunks[idx]
    const origClean = cleanIndicText(chunk.text, stripUrdu)
    if (!origClean) continue

    const displayClean =
      outputMode === 'hinglish' ? transliterateToEnglishABC(origClean) : origClean

    if (!displayClean || displayClean.toLowerCase() === lastText.toLowerCase()) continue
    lastText = displayClean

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
    const safeEnd = Math.max(safeStart + 0.4, Math.min(audioDuration, rawEnd))

    const tokens = displayClean.split(/\s+/).filter(Boolean)
    const origTokens = origClean.split(/\s+/).filter(Boolean)
    const WORDS_PER_LINE = 4
    const totalDur = safeEnd - safeStart
    const wordDur = totalDur / Math.max(1, tokens.length)

    for (let i = 0; i < tokens.length; i += WORDS_PER_LINE) {
      const slice = tokens.slice(i, i + WORDS_PER_LINE)
      const origSlice = origTokens.slice(i, i + WORDS_PER_LINE)
      const segStart = Number((safeStart + i * wordDur).toFixed(2))
      const segEnd = Number(
        Math.max(segStart + 0.35, safeStart + (i + slice.length) * wordDur).toFixed(2)
      )

      const words: WordTiming[] = slice.map((w, wIdx) => ({
        word: w,
        start: Number((segStart + wIdx * wordDur).toFixed(2)),
        end: Number((segStart + (wIdx + 1) * wordDur).toFixed(2)),
      }))

      segments.push({
        id: `seg-${idx}-${i}-${Date.now()}`,
        start: segStart,
        end: segEnd,
        text: slice.join(' '),
        originalText: origSlice.length ? origSlice.join(' ') : slice.join(' '),
        words,
      })
    }
  }

  return segments
}

self.addEventListener('message', async (event: MessageEvent) => {
  const { type, audio, modelId, language, outputMode, duration } = event.data as {
    type: string
    audio: Float32Array
    modelId: string
    language: string
    outputMode: CaptionOutputMode
    duration: number
  }

  if (type !== 'transcribe') return

  try {
    if (!transcriber || cachedModelId !== modelId) {
      self.postMessage({
        status: 'loading',
        message: `Loading ${modelId.split('/')[1]} (cached after first load)...`,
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
              progress: Math.round(info.progress),
            })
          }
        },
      })) as unknown as ASRRunner

      cachedModelId = modelId
    }

    self.postMessage({
      status: 'transcribing',
      message:
        outputMode === 'translate'
          ? 'Listening & translating captions into English...'
          : outputMode === 'hinglish'
            ? 'Listening & generating Hinglish / Gujlish (ABC) captions...'
            : 'Listening & syncing captions to song beat...',
      progress: 55,
    })

    const baseOptions: Record<string, unknown> = {
      chunk_length_s: 20,
      stride_length_s: 4,
      task: outputMode === 'translate' ? 'translate' : 'transcribe',
      repetition_penalty: 1.25,
      no_repeat_ngram_size: 3,
    }

    if (language && language !== 'auto' && LANG_MAP[language]) {
      baseOptions.language = LANG_MAP[language]
    }

    // Try exact word-level timestamps first for tight song beat sync, fallback gracefully
    let result: { text?: string; chunks?: ASRChunk[] }
    try {
      result = await transcriber(audio, { ...baseOptions, return_timestamps: 'word' })
    } catch {
      result = await transcriber(audio, { ...baseOptions, return_timestamps: true })
    }

    const chunks =
      result.chunks && result.chunks.length > 0
        ? result.chunks
        : result.text?.trim()
          ? [{ text: result.text.trim(), timestamp: [0, duration] as [number, number] }]
          : []

    const segments = buildSegmentsFromChunks(chunks, duration, outputMode, language)

    self.postMessage({
      status: 'complete',
      segments,
      rawText: result.text || '',
    })
  } catch (err) {
    self.postMessage({
      status: 'error',
      error: err instanceof Error ? err.message : 'Whisper transcription failed.',
    })
  }
})