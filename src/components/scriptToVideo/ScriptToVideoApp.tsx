import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  Clapperboard,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Mic,
  Music,
  Play,
  Redo2,
  Save,
  Sparkles,
  Undo2,
} from 'lucide-react'
import {
  S2V_ASPECT_DIMENSIONS,
  S2V_CATEGORIES,
  type ProjectMediaAsset,
  type S2VAspectRatio,
  type S2VAudioCategory,
  type S2VAudioTrack,
  type S2VCategory,
  type S2VExportSettings,
  type S2VLanguage,
  type S2VMediaAssetKind,
  type S2VProjectSummary,
  type S2VSubtitleCue,
  type S2VSubtitleStyle,
  type S2VTextOverlay,
  type ScriptScene,
  type ScriptToVideoProject,
} from '../../types/scriptToVideo'
import {
  createBlankScene,
  duplicateSceneItem,
  getTotalScenesDuration,
  mergeTwoScenes,
  normalizeSceneOrder,
  parseScriptIntoScenesLocal,
  reorderScenesList,
  splitSceneItem,
} from '../../services/scriptToVideo/scriptParserService'
import {
  createNewS2VProject,
  deleteS2VProject,
  duplicateS2VProject,
  exportS2VProjectJson,
  importS2VProjectJson,
  listS2VProjects,
  loadS2VProject,
  saveS2VProject,
} from '../../services/scriptToVideo/s2vProjectService'
import {
  createAudioTrackFromBlob,
  createMediaAssetFromFile,
  deleteBlobFromMediaDb,
  hydrateProjectBlobs,
  replaceMediaAssetFile,
  revokeProjectObjectUrls,
} from '../../services/scriptToVideo/mediaLibraryService'
import { generateSubtitlesFromScenes } from '../../services/scriptToVideo/subtitleService'
import {
  applyVideoTemplateToProject,
  type S2VVideoTemplate,
} from '../../services/scriptToVideo/s2vTemplateService'
import { ScriptToVideoDashboard } from './ScriptToVideoDashboard'
import { ScriptInputStudio } from './ScriptInputStudio'
import { SceneBreakdownPanel } from './SceneBreakdownPanel'
import { MediaLibraryPanel } from './MediaLibraryPanel'
import { VoiceoverPanel } from './VoiceoverPanel'
import { AudioMusicPanel } from './AudioMusicPanel'
import { S2VWorkspace } from './S2VWorkspace'
import { S2VPreviewModal } from './S2VPreviewModal'
import { S2VExportModal } from './S2VExportModal'
import { AIVisualAssistantPanel } from './AIVisualAssistantPanel'

interface ScriptToVideoAppProps {
  onBack: () => void
}

type StudioStageTab = 'script' | 'scenes' | 'media' | 'voiceover' | 'audio' | 'editor' | 'ai'

function getSceneStartTime(scenes: ScriptScene[], sceneId: string | null): number {
  if (!sceneId) return 0
  let acc = 0
  for (const s of scenes) {
    if (s.id === sceneId) return Number(acc.toFixed(2))
    acc += Math.max(0.5, s.durationSec)
  }
  return 0
}

