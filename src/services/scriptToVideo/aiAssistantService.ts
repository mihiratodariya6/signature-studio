import {
  S2V_CATEGORIES,
  type ProjectMediaAsset,
  type S2VAspectRatio,
  type S2VCategory,
  type S2VLanguage,
  type ScriptScene,
} from '../../types/scriptToVideo'

export type PromptStylePreset =
  | 'cinematic'
  | 'photorealistic'
  | 'documentary'
  | 'newsroom'
  | 'minimal-tech'
  | 'illustration'

export interface PromptStyleOption {
  id: PromptStylePreset
  label: string
  imageModifiers: string
  videoModifiers: string
}

export const PROMPT_STYLE_PRESETS: PromptStyleOption[] = [
  {
    id: 'cinematic',
    label: 'Cinematic Film',
    imageModifiers: 'dramatic volumetric lighting, shallow depth of field, 35mm anamorphic lens, rich film contrast',
    videoModifiers: 'slow cinematic push-in camera motion, moody lighting, smooth 24fps film cadence',
  },
  {
    id: 'photorealistic',
    label: 'Photorealistic',
    imageModifiers: 'ultra-realistic editorial photography, natural daylight, sharp focus, authentic textures',
    videoModifiers: 'natural handheld documentary camera feel, realistic daylight, subtle focus pull',
  },
  {
    id: 'documentary',
    label: 'Documentary',
    imageModifiers: 'archival documentary framing, balanced ambient light, authentic environment, storytelling depth',
    videoModifiers: 'steady observational B-roll pan, authentic environment, clean framing for narration',
  },
  {
    id: 'newsroom',
    label: 'Broadcast News',
    imageModifiers: 'clean modern broadcast graphic visual, high-contrast studio clarity, newsroom aesthetic',
    videoModifiers: 'crisp broadcast motion backdrop, subtle parallax, professional studio clarity',
  },
  {
    id: 'minimal-tech',
    label: 'Minimal Tech',
    imageModifiers: 'sleek dark futuristic UI lighting, teal and emerald accents, clean geometric negative space',
    videoModifiers: 'smooth orbital glide, sleek dark neon studio lighting, clean space for bold typography',
  },
  {
    id: 'illustration',
    label: 'Editorial Art',
    imageModifiers: 'vibrant stylized digital illustration, expressive color palette, crisp artistic composition',
    videoModifiers: 'gentle layered parallax motion, expressive illustrated color tones, smooth storytelling flow',
  },
]

export interface LocalMediaRecommendation {
  asset: ProjectMediaAsset
  score: number
  reason: string
}

export interface AIProviderStatus {
  capability: 'scene-breakdown' | 'image-generation' | 'video-generation'
  connected: boolean
  providerName: string | null
  honestNote: string
}

export interface AISceneGenerationResult {
  supported: boolean
  scenes?: ScriptScene[]
  message: string
}

export interface AIMediaGenerationResult {
  supported: boolean
  blob?: Blob
  mimeType?: string
  message: string
}

/**
 * Clean pluggable provider contract for future external AI integrations
 * (OpenAI, Gemini, Imagen, Veo, Runway, Pika, or custom backend proxy).
 * Phase 1 ships with zero paid APIs and never fakes generation.
 */
export interface S2VAIProviderAdapter {
  readonly id: string
  readonly name: string
  readonly supportsSceneBreakdown: boolean
  readonly supportsImageGeneration: boolean
  readonly supportsVideoGeneration: boolean
  generateScenes?(params: {
    scriptText: string
    language: S2VLanguage
    category: S2VCategory
  }): Promise<ScriptScene[]>
  generateSceneImage?(params: {
    prompt: string
    aspectRatio: S2VAspectRatio
  }): Promise<{ blob: Blob; mimeType: string }>
  generateSceneVideo?(params: {
    prompt: string
    aspectRatio: S2VAspectRatio
    durationSec: number
  }): Promise<{ blob: Blob; mimeType: string }>
}

class S2VAIProviderRegistry {
  private adapters = new Map<string, S2VAIProviderAdapter>()

