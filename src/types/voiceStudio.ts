export type VoiceLanguageFilter = 'gu' | 'hi' | 'en' | 'all'

export type VoiceProviderCategory =
  | 'browser-speech'
  | 'open-source-local'
  | 'custom-local'
  | 'future-external'

export type VoiceGender = 'male' | 'female' | 'unspecified'

export type VoiceAgeStyle = 'young' | 'mature' | 'elderly' | 'unspecified'

export type VoiceNarrationStyle =
  | 'documentary'
  | 'news'
  | 'storyteller'
  | 'educational'
  | 'motivational'
  | 'advertisement'
  | 'cinematic'
  | 'audiobook'
  | 'social-media'

export type VoiceEmotionPreset =
  | 'neutral'
  | 'happy'
  | 'sad'
  | 'romantic'
  | 'angry'
  | 'excited'
  | 'suspenseful'
  | 'serious'
  | 'emotional'
  | 'calm'

export interface VoiceCapabilities {
  /** True only when the provider outputs a real AudioBuffer / Blob that can be downloaded */
  supportsDownloadableAudio: boolean
  supportsLivePlayback: boolean
  supportsRate: boolean
  supportsPitch: boolean
  supportsVolume: boolean
  supportsStability: boolean
  supportsSimilarity: boolean
  supportsExpressiveness: boolean
  supportsEmotion: boolean
  supportsStyle: boolean
  supportsPauses: boolean
  supportsPhonemes: boolean
  supportsProgress: boolean
  supportsCancel: boolean
  maxRecommendedChars: number
}

export interface VoiceProfile {
  id: string
  providerId: string
  providerName: string
  providerCategory: VoiceProviderCategory
  modelName: string
  name: string
  /** Exact BCP-47 language tag reported by the provider/model (e.g. gu-IN, hi-IN, en-US) */
  languageCode: string
  /** Base ISO-639 language prefix (e.g. gu, hi, en) */
  languageBase: string
  languageLabel: string
  /** Only populated when verified from BCP-47 region or model metadata */
  accent: string | null
  gender: VoiceGender
  ageStyle: VoiceAgeStyle
  characterTags: string[]
  narrationStyles: VoiceNarrationStyle[]
  supportedEmotions: VoiceEmotionPreset[]
  isLocalOnly: boolean
  requiresNetwork: boolean
  capabilities: VoiceCapabilities
  /** Honest factual note about this voice/provider */
  providerNote: string
}

export interface VoiceGenerationSettings {
  rate: number // 0.5..2.0
  pitch: number // 0.5..1.8
  volume: number // 0..1
  stability: number // 0..1 (future / neural models that support it)
  similarity: number // 0..1
  expressiveness: number // 0..1
  emotion: VoiceEmotionPreset
  narrationStyle: VoiceNarrationStyle | 'default'
  pauseBetweenParagraphsMs: number // 0..3000
}

export const DEFAULT_VOICE_SETTINGS: VoiceGenerationSettings = {
  rate: 1.0,
  pitch: 1.0,
  volume: 1.0,
  stability: 0.5,
  similarity: 0.75,
  expressiveness: 0.5,
  emotion: 'neutral',
  narrationStyle: 'default',
  pauseBetweenParagraphsMs: 450,
}

export interface VoiceSynthesisProgress {
  percent: number
  stage: 'loading-model' | 'preparing' | 'synthesizing' | 'speaking' | 'done'
  message: string
  activeParagraphIndex?: number
}

export interface VoiceSynthesisRequest {
  text: string
  paragraphs?: string[]
  voice: VoiceProfile
  settings: VoiceGenerationSettings
  onProgress?: (progress: VoiceSynthesisProgress) => void
}

export interface VoiceSynthesisResult {
  providerId: string
  voiceId: string
  mode: 'live-speech' | 'audio-buffer'
  audioBlob?: Blob
  mimeType?: string
  sampleRate?: number
  durationSec: number
  notice?: string
}

export interface TTSProviderAdapter {
  readonly id: string
  readonly name: string
  readonly category: VoiceProviderCategory
  readonly description: string
  readonly requiresApiKey: boolean
  isAvailable(): boolean
  listVoices(): VoiceProfile[]
  supportsLanguage(languageBase: string): boolean
  getCapabilities(): VoiceCapabilities
  synthesize(request: VoiceSynthesisRequest): Promise<VoiceSynthesisResult>
  previewVoice(
    voice: VoiceProfile,
    sampleText: string,
    settings: VoiceGenerationSettings
  ): Promise<VoiceSynthesisResult>
  pause?(): void
  resume?(): void
  cancel(): void
  subscribeVoicesChanged?(callback: () => void): () => void
}

export interface ParagraphItem {
  id: string
  index: number
  text: string
  estimatedDurationSec: number
  status: 'idle' | 'generating' | 'ready' | 'error'
  audioBlobKey?: string
  durationSec?: number
  errorMessage?: string
}

export interface PronunciationRule {
  id: string
  word: string
  replacement: string
  language: VoiceLanguageFilter
  caseSensitive: boolean
  notes?: string
  createdAt: number
}

export interface MultiSpeakerLine {
  id: string
  speakerLabel: string
  voiceId: string | null
  text: string
  pauseAfterMs: number
}

export interface GeneratedAudioRecord {
  id: string
  projectId: string
  title: string
  voiceId: string
  voiceName: string
  providerName: string
  languageCode: string
  blobKey: string
  mimeType: string
  durationSec: number
  createdAt: number
}

export interface VoiceProject {
  schemaVersion: 1
  id: string
  name: string
  languageFilter: VoiceLanguageFilter
  selectedVoiceId: string | null
  scriptText: string
  settings: VoiceGenerationSettings
  paragraphs: ParagraphItem[]
  multiSpeakerLines: MultiSpeakerLine[]
  createdAt: number
  updatedAt: number
}

export interface VoiceCloneConsentRecord {
  id: string
  speakerName: string
  confirmedOwnershipOrAuthorization: boolean
  confirmedNoImpersonation: boolean
  acceptedAt: number
  providerId: string | null
  status: 'pending-provider' | 'not-created'
}