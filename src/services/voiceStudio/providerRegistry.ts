import type {
  TTSProviderAdapter,
  VoiceLanguageFilter,
  VoiceProfile,
} from '../../types/voiceStudio'
import { browserSpeechProvider } from './browserSpeechProvider'
import { localNeuralTtsProvider } from './localNeuralTtsProvider'

export const PRIORITY_LANGUAGES: Array<{
  code: VoiceLanguageFilter
  label: string
  nativeLabel: string
  sampleText: string
  previewPhrase: string
}> = [
  {
    code: 'en',
    label: 'English',
    nativeLabel: 'Default · English',
    sampleText:
      'Welcome to Signature Voice Studio.\n\nPaste a script, split it into paragraphs, choose a verified local neural or device voice, and generate crisp audio directly in your browser.',
    previewPhrase: 'Hello, this is a verified voice preview inside Signature Voice Studio.',
  },
  {
    code: 'gu',
    label: 'Gujarati',
    nativeLabel: 'ગુજરાતી',
    sampleText:
      'નમસ્તે! સિગ્નેચર વોઇસ સ્ટુડિયોમાં તમારું સ્વાગત છે.\n\nતમે અહીં ગુજરાતી યુનિકોડ લખાણ સ્પષ્ટ અવાજમાં બનાવી અને ડાઉનલોડ કરી શકો છો.',
    previewPhrase: 'નમસ્તે, સિગ્નેચર વોઇસ સ્ટુડિયોમાં આ ગુજરાતી અવાજનો નમૂનો છે.',
  },
  {
    code: 'hi',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    sampleText:
      'नमस्ते! सिग्नेचर वॉइस स्टूडियो में आपका स्वागत है।\n\nयहाँ आप हिंदी देवनागरी स्क्रिप्ट से साफ ऑडियो बना सकते हैं और डाउनलोड कर सकते हैं।',
    previewPhrase: 'नमस्ते, सिग्नेचर वॉइस स्टूडियो में यह हिंदी आवाज़ का सैंपल है।',
  },
  {
    code: 'all',
    label: 'All Detected',
    nativeLabel: 'All Engines',
    sampleText:
      'Welcome to Signature Voice Studio. Switch between English, Gujarati, Hindi, or any other verified language detected on your device.',
    previewPhrase: 'Hello from Signature Voice Studio.',
  },
]

const PRIORITY_RANK: Record<string, number> = {
  en: 0,
  gu: 1,
  hi: 2,
}

class VoiceProviderRegistry {
  private providers = new Map<string, TTSProviderAdapter>()

  constructor() {
    this.register(localNeuralTtsProvider)
    this.register(browserSpeechProvider)
  }

  public register(adapter: TTSProviderAdapter): void {
    this.providers.set(adapter.id, adapter)
  }

  public unregister(providerId: string): void {
    this.providers.delete(providerId)
  }

  public getAllProviders(): TTSProviderAdapter[] {
    return Array.from(this.providers.values())
  }

  public getProvider(providerId: string): TTSProviderAdapter | undefined {
    return this.providers.get(providerId)
  }

  public listAllVerifiedVoices(): VoiceProfile[] {
    const out: VoiceProfile[] = []
    for (const provider of this.providers.values()) {
      if (provider.isAvailable()) {
        out.push(...provider.listVoices())
      }
    }
    return out.sort((a, b) => {
      // Prioritize voices that produce genuine downloadable audio first
      if (a.capabilities.supportsDownloadableAudio !== b.capabilities.supportsDownloadableAudio) {
        return a.capabilities.supportsDownloadableAudio ? -1 : 1
      }
      const rankA = PRIORITY_RANK[a.languageBase] ?? 10
      const rankB = PRIORITY_RANK[b.languageBase] ?? 10
      if (rankA !== rankB) return rankA - rankB
      return a.name.localeCompare(b.name)
    })
  }

  public listVoicesByLanguage(languageFilter: VoiceLanguageFilter): VoiceProfile[] {
    const all = this.listAllVerifiedVoices()
    if (languageFilter === 'all') return all
    return all.filter((v) => v.languageBase === languageFilter)
  }

  public getPriorityLanguageCounts(): Record<VoiceLanguageFilter, number> {
    const all = this.listAllVerifiedVoices()
    return {
      en: all.filter((v) => v.languageBase === 'en').length,
      gu: all.filter((v) => v.languageBase === 'gu').length,
      hi: all.filter((v) => v.languageBase === 'hi').length,
      all: all.length,
    }
  }

  public subscribeAllVoiceChanges(callback: () => void): () => void {
    const unsubs: Array<() => void> = []
    for (const provider of this.providers.values()) {
      if (provider.subscribeVoicesChanged) {
        unsubs.push(provider.subscribeVoicesChanged(callback))
      }
    }
    return () => {
      for (const unsub of unsubs) unsub()
    }
  }

  public cancelAll(): void {
    for (const provider of this.providers.values()) {
      provider.cancel()
    }
  }
}

export const voiceProviderRegistry = new VoiceProviderRegistry()

/**
 * Unicode-safe visual character (grapheme) count so Gujarati/Hindi combining matras
 * are counted accurately without splitting or corrupting Indic scripts.
 */
export function countUnicodeCharacters(text: string): number {
  if (!text) return 0
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter('en', { granularity: 'grapheme' })
    let count = 0
    for (const _item of seg.segment(text)) {
      void _item
      count++
    }
    return count
  }
  return Array.from(text).length
}

/**
 * Splits a script cleanly into editable non-empty paragraphs while preserving Unicode intact.
 */
export function splitScriptIntoParagraphs(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n+|\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
}

/**
 * Estimates speaking duration in seconds based on language WPM and speech rate.
 */
export function estimateSpeechDurationSec(
  text: string,
  rate: number,
  language: VoiceLanguageFilter
): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length
  if (!words) return 0
  const baseWordsPerSec = language === 'gu' || language === 'hi' ? 2.15 : 2.5
  const safeRate = Math.max(0.5, Math.min(2.0, rate || 1))
  return Number(Math.max(0.5, words / (baseWordsPerSec * safeRate)).toFixed(1))
}

export function getPreviewPhraseForVoice(voice: VoiceProfile): string {
  const found = PRIORITY_LANGUAGES.find((l) => l.code === voice.languageBase)
  return found?.previewPhrase || `Hello, this is ${voice.name} speaking in ${voice.languageLabel}.`
}