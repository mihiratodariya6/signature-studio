import type {
  VoiceCapabilities,
  VoiceLanguageCode,
  VoiceOption,
  VoiceStyleName,
} from '../../types/voice'

export interface VoiceSynthesisRequest {
  text: string
  language: VoiceLanguageCode
  voiceId: string
  rate: number
  pitch: number
  style?: VoiceStyleName
}

export interface VoiceProvider {
  readonly id: string
  readonly name: string
  readonly isFreeLocal: boolean
  isSupported(): boolean
  listVoices(language: VoiceLanguageCode): VoiceOption[]
  preview(req: VoiceSynthesisRequest, onEnd?: () => void, onError?: (msg: string) => void): void
  stop(): void
}

const BROWSER_TTS_CAPABILITIES: VoiceCapabilities = {
  supportsAudioFileDownload: false,
  supportsStyleControls: false,
  supportedStyles: ['normal'],
  supportsWordTimestamps: false,
  supportsPitch: true,
  supportsRate: true,
}

function guessGenderFromVoiceName(name: string): 'male' | 'female' | 'unknown' {
  const lower = name.toLowerCase()
  if (
    lower.includes('female') ||
    lower.includes('woman') ||
    lower.includes('dhwani') ||
    lower.includes('swara') ||
    lower.includes('neerja') ||
    lower.includes('heera') ||
    lower.includes('kalpana') ||
    lower.includes('zira') ||
    lower.includes('samantha') ||
    lower.includes('lekha') ||
    lower.includes('aria') ||
    lower.includes('sara')
  ) {
    return 'female'
  }
  if (
    lower.includes('male') ||
    lower.includes('man') ||
    lower.includes('niranjan') ||
    lower.includes('madhur') ||
    lower.includes('prabhat') ||
    lower.includes('hemant') ||
    lower.includes('ravi') ||
    lower.includes('david') ||
    lower.includes('mark') ||
    lower.includes('daniel') ||
    lower.includes('guy')
  ) {
    return 'male'
  }
  return 'unknown'
}

/**
 * Free Device SpeechSynthesis Provider.
 * Only exposes genuinely installed OS/browser voices and never displays fake emotion controls.
 */
class BrowserSpeechSynthesisProvider implements VoiceProvider {
  public readonly id = 'browser-speech-synthesis'
  public readonly name = 'Device Speech Engine (Free Preview)'
  public readonly isFreeLocal = true

  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window
  }

  public listVoices(language: VoiceLanguageCode): VoiceOption[] {
    if (!this.isSupported()) return []
    const prefix = language.split('-')[0].toLowerCase()
    const rawVoices = window.speechSynthesis.getVoices()

    const matching = rawVoices.filter((v) => v.lang.toLowerCase().startsWith(prefix))

    return matching.map((v) => ({
      id: v.voiceURI,
      providerId: this.id,
      name: v.name,
      lang: v.lang,
      gender: guessGenderFromVoiceName(v.name),
      localService: v.localService,
      capabilities: BROWSER_TTS_CAPABILITIES,
    }))
  }

  public preview(
    req: VoiceSynthesisRequest,
    onEnd?: () => void,
    onError?: (msg: string) => void
  ): void {
    if (!this.isSupported()) {
      onError?.('Speech synthesis is not supported in this browser.')
      return
    }

    const clean = req.text.trim()
    if (!clean) {
      onError?.('Enter some text first to preview voice.')
      return
    }

    try {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(clean)
      utter.lang = req.language
      utter.rate = Math.max(0.5, Math.min(2, req.rate))
      utter.pitch = Math.max(0.5, Math.min(1.8, req.pitch))

      const voices = window.speechSynthesis.getVoices()
      const picked =
        voices.find((v) => v.voiceURI === req.voiceId) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(req.language.split('-')[0]))

      if (picked) {
        utter.voice = picked
      }

      utter.onend = () => onEnd?.()
      utter.onerror = (ev) => {
        if (ev.error !== 'interrupted' && ev.error !== 'canceled') {
          onError?.(`Voice preview error: ${ev.error}`)
        }
        onEnd?.()
      }

      window.speechSynthesis.speak(utter)
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Unable to start speech preview.')
      onEnd?.()
    }
  }

  public stop(): void {
    if (this.isSupported()) {
      window.speechSynthesis.cancel()
    }
  }
}

