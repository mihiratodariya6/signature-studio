import React, { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Copy,
  GitMerge,
  GripVertical,
  Music,
  Plus,
  RefreshCw,
  Scissors,
  Sparkles,
  Trash2,
} from 'lucide-react'
import type { S2VTransitionType, ScriptScene } from '../../types/scriptToVideo'
import { getTotalScenesDuration } from '../../services/scriptToVideo/scriptParserService'

interface SceneBreakdownPanelProps {
  scenes: ScriptScene[]
  selectedSceneId: string | null
  onSelectScene: (id: string) => void
  onUpdateScene: (id: string, patch: Partial<ScriptScene>) => void
  onAddScene: () => void
  onDuplicateScene: (id: string) => void
  onDeleteScene: (id: string) => void
  onSplitScene: (id: string) => void
  onMergeWithNext: (index: number) => void
  onReorderScenes: (fromIndex: number, toIndex: number) => void
  onRegenerateFromScript: () => void
}

const TRANSITIONS: Array<{ id: S2VTransitionType; label: string }> = [
  { id: 'none', label: 'Cut (None)' },
  { id: 'fade', label: 'Fade' },
  { id: 'dissolve', label: 'Dissolve' },
  { id: 'slide-left', label: 'Slide Left' },
  { id: 'slide-right', label: 'Slide Right' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'zoom-in', label: 'Zoom In' },
  { id: 'zoom-out', label: 'Zoom Out' },
]

