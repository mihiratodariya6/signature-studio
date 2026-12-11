import React, { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Lock,
  Magnet,
  Music,
  Pause,
  Play,
  Scissors,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { DEFAULT_TIMELINE_VIEWPORT, type TimelineViewportState } from '../../types/timeline'
import type { StudioLayer, TypographyProject } from '../../types/typography'
import type { AudioTrackClip } from '../../types/voice'

interface TimelineEditorProps {
  project: TypographyProject
  selectedLayerId: string | null
  selectedAudioId: string | null
  currentTimeRef: React.RefObject<number>
  isPlaying: boolean
  onTogglePlay: () => void
  onSeek: (time: number) => void
  onSelectLayer: (id: string | null) => void
  onSelectAudio: (id: string | null) => void
  onUpdateLayerTiming: (id: string, startTime: number, endTime: number) => void
  onSplitLayer: (id: string, splitTime: number) => void
  onToggleLayerVisible: (id: string) => void
  onToggleLayerLock: (id: string) => void
  onDeleteLayer: (id: string) => void
  onUpdateAudioTiming: (id: string, patch: Partial<AudioTrackClip>) => void
  onSplitAudio: (id: string, splitTime: number) => void
  onToggleAudioMute: (id: string) => void
  onDeleteAudio: (id: string) => void
  onUpdateDuration: (duration: number) => void
}

type ClipDragKind = 'move' | 'trimLeft' | 'trimRight'

interface ActiveClipDrag {
  targetType: 'layer' | 'audio'
  id: string
  kind: ClipDragKind
  startClientX: number
  origStart: number
  origEnd: number
  origTrimStart: number
  origTrimEnd: number
  sourceDuration: number
}

export const TimelineEditor: React.FC<TimelineEditorProps> = ({
  project,
  selectedLayerId,
  selectedAudioId,
  currentTimeRef,
  isPlaying,
  onTogglePlay,
  onSeek,
  onSelectLayer,
  onSelectAudio,
  onUpdateLayerTiming,
  onSplitLayer,
  onToggleLayerVisible,
  onToggleLayerLock,
  onDeleteLayer,
  onUpdateAudioTiming,
  onSplitAudio,
  onToggleAudioMute,
  onDeleteAudio,
  onUpdateDuration,
}) => {
  const [viewport, setViewport] = useState<TimelineViewportState>(DEFAULT_TIMELINE_VIEWPORT)
  const [collapsed, setCollapsed] = useState(false)

  const tracksScrollRef = useRef<HTMLDivElement>(null)
  const playheadRef = useRef<HTMLDivElement>(null)
  const timeReadoutRef = useRef<HTMLSpanElement>(null)
  const zoomRef = useRef(viewport.zoomPxPerSec)
  const dragRef = useRef<ActiveClipDrag | null>(null)
  const scrubbingRef = useRef(false)

  useEffect(() => {
    zoomRef.current = viewport.zoomPxPerSec
  }, [viewport.zoomPxPerSec])

  // 60fps Playhead DOM sync without React re-renders
  useEffect(() => {
    let rafId = 0
    const syncPlayhead = () => {
      const t = currentTimeRef.current
      if (playheadRef.current) {
        playheadRef.current.style.transform = `translateX(${t * zoomRef.current}px)`
      }
      if (timeReadoutRef.current) {
        timeReadoutRef.current.textContent = `${t.toFixed(2)}s`
      }
      rafId = requestAnimationFrame(syncPlayhead)
    }
    rafId = requestAnimationFrame(syncPlayhead)
    return () => cancelAnimationFrame(rafId)
  }, [currentTimeRef])

  const totalWidthPx = Math.max(520, Math.ceil((project.duration + 1) * viewport.zoomPxPerSec))

  const snapTime = (candidate: number, ignoreId: string): number => {
    let best = candidate
    let bestDist = viewport.snapThresholdSec

    if (viewport.snapToPlayhead) {
      const d = Math.abs(candidate - currentTimeRef.current)
      if (d < bestDist) {
        best = currentTimeRef.current
        bestDist = d
      }
    }

    if (viewport.snapToClips) {
      for (const l of project.layers) {
        if (l.id === ignoreId) continue
        if (Math.abs(candidate - l.startTime) < bestDist) {
          best = l.startTime
          bestDist = Math.abs(candidate - l.startTime)
        }
        if (Math.abs(candidate - l.endTime) < bestDist) {
          best = l.endTime
          bestDist = Math.abs(candidate - l.endTime)
        }
      }
      for (const a of project.audioTracks) {
        if (a.id === ignoreId) continue
        const aEnd = a.startTime + (a.trimEnd - a.trimStart)
        if (Math.abs(candidate - a.startTime) < bestDist) {
          best = a.startTime
          bestDist = Math.abs(candidate - a.startTime)
        }
        if (Math.abs(candidate - aEnd) < bestDist) {
          best = aEnd
          bestDist = Math.abs(candidate - aEnd)
        }
      }
    }

    return Number(Math.max(0, Math.min(project.duration, best)).toFixed(2))
  }

  const seekFromClientX = (clientX: number) => {
    const container = tracksScrollRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    const xInTracks = clientX - rect.left + container.scrollLeft
    const nextTime = Math.max(0, Math.min(project.duration, xInTracks / viewport.zoomPxPerSec))
    onSeek(Number(nextTime.toFixed(3)))
  }

  const startClipDrag = (
    e: React.PointerEvent,
    targetType: 'layer' | 'audio',
    id: string,
    kind: ClipDragKind,
    origStart: number,
    origEnd: number,
    origTrimStart: number = 0,
    origTrimEnd: number = 0,
    sourceDuration: number = 0
  ) => {
    e.stopPropagation()
    e.preventDefault()
    if (targetType === 'layer') {
      onSelectLayer(id)
      onSelectAudio(null)
    } else {
      onSelectAudio(id)
    }
    dragRef.current = {
      targetType,
      id,
      kind,
      startClientX: e.clientX,
      origStart,
      origEnd,
      origTrimStart,
      origTrimEnd,
      sourceDuration,
    }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const handleGlobalPointerMove = (e: React.PointerEvent) => {
    if (scrubbingRef.current) {
      seekFromClientX(e.clientX)
      return
    }
    const d = dragRef.current
    if (!d) return

    const deltaSec = (e.clientX - d.startClientX) / viewport.zoomPxPerSec

    if (d.targetType === 'layer') {
      const span = Math.max(0.2, d.origEnd - d.origStart)
      if (d.kind === 'move') {
        let nextStart = Math.max(0, Math.min(project.duration - span, d.origStart + deltaSec))
        nextStart = snapTime(nextStart, d.id)
        const nextEnd = Number(Math.min(project.duration, nextStart + span).toFixed(2))
        onUpdateLayerTiming(d.id, nextStart, nextEnd)
      } else if (d.kind === 'trimLeft') {
        let nextStart = Math.max(0, Math.min(d.origEnd - 0.2, d.origStart + deltaSec))
        nextStart = snapTime(nextStart, d.id)
        onUpdateLayerTiming(d.id, Math.min(nextStart, d.origEnd - 0.2), d.origEnd)
      } else if (d.kind === 'trimRight') {
        let nextEnd = Math.max(d.origStart + 0.2, Math.min(project.duration, d.origEnd + deltaSec))
        nextEnd = snapTime(nextEnd, d.id)
        onUpdateLayerTiming(d.id, d.origStart, Math.max(d.origStart + 0.2, nextEnd))
      }
    } else {
      const clipDur = Math.max(0.2, d.origTrimEnd - d.origTrimStart)
      if (d.kind === 'move') {
        let nextStart = Math.max(0, Math.min(project.duration - 0.2, d.origStart + deltaSec))
        nextStart = snapTime(nextStart, d.id)
        onUpdateAudioTiming(d.id, { startTime: nextStart })
      } else if (d.kind === 'trimLeft') {
        const clampedDelta = Math.max(-d.origTrimStart, Math.min(clipDur - 0.2, deltaSec))
        const nextStart = Number(Math.max(0, d.origStart + clampedDelta).toFixed(2))
        const nextTrimStart = Number(Math.max(0, d.origTrimStart + clampedDelta).toFixed(2))
        onUpdateAudioTiming(d.id, { startTime: nextStart, trimStart: nextTrimStart })
      } else if (d.kind === 'trimRight') {
        const nextTrimEnd = Number(
          Math.max(d.origTrimStart + 0.2, Math.min(d.sourceDuration, d.origTrimEnd + deltaSec)).toFixed(2)
        )
        onUpdateAudioTiming(d.id, { trimEnd: nextTrimEnd })
      }
    }
  }

  const handleGlobalPointerUp = () => {
    dragRef.current = null
    scrubbingRef.current = false
  }

  const handleSplitSelected = () => {
    const t = currentTimeRef.current
    if (selectedAudioId) {
      onSplitAudio(selectedAudioId, t)
    } else if (selectedLayerId) {
      onSplitLayer(selectedLayerId, t)
    }
  }

  const sortedLayers = [...project.layers].sort((a, b) => b.zIndex - a.zIndex)
  const rulerTicks: number[] = []
  const tickStep = viewport.zoomPxPerSec >= 110 ? 0.5 : viewport.zoomPxPerSec >= 60 ? 1 : 2
  for (let sec = 0; sec <= project.duration + 0.001; sec += tickStep) {
    rulerTicks.push(Number(sec.toFixed(1)))
  }

  const getLayerTrackColor = (layer: StudioLayer) => {
    if (layer.kind === 'text') return 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
    if (layer.kind === 'shape') return 'border-violet-400/70 bg-violet-500/20 text-violet-100'
    return 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
  }

  return (
    <section
      onPointerMove={handleGlobalPointerMove}
      onPointerUp={handleGlobalPointerUp}
      onPointerCancel={handleGlobalPointerUp}
      className="border-t border-slate-800/90 bg-[#090D12] text-xs select-none"
    >
      {/* Timeline Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0D131A] px-3 py-1.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#111820] px-2 py-1 text-[10px] font-bold text-slate-200 hover:border-cyan-400"
          >
            {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            Timeline
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className="flex h-6 w-6 items-center justify-center rounded-md bg-cyan-400 text-slate-950"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>

          <span className="font-mono text-[11px] font-bold text-cyan-300">
            <span ref={timeReadoutRef}>0.00s</span>
            <span className="text-slate-500"> / {project.duration.toFixed(1)}s</span>
          </span>

          <button
            type="button"
            disabled={!selectedLayerId && !selectedAudioId}
            onClick={handleSplitSelected}
            title="Split Selected Clip at Playhead"
            className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#111820] px-2 py-1 text-[10px] font-bold text-slate-200 hover:border-cyan-400 disabled:opacity-35"
          >
            <Scissors className="h-3 w-3 text-cyan-300" />
            Split
          </button>

          <button
            type="button"
            onClick={() =>
              setViewport((v) => ({
                ...v,
                snapToPlayhead: !v.snapToPlayhead,
                snapToClips: !v.snapToClips,
              }))
            }
            title="Toggle Magnetic Snapping"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold ${
              viewport.snapToPlayhead
                ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-800 bg-[#111820] text-slate-400'
            }`}
          >
            <Magnet className="h-3 w-3" />
            Snap
          </button>
        </div>

        {/* Right Timeline Controls: Track Height, Duration, Zoom */}
        <div className="flex items-center gap-2">
          <label className="hidden items-center gap-1 text-[10px] text-slate-400 sm:inline-flex">
            <span>Dur:</span>
            <input
              type="number"
              min={1}
              max={120}
              step={0.5}
              value={project.duration}
              onChange={(e) =>
                onUpdateDuration(Math.max(1, Math.min(120, parseFloat(e.target.value) || 6)))
              }
              className="w-12 rounded border border-slate-800 bg-[#0A0F14] px-1 py-0.5 font-mono text-[10px] text-white"
            />
            <span>s</span>
          </label>

          <button
            type="button"
            onClick={() =>
              setViewport((v) => ({
                ...v,
                trackHeightPx: v.trackHeightPx <= 38 ? 48 : 36,
              }))
            }
            className="hidden rounded-md border border-slate-800 bg-[#111820] px-2 py-1 text-[10px] font-semibold text-slate-300 hover:text-white md:inline-block"
          >
            Height: {viewport.trackHeightPx <= 38 ? 'Compact' : 'Tall'}
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setViewport((v) => ({ ...v, zoomPxPerSec: Math.max(35, v.zoomPxPerSec - 20) }))
              }
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Zoom Out Timeline"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={35}
              max={200}
              value={viewport.zoomPxPerSec}
              onChange={(e) =>
                setViewport((v) => ({ ...v, zoomPxPerSec: parseInt(e.target.value, 10) }))
              }
              className="w-16 accent-cyan-400 sm:w-24"
            />
            <button
              type="button"
              onClick={() =>
                setViewport((v) => ({ ...v, zoomPxPerSec: Math.min(200, v.zoomPxPerSec + 20) }))
              }
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Zoom In Timeline"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Multi-Track Timeline Body */}
      {!collapsed && (
        <div className="flex max-h-56 overflow-y-auto">
          {/* Left Track Headers Column */}
          <div className="w-36 shrink-0 border-r border-slate-800/90 bg-[#0B1016] sm:w-44">
            {/* Ruler corner spacer */}
            <div className="flex h-7 items-center border-b border-slate-800/80 px-2.5 text-[10px] font-bold uppercase text-slate-500">
              Tracks ({sortedLayers.length + project.audioTracks.length})
            </div>

            {/* Layer Track Headers */}
            {sortedLayers.map((layer) => (
              <div
                key={layer.id}
                style={{ height: viewport.trackHeightPx }}
                onClick={() => {
                  onSelectLayer(layer.id)
                  onSelectAudio(null)
                }}
                className={`flex cursor-pointer items-center justify-between gap-1 border-b border-slate-800/60 px-2 ${
                  selectedLayerId === layer.id ? 'bg-cyan-500/10' : 'hover:bg-slate-900/60'
                }`}
              >
                <span className="truncate text-[11px] font-semibold text-slate-200">
                  {layer.name}
                </span>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onToggleLayerVisible(layer.id)
                    }}
                    className={`p-0.5 ${layer.visible ? 'text-slate-400' : 'text-slate-600'}`}
                  >
                    {layer.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onToggleLayerLock(layer.id)
                    }}
                    className={`p-0.5 ${layer.locked ? 'text-amber-300' : 'text-slate-500'}`}
                  >
                    {layer.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDeleteLayer(layer.id)
                    }}
                    className="p-0.5 text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}

            {/* Audio Track Headers */}
            {project.audioTracks.map((audio) => (
              <div
                key={audio.id}
                style={{ height: viewport.trackHeightPx }}
                onClick={() => onSelectAudio(audio.id)}
                className={`flex cursor-pointer items-center justify-between gap-1 border-b border-slate-800/60 px-2 ${
                  selectedAudioId === audio.id ? 'bg-amber-500/10' : 'hover:bg-slate-900/60'
                }`}
              >
                <span className="inline-flex min-w-0 items-center gap-1 truncate text-[11px] font-semibold text-amber-200">
                  <Music className="h-3 w-3 shrink-0" />
                  <span className="truncate">{audio.name}</span>
                </span>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onToggleAudioMute(audio.id)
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
                      onDeleteAudio(audio.id)
                    }}
                    className="p-0.5 text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Right Scrollable Timeline Clips & Playhead Area */}
          <div ref={tracksScrollRef} className="relative flex-1 overflow-x-auto bg-[#070B0F]">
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
                    style={{ left: sec * viewport.zoomPxPerSec }}
                    className="absolute bottom-0 top-0 border-l border-slate-700/70 pl-1 pt-1 font-mono text-[9px] text-slate-400"
                  >
                    {sec}s
                  </div>
                ))}
              </div>

              {/* Layer Tracks */}
              {sortedLayers.map((layer) => {
                const leftPx = layer.startTime * viewport.zoomPxPerSec
                const widthPx = Math.max(
                  18,
                  (layer.endTime - layer.startTime) * viewport.zoomPxPerSec
                )
                const isSelected = selectedLayerId === layer.id
                return (
                  <div
                    key={layer.id}
                    style={{ height: viewport.trackHeightPx }}
                    className="relative border-b border-slate-800/50"
                  >
                    <div
                      style={{ left: leftPx, width: widthPx }}
                      onPointerDown={(e) => {
                        if (layer.locked) return
                        startClipDrag(
                          e,
                          'layer',
                          layer.id,
                          'move',
                          layer.startTime,
                          layer.endTime
                        )
                      }}
                      className={`absolute bottom-1 top-1 flex items-center overflow-hidden rounded-md border px-2 transition-shadow ${getLayerTrackColor(
                        layer
                      )} ${isSelected ? 'ring-1 ring-white/80' : ''} ${
                        layer.locked ? 'cursor-not-allowed opacity-60' : 'cursor-grab active:cursor-grabbing'
                      }`}
                    >
                      {/* Left Trim Handle */}
                      {!layer.locked && (
                        <div
                          onPointerDown={(e) =>
                            startClipDrag(
                              e,
                              'layer',
                              layer.id,
                              'trimLeft',
                              layer.startTime,
                              layer.endTime
                            )
                          }
                          className="absolute bottom-0 left-0 top-0 w-2 cursor-ew-resize bg-white/15 hover:bg-cyan-300/60"
                        />
                      )}

                      <span className="truncate text-[10px] font-bold">
                        {layer.kind === 'text' ? layer.text : layer.name}
                      </span>

                      {/* Keyframe Diamond Markers */}
                      {layer.keyframes.map((kf) => (
                        <span
                          key={kf.id}
                          title={`Keyframe: ${kf.property} @ ${kf.time.toFixed(2)}s`}
                          style={{ left: kf.time * viewport.zoomPxPerSec }}
                          className="pointer-events-none absolute bottom-1 h-2 w-2 -translate-x-1/2 rotate-45 bg-amber-300 shadow"
                        />
                      ))}

                      {/* Right Trim Handle */}
                      {!layer.locked && (
                        <div
                          onPointerDown={(e) =>
                            startClipDrag(
                              e,
                              'layer',
                              layer.id,
                              'trimRight',
                              layer.startTime,
                              layer.endTime
                            )
                          }
                          className="absolute bottom-0 right-0 top-0 w-2 cursor-ew-resize bg-white/15 hover:bg-cyan-300/60"
                        />
                      )}
                    </div>
                  </div>
                )
              })}

              {/* Audio Tracks with Waveforms */}
              {project.audioTracks.map((audio) => {
                const clipDur = Math.max(0.1, audio.trimEnd - audio.trimStart)
                const leftPx = audio.startTime * viewport.zoomPxPerSec
                const widthPx = Math.max(20, clipDur * viewport.zoomPxPerSec)
                const isSelected = selectedAudioId === audio.id
                return (
                  <div
                    key={audio.id}
                    style={{ height: viewport.trackHeightPx }}
                    className="relative border-b border-slate-800/50"
                  >
                    <div
                      style={{ left: leftPx, width: widthPx }}
                      onPointerDown={(e) => {
                        if (audio.locked) return
                        startClipDrag(
                          e,
                          'audio',
                          audio.id,
                          'move',
                          audio.startTime,
                          audio.startTime + clipDur,
                          audio.trimStart,
                          audio.trimEnd,
                          audio.sourceDuration
                        )
                      }}
                      className={`absolute bottom-1 top-1 flex items-end gap-[1px] overflow-hidden rounded-md border px-1.5 pb-1 ${
                        audio.role === 'voice'
                          ? 'border-amber-400/70 bg-amber-500/15'
                          : audio.role === 'sfx'
                            ? 'border-violet-400/70 bg-violet-500/15'
                            : 'border-emerald-400/70 bg-emerald-500/15'
                      } ${isSelected ? 'ring-1 ring-white/80' : ''} ${
                        audio.muted ? 'opacity-40' : ''
                      } ${audio.locked ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}`}
                    >
                      {/* Left Trim Handle */}
                      {!audio.locked && (
                        <div
                          onPointerDown={(e) =>
                            startClipDrag(
                              e,
                              'audio',
                              audio.id,
                              'trimLeft',
                              audio.startTime,
                              audio.startTime + clipDur,
                              audio.trimStart,
                              audio.trimEnd,
                              audio.sourceDuration
                            )
                          }
                          className="absolute bottom-0 left-0 top-0 z-10 w-2 cursor-ew-resize bg-white/15 hover:bg-amber-300/60"
                        />
                      )}

                      {/* Waveform Bars */}
                      {audio.waveformPeaks.slice(0, 64).map((peak, i) => (
                        <div
                          key={i}
                          style={{ height: `${Math.max(12, Math.round(peak * 85))}%` }}
                          className={`flex-1 rounded-t-sm ${
                            audio.role === 'voice'
                              ? 'bg-amber-300/75'
                              : audio.role === 'sfx'
                                ? 'bg-violet-300/75'
                                : 'bg-emerald-300/75'
                          }`}
                        />
                      ))}

                      {/* Right Trim Handle */}
                      {!audio.locked && (
                        <div
                          onPointerDown={(e) =>
                            startClipDrag(
                              e,
                              'audio',
                              audio.id,
                              'trimRight',
                              audio.startTime,
                              audio.startTime + clipDur,
                              audio.trimStart,
                              audio.trimEnd,
                              audio.sourceDuration
                            )
                          }
                          className="absolute bottom-0 right-0 top-0 z-10 w-2 cursor-ew-resize bg-white/15 hover:bg-amber-300/60"
                        />
                      )}
                    </div>
                  </div>
                )
              })}

              {/* 60fps Vertical Playhead Indicator */}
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