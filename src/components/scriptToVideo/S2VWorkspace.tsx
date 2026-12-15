import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Film,
  Grid,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Mic,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Subtitles,
  Trash2,
  Type,
  Wand2,
} from 'lucide-react'
import type {
  S2VAudioTrack,
  S2VMediaMotion,
  S2VSubtitleCue,
  S2VSubtitleStyle,
  S2VTextOverlay,
  S2VTransitionType,
  SceneVisualEffects,
  ScriptScene,
  ScriptToVideoProject,
} from '../../types/scriptToVideo'
import type { AudioTrackClip } from '../../types/voice'
import {
  getSceneTimelineRanges,
  renderS2VFrame,
  type S2VMediaElementMap,
} from '../../engines/scriptToVideo/sceneRenderer'
import { getTotalScenesDuration } from '../../services/scriptToVideo/scriptParserService'
import {
  S2V_VIDEO_TEMPLATES,
  type S2VVideoTemplate,
} from '../../services/scriptToVideo/s2vTemplateService'
import { MultiTrackAudioEngine } from '../../services/typography/audioService'
import { ensureFontLoaded, getAllStudioFonts } from '../../services/typography/fontService'
import { ProBadge } from '../common/ProBadge'
import { CaptionsPanel } from './CaptionsPanel'
import { S2VTimeline } from './S2VTimeline'

interface S2VWorkspaceProps {
  project: ScriptToVideoProject
  selectedSceneId: string | null
  onSelectScene: (id: string) => void
  onUpdateScene: (id: string, patch: Partial<ScriptScene>) => void
  onAddScene: () => void
  onSplitScene: (id: string) => void
  onAssignMediaToScene: (sceneId: string, assetId: string | null) => void
  onJumpToTab: (tab: 'media' | 'voiceover' | 'audio') => void
  onAddTextOverlay: (atTime: number) => void
  onUpdateTextOverlay: (id: string, patch: Partial<S2VTextOverlay>) => void
  onDeleteTextOverlay: (id: string) => void
  onGenerateSubtitles: () => void
  onReplaceSubtitles: (cues: S2VSubtitleCue[]) => void
  onUpdateSubtitleCue: (id: string, patch: Partial<S2VSubtitleCue>) => void
  onAddSubtitleCue: (atTime: number) => void
  onDeleteSubtitleCue: (id: string) => void
  onUpdateSubtitleStyle: (patch: Partial<S2VSubtitleStyle>) => void
  onUpdateAudioTrack: (id: string, patch: Partial<S2VAudioTrack>) => void
  onSplitAudioTrack: (id: string, splitTime: number) => void
  onDeleteAudioTrack: (id: string) => Promise<void>
  onApplyTemplate: (template: S2VVideoTemplate) => void
}

type EditorLeftTab =
  | 'scenes'
  | 'media'
  | 'text'
  | 'voiceover'
  | 'music'
  | 'sfx'
  | 'captions'
  | 'effects'
  | 'templates'

type PreviewQuality = 'draft' | 'balanced' | 'full'

const QUALITY_SCALE: Record<PreviewQuality, number> = {
  draft: 0.45,
  balanced: 0.72,
  full: 1,
}

function toAudioTrackClips(tracks: S2VAudioTrack[]): AudioTrackClip[] {
  return tracks
    .filter((t): t is S2VAudioTrack & { objectUrl: string } => Boolean(t.objectUrl))
    .map((t) => ({
      id: t.id,
      name: t.name,
      role: t.role === 'voiceover' ? 'voice' : t.role,
      src: t.objectUrl,
      trimStart: t.trimStart,
      trimEnd: t.trimEnd,
      startTime: t.startTime,
      sourceDuration: t.sourceDuration,
      volume: t.volume,
      muted: t.muted,
      locked: t.locked,
      fadeIn: t.fadeIn,
      fadeOut: t.fadeOut,
      waveformPeaks: t.waveformPeaks,
    }))
}