export const SceneBreakdownPanel: React.FC<SceneBreakdownPanelProps> = ({
  scenes,
  selectedSceneId,
  onSelectScene,
  onUpdateScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onSplitScene,
  onMergeWithNext,
  onReorderScenes,
  onRegenerateFromScript,
}) => {
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null)
  const [expandedPromptId, setExpandedPromptId] = useState<string | null>(null)

  const totalDuration = getTotalScenesDuration(scenes)

  return (
    <div className="space-y-4 text-xs">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-sm font-extrabold text-white">
            Scene Breakdown ({scenes.length} Scenes)
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-cyan-200">
            <Clock className="h-3 w-3" />
            Total: {totalDuration.toFixed(1)}s
          </span>
          <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
            Local Rule-Based Splitter
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRegenerateFromScript}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111820] px-3 py-1.5 font-bold text-slate-200 transition hover:border-cyan-400"
          >
            <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
            Re-Split Script
          </button>
          <button
            type="button"
            onClick={onAddScene}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-1.5 font-extrabold text-slate-950 transition hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Scene
          </button>
        </div>
      </div>

      {scenes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0B1015] p-10 text-center text-slate-400">
          No scenes yet. Paste your script in the <strong className="text-white">Script Input</strong>{' '}
          tab and click <strong className="text-cyan-300">Generate Scenes</strong>, or click{' '}
          <strong className="text-white">Add Scene</strong> above.
        </div>
      ) : (
        <div className="space-y-3">
          {scenes.map((scene, idx) => {
            const isSelected = scene.id === selectedSceneId
            const isDragOver = dragOverIdx === idx && dragIdx !== idx
            const showPrompts = expandedPromptId === scene.id

            return (
              <div
                key={scene.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (dragOverIdx !== idx) setDragOverIdx(idx)
                }}
                onDragEnd={() => {
                  if (dragIdx !== null && dragOverIdx !== null && dragIdx !== dragOverIdx) {
                    onReorderScenes(dragIdx, dragOverIdx)
                  }
                  setDragIdx(null)
                  setDragOverIdx(null)
                }}
                onClick={() => onSelectScene(scene.id)}
                className={`rounded-2xl border p-4 transition ${
                  isDragOver
                    ? 'border-emerald-400 bg-emerald-500/10'
                    : isSelected
                      ? 'border-cyan-400/75 bg-[#0E1620]'
                      : 'border-slate-800/90 bg-[#0B1015] hover:border-slate-700'
                }`}
              >
                {/* Top Card Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span
                      title="Drag to reorder scene"
                      className="cursor-grab text-slate-500 hover:text-cyan-300"
                    >
                      <GripVertical className="h-4 w-4" />
                    </span>
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-cyan-500/20 font-mono text-[11px] font-extrabold text-cyan-300">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={scene.title}
                      onChange={(e) => onUpdateScene(scene.id, { title: e.target.value })}
                      className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-xs font-extrabold text-white outline-none hover:border-slate-700 focus:border-cyan-400 focus:bg-[#080C10]"
                    />
                  </div>

                  {/* Scene Actions */}
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      title="Move Up"
                      onClick={(e) => {
                        e.stopPropagation()
                        onReorderScenes(idx, idx - 1)
                      }}
                      className="rounded border border-slate-800 bg-[#111820] p-1 text-slate-300 hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === scenes.length - 1}
                      title="Move Down"
                      onClick={(e) => {
                        e.stopPropagation()
                        onReorderScenes(idx, idx + 1)
                      }}
                      className="rounded border border-slate-800 bg-[#111820] p-1 text-slate-300 hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Split Scene into Two"
                      onClick={(e) => {
                        e.stopPropagation()
                        onSplitScene(scene.id)
                      }}
                      className="inline-flex items-center gap-1 rounded border border-slate-800 bg-[#111820] px-2 py-1 text-[10px] font-semibold text-slate-200 hover:border-cyan-400"
                    >
                      <Scissors className="h-3 w-3 text-cyan-300" />
                      Split
                    </button>
                    {idx < scenes.length - 1 && (
                      <button
                        type="button"
                        title="Merge with Next Scene"
                        onClick={(e) => {
                          e.stopPropagation()
                          onMergeWithNext(idx)
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-800 bg-[#111820] px-2 py-1 text-[10px] font-semibold text-slate-200 hover:border-violet-400"
                      >
                        <GitMerge className="h-3 w-3 text-violet-300" />
                        Merge
                      </button>
                    )}
                    <button
                      type="button"
                      title="Duplicate Scene"
                      onClick={(e) => {
                        e.stopPropagation()
                        onDuplicateScene(scene.id)
                      }}
                      className="rounded border border-slate-800 bg-[#111820] p-1 text-slate-300 hover:border-cyan-400 hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete Scene"
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeleteScene(scene.id)
                      }}
                      className="rounded border border-red-500/30 bg-red-500/10 p-1 text-red-300 hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Scene Fields Grid */}
                <div className="mt-3 grid gap-3 lg:grid-cols-12">
                  {/* Narration & Visual Description */}
                  <div className="space-y-2.5 lg:col-span-7">
                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase text-cyan-300">
                        Narration / Script Text
                      </label>
                      <textarea
                        rows={2}
                        value={scene.narrationText}
                        onChange={(e) =>
                          onUpdateScene(scene.id, { narrationText: e.target.value })
                        }
                        className="w-full resize-none rounded-lg border border-slate-800 bg-[#070B0F] p-2.5 text-xs leading-relaxed text-white outline-none focus:border-cyan-400"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                        Visual Direction &amp; Shot Notes
                      </label>
                      <input
                        type="text"
                        value={scene.visualDescription}
                        onChange={(e) =>
                          onUpdateScene(scene.id, { visualDescription: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-800 bg-[#070B0F] px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-cyan-400"
                      />
                    </div>
                  </div>

                  {/* Duration, Transition, Keywords, Music Hint */}
                  <div className="space-y-2.5 lg:col-span-5">
                    <div className="grid grid-cols-2 gap-2">
                      <label>
                        <span className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                          Duration (sec)
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={30}
                          step={0.1}
                          value={scene.durationSec}
                          onChange={(e) => {
                            const val = Math.max(1, Math.min(30, parseFloat(e.target.value) || 3))
                            onUpdateScene(scene.id, { durationSec: Number(val.toFixed(1)) })
                          }}
                          className="w-full rounded-lg border border-slate-800 bg-[#070B0F] px-2.5 py-1.5 font-mono text-white outline-none focus:border-cyan-400"
                        />
                      </label>

                      <label>
                        <span className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                          Transition
                        </span>
                        <select id="select-SceneBreakdownPanel-1" aria-label="SceneBreakdownPanel option 1"
                          value={scene.transition}
                          onChange={(e) =>
                            onUpdateScene(scene.id, {
                              transition: e.target.value as S2VTransitionType,
                            })
                          }
                          className="w-full rounded-lg border border-slate-800 bg-[#070B0F] px-2 py-1.5 text-white outline-none focus:border-cyan-400"
                        >
                          {TRANSITIONS.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                        Visual Keywords (comma separated)
                      </label>
                      <input
                        type="text"
                        value={scene.keywords.join(', ')}
                        onChange={(e) =>
                          onUpdateScene(scene.id, {
                            keywords: e.target.value
                              .split(',')
                              .map((k) => k.trim())
                              .filter(Boolean),
                          })
                        }
                        className="w-full rounded-lg border border-slate-800 bg-[#070B0F] px-2.5 py-1.5 text-xs text-emerald-300 outline-none focus:border-cyan-400"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#080C10] px-2.5 py-1.5 text-[10px] text-slate-400">
                      <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                        <Music className="h-3 w-3 shrink-0 text-amber-300" />
                        <span className="truncate">{scene.musicMoodSuggestion}</span>
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setExpandedPromptId(showPrompts ? null : scene.id)
                        }}
                        className="inline-flex shrink-0 items-center gap-1 font-bold text-violet-300 hover:text-violet-200"
                      >
                        <Sparkles className="h-3 w-3" />
                        {showPrompts ? 'Hide AI Prompts' : 'AI Prompts'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expandable Editable AI Visual Prompts (Phase 1 Local Editable Architecture) */}
                {showPrompts && (
                  <div className="mt-3 grid gap-2.5 border-t border-slate-800/80 pt-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase text-violet-300">
                        Editable AI Image Prompt (Future Pro Provider Ready)
                      </label>
                      <textarea
                        rows={2}
                        value={scene.aiImagePrompt}
                        onChange={(e) =>
                          onUpdateScene(scene.id, { aiImagePrompt: e.target.value })
                        }
                        className="w-full resize-none rounded-lg border border-slate-800 bg-[#070B0F] p-2 text-[11px] text-slate-200 outline-none focus:border-violet-400"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase text-violet-300">
                        Editable AI Video Prompt (Future Pro Provider Ready)
                      </label>
                      <textarea
                        rows={2}
                        value={scene.aiVideoPrompt}
                        onChange={(e) =>
                          onUpdateScene(scene.id, { aiVideoPrompt: e.target.value })
                        }
                        className="w-full resize-none rounded-lg border border-slate-800 bg-[#070B0F] p-2 text-[11px] text-slate-200 outline-none focus:border-violet-400"
                      />
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}