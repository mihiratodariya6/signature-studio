import { env, pipeline } from '@huggingface/transformers'

env.allowLocalModels = false

// Prevent multi-thread WASM heap multiplication crashes in browsers
const onnxWasm = (
  env.backends as { onnx?: { wasm?: { numThreads?: number; proxy?: boolean } } }
)?.onnx?.wasm
if (onnxWasm) {
  onnxWasm.numThreads = 1
  onnxWasm.proxy = false
}

interface TtsSynthesizeMessage {
  type: 'synthesize'
  jobId: number
  modelId: string
  fallbackModelId?: string
  preferQuantized: boolean
  paragraphs: string[]
  pauseMs: number
}

interface TtsCancelMessage {
  type: 'cancel'
  jobId: number
}

type IncomingWorkerMsg = TtsSynthesizeMessage | TtsCancelMessage

type TtsPipelineRunner = ((
  text: string
) => Promise<{
  audio: Float32Array
  sampling_rate: number
}>) & {
  dispose?: () => Promise<void>
}

let cachedModelId: string | null = null
let activeSynthesizer: TtsPipelineRunner | null = null
let cancelledJobId = 0

function postWorker(payload: unknown, transfer?: Transferable[]): void {
  const workerSelf = self as unknown as Worker
  if (transfer && transfer.length > 0) {
    workerSelf.postMessage(payload, transfer)
  } else {
    workerSelf.postMessage(payload)
  }
}

/**
 * Splits long text into safe VITS chunks (~210 chars) on sentence punctuation
 * without corrupting Gujarati or Hindi Unicode combining characters.
 */
function chunkParagraphSafe(text: string, maxChars: number = 210): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (!cleaned) return []
  if (cleaned.length <= maxChars) return [cleaned]

  const sentences = cleaned
    .split(/(?<=[.!?।॥;:])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

  const out: string[] = []
  let buffer = ''

  for (const sentence of sentences) {
    const candidate = buffer ? `${buffer} ${sentence}` : sentence
    if (candidate.length <= maxChars) {
      buffer = candidate
    } else {
      if (buffer) out.push(buffer)
      if (sentence.length > maxChars) {
        const words = sentence.split(/\s+/)
        let wBuf = ''
        for (const w of words) {
          const next = wBuf ? `${wBuf} ${w}` : w
          if (next.length <= maxChars) {
            wBuf = next
          } else {
            if (wBuf) out.push(wBuf)
            wBuf = w
          }
        }
        buffer = wBuf
      } else {
        buffer = sentence
      }
    }
  }
  if (buffer) out.push(buffer)
  return out
}

function concatFloat32WithSilence(
  chunks: Float32Array[],
  sampleRate: number,
  pauseMs: number
): Float32Array {
  if (!chunks.length) return new Float32Array(0)
  const silenceSamples = Math.max(0, Math.round((pauseMs / 1000) * sampleRate))
  const totalLen =
    chunks.reduce((sum, arr) => sum + arr.length, 0) +
    Math.max(0, chunks.length - 1) * silenceSamples

  const merged = new Float32Array(totalLen)
  let offset = 0
  for (let i = 0; i < chunks.length; i++) {
    merged.set(chunks[i], offset)
    offset += chunks[i].length
    if (i < chunks.length - 1 && silenceSamples > 0) {
      offset += silenceSamples
    }
  }
  return merged
}

async function loadModelWithFallback(
  jobId: number,
  modelId: string,
  fallbackModelId: string | undefined,
  preferQuantized: boolean
): Promise<TtsPipelineRunner> {
  if (activeSynthesizer && cachedModelId === modelId) {
    return activeSynthesizer
  }

  if (activeSynthesizer?.dispose) {
    await activeSynthesizer.dispose().catch(() => {})
    activeSynthesizer = null
    cachedModelId = null
  }

  const progressCallback = (ev: {
    status?: string
    file?: string
    progress?: number
  }) => {
    if (cancelledJobId >= jobId) return
    if (ev.status === 'progress' && typeof ev.progress === 'number') {
      const pct = Math.max(1, Math.min(99, Math.round(ev.progress)))
      postWorker({
        type: 'progress',
        jobId,
        stage: 'loading-model',
        percent: Math.round(pct * 0.45),
        message: `Downloading open-source neural model (${pct}%)... Cached locally after first load.`,
      })
    } else if (ev.status === 'initiate' && ev.file) {
      postWorker({
        type: 'progress',
        jobId,
        stage: 'loading-model',
        percent: 5,
        message: `Fetching model file: ${ev.file}...`,
      })
    }
  }

  const attempts: Array<{ repo: string; opts: Record<string, unknown> }> = []
  if (preferQuantized) {
    attempts.push({ repo: modelId, opts: { dtype: 'q8', progress_callback: progressCallback } })
    attempts.push({ repo: modelId, opts: { progress_callback: progressCallback } })
  } else {
    attempts.push({ repo: modelId, opts: { progress_callback: progressCallback } })
    attempts.push({ repo: modelId, opts: { dtype: 'fp32', progress_callback: progressCallback } })
  }
  if (fallbackModelId) {
    attempts.push({ repo: fallbackModelId, opts: { progress_callback: progressCallback } })
  }

  let lastErr: unknown = null
  for (const attempt of attempts) {
    if (cancelledJobId >= jobId) {
      throw new Error('Cancelled by user.')
    }
    try {
      const loaded = (await pipeline(
        'text-to-speech',
        attempt.repo,
        attempt.opts
      )) as unknown as TtsPipelineRunner
      activeSynthesizer = loaded
      cachedModelId = modelId
      return loaded
    } catch (err) {
      lastErr = err
    }
  }

  throw new Error(
    `Failed to load local neural TTS model (${modelId}): ${
      lastErr instanceof Error ? lastErr.message : 'Network or ONNX initialization error.'
    }`
  )
}

