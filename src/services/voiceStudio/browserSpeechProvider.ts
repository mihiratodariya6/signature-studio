import type {
  TTSProviderAdapter,
  VoiceCapabilities,
  VoiceGender,
  VoiceProfile,
  VoiceSynthesisRequest,
  VoiceSynthesisResult,
} from '../../types/voiceStudio'

const BROWSER_CAPABILITIES: VoiceCapabilities = {
  supportsDownloadableAudio: false,
  supportsLivePlayback: true,
  supportsRate: true,
  supportsPitch: true,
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
  maxRecommendedChars: 12000,
}

const LANGUAGE_LABELS: Record<string, string> = {
  gu: 'Gujarati',
  hi: 'Hindi',
  en: 'English',
  mr: 'Marathi',
  bn: 'Bengali',
  ta: 'Tamil',
  te: 'Telugu',
  kn: 'Kannada',
  ml: 'Malayalam',
  pa: 'Punjabi',
  ur: 'Urdu',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Chinese',
  ar: 'Arabic',
}

const REGION_ACCENTS: Record<string, string> = {
  IN: 'Indian',
  US: 'American',
  GB: 'British',
  AU: 'Australian',
  CA: 'Canadian',
  IE: 'Irish',
  ZA: 'South African',
  NZ: 'New Zealand',
}

function parseLangMeta(bcp47: string): {
  base: string
  label: string
  accent: string | null
} {
  const normalized = bcp47.replace('_', '-').trim()
  const parts = normalized.split('-')
  const base = (parts[0] || 'en').toLowerCase()
  const region = parts.length > 1 ? parts[parts.length - 1].toUpperCase() : ''

  let label = LANGUAGE_LABELS[base]
  if (!label && typeof Intl !== 'undefined' && 'DisplayNames' in Intl) {
    try {
      const dn = new Intl.DisplayNames(['en'], { type: 'language' })
      label = dn.of(base) || normalized
    } catch {
      label = normalized.toUpperCase()
    }
  }

  return {
    base,
    label: label || normalized.toUpperCase(),
    accent: REGION_ACCENTS[region] ?? null,
  }
}

/**
 * Only classifies gender when explicitly indicated by known OS/browser voice naming.
 * Never guesses randomly — defaults to 'unspecified'.
 */
function detectVerifiedGender(voiceName: string): VoiceGender {
  const lower = voiceName.toLowerCase()
  if (
    /\bfemale\b|\bwoman\b|\bdhwani\b|\bswara\b|\bneerja\b|\bheera\b|\bkalpana\b|\bzira\b|\bsamantha\b|\blekha\b|\baria\b|\bjenny\b|\bava\b|\bemma\b/.test(
      lower
    )
  ) {
    return 'female'
  }
  if (
    /\bmale\b|\bman\b|\bniranjan\b|\bmadhur\b|\bprabhat\b|\bhemant\b|\bravi\b|\bdavid\b|\bmark\b|\bdaniel\b|\bguy\b|\bandrew\b|\bbrian\b/.test(
      lower
    )
  ) {
    return 'male'
  }
  return 'unspecified'
}

export class BrowserSpeechProvider implements TTSProviderAdapter {
  public readonly id = 'browser-speech-synthesis'
  public readonly name = 'Device Browser Speech'
  public readonly category = 'browser-speech' as const
  public readonly description =
    'Uses voices installed on your operating system and browser for instant live preview. Voice availability varies by device.'
  public readonly requiresApiKey = false

  private activeSessionToken = 0
  private pauseTimerId: number | null = null

  public isAvailable(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window
  }

  public getCapabilities(): VoiceCapabilities {
    return BROWSER_CAPABILITIES
  }

  public listVoices(): VoiceProfile[] {
    if (!this.isAvailable()) return []
    const nativeVoices = window.speechSynthesis.getVoices()
    if (!nativeVoices.length) return []

    return nativeVoices.map((v) => {
      const langMeta = parseLangMeta(v.lang)
      const gender = detectVerifiedGender(v.name)

      return {
        id: `${this.id}::${v.voiceURI}`,
        providerId: this.id,
        providerName: this.name,
        providerCategory: this.category,
        modelName: v.localService ? 'OS Local Speech Engine' : 'Browser Cloud Speech Voice',
        name: v.name,
        languageCode: v.lang,
        languageBase: langMeta.base,
        languageLabel: langMeta.label,
        accent: langMeta.accent,
        gender,
        ageStyle: 'unspecified',
        characterTags: v.localService ? ['On-Device', 'Live Preview'] : ['Browser Voice', 'Live Preview'],
        narrationStyles: [],
        supportedEmotions: [],
        isLocalOnly: v.localService,
        requiresNetwork: !v.localService,
        capabilities: BROWSER_CAPABILITIES,
        providerNote:
          'Browser SpeechSynthesis plays live through your speakers using installed device voices. It does not expose raw audio bytes for WAV/MP3 download; use a local Open-Source Neural TTS voice (Phase C) for downloadable audio files.',
      }
    })
  }

