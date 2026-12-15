import React, { useRef, useState } from 'react'
import {
  ArrowLeft,
  Clapperboard,
  Clock,
  Copy,
  FileText,
  Film,
  FolderOpen,
  Layers,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  S2V_ASPECT_DIMENSIONS,
  S2V_CATEGORIES,
  type S2VAspectRatio,
  type S2VCategory,
  type S2VLanguage,
  type S2VProjectSummary,
} from '../../types/scriptToVideo'

export interface StarterQuickTemplate {
  id: string
  name: string
  category: S2VCategory
  aspectRatio: S2VAspectRatio
  tier: 'FREE' | 'FUTURE_PRO'
  description: string
  colors: [string, string]
}

const QUICK_TEMPLATES: StarterQuickTemplate[] = [
  {
    id: 'tpl-reels',
    name: 'Viral Instagram Reels',
    category: 'instagram-reels',
    aspectRatio: '9:16',
    tier: 'FREE',
    description: 'Fast 9:16 vertical cuts with punchy hook scenes & bold captions.',
    colors: ['#180B24', '#581C87'],
  },
  {
    id: 'tpl-shorts',
    name: 'YouTube Shorts Explainer',
    category: 'youtube-shorts',
    aspectRatio: '9:16',
    tier: 'FREE',
    description: 'Clean vertical pacing designed for high retention Shorts.',
    colors: ['#090D16', '#164E63'],
  },
  {
    id: 'tpl-news',
    name: 'Breaking News Bulletin',
    category: 'news',
    aspectRatio: '16:9',
    tier: 'FREE',
    description: 'Broadcast-style landscape scenes with slide-left news transitions.',
    colors: ['#111827', '#7F1D1D'],
  },
  {
    id: 'tpl-doc',
    name: 'Cinematic Documentary',
    category: 'documentary',
    aspectRatio: '16:9',
    tier: 'FUTURE_PRO',
    description: 'Slow dissolve storytelling layout with moody cinematic tones.',
    colors: ['#0B1120', '#1E293B'],
  },
  {
    id: 'tpl-motivational',
    name: 'Motivational Mindset',
    category: 'motivational',
    aspectRatio: '9:16',
    tier: 'FREE',
    description: 'Inspiring vertical format ready for dramatic narration & music.',
    colors: ['#0B0F17', '#1E3A5F'],
  },
  {
    id: 'tpl-promo',
    name: 'Business Promo Ad',
    category: 'business-promotion',
    aspectRatio: '4:5',
    tier: 'FREE',
    description: '4:5 portrait feed format built for product highlights & offers.',
    colors: ['#071324', '#0369A1'],
  },
]

interface ScriptToVideoDashboardProps {
  projects: S2VProjectSummary[]
  loading: boolean
  defaultLanguage: S2VLanguage
  defaultAspectRatio: S2VAspectRatio
  defaultCategory: S2VCategory
  onChangeDefaults: (patch: {
    language?: S2VLanguage
    aspectRatio?: S2VAspectRatio
    category?: S2VCategory
  }) => void
  onBackToMainDashboard: () => void
  onCreateNew: (opts?: {
    name?: string
    category?: S2VCategory
    aspectRatio?: S2VAspectRatio
    scriptText?: string
  }) => void
  onOpenProject: (id: string) => void
  onDuplicateProject: (id: string) => void
  onDeleteProject: (id: string) => void
  onImportProjectJson: (file: File) => Promise<void>
}

const STATUS_BADGE: Record<S2VProjectSummary['status'], string> = {
  draft: 'border-slate-700 bg-slate-800/80 text-slate-300',
  'scenes-ready': 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200',
  editing: 'border-violet-500/40 bg-violet-500/15 text-violet-200',
  exported: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
}

