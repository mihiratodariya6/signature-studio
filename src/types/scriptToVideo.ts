export type S2VLanguage = 'gu-IN' | 'hi-IN' | 'en-IN'

export type S2VCategory =
  | 'documentary'
  | 'news'
  | 'youtube-shorts'
  | 'instagram-reels'
  | 'motivational'
  | 'educational'
  | 'storytelling'
  | 'business-promotion'
  | 'explainer'
  | 'custom'

export type S2VAspectRatio = '9:16' | '16:9' | '1:1' | '4:5'

export type S2VProjectStatus = 'draft' | 'scenes-ready' | 'editing' | 'exported'

export type S2VTransitionType =
  | 'none'
  | 'fade'
  | 'dissolve'
  | 'slide-left'
  | 'slide-right'
  | 'slide-up'
  | 'zoom-in'
  | 'zoom-out'

export type S2VMediaMotion =
  | 'none'
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'ken-burns'

export type S2VMediaAssetKind = 'image' | 'video' | 'background-video' | 'logo' | 'overlay'

export type S2VAudioCategory =
  | 'voiceover'
  | 'music'
  | 'cinematic'
  | 'whoosh'
  | 'impact'
  | 'news'
  | 'suspense'
  | 'ambient'
  | 'nature'
  | 'transition'

export interface SceneVisualEffects {
  blur: number // 0..16 px
  brightness: number // 0.5..1.5 (1 = normal)
  contrast: number // 0.5..1.6 (1 = normal)
  saturation: number // 0..2 (1 = normal)
  vignette: number // 0..0.85
  particlesEnabled: boolean // Future Pro effect (unlocked in Phase 1)
  lightLeakEnabled: boolean // Future Pro effect (unlocked in Phase 1)
  colorGradePreset: 'none' | 'cinematic-teal' | 'warm-film' | 'noir' | 'vibrant'
}

export interface SceneVisualTransform {
  x: number // 0..100 %
  y: number // 0..100 %
  scale: number // 0.4..2.5
  opacity: number // 0..1
  fit: 'cover' | 'contain'
}

export interface ScriptScene {
  id: string
  order: number
  title: string
  originalText: string
  narrationText: string
  visualDescription: string
  keywords: string[]
  /** Editable prompt ready for future AI Image/Video generation providers */
  aiImagePrompt: string
  aiVideoPrompt: string
  durationSec: number
  transition: S2VTransitionType
  transitionDurationSec: number
  musicMoodSuggestion: string
  /** Assigned asset ID from project.mediaLibrary (null = styled gradient backdrop) */
  mediaAssetId: string | null
  /** Optional assigned voiceover track ID for this scene */
  voiceoverTrackId: string | null
  mediaMotion: S2VMediaMotion
  mediaTransform: SceneVisualTransform
  effects: SceneVisualEffects
  /** Fallback dark gradient colors when no image/video is assigned */
  backdropColors: [string, string]
  breakdownSource: 'local-rule-based' | 'manual' | 'ai-provider'
}

export interface ProjectMediaAsset {
  id: string
  name: string
  kind: S2VMediaAssetKind
  mimeType: string
  sizeBytes: number
  width?: number
  height?: number
  durationSec?: number
  createdAt: number
  /** Stored persistently in IndexedDB blob store; hydrated at runtime as objectUrl */
  blobKey: string
  /** Ephemeral runtime URL (never persisted to JSON) */
  objectUrl?: string
}

export interface S2VAudioTrack {
  id: string
  name: string
  role: 'voiceover' | 'music' | 'sfx'
  category: S2VAudioCategory
  mimeType: string
  sizeBytes: number
  blobKey: string
  objectUrl?: string
  /** Optional scene ID if bound to a specific scene */
  sceneId: string | null
  startTime: number
  trimStart: number
  trimEnd: number
  sourceDuration: number
  volume: number // 0..1.5
  muted: boolean
  locked: boolean
  fadeIn: number
  fadeOut: number
  waveformPeaks: number[]
}

export interface S2VSubtitleCue {
  id: string
  startTime: number
  endTime: number
  text: string
  sceneId?: string
}

export interface S2VSubtitleStyle {
  enabled: boolean
  fontFamily: string
  fontSize: number
  fontWeight: number
  textColor: string
  highlightColor: string
  outlineColor: string
  outlineWidth: number
  shadowBlur: number
  bgEnabled: boolean
  bgColor: string
  bgOpacity: number
  positionY: number // 10..92 %
  animation: 'none' | 'fade' | 'pop' | 'slide-up' | 'karaoke'
}

export interface S2VTextOverlay {
  id: string
  name: string
  text: string
  startTime: number
  endTime: number
  x: number // 0..100 %
  y: number // 0..100 %
  fontSize: number
  fontFamily: string
  fontWeight: number
  color: string
  bgColor: string
  bgOpacity: number
  opacity: number
  scale: number
  animation: 'none' | 'fade' | 'slide-up' | 'pop'
  visible: boolean
  locked: boolean
}

