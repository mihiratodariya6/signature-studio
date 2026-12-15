import React from 'react'
import {
  ArrowLeft,
  Download,
  Eye,
  FolderOpen,
  Redo2,
  Save,
  Settings,
  Undo2,
  CheckCircle2,
} from 'lucide-react'

interface TypographyToolbarProps {
  projectName: string
  onChangeProjectName: (name: string) => void
  onBack: () => void
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onSaveProject: () => void
  saveStatus: 'idle' | 'saved'
  isPreviewOnly: boolean
  onTogglePreviewOnly: () => void
  onOpenProjects: () => void
  onOpenExport: () => void
  onOpenSettings: () => void
}

export const TypographyToolbar: React.FC<TypographyToolbarProps> = ({
  projectName,
  onChangeProjectName,
  onBack,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSaveProject,
  saveStatus,
  isPreviewOnly,
  onTogglePreviewOnly,
  onOpenProjects,
  onOpenExport,
  onOpenSettings,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0B1015] px-3 py-2 sm:px-4">
      {/* Left: Back + Logo + Editable Project Name */}
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onBack}
          title="Back to Dashboard"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111820] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/50 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Studio</span>
        </button>

        <div className="flex items-center gap-2">
          <img
            src="/logo.webp"
            alt="Signature Studio"
            className="h-6 w-6 rounded-md object-contain"
          />
          <input
            type="text"
            value={projectName}
            onChange={(e) => onChangeProjectName(e.target.value)}
            aria-label="Project Name"
            className="w-32 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs font-bold text-white outline-none transition hover:border-slate-700 focus:border-cyan-500 focus:bg-[#111820] sm:w-48 sm:text-sm"
          />
        </div>

        {saveStatus === 'saved' && (
          <span className="hidden items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 md:inline-flex">
            <CheckCircle2 className="h-3 w-3" />
            Saved
          </span>
        )}
      </div>

      {/* Center: Undo / Redo */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={!canUndo}
          onClick={onUndo}
          title="Undo (Ctrl+Z)"
          className="rounded-lg border border-slate-800 bg-[#111820] p-1.5 text-slate-300 transition hover:border-slate-600 hover:text-white disabled:opacity-35"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={!canRedo}
          onClick={onRedo}
          title="Redo (Ctrl+Y)"
          className="rounded-lg border border-slate-800 bg-[#111820] p-1.5 text-slate-300 transition hover:border-slate-600 hover:text-white disabled:opacity-35"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Right: Projects, Save, Preview, Settings, Export */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenProjects}
          title="Manage Projects"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111820] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/50 hover:text-white"
        >
          <FolderOpen className="h-3.5 w-3.5 text-cyan-400" />
          <span className="hidden md:inline">Projects</span>
        </button>

        <button
          type="button"
          onClick={onSaveProject}
          title="Save Project (Ctrl+S)"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111820] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/50 hover:text-white"
        >
          <Save className="h-3.5 w-3.5 text-emerald-400" />
          <span className="hidden md:inline">Save</span>
        </button>

        <button
          type="button"
          onClick={onTogglePreviewOnly}
          title="Toggle Clean Preview"
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
            isPreviewOnly
              ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
              : 'border-slate-800 bg-[#111820] text-slate-200 hover:border-cyan-500/50'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Preview</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Canvas & Project Settings"
          className="rounded-lg border border-slate-800 bg-[#111820] p-1.5 text-slate-300 transition hover:border-cyan-500/50 hover:text-white"
        >
          <Settings className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:brightness-110"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export</span>
        </button>
      </div>
    </div>
  )
}