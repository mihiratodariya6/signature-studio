export type FeatureTier = 'FREE' | 'PRO' | 'FUTURE_PRO' | 'COMING_SOON'
export type FeatureStatus = 'AVAILABLE' | 'COMING_SOON'
export type UserPlan = 'FREE' | 'PRO'

export type FeatureCategory =
  | 'typography'
  | 'animation'
  | 'timeline'
  | 'templates'
  | 'audio'
  | 'export'
  | 'scriptToVideo'
  | 'ai'

export interface FeatureConfig {
  id: FeatureId
  label: string
  description: string
  tier: FeatureTier
  enabled: boolean
  phaseOneEnabled: boolean
  status: FeatureStatus
  showBadgeInPhaseOne: boolean
  category: FeatureCategory
}

export interface SubscriptionConfig {
  /** Master Phase 1 switch: keeps every implemented FREE and FUTURE_PRO feature unlocked. */
  phaseOneFreeMode: boolean
  /** Controls whether the future Signature Pro modal can be opened in preview mode. */
  upgradeModalEnabled: boolean
  /** Controls whether tasteful "Signature Pro" badges are displayed on FUTURE_PRO features. */
  showProBadges: boolean
  /** Future plan identifiers — prices and payment gateways are intentionally omitted in Phase 1. */
  plans: Array<{
    id: 'free' | 'pro_monthly' | 'pro_yearly'
    name: string
    billingCycle: 'none' | 'monthly' | 'yearly'
    activeInPhaseOne: boolean
  }>
}

export interface UserSubscriptionState {
  plan: UserPlan
  status: 'active' | 'expired' | 'trial' | 'none'
  expiresAt: string | null
  entitlements: FeatureId[]
}

export const SUBSCRIPTION_CONFIG: SubscriptionConfig = {
  phaseOneFreeMode: true,
  upgradeModalEnabled: false,
  showProBadges: true,
  plans: [
    { id: 'free', name: 'Free Plan', billingCycle: 'none', activeInPhaseOne: true },
    { id: 'pro_monthly', name: 'Signature Pro Monthly', billingCycle: 'monthly', activeInPhaseOne: false },
    { id: 'pro_yearly', name: 'Signature Pro Yearly', billingCycle: 'yearly', activeInPhaseOne: false },
  ],
}

export const DEFAULT_USER_SUBSCRIPTION: UserSubscriptionState = {
  plan: 'FREE',
  status: 'active',
  expiresAt: null,
  entitlements: [],
}

