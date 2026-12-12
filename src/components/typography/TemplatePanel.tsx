import React, { useMemo, useState } from 'react'
import { BookmarkPlus, Copy, Layers, Search, Sparkles, Trash2 } from 'lucide-react'
import type {
  BackgroundConfig,
  PresetCategoryId,
  TextLayer,
  TypographyPreset,
} from '../../types/typography'
import {
  PRESET_CATEGORIES,
  deleteCustomPreset,
  duplicatePresetToCustom,
  getAllPresets,
  renderPresetThumbnail,
  saveCustomPresetFromLayer,
} from '../../services/typography/templateService'
import {
  BUILTIN_SCENE_TEMPLATES,
  renderSceneTemplateThumbnail,
  type SceneTemplate,
} from '../../services/typography/sceneTemplateService'
import { ProBadge } from '../common/ProBadge'

interface TemplatePanelProps {
  selectedTextLayer: TextLayer | null
  currentBackground: BackgroundConfig
  onApplyPreset: (preset: TypographyPreset, applyBackground: boolean) => void
  onApplySceneTemplate?: (template: SceneTemplate) => void
}

export const TemplatePanel: React.FC<TemplatePanelProps> = ({
  selectedTextLayer,
  currentBackground,
  onApplyPreset,
  onApplySceneTemplate,
}) => {
  const [viewMode, setViewMode] = useState<'presets' | 'scenes'>('presets')
  const [category, setCategory] = useState<PresetCategoryId | 'all' | 'custom'>('all')
  const [search, setSearch] = useState('')
  const [applyBgWithPreset, setApplyBgWithPreset] = useState(true)
  const [customName, setCustomName] = useState('')
  const [version, setVersion] = useState(0)

  const presets = useMemo(() => {
    void version
    return getAllPresets()
  }, [version])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return presets.filter((p) => {
      const catOk =
        category === 'all'
          ? true
          : category === 'custom'
            ? Boolean(p.isCustom)
            : p.category === category
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        p.sampleText.toLowerCase().includes(q)
      return catOk && qOk
    })
  }, [presets, category, search])

  const filteredScenes = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return BUILTIN_SCENE_TEMPLATES
    return BUILTIN_SCENE_TEMPLATES.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.categoryLabel.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
    )
  }, [search])

  const handleSaveCustom = () => {
    if (!selectedTextLayer) return
    saveCustomPresetFromLayer(
      selectedTextLayer,
      customName || `${selectedTextLayer.name} Style`,
      currentBackground
    )
    setCustomName('')
    setCategory('custom')
    setViewMode('presets')
    setVersion((v) => v + 1)
  }

  return (
    <div className="space-y-3 text-xs">
      {/* Mode Switcher: Style Presets vs Multi-Layer Scene Templates */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-[#0A0F14] p-1">
        <button
          type="button"
          onClick={() => setViewMode('presets')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-bold transition ${
            viewMode === 'presets'
              ? 'bg-cyan-400 text-slate-950'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Styles (20+)
        </button>
        <button
          type="button"
          onClick={() => setViewMode('scenes')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-bold transition ${
            viewMode === 'scenes'
              ? 'bg-cyan-400 text-slate-950'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Scenes ({BUILTIN_SCENE_TEMPLATES.length})
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            viewMode === 'scenes'
              ? 'Search News, Cinema, Reels, Festival...'
              : 'Search 20 categories (Gold, Neon, 3D...)'
          }
          className="w-full rounded-lg border border-slate-800 bg-[#0B1016] py-1.5 pl-8 pr-2.5 text-xs text-white outline-none focus:border-cyan-400"
        />
      </div>

      {viewMode === 'scenes' ? (
        <div className="space-y-2.5">
          <p className="rounded-lg border border-slate-800/80 bg-[#0A0F14] px-2.5 py-2 text-[10px] leading-relaxed text-slate-400">
            Click any scene template to load a full multi-layer layout (shapes, headings,
            subtitles, effects &amp; timing). Every layer remains fully editable.
          </p>

          <div className="grid grid-cols-1 gap-2.5">
            {filteredScenes.map((tpl) => {
              const thumbSrc = renderSceneTemplateThumbnail(tpl)
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onApplySceneTemplate?.(tpl)}
                  className="group overflow-hidden rounded-xl border border-slate-800 bg-[#0D131A] text-left transition hover:border-cyan-400/70"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-black">
                    {thumbSrc && (
                      <img
                        src={thumbSrc}
                        alt={tpl.name}
                        className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
                      />
                    )}
                    <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-bold text-cyan-300 backdrop-blur-sm">
                      {tpl.layers.length} Layers · {tpl.recommendedDuration}s
                    </span>
                    {tpl.tier === 'FUTURE_PRO' && (
                      <div className="absolute right-1.5 top-1.5">
                        <ProBadge featureId="premium_templates" compact />
                      </div>
                    )}
                  </div>
                  <div className="px-2.5 py-2">
                    <span className="block truncate text-[11px] font-extrabold text-white">
                      {tpl.name}
                    </span>
                    <span className="mt-0.5 block text-[10px] leading-snug text-slate-400">
                      {tpl.description}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <>
          {/* Save Current Layer as Custom Preset */}
          {selectedTextLayer && (
            <div className="space-y-1.5 rounded-xl border border-slate-800 bg-[#0F151C] p-2.5">
              <span className="block text-[10px] font-bold uppercase text-cyan-300">
                Save Selected Text as Preset
              </span>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Custom preset name..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#080C10] px-2 py-1 text-[11px] text-white outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={handleSaveCustom}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-cyan-400 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 hover:brightness-110"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save
                </button>
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-300">
            <input
              type="checkbox"
              checked={applyBgWithPreset}
              onChange={(e) => setApplyBgWithPreset(e.target.checked)}
              className="accent-cyan-400"
            />
            <span>Also apply recommended background</span>
          </label>

          {/* Category Pills */}
          <div className="flex flex-wrap gap-1">
            {PRESET_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                  category === cat.id
                    ? 'bg-cyan-400 text-slate-950'
                    : 'border border-slate-800 bg-[#0E141B] text-slate-400 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Actual Rendered Preset Thumbnails Grid */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
            {filtered.map((preset) => {
              const thumbSrc = renderPresetThumbnail(preset)
              return (
                <div
                  key={preset.id}
                  className="group overflow-hidden rounded-xl border border-slate-800 bg-[#0D131A] transition hover:border-cyan-400/60"
                >
                  <button
                    type="button"
                    onClick={() => onApplyPreset(preset, applyBgWithPreset)}
                    className="block w-full text-left"
                  >
                    <div className="relative aspect-[16/7.5] w-full overflow-hidden bg-black">
                      {thumbSrc && (
                        <img
                          src={thumbSrc}
                          alt={preset.name}
                          className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
                        />
                      )}
                      {preset.tier === 'FUTURE_PRO' && (
                        <div className="absolute right-1.5 top-1.5">
                          <ProBadge featureId="premium_templates" compact />
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                      <div className="min-w-0">
                        <span className="block truncate text-[11px] font-bold text-white">
                          {preset.name}
                        </span>
                        <span className="block truncate text-[10px] text-slate-400">
                          {preset.categoryLabel}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center justify-end gap-1 border-t border-slate-800/80 px-2 py-1">
                    <button
                      type="button"
                      title="Duplicate into My Saved presets"
                      onClick={() => {
                        duplicatePresetToCustom(preset)
                        setVersion((v) => v + 1)
                      }}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-slate-400 hover:bg-slate-800 hover:text-cyan-300"
                    >
                      <Copy className="h-3 w-3" />
                      Duplicate
                    </button>
                    {preset.isCustom && (
                      <button
                        type="button"
                        title="Delete Custom Preset"
                        onClick={() => {
                          deleteCustomPreset(preset.id)
                          setVersion((v) => v + 1)
                        }}
                        className="rounded p-1 text-red-400 hover:bg-red-500/15"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}