self.addEventListener('message', async (event: MessageEvent<IncomingWorkerMsg>) => {
  const msg = event.data
  if (!msg) return

  if (msg.type === 'cancel') {
    cancelledJobId = Math.max(cancelledJobId, msg.jobId)
    return
  }

  if (msg.type !== 'synthesize') return

  const { jobId, modelId, fallbackModelId, preferQuantized, paragraphs, pauseMs } = msg

  try {
    postWorker({
      type: 'progress',
      jobId,
      stage: 'loading-model',
      percent: 4,
      message: `Preparing local neural voice (${modelId})...`,
    })

    const synth = await loadModelWithFallback(jobId, modelId, fallbackModelId, preferQuantized)
    if (cancelledJobId >= jobId) {
      postWorker({ type: 'cancelled', jobId })
      return
    }

    const cleanParagraphs = paragraphs.map((p) => p.trim()).filter(Boolean)
    if (!cleanParagraphs.length) {
      throw new Error('No text provided for speech synthesis.')
    }

    const paragraphBuffers: Float32Array[] = []
    let sampleRate = 16000

    for (let pIdx = 0; pIdx < cleanParagraphs.length; pIdx++) {
      if (cancelledJobId >= jobId) {
        postWorker({ type: 'cancelled', jobId })
        return
      }

      const subChunks = chunkParagraphSafe(cleanParagraphs[pIdx], 210)
      const subBuffers: Float32Array[] = []

      for (let cIdx = 0; cIdx < subChunks.length; cIdx++) {
        if (cancelledJobId >= jobId) {
          postWorker({ type: 'cancelled', jobId })
          return
        }

        const baseFraction =
          (pIdx + cIdx / Math.max(1, subChunks.length)) / cleanParagraphs.length
        const pct = Math.min(96, Math.max(48, Math.round(48 + baseFraction * 48)))

        postWorker({
          type: 'progress',
          jobId,
          stage: 'synthesizing',
          percent: pct,
          activeParagraphIndex: pIdx,
          message:
            cleanParagraphs.length > 1
              ? `Synthesizing paragraph ${pIdx + 1} of ${cleanParagraphs.length} locally...`
              : `Synthesizing speech locally (${pct}%)...`,
        })

        const out = await synth(subChunks[cIdx])
        if (out && out.audio && out.audio.length > 0) {
          sampleRate = out.sampling_rate || sampleRate
          subBuffers.push(
            out.audio instanceof Float32Array ? out.audio : new Float32Array(out.audio)
          )
        }
      }

      if (subBuffers.length > 0) {
        paragraphBuffers.push(concatFloat32WithSilence(subBuffers, sampleRate, 160))
      }
    }

    if (cancelledJobId >= jobId) {
      postWorker({ type: 'cancelled', jobId })
      return
    }

    const merged = concatFloat32WithSilence(paragraphBuffers, sampleRate, pauseMs)
    if (!merged.length) {
      throw new Error(
        'Model produced empty audio. Make sure the script matches the selected language script (e.g., Gujarati script for Gujarati MMS, Devanagari for Hindi MMS, Latin for English MMS).'
      )
    }

    postWorker(
      {
        type: 'result',
        jobId,
        audio: merged,
        sampleRate,
      },
      [merged.buffer]
    )
  } catch (err) {
    if (cancelledJobId >= jobId) {
      postWorker({ type: 'cancelled', jobId })
      return
    }
    postWorker({
      type: 'error',
      jobId,
      message: err instanceof Error ? err.message : 'Local neural TTS synthesis failed.',
    })
  }
})