  public supportsLanguage(languageBase: string): boolean {
    const target = languageBase.toLowerCase()
    return this.listVoices().some((v) => v.languageBase === target)
  }

  public subscribeVoicesChanged(callback: () => void): () => void {
    if (!this.isAvailable()) return () => {}
    const handler = () => callback()
    window.speechSynthesis.addEventListener('voiceschanged', handler)
    // Trigger asynchronous browser voice population
    window.speechSynthesis.getVoices()
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', handler)
    }
  }

  private findNativeVoice(profile: VoiceProfile): SpeechSynthesisVoice | undefined {
    const rawUri = profile.id.replace(`${this.id}::`, '')
    const voices = window.speechSynthesis.getVoices()
    return (
      voices.find((v) => v.voiceURI === rawUri) ||
      voices.find((v) => v.name === profile.name && v.lang === profile.languageCode)
    )
  }

  private speakSingleUtterance(
    text: string,
    profile: VoiceProfile,
    rate: number,
    pitch: number,
    volume: number,
    sessionToken: number
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.activeSessionToken !== sessionToken) {
        resolve()
        return
      }
      const utter = new SpeechSynthesisUtterance(text)
      utter.lang = profile.languageCode
      utter.rate = Math.max(0.5, Math.min(2.0, rate))
      utter.pitch = Math.max(0.5, Math.min(1.8, pitch))
      utter.volume = Math.max(0, Math.min(1, volume))

      const nativeVoice = this.findNativeVoice(profile)
      if (nativeVoice) {
        utter.voice = nativeVoice
      }

      utter.onend = () => resolve()
      utter.onerror = (ev) => {
        if (ev.error === 'canceled' || ev.error === 'interrupted') {
          resolve()
          return
        }
        reject(new Error(`Browser speech error (${ev.error}) for "${profile.name}".`))
      }

      window.speechSynthesis.speak(utter)
    })
  }

  public async synthesize(request: VoiceSynthesisRequest): Promise<VoiceSynthesisResult> {
    if (!this.isAvailable()) {
      throw new Error('SpeechSynthesis is not supported in this browser.')
    }

    const segments = (
      request.paragraphs && request.paragraphs.length > 0
        ? request.paragraphs
        : [request.text]
    )
      .map((s) => s.trim())
      .filter(Boolean)

    if (!segments.length) {
      throw new Error('Enter some text before starting speech playback.')
    }

    this.cancel()
    const token = ++this.activeSessionToken
    const startedAt = performance.now()
    const pauseMs = Math.max(0, Math.min(3000, request.settings.pauseBetweenParagraphsMs || 0))

    for (let i = 0; i < segments.length; i++) {
      if (this.activeSessionToken !== token) break

      request.onProgress?.({
        percent: Math.round((i / segments.length) * 100),
        stage: 'speaking',
        message:
          segments.length > 1
            ? `Speaking paragraph ${i + 1} of ${segments.length}...`
            : `Speaking with ${request.voice.name}...`,
        activeParagraphIndex: i,
      })

      await this.speakSingleUtterance(
        segments[i],
        request.voice,
        request.settings.rate,
        request.settings.pitch,
        request.settings.volume,
        token
      )

      if (i < segments.length - 1 && pauseMs > 0 && this.activeSessionToken === token) {
        await new Promise<void>((res) => {
          this.pauseTimerId = window.setTimeout(() => {
            this.pauseTimerId = null
            res()
          }, pauseMs)
        })
      }
    }

    const elapsedSec = Number(Math.max(0.2, (performance.now() - startedAt) / 1000).toFixed(2))

    if (this.activeSessionToken === token) {
      request.onProgress?.({
        percent: 100,
        stage: 'done',
        message: 'Live browser playback finished.',
      })
    }

    return {
      providerId: this.id,
      voiceId: request.voice.id,
      mode: 'live-speech',
      durationSec: elapsedSec,
      notice:
        'Played live via Browser SpeechSynthesis. Downloadable WAV/MP3 files require a neural audio provider (coming in Phase C).',
    }
  }

  public async previewVoice(
    voice: VoiceProfile,
    sampleText: string,
    settings: VoiceSynthesisRequest['settings']
  ): Promise<VoiceSynthesisResult> {
    return this.synthesize({
      text: sampleText,
      voice,
      settings,
    })
  }

  public pause(): void {
    if (this.isAvailable() && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause()
    }
  }

  public resume(): void {
    if (this.isAvailable() && window.speechSynthesis.paused) {
      window.speechSynthesis.resume()
    }
  }

  public cancel(): void {
    this.activeSessionToken++
    if (this.pauseTimerId !== null) {
      window.clearTimeout(this.pauseTimerId)
      this.pauseTimerId = null
    }
    if (this.isAvailable()) {
      window.speechSynthesis.cancel()
    }
  }
}

export const browserSpeechProvider = new BrowserSpeechProvider()