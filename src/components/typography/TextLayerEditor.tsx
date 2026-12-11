import React, { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Lock,
  Pencil,
  Shapes,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react'
import type { StudioLayer, TextRole } from '../../types/typography'

interface TextLayerEditorProps {
  layers: StudioLayer[]
  selectedLayerId: string | null
  onSelectLayer: (id: string) => void
  onAddTextLayer: (role: TextRole) => void
  onDuplicateLayer: (id: string) => void
  onDeleteLayer: (id: string) => void
  onToggleLock: (id: string) => void
  onToggleVisible: (id: string) => void
  onRenameLayer: (id: string, name: string) => void
  onReorderLayer: (id: string, direction: 'up' | 'down') => void
}

export const TextLayerEditor: React.FC<TextLayerEditorProps> = ({
  layers,
  selectedLayerId,
  onSelectLayer,
  onAddTextLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onToggleLock,
  onToggleVisible,
  onRenameLayer,
  onReorderLayer,
}) => {
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [draftName, setDraftName] = useState<string>('')

  const sortedTopFirst = [...layers].sort((a, b) => b.zIndex - a.zIndex)

  const commitRename = () => {
    if (renamingId && draftName.trim()) {
      onRenameLayer(renamingId, draftName.trim())
    }
    setRenamingId(null)
  }

  return (
    <div className="space-y-4 text-xs">
      {/* Text Creation Buttons */}
      <div className="space-y-2">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Add Typography
        </span>
        <button
          type="button"
          onClick={() => onAddTextLayer('heading')}
          className="flex w-full items-center justify-between rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2.5 text-left transition hover:bg-cyan-500/20"
        >
          <div>
            <span className="block text-sm font-extrabold text-white">Add Heading</span>
            <span className="text-[10px] text-cyan-300">Bold title · 96px</span>
          </div>
          <Type className="h-4 w-4 text-cyan-300" />
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onAddTextLayer('subtitle')}
            className="rounded-xl border border-slate-800 bg-[#111820] px-3 py-2 text-left transition hover:border-cyan-500/40"
          >
            <span className="block text-xs font-bold text-slate-100">Add Subtitle</span>
            <span className="text-[10px] text-slate-400">Medium · 58px</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTextLayer('paragraph')}
            className="rounded-xl border border-slate-800 bg-[#111820] px-3 py-2 text-left transition hover:border-cyan-500/40"
          >
            <span className="block text-xs font-bold text-slate-100">Add Paragraph</span>
            <span className="text-[10px] text-slate-400">Body · 42px</span>
          </button>
        </div>
      </div>

      {/* Layers Stack */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Layers ({layers.length})
          </span>
          <span className="text-[10px] text-slate-500">Top to Bottom</span>
        </div>

        <div className="space-y-1.5">
          {sortedTopFirst.map((layer, idx) => {
            const isSelected = layer.id === selectedLayerId
            const isRenaming = renamingId === layer.id

            return (
              <div
                key={layer.id}
                onClick={() => onSelectLayer(layer.id)}
                className={`group rounded-xl border p-2 transition ${
                  isSelected
                    ? 'border-cyan-400/70 bg-cyan-500/10'
                    : 'border-slate-800/90 bg-[#10161D] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-800/90 text-cyan-300">
                    {layer.kind === 'text' ? (
                      <Type className="h-3.5 w-3.5" />
                    ) : layer.kind === 'shape' ? (
                      <Shapes className="h-3.5 w-3.5 text-violet-300" />
                    ) : (
                      <ImageIcon className="h-3.5 w-3.5 text-emerald-300" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    {isRenaming ? (
                      <input
                        type="text"
                        autoFocus
                        value={draftName}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setDraftName(e.target.value)}
                        onBlur={commitRename}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename()
                          if (e.key === 'Escape') setRenamingId(null)
                        }}
                        className="w-full rounded border border-cyan-500 bg-[#080C10] px-1.5 py-0.5 text-xs text-white outline-none"
                      />
                    ) : (
                      <span className="block truncate text-xs font-semibold text-white">
                        {layer.name}
                      </span>
                    )}
                    <span className="block truncate text-[10px] text-slate-400">
                      {layer.startTime.toFixed(1)}s – {layer.endTime.toFixed(1)}s
                    </span>
                  </div>

                  {/* Quick Layer Controls */}
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      title="Rename Layer"
                      onClick={(e) => {
                        e.stopPropagation()
                        setRenamingId(layer.id)
                        setDraftName(layer.name)
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title={layer.visible ? 'Hide Layer' : 'Show Layer'}
                      onClick={(e) => {
                        e.stopPropagation()
                        onToggleVisible(layer.id)
                      }}
                      className={`rounded p-1 hover:bg-slate-800 ${
                        layer.visible ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      {layer.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      title={layer.locked ? 'Unlock Layer' : 'Lock Layer'}
                      onClick={(e) => {
                        e.stopPropagation()
                        onToggleLock(layer.id)
                      }}
                      className={`rounded p-1 hover:bg-slate-800 ${
                        layer.locked ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      {layer.locked ? (
                        <Lock className="h-3 w-3" />
                      ) : (
                        <Unlock className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Secondary Actions Row when Selected */}
                {isSelected && (
                  <div className="mt-2 flex items-center justify-between border-t border-slate-800/80 pt-1.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={(e) => {
                          e.stopPropagation()
                          onReorderLayer(layer.id, 'up')
                        }}
                        title="Bring Forward"
                        className="rounded border border-slate-800 bg-[#0A0F14] p-1 text-slate-300 hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sortedTopFirst.length - 1}
                        onClick={(e) => {
                          e.stopPropagation()
                          onReorderLayer(layer.id, 'down')
                        }}
                        title="Send Backward"
                        className="rounded border border-slate-800 bg-[#0A0F14] p-1 text-slate-300 hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onDuplicateLayer(layer.id)
                        }}
                        title="Duplicate Layer"
                        className="inline-flex items-center gap-1 rounded border border-slate-800 bg-[#0A0F14] px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-cyan-500/40"
                      >
                        <Copy className="h-3 w-3" />
                        Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onDeleteLayer(layer.id)
                        }}
                        title="Delete Layer"
                        className="rounded border border-red-500/30 bg-red-500/10 p-1 text-red-300 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}