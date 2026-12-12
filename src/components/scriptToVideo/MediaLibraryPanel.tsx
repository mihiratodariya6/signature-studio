import React, { useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react'
import type {
  ProjectMediaAsset,
  S2VMediaAssetKind,
  ScriptScene,
} from '../../types/scriptToVideo'
import { formatFileSize } from '../../services/scriptToVideo/mediaLibraryService'

interface MediaLibraryPanelProps {
  mediaLibrary: ProjectMediaAsset[]
  scenes: ScriptScene[]
  selectedSceneId: string | null
  onSelectScene: (id: string) => void
  onUploadMediaFiles: (files: FileList, kind: S2VMediaAssetKind) => Promise<void>
  onReplaceMediaFile: (assetId: string, file: File) => Promise<void>
  onDeleteMediaAsset: (assetId: string) => Promise<void>
  onAssignMediaToScene: (sceneId: string, assetId: string | null) => void
}

const ASSET_KINDS: Array<{
  id: S2VMediaAssetKind
  label: string
  accept: string
  Icon: typeof ImageIcon
}> = [
  { id: 'image', label: 'Image', accept: 'image/*', Icon: ImageIcon },
  { id: 'video', label: 'Video Clip', accept: 'video/*', Icon: Video },
  { id: 'background-video', label: 'BG Video', accept: 'video/*', Icon: Film },
  { id: 'logo', label: 'Logo', accept: 'image/*', Icon: Sparkles },
  { id: 'overlay', label: 'Overlay', accept: 'image/*,video/*', Icon: Layers },
]

export const MediaLibraryPanel: React.FC<MediaLibraryPanelProps> = ({
  mediaLibrary,
  scenes,
  selectedSceneId,
  onSelectScene,
  onUploadMediaFiles,
  onReplaceMediaFile,
  onDeleteMediaAsset,
  onAssignMediaToScene,
}) => {
  const [filterKind, setFilterKind] = useState<S2VMediaAssetKind | 'all'>('all')
  const [query, setQuery] = useState('')
  const [uploading, setUploading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [previewAsset, setPreviewAsset] = useState<ProjectMediaAsset | null>(null)

  const uploadInputRef = useRef<HTMLInputElement>(null)
  const replaceInputRef = useRef<HTMLInputElement>(null)
  const pendingKindRef = useRef<S2VMediaAssetKind>('image')
  const replaceTargetIdRef = useRef<string | null>(null)

  const activeScene =
    scenes.find((s) => s.id === selectedSceneId) ?? scenes[0] ?? null

  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase()
    return mediaLibrary.filter((a) => {
      const kindOk = filterKind === 'all' || a.kind === filterKind
      const qOk = !q || a.name.toLowerCase().includes(q) || a.kind.toLowerCase().includes(q)
      return kindOk && qOk
    })
  }, [mediaLibrary, filterKind, query])

  const triggerUpload = (kind: S2VMediaAssetKind, accept: string) => {
    pendingKindRef.current = kind
    if (uploadInputRef.current) {
      uploadInputRef.current.accept = accept
      uploadInputRef.current.click()
    }
  }

  const handleUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || !files.length) return
    setErrorMsg(null)
    setUploading(true)
    try {
      await onUploadMediaFiles(files, pendingKindRef.current)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to store uploaded media.')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleReplaceChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    const targetId = replaceTargetIdRef.current
    e.target.value = ''
    if (!file || !targetId) return
    setErrorMsg(null)
    setUploading(true)
    try {
      await onReplaceMediaFile(targetId, file)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not replace media file.')
    } finally {
      setUploading(false)
    }
  }

  const usageCountFor = (assetId: string) =>
    scenes.filter((s) => s.mediaAssetId === assetId).length

  return (
    <div className="grid gap-5 text-xs lg:grid-cols-12">
      <input
        ref={uploadInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleUploadChange}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={handleReplaceChange}
      />

      {/* LEFT COLUMN: Scene Assignment Target & Keyword Guide */}
      <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4 lg:col-span-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
            Assign Visuals to Scenes
          </h3>
          <span className="font-mono text-[10px] text-slate-400">
            {scenes.filter((s) => s.mediaAssetId).length}/{scenes.length} assigned
          </span>
        </div>

        <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1">
          {scenes.map((scene, idx) => {
            const isSelected = activeScene?.id === scene.id
            const assignedAsset = scene.mediaAssetId
              ? mediaLibrary.find((a) => a.id === scene.mediaAssetId) ?? null
              : null

            return (
              <div
                key={scene.id}
                onClick={() => onSelectScene(scene.id)}
                className={`cursor-pointer rounded-xl border p-2.5 transition ${
                  isSelected
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-slate-800 bg-[#080C10] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] font-bold text-white">
                    #{idx + 1} · {scene.title}
                  </span>
                  {assignedAsset ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      Assigned
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-slate-800 px-2 py-0.5 text-[9px] text-slate-400">
                      Gradient BG
                    </span>
                  )}
                </div>

                <p className="mt-1 line-clamp-2 text-[10px] text-slate-400">
                  {scene.narrationText}
                </p>

                {/* Suggested Visual Keywords */}
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  <Tag className="h-3 w-3 text-cyan-400" />
                  {scene.keywords.slice(0, 4).map((kw) => (
                    <span
                      key={kw}
                      className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[9px] font-semibold text-cyan-200"
                    >
                      {kw}
                    </span>
                  ))}
                </div>

                {assignedAsset && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0B1015] px-2 py-1 text-[10px]">
                    <span className="truncate text-emerald-200">{assignedAsset.name}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onAssignMediaToScene(scene.id, null)
                      }}
                      className="shrink-0 text-red-400 hover:text-red-300"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <p className="rounded-xl border border-slate-800/80 bg-[#080C10] p-2.5 text-[10px] leading-relaxed text-slate-400">
          Select a scene on the left, then click <strong className="text-cyan-300">Assign</strong>{' '}
          on any uploaded image or video on the right. You can reuse the same asset across multiple
          scenes. All uploads stay private in your browser&apos;s IndexedDB.
        </p>
      </div>

      {/* RIGHT COLUMN: Upload Controls & Media Grid */}
      <div className="space-y-4 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4 lg:col-span-8">
        {/* Upload Category Buttons */}
        <div className="space-y-2">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Upload Your Own Visual Assets (Stored Locally)
          </span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {ASSET_KINDS.map(({ id, label, accept, Icon }) => (
              <button
                key={id}
                type="button"
                disabled={uploading}
                onClick={() => triggerUpload(id, accept)}
                className="flex flex-col items-center gap-1.5 rounded-xl border border-dashed border-cyan-500/40 bg-cyan-500/10 py-2.5 text-[11px] font-bold text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-40"
              >
                <Icon className="h-4 w-4" />
                <span>+ {label}</span>
              </button>
            ))}
          </div>
        </div>

        {uploading && (
          <div className="flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-cyan-200">
            <Loader2 className="h-4 w-4 animate-spin" />
            Saving media locally into IndexedDB...
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center justify-between rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-red-300">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setFilterKind('all')}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                filterKind === 'all'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'border border-slate-800 bg-[#080C10] text-slate-400 hover:text-white'
              }`}
            >
              All ({mediaLibrary.length})
            </button>
            {ASSET_KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setFilterKind(k.id)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                  filterKind === k.id
                    ? 'bg-cyan-400 text-slate-950'
                    : 'border border-slate-800 bg-[#080C10] text-slate-400 hover:text-white'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-52">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search uploaded files..."
              className="w-full rounded-lg border border-slate-800 bg-[#080C10] py-1.5 pl-8 pr-2.5 text-[11px] text-white outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        {/* Media Assets Grid */}
        {filteredAssets.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-[#080C10] p-10 text-center text-slate-400">
            <Upload className="mx-auto h-8 w-8 text-slate-600" />
            <p className="mt-2 font-bold text-slate-200">No media files in this category yet</p>
            <p className="mt-1 text-[11px]">
              Upload your own photos, video clips, logos, or overlays using the buttons above.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredAssets.map((asset) => {
              const isVideo = asset.mimeType.startsWith('video/')
              const isAssignedHere = activeScene?.mediaAssetId === asset.id
              const usedCount = usageCountFor(asset.id)

              return (
                <div
                  key={asset.id}
                  className={`overflow-hidden rounded-xl border bg-[#080C10] transition ${
                    isAssignedHere ? 'border-emerald-400' : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {/* Visual Preview Thumbnail */}
                  <button
                    type="button"
                    onClick={() => setPreviewAsset(asset)}
                    className="relative block aspect-video w-full overflow-hidden bg-black"
                  >
                    {asset.objectUrl ? (
                      isVideo ? (
                        <video
                          src={asset.objectUrl}
                          muted
                          playsInline
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <img
                          src={asset.objectUrl}
                          alt={asset.name}
                          className="h-full w-full object-cover"
                        />
                      )
                    ) : (
                      <div className="flex h-full items-center justify-center text-[10px] text-slate-500">
                        Missing local blob — click Replace
                      </div>
                    )}
                    <span className="absolute left-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-bold uppercase text-cyan-300">
                      {asset.kind}
                    </span>
                    {usedCount > 0 && (
                      <span className="absolute right-1.5 top-1.5 rounded bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-extrabold text-slate-950">
                        Used ×{usedCount}
                      </span>
                    )}
                  </button>

                  {/* Meta & Actions */}
                  <div className="space-y-2 p-2.5">
                    <div>
                      <span className="block truncate text-[11px] font-bold text-white">
                        {asset.name}
                      </span>
                      <span className="block text-[9px] text-slate-400">
                        {formatFileSize(asset.sizeBytes)}
                        {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ''}
                        {asset.durationSec ? ` · ${asset.durationSec}s` : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {activeScene && (
                        <button
                          type="button"
                          onClick={() =>
                            onAssignMediaToScene(
                              activeScene.id,
                              isAssignedHere ? null : asset.id
                            )
                          }
                          className={`flex-1 rounded-lg py-1.5 text-[10px] font-extrabold transition ${
                            isAssignedHere
                              ? 'border border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                              : 'bg-cyan-400 text-slate-950 hover:brightness-110'
                          }`}
                        >
                          {isAssignedHere
                            ? `Assigned to #${activeScene.order}`
                            : `Assign to Scene #${activeScene.order}`}
                        </button>
                      )}

                      <button
                        type="button"
                        title="Replace File"
                        onClick={() => {
                          replaceTargetIdRef.current = asset.id
                          replaceInputRef.current?.click()
                        }}
                        className="rounded-lg border border-slate-700 bg-[#111820] p-1.5 text-slate-300 hover:border-cyan-400 hover:text-white"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        title="Delete Asset"
                        onClick={() => void onDeleteMediaAsset(asset.id)}
                        className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Media Preview Modal */}
      {previewAsset && (
        <div
          onClick={() => setPreviewAsset(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-800 bg-[#0D131A] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <span className="truncate text-xs font-extrabold text-white">
                {previewAsset.name}
              </span>
              <button
                type="button"
                onClick={() => setPreviewAsset(null)}
                className="rounded p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex max-h-[70vh] items-center justify-center bg-black p-3">
              {previewAsset.objectUrl &&
                (previewAsset.mimeType.startsWith('video/') ? (
                  <video
                    src={previewAsset.objectUrl}
                    controls
                    autoPlay
                    className="max-h-[64vh] max-w-full rounded-lg"
                  />
                ) : (
                  <img
                    src={previewAsset.objectUrl}
                    alt={previewAsset.name}
                    className="max-h-[64vh] max-w-full rounded-lg object-contain"
                  />
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}