export const ScriptToVideoApp: React.FC<ScriptToVideoAppProps> = ({ onBack }) => {
  const [view, setView] = useState<'dashboard' | 'editor'>('dashboard')
  const [projects, setProjects] = useState<S2VProjectSummary[]>([])
  const [loadingProjects, setLoadingProjects] = useState(true)

  const [defaultLanguage, setDefaultLanguage] = useState<S2VLanguage>('en-IN')
  const [defaultAspectRatio, setDefaultAspectRatio] = useState<S2VAspectRatio>('9:16')
  const [defaultCategory, setDefaultCategory] = useState<S2VCategory>('instagram-reels')

  const [history, setHistory] = useState<{
    past: ScriptToVideoProject[]
    present: ScriptToVideoProject | null
    future: ScriptToVideoProject[]
  }>({
    past: [],
    present: null,
    future: [],
  })

  const [activeTab, setActiveTab] = useState<StudioStageTab>('script')
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved'>('idle')
  const [showPreviewModal, setShowPreviewModal] = useState(false)
  const [showExportModal, setShowExportModal] = useState(false)

  const activeProject = history.present
  const lastActiveProjectRef = useRef<ScriptToVideoProject | null>(null)

  useEffect(() => {
    lastActiveProjectRef.current = activeProject
  }, [activeProject])

  useEffect(() => {
    return () => {
      revokeProjectObjectUrls(lastActiveProjectRef.current)
    }
  }, [])

  const refreshProjectList = useCallback(async () => {
    setLoadingProjects(true)
    try {
      const list = await listS2VProjects()
      setProjects(list)
    } finally {
      setLoadingProjects(false)
    }
  }, [])

  useEffect(() => {
    void refreshProjectList()
  }, [refreshProjectList])

  const commitProject = useCallback(
    (updater: (prev: ScriptToVideoProject) => ScriptToVideoProject) => {
      setHistory((h) => {
        if (!h.present) return h
        const next = { ...updater(h.present), updatedAt: Date.now() }
        return {
          past: [...h.past.slice(-39), h.present],
          present: next,
          future: [],
        }
      })
      setSaveStatus('idle')
    },
    []
  )

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (!h.past.length || !h.present) return h
      const previous = h.past[h.past.length - 1]
      return {
        past: h.past.slice(0, -1),
        present: previous,
        future: [h.present, ...h.future.slice(0, 39)],
      }
    })
  }, [])

  const handleRedo = useCallback(() => {
    setHistory((h) => {
      if (!h.future.length || !h.present) return h
      const next = h.future[0]
      return {
        past: [...h.past.slice(-39), h.present],
        present: next,
        future: h.future.slice(1),
      }
    })
  }, [])

  const handleManualSave = useCallback(async () => {
    if (!activeProject) return
    await saveS2VProject(activeProject)
    setSaveStatus('saved')
    void refreshProjectList()
  }, [activeProject, refreshProjectList])

  useEffect(() => {
    if (!activeProject) return
    const timer = window.setTimeout(() => {
      void saveS2VProject(activeProject).then(() => {
        setSaveStatus('saved')
      })
    }, 850)
    return () => window.clearTimeout(timer)
  }, [activeProject])

  useEffect(() => {
    if (view !== 'editor') return
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) handleRedo()
        else handleUndo()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        handleRedo()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void handleManualSave()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [view, handleUndo, handleRedo, handleManualSave])

  const openEditorWithProject = async (
    proj: ScriptToVideoProject,
    initialTab: StudioStageTab
  ) => {
    if (lastActiveProjectRef.current && lastActiveProjectRef.current.id !== proj.id) {
      revokeProjectObjectUrls(lastActiveProjectRef.current)
    }
    const hydrated = await hydrateProjectBlobs(proj)
    setHistory({ past: [], present: hydrated, future: [] })
    setSelectedSceneId(hydrated.scenes[0]?.id ?? null)
    setActiveTab(initialTab)
    setSaveStatus('saved')
    setView('editor')
  }

  const handleCreateNew = async (opts?: {
    name?: string
    category?: S2VCategory
    aspectRatio?: S2VAspectRatio
    scriptText?: string
  }) => {
    const created = createNewS2VProject({
      name: opts?.name,
      language: defaultLanguage,
      category: opts?.category ?? defaultCategory,
      aspectRatio: opts?.aspectRatio ?? defaultAspectRatio,
      scriptText: opts?.scriptText,
      autoGenerateScenes: Boolean(opts?.scriptText),
    })
    await saveS2VProject(created)
    void refreshProjectList()
    await openEditorWithProject(created, opts?.scriptText ? 'scenes' : 'script')
  }

  const handleOpenProject = async (id: string) => {
    const loaded = await loadS2VProject(id)
    if (!loaded) return
    await openEditorWithProject(loaded, loaded.scenes.length > 0 ? 'editor' : 'script')
  }

  const handleDuplicateProject = async (id: string) => {
    await duplicateS2VProject(id)
    void refreshProjectList()
  }

  const handleDeleteProject = async (id: string) => {
    await deleteS2VProject(id)
    void refreshProjectList()
  }

  const handleImportProjectJson = async (file: File) => {
    const imported = await importS2VProjectJson(file)
    void refreshProjectList()
    await openEditorWithProject(imported, imported.scenes.length > 0 ? 'editor' : 'script')
  }

  const totalDuration = useMemo(
    () => (activeProject ? getTotalScenesDuration(activeProject.scenes) : 0),
    [activeProject]
  )

  if (view === 'dashboard' || !activeProject) {
    return (
      <ScriptToVideoDashboard
        projects={projects}
        loading={loadingProjects}
        defaultLanguage={defaultLanguage}
        defaultAspectRatio={defaultAspectRatio}
        defaultCategory={defaultCategory}
        onChangeDefaults={(patch) => {
          if (patch.language) setDefaultLanguage(patch.language)
          if (patch.aspectRatio) setDefaultAspectRatio(patch.aspectRatio)
          if (patch.category) setDefaultCategory(patch.category)
        }}
        onBackToMainDashboard={onBack}
        onCreateNew={(opts) => void handleCreateNew(opts)}
        onOpenProject={(id) => void handleOpenProject(id)}
        onDuplicateProject={(id) => void handleDuplicateProject(id)}
        onDeleteProject={(id) => void handleDeleteProject(id)}
        onImportProjectJson={handleImportProjectJson}
      />
    )
  }

  const voiceoverTracks = activeProject.audioTracks.filter((t) => t.role === 'voiceover')
  const musicAndSfxCount = activeProject.audioTracks.length - voiceoverTracks.length
  const categoryMeta =
    S2V_CATEGORIES.find((c) => c.id === activeProject.category) ?? S2V_CATEGORIES[0]

  const handleGenerateScenes = () => {
    const generated = parseScriptIntoScenesLocal(
      activeProject.scriptText,
      activeProject.language,
      activeProject.category
    )
    const generatedSubs = generateSubtitlesFromScenes(generated, activeProject.audioTracks)
    commitProject((prev) => ({
      ...prev,
      status: generated.length > 0 ? 'scenes-ready' : 'draft',
      scenes: generated,
      subtitles: prev.subtitles.length > 0 ? prev.subtitles : generatedSubs,
    }))
    setSelectedSceneId(generated[0]?.id ?? null)
    setActiveTab('scenes')
  }

  const handleUpdateScene = (id: string, patch: Partial<ScriptScene>) => {
    commitProject((prev) => ({
      ...prev,
      status: prev.status === 'draft' ? 'editing' : prev.status,
      scenes: prev.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }))
  }

  const handleBatchUpdateScenes = (updater: (scenes: ScriptScene[]) => ScriptScene[]) => {
    commitProject((prev) => ({
      ...prev,
      status: prev.status === 'draft' ? 'editing' : prev.status,
      scenes: updater(prev.scenes),
    }))
  }

  const handleAddScene = () => {
    const created = createBlankScene(activeProject.scenes.length + 1, activeProject.category)
    commitProject((p) => ({ ...p, scenes: [...p.scenes, created] }))
    setSelectedSceneId(created.id)
  }

  const handleSplitScene = (id: string) => {
    const idx = activeProject.scenes.findIndex((s) => s.id === id)
    if (idx === -1) return
    const [left, right] = splitSceneItem(activeProject.scenes[idx], activeProject.language)
    const next = [...activeProject.scenes]
    next.splice(idx, 1, left, right)
    commitProject((p) => ({ ...p, scenes: normalizeSceneOrder(next) }))
    setSelectedSceneId(right.id)
  }

  // Media Library Handlers
  const handleUploadMediaFiles = async (files: FileList, kind: S2VMediaAssetKind) => {
    const uploaded: ProjectMediaAsset[] = []
    for (const file of Array.from(files)) {
      const asset = await createMediaAssetFromFile(file, kind)
      uploaded.push(asset)
    }
    if (!uploaded.length) return
    commitProject((prev) => ({
      ...prev,
      status: prev.status === 'draft' ? 'editing' : prev.status,
      mediaLibrary: [...uploaded, ...prev.mediaLibrary],
    }))
  }

  const handleReplaceMediaFile = async (assetId: string, file: File) => {
    const existing = activeProject.mediaLibrary.find((a) => a.id === assetId)
    if (!existing) return
    const updated = await replaceMediaAssetFile(existing, file)
    commitProject((prev) => ({
      ...prev,
      mediaLibrary: prev.mediaLibrary.map((a) => (a.id === assetId ? updated : a)),
    }))
  }

  const handleDeleteMediaAsset = async (assetId: string) => {
    const existing = activeProject.mediaLibrary.find((a) => a.id === assetId)
    if (existing) {
      if (existing.objectUrl && existing.objectUrl.startsWith('blob:')) {
        URL.revokeObjectURL(existing.objectUrl)
      }
      await deleteBlobFromMediaDb(existing.blobKey)
    }
    commitProject((prev) => ({
      ...prev,
      mediaLibrary: prev.mediaLibrary.filter((a) => a.id !== assetId),
      scenes: prev.scenes.map((s) =>
        s.mediaAssetId === assetId ? { ...s, mediaAssetId: null } : s
      ),
    }))
  }

  const handleAssignMediaToScene = (sceneId: string, assetId: string | null) => {
    commitProject((prev) => ({
      ...prev,
      status: 'editing',
      scenes: prev.scenes.map((s) => (s.id === sceneId ? { ...s, mediaAssetId: assetId } : s)),
    }))
  }

  // Voiceover & Audio Handlers
  const handleUploadVoiceover = async (file: File, sceneId: string | null) => {
    const startAt = getSceneStartTime(activeProject.scenes, sceneId)
    const track = await createAudioTrackFromBlob(
      file,
      file.name,
      'voiceover',
      'voiceover',
      startAt,
      sceneId
    )
    commitProject((prev) => ({
      ...prev,
      status: 'editing',
      audioTracks: [...prev.audioTracks, track],
      scenes: sceneId
        ? prev.scenes.map((s) => (s.id === sceneId ? { ...s, voiceoverTrackId: track.id } : s))
        : prev.scenes,
    }))
  }

  const handleRecordVoiceoverComplete = async (
    blob: Blob,
    name: string,
    sceneId: string | null
  ) => {
    const startAt = getSceneStartTime(activeProject.scenes, sceneId)
    const track = await createAudioTrackFromBlob(
      blob,
      name,
      'voiceover',
      'voiceover',
      startAt,
      sceneId
    )
    commitProject((prev) => ({
      ...prev,
      status: 'editing',
      audioTracks: [...prev.audioTracks, track],
      scenes: sceneId
        ? prev.scenes.map((s) => (s.id === sceneId ? { ...s, voiceoverTrackId: track.id } : s))
        : prev.scenes,
    }))
  }

  const handleUploadMusic = async (file: File) => {
    const track = await createAudioTrackFromBlob(file, file.name, 'music', 'music', 0, null)
    commitProject((prev) => ({
      ...prev,
      status: 'editing',
      audioTracks: [...prev.audioTracks, track],
    }))
  }

  const handleUploadSfx = async (file: File, category: S2VAudioCategory) => {
    const startAt = getSceneStartTime(activeProject.scenes, selectedSceneId)
    const track = await createAudioTrackFromBlob(file, file.name, 'sfx', category, startAt, null)
    commitProject((prev) => ({
      ...prev,
      status: 'editing',
      audioTracks: [...prev.audioTracks, track],
    }))
  }

  const handleUpdateAudioTrack = (id: string, patch: Partial<S2VAudioTrack>) => {
    commitProject((prev) => ({
      ...prev,
      audioTracks: prev.audioTracks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }))
  }

  const handleSplitAudioTrack = (id: string, splitTime: number) => {
    const clip = activeProject.audioTracks.find((t) => t.id === id)
    if (!clip || clip.locked) return
    const clipDur = Math.max(0.1, clip.trimEnd - clip.trimStart)
    const clipEnd = clip.startTime + clipDur
    if (splitTime <= clip.startTime + 0.15 || splitTime >= clipEnd - 0.15) return

    const offset = splitTime - clip.startTime
    const splitSource = Number((clip.trimStart + offset).toFixed(2))
    const ratio = offset / clipDur
    const peakIdx = Math.max(
      2,
      Math.min(clip.waveformPeaks.length - 2, Math.round(clip.waveformPeaks.length * ratio))
    )

    const left: S2VAudioTrack = {
      ...clip,
      trimEnd: splitSource,
      waveformPeaks: clip.waveformPeaks.slice(0, peakIdx),
    }
    const right: S2VAudioTrack = {
      ...clip,
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `${clip.name} (2)`,
      startTime: Number(splitTime.toFixed(2)),
      trimStart: splitSource,
      sceneId: null,
      waveformPeaks: clip.waveformPeaks.slice(peakIdx),
    }

    commitProject((prev) => ({
      ...prev,
      audioTracks: prev.audioTracks.flatMap((t) => (t.id === id ? [left, right] : [t])),
    }))
  }

  const handleDeleteAudioTrack = async (id: string) => {
    const existing = activeProject.audioTracks.find((t) => t.id === id)
    const stillUsedBySplit = existing
      ? activeProject.audioTracks.some((t) => t.id !== id && t.blobKey === existing.blobKey)
      : false

    if (existing && !stillUsedBySplit) {
      if (existing.objectUrl && existing.objectUrl.startsWith('blob:')) {
        URL.revokeObjectURL(existing.objectUrl)
      }
      await deleteBlobFromMediaDb(existing.blobKey)
    }

    commitProject((prev) => ({
      ...prev,
      audioTracks: prev.audioTracks.filter((t) => t.id !== id),
      scenes: prev.scenes.map((s) =>
        s.voiceoverTrackId === id ? { ...s, voiceoverTrackId: null } : s
      ),
    }))
  }

  const handleAssignVoiceToScene = (
    trackId: string,
    sceneId: string | null,
    syncSceneDuration: boolean
  ) => {
    const track = activeProject.audioTracks.find((t) => t.id === trackId)
    if (!track) return
    const clipDur = Number(Math.max(1, track.trimEnd - track.trimStart).toFixed(1))

    commitProject((prev) => {
      const nextScenes = prev.scenes.map((s) => {
        if (sceneId && s.id === sceneId) {
          return {
            ...s,
            voiceoverTrackId: trackId,
            durationSec: syncSceneDuration ? Math.min(30, clipDur) : s.durationSec,
          }
        }
        if (s.voiceoverTrackId === trackId && s.id !== sceneId) {
          return { ...s, voiceoverTrackId: null }
        }
        return s
      })

      const alignedStart = sceneId ? getSceneStartTime(nextScenes, sceneId) : track.startTime

      return {
        ...prev,
        scenes: nextScenes,
        audioTracks: prev.audioTracks.map((t) =>
          t.id === trackId ? { ...t, sceneId, startTime: alignedStart } : t
        ),
      }
    })
  }

  // Text Overlays, Subtitles, Templates & Export Settings Handlers
  const handleAddTextOverlay = (atTime: number) => {
    const start = Number(Math.max(0, Math.min(totalDuration - 0.5, atTime)).toFixed(2))
    const end = Number(Math.min(totalDuration, start + 3).toFixed(2))
    const newOv: S2VTextOverlay = {
      id: `ov-${Date.now()}`,
      name: `Text Overlay ${activeProject.textOverlays.length + 1}`,
      text: 'YOUR TITLE HERE',
      startTime: start,
      endTime: Math.max(start + 0.5, end),
      x: 50,
      y: 20,
      fontSize: 48,
      fontFamily: "'Montserrat', 'Noto Sans Gujarati', 'Noto Sans Devanagari', sans-serif",
      fontWeight: 800,
      color: '#FFFFFF',
      bgColor: '#000000',
      bgOpacity: 0.55,
      opacity: 1,
      scale: 1,
      animation: 'pop',
      visible: true,
      locked: false,
    }
    commitProject((prev) => ({
      ...prev,
      status: 'editing',
      textOverlays: [...prev.textOverlays, newOv],
    }))
  }

  const handleUpdateTextOverlay = (id: string, patch: Partial<S2VTextOverlay>) => {
    commitProject((prev) => ({
      ...prev,
      textOverlays: prev.textOverlays.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    }))
  }

  const handleDeleteTextOverlay = (id: string) => {
    commitProject((prev) => ({
      ...prev,
      textOverlays: prev.textOverlays.filter((o) => o.id !== id),
    }))
  }

  const handleGenerateSubtitles = () => {
    const cues = generateSubtitlesFromScenes(activeProject.scenes, activeProject.audioTracks)
    commitProject((prev) => ({
      ...prev,
      subtitles: cues,
      subtitleStyle: { ...prev.subtitleStyle, enabled: true },
    }))
  }

  const handleReplaceSubtitles = (cues: S2VSubtitleCue[]) => {
    commitProject((prev) => ({ ...prev, subtitles: cues }))
  }

  const handleUpdateSubtitleCue = (id: string, patch: Partial<S2VSubtitleCue>) => {
    commitProject((prev) => ({
      ...prev,
      subtitles: prev.subtitles.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }))
  }

  const handleAddSubtitleCue = (atTime: number) => {
    const s = Number(Math.max(0, Math.min(totalDuration - 0.5, atTime)).toFixed(2))
    const newCue: S2VSubtitleCue = {
      id: `sub-${Date.now()}`,
      startTime: s,
      endTime: Number(Math.min(totalDuration, s + 2.5).toFixed(2)),
      text: 'New subtitle line...',
    }
    commitProject((prev) => ({
      ...prev,
      subtitles: [...prev.subtitles, newCue].sort((a, b) => a.startTime - b.startTime),
    }))
  }

  const handleDeleteSubtitleCue = (id: string) => {
    commitProject((prev) => ({
      ...prev,
      subtitles: prev.subtitles.filter((c) => c.id !== id),
    }))
  }

  const handleUpdateSubtitleStyle = (patch: Partial<S2VSubtitleStyle>) => {
    commitProject((prev) => ({
      ...prev,
      subtitleStyle: { ...prev.subtitleStyle, ...patch },
    }))
  }

  const handleApplyTemplate = (template: S2VVideoTemplate) => {
    commitProject((prev) => applyVideoTemplateToProject(prev, template))
  }

  const handleUpdateExportSettings = (patch: Partial<S2VExportSettings>) => {
    commitProject((prev) => ({
      ...prev,
      exportSettings: { ...prev.exportSettings, ...patch },
    }))
  }

  return (
    <div className="flex min-h-[calc(100dvh-61px)] flex-col bg-[#070B0F] text-white">
      {/* Top Studio Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0B1015] px-3 py-2 sm:px-5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              void handleManualSave()
              revokeProjectObjectUrls(activeProject)
              setHistory({ past: [], present: null, future: [] })
              setView('dashboard')
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111820] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/60 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Projects
          </button>

          <input
            type="text"
            value={activeProject.name}
            onChange={(e) => commitProject((p) => ({ ...p, name: e.target.value }))}
            aria-label="Project Name"
            className="w-32 rounded-md border border-transparent bg-transparent px-2 py-1 text-xs font-extrabold text-white outline-none hover:border-slate-700 focus:border-cyan-400 focus:bg-[#111820] sm:w-52 sm:text-sm"
          />

          <span className="hidden rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-300 md:inline-block">
            {activeProject.aspectRatio} · {activeProject.width}×{activeProject.height}
          </span>

          {saveStatus === 'saved' && (
            <span className="hidden items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 xl:inline-flex">
              <CheckCircle2 className="h-3 w-3" />
              Saved
            </span>
          )}
        </div>

        {/* Right Controls: Undo, Redo, Save, JSON, Preview, Export */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!history.past.length}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            className="rounded-lg border border-slate-800 bg-[#111820] p-1.5 text-slate-300 hover:text-white disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!history.future.length}
            onClick={handleRedo}
            title="Redo (Ctrl+Y)"
            className="rounded-lg border border-slate-800 bg-[#111820] p-1.5 text-slate-300 hover:text-white disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void handleManualSave()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#111820] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-emerald-400/60"
          >
            <Save className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Save</span>
          </button>

          <button
            type="button"
            onClick={() => exportS2VProjectJson(activeProject)}
            title="Export Project Backup JSON"
            className="hidden items-center gap-1 rounded-lg border border-slate-800 bg-[#111820] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/60 lg:inline-flex"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" />
            JSON
          </button>

          <button
            type="button"
            disabled={activeProject.scenes.length === 0}
            onClick={() => setShowPreviewModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-35"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Preview</span>
          </button>

          <button
            type="button"
            disabled={activeProject.scenes.length === 0}
            onClick={() => setShowExportModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-cyan-500/15 transition hover:brightness-110 disabled:opacity-35"
          >
            <Film className="h-3.5 w-3.5" />
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* Workflow Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-800/80 bg-[#090D12] px-4 py-2 sm:px-6">
        <button
          type="button"
          onClick={() => setActiveTab('script')}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            activeTab === 'script'
              ? 'bg-cyan-400 text-slate-950'
              : 'border border-slate-800 bg-[#0F151D] text-slate-300 hover:text-white'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          1. Script Input
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('scenes')}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            activeTab === 'scenes'
              ? 'bg-cyan-400 text-slate-950'
              : 'border border-slate-800 bg-[#0F151D] text-slate-300 hover:text-white'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          2. Scenes ({activeProject.scenes.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('media')}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            activeTab === 'media'
              ? 'bg-cyan-400 text-slate-950'
              : 'border border-slate-800 bg-[#0F151D] text-slate-300 hover:text-white'
          }`}
        >
          <ImageIcon className="h-3.5 w-3.5" />
          3. Media ({activeProject.mediaLibrary.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('voiceover')}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            activeTab === 'voiceover'
              ? 'bg-cyan-400 text-slate-950'
              : 'border border-slate-800 bg-[#0F151D] text-slate-300 hover:text-white'
          }`}
        >
          <Mic className="h-3.5 w-3.5" />
          4. Voiceover ({voiceoverTracks.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('audio')}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            activeTab === 'audio'
              ? 'bg-cyan-400 text-slate-950'
              : 'border border-slate-800 bg-[#0F151D] text-slate-300 hover:text-white'
          }`}
        >
          <Music className="h-3.5 w-3.5" />
          5. Music &amp; SFX ({musicAndSfxCount})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('editor')}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition ${
            activeTab === 'editor'
              ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950'
              : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
          }`}
        >
          <Clapperboard className="h-3.5 w-3.5" />
          6. Video Editor &amp; Timeline
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ai')}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            activeTab === 'ai'
              ? 'bg-violet-400 text-slate-950'
              : 'border border-violet-500/40 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          7. AI Assistant
        </button>
      </div>

      {/* Main Content Area */}
      {activeTab === 'editor' ? (
        <S2VWorkspace
          project={activeProject}
          selectedSceneId={selectedSceneId}
          onSelectScene={setSelectedSceneId}
          onUpdateScene={handleUpdateScene}
          onAddScene={handleAddScene}
          onSplitScene={handleSplitScene}
          onAssignMediaToScene={handleAssignMediaToScene}
          onJumpToTab={(tab) => setActiveTab(tab)}
          onAddTextOverlay={handleAddTextOverlay}
          onUpdateTextOverlay={handleUpdateTextOverlay}
          onDeleteTextOverlay={handleDeleteTextOverlay}
          onGenerateSubtitles={handleGenerateSubtitles}
          onReplaceSubtitles={handleReplaceSubtitles}
          onUpdateSubtitleCue={handleUpdateSubtitleCue}
          onAddSubtitleCue={handleAddSubtitleCue}
          onDeleteSubtitleCue={handleDeleteSubtitleCue}
          onUpdateSubtitleStyle={handleUpdateSubtitleStyle}
          onUpdateAudioTrack={handleUpdateAudioTrack}
          onSplitAudioTrack={handleSplitAudioTrack}
          onDeleteAudioTrack={handleDeleteAudioTrack}
          onApplyTemplate={handleApplyTemplate}
        />
      ) : (
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {activeTab === 'script' && (
            <ScriptInputStudio
              project={activeProject}
              onChangeScript={(scriptText) => commitProject((p) => ({ ...p, scriptText }))}
              onChangeLanguage={(language) => commitProject((p) => ({ ...p, language }))}
              onChangeCategory={(category) => {
                const catMeta = S2V_CATEGORIES.find((c) => c.id === category)
                commitProject((p) => ({
                  ...p,
                  category,
                  thumbnailAccent: catMeta ? [...catMeta.colors] : p.thumbnailAccent,
                }))
              }}
              onChangeAspectRatio={(aspectRatio) => {
                const dims = S2V_ASPECT_DIMENSIONS[aspectRatio]
                commitProject((p) => ({
                  ...p,
                  aspectRatio,
                  width: dims.width,
                  height: dims.height,
                }))
              }}
              onGenerateScenes={handleGenerateScenes}
            />
          )}

          {activeTab === 'scenes' && (
            <SceneBreakdownPanel
              scenes={activeProject.scenes}
              selectedSceneId={selectedSceneId}
              onSelectScene={setSelectedSceneId}
              onUpdateScene={handleUpdateScene}
              onAddScene={handleAddScene}
              onDuplicateScene={(id) => {
                const idx = activeProject.scenes.findIndex((s) => s.id === id)
                if (idx === -1) return
                const copy = duplicateSceneItem(
                  activeProject.scenes[idx],
                  activeProject.scenes.length + 1
                )
                const next = [...activeProject.scenes]
                next.splice(idx + 1, 0, copy)
                commitProject((p) => ({ ...p, scenes: normalizeSceneOrder(next) }))
                setSelectedSceneId(copy.id)
              }}
              onDeleteScene={(id) => {
                commitProject((p) => ({
                  ...p,
                  scenes: normalizeSceneOrder(p.scenes.filter((s) => s.id !== id)),
                }))
                if (selectedSceneId === id) setSelectedSceneId(null)
              }}
              onSplitScene={handleSplitScene}
              onMergeWithNext={(index) => {
                if (index < 0 || index >= activeProject.scenes.length - 1) return
                const merged = mergeTwoScenes(
                  activeProject.scenes[index],
                  activeProject.scenes[index + 1]
                )
                const next = [...activeProject.scenes]
                next.splice(index, 2, merged)
                commitProject((p) => ({ ...p, scenes: normalizeSceneOrder(next) }))
                setSelectedSceneId(merged.id)
              }}
              onReorderScenes={(fromIndex, toIndex) => {
                commitProject((p) => ({
                  ...p,
                  scenes: reorderScenesList(p.scenes, fromIndex, toIndex),
                }))
              }}
              onRegenerateFromScript={handleGenerateScenes}
            />
          )}

          {activeTab === 'media' && (
            <MediaLibraryPanel
              mediaLibrary={activeProject.mediaLibrary}
              scenes={activeProject.scenes}
              selectedSceneId={selectedSceneId}
              onSelectScene={setSelectedSceneId}
              onUploadMediaFiles={handleUploadMediaFiles}
              onReplaceMediaFile={handleReplaceMediaFile}
              onDeleteMediaAsset={handleDeleteMediaAsset}
              onAssignMediaToScene={handleAssignMediaToScene}
            />
          )}

          {activeTab === 'voiceover' && (
            <VoiceoverPanel
              language={activeProject.language}
              scenes={activeProject.scenes}
              selectedSceneId={selectedSceneId}
              voiceoverTracks={voiceoverTracks}
              onSelectScene={setSelectedSceneId}
              onUploadVoiceover={handleUploadVoiceover}
              onRecordVoiceoverComplete={handleRecordVoiceoverComplete}
              onUpdateAudioTrack={handleUpdateAudioTrack}
              onDeleteAudioTrack={handleDeleteAudioTrack}
              onAssignVoiceToScene={handleAssignVoiceToScene}
            />
          )}

          {activeTab === 'audio' && (
            <AudioMusicPanel
              audioTracks={activeProject.audioTracks}
              totalDuration={totalDuration}
              musicMoodHint={categoryMeta.musicHint}
              onUploadMusic={handleUploadMusic}
              onUploadSfx={handleUploadSfx}
              onUpdateAudioTrack={handleUpdateAudioTrack}
              onDeleteAudioTrack={handleDeleteAudioTrack}
            />
          )}

          {activeTab === 'ai' && (
            <AIVisualAssistantPanel
              project={activeProject}
              selectedSceneId={selectedSceneId}
              onSelectScene={setSelectedSceneId}
              onUpdateScene={handleUpdateScene}
              onBatchUpdateScenes={handleBatchUpdateScenes}
              onAssignMediaToScene={handleAssignMediaToScene}
              onJumpToMedia={() => setActiveTab('media')}
            />
          )}
        </main>
      )}

      {/* Final Video Preview Modal */}
      <S2VPreviewModal
        isOpen={showPreviewModal}
        project={activeProject}
        onClose={() => setShowPreviewModal(false)}
        onOpenExport={() => setShowExportModal(true)}
      />

      {/* Synchronized Video & Media Export Modal */}
      <S2VExportModal
        isOpen={showExportModal}
        project={activeProject}
        onClose={() => setShowExportModal(false)}
        onUpdateExportSettings={handleUpdateExportSettings}
        onMarkExported={() => commitProject((p) => ({ ...p, status: 'exported' }))}
        onOpenPreview={() => setShowPreviewModal(true)}
      />
    </div>
  )
}