import React, { useMemo, useState } from 'react'
import {
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Image as ImageIcon,
  Info,
  Layers,
  RefreshCw,
  Sparkles,
  Upload,
  Video,
  Wand2,
} from 'lucide-react'
import type {
  ScriptScene,
  ScriptToVideoProject,
} from '../../types/scriptToVideo'
import {
  PROMPT_STYLE_PRESETS,
  buildStructuredPromptsForScene,
  recommendLocalMediaForScene,
  s2vAIProviderRegistry,
  type PromptStylePreset,
} from '../../services/scriptToVideo/aiAssistantService'
import {
  SUBSCRIPTION_CONFIG,
  getFeaturesByCategories,
} from '../../config/featureAccess'
import { ProBadge } from '../common/ProBadge'

interface AIVisualAssistantPanelProps {
  project: ScriptToVideoProject
  selectedSceneId: string | null
  onSelectScene: (id: string) => void
  onUpdateScene: (id: string, patch: Partial<ScriptScene>) => void
  onBatchUpdateScenes: (updater: (scenes: ScriptScene[]) => ScriptScene[]) => void
  onAssignMediaToScene: (sceneId: string, assetId: string | null) => void
  onJumpToMedia: () => void
}

export const AIVisualAssistantPanel: React.FC<AIVisualAssistantPanelProps> = ({
  project,
  selectedSceneId,
  onSelectScene,
  onUpdateScene,
  onBatchUpdateScenes,
  onAssignMediaToScene,
  onJumpToMedia,
}) => {
  const [promptStyle, setPromptStyle] = useState<PromptStylePreset>('cinematic')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [statusNotice, setStatusNotice] = useState<string | null>(null)
  const [showRoadmap, setShowRoadmap] = useState(false)

  const activeScene =
    project.scenes.find((s) => s.id === selectedSceneId) ?? project.scenes[0] ?? null

  const providerStatuses = useMemo(
    () => s2vAIProviderRegistry.getCapabilityStatuses(),
    []
  )

  const localRecommendations = useMemo(
    () =>
      activeScene
        ? recommendLocalMediaForScene(activeScene, project.mediaLibrary)
        : [],
    [activeScene, project.mediaLibrary]
  )

  const featureMatrix = useMemo(
    () => getFeaturesByCategories(['scriptToVideo', 'ai']),
    []
  )

  const copyPrompt = async (key: string, text: string) => {
    if (!text.trim()) return
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(null), 1600)
    } catch {
      setStatusNotice('Clipboard permission blocked by browser — select and copy manually.')
    }
  }

  const handleRebuildSinglePrompt = () => {
    if (!activeScene) return
    const built = buildStructuredPromptsForScene(
      activeScene,
      project.category,
      project.aspectRatio,
      promptStyle
    )
    onUpdateScene(activeScene.id, built)
    setStatusNotice(
      `Updated editable prompts for Scene #${activeScene.order} using local ${promptStyle} rules.`
    )
  }

  const handleRebuildAllPrompts = () => {
    if (!project.scenes.length) return
    onBatchUpdateScenes((scenes) =>
      scenes.map((sc) => ({
        ...sc,
        ...buildStructuredPromptsForScene(
          sc,
          project.category,
          project.aspectRatio,
          promptStyle
        ),
      }))
    )
    setStatusNotice(
      `Rebuilt editable image & video prompts for all ${project.scenes.length} scenes locally.`
    )
  }

  const handleAutoMatchLocalUploads = () => {
    const usableAssets = project.mediaLibrary.filter((a) => a.kind !== 'logo')
    if (!usableAssets.length) {
      setStatusNotice('Upload images or videos in Media Library first so Smart Matcher can assign them.')
      return
    }
    let matchedCount = 0
    onBatchUpdateScenes((scenes) =>
      scenes.map((sc, idx) => {
        if (sc.mediaAssetId) return sc
        const ranked = recommendLocalMediaForScene(sc, usableAssets)
        const best =
          ranked[0] && ranked[0].score > 10
            ? ranked[0].asset
            : usableAssets[idx % usableAssets.length]
        if (best) {
          matchedCount++
          return { ...sc, mediaAssetId: best.id }
        }
        return sc
      })
    )
    setStatusNotice(
      matchedCount > 0
        ? `Assigned uploaded local media to ${matchedCount} empty scene(s). Review or swap any scene anytime.`
        : 'All scenes already have visuals assigned.'
    )
  }

  const handleTriggerFutureGeneration = async (kind: 'image' | 'video') => {
    if (!activeScene) return
    if (kind === 'image') {
      const res = await s2vAIProviderRegistry.requestSceneImageGeneration({
        prompt: activeScene.aiImagePrompt,
        aspectRatio: project.aspectRatio,
      })
      setStatusNotice(res.message)
    } else {
      const res = await s2vAIProviderRegistry.requestSceneVideoGeneration({
        prompt: activeScene.aiVideoPrompt,
        aspectRatio: project.aspectRatio,
        durationSec: activeScene.durationSec,
      })
      setStatusNotice(res.message)
    }
  }

  return (
    <div className="space-y-5 text-xs">
      {/* Honest Phase 1 Architecture Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-500/35 bg-gradient-to-r from-violet-500/10 via-[#0B1015] to-cyan-500/10 p-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-300" />
            <h2 className="text-sm font-extrabold text-white">
              AI Visual Assistant &amp; Prompt Studio
            </h2>
            <ProBadge featureId="s2v_smart_prompt_builder" compact />
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
              No API Key Required in Phase 1
            </span>
          </div>
          <p className="text-[11px] text-slate-300">
            Build structured editable prompts for every scene, match your own uploaded local media,
            and stay plug-and-play ready for future AI Image &amp; Video generation providers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowRoadmap((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#111820] px-3 py-2 text-[11px] font-bold text-slate-200 hover:border-cyan-400"
        >
          <Cpu className="h-3.5 w-3.5 text-cyan-400" />
          {showRoadmap ? 'Hide Feature Tiers' : 'Free vs Future Pro Architecture'}
        </button>
      </div>

      {/* Optional Live Centralized Feature Config Viewer */}
      {showRoadmap && (
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0B1015] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
              Centralized Feature Access Config (src/config/featureAccess.ts)
            </h3>
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
              Phase 1 Free Mode: {SUBSCRIPTION_CONFIG.phaseOneFreeMode ? 'ACTIVE (All Implemented Unlocked)' : 'OFF'}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {featureMatrix.map((feat) => (
              <div
                key={feat.id}
                className="rounded-xl border border-slate-800 bg-[#080C10] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">{feat.label}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                      feat.tier === 'FREE'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : feat.tier === 'FUTURE_PRO'
                          ? 'bg-cyan-500/15 text-cyan-200'
                          : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {feat.tier === 'FUTURE_PRO'
                      ? 'Future Pro · Free Now'
                      : feat.tier === 'COMING_SOON'
                        ? 'Coming Soon'
                        : 'Free'}
                  </span>
                </div>
                <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
                  {feat.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {statusNotice && (
        <div className="flex items-start gap-2 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-2.5 text-[11px] font-semibold text-cyan-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* Main Two-Column Assistant Layout */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT: Scene Selector + Prompt Style Builder */}
        <div className="space-y-4 lg:col-span-4">
          <div className="space-y-2.5 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              Visual Prompt Style Preset (Local Rules)
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {PROMPT_STYLE_PRESETS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setPromptStyle(st.id)}
                  className={`rounded-lg border px-2.5 py-2 text-left text-[11px] font-bold transition ${
                    promptStyle === st.id
                      ? 'border-violet-400 bg-violet-500/15 text-violet-200'
                      : 'border-slate-800 bg-[#080C10] text-slate-400 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={!project.scenes.length}
              onClick={handleRebuildAllPrompts}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 py-2 text-[11px] font-extrabold text-white transition hover:brightness-110 disabled:opacity-40"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Rebuild Prompts for All {project.scenes.length} Scenes
            </button>
          </div>

          {/* Scene Selector */}
          <div className="space-y-2 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Select Scene ({project.scenes.length})
              </span>
              <Layers className="h-3.5 w-3.5 text-slate-500" />
            </div>

            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {project.scenes.map((sc, idx) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScene(sc.id)}
                  className={`w-full rounded-xl border p-2.5 text-left transition ${
                    activeScene?.id === sc.id
                      ? 'border-cyan-400 bg-cyan-500/10'
                      : 'border-slate-800 bg-[#080C10] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold text-white">
                      #{idx + 1} · {sc.title}
                    </span>
                    {sc.mediaAssetId ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <span className="shrink-0 text-[9px] text-slate-500">No media</span>
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[10px] text-slate-400">
                    {sc.narrationText}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Honest External AI Provider Adapter Status */}
          <div className="space-y-2 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-300">
              AI Provider Adapter Status
            </span>
            {providerStatuses.map((st) => (
              <div
                key={st.capability}
                className="rounded-xl border border-slate-800 bg-[#080C10] p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold capitalize text-white">
                    {st.capability.replace('-', ' ')}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                      st.connected
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {st.connected ? st.providerName : 'Not Connected'}
                  </span>
                </div>
                <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
                  {st.honestNote}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT: Active Scene Editable Prompts + Smart Local Visual Recommender */}
        <div className="space-y-4 lg:col-span-8">
          {!activeScene ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0B1015] p-10 text-center text-slate-400">
              Generate or add at least one scene to edit AI prompts and visual recommendations.
            </div>
          ) : (
            <>
              {/* Editable Prompts Card */}
              <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">
                      Scene #{activeScene.order}: {activeScene.title}
                    </h3>
                    <p className="text-[11px] text-slate-400">{activeScene.narrationText}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRebuildSinglePrompt}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-[11px] font-bold text-violet-200 hover:bg-violet-500/25"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Refresh Prompt ({promptStyle})
                  </button>
                </div>

                {/* Image Prompt */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase text-cyan-300">
                      <ImageIcon className="h-3.5 w-3.5" />
                      Editable AI Image Prompt
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyPrompt('img', activeScene.aiImagePrompt)}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#080C10] px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-cyan-400"
                      >
                        {copiedKey === 'img' ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedKey === 'img' ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleTriggerFutureGeneration('image')}
                        className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/20"
                      >
                        <Sparkles className="h-3 w-3" />
                        Generate Image (Future Pro)
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={activeScene.aiImagePrompt}
                    onChange={(e) =>
                      onUpdateScene(activeScene.id, { aiImagePrompt: e.target.value })
                    }
                    className="w-full resize-none rounded-xl border border-slate-800 bg-[#080C10] p-3 text-xs leading-relaxed text-white outline-none focus:border-cyan-400"
                  />
                </div>

                {/* Video B-Roll Prompt */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase text-violet-300">
                      <Video className="h-3.5 w-3.5" />
                      Editable AI Video B-Roll Prompt
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyPrompt('vid', activeScene.aiVideoPrompt)}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#080C10] px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-violet-400"
                      >
                        {copiedKey === 'vid' ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedKey === 'vid' ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleTriggerFutureGeneration('video')}
                        className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/20"
                      >
                        <Sparkles className="h-3 w-3" />
                        Generate Video (Future Pro)
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={activeScene.aiVideoPrompt}
                    onChange={(e) =>
                      onUpdateScene(activeScene.id, { aiVideoPrompt: e.target.value })
                    }
                    className="w-full resize-none rounded-xl border border-slate-800 bg-[#080C10] p-3 text-xs leading-relaxed text-white outline-none focus:border-violet-400"
                  />
                </div>
              </div>

              {/* Smart Local Visual Recommendations (User's Own Media Library) */}
              <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                      Smart Local Visual Recommendations (Your Uploaded Media)
                    </h3>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      Matches your private uploaded photos &amp; videos against Scene #
                      {activeScene.order} keywords ({activeScene.keywords.join(', ') || 'general'}).
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleAutoMatchLocalUploads}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 hover:brightness-110"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      Auto-Match Empty Scenes
                    </button>
                    <button
                      type="button"
                      onClick={onJumpToMedia}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111820] px-3 py-1.5 text-[11px] font-bold text-slate-200 hover:border-cyan-400"
                    >
                      <Upload className="h-3.5 w-3.5 text-cyan-400" />
                      Upload Media
                    </button>
                  </div>
                </div>

                {localRecommendations.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-800 bg-[#080C10] p-6 text-center text-slate-400">
                    No uploaded images or video clips yet. Upload your own visuals in{' '}
                    <button
                      type="button"
                      onClick={onJumpToMedia}
                      className="font-bold text-cyan-300 underline"
                    >
                      Media Library
                    </button>{' '}
                    to enable smart local recommendations and 1-click scene assignment.
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {localRecommendations.slice(0, 6).map(({ asset, reason }) => {
                      const isAssigned = activeScene.mediaAssetId === asset.id
                      return (
                        <div
                          key={asset.id}
                          className={`overflow-hidden rounded-xl border bg-[#080C10] ${
                            isAssigned ? 'border-emerald-400' : 'border-slate-800'
                          }`}
                        >
                          <div className="aspect-video bg-black">
                            {asset.objectUrl &&
                              (asset.mimeType.startsWith('video/') ? (
                                <video
                                  src={asset.objectUrl}
                                  muted
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <img
                                  src={asset.objectUrl}
                                  alt={asset.name}
                                  className="h-full w-full object-cover"
                                />
                              ))}
                          </div>
                          <div className="space-y-1.5 p-2.5">
                            <span className="block truncate text-[11px] font-bold text-white">
                              {asset.name}
                            </span>
                            <span className="block text-[9px] text-slate-400">{reason}</span>
                            <button
                              type="button"
                              onClick={() =>
                                onAssignMediaToScene(
                                  activeScene.id,
                                  isAssigned ? null : asset.id
                                )
                              }
                              className={`w-full rounded-lg py-1.5 text-[10px] font-extrabold transition ${
                                isAssigned
                                  ? 'border border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                                  : 'bg-cyan-400 text-slate-950 hover:brightness-110'
                              }`}
                            >
                              {isAssigned
                                ? `Assigned to Scene #${activeScene.order}`
                                : `Assign to Scene #${activeScene.order}`}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}