export const FEATURE_ACCESS = {
  // =========================================================================
  // TYPOGRAPHY STUDIO — FREE CORE FEATURES
  // =========================================================================
  typography_basic: {
    id: 'typography_basic',
    label: 'Text Designer & Formatting',
    description: 'Create and style headings, subtitles, and paragraphs with custom fonts.',
    tier: 'FREE',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: false,
    category: 'typography',
  },
  basic_text_effects: {
    id: 'basic_text_effects',
    label: 'Shadows, Outlines & Gradients',
    description: 'Apply strokes, drop shadows, background boxes, and gradient fills.',
    tier: 'FREE',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: false,
    category: 'typography',
  },
  basic_text_animations: {
    id: 'basic_text_animations',
    label: 'Core Text Animations',
    description: 'Entrance, exit, and loop animations with timing controls.',
    tier: 'FREE',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: false,
    category: 'animation',
  },
  basic_timeline: {
    id: 'basic_timeline',
    label: 'Multi-Track Timeline & Keyframes',
    description: 'Drag, trim, split, and synchronize visual and audio tracks.',
    tier: 'FREE',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: false,
    category: 'timeline',
  },
  starter_templates: {
    id: 'starter_templates',
    label: 'Starter Templates',
    description: 'Editable starter layouts for Reels, Shorts, News, and Promos.',
    tier: 'FREE',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: false,
    category: 'templates',
  },
  standard_export: {
    id: 'standard_export',
    label: 'HD Video, PNG & WAV Export',
    description: 'Browser-native 720p/1080p video, PNG, SRT, and WAV exports.',
    tier: 'FREE',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: false,
    category: 'export',
  },

  // =========================================================================
  // AI AUDIO & VIDEO TOOLS — FREE FEATURES (PHASE 1)
  // =========================================================================
  vocal_separation: {
    id: 'vocal_separation',
    label: 'AI Vocal & Instrumental Separation',
    description: 'Separate songs and clips into clean vocal and instrumental tracks via Demucs.',
    tier: 'FREE',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: false,
    category: 'audio',
  },
  background_change: {
    id: 'background_change',
    label: 'AI Video Background Change',
    description: 'Segment person from video frames locally with MediaPipe and replace with color, gradient, blur, or image.',
    tier: 'FREE',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: false,
    category: 'ai',
  },

  // =========================================================================
  // TYPOGRAPHY STUDIO — FUTURE PRO FEATURES (100% UNLOCKED IN PHASE 1)
  // =========================================================================
  advanced_3d_engine: {
    id: 'advanced_3d_engine',
    label: '3D Extruded Typography',
    description: 'Multi-layered 3D depth extrusion with directional lighting.',
    tier: 'FUTURE_PRO',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: true,
    category: 'typography',
  },
  metallic_materials: {
    id: 'metallic_materials',
    label: 'Gold, Silver, Chrome & Glass Materials',
    description: 'Reflective metallic and translucent glass typography surfaces.',
    tier: 'FUTURE_PRO',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: true,
    category: 'typography',
  },
  advanced_bevel_emboss: {
    id: 'advanced_bevel_emboss',
    label: 'Emboss, Bevel & Advanced Neon',
    description: 'Sculpted bevel rims, emboss depth, and layered neon glow.',
    tier: 'FUTURE_PRO',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: true,
    category: 'typography',
  },
  advanced_keyframes: {
    id: 'advanced_keyframes',
    label: 'Advanced Multi-Property Keyframes',
    description: 'Animate position, scale, rotation, opacity, blur, and color over time.',
    tier: 'FUTURE_PRO',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: true,
    category: 'timeline',
  },
  custom_animation_curves: {
    id: 'custom_animation_curves',
    label: 'Custom Cubic Bezier Curves',
    description: 'Precision motion curves with editable P1/P2 control points.',
    tier: 'FUTURE_PRO',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: true,
    category: 'animation',
  },
  advanced_stagger_karaoke: {
    id: 'advanced_stagger_karaoke',
    label: 'Advanced Word/Letter Stagger & Karaoke',
    description: 'Unicode-safe Gujarati/Hindi/English word-pop and karaoke captions.',
    tier: 'FUTURE_PRO',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: true,
    category: 'animation',
  },
  particle_effects: {
    id: 'particle_effects',
    label: 'Particles, Light Leaks & Glitch Engine',
    description: 'Cinematic dust particles, light leaks, and color grading presets.',
    tier: 'FUTURE_PRO',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: true,
    category: 'animation',
  },
  premium_templates: {
    id: 'premium_templates',
    label: 'Premium Motion & Video Templates',
    description: 'Curated documentary, storytelling, and creator template packs.',
    tier: 'FUTURE_PRO',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: true,
    category: 'templates',
  },
  advanced_voice_sync: {
    id: 'advanced_voice_sync',
    label: 'Voice-Synced Typography & Audio Tools',
    description: 'Audio onset alignment and synchronized multi-track audio mixing.',
    tier: 'FUTURE_PRO',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: true,
    category: 'audio',
  },
  advanced_export: {
    id: 'advanced_export',
    label: '4K & 60 FPS Pro Export Presets',
    description: 'High-bitrate 60 FPS rendering and future 4K hardware export presets.',
    tier: 'FUTURE_PRO',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: true,
    category: 'export',
  },

  // =========================================================================
  // SCRIPT TO VIDEO STUDIO — FREE CORE FEATURES
  // =========================================================================
  s2v_script_editor: {
    id: 's2v_script_editor',
    label: 'Script Input & Local Scene Splitter',
    description: 'Paste, edit, or import .TXT scripts in Gujarati, Hindi, or English with offline scene splitting.',
    tier: 'FREE',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: false,
    category: 'scriptToVideo',
  },
  s2v_media_library: {
    id: 's2v_media_library',
    label: 'Local Visual Media Library',
    description: 'Upload and reuse images, videos, logos, and overlays stored privately in IndexedDB.',
    tier: 'FREE',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: false,
    category: 'scriptToVideo',
  },
  s2v_voiceover_audio: {
    id: 's2v_voiceover_audio',
    label: 'Voiceover, Music & SFX Studio',
    description: 'Record mic voiceovers, upload audio tracks, adjust fades, and balance narration vs music.',
    tier: 'FREE',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: false,
    category: 'scriptToVideo',
  },
  s2v_captions_srt: {
    id: 's2v_captions_srt',
    label: 'Subtitles & SRT Integration',
    description: 'Generate narration captions, import/export SRT, and style multilingual subtitles.',
    tier: 'FREE',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: false,
    category: 'scriptToVideo',
  },
  s2v_editor_export: {
    id: 's2v_editor_export',
    label: 'Multi-Track Timeline & HD Export',
    description: 'Edit scene timing, transitions, overlays, and export synced MP4/WebM video locally.',
    tier: 'FREE',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: false,
    category: 'scriptToVideo',
  },

  // =========================================================================
  // SCRIPT TO VIDEO STUDIO — FUTURE PRO (IMPLEMENTED & UNLOCKED IN PHASE 1)
  // =========================================================================
  s2v_cinematic_fx: {
    id: 's2v_cinematic_fx',
    label: 'Cinematic Grading, Particles & Light Leaks',
    description: 'Teal/Warm/Noir color grades, Ken Burns motion, dust particles, and light leaks.',
    tier: 'FUTURE_PRO',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: true,
    category: 'scriptToVideo',
  },
  s2v_smart_prompt_builder: {
    id: 's2v_smart_prompt_builder',
    label: 'AI Prompt Studio & Smart Local Matcher',
    description: 'Structured scene-by-scene AI image/video prompt builder and smart local media matching.',
    tier: 'FUTURE_PRO',
    enabled: true,
    phaseOneEnabled: true,
    status: 'AVAILABLE',
    showBadgeInPhaseOne: true,
    category: 'ai',
  },

  // =========================================================================
  // COMING SOON — EXTERNAL AI / CLOUD INTEGRATIONS (HONESTLY MARKED)
  // =========================================================================
  s2v_ai_scene_generation: {
    id: 's2v_ai_scene_generation',
    label: 'External AI Scene Breakdown',
    description: 'Connect an external LLM provider for context-aware storyboard direction.',
    tier: 'COMING_SOON',
    enabled: false,
    phaseOneEnabled: false,
    status: 'COMING_SOON',
    showBadgeInPhaseOne: true,
    category: 'ai',
  },
  s2v_ai_image_generation: {
    id: 's2v_ai_image_generation',
    label: 'Scene AI Image Generation',
    description: 'Generate custom scene visuals directly from prompts once an image provider is connected.',
    tier: 'COMING_SOON',
    enabled: false,
    phaseOneEnabled: false,
    status: 'COMING_SOON',
    showBadgeInPhaseOne: true,
    category: 'ai',
  },
  s2v_ai_video_generation: {
    id: 's2v_ai_video_generation',
    label: 'Scene AI Video B-Roll Generation',
    description: 'Generate animated B-roll clips per scene via future video generation API providers.',
    tier: 'COMING_SOON',
    enabled: false,
    phaseOneEnabled: false,
    status: 'COMING_SOON',
    showBadgeInPhaseOne: true,
    category: 'ai',
  },
  neural_voice_cloning: {
    id: 'neural_voice_cloning',
    label: 'Premium Neural Voices & Cloning',
    description: 'Studio-grade multilingual neural voice synthesis via external TTS providers.',
    tier: 'COMING_SOON',
    enabled: false,
    phaseOneEnabled: false,
    status: 'COMING_SOON',
    showBadgeInPhaseOne: true,
    category: 'audio',
  },
  cloud_team_sync: {
    id: 'cloud_team_sync',
    label: 'Cloud Project Sync',
    description: 'Sync projects and media libraries across devices with cloud storage.',
    tier: 'COMING_SOON',
    enabled: false,
    phaseOneEnabled: false,
    status: 'COMING_SOON',
    showBadgeInPhaseOne: true,
    category: 'timeline',
  },
} as const

