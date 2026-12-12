import {
  DEFAULT_SCENE_TRANSFORM,
  DEFAULT_SCENE_VISUAL_EFFECTS,
  S2V_CATEGORIES,
  type S2VCategory,
  type S2VLanguage,
  type S2VTransitionType,
  type ScriptScene,
} from '../../types/scriptToVideo'

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'have', 'will',
  'are', 'was', 'were', 'been', 'being', 'about', 'what', 'when', 'where', 'which',
  'there', 'their', 'they', 'them', 'then', 'than', 'only', 'just', 'very', 'more',
  'also', 'here', 'some', 'such', 'each', 'make', 'like', 'know', 'over', 'turn',
  'watch', 'first', 'next', 'then', 'right',
])

const INDIC_TO_ENGLISH_KEYWORDS: Record<string, string> = {
  // Gujarati common creator terms
  'વિડિયો': 'video',
  'વિડીયો': 'video',
  'સ્ક્રિપ્ટ': 'script',
  'ફોટા': 'photos',
  'ફોટો': 'photo',
  'ક્લિપ્સ': 'video clips',
  'વોઇસઓવર': 'voiceover',
  'માઇક': 'microphone',
  'મ્યુઝિક': 'music',
  'બેકગ્રાઉન્ડ': 'background',
  'સબટાઇટલ': 'subtitles',
  'ટ્રાન્ઝિશન': 'transition',
  'એક્સપોર્ટ': 'export',
  'પ્રોફેશનલ': 'professional studio',
  'સમાચાર': 'news',
  'ગુજરાત': 'Gujarat',
  'ભારત': 'India',
  'બિઝનેસ': 'business',
  'સ્ટોરી': 'storytelling',
  'સફળતા': 'success',
  'જીવન': 'lifestyle',
  // Hindi common creator terms
  'वीडियो': 'video',
  'स्क्रिप्ट': 'script',
  'फोटो': 'photo',
  'क्लिप': 'video clip',
  'वॉइसओवर': 'voiceover',
  'आवाज़': 'voice',
  'म्यूज़िक': 'music',
  'बैकग्राउंड': 'background',
  'सबटाइटल': 'subtitles',
  'ट्रांज़िशन': 'transition',
  'एक्सपोर्ट': 'export',
  'प्रोफेशनल': 'professional studio',
  'समाचार': 'news',
  'कहानी': 'story',
  'भारत': 'India',
  'बिज़नेस': 'business',
  'सफलता': 'success',
}

const CATEGORY_ENGLISH_KEYWORDS: Record<S2VCategory, string[]> = {
  documentary: ['documentary scene', 'cinematic storytelling', 'archival lighting'],
  news: ['newsroom studio', 'breaking broadcast', 'headline visual'],
  'youtube-shorts': ['dynamic creator studio', 'fast-paced visual', 'modern setup'],
  'instagram-reels': ['trendy vertical visual', 'aesthetic creator shot', 'neon lighting'],
  motivational: ['inspiring sunrise', 'focused mindset', 'cinematic silhouette'],
  educational: ['clean explainer graphic', 'modern desk setup', 'clear visual aid'],
  storytelling: ['emotional cinema frame', 'warm atmosphere', 'narrative scene'],
  'business-promotion': ['product showcase', 'modern brand studio', 'clean promo visual'],
  explainer: ['minimalist concept visual', 'clean workflow', 'tech presentation'],
  custom: ['modern studio background', 'cinematic frame', 'clean composition'],
}

const CATEGORY_DEFAULT_TRANSITION: Record<S2VCategory, S2VTransitionType> = {
  documentary: 'dissolve',
  news: 'slide-left',
  'youtube-shorts': 'zoom-in',
  'instagram-reels': 'slide-up',
  motivational: 'fade',
  educational: 'dissolve',
  storytelling: 'fade',
  'business-promotion': 'slide-left',
  explainer: 'slide-right',
  custom: 'fade',
}

function makeSceneId(idx: number): string {
  return `s2v-scene-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`
}