export interface S2VExportSettings {
  resolution: '720p' | '1080p'
  fps: 24 | 30 | 60
  quality: 'standard' | 'high' | 'ultra'
  includeSubtitles: boolean
}

export interface ScriptToVideoProject {
  schemaVersion: 1
  id: string
  name: string
  status: S2VProjectStatus
  createdAt: number
  updatedAt: number
  language: S2VLanguage
  category: S2VCategory
  aspectRatio: S2VAspectRatio
  width: number
  height: number
  fps: 24 | 30 | 60
  scriptText: string
  scenes: ScriptScene[]
  mediaLibrary: ProjectMediaAsset[]
  audioTracks: S2VAudioTrack[]
  subtitles: S2VSubtitleCue[]
  subtitleStyle: S2VSubtitleStyle
  textOverlays: S2VTextOverlay[]
  exportSettings: S2VExportSettings
  /** Lightweight preview colors for dashboard thumbnail cards */
  thumbnailAccent: [string, string]
  templateId?: string
}

export interface S2VProjectSummary {
  id: string
  name: string
  status: S2VProjectStatus
  language: S2VLanguage
  category: S2VCategory
  aspectRatio: S2VAspectRatio
  width: number
  height: number
  sceneCount: number
  totalDurationSec: number
  createdAt: number
  updatedAt: number
  thumbnailAccent: [string, string]
}

export const S2V_ASPECT_DIMENSIONS: Record<S2VAspectRatio, { width: number; height: number; label: string }> = {
  '9:16': { width: 1080, height: 1920, label: '9:16 Vertical (Reels / Shorts)' },
  '16:9': { width: 1920, height: 1080, label: '16:9 Landscape (YouTube)' },
  '1:1': { width: 1080, height: 1080, label: '1:1 Square (Feed)' },
  '4:5': { width: 1080, height: 1350, label: '4:5 Portrait (Instagram)' },
}

export const S2V_CATEGORIES: Array<{ id: S2VCategory; label: string; musicHint: string; colors: [string, string] }> = [
  { id: 'documentary', label: 'Documentary', musicHint: 'Cinematic Ambient / Deep Strings', colors: ['#0B1120', '#1E293B'] },
  { id: 'news', label: 'News', musicHint: 'Urgent News Pulse / Broadcast Beat', colors: ['#111827', '#7F1D1D'] },
  { id: 'youtube-shorts', label: 'YouTube Shorts', musicHint: 'Upbeat Modern Lo-Fi / Tech Beat', colors: ['#090D16', '#164E63'] },
  { id: 'instagram-reels', label: 'Instagram Reels', musicHint: 'Trendy Electronic / Pop Groove', colors: ['#180B24', '#581C87'] },
  { id: 'motivational', label: 'Motivational', musicHint: 'Inspiring Piano & Epic Drums', colors: ['#0B0F17', '#1E3A5F'] },
  { id: 'educational', label: 'Educational', musicHint: 'Clean Corporate Acoustic / Soft Synth', colors: ['#07141F', '#0F3D3E'] },
  { id: 'storytelling', label: 'Storytelling', musicHint: 'Emotional Acoustic Guitar / Soft Strings', colors: ['#1C0F13', '#4C1D3D'] },
  { id: 'business-promotion', label: 'Business Promotion', musicHint: 'Modern Corporate Upbeat Synth', colors: ['#071324', '#0369A1'] },
  { id: 'explainer', label: 'Explainer', musicHint: 'Light Pluck & Minimal Percussion', colors: ['#0B1320', '#1D4ED8'] },
  { id: 'custom', label: 'Custom', musicHint: 'Custom User Soundtrack', colors: ['#090D12', '#1F2937'] },
]

export const DEFAULT_SCENE_VISUAL_EFFECTS: SceneVisualEffects = {
  blur: 0,
  brightness: 1,
  contrast: 1,
  saturation: 1,
  vignette: 0.25,
  particlesEnabled: false,
  lightLeakEnabled: false,
  colorGradePreset: 'none',
}

export const DEFAULT_SCENE_TRANSFORM: SceneVisualTransform = {
  x: 50,
  y: 50,
  scale: 1,
  opacity: 1,
  fit: 'cover',
}

export const DEFAULT_S2V_SUBTITLE_STYLE: S2VSubtitleStyle = {
  enabled: true,
  fontFamily: "'Montserrat', 'Noto Sans Gujarati', 'Noto Sans Devanagari', sans-serif",
  fontSize: 52,
  fontWeight: 800,
  textColor: '#FFFFFF',
  highlightColor: '#22FF88',
  outlineColor: '#000000',
  outlineWidth: 5,
  shadowBlur: 12,
  bgEnabled: true,
  bgColor: '#000000',
  bgOpacity: 0.55,
  positionY: 82,
  animation: 'pop',
}

export const DEFAULT_S2V_EXPORT_SETTINGS: S2VExportSettings = {
  resolution: '1080p',
  fps: 30,
  quality: 'high',
  includeSubtitles: true,
}