export type FeatureId = keyof typeof FEATURE_ACCESS

/**
 * Type-safe client-side feature access resolver.
 * NOTE: When paid server-side features are introduced in a future phase,
 * entitlements must also be verified server-side.
 */
export function hasFeatureAccess(
  featureId: FeatureId,
  userPlan: UserPlan = DEFAULT_USER_SUBSCRIPTION.plan,
  phaseOneMode: boolean = SUBSCRIPTION_CONFIG.phaseOneFreeMode
): boolean {
  const feature = FEATURE_ACCESS[featureId]
  if (!feature) return false
  const tier: FeatureTier = feature.tier
  if (!feature.enabled || tier === 'COMING_SOON') return false
  if (phaseOneMode) return feature.phaseOneEnabled
  if (tier === 'FREE') return true
  return userPlan === 'PRO'
}

export function getFeatureBadgeLabel(featureId: FeatureId): string | null {
  if (!SUBSCRIPTION_CONFIG.showProBadges) return null
  const feature = FEATURE_ACCESS[featureId]
  if (!feature || !feature.showBadgeInPhaseOne) return null
  const tier: FeatureTier = feature.tier
  if (tier === 'COMING_SOON') return 'PRO - Coming Soon'
  if (tier === 'FUTURE_PRO' || tier === 'PRO') return 'Signature Pro'
  return null
}

export function getFeaturesByCategories(categories: FeatureCategory[]): FeatureConfig[] {
  const allowed = new Set<FeatureCategory>(categories)
  return (Object.values(FEATURE_ACCESS) as FeatureConfig[]).filter((f) =>
    allowed.has(f.category)
  )
}