function isAsciiEnglish(text: string): boolean {
  return /^[a-zA-Z0-9\s.,!?;:'"()\-–—/&$%+@#]+$/.test(text.trim())
}

/**
 * Estimates natural speaking duration (in seconds) for Gujarati, Hindi, or English text.
 */
export function estimateSceneDuration(text: string, language: S2VLanguage): number {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return 3.0
  const wordsPerSec = language === 'en-IN' ? 2.4 : 2.1
  const raw = words.length / wordsPerSec + 0.65
  return Number(Math.max(2.2, Math.min(18, raw)).toFixed(1))
}

/**
 * Always produces clean English visual search keywords (maps common Gujarati/Hindi terms to English).
 */
export function extractSceneKeywords(text: string, category: S2VCategory): string[] {
  const cleaned = text
    .replace(/[.,!?;:"'()[\]{}।॥\-–—/\\|@#$%^&*+=~`]/g, ' ')
    .trim()
  const tokens = cleaned.split(/\s+/).filter((w) => w.length >= 2)
  const picked: string[] = []
  const seen = new Set<string>()

  for (const token of tokens) {
    const mapped = INDIC_TO_ENGLISH_KEYWORDS[token]
    if (mapped) {
      const k = mapped.toLowerCase()
      if (!seen.has(k)) {
        seen.add(k)
        picked.push(mapped)
      }
    } else if (/^[a-zA-Z]{3,}$/.test(token)) {
      const k = token.toLowerCase()
      if (!STOP_WORDS.has(k) && !seen.has(k)) {
        seen.add(k)
        picked.push(token.toLowerCase())
      }
    }
    if (picked.length >= 4) break
  }

  const defaults = CATEGORY_ENGLISH_KEYWORDS[category] || CATEGORY_ENGLISH_KEYWORDS.custom
  for (const fb of defaults) {
    if (picked.length >= 4) break
    if (!seen.has(fb.toLowerCase())) {
      seen.add(fb.toLowerCase())
      picked.push(fb)
    }
  }

  return picked
}

/**
 * Builds 100% English visual descriptions and editable AI Image/Video prompts
 * (local rule-based Phase 1 generator — no external API call).
 */
export function buildLocalVisualSuggestions(
  text: string,
  category: S2VCategory,
  keywords: string[]
): { visualDescription: string; aiImagePrompt: string; aiVideoPrompt: string } {
  const catLabel = S2V_CATEGORIES.find((c) => c.id === category)?.label || 'Video'
  const englishKeywords = keywords.filter((k) => isAsciiEnglish(k))
  const topic =
    englishKeywords.slice(0, 3).join(', ') ||
    CATEGORY_ENGLISH_KEYWORDS[category].slice(0, 2).join(', ')

  const englishSubject = isAsciiEnglish(text)
    ? `"${text.trim().slice(0, 90)}"`
    : `a ${catLabel.toLowerCase()} scene focused on ${topic}`

  return {
    visualDescription: `${catLabel} scene featuring ${topic}. Clean framing with space for readable subtitles.`,
    aiImagePrompt: `High-resolution ${catLabel.toLowerCase()} visual representing ${englishSubject}, focus on ${topic}, cinematic lighting, clean composition, 4k sharp focus`,
    aiVideoPrompt: `Smooth 4-second ${catLabel.toLowerCase()} B-roll clip illustrating ${topic}, subtle camera push-in, professional color grading, steady motion`,
  }
}

/**
 * Local rule-based script splitter (Phase 1 — zero paid APIs or keys required).
 */
export function parseScriptIntoScenesLocal(
  scriptText: string,
  language: S2VLanguage,
  category: S2VCategory
): ScriptScene[] {
  const trimmed = scriptText.trim()
  if (!trimmed) return []

  const rawBlocks = trimmed
    .split(/\r?\n\s*\r?\n+/)
    .map((b) => b.trim())
    .filter(Boolean)

  const chunks: string[] = []
  const maxWordsPerScene =
    category === 'youtube-shorts' || category === 'instagram-reels' ? 18 : 28

  for (const block of rawBlocks) {
    const subLines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)

    if (subLines.length > 1 && subLines.every((l) => l.split(/\s+/).length <= maxWordsPerScene)) {
      chunks.push(...subLines)
      continue
    }

    const combined = subLines.join(' ')
    const sentences = combined
      .split(/(?<=[.!?।॥])\s+/)
      .map((s) => s.trim())
      .filter(Boolean)

    let buffer = ''
    for (const sentence of sentences) {
      const candidate = buffer ? `${buffer} ${sentence}` : sentence
      if (candidate.split(/\s+/).length <= maxWordsPerScene) {
        buffer = candidate
      } else {
        if (buffer) chunks.push(buffer)
        const words = sentence.split(/\s+/)
        if (words.length > maxWordsPerScene + 8) {
          const mid = Math.ceil(words.length / 2)
          chunks.push(words.slice(0, mid).join(' '))
          buffer = words.slice(mid).join(' ')
        } else {
          buffer = sentence
        }
      }
    }
    if (buffer) chunks.push(buffer)
  }

  const catMeta = S2V_CATEGORIES.find((c) => c.id === category) ?? S2V_CATEGORIES[0]
  const defaultTransition = CATEGORY_DEFAULT_TRANSITION[category]

  return chunks.map((chunk, idx) => {
    const keywords = extractSceneKeywords(chunk, category)
    const visual = buildLocalVisualSuggestions(chunk, category, keywords)

    let cleanTitle = `${catMeta.label} Shot ${idx + 1}`
    if (isAsciiEnglish(chunk)) {
      const shortEnglish = chunk
        .split(/\s+/)
        .slice(0, 5)
        .join(' ')
        .replace(/[.,!?;:]+$/, '')
        .slice(0, 34)
      if (shortEnglish) cleanTitle = shortEnglish
    } else if (keywords[0]) {
      cleanTitle = `${keywords[0].charAt(0).toUpperCase()}${keywords[0].slice(1)} Visual`
    }

    return {
      id: makeSceneId(idx),
      order: idx + 1,
      title: cleanTitle,
      originalText: chunk,
      narrationText: chunk,
      visualDescription: visual.visualDescription,
      keywords,
      aiImagePrompt: visual.aiImagePrompt,
      aiVideoPrompt: visual.aiVideoPrompt,
      durationSec: estimateSceneDuration(chunk, language),
      transition: idx === 0 ? 'fade' : defaultTransition,
      transitionDurationSec: 0.45,
      musicMoodSuggestion: catMeta.musicHint,
      mediaAssetId: null,
      voiceoverTrackId: null,
      mediaMotion: idx % 2 === 0 ? 'zoom-in' : 'pan-right',
      mediaTransform: { ...DEFAULT_SCENE_TRANSFORM },
      effects: { ...DEFAULT_SCENE_VISUAL_EFFECTS },
      backdropColors: [...catMeta.colors] as [string, string],
      breakdownSource: 'local-rule-based',
    }
  })
}

export function normalizeSceneOrder(scenes: ScriptScene[]): ScriptScene[] {
  return scenes.map((s, idx) => ({ ...s, order: idx + 1 }))
}

export function createBlankScene(
  nextOrder: number,
  category: S2VCategory
): ScriptScene {
  const catMeta = S2V_CATEGORIES.find((c) => c.id === category) ?? S2V_CATEGORIES[0]
  return {
    id: makeSceneId(nextOrder),
    order: nextOrder,
    title: `Scene ${nextOrder}`,
    originalText: '',
    narrationText: 'Write narration or on-screen text for this scene...',
    visualDescription: `Add a ${catMeta.label.toLowerCase()} photo, video clip, or graphic.`,
    keywords: [...(CATEGORY_ENGLISH_KEYWORDS[category] || ['cinematic visual'])],
    aiImagePrompt: `High-resolution ${catMeta.label.toLowerCase()} visual, clean modern lighting, 4k sharp focus`,
    aiVideoPrompt: `Smooth 4-second ${catMeta.label.toLowerCase()} B-roll clip, steady camera push-in, professional color grade`,
    durationSec: 4.0,
    transition: CATEGORY_DEFAULT_TRANSITION[category],
    transitionDurationSec: 0.45,
    musicMoodSuggestion: catMeta.musicHint,
    mediaAssetId: null,
    voiceoverTrackId: null,
    mediaMotion: 'zoom-in',
    mediaTransform: { ...DEFAULT_SCENE_TRANSFORM },
    effects: { ...DEFAULT_SCENE_VISUAL_EFFECTS },
    backdropColors: [...catMeta.colors] as [string, string],
    breakdownSource: 'manual',
  }
}

export function duplicateSceneItem(scene: ScriptScene, nextOrder: number): ScriptScene {
  const cloned = JSON.parse(JSON.stringify(scene)) as ScriptScene
  return {
    ...cloned,
    id: makeSceneId(nextOrder),
    order: nextOrder,
    title: `${scene.title} (Copy)`,
  }
}

export function splitSceneItem(
  scene: ScriptScene,
  language: S2VLanguage
): [ScriptScene, ScriptScene] {
  const words = scene.narrationText.trim().split(/\s+/).filter(Boolean)
  const mid = Math.max(1, Math.ceil(words.length / 2))
  const firstText = words.slice(0, mid).join(' ') || scene.narrationText
  const secondText = words.slice(mid).join(' ') || scene.narrationText

  const left: ScriptScene = {
    ...scene,
    narrationText: firstText,
    originalText: firstText,
    durationSec: estimateSceneDuration(firstText, language),
  }

  const rightClone = JSON.parse(JSON.stringify(scene)) as ScriptScene
  const right: ScriptScene = {
    ...rightClone,
    id: makeSceneId(scene.order + 1),
    title: `${scene.title} (Part 2)`,
    narrationText: secondText,
    originalText: secondText,
    voiceoverTrackId: null,
    durationSec: estimateSceneDuration(secondText, language),
  }

  return [left, right]
}

export function mergeTwoScenes(
  first: ScriptScene,
  second: ScriptScene
): ScriptScene {
  const mergedNarration = `${first.narrationText.trim()} ${second.narrationText.trim()}`.trim()
  const mergedOriginal = `${first.originalText.trim()} ${second.originalText.trim()}`.trim()
  const mergedKeywords = Array.from(new Set([...first.keywords, ...second.keywords])).slice(0, 6)

  return {
    ...first,
    narrationText: mergedNarration,
    originalText: mergedOriginal,
    keywords: mergedKeywords,
    durationSec: Number(Math.min(30, first.durationSec + second.durationSec).toFixed(1)),
  }
}

export function reorderScenesList(
  scenes: ScriptScene[],
  fromIndex: number,
  toIndex: number
): ScriptScene[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= scenes.length ||
    toIndex >= scenes.length
  ) {
    return scenes
  }
  const copy = [...scenes]
  const [moved] = copy.splice(fromIndex, 1)
  copy.splice(toIndex, 0, moved)
  return normalizeSceneOrder(copy)
}

export function getTotalScenesDuration(scenes: ScriptScene[]): number {
  const total = scenes.reduce((sum, s) => sum + Math.max(0.5, s.durationSec), 0)
  return Number(Math.max(1, total).toFixed(2))
}