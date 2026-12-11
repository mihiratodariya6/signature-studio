export type FeatureTier = 'FREE' | 'PRO' | 'FUTURE_PRO' | 'COMING_SOON'
export type UserPlan = 'FREE' | 'PRO'

export interface FeatureConfig {
  id: FeatureId
  label: string
  tier: FeatureTier
  enabled: boolean
  showBadgeInPhaseOne: boolean
  category: 'typography' | 'animation' | 'timeline' | 'templates' | 'audio' | 'export'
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
  // FREE Core Features
  typography_basic: {
    id: 'typography_basic',
    label: 'Text Designer & Formatting',
    tier: 'FREE',
    enabled: true,
    showBadgeInPhaseOne: false,
    category: 'typography',
  },
  basic_text_effects: {
    id: 'basic_text_effects',
    label: 'Shadows, Outlines & Gradients',
    tier: 'FREE',
    enabled: true,
    showBadgeInPhaseOne: false,
    category: 'typography',
  },
  basic_text_animations: {
    id: 'basic_text_animations',
    label: 'Core Text Animations',
    tier: 'FREE',
    enabled: true,
    showBadgeInPhaseOne: false,
    category: 'animation',
  },
  basic_timeline: {
    id: 'basic_timeline',
    label: 'Multi-Track Timeline & Keyframes',
    tier: 'FREE',
    enabled: true,
    showBadgeInPhaseOne: false,
    category: 'timeline',
  },
  starter_templates: {
    id: 'starter_templates',
    label: 'Starter Templates',
    tier: 'FREE',
    enabled: true,
    showBadgeInPhaseOne: false,
    category: 'templates',
  },
  standard_export: {
    id: 'standard_export',
    label: 'HD Video, PNG & WAV Export',
    tier: 'FREE',
    enabled: true,
    showBadgeInPhaseOne: false,
    category: 'export',
  },

  // FUTURE_PRO Features (100% Unlocked During Phase 1)
  advanced_3d_engine: {
    id: 'advanced_3d_engine',
    label: '3D Extruded Typography',
    tier: 'FUTURE_PRO',
    enabled: true,
    showBadgeInPhaseOne: true,
    category: 'typography',
  },
  metallic_materials: {
    id: 'metallic_materials',
    label: 'Gold, Silver, Chrome & Glass Materials',
    tier: 'FUTURE_PRO',
    enabled: true,
    showBadgeInPhaseOne: true,
    category: 'typography',
  },
  advanced_bevel_emboss: {
    id: 'advanced_bevel_emboss',
    label: 'Emboss, Bevel & Advanced Neon',
    tier: 'FUTURE_PRO',
    enabled: true,
    showBadgeInPhaseOne: true,
    category: 'typography',
  },
  advanced_keyframes: {
    id: 'advanced_keyframes',
    label: 'Advanced Multi-Property Keyframes',
    tier: 'FUTURE_PRO',
    enabled: true,
    showBadgeInPhaseOne: true,
    category: 'timeline',
  },
  custom_animation_curves: {
    id: 'custom_animation_curves',
    label: 'Custom Cubic Bezier Curves',
    tier: 'FUTURE_PRO',
    enabled: true,
    showBadgeInPhaseOne: true,
    category: 'animation',
  },
  advanced_stagger_karaoke: {
    id: 'advanced_stagger_karaoke',
    label: 'Advanced Word/Letter Stagger & Mask Reveal',
    tier: 'FUTURE_PRO',
    enabled: true,
    showBadgeInPhaseOne: true,
    category: 'animation',
  },
  particle_effects: {
    id: 'particle_effects',
    label: 'Particles, Light Leaks & Glitch Engine',
    tier: 'FUTURE_PRO',
    enabled: true,
    showBadgeInPhaseOne: true,
    category: 'animation',
  },
  premium_templates: {
    id: 'premium_templates',
    label: 'Premium Motion & 3D Templates',
    tier: 'FUTURE_PRO',
    enabled: true,
    showBadgeInPhaseOne: true,
    category: 'templates',
  },
  advanced_voice_sync: {
    id: 'advanced_voice_sync',
    label: 'Voice-Synced Typography & Audio Tools',
    tier: 'FUTURE_PRO',
    enabled: true,
    showBadgeInPhaseOne: true,
    category: 'audio',
  },
  advanced_export: {
    id: 'advanced_export',
    label: '4K & 60 FPS Pro Export Presets',
    tier: 'FUTURE_PRO',
    enabled: true,
    showBadgeInPhaseOne: true,
    category: 'export',
  },

  // COMING_SOON Features (Not yet implemented — clearly marked)
  neural_voice_cloning: {
    id: 'neural_voice_cloning',
    label: 'AI Voice Cloning',
    tier: 'COMING_SOON',
    enabled: false,
    showBadgeInPhaseOne: true,
    category: 'audio',
  },
  cloud_team_sync: {
    id: 'cloud_team_sync',
    label: 'Cloud Project Sync',
    tier: 'COMING_SOON',
    enabled: false,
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
  if (phaseOneMode) return true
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