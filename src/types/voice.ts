export type VoiceLanguageCode = 'gu-IN' | 'hi-IN' | 'en-IN' | 'en-US'

export type VoiceStyleName =
  | 'normal'
  | 'news'
  | 'documentary'
  | 'storytelling'
  | 'romantic'
  | 'emotional'
  | 'motivational'
  | 'calm'
  | 'excited'

export interface VoiceCapabilities {
  supportsAudioFileDownload: boolean
  supportsStyleControls: boolean
  supportedStyles: VoiceStyleName[]
  supportsWordTimestamps: boolean
  supportsPitch: boolean
  supportsRate: boolean
}

export interface VoiceOption {
  id: string
  providerId: string
  name: string
  lang: string
  gender: 'male' | 'female' | 'unknown'
  localService: boolean
  capabilities: VoiceCapabilities
}

export interface VoiceSentenceSegment {
  id: string
  text: string
  language: VoiceLanguageCode
  voiceId: string
  speed: number
  pitch: number
  audioUrl: string | null
  durationSec: number
  waveformPeaks: number[]
  timingSource: 'estimated' | 'onset' | 'tts' | 'manual'
}

export type AudioTrackRole = 'voice' | 'music' | 'sfx'

export interface AudioTrackClip {
  id: string
  name: string
  role: AudioTrackRole
  src: string
  trimStart: number
  trimEnd: number
  startTime: number
  sourceDuration: number
  volume: number
  muted: boolean
  locked: boolean
  fadeIn: number
  fadeOut: number
  waveformPeaks: number[]
}