export const S2VWorkspace: React.FC<S2VWorkspaceProps> = ({
  project,
  selectedSceneId,
  onSelectScene,
  onUpdateScene,
  onAddScene,
  onSplitScene,
  onAssignMediaToScene,
  onJumpToTab,
  onAddTextOverlay,
  onUpdateTextOverlay,
  onDeleteTextOverlay,
  onGenerateSubtitles,
  onReplaceSubtitles,
  onUpdateSubtitleCue,
  onAddSubtitleCue,
  onDeleteSubtitleCue,
  onUpdateSubtitleStyle,
  onUpdateAudioTrack,
  onSplitAudioTrack,
  onDeleteAudioTrack,
  onApplyTemplate,
}) => {
  const [leftTab, setLeftTab] = useState<EditorLeftTab>('scenes')
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null)
  const [selectedAudioId, setSelectedAudioId] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [previewQuality, setPreviewQuality] = useState<PreviewQuality>('balanced')
  const [showSafeGuides, setShowSafeGuides] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const scrubRangeRef = useRef<HTMLInputElement>(null)
  const timeLabelRef = useRef<HTMLSpanElement>(null)
  const currentTimeRef = useRef<number>(0)
  const isPlayingRef = useRef(false)
  const mediaElementsRef = useRef<S2VMediaElementMap>(new Map())
  const audioEngineRef = useRef<MultiTrackAudioEngine>(new MultiTrackAudioEngine())
  const projectRef = useRef(project)

  useEffect(() => {
    projectRef.current = project
  }, [project])

  useEffect(() => {
    isPlayingRef.current = isPlaying
  }, [isPlaying])

  const totalDuration = useMemo(
    () => getTotalScenesDuration(project.scenes),
    [project.scenes]
  )
  const sceneRanges = useMemo(
    () => getSceneTimelineRanges(project.scenes),
    [project.scenes]
  )

  const activeScene =
    project.scenes.find((s) => s.id === selectedSceneId) ?? project.scenes[0] ?? null
  const activeOverlay =
    project.textOverlays.find((o) => o.id === selectedOverlayId) ?? null
  const activeAudio =
    project.audioTracks.find((a) => a.id === selectedAudioId) ?? null

  // Clean up Web Audio & hidden video elements on unmount
  useEffect(() => {
    const audioEngine = audioEngineRef.current
    const mediaMap = mediaElementsRef.current
    return () => {
      void audioEngine.dispose()
      mediaMap.forEach((el) => {
        if (el instanceof HTMLVideoElement) {
          el.pause()
          el.removeAttribute('src')
          el.load()
        }
      })
      mediaMap.clear()
    }
  }, [])

  // Preload & cache HTMLImageElement / HTMLVideoElement for project media assets
  useEffect(() => {
    const map = mediaElementsRef.current
    const validIds = new Set(project.mediaLibrary.map((a) => a.id))

    // Remove deleted assets
    for (const [id, el] of map.entries()) {
      if (!validIds.has(id)) {
        if (el instanceof HTMLVideoElement) {
          el.pause()
          el.removeAttribute('src')
          el.load()
        }
        map.delete(id)
      }
    }

    // Load new or replaced assets
    for (const asset of project.mediaLibrary) {
      if (!asset.objectUrl) continue
      const existing = map.get(asset.id)
      if (existing && existing.src === asset.objectUrl) continue

      if (asset.mimeType.startsWith('video/')) {
        const vid = document.createElement('video')
        vid.src = asset.objectUrl
        vid.muted = true
        vid.loop = true
        vid.playsInline = true
        vid.preload = 'auto'
        map.set(asset.id, vid)
      } else {
        const img = new Image()
        img.src = asset.objectUrl
        map.set(asset.id, img)
      }
    }
  }, [project.mediaLibrary])

  // Sync audio engine when play/pause or audio track settings change
  useEffect(() => {
    if (isPlaying) {
      void audioEngineRef.current.playFrom(
        toAudioTrackClips(project.audioTracks),
        currentTimeRef.current
      )
    } else {
      audioEngineRef.current.stop()
      mediaElementsRef.current.forEach((el) => {
        if (el instanceof HTMLVideoElement && !el.paused) {
          el.pause()
        }
      })
    }
  }, [isPlaying, project.audioTracks])

  const syncVideoElementForTime = useCallback((t: number, playing: boolean) => {
    const proj = projectRef.current
    const ranges = getSceneTimelineRanges(proj.scenes)
    const active = ranges.find((r, i) => t < r.endTime || i === ranges.length - 1)
    const activeAssetId = active?.scene.mediaAssetId ?? null
    const localTime = active ? Math.max(0, t - active.startTime) : 0

    mediaElementsRef.current.forEach((el, id) => {
      if (!(el instanceof HTMLVideoElement)) return
      if (id === activeAssetId) {
        const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 10
        const targetT = localTime % dur
        if (Math.abs(el.currentTime - targetT) > (playing ? 0.4 : 0.08)) {
          try {
            el.currentTime = targetT
          } catch {
            // Video metadata not ready yet
          }
        }
        if (playing && el.paused) {
          el.play().catch(() => {})
        } else if (!playing && !el.paused) {
          el.pause()
        }
      } else if (!el.paused) {
        el.pause()
      }
    })
  }, [])

  const handleSeek = useCallback(
    (t: number) => {
      const clamped = Math.max(0, Math.min(totalDuration, t))
      currentTimeRef.current = clamped
      syncVideoElementForTime(clamped, isPlayingRef.current)
      if (isPlayingRef.current) {
        void audioEngineRef.current.playFrom(
          toAudioTrackClips(projectRef.current.audioTracks),
          clamped
        )
      }
    },
    [totalDuration, syncVideoElementForTime]
  )

  // Spacebar play/pause shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.code === 'Space') {
        e.preventDefault()
        setIsPlaying((p) => !p)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // 60fps Canvas Render Loop (Zero React state updates per frame!)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const scale = QUALITY_SCALE[previewQuality]
    canvas.width = Math.max(240, Math.round((project.width * scale) / 2) * 2)
    canvas.height = Math.max(240, Math.round((project.height * scale) / 2) * 2)
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let lastTs = performance.now()

    const renderLoop = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000)
      lastTs = now
      const proj = projectRef.current
      const dur = getTotalScenesDuration(proj.scenes)

      if (isPlayingRef.current) {
        let nextT = currentTimeRef.current + dt
        if (nextT >= dur) {
          nextT = 0
          void audioEngineRef.current.playFrom(toAudioTrackClips(proj.audioTracks), 0)
        }
        currentTimeRef.current = nextT
        syncVideoElementForTime(nextT, true)
      }

      const t = currentTimeRef.current
      renderS2VFrame(ctx, proj, t, {
        mediaElements: mediaElementsRef.current,
        includeSubtitles: proj.subtitleStyle.enabled,
        showSafeGuides,
      })

      if (scrubRangeRef.current) {
        scrubRangeRef.current.value = String(t)
      }
      if (timeLabelRef.current) {
        timeLabelRef.current.textContent = `${t.toFixed(1)}s / ${dur.toFixed(1)}s`
      }

      rafId = requestAnimationFrame(renderLoop)
    }

    rafId = requestAnimationFrame(renderLoop)
    return () => cancelAnimationFrame(rafId)
  }, [project.width, project.height, previewQuality, showSafeGuides, syncVideoElementForTime])

  const LEFT_NAV: Array<{ id: EditorLeftTab; label: string; Icon: typeof Film }> = [
    { id: 'scenes', label: 'Scenes', Icon: Layers },
    { id: 'media', label: 'Media', Icon: ImageIcon },
    { id: 'text', label: 'Text', Icon: Type },
    { id: 'voiceover', label: 'Voice', Icon: Mic },
    { id: 'music', label: 'Music', Icon: Music },
    { id: 'sfx', label: 'SFX', Icon: Sparkles },
    { id: 'captions', label: 'Captions', Icon: Subtitles },
    { id: 'effects', label: 'FX', Icon: Wand2 },
    { id: 'templates', label: 'Themes', Icon: LayoutTemplate },
  ]

  const updateActiveEffects = (patch: Partial<SceneVisualEffects>) => {
    if (!activeScene) return
    onUpdateScene(activeScene.id, {
      effects: { ...activeScene.effects, ...patch },
    })
  }

  const fonts = getAllStudioFonts()

  return (
    <div className="flex flex-1 flex-col bg-[#070B0F] text-white">
      {/* Main 3-Column Video Editor Workspace */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        {/* LEFT SIDEBAR: 9-Tab Rail + Active Drawer */}
        <aside className="flex flex-col border-b border-slate-800/90 bg-[#0B1015] lg:col-span-3 lg:flex-row lg:border-b-0 lg:border-r">
          <div className="flex gap-1 overflow-x-auto border-b border-slate-800/80 bg-[#080C10] p-1.5 lg:w-16 lg:flex-col lg:border-b-0 lg:border-r">
            {LEFT_NAV.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setLeftTab(id)}
                className={`flex shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-2 text-[10px] font-semibold transition lg:px-1 ${
                  leftTab === id
                    ? 'bg-cyan-500/15 text-cyan-300'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Left Drawer Body */}
          <div className="max-h-[38vh] flex-1 overflow-y-auto p-3 text-xs lg:max-h-[calc(100dvh-310px)]">
            {leftTab === 'scenes' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Scenes ({project.scenes.length})
                  </span>
                  <button
                    type="button"
                    onClick={onAddScene}
                    className="inline-flex items-center gap-1 rounded-md bg-cyan-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950"
                  >
                    <Plus className="h-3 w-3" /> Add
                  </button>
                </div>
                {sceneRanges.map(({ scene, index, startTime }) => {
                  const isSel = activeScene?.id === scene.id
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => {
                        onSelectScene(scene.id)
                        setSelectedOverlayId(null)
                        setSelectedAudioId(null)
                        handleSeek(startTime)
                      }}
                      className={`w-full rounded-xl border p-2.5 text-left transition ${
                        isSel
                          ? 'border-cyan-400 bg-cyan-500/10'
                          : 'border-slate-800 bg-[#0D131A] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate font-bold text-white">
                          #{index + 1} {scene.title}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-cyan-300">
                          {scene.durationSec}s
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[10px] text-slate-400">
                        {scene.narrationText}
                      </p>
                    </button>
                  )
                })}
              </div>
            )}

            {leftTab === 'media' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Assign to Scene #{activeScene?.order ?? '-'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onJumpToTab('media')}
                    className="rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/20"
                  >
                    + Upload More
                  </button>
                </div>

                {project.mediaLibrary.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-800 bg-[#0D131A] p-4 text-center text-[11px] text-slate-400">
                    No media uploaded yet. Click <strong>+ Upload More</strong> to add photos or
                    videos.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {project.mediaLibrary.map((asset) => {
                      const assigned = activeScene?.mediaAssetId === asset.id
                      return (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() =>
                            activeScene &&
                            onAssignMediaToScene(activeScene.id, assigned ? null : asset.id)
                          }
                          className={`overflow-hidden rounded-lg border text-left transition ${
                            assigned ? 'border-emerald-400' : 'border-slate-800 hover:border-cyan-400'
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
                          <span className="block truncate px-1.5 py-1 text-[9px] font-semibold text-slate-200">
                            {assigned ? '✓ ' : ''}
                            {asset.name}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {leftTab === 'text' && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => onAddTextOverlay(currentTimeRef.current)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-violet-500 py-2 text-[11px] font-extrabold text-white transition hover:brightness-110"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Text Overlay @{currentTimeRef.current.toFixed(1)}s
                </button>

                {project.textOverlays.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-800 bg-[#0D131A] p-4 text-center text-[11px] text-slate-400">
                    Add titles, lower-thirds, call-to-action banners, or watermarks over your
                    scenes.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {project.textOverlays.map((ov) => (
                      <div
                        key={ov.id}
                        onClick={() => {
                          setSelectedOverlayId(ov.id)
                          setSelectedAudioId(null)
                          handleSeek(ov.startTime)
                        }}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-2.5 ${
                          selectedOverlayId === ov.id
                            ? 'border-violet-400 bg-violet-500/15'
                            : 'border-slate-800 bg-[#0D131A] hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block truncate font-bold text-white">{ov.text}</span>
                          <span className="block font-mono text-[9px] text-slate-400">
                            {ov.startTime.toFixed(1)}s → {ov.endTime.toFixed(1)}s
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onDeleteTextOverlay(ov.id)
                            if (selectedOverlayId === ov.id) setSelectedOverlayId(null)
                          }}
                          className="rounded p-1 text-slate-400 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {(leftTab === 'voiceover' || leftTab === 'music' || leftTab === 'sfx') && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    {leftTab === 'voiceover'
                      ? 'Voiceover Tracks'
                      : leftTab === 'music'
                        ? 'Background Music'
                        : 'Sound Effects'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onJumpToTab(leftTab === 'voiceover' ? 'voiceover' : 'audio')
                    }
                    className="rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/20"
                  >
                    + Manage / Upload
                  </button>
                </div>

                {project.audioTracks.filter((t) => t.role === leftTab).length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-800 bg-[#0D131A] p-4 text-center text-[11px] text-slate-400">
                    No {leftTab} tracks yet. Click <strong>+ Manage / Upload</strong> to add or
                    record audio.
                  </p>
                ) : (
                  project.audioTracks
                    .filter((t) => t.role === leftTab)
                    .map((track) => (
                      <div
                        key={track.id}
                        onClick={() => {
                          setSelectedAudioId(track.id)
                          setSelectedOverlayId(null)
                        }}
                        className={`space-y-2 rounded-xl border p-2.5 ${
                          selectedAudioId === track.id
                            ? 'border-amber-400 bg-amber-500/10'
                            : 'border-slate-800 bg-[#0D131A]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-bold text-white">{track.name}</span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {Math.round(track.volume * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1.5}
                          step={0.05}
                          value={track.volume}
                          onChange={(e) =>
                            onUpdateAudioTrack(track.id, { volume: parseFloat(e.target.value) })
                          }
                          className="w-full accent-emerald-400"
                        />
                      </div>
                    ))
                )}
              </div>
            )}

            {leftTab === 'captions' && (
              <CaptionsPanel
                projectName={project.name}
                subtitles={project.subtitles}
                subtitleStyle={project.subtitleStyle}
                currentTime={currentTimeRef.current}
                onGenerateFromScenes={onGenerateSubtitles}
                onReplaceSubtitles={onReplaceSubtitles}
                onUpdateCue={onUpdateSubtitleCue}
                onAddCue={onAddSubtitleCue}
                onDeleteCue={onDeleteSubtitleCue}
                onUpdateStyle={onUpdateSubtitleStyle}
                onSeekTo={handleSeek}
              />
            )}

            {leftTab === 'effects' && activeScene && (
              <div className="space-y-3">
                <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
                  <span className="block text-[10px] font-bold uppercase text-cyan-300">
                    Free Basic Scene Effects
                  </span>

                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Brightness</span>
                      <span className="font-mono text-white">
                        {Math.round(activeScene.effects.brightness * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.5}
                      step={0.02}
                      value={activeScene.effects.brightness}
                      onChange={(e) =>
                        updateActiveEffects({ brightness: parseFloat(e.target.value) })
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Contrast</span>
                      <span className="font-mono text-white">
                        {Math.round(activeScene.effects.contrast * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.6}
                      step={0.02}
                      value={activeScene.effects.contrast}
                      onChange={(e) =>
                        updateActiveEffects({ contrast: parseFloat(e.target.value) })
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Blur</span>
                      <span className="font-mono text-white">{activeScene.effects.blur}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={14}
                      step={0.5}
                      value={activeScene.effects.blur}
                      onChange={(e) => updateActiveEffects({ blur: parseFloat(e.target.value) })}
                      className="w-full accent-cyan-400"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Vignette</span>
                      <span className="font-mono text-white">
                        {Math.round(activeScene.effects.vignette * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.85}
                      step={0.05}
                      value={activeScene.effects.vignette}
                      onChange={(e) =>
                        updateActiveEffects({ vignette: parseFloat(e.target.value) })
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>
                </div>

                {/* Future Pro Cinematic FX (100% Unlocked in Phase 1) */}
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-violet-300">
                      Cinematic FX &amp; Grading
                    </span>
                    <ProBadge featureId="particle_effects" compact />
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] text-slate-400">
                      Color Grade Preset
                    </label>
                    <select id="select-S2VWorkspace-1" aria-label="S2VWorkspace option 1"
                      value={activeScene.effects.colorGradePreset}
                      onChange={(e) =>
                        updateActiveEffects({
                          colorGradePreset: e.target.value as SceneVisualEffects['colorGradePreset'],
                        })
                      }
                      className="w-full rounded-lg border border-slate-800 bg-[#080C10] px-2 py-1.5 text-white"
                    >
                      <option value="none">Natural (None)</option>
                      <option value="cinematic-teal">Cinematic Teal</option>
                      <option value="warm-film">Warm Film</option>
                      <option value="noir">B&amp;W Noir</option>
                      <option value="vibrant">Vibrant Pop</option>
                    </select>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-200">
                    <input
                      type="checkbox"
                      checked={activeScene.effects.particlesEnabled}
                      onChange={(e) =>
                        updateActiveEffects({ particlesEnabled: e.target.checked })
                      }
                      className="accent-violet-400"
                    />
                    <span>Floating Dust Particles</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-200">
                    <input
                      type="checkbox"
                      checked={activeScene.effects.lightLeakEnabled}
                      onChange={(e) =>
                        updateActiveEffects({ lightLeakEnabled: e.target.checked })
                      }
                      className="accent-violet-400"
                    />
                    <span>Warm Cinema Light Leaks</span>
                  </label>
                </div>
              </div>
            )}

            {leftTab === 'templates' && (
              <div className="space-y-2.5">
                <span className="block text-[10px] font-bold uppercase text-slate-400">
                  Editable Video Templates (8)
                </span>
                {S2V_VIDEO_TEMPLATES.map((tpl) => (
                  <div
                    key={tpl.id}
                    className={`overflow-hidden rounded-xl border transition ${
                      project.templateId === tpl.id
                        ? 'border-cyan-400 bg-cyan-500/10'
                        : 'border-slate-800 bg-[#0D131A] hover:border-slate-700'
                    }`}
                  >
                    <div
                      style={{
                        background: `linear-gradient(135deg, ${tpl.backdropColors[0]}, ${tpl.backdropColors[1]})`,
                      }}
                      className="flex items-center justify-between px-3 py-2"
                    >
                      <span className="font-mono text-[10px] font-bold text-cyan-200">
                        {tpl.aspectRatio}
                      </span>
                      {tpl.tier === 'FUTURE_PRO' && (
                        <ProBadge featureId="premium_templates" compact />
                      )}
                    </div>
                    <div className="space-y-2 p-2.5">
                      <span className="block text-[11px] font-extrabold text-white">
                        {tpl.name}
                      </span>
                      <p className="text-[10px] leading-snug text-slate-400">{tpl.description}</p>
                      <button
                        type="button"
                        onClick={() => onApplyTemplate(tpl)}
                        className="w-full rounded-lg bg-cyan-400 py-1.5 text-[10px] font-extrabold text-slate-950 hover:brightness-110"
                      >
                        Apply Template
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* CENTER: Live Video Preview Canvas + Transport Controls */}
        <section className="flex flex-col bg-[#05080C] lg:col-span-6">
          {/* Preview Header Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0A0F14] px-3 py-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-cyan-300">
              <Film className="h-3.5 w-3.5" />
              Preview ({project.aspectRatio})
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowSafeGuides((v) => !v)}
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${
                  showSafeGuides
                    ? 'bg-cyan-400/20 text-cyan-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Grid className="h-3 w-3" />
                Guides
              </button>

              <div className="flex overflow-hidden rounded-md border border-slate-800 bg-[#080C10] text-[10px] font-bold">
                {(['draft', 'balanced', 'full'] as PreviewQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setPreviewQuality(q)}
                    className={`px-2 py-0.5 capitalize ${
                      previewQuality === q
                        ? 'bg-cyan-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Canvas Stage */}
          <div className="flex flex-1 items-center justify-center p-3 sm:p-4">
            <canvas
              ref={canvasRef}
              onClick={() => setIsPlaying((p) => !p)}
              className="max-h-[44vh] max-w-full cursor-pointer rounded-xl border border-slate-800/90 bg-black shadow-2xl lg:max-h-[54vh]"
            />
          </div>

          {/* Playback Transport Bar */}
          <div className="flex items-center gap-2.5 border-t border-slate-800/80 bg-[#0B1015] px-4 py-2.5">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => handleSeek(0)}
              title="Restart from 0s"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-[#111820] text-slate-200 hover:border-cyan-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <input
              ref={scrubRangeRef}
              type="range"
              min={0}
              max={totalDuration}
              step={0.05}
              defaultValue={0}
              onChange={(e) => handleSeek(parseFloat(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer accent-cyan-400"
            />

            <span
              ref={timeLabelRef}
              className="w-24 shrink-0 text-right font-mono text-[11px] font-bold text-slate-300"
            >
              0.0s / {totalDuration.toFixed(1)}s
            </span>
          </div>
        </section>

        {/* RIGHT SIDEBAR: Selected Scene / Overlay / Audio Properties */}
        <aside className="flex flex-col border-t border-slate-800/90 bg-[#0B1015] lg:col-span-3 lg:border-l lg:border-t-0">
          <div className="border-b border-slate-800/80 bg-[#090D12] px-3 py-2 text-[11px] font-extrabold uppercase tracking-wider text-cyan-300">
            {activeOverlay
              ? 'Text Overlay Properties'
              : activeAudio
                ? 'Audio Clip Properties'
                : activeScene
                  ? `Scene #${activeScene.order} Properties`
                  : 'Inspector'}
          </div>

          <div className="max-h-[42vh] flex-1 space-y-3 overflow-y-auto p-3 text-xs lg:max-h-[calc(100dvh-310px)]">
            {activeOverlay ? (
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                    Overlay Text
                  </label>
                  <textarea
                    rows={2}
                    value={activeOverlay.text}
                    onChange={(e) =>
                      onUpdateTextOverlay(activeOverlay.id, { text: e.target.value })
                    }
                    className="w-full resize-none rounded-lg border border-slate-800 bg-[#080C10] p-2 text-white outline-none focus:border-violet-400"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                    Font Family
                  </label>
                  <select id="select-S2VWorkspace-2" aria-label="S2VWorkspace option 2"
                    value={activeOverlay.fontFamily}
                    onChange={(e) => {
                      const val = e.target.value
                      void ensureFontLoaded(val, activeOverlay.fontWeight, false)
                      onUpdateTextOverlay(activeOverlay.id, { fontFamily: val })
                    }}
                    className="w-full rounded-lg border border-slate-800 bg-[#080C10] px-2 py-1.5 text-[11px] text-white"
                  >
                    {fonts.map((f) => (
                      <option key={`${f.label}-${f.tag}`} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="block text-[10px] text-slate-400">
                      Pos X ({activeOverlay.x}%)
                    </span>
                    <input
                      type="range"
                      min={5}
                      max={95}
                      value={activeOverlay.x}
                      onChange={(e) =>
                        onUpdateTextOverlay(activeOverlay.id, { x: parseInt(e.target.value, 10) })
                      }
                      className="w-full accent-violet-400"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">
                      Pos Y ({activeOverlay.y}%)
                    </span>
                    <input
                      type="range"
                      min={5}
                      max={95}
                      value={activeOverlay.y}
                      onChange={(e) =>
                        onUpdateTextOverlay(activeOverlay.id, { y: parseInt(e.target.value, 10) })
                      }
                      className="w-full accent-violet-400"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">
                      Size ({activeOverlay.fontSize}px)
                    </span>
                    <input
                      type="range"
                      min={18}
                      max={120}
                      value={activeOverlay.fontSize}
                      onChange={(e) =>
                        onUpdateTextOverlay(activeOverlay.id, {
                          fontSize: parseInt(e.target.value, 10),
                        })
                      }
                      className="w-full accent-violet-400"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">
                      Opacity ({Math.round(activeOverlay.opacity * 100)}%)
                    </span>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={activeOverlay.opacity}
                      onChange={(e) =>
                        onUpdateTextOverlay(activeOverlay.id, {
                          opacity: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-violet-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <label className="text-center">
                    <span className="block text-[9px] text-slate-400">Text</span>
                    <input
                      type="color"
                      value={activeOverlay.color}
                      onChange={(e) =>
                        onUpdateTextOverlay(activeOverlay.id, { color: e.target.value })
                      }
                      className="mt-0.5 h-6 w-full cursor-pointer rounded bg-transparent"
                    />
                  </label>
                  <label className="text-center">
                    <span className="block text-[9px] text-slate-400">BG Box</span>
                    <input
                      type="color"
                      value={activeOverlay.bgColor}
                      onChange={(e) =>
                        onUpdateTextOverlay(activeOverlay.id, { bgColor: e.target.value })
                      }
                      className="mt-0.5 h-6 w-full cursor-pointer rounded bg-transparent"
                    />
                  </label>
                  <div>
                    <span className="block text-[9px] text-slate-400">BG Alpha</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={activeOverlay.bgOpacity}
                      onChange={(e) =>
                        onUpdateTextOverlay(activeOverlay.id, {
                          bgOpacity: parseFloat(e.target.value),
                        })
                      }
                      className="mt-2 w-full accent-violet-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">Animation</label>
                  <select id="select-S2VWorkspace-3" aria-label="S2VWorkspace option 3"
                    value={activeOverlay.animation}
                    onChange={(e) =>
                      onUpdateTextOverlay(activeOverlay.id, {
                        animation: e.target.value as S2VTextOverlay['animation'],
                      })
                    }
                    className="w-full rounded-lg border border-slate-800 bg-[#080C10] px-2 py-1.5 text-white"
                  >
                    <option value="none">None</option>
                    <option value="fade">Fade In</option>
                    <option value="slide-up">Slide Up</option>
                    <option value="pop">Pop In</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedOverlayId(null)}
                  className="w-full rounded-lg border border-slate-700 bg-[#111820] py-1.5 text-[11px] font-bold text-slate-300 hover:text-white"
                >
                  Back to Scene Properties
                </button>
              </div>
            ) : activeAudio ? (
              <div className="space-y-3">
                <p className="font-bold text-white">{activeAudio.name}</p>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Volume</span>
                    <span className="font-mono text-white">
                      {Math.round(activeAudio.volume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={activeAudio.volume}
                    onChange={(e) =>
                      onUpdateAudioTrack(activeAudio.id, { volume: parseFloat(e.target.value) })
                    }
                    className="w-full accent-emerald-400"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="block text-[10px] text-slate-400">
                      Fade In ({activeAudio.fadeIn.toFixed(1)}s)
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={0.1}
                      value={activeAudio.fadeIn}
                      onChange={(e) =>
                        onUpdateAudioTrack(activeAudio.id, { fadeIn: parseFloat(e.target.value) })
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">
                      Fade Out ({activeAudio.fadeOut.toFixed(1)}s)
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={0.1}
                      value={activeAudio.fadeOut}
                      onChange={(e) =>
                        onUpdateAudioTrack(activeAudio.id, { fadeOut: parseFloat(e.target.value) })
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAudioId(null)}
                  className="w-full rounded-lg border border-slate-700 bg-[#111820] py-1.5 text-[11px] font-bold text-slate-300 hover:text-white"
                >
                  Back to Scene Properties
                </button>
              </div>
            ) : activeScene ? (
              <div className="space-y-3">
                {/* Duration & Transition */}
                <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
                  <span className="block text-[10px] font-bold uppercase text-cyan-300">
                    Timing &amp; Transition
                  </span>

                  <div className="grid grid-cols-2 gap-2">
                    <label>
                      <span className="block text-[9px] text-slate-400">Duration (sec)</span>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        step={0.1}
                        value={activeScene.durationSec}
                        onChange={(e) => {
                          const v = Math.max(1, Math.min(30, parseFloat(e.target.value) || 3))
                          onUpdateScene(activeScene.id, { durationSec: Number(v.toFixed(1)) })
                        }}
                        className="mt-0.5 w-full rounded border border-slate-800 bg-[#080C10] px-2 py-1 font-mono text-white"
                      />
                    </label>

                    <label>
                      <span className="block text-[9px] text-slate-400">Transition</span>
                      <select id="select-S2VWorkspace-4" aria-label="S2VWorkspace option 4"
                        value={activeScene.transition}
                        onChange={(e) =>
                          onUpdateScene(activeScene.id, {
                            transition: e.target.value as S2VTransitionType,
                          })
                        }
                        className="mt-0.5 w-full rounded border border-slate-800 bg-[#080C10] px-2 py-1 text-white"
                      >
                        <option value="none">Cut</option>
                        <option value="fade">Fade</option>
                        <option value="dissolve">Dissolve</option>
                        <option value="slide-left">Slide Left</option>
                        <option value="slide-right">Slide Right</option>
                        <option value="slide-up">Slide Up</option>
                        <option value="zoom-in">Zoom In</option>
                        <option value="zoom-out">Zoom Out</option>
                      </select>
                    </label>
                  </div>

                  <div>
                    <span className="block text-[10px] text-slate-400">
                      Camera Motion Animation
                    </span>
                    <select id="select-S2VWorkspace-5" aria-label="S2VWorkspace option 5"
                      value={activeScene.mediaMotion}
                      onChange={(e) =>
                        onUpdateScene(activeScene.id, {
                          mediaMotion: e.target.value as S2VMediaMotion,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-800 bg-[#080C10] px-2 py-1.5 text-white"
                    >
                      <option value="none">Static</option>
                      <option value="zoom-in">Smooth Zoom In</option>
                      <option value="zoom-out">Smooth Zoom Out</option>
                      <option value="pan-left">Pan Left</option>
                      <option value="pan-right">Pan Right</option>
                      <option value="ken-burns">Cinematic Ken Burns</option>
                    </select>
                  </div>
                </div>

                {/* Visual Media Transform */}
                <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      Media Transform
                    </span>
                    <div className="flex gap-1">
                      {(['cover', 'contain'] as const).map((fit) => (
                        <button
                          key={fit}
                          type="button"
                          onClick={() =>
                            onUpdateScene(activeScene.id, {
                              mediaTransform: { ...activeScene.mediaTransform, fit },
                            })
                          }
                          className={`rounded px-2 py-0.5 text-[9px] font-bold capitalize ${
                            activeScene.mediaTransform.fit === fit
                              ? 'bg-cyan-400 text-slate-950'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {fit}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="block text-[9px] text-slate-400">
                        Pos X ({activeScene.mediaTransform.x}%)
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={90}
                        value={activeScene.mediaTransform.x}
                        onChange={(e) =>
                          onUpdateScene(activeScene.id, {
                            mediaTransform: {
                              ...activeScene.mediaTransform,
                              x: parseInt(e.target.value, 10),
                            },
                          })
                        }
                        className="w-full accent-cyan-400"
                      />
                    </div>
                    <div>
                      <span className="block text-[9px] text-slate-400">
                        Pos Y ({activeScene.mediaTransform.y}%)
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={90}
                        value={activeScene.mediaTransform.y}
                        onChange={(e) =>
                          onUpdateScene(activeScene.id, {
                            mediaTransform: {
                              ...activeScene.mediaTransform,
                              y: parseInt(e.target.value, 10),
                            },
                          })
                        }
                        className="w-full accent-cyan-400"
                      />
                    </div>
                    <div>
                      <span className="block text-[9px] text-slate-400">
                        Scale ({Math.round(activeScene.mediaTransform.scale * 100)}%)
                      </span>
                      <input
                        type="range"
                        min={0.5}
                        max={2.2}
                        step={0.05}
                        value={activeScene.mediaTransform.scale}
                        onChange={(e) =>
                          onUpdateScene(activeScene.id, {
                            mediaTransform: {
                              ...activeScene.mediaTransform,
                              scale: parseFloat(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-cyan-400"
                      />
                    </div>
                    <div>
                      <span className="block text-[9px] text-slate-400">
                        Opacity ({Math.round(activeScene.mediaTransform.opacity * 100)}%)
                      </span>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={activeScene.mediaTransform.opacity}
                        onChange={(e) =>
                          onUpdateScene(activeScene.id, {
                            mediaTransform: {
                              ...activeScene.mediaTransform,
                              opacity: parseFloat(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-emerald-400"
                      />
                    </div>
                  </div>
                </div>

                {/* Fallback Backdrop Colors */}
                <div className="space-y-1.5 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    Scene Backdrop Gradient
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#080C10] px-2 py-1">
                      <span className="text-[10px] text-slate-400">Top</span>
                      <input
                        type="color"
                        value={activeScene.backdropColors[0]}
                        onChange={(e) =>
                          onUpdateScene(activeScene.id, {
                            backdropColors: [e.target.value, activeScene.backdropColors[1]],
                          })
                        }
                        className="h-5 w-7 cursor-pointer rounded bg-transparent"
                      />
                    </label>
                    <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#080C10] px-2 py-1">
                      <span className="text-[10px] text-slate-400">Bottom</span>
                      <input
                        type="color"
                        value={activeScene.backdropColors[1]}
                        onChange={(e) =>
                          onUpdateScene(activeScene.id, {
                            backdropColors: [activeScene.backdropColors[0], e.target.value],
                          })
                        }
                        className="h-5 w-7 cursor-pointer rounded bg-transparent"
                      />
                    </label>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-center text-slate-400">Select a scene to edit its properties.</p>
            )}
          </div>
        </aside>
      </div>

      {/* BOTTOM: Multi-Track Video Timeline */}
      <S2VTimeline
        project={project}
        currentTimeRef={currentTimeRef}
        isPlaying={isPlaying}
        selectedSceneId={activeScene?.id ?? null}
        selectedOverlayId={selectedOverlayId}
        selectedAudioId={selectedAudioId}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onSeek={handleSeek}
        onSelectScene={onSelectScene}
        onSelectOverlay={setSelectedOverlayId}
        onSelectAudio={setSelectedAudioId}
        onUpdateSceneDuration={(sceneId, durationSec) =>
          onUpdateScene(sceneId, { durationSec })
        }
        onSplitScene={onSplitScene}
        onUpdateOverlayTiming={(id, startTime, endTime) =>
          onUpdateTextOverlay(id, { startTime, endTime })
        }
        onDeleteOverlay={(id) => {
          onDeleteTextOverlay(id)
          if (selectedOverlayId === id) setSelectedOverlayId(null)
        }}
        onUpdateSubtitleTiming={(id, startTime, endTime) =>
          onUpdateSubtitleCue(id, { startTime, endTime })
        }
        onUpdateAudioTrack={onUpdateAudioTrack}
        onSplitAudioTrack={onSplitAudioTrack}
        onDeleteAudioTrack={(id) => {
          void onDeleteAudioTrack(id)
          if (selectedAudioId === id) setSelectedAudioId(null)
        }}
      />
    </div>
  )
}