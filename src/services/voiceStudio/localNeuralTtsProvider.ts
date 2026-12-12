import type {
  TTSProviderAdapter,
  VoiceCapabilities,
  VoiceProfile,
  VoiceSynthesisProgress,
  VoiceSynthesisRequest,
  VoiceSynthesisResult,
} from '../../types/voiceStudio'

interface LocalNeuralVoiceDef {
  profile: VoiceProfile
  modelId: string
  fallbackModelId?: string
  preferQuantized: boolean
}

const MMS_NEURAL_CAPABILITIES: VoiceCapabilities = {
  supportsDownloadableAudio: true,
  supportsLivePlayback: true,
  supportsRate: false,
  supportsPitch: false,
  supportsVolume: true,
  supportsStability: false,
  supportsSimilarity: false,
  supportsExpressiveness: false,
  supportsEmotion: false,
  supportsStyle: false,
  supportsPauses: true,
  supportsPhonemes: false,
  supportsProgress: true,
  supportsCancel: true,
  maxRecommendedChars: 6000,
}

const PROVIDER_ID = 'local-neural-mms-tts'
const PROVIDER_NAME = 'Local Open-Source Neural TTS (MMS)'

const VERIFIED_LOCAL_VOICES: LocalNeuralVoiceDef[] = [
  {
    modelId: 'Xenova/mms-tts-eng',
    preferQuantized: true,
    profile: {
      id: `${PROVIDER_ID}::mms-eng`,
      providerId: PROVIDER_ID,
      providerName: PROVIDER_NAME,
      providerCategory: 'open-source-local',
      modelName: 'Meta MMS-TTS English (VITS ONNX · ~38 MB)',
      name: 'MMS Neural — English (Downloadable WAV)',
      languageCode: 'en-US',
      languageBase: 'en',
      languageLabel: 'English',
      accent: 'Neutral',
      gender: 'unspecified',
      ageStyle: 'unspecified',
      characterTags: ['100% Local', 'Downloadable WAV', 'Offline Cache', 'No API Key'],
      narrationStyles: [],
      supportedEmotions: [],
      isLocalOnly: true,
      requiresNetwork: false,
      capabilities: MMS_NEURAL_CAPABILITIES,
      providerNote:
        'Runs Meta facebook/mms-tts-eng (ONNX via Xenova) directly in a local browser Web Worker. Downloads once (~38 MB), caches in browser, and generates real 16kHz downloadable WAV audio. License: CC-BY-NC-4.0.',
    },
  },
  {
    modelId: 'bernettorlando/mms-tts-guj-ONNX-q8',
    fallbackModelId: 'naklitechie/mms-tts-gu-ONNX',
    preferQuantized: false,
    profile: {
      id: `${PROVIDER_ID}::mms-guj`,
      providerId: PROVIDER_ID,
      providerName: PROVIDER_NAME,
      providerCategory: 'open-source-local',
      modelName: 'Meta MMS-TTS Gujarati (VITS ONNX q8 · ~37 MB)',
      name: 'MMS Neural — Gujarati (Downloadable WAV)',
      languageCode: 'gu-IN',
      languageBase: 'gu',
      languageLabel: 'Gujarati',
      accent: 'Indian',
      gender: 'unspecified',
      ageStyle: 'unspecified',
      characterTags: ['Gujarati Unicode', '100% Local', 'Downloadable WAV', 'No API Key'],
      narrationStyles: [],
      supportedEmotions: [],
      isLocalOnly: true,
      requiresNetwork: false,
      capabilities: MMS_NEURAL_CAPABILITIES,
      providerNote:
        'Runs quantized ONNX export of Meta facebook/mms-tts-guj locally in a Web Worker (~37 MB). Best with Gujarati Unicode script (ગુજરાતી). Generates real 16kHz downloadable WAV audio. License: CC-BY-NC-4.0.',
    },
  },
  {
    modelId: 'Xenova/mms-tts-hin',
    preferQuantized: true,
    profile: {
      id: `${PROVIDER_ID}::mms-hin`,
      providerId: PROVIDER_ID,
      providerName: PROVIDER_NAME,
      providerCategory: 'open-source-local',
      modelName: 'Meta MMS-TTS Hindi (VITS ONNX · ~38 MB)',
      name: 'MMS Neural — Hindi (Downloadable WAV)',
      languageCode: 'hi-IN',
      languageBase: 'hi',
      languageLabel: 'Hindi',
      accent: 'Indian',
      gender: 'unspecified',
      ageStyle: 'unspecified',
      characterTags: ['Devanagari Unicode', '100% Local', 'Downloadable WAV', 'No API Key'],
      narrationStyles: [],
      supportedEmotions: [],
      isLocalOnly: true,
      requiresNetwork: false,
      capabilities: MMS_NEURAL_CAPABILITIES,
      providerNote:
        'Runs Meta facebook/mms-tts-hin (ONNX via Xenova) locally in a Web Worker (~38 MB). Best with Hindi Devanagari script (हिन्दी). Generates real 16kHz downloadable WAV audio. License: CC-BY-NC-4.0.',
    },
  },
]