  registerProvider(adapter: S2VAIProviderAdapter): void {
    this.adapters.set(adapter.id, adapter)
  }

  unregisterProvider(id: string): void {
    this.adapters.delete(id)
  }

  getRegisteredProviders(): S2VAIProviderAdapter[] {
    return Array.from(this.adapters.values())
  }

  getCapabilityStatuses(): AIProviderStatus[] {
    const all = this.getRegisteredProviders()
    const sceneProvider = all.find((p) => p.supportsSceneBreakdown)
    const imageProvider = all.find((p) => p.supportsImageGeneration)
    const videoProvider = all.find((p) => p.supportsVideoGeneration)

    return [
      {
        capability: 'scene-breakdown',
        connected: Boolean(sceneProvider),
        providerName: sceneProvider?.name ?? null,
        honestNote: sceneProvider
          ? `Connected to ${sceneProvider.name}.`
          : 'Phase 1 uses the offline Local Rule-Based Scene Splitter (no API key required).',
      },
      {
        capability: 'image-generation',
        connected: Boolean(imageProvider),
        providerName: imageProvider?.name ?? null,
        honestNote: imageProvider
          ? `Connected to ${imageProvider.name}.`
          : 'No external AI image provider connected in Phase 1. Edit & copy prompts below or assign your uploaded photos.',
      },
      {
        capability: 'video-generation',
        connected: Boolean(videoProvider),
        providerName: videoProvider?.name ?? null,
        honestNote: videoProvider
          ? `Connected to ${videoProvider.name}.`
          : 'No external AI video provider connected in Phase 1. Edit & copy video prompts below or assign uploaded B-roll clips.',
      },
    ]
  }

  async requestAISceneBreakdown(params: {
    scriptText: string
    language: S2VLanguage
    category: S2VCategory
  }): Promise<AISceneGenerationResult> {
    const provider = this.getRegisteredProviders().find((p) => p.supportsSceneBreakdown)
    if (!provider || !provider.generateScenes) {
      return {
        supported: false,
        message:
          'No external AI scene generator is connected in Phase 1. Use the Local Rule-Based Splitter in Script Input (100% free & offline).',
      }
    }
    const scenes = await provider.generateScenes(params)
    return { supported: true, scenes, message: `Generated ${scenes.length} scenes via ${provider.name}.` }
  }

  async requestSceneImageGeneration(params: {
    prompt: string
    aspectRatio: S2VAspectRatio
  }): Promise<AIMediaGenerationResult> {
    const provider = this.getRegisteredProviders().find((p) => p.supportsImageGeneration)
    if (!provider || !provider.generateSceneImage) {
      return {
        supported: false,
        message:
          'External AI image generation is not connected yet (Future Pro). You can copy this prompt or upload your own scene image in Media Library.',
      }
    }
    const out = await provider.generateSceneImage(params)
    return {
      supported: true,
      blob: out.blob,
      mimeType: out.mimeType,
      message: `Generated image via ${provider.name}.`,
    }
  }

  async requestSceneVideoGeneration(params: {
    prompt: string
    aspectRatio: S2VAspectRatio
    durationSec: number
  }): Promise<AIMediaGenerationResult> {
    const provider = this.getRegisteredProviders().find((p) => p.supportsVideoGeneration)
    if (!provider || !provider.generateSceneVideo) {
      return {
        supported: false,
        message:
          'External AI video generation is not connected yet (Future Pro). Copy this B-roll prompt or upload your own clip in Media Library.',
      }
    }
    const out = await provider.generateSceneVideo(params)
    return {
      supported: true,
      blob: out.blob,
      mimeType: out.mimeType,
      message: `Generated video clip via ${provider.name}.`,
    }
  }
}

export const s2vAIProviderRegistry = new S2VAIProviderRegistry()

/**
 * Local rule-based prompt generator (honest Phase 1 implementation — no external AI call).
 * Produces clean, copy-ready editable image & video prompts tailored to aspect ratio & category.
 */
