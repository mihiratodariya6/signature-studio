import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  Film,
  Mic,
  Music,
  Pause,
  Play,
  Scissors,
  Sparkles,
  Subtitles,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import type {
  S2VAudioTrack,
  S2VSubtitleCue,
  S2VTextOverlay,
  ScriptToVideoProject,
} from '../../types/scriptToVideo'
import { getSceneTimelineRanges } from '../../engines/scriptToVideo/sceneRenderer'
import { getTotalScenesDuration } from '../../services/scriptToVideo/scriptParserService'

interface S2VTimelineProps {
  project: ScriptToVideoProject
  currentTimeRef: React.RefObject<number>
  isPlaying: boolean
  selectedSceneId: string | null
  selectedOverlayId: string | null
  selectedAudioId: string | null
  onTogglePlay: () => void
  onSeek: (time: number) => void
  onSelectScene: (id: string) => void
  onSelectOverlay: (id: string | null) => void
  onSelectAudio: (id: string | null) => void
  onUpdateSceneDuration: (sceneId: string, durationSec: number) => void
  onSplitScene: (sceneId: string) => void
  onUpdateOverlayTiming: (id: string, startTime: number, endTime: number) => void
  onDeleteOverlay: (id: string) => void
  onUpdateSubtitleTiming: (id: string, startTime: number, endTime: number) => void
  onUpdateAudioTrack: (id: string, patch: Partial<S2VAudioTrack>) => void
  onSplitAudioTrack: (id: string, splitTime: number) => void
  onDeleteAudioTrack: (id: string) => void
}

type DragTarget =
  | {
      kind: 'scene-resize'
      id: string
      startX: number
      origDuration: number
    }
  | {
      kind: 'overlay'
      mode: 'move' | 'trimLeft' | 'trimRight'
      id: string
      startX: number
      origStart: number
      origEnd: number
    }
  | {
      kind: 'subtitle'
      mode: 'move' | 'trimLeft' | 'trimRight'
      id: string
      startX: number
      origStart: number
      origEnd: number
    }
  | {
      kind: 'audio'
      mode: 'move' | 'trimLeft' | 'trimRight'
      id: string
      startX: number
      origStart: number
      origTrimStart: number
      origTrimEnd: number
      sourceDuration: number
    }