/**
 * Encodes a mono Float32Array waveform into a genuine 16-bit PCM WAV Blob.
 */
export function encodeFloat32MonoToWavBlob(
  samples: Float32Array,
  sampleRate: number,
  volumeGain: number = 1.0
): Blob {
  const numSamples = samples.length
  const bytesPerSample = 2
  const dataSize = numSamples * bytesPerSample
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM header length
  view.setUint16(20, 1, true) // Linear PCM
  view.setUint16(22, 1, true) // Mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * bytesPerSample, true)
  view.setUint16(32, bytesPerSample, true)
  view.setUint16(34, 16, true) // 16-bit
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)

  const gain = Math.max(0.05, Math.min(1.5, volumeGain))
  let offset = 44
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i] * gain))
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true)
    offset += 2
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

type WorkerOutMessage =
  | {
      type: 'progress'
      jobId: number
      stage: VoiceSynthesisProgress['stage']
      percent: number
      message: string
      activeParagraphIndex?: number
    }
  | {
      type: 'result'
      jobId: number
      audio: Float32Array
      sampleRate: number
    }
  | { type: 'cancelled'; jobId: number }
  | { type: 'error'; jobId: number; message: string }

export class LocalNeuralTtsProvider implements TTSProviderAdapter {
  public readonly id = PROVIDER_ID
  public readonly name = PROVIDER_NAME
  public readonly category = 'open-source-local' as const
  public readonly description =
    'Verified open-source Meta MMS-TTS ONNX models running locally in a browser Web Worker for English, Gujarati, and Hindi with real downloadable WAV output.'
  public readonly requiresApiKey = false

  private worker: Worker | null = null
  private nextJobId = 1
  private activeJobId: number | null = null
  private activeReject: ((reason?: unknown) => void) | null = null
  private previewCache = new Map<string, { blob: Blob; durationSec: number; sampleRate: number }>()

  public isAvailable(): boolean {
    return typeof window !== 'undefined' && typeof Worker !== 'undefined'
  }

  public listVoices(): VoiceProfile[] {
    return VERIFIED_LOCAL_VOICES.map((v) => v.profile)
  }

  public supportsLanguage(languageBase: string): boolean {
    const target = languageBase.toLowerCase()
    return VERIFIED_LOCAL_VOICES.some((v) => v.profile.languageBase === target)
  }