export const ScriptToVideoDashboard: React.FC<ScriptToVideoDashboardProps> = ({
  projects,
  loading,
  defaultLanguage,
  defaultAspectRatio,
  defaultCategory,
  onChangeDefaults,
  onBackToMainDashboard,
  onCreateNew,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onImportProjectJson,
}) => {
  const [activeSection, setActiveSection] = useState<'all' | 'templates'>('all')
  const [showSettings, setShowSettings] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const txtInputRef = useRef<HTMLInputElement>(null)
  const jsonInputRef = useRef<HTMLInputElement>(null)

  const recentProjects = projects.slice(0, 3)

  const handleImportTxt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setImportError(null)
    try {
      const content = await file.text()
      if (!content.trim()) {
        setImportError('The selected TXT file is empty.')
        return
      }
      onCreateNew({
        name: file.name.replace(/\.txt$/i, '').slice(0, 40) || 'Imported Script Video',
        scriptText: content,
      })
    } catch {
      setImportError('Could not read the selected text file.')
    }
  }

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setImportError(null)
    try {
      await onImportProjectJson(file)
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid project JSON file.')
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-5 text-white sm:px-6">
      <input
        ref={txtInputRef}
        type="file"
        accept=".txt,text/plain"
        className="hidden"
        onChange={handleImportTxt}
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportJson}
      />

      {/* Top Hero Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToMainDashboard}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#111820] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/60 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Studio Home
          </button>
          <div>
            <div className="flex items-center gap-2">
              <Clapperboard className="h-5 w-5 text-cyan-400" />
              <h1 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                Script to Video Studio
              </h1>
              <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                Phase 1 · 100% Free
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Turn Gujarati, Hindi &amp; English scripts into structured multi-scene videos locally
              in your browser.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#111820] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/50"
          >
            <Settings className="h-3.5 w-3.5 text-cyan-400" />
            Project Settings
          </button>
          <button
            type="button"
            onClick={() => onCreateNew()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-lg shadow-cyan-500/15 transition hover:brightness-110"
          >
            <Plus className="h-4 w-4" />
            Create New Video
          </button>
        </div>
      </div>

      {/* Quick Action Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onCreateNew()}
          className="group flex flex-col items-start rounded-2xl border border-cyan-500/40 bg-gradient-to-br from-cyan-500/15 to-[#0B1015] p-4 text-left transition hover:border-cyan-400"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400 text-slate-950">
            <Plus className="h-5 w-5" />
          </span>
          <span className="mt-3 text-sm font-extrabold text-white">Create New Video</span>
          <span className="mt-0.5 text-[11px] text-slate-400">
            Start from script editor ({defaultAspectRatio})
          </span>
        </button>

        <button
          type="button"
          onClick={() => txtInputRef.current?.click()}
          className="group flex flex-col items-start rounded-2xl border border-slate-800 bg-[#0B1015] p-4 text-left transition hover:border-cyan-400/60"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-cyan-300">
            <FileText className="h-5 w-5" />
          </span>
          <span className="mt-3 text-sm font-extrabold text-white">Import Script (.TXT)</span>
          <span className="mt-0.5 text-[11px] text-slate-400">
            Load script file &amp; auto-split scenes
          </span>
        </button>

        <button
          type="button"
          onClick={() => jsonInputRef.current?.click()}
          className="group flex flex-col items-start rounded-2xl border border-slate-800 bg-[#0B1015] p-4 text-left transition hover:border-cyan-400/60"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-emerald-300">
            <Upload className="h-5 w-5" />
          </span>
          <span className="mt-3 text-sm font-extrabold text-white">Import Project JSON</span>
          <span className="mt-0.5 text-[11px] text-slate-400">
            Restore a saved Signature Studio backup
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection((s) => (s === 'templates' ? 'all' : 'templates'))}
          className={`group flex flex-col items-start rounded-2xl border p-4 text-left transition ${
            activeSection === 'templates'
              ? 'border-violet-400 bg-violet-500/15'
              : 'border-slate-800 bg-[#0B1015] hover:border-violet-400/60'
          }`}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-violet-300">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="mt-3 text-sm font-extrabold text-white">Starter Templates</span>
          <span className="mt-0.5 text-[11px] text-slate-400">
            Reels, Shorts, News, Documentary &amp; Ads
          </span>
        </button>
      </div>

      {importError && (
        <div className="flex items-center justify-between rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-300">
          <span>{importError}</span>
          <button type="button" onClick={() => setImportError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Section Switcher */}
      <div className="flex items-center gap-2 border-b border-slate-800/90 pb-2">
        <button
          type="button"
          onClick={() => setActiveSection('all')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            activeSection === 'all'
              ? 'bg-cyan-400 text-slate-950'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-white'
          }`}
        >
          <FolderOpen className="h-3.5 w-3.5" />
          My Video Projects ({projects.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('templates')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            activeSection === 'templates'
              ? 'bg-cyan-400 text-slate-950'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-white'
          }`}
        >
          <Film className="h-3.5 w-3.5" />
          Templates ({QUICK_TEMPLATES.length})
        </button>
      </div>

      {activeSection === 'templates' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_TEMPLATES.map((tpl) => {
            const dims = S2V_ASPECT_DIMENSIONS[tpl.aspectRatio]
            return (
              <div
                key={tpl.id}
                className="group overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1015] transition hover:border-cyan-400/70"
              >
                <div
                  style={{
                    background: `linear-gradient(135deg, ${tpl.colors[0]}, ${tpl.colors[1]})`,
                  }}
                  className="relative flex h-32 flex-col justify-between p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-black/55 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                      {tpl.aspectRatio} · {dims.width}×{dims.height}
                    </span>
                    {tpl.tier === 'FUTURE_PRO' && (
                      <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[9px] font-bold text-amber-200">
                        Signature Pro · Free in Phase 1
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-extrabold text-white">{tpl.name}</h3>
                </div>
                <div className="flex items-center justify-between gap-3 p-4">
                  <p className="text-[11px] leading-relaxed text-slate-400">{tpl.description}</p>
                  <button
                    type="button"
                    onClick={() =>
                      onCreateNew({
                        name: tpl.name,
                        category: tpl.category,
                        aspectRatio: tpl.aspectRatio,
                      })
                    }
                    className="shrink-0 rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:brightness-110"
                  >
                    Use
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Recent Projects Strip */}
          {recentProjects.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Recent Projects
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {recentProjects.map((p) => (
                  <button
                    key={`recent-${p.id}`}
                    type="button"
                    onClick={() => onOpenProject(p.id)}
                    className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0B1015] p-3 text-left transition hover:border-cyan-400/60"
                  >
                    <div
                      style={{
                        background: `linear-gradient(135deg, ${p.thumbnailAccent[0]}, ${p.thumbnailAccent[1]})`,
                      }}
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-white/10 font-mono text-[10px] font-extrabold text-white"
                    >
                      {p.aspectRatio}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold text-white">{p.name}</span>
                      <span className="mt-0.5 block text-[10px] text-slate-400">
                        {p.sceneCount} scenes · {p.totalDurationSec.toFixed(1)}s
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* All My Video Projects */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              My Video Projects
            </h2>

            {loading ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0B1015] p-8 text-center text-xs text-slate-400">
                Loading your local projects from IndexedDB...
              </div>
            ) : projects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0B1015] p-10 text-center">
                <Clapperboard className="mx-auto h-9 w-9 text-slate-600" />
                <p className="mt-3 text-sm font-bold text-white">No Script to Video projects yet</p>
                <p className="mt-1 text-xs text-slate-400">
                  Click <strong className="text-cyan-300">Create New Video</strong> or import a
                  `.txt` script to build your first storyboard.
                </p>
                <button
                  type="button"
                  onClick={() => onCreateNew()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-extrabold text-slate-950"
                >
                  <Plus className="h-4 w-4" />
                  Create First Video
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {projects.map((proj) => (
                  <div
                    key={proj.id}
                    className="group overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1015] transition hover:border-cyan-400/60"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj.id)}
                      style={{
                        background: `linear-gradient(135deg, ${proj.thumbnailAccent[0]}, ${proj.thumbnailAccent[1]})`,
                      }}
                      className="relative flex h-32 w-full flex-col justify-between p-4 text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-black/55 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                          {proj.aspectRatio} · {proj.width}×{proj.height}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase ${STATUS_BADGE[proj.status]}`}
                        >
                          {proj.status.replace('-', ' ')}
                        </span>
                      </div>

                      <div>
                        <span className="block truncate text-sm font-extrabold text-white">
                          {proj.name}
                        </span>
                        <span className="mt-0.5 block text-[10px] capitalize text-slate-200/80">
                          {proj.category.replace('-', ' ')} · {proj.language}
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 px-4 py-2.5 text-[11px]">
                      <div className="flex items-center gap-3 text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Layers className="h-3.5 w-3.5 text-cyan-400" />
                          {proj.sceneCount} scenes
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {new Date(proj.updatedAt).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenProject(proj.id)}
                          className="rounded-lg border border-slate-700 bg-[#111820] px-2.5 py-1 text-[10px] font-bold text-white hover:border-cyan-400"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          title="Duplicate Project"
                          onClick={() => onDuplicateProject(proj.id)}
                          className="rounded-lg border border-slate-800 bg-[#111820] p-1.5 text-slate-300 hover:border-cyan-400 hover:text-white"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Project"
                          onClick={() => onDeleteProject(proj.id)}
                          className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Default Project Settings Modal */}
      {showSettings && (
        <div
          onClick={() => setShowSettings(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-800 bg-[#0D131A] p-5 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">Default New Project Settings</h3>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="rounded p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                Default Script Language
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'gu-IN', label: 'Gujarati' },
                    { id: 'hi-IN', label: 'Hindi' },
                    { id: 'en-IN', label: 'English' },
                  ] as Array<{ id: S2VLanguage; label: string }>
                ).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onChangeDefaults({ language: l.id })}
                    className={`rounded-lg border py-2 font-bold ${
                      defaultLanguage === l.id
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-800 bg-[#0A0F14] text-slate-400'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                Default Video Format
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['9:16', '16:9', '1:1', '4:5'] as S2VAspectRatio[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onChangeDefaults({ aspectRatio: r })}
                    className={`rounded-lg border py-2 font-bold ${
                      defaultAspectRatio === r
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-800 bg-[#0A0F14] text-slate-400'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                Default Category
              </label>
              <select id="select-ScriptToVideoDashboard-1" aria-label="ScriptToVideoDashboard option 1"
                value={defaultCategory}
                onChange={(e) => onChangeDefaults({ category: e.target.value as S2VCategory })}
                className="w-full rounded-lg border border-slate-800 bg-[#0A0F14] px-3 py-2 text-white"
              >
                {S2V_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="rounded-lg bg-cyan-400 px-4 py-1.5 font-extrabold text-slate-950"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}