export const S2VTimeline: React.FC<S2VTimelineProps> = ({
  project,
  currentTimeRef,
  isPlaying,
  selectedSceneId,
  selectedOverlayId,
  selectedAudioId,
  onTogglePlay,
  onSeek,
  onSelectScene,
  onSelectOverlay,
  onSelectAudio,
  onUpdateSceneDuration,
  onSplitScene,
  onUpdateOverlayTiming,
  onDeleteOverlay,
  onUpdateSubtitleTiming,
  onUpdateAudioTrack,
  onSplitAudioTrack,
  onDeleteAudioTrack,
}) => {
  const [zoomPxPerSec, setZoomPxPerSec] = useState(56)
  const [collapsed, setCollapsed] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)
  const playheadRef = useRef<HTMLDivElement>(null)
  const readoutRef = useRef<HTMLSpanElement>(null)
  const zoomRef = useRef(zoomPxPerSec)
  const dragRef = useRef<DragTarget | null>(null)
  const scrubbingRef = useRef(false)

  useEffect(() => {
    zoomRef.current = zoomPxPerSec
  }, [zoomPxPerSec])

  const totalDuration = useMemo(
    () => getTotalScenesDuration(project.scenes),
    [project.scenes]
  )
  const sceneRanges = useMemo(
    () => getSceneTimelineRanges(project.scenes),
    [project.scenes]
  )

  // 60fps Playhead DOM sync without React re-renders
  useEffect(() => {
    let rafId = 0
    const tick = () => {
      const t = currentTimeRef.current
      if (playheadRef.current) {
        playheadRef.current.style.transform = `translateX(${t * zoomRef.current}px)`
      }
      if (readoutRef.current) {
        readoutRef.current.textContent = `${t.toFixed(2)}s`
      }
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [currentTimeRef])

  const totalWidthPx = Math.max(580, Math.ceil((totalDuration + 1.5) * zoomPxPerSec))

  const tickStep = zoomPxPerSec >= 100 ? 0.5 : zoomPxPerSec >= 55 ? 1 : 2
  const rulerTicks: number[] = []
  for (let sec = 0; sec <= totalDuration + 0.001; sec += tickStep) {
    rulerTicks.push(Number(sec.toFixed(1)))
  }

  const seekFromClientX = (clientX: number) => {
    const container = scrollRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    const x = clientX - rect.left + container.scrollLeft
    const nextTime = Math.max(0, Math.min(totalDuration, x / zoomPxPerSec))
    onSeek(Number(nextTime.toFixed(2)))
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (scrubbingRef.current) {
      seekFromClientX(e.clientX)
      return
    }
    const d = dragRef.current
    if (!d) return

    const deltaSec = (e.clientX - d.startX) / zoomPxPerSec

    if (d.kind === 'scene-resize') {
      const nextDur = Math.max(1, Math.min(30, Number((d.origDuration + deltaSec).toFixed(1))))
      onUpdateSceneDuration(d.id, nextDur)
    } else if (d.kind === 'overlay') {
      const span = Math.max(0.3, d.origEnd - d.origStart)
      if (d.mode === 'move') {
        const s = Math.max(0, Math.min(totalDuration - span, d.origStart + deltaSec))
        onUpdateOverlayTiming(d.id, Number(s.toFixed(2)), Number((s + span).toFixed(2)))
      } else if (d.mode === 'trimLeft') {
        const s = Math.max(0, Math.min(d.origEnd - 0.3, d.origStart + deltaSec))
        onUpdateOverlayTiming(d.id, Number(s.toFixed(2)), d.origEnd)
      } else {
        const end = Math.max(d.origStart + 0.3, Math.min(totalDuration, d.origEnd + deltaSec))
        onUpdateOverlayTiming(d.id, d.origStart, Number(end.toFixed(2)))
      }
    } else if (d.kind === 'subtitle') {
      const span = Math.max(0.25, d.origEnd - d.origStart)
      if (d.mode === 'move') {
        const s = Math.max(0, Math.min(totalDuration - span, d.origStart + deltaSec))
        onUpdateSubtitleTiming(d.id, Number(s.toFixed(2)), Number((s + span).toFixed(2)))
      } else if (d.mode === 'trimLeft') {
        const s = Math.max(0, Math.min(d.origEnd - 0.25, d.origStart + deltaSec))
        onUpdateSubtitleTiming(d.id, Number(s.toFixed(2)), d.origEnd)
      } else {
        const end = Math.max(d.origStart + 0.25, Math.min(totalDuration, d.origEnd + deltaSec))
        onUpdateSubtitleTiming(d.id, d.origStart, Number(end.toFixed(2)))
      }
    } else if (d.kind === 'audio') {
      const clipDur = Math.max(0.2, d.origTrimEnd - d.origTrimStart)
      if (d.mode === 'move') {
        const nextStart = Math.max(0, Math.min(totalDuration, d.origStart + deltaSec))
        onUpdateAudioTrack(d.id, { startTime: Number(nextStart.toFixed(2)) })
      } else if (d.mode === 'trimLeft') {
        const clamped = Math.max(-d.origTrimStart, Math.min(clipDur - 0.2, deltaSec))
        onUpdateAudioTrack(d.id, {
          startTime: Number(Math.max(0, d.origStart + clamped).toFixed(2)),
          trimStart: Number(Math.max(0, d.origTrimStart + clamped).toFixed(2)),
        })
      } else {
        const nextEnd = Math.max(
          d.origTrimStart + 0.2,
          Math.min(d.sourceDuration, d.origTrimEnd + deltaSec)
        )
        onUpdateAudioTrack(d.id, { trimEnd: Number(nextEnd.toFixed(2)) })
      }
    }
  }

  const handlePointerUp = () => {
    dragRef.current = null
    scrubbingRef.current = false
  }

  const handleSplitSelected = () => {
    if (selectedAudioId) {
      onSplitAudioTrack(selectedAudioId, currentTimeRef.current)
    } else if (selectedSceneId) {
      onSplitScene(selectedSceneId)
    }
  }

  const renderOverlayClip = (ov: S2VTextOverlay) => {
    const left = ov.startTime * zoomPxPerSec
    const width = Math.max(22, (ov.endTime - ov.startTime) * zoomPxPerSec)
    const isSel = selectedOverlayId === ov.id

    return (
      <div
        key={ov.id}
        style={{ left, width }}
        onPointerDown={(e) => {
          if (ov.locked) return
          e.stopPropagation()
          onSelectOverlay(ov.id)
          onSelectAudio(null)
          dragRef.current = {
            kind: 'overlay',
            mode: 'move',
            id: ov.id,
            startX: e.clientX,
            origStart: ov.startTime,
            origEnd: ov.endTime,
          }
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        }}
        className={`absolute bottom-1 top-1 flex items-center overflow-hidden rounded-md border border-violet-400/70 bg-violet-500/20 px-2 text-violet-100 ${
          isSel ? 'ring-1 ring-white' : ''
        } ${ov.locked ? 'opacity-60' : 'cursor-grab active:cursor-grabbing'}`}
      >
        {!ov.locked && (
          <div
            onPointerDown={(e) => {
              e.stopPropagation()
              onSelectOverlay(ov.id)
              dragRef.current = {
                kind: 'overlay',
                mode: 'trimLeft',
                id: ov.id,
                startX: e.clientX,
                origStart: ov.startTime,
                origEnd: ov.endTime,
              }
              ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
            }}
            className="absolute bottom-0 left-0 top-0 w-2 cursor-ew-resize bg-white/15 hover:bg-violet-300"
          />
        )}
        <span className="truncate text-[10px] font-bold">{ov.text}</span>
        {!ov.locked && (
          <div
            onPointerDown={(e) => {
              e.stopPropagation()
              onSelectOverlay(ov.id)
              dragRef.current = {
                kind: 'overlay',
                mode: 'trimRight',
                id: ov.id,
                startX: e.clientX,
                origStart: ov.startTime,
                origEnd: ov.endTime,
              }
              ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
            }}
            className="absolute bottom-0 right-0 top-0 w-2 cursor-ew-resize bg-white/15 hover:bg-violet-300"
          />
        )}
      </div>
    )
  }

  const renderSubtitleClip = (cue: S2VSubtitleCue) => {
    const left = cue.startTime * zoomPxPerSec
    const width = Math.max(18, (cue.endTime - cue.startTime) * zoomPxPerSec)
    return (
      <div
        key={cue.id}
        style={{ left, width }}
        onPointerDown={(e) => {
          e.stopPropagation()
          onSeek(cue.startTime)
          dragRef.current = {
            kind: 'subtitle',
            mode: 'move',
            id: cue.id,
            startX: e.clientX,
            origStart: cue.startTime,
            origEnd: cue.endTime,
          }
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        }}
        className="absolute bottom-1 top-1 flex cursor-grab items-center overflow-hidden rounded border border-sky-400/60 bg-sky-500/20 px-1.5 text-sky-100 active:cursor-grabbing"
      >
        <div
          onPointerDown={(e) => {
            e.stopPropagation()
            dragRef.current = {
              kind: 'subtitle',
              mode: 'trimLeft',
              id: cue.id,
              startX: e.clientX,
              origStart: cue.startTime,
              origEnd: cue.endTime,
            }
            ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
          }}
          className="absolute bottom-0 left-0 top-0 w-1.5 cursor-ew-resize bg-white/10 hover:bg-sky-300"
        />
        <span className="truncate text-[9px] font-semibold">{cue.text}</span>
        <div
          onPointerDown={(e) => {
            e.stopPropagation()
            dragRef.current = {
              kind: 'subtitle',
              mode: 'trimRight',
              id: cue.id,
              startX: e.clientX,
              origStart: cue.startTime,
              origEnd: cue.endTime,
            }
            ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
          }}
          className="absolute bottom-0 right-0 top-0 w-1.5 cursor-ew-resize bg-white/10 hover:bg-sky-300"
        />
      </div>
    )
  }

  return (
    <section
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="select-none border-t border-slate-800/90 bg-[#090D12] text-xs"
    >
      {/* Timeline Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0D131A] px-3 py-1.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#111820] px-2 py-1 text-[10px] font-bold text-slate-200 hover:border-cyan-400"
          >
            {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            Multi-Track Timeline
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className="flex h-6 w-6 items-center justify-center rounded-md bg-cyan-400 text-slate-950"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>

          <span className="font-mono text-[11px] font-bold text-cyan-300">
            <span ref={readoutRef}>0.00s</span>
            <span className="text-slate-500"> / {totalDuration.toFixed(1)}s</span>
          </span>

          <button
            type="button"
            disabled={!selectedSceneId && !selectedAudioId}
            onClick={handleSplitSelected}
            title="Split selected scene or audio clip"
            className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#111820] px-2 py-1 text-[10px] font-bold text-slate-200 hover:border-cyan-400 disabled:opacity-35"
          >
            <Scissors className="h-3 w-3 text-cyan-300" />
            Split
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoomPxPerSec((z) => Math.max(28, z - 16))}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            title="Zoom Out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <input
            type="range"
            min={28}
            max={160}
            value={zoomPxPerSec}
            onChange={(e) => setZoomPxPerSec(parseInt(e.target.value, 10))}
            className="w-16 accent-cyan-400 sm:w-24"
          />
          <button
            type="button"
            onClick={() => setZoomPxPerSec((z) => Math.min(160, z + 16))}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            title="Zoom In"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="flex max-h-56 overflow-y-auto">
          {/* Left Track Labels */}
          <div className="w-36 shrink-0 border-r border-slate-800/90 bg-[#0B1016] sm:w-44">
            <div className="flex h-7 items-center border-b border-slate-800/80 px-2.5 text-[10px] font-bold uppercase text-slate-500">
              Timeline Tracks
            </div>

            {/* Visual Scenes Row Header */}
            <div className="flex h-10 items-center gap-1.5 border-b border-slate-800/60 px-2.5 text-[11px] font-bold text-cyan-300">
              <Film className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Scenes ({project.scenes.length})</span>
            </div>

            {/* Text Overlays Row Header */}
            <div className="flex h-9 items-center justify-between gap-1 border-b border-slate-800/60 px-2.5 text-[11px] font-bold text-violet-300">
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Type className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Overlays ({project.textOverlays.length})</span>
              </span>
              {selectedOverlayId && (
                <button
                  type="button"
                  title="Delete selected text overlay"
                  onClick={() => onDeleteOverlay(selectedOverlayId)}
                  className="text-slate-400 hover:text-red-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Subtitles Row Header */}
            <div className="flex h-9 items-center gap-1.5 border-b border-slate-800/60 px-2.5 text-[11px] font-bold text-sky-300">
              <Subtitles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Captions ({project.subtitles.length})</span>
            </div>

            {/* Audio Tracks Headers */}
            {project.audioTracks.map((audio) => (
              <div
                key={audio.id}
                onClick={() => {
                  onSelectAudio(audio.id)
                  onSelectOverlay(null)
                }}
                className={`flex h-9 cursor-pointer items-center justify-between gap-1 border-b border-slate-800/60 px-2 ${
                  selectedAudioId === audio.id ? 'bg-amber-500/10' : 'hover:bg-slate-900/60'
                }`}
              >
                <span
                  className={`inline-flex min-w-0 items-center gap-1 truncate text-[10px] font-bold ${
                    audio.role === 'voiceover'
                      ? 'text-amber-300'
                      : audio.role === 'sfx'
                        ? 'text-violet-300'
                        : 'text-emerald-300'
                  }`}
                >
                  {audio.role === 'voiceover' ? (
                    <Mic className="h-3 w-3 shrink-0" />
                  ) : audio.role === 'sfx' ? (
                    <Sparkles className="h-3 w-3 shrink-0" />
                  ) : (
                    <Music className="h-3 w-3 shrink-0" />
                  )}
                  <span className="truncate">{audio.name}</span>
                </span>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onUpdateAudioTrack(audio.id, { muted: !audio.muted })
                    }}
                    className={`p-0.5 ${audio.muted ? 'text-red-400' : 'text-emerald-300'}`}
                  >
                    {audio.muted ? (
                      <VolumeX className="h-3 w-3" />
                    ) : (
                      <Volume2 className="h-3 w-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDeleteAudioTrack(audio.id)
                    }}
                    className="p-0.5 text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Right Scrollable Track Clips */}
          <div ref={scrollRef} className="relative flex-1 overflow-x-auto bg-[#070B0F]">
            <div style={{ width: totalWidthPx }} className="relative min-h-full">
              {/* Time Ruler */}
              <div
                onPointerDown={(e) => {
                  scrubbingRef.current = true
                  seekFromClientX(e.clientX)
                }}
                className="relative h-7 cursor-ew-resize border-b border-slate-800/80 bg-[#0C1219]"
              >
                {rulerTicks.map((sec) => (
                  <div
                    key={sec}
                    style={{ left: sec * zoomPxPerSec }}
                    className="absolute bottom-0 top-0 border-l border-slate-700/70 pl-1 pt-1 font-mono text-[9px] text-slate-400"
                  >
                    {sec}s
                  </div>
                ))}
              </div>

              {/* Track 1: Visual Scenes Track */}
              <div className="relative h-10 border-b border-slate-800/50">
                {sceneRanges.map(({ scene, index, startTime, endTime }) => {
                  const left = startTime * zoomPxPerSec
                  const width = Math.max(24, (endTime - startTime) * zoomPxPerSec - 2)
                  const isSel = selectedSceneId === scene.id
                  const hasMedia = Boolean(scene.mediaAssetId)

                  return (
                    <div
                      key={scene.id}
                      style={{ left, width }}
                      onClick={() => {
                        onSelectScene(scene.id)
                        onSelectOverlay(null)
                        onSelectAudio(null)
                        onSeek(startTime)
                      }}
                      className={`absolute bottom-1 top-1 flex cursor-pointer items-center overflow-hidden rounded-md border px-2 transition ${
                        hasMedia
                          ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
                          : 'border-cyan-400/70 bg-cyan-500/15 text-cyan-100'
                      } ${isSel ? 'ring-1 ring-white' : ''}`}
                    >
                      <span className="truncate text-[10px] font-bold">
                        #{index + 1} · {scene.durationSec}s · {scene.title}
                      </span>

                      {/* Right Edge Resize Handle for Scene Duration */}
                      <div
                        title="Drag to resize scene duration"
                        onPointerDown={(e) => {
                          e.stopPropagation()
                          onSelectScene(scene.id)
                          dragRef.current = {
                            kind: 'scene-resize',
                            id: scene.id,
                            startX: e.clientX,
                            origDuration: scene.durationSec,
                          }
                          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
                        }}
                        className="absolute bottom-0 right-0 top-0 w-2 cursor-ew-resize bg-white/15 hover:bg-cyan-300"
                      />
                    </div>
                  )
                })}
              </div>

              {/* Track 2: Text Overlays Track */}
              <div className="relative h-9 border-b border-slate-800/50">
                {project.textOverlays.map(renderOverlayClip)}
              </div>

              {/* Track 3: Subtitles / Captions Track */}
              <div className="relative h-9 border-b border-slate-800/50">
                {project.subtitles.map(renderSubtitleClip)}
              </div>

              {/* Track 4+: Audio (Voiceover / Music / SFX) Tracks */}
              {project.audioTracks.map((audio) => {
                const clipDur = Math.max(0.15, audio.trimEnd - audio.trimStart)
                const left = audio.startTime * zoomPxPerSec
                const width = Math.max(20, clipDur * zoomPxPerSec)
                const isSel = selectedAudioId === audio.id

                return (
                  <div
                    key={audio.id}
                    className="relative h-9 border-b border-slate-800/50"
                  >
                    <div
                      style={{ left, width }}
                      onPointerDown={(e) => {
                        if (audio.locked) return
                        e.stopPropagation()
                        onSelectAudio(audio.id)
                        onSelectOverlay(null)
                        dragRef.current = {
                          kind: 'audio',
                          mode: 'move',
                          id: audio.id,
                          startX: e.clientX,
                          origStart: audio.startTime,
                          origTrimStart: audio.trimStart,
                          origTrimEnd: audio.trimEnd,
                          sourceDuration: audio.sourceDuration,
                        }
                        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
                      }}
                      className={`absolute bottom-1 top-1 flex items-end gap-[1px] overflow-hidden rounded-md border px-1.5 pb-1 ${
                        audio.role === 'voiceover'
                          ? 'border-amber-400/70 bg-amber-500/15'
                          : audio.role === 'sfx'
                            ? 'border-violet-400/70 bg-violet-500/15'
                            : 'border-emerald-400/70 bg-emerald-500/15'
                      } ${isSel ? 'ring-1 ring-white' : ''} ${
                        audio.muted ? 'opacity-35' : ''
                      } ${audio.locked ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}`}
                    >
                      {!audio.locked && (
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation()
                            onSelectAudio(audio.id)
                            dragRef.current = {
                              kind: 'audio',
                              mode: 'trimLeft',
                              id: audio.id,
                              startX: e.clientX,
                              origStart: audio.startTime,
                              origTrimStart: audio.trimStart,
                              origTrimEnd: audio.trimEnd,
                              sourceDuration: audio.sourceDuration,
                            }
                            ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
                          }}
                          className="absolute bottom-0 left-0 top-0 z-10 w-2 cursor-ew-resize bg-white/15 hover:bg-amber-300"
                        />
                      )}

                      {audio.waveformPeaks.slice(0, 56).map((pk, idx) => (
                        <div
                          key={idx}
                          style={{ height: `${Math.max(12, Math.round(pk * 85))}%` }}
                          className={`flex-1 rounded-t-sm ${
                            audio.role === 'voiceover'
                              ? 'bg-amber-300/80'
                              : audio.role === 'sfx'
                                ? 'bg-violet-300/80'
                                : 'bg-emerald-300/80'
                          }`}
                        />
                      ))}

                      {!audio.locked && (
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation()
                            onSelectAudio(audio.id)
                            dragRef.current = {
                              kind: 'audio',
                              mode: 'trimRight',
                              id: audio.id,
                              startX: e.clientX,
                              origStart: audio.startTime,
                              origTrimStart: audio.trimStart,
                              origTrimEnd: audio.trimEnd,
                              sourceDuration: audio.sourceDuration,
                            }
                            ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
                          }}
                          className="absolute bottom-0 right-0 top-0 z-10 w-2 cursor-ew-resize bg-white/15 hover:bg-amber-300"
                        />
                      )}
                    </div>
                  </div>
                )
              })}

              {/* 60fps Vertical Playhead */}
              <div
                ref={playheadRef}
                style={{ transform: 'translateX(0px)' }}
                className="pointer-events-none absolute bottom-0 top-0 z-20 w-[2px] bg-cyan-400 shadow-[0_0_8px_#00E5FF]"
              >
                <div className="h-3 w-3 -translate-x-[5px] rounded-b-sm bg-cyan-400" />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}