  public getCapabilities(): VoiceCapabilities {
    return MMS_NEURAL_CAPABILITIES
  }

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL('../../workers/ttsWorker.ts', import.meta.url), {
        type: 'module',
      })
    }
    return this.worker
  }

  private runSynthesisJob(
    def: LocalNeuralVoiceDef,
    paragraphs: string[],
    pauseMs: number,
    volume: number,
    onProgress?: (p: VoiceSynthesisProgress) => void
  ): Promise<{ blob: Blob; durationSec: number; sampleRate: number }> {
    const worker = this.ensureWorker()
    const jobId = this.nextJobId++
    this.activeJobId = jobId

    return new Promise((resolve, reject) => {
      this.activeReject = reject

      const cleanup = () => {
        worker.removeEventListener('message', onMessage)
        worker.removeEventListener('error', onError)
        if (this.activeJobId === jobId) {
          this.activeJobId = null
          this.activeReject = null
        }
      }

      const onMessage = (ev: MessageEvent<WorkerOutMessage>) => {
        const msg = ev.data
        if (!msg || msg.jobId !== jobId) return

        if (msg.type === 'progress') {
          onProgress?.({
            stage: msg.stage,
            percent: msg.percent,
            message: msg.message,
            activeParagraphIndex: msg.activeParagraphIndex,
          })
        } else if (msg.type === 'result') {
          cleanup()
          const blob = encodeFloat32MonoToWavBlob(msg.audio, msg.sampleRate, volume)
          const durationSec = Number(
            Math.max(0.1, msg.audio.length / Math.max(8000, msg.sampleRate)).toFixed(2)
          )
          onProgress?.({
            stage: 'done',
            percent: 100,
            message: `Generated ${durationSec}s WAV audio locally (${msg.sampleRate} Hz).`,
          })
          resolve({ blob, durationSec, sampleRate: msg.sampleRate })
        } else if (msg.type === 'cancelled') {
          cleanup()
          reject(new Error('Generation cancelled.'))
        } else if (msg.type === 'error') {
          cleanup()
          reject(new Error(msg.message))
        }
      }

      const onError = (err: ErrorEvent) => {
        cleanup()
        reject(new Error(err.message || 'TTS Web Worker crashed unexpectedly.'))
      }

      worker.addEventListener('message', onMessage)
      worker.addEventListener('error', onError)

      worker.postMessage({
        type: 'synthesize',
        jobId,
        modelId: def.modelId,
        fallbackModelId: def.fallbackModelId,
        preferQuantized: def.preferQuantized,
        paragraphs,
        pauseMs,
      })
    })
  }

  public async synthesize(request: VoiceSynthesisRequest): Promise<VoiceSynthesisResult> {
    const def = VERIFIED_LOCAL_VOICES.find((v) => v.profile.id === request.voice.id)
    if (!def) {
      throw new Error(`Unknown local neural voice: ${request.voice.name}`)
    }

    const paragraphs = (
      request.paragraphs && request.paragraphs.length > 0
        ? request.paragraphs
        : [request.text]
    )
      .map((s) => s.trim())
      .filter(Boolean)

    if (!paragraphs.length) {
      throw new Error('Enter some text before generating audio.')
    }

    const out = await this.runSynthesisJob(
      def,
      paragraphs,
      request.settings.pauseBetweenParagraphsMs,
      request.settings.volume,
      request.onProgress
    )

    return {
      providerId: this.id,
      voiceId: def.profile.id,
      mode: 'audio-buffer',
      audioBlob: out.blob,
      mimeType: 'audio/wav',
      sampleRate: out.sampleRate,
      durationSec: out.durationSec,
      notice: `Generated ${out.durationSec}s local neural WAV audio via ${def.modelId}.`,
    }
  }

  public async previewVoice(
    voice: VoiceProfile,
    sampleText: string,
    settings: VoiceSynthesisRequest['settings']
  ): Promise<VoiceSynthesisResult> {
    const def = VERIFIED_LOCAL_VOICES.find((v) => v.profile.id === voice.id)
    if (!def) {
      throw new Error(`Unknown local neural voice: ${voice.name}`)
    }

    const cacheKey = `${voice.id}::${sampleText.trim()}`
    const cached = this.previewCache.get(cacheKey)
    if (cached) {
      return {
        providerId: this.id,
        voiceId: voice.id,
        mode: 'audio-buffer',
        audioBlob: cached.blob,
        mimeType: 'audio/wav',
        sampleRate: cached.sampleRate,
        durationSec: cached.durationSec,
      }
    }

    const out = await this.runSynthesisJob(def, [sampleText], 0, settings.volume)
    this.previewCache.set(cacheKey, out)

    return {
      providerId: this.id,
      voiceId: voice.id,
      mode: 'audio-buffer',
      audioBlob: out.blob,
      mimeType: 'audio/wav',
      sampleRate: out.sampleRate,
      durationSec: out.durationSec,
    }
  }

  public cancel(): void {
    if (this.activeJobId !== null && this.worker) {
      this.worker.postMessage({ type: 'cancel', jobId: this.activeJobId })
      if (this.activeReject) {
        this.activeReject(new Error('Generation cancelled.'))
        this.activeReject = null
      }
      this.activeJobId = null
    }
  }
}

export const localNeuralTtsProvider = new LocalNeuralTtsProvider()