export function buildStructuredPromptsForScene(
  scene: ScriptScene,
  category: S2VCategory,
  aspectRatio: S2VAspectRatio,
  styleId: PromptStylePreset
): { visualDescription: string; aiImagePrompt: string; aiVideoPrompt: string } {
  const style =
    PROMPT_STYLE_PRESETS.find((s) => s.id === styleId) ?? PROMPT_STYLE_PRESETS[0]
  const catLabel = S2V_CATEGORIES.find((c) => c.id === category)?.label || 'Video'
  const orientation =
    aspectRatio === '9:16'
      ? 'vertical 9:16 framing'
      : aspectRatio === '16:9'
        ? 'widescreen 16:9 framing'
        : aspectRatio === '4:5'
          ? 'portrait 4:5 framing'
          : 'square 1:1 framing'

  const englishKeywords = scene.keywords
    .filter((k) => /^[a-zA-Z0-9\s\-]+$/.test(k.trim()))
    .slice(0, 4)
  const keywordsText = englishKeywords.join(', ') || `${catLabel.toLowerCase()} visual, modern studio`

  const isEnglishNarration = /^[a-zA-Z0-9\s.,!?;:'"()\-–—/&$%+@#]+$/.test(
    scene.narrationText.trim()
  )
  const subjectText = isEnglishNarration
    ? `"${scene.narrationText.trim().slice(0, 110)}"`
    : `a ${catLabel.toLowerCase()} visual focused on ${keywordsText}`

  return {
    visualDescription: `${style.label} ${catLabel.toLowerCase()} shot (${aspectRatio}) highlighting ${keywordsText}. Leave clean lower-third room for subtitles.`,
    aiImagePrompt: `${style.label} ${catLabel.toLowerCase()} scene depicting ${subjectText}, key elements: ${keywordsText}, ${orientation}, ${style.imageModifiers}, clean subtitle-safe lower area`,
    aiVideoPrompt: `${Math.round(scene.durationSec)}-second ${style.label.toLowerCase()} B-roll clip illustrating ${subjectText}, focusing on ${keywordsText}, ${orientation}, ${style.videoModifiers}`,
  }
}

/**
 * Smart local visual matcher (Phase 1): scores the user's OWN uploaded Media Library files
 * against a scene's keywords, title, and narration text — zero external stock scraping.
 */
export function recommendLocalMediaForScene(
  scene: ScriptScene,
  mediaLibrary: ProjectMediaAsset[]
): LocalMediaRecommendation[] {
  if (!mediaLibrary.length) return []

  const searchTerms = new Set(
    [
      ...scene.keywords,
      ...scene.title.split(/\s+/),
      ...scene.narrationText.split(/\s+/),
    ]
      .map((t) => t.toLowerCase().replace(/[^a-z0-9\u0900-\u097F\u0A80-\u0AFF]/g, ''))
      .filter((t) => t.length >= 3)
  )

  const scored: LocalMediaRecommendation[] = mediaLibrary
    .filter((asset) => asset.kind !== 'logo')
    .map((asset) => {
      const nameClean = asset.name
        .toLowerCase()
        .replace(/\.[^.]+$/, '')
        .replace(/[_\-.]+/g, ' ')
      const nameTokens = nameClean.split(/\s+/).filter((t) => t.length >= 2)

      const matchedTerms: string[] = []
      for (const token of nameTokens) {
        if (searchTerms.has(token)) {
          matchedTerms.push(token)
        } else {
          for (const kw of scene.keywords) {
            if (kw.toLowerCase().includes(token) || token.includes(kw.toLowerCase())) {
              matchedTerms.push(token)
              break
            }
          }
        }
      }

      let score = matchedTerms.length * 30
      if (asset.kind === 'video' || asset.kind === 'background-video') {
        score += 10
      } else if (asset.kind === 'image') {
        score += 6
      }

      const uniqueMatches = Array.from(new Set(matchedTerms))
      const reason =
        uniqueMatches.length > 0
          ? `Filename matches: ${uniqueMatches.slice(0, 3).join(', ')}`
          : asset.kind === 'video' || asset.kind === 'background-video'
            ? 'Uploaded B-roll video clip ready for this scene'
            : 'Uploaded local image ready for this scene'

      return { asset, score, reason }
    })

  return scored.sort((a, b) => b.score - a.score)
}