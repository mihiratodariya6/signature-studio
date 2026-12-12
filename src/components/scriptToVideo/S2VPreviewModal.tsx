import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, Film, Loader2, Pause, Play, RotateCcw, X } from 'lucide-react'
import type { ScriptToVideoProject } from '../../types/scriptToVideo'
import {
  getSceneTimelineRanges,
  renderS2VFrame,
  type S2VMediaElementMap,
} from '../../engines/scriptToVideo/sceneRenderer'
import {
  disposeExportMediaElements,
  mapS2VAudioToEngineClips,
  preloadS2VMediaForExport,
} from '../../engines/scriptToVideo/videoExportEngine'
import { getTotalScenesDuration } from '../../services/scriptToVideo/scriptParserService'
import { MultiTrackAudioEngine } from '../../services/typography/audioService'

interface S2VPreviewModalProps {
  isOpen: boolean
  project: ScriptToVideoProject
  onClose: () => void
  onOpenExport: () => void
}

export const S2VPreviewModal: React.FC<S2VPreviewModalProps> = ({
  isOpen,
  project,
  onClose,
  onOpenExport,
}) => {
  const [loadingMedia, setLoadingMedia] = useState(true)
  const [isPlaying, setIsPlaying] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const scrubRef = useRef<HTMLInputElement>(null)
  const timeTextRef = useRef<HTMLSpanElement>(null)
  const currentTimeRef = useRef(0)
  const isPlayingRef = useRef(false)
  const mediaElementsRef = useRef<S2VMediaElementMap>(new Map())
  const audioEngineRef = useRef<MultiTrackAudioEngine>(new MultiTrackAudioEngine())

  const totalDuration = useMemo(
    () => getTotalScenesDuration(project.scenes),
    [project.scenes]
  )

  useEffect(() => {
    isPlayingRef.current = isPlaying
  }, [isPlaying])

  const syncVideos = useCallback(
    (t: number, playing: boolean) => {
      const ranges = getSceneTimelineRanges(project.scenes)
      const active = ranges.find((r, i) => t < r.endTime || i === ranges.length - 1)
      const activeId = active?.scene.mediaAssetId ?? null
      const localT = active ? Math.max(0, t - active.startTime) : 0

      mediaElementsRef.current.forEach((el, id) => {
        if (!(el instanceof HTMLVideoElement)) return
        if (id === activeId) {
          const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 10
          const target = localT % dur
          if (Math.abs(el.currentTime - target) > (playing ? 0.45 : 0.08)) {
            try {
              el.currentTime = target
            } catch {
              // Ignore seek while buffering
            }
          }
          if (playing && el.paused) el.play().catch(() => {})
          else if (!playing && !el.paused) el.pause()
        } else if (!el.paused) {
          el.pause()
        }
      })
    },
    [project.scenes]
  )

  // Preload media when modal opens; clean up completely on close
  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    setLoadingMedia(true)
    currentTimeRef.current = 0
    setIsPlaying(false)

    void preloadS2VMediaForExport(project).then((loaded) => {
      if (cancelled) {
        disposeExportMediaElements(loaded)
        return
      }
      mediaElementsRef.current = loaded
      setLoadingMedia(false)
      setIsPlaying(true)
    })

    const engine = audioEngineRef.current
    return () => {
      cancelled = true
      isPlayingRef.current = false
      engine.stop()
      disposeExportMediaElements(mediaElementsRef.current)
    }
  }, [isOpen, project])

  // Sync audio tracks with play/pause state
  useEffect(() => {
    if (!isOpen || loadingMedia) return
    const clips = mapS2VAudioToEngineClips(project.audioTracks)
    if (isPlaying) {
      void audioEngineRef.current.playFrom(clips, currentTimeRef.current)
    } else {
      audioEngineRef.current.stop()
      syncVideos(currentTimeRef.current, false)
    }
  }, [isOpen, loadingMedia, isPlaying, project.audioTracks, syncVideos])

  // Full-speed Canvas preview loop (zero per-frame React state updates)
  useEffect(() => {
    if (!isOpen || loadingMedia) return
    const canvas = canvasRef.current
    if (!canvas) return
    // Balanced HD preview resolution for silky playback
    const scale = 720 / Math.min(project.width, project.height)
    canvas.width = Math.round((project.width * scale) / 2) * 2
    canvas.height = Math.round((project.height * scale) / 2) * 2
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let lastTs = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000)
      lastTs = now

      if (isPlayingRef.current) {
        let nextT = currentTimeRef.current + dt
        if (nextT >= totalDuration) {
          nextT = 0
          void audioEngineRef.current.playFrom(
            mapS2VAudioToEngineClips(project.audioTracks),
            0
          )
        }
        currentTimeRef.current = nextT
        syncVideos(nextT, true)
      }

      const t = currentTimeRef.current
      renderS2VFrame(ctx, project, t, {
        mediaElements: mediaElementsRef.current,
        includeSubtitles: project.subtitleStyle.enabled,
        showSafeGuides: false,
      })

      if (scrubRef.current) scrubRef.current.value = String(t)
      if (timeTextRef.current) {
        timeTextRef.current.textContent = `${t.toFixed(1)}s / ${totalDuration.toFixed(1)}s`
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [isOpen, loadingMedia, project, totalDuration, syncVideos])

  if (!isOpen) return null

  const handleSeek = (nextT: number) => {
    const clamped = Math.max(0, Math.min(totalDuration, nextT))
    currentTimeRef.current = clamped
    syncVideos(clamped, isPlayingRef.current)
    if (isPlayingRef.current) {
      void audioEngineRef.current.playFrom(
        mapS2VAudioToEngineClips(project.audioTracks),
        clamped
      )
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1015] text-xs shadow-2xl"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#080C10] px-4 py-3">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-cyan-400" />
            <div>
              <h3 className="text-sm font-extrabold text-white">
                Final Video Preview · {project.name}
              </h3>
              <p className="text-[10px] text-slate-400">
                {project.scenes.length} scenes · {project.aspectRatio} ({project.width}×
                {project.height}) · {totalDuration.toFixed(1)}s
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenExport()
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-1.5 font-extrabold text-slate-950 hover:brightness-110"
            >
              <Download className="h-3.5 w-3.5" />
              Export Video
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Canvas Viewport */}
        <div className="relative flex min-h-[340px] items-center justify-center bg-black p-4">
          {loadingMedia ? (
            <div className="flex flex-col items-center gap-2 text-cyan-300">
              <Loader2 className="h-7 w-7 animate-spin" />
              <span className="text-xs font-bold">Loading scenes &amp; media assets...</span>
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              onClick={() => setIsPlaying((p) => !p)}
              className="max-h-[62vh] max-w-full cursor-pointer rounded-xl border border-slate-800 shadow-2xl"
            />
          )}
        </div>

        {/* Transport Bar */}
        <div className="flex items-center gap-3 border-t border-slate-800 bg-[#080C10] px-4 py-3">
          <button
            type="button"
            disabled={loadingMedia}
            onClick={() => setIsPlaying((p) => !p)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-400 text-slate-950 disabled:opacity-40"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            disabled={loadingMedia}
            onClick={() => handleSeek(0)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-[#111820] text-slate-200 hover:border-cyan-400 disabled:opacity-40"
            title="Restart"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <input
            ref={scrubRef}
            type="range"
            min={0}
            max={totalDuration}
            step={0.05}
            defaultValue={0}
            disabled={loadingMedia}
            onChange={(e) => handleSeek(parseFloat(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer accent-cyan-400"
          />

          <span
            ref={timeTextRef}
            className="w-24 shrink-0 text-right font-mono text-xs font-bold text-slate-300"
          >
            0.0s / {totalDuration.toFixed(1)}s
          </span>
        </div>
      </div>
    </div>
  )
}