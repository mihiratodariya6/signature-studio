import React, { useEffect, useRef, useState } from 'react'
import {
  Clock,
  Copy,
  Download,
  FolderOpen,
  Layers,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type { TypographyProject } from '../../types/typography'
import {
  deleteProjectFromDb,
  duplicateProjectInDb,
  exportProjectToJsonFile,
  importProjectFromJsonFile,
  listProjectsFromDb,
  loadProjectFromDb,
  type ProjectSummary,
} from '../../services/typography/projectService'

interface ProjectManagerModalProps {
  isOpen: boolean
  currentProject: TypographyProject
  onClose: () => void
  onCreateNewProject: () => void
  onLoadProject: (project: TypographyProject) => void
}

export const ProjectManagerModal: React.FC<ProjectManagerModalProps> = ({
  isOpen,
  currentProject,
  onClose,
  onCreateNewProject,
  onLoadProject,
}) => {
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [loading, setLoading] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const jsonInputRef = useRef<HTMLInputElement>(null)

  const refreshList = async () => {
    setLoading(true)
    try {
      const list = await listProjectsFromDb()
      setProjects(list)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      setStatusMsg(null)
      setErrorMsg(null)
      void refreshList()
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleOpen = async (id: string) => {
    setErrorMsg(null)
    const loaded = await loadProjectFromDb(id)
    if (!loaded) {
      setErrorMsg('Could not load this project from local storage.')
      return
    }
    onLoadProject(loaded)
    onClose()
  }

  const handleDuplicate = async (id: string) => {
    setErrorMsg(null)
    const copy = await duplicateProjectInDb(id)
    if (copy) {
      setStatusMsg(`Duplicated "${copy.name}".`)
      await refreshList()
    }
  }

  const handleDelete = async (id: string, name: string) => {
    await deleteProjectFromDb(id)
    setStatusMsg(`Deleted "${name}".`)
    await refreshList()
  }

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const imported = await importProjectFromJsonFile(file)
      await refreshList()
      onLoadProject(imported)
      onClose()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to import project JSON.')
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-800 bg-[#0D131A] text-xs shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#0A0F14] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-cyan-400" />
            <div>
              <h3 className="text-sm font-extrabold text-white">Typography Projects</h3>
              <p className="text-[10px] text-slate-400">
                Saved locally in IndexedDB · Private on your device
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 bg-[#0B1016] px-5 py-3">
          <button
            type="button"
            onClick={() => {
              onCreateNewProject()
              onClose()
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-1.5 font-extrabold text-slate-950 transition hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" />
            New Project
          </button>

          <button
            type="button"
            onClick={() => {
              exportProjectToJsonFile(currentProject)
              setStatusMsg(`Exported "${currentProject.name}" as JSON backup.`)
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111820] px-3 py-1.5 font-bold text-slate-200 hover:border-cyan-400"
          >
            <Download className="h-3.5 w-3.5 text-emerald-400" />
            Export Current JSON
          </button>

          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111820] px-3 py-1.5 font-bold text-slate-200 hover:border-cyan-400"
          >
            <Upload className="h-3.5 w-3.5 text-cyan-400" />
            Import JSON
          </button>

          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleImportJson}
          />
        </div>

        {/* Notices */}
        {(statusMsg || errorMsg) && (
          <div className="px-5 pt-3">
            {statusMsg && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-[11px] font-semibold text-emerald-300">
                {statusMsg}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-[11px] font-semibold text-red-300">
                {errorMsg}
              </div>
            )}
          </div>
        )}

        {/* Saved Projects List */}
        <div className="max-h-[52vh] space-y-2 overflow-y-auto p-5">
          {loading ? (
            <p className="py-6 text-center text-slate-400">Loading saved projects...</p>
          ) : projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#0A0F14] p-6 text-center text-slate-400">
              No saved projects yet. Click <strong className="text-white">Save</strong> in the top
              toolbar or edit your canvas to auto-save here.
            </div>
          ) : (
            projects.map((item) => {
              const isActive = item.id === currentProject.id
              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 transition ${
                    isActive
                      ? 'border-cyan-400/70 bg-cyan-500/10'
                      : 'border-slate-800 bg-[#0A0F14] hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpen(item.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs font-extrabold text-white">
                        {item.name}
                      </span>
                      {isActive && (
                        <span className="rounded-full bg-cyan-400/20 px-2 py-0.5 text-[9px] font-bold text-cyan-200">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-[10px] text-slate-400">
                      <span className="font-mono text-cyan-300">
                        {item.aspectRatio} ({item.width}×{item.height})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Layers className="h-3 w-3" />
                        {item.layerCount} layers
                      </span>
                      <span>{item.duration}s</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(item.updatedAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpen(item.id)}
                      className="rounded-lg border border-slate-700 bg-[#111820] px-2.5 py-1 text-[10px] font-bold text-white hover:border-cyan-400"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      title="Duplicate Project"
                      onClick={() => handleDuplicate(item.id)}
                      className="rounded-lg border border-slate-700 bg-[#111820] p-1.5 text-slate-300 hover:border-cyan-400 hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {!isActive && (
                      <button
                        type="button"
                        title="Delete Project"
                        onClick={() => handleDelete(item.id, item.name)}
                        className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}