/**
 * Pluggable Voice Service Registry — shared across Typography Studio
 * and future standalone Text to Voice module.
 */
class SharedVoiceService {
  private providers: VoiceProvider[] = [new BrowserSpeechSynthesisProvider()]

  public registerProvider(provider: VoiceProvider): void {
    if (!this.providers.some((p) => p.id === provider.id)) {
      this.providers.unshift(provider)
    }
  }

  public getPrimaryProvider(): VoiceProvider {
    return this.providers[0]
  }

  public isSpeechSupported(): boolean {
    return this.providers.some((p) => p.isSupported())
  }

  public getVerifiedVoices(language: VoiceLanguageCode): VoiceOption[] {
    const out: VoiceOption[] = []
    for (const provider of this.providers) {
      if (provider.isSupported()) {
        out.push(...provider.listVoices(language))
      }
    }
    return out
  }

  public subscribeVoicesChanged(callback: () => void): () => void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return () => {}
    }
    const handler = () => callback()
    window.speechSynthesis.addEventListener('voiceschanged', handler)
    // Trigger initial browser voice load
    window.speechSynthesis.getVoices()
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', handler)
    }
  }

  public previewSpeech(
    req: VoiceSynthesisRequest,
    onEnd?: () => void,
    onError?: (msg: string) => void
  ): void {
    const provider =
      this.providers.find((p) =>
        p.listVoices(req.language).some((v) => v.id === req.voiceId)
      ) || this.getPrimaryProvider()
    provider.preview(req, onEnd, onError)
  }

  public stopAllPreviews(): void {
    for (const p of this.providers) {
      p.stop()
    }
  }

  /**
   * Honest capability notice per language — explains real browser TTS limits clearly.
   */
  public getHonestLimitationNote(language: VoiceLanguageCode, foundVoiceCount: number): string {
    const langLabel =
      language === 'gu-IN' ? 'Gujarati' : language === 'hi-IN' ? 'Hindi' : 'English'
    if (foundVoiceCount === 0) {
      return `No installed ${langLabel} system voice was detected in this browser. Use "Record Mic Voiceover" or import a voice audio file below for real downloadable & video-exportable audio.`
    }
    return `${foundVoiceCount} verified ${langLabel} system voice(s) detected for live preview (Rate & Pitch supported). Browser SpeechSynthesis cannot export directly to WAV/MP4 — use "Record Mic Voiceover" or Import Audio to mix voice into exported videos.`
  }
}

export const voiceService = new SharedVoiceService()

/**
 * Clean Browser Microphone Voiceover Recorder — produces real downloadable audio
 * that mixes directly into the multi-track timeline and video export.
 */
export class MicVoiceoverRecorder {
  private mediaRecorder: MediaRecorder | null = null
  private stream: MediaStream | null = null
  private chunks: BlobPart[] = []
  private startedAt = 0

  public async start(): Promise<void> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      throw new Error('Microphone recording is not supported in this browser.')
    }

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    })

    const mimeCandidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
    ]
    const mimeType =
      typeof MediaRecorder !== 'undefined'
        ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
        : ''

    this.chunks = []
    this.mediaRecorder = new MediaRecorder(
      this.stream,
      mimeType ? { mimeType } : undefined
    )
    this.mediaRecorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) this.chunks.push(ev.data)
    }

    this.startedAt = performance.now()
    this.mediaRecorder.start(150)
  }

  public stop(): Promise<{ blob: Blob; durationSec: number }> {
    return new Promise((resolve, reject) => {
      const rec = this.mediaRecorder
      if (!rec || rec.state === 'inactive') {
        this.cleanup()
        reject(new Error('Recorder is not active.'))
        return
      }

      rec.onstop = () => {
        const elapsed = Math.max(0.2, (performance.now() - this.startedAt) / 1000)
        const mime = rec.mimeType || 'audio/webm'
        const blob = new Blob(this.chunks, { type: mime })
        this.cleanup()
        resolve({ blob, durationSec: Number(elapsed.toFixed(2)) })
      }

      rec.stop()
    })
  }

  public cleanup(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop())
      this.stream = null
    }
    this.mediaRecorder = null
    this.chunks = []
  }
}