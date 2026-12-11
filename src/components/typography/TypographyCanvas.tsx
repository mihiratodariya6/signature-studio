import React, { useEffect, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import type { StudioLayer, TypographyProject } from '../../types/typography'
import { renderTypographyScene } from '../../engines/typography/canvasRenderer'
import type { LayerScreenBounds } from '../../engines/typography/textRenderer'

type MediaElementMap = Map<string, HTMLImageElement | HTMLVideoElement>
type LayerTransformPatch = Partial<Pick<StudioLayer, 'x' | 'y' | 'scale' | 'rotation'>>

interface TypographyCanvasProps {
  project: TypographyProject
  selectedLayerId: string | null
  onSelectLayer: (layerId: string | null) => void
  onUpdateLayerTransform: (layerId: string, patch: LayerTransformPatch) => void
  currentTimeRef: React.RefObject<number>
  isPlaying: boolean
  onTogglePlay: () => void
  onSeek: (time: number) => void
  isPreviewOnly: boolean
  mediaElementsRef: React.RefObject<MediaElementMap>
}

type DragMode = 'none' | 'move' | 'scale' | 'rotate'

function getCanvasPoint(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number
): { x: number; y: number } | null {
  const rect = canvas.getBoundingClientRect()
  if (!rect.width || !rect.height) return null
  return {
    x: ((clientX - rect.left) / rect.width) * canvas.width,
    y: ((clientY - rect.top) / rect.height) * canvas.height,
  }
}

export const TypographyCanvas: React.FC<TypographyCanvasProps> = ({
  project,
  selectedLayerId,
  onSelectLayer,
  onUpdateLayerTransform,
  currentTimeRef,
  isPlaying,
  onTogglePlay,
  onSeek,
  isPreviewOnly,
  mediaElementsRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const boundsRef = useRef(new Map<string, LayerScreenBounds>())
  const projectRef = useRef(project)
  const selectedIdRef = useRef(selectedLayerId)
  const isPlayingRef = useRef(isPlaying)
  const previewOnlyRef = useRef(isPreviewOnly)
  const snapRef = useRef({ centerX: false, centerY: false })

  const dragRef = useRef<{
    mode: DragMode
    layerId: string | null
    startX: number
    startY: number
    initX: number
    initY: number
    initScale: number
    initRotation: number
    centerPxX: number
    centerPxY: number
    startDist: number
    startAngle: number
  }>({
    mode: 'none',
    layerId: null,
    startX: 0,
    startY: 0,
    initX: 50,
    initY: 50,
    initScale: 1,
    initRotation: 0,
    centerPxX: 0,
    centerPxY: 0,
    startDist: 1,
    startAngle: 0,
  })

  const [zoom, setZoom] = useState<number>(1)
  const [cursor, setCursor] = useState<'default' | 'grab' | 'grabbing' | 'nwse-resize' | 'crosshair'>(
    'default'
  )
  const [displayTime, setDisplayTime] = useState<number>(0)

  useEffect(() => {
    projectRef.current = project
  }, [project])

  useEffect(() => {
    selectedIdRef.current = selectedLayerId
  }, [selectedLayerId])

  useEffect(() => {
    isPlayingRef.current = isPlaying
  }, [isPlaying])

  useEffect(() => {
    previewOnlyRef.current = isPreviewOnly
  }, [isPreviewOnly])

  // Load any new background or layer image/video elements into mediaElementsRef
  useEffect(() => {
    const map = mediaElementsRef.current
    const registerMedia = (src: string | null, isVideo: boolean) => {
      if (!src || map.has(src)) return
      if (isVideo) {
        const vid = document.createElement('video')
        vid.src = src
        vid.muted = true
        vid.loop = true
        vid.playsInline = true
        vid.preload = 'auto'
        map.set(src, vid)
      } else {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.src = src
        map.set(src, img)
      }
    }

    if (project.background.type === 'image') {
      registerMedia(project.background.mediaSrc, false)
    } else if (project.background.type === 'video') {
      registerMedia(project.background.mediaSrc, true)
    }

    for (const layer of project.layers) {
      if (layer.kind === 'image') registerMedia(layer.src, false)
      if (layer.kind === 'video') registerMedia(layer.src, true)
    }
  }, [project.background, project.layers, mediaElementsRef])

  // High-performance rAF rendering loop (no React state updates per animation frame)
  useEffect(() => {
    let rafId = 0
    let lastTs = performance.now()
    let lastUiSync = 0

    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000)
      lastTs = now

      const proj = projectRef.current
      if (isPlayingRef.current) {
        let nextT = currentTimeRef.current + dt
        if (nextT >= proj.duration) {
          nextT = 0
        }
        currentTimeRef.current = nextT
      }

      // Keep background/layer videos synced smoothly
      mediaElementsRef.current.forEach((el) => {
        if (el instanceof HTMLVideoElement) {
          if (isPlayingRef.current && el.paused && el.readyState >= 2) {
            el.play().catch(() => {})
          } else if (!isPlayingRef.current && !el.paused) {
            el.pause()
          }
        }
      })

      const canvas = canvasRef.current
      if (canvas) {
        // Preview resolution capped at 1080px max edge for smooth mobile & PC 60fps
        const maxEdge = 1080
        const scale = Math.min(1, maxEdge / Math.max(proj.width, proj.height))
        const targetW = Math.max(240, Math.round(proj.width * scale))
        const targetH = Math.max(240, Math.round(proj.height * scale))
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW
          canvas.height = targetH
        }

        const ctx = canvas.getContext('2d')
        if (ctx) {
          const result = renderTypographyScene(ctx, proj, currentTimeRef.current, {
            showTransparentCheckerboard: true,
            selectedLayerId: previewOnlyRef.current ? null : selectedIdRef.current,
            snapGuides: snapRef.current,
            mediaElements: mediaElementsRef.current,
          })
          boundsRef.current = result.boundsMap
        }
      }

      if (now - lastUiSync >= 80) {
        lastUiSync = now
        const t = currentTimeRef.current
        setDisplayTime((prev) => (Math.abs(prev - t) >= 0.04 ? t : prev))
      }

      rafId = requestAnimationFrame(loop)
    }

    rafId = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafId)
  }, [currentTimeRef, mediaElementsRef])

  const hitTestPoint = (
    pt: { x: number; y: number },
    canvasW: number,
    canvasH: number
  ): { mode: DragMode; layerId: string | null } => {
    const sf = Math.min(canvasW, canvasH) / 1080

    // 1. Check selected layer's handles first
    if (selectedIdRef.current) {
      const sel = boundsRef.current.get(selectedIdRef.current)
      if (sel) {
        // Rotate point into layer's local space
        const dx = pt.x - sel.centerX
        const dy = pt.y - sel.centerY
        const rad = (-sel.rotation * Math.PI) / 180
        const lx = dx * Math.cos(rad) - dy * Math.sin(rad)
        const ly = dx * Math.sin(rad) + dy * Math.cos(rad)
        const hw = sel.width / 2
        const hh = sel.height / 2

        const rotDist = Math.max(26, 38 * sf)
        const handleHit = Math.max(20, 24 * sf)

        if (Math.hypot(lx, ly - (-hh - rotDist)) <= handleHit) {
          return { mode: 'rotate', layerId: sel.layerId }
        }

        const corners: Array<[number, number]> = [
          [-hw, -hh],
          [hw, -hh],
          [hw, hh],
          [-hw, hh],
        ]
        for (const [cx, cy] of corners) {
          if (Math.hypot(lx - cx, ly - cy) <= handleHit) {
            return { mode: 'scale', layerId: sel.layerId }
          }
        }
      }
    }

    // 2. Check all layers top-to-bottom by zIndex
    const layersTopDown = [...projectRef.current.layers].sort((a, b) => b.zIndex - a.zIndex)
    for (const layer of layersTopDown) {
      const b = boundsRef.current.get(layer.id)
      if (!b) continue
      const dx = pt.x - b.centerX
      const dy = pt.y - b.centerY
      const rad = (-b.rotation * Math.PI) / 180
      const lx = dx * Math.cos(rad) - dy * Math.sin(rad)
      const ly = dx * Math.sin(rad) + dy * Math.cos(rad)
      if (Math.abs(lx) <= b.width / 2 + 12 && Math.abs(ly) <= b.height / 2 + 12) {
        return { mode: 'move', layerId: layer.id }
      }
    }

    return { mode: 'none', layerId: null }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (previewOnlyRef.current) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pt = getCanvasPoint(canvas, e.clientX, e.clientY)
    if (!pt) return

    const hit = hitTestPoint(pt, canvas.width, canvas.height)
    if (!hit.layerId) {
      onSelectLayer(null)
      return
    }

    onSelectLayer(hit.layerId)
    const targetLayer = projectRef.current.layers.find((l) => l.id === hit.layerId)
    const bounds = boundsRef.current.get(hit.layerId)
    if (!targetLayer || targetLayer.locked || !bounds) return

    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)

    dragRef.current = {
      mode: hit.mode,
      layerId: hit.layerId,
      startX: pt.x,
      startY: pt.y,
      initX: targetLayer.x,
      initY: targetLayer.y,
      initScale: targetLayer.scale,
      initRotation: targetLayer.rotation,
      centerPxX: bounds.centerX,
      centerPxY: bounds.centerY,
      startDist: Math.max(12, Math.hypot(pt.x - bounds.centerX, pt.y - bounds.centerY)),
      startAngle: Math.atan2(pt.y - bounds.centerY, pt.x - bounds.centerX),
    }

    setCursor(hit.mode === 'scale' ? 'nwse-resize' : hit.mode === 'rotate' ? 'crosshair' : 'grabbing')
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const pt = getCanvasPoint(canvas, e.clientX, e.clientY)
    if (!pt) return

    const d = dragRef.current
    if (d.mode === 'none' || !d.layerId) {
      if (previewOnlyRef.current) {
        setCursor('default')
        return
      }
      const hover = hitTestPoint(pt, canvas.width, canvas.height)
      setCursor(
        hover.mode === 'scale'
          ? 'nwse-resize'
          : hover.mode === 'rotate'
            ? 'crosshair'
            : hover.mode === 'move'
              ? 'grab'
              : 'default'
      )
      return
    }

    e.preventDefault()

    if (d.mode === 'move') {
      let nx = d.initX + ((pt.x - d.startX) / canvas.width) * 100
      let ny = d.initY + ((pt.y - d.startY) / canvas.height) * 100

      const snapX = Math.abs(nx - 50) < 1.8
      const snapY = Math.abs(ny - 50) < 1.8
      if (snapX) nx = 50
      if (snapY) ny = 50

      snapRef.current = { centerX: snapX, centerY: snapY }
      onUpdateLayerTransform(d.layerId, {
        x: Number(Math.max(2, Math.min(98, nx)).toFixed(1)),
        y: Number(Math.max(2, Math.min(98, ny)).toFixed(1)),
      })
    } else if (d.mode === 'scale') {
      const curDist = Math.max(10, Math.hypot(pt.x - d.centerPxX, pt.y - d.centerPxY))
      const factor = curDist / d.startDist
      const nextScale = Number(Math.max(0.15, Math.min(4, d.initScale * factor)).toFixed(2))
      onUpdateLayerTransform(d.layerId, { scale: nextScale })
    } else if (d.mode === 'rotate') {
      const curAngle = Math.atan2(pt.y - d.centerPxY, pt.x - d.centerPxX)
      const degDelta = ((curAngle - d.startAngle) * 180) / Math.PI
      let nextRot = Math.round(d.initRotation + degDelta)
      if (Math.abs(nextRot % 45) <= 3) {
        nextRot = Math.round(nextRot / 45) * 45
      }
      onUpdateLayerTransform(d.layerId, { rotation: nextRot })
    }
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId)
    }
    dragRef.current.mode = 'none'
    dragRef.current.layerId = null
    snapRef.current = { centerX: false, centerY: false }
    setCursor('default')
  }

  const frameStep = (deltaFrames: number) => {
    const stepSec = deltaFrames / project.fps
    const next = Math.max(0, Math.min(project.duration, currentTimeRef.current + stepSec))
    onSeek(Number(next.toFixed(3)))
    setDisplayTime(next)
  }

  return (
    <div className="flex h-full flex-col bg-[#06090D]">
      {/* Canvas Sub-Header: Resolution, Zoom, Fit */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0A0F14] px-3 py-1.5 text-[11px] text-slate-400">
        <div className="flex items-center gap-2">
          <span className="rounded bg-slate-800/90 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
            {project.aspectRatio.toUpperCase()} · {project.width}×{project.height}
          </span>
          <span className="hidden font-mono text-[10px] text-slate-500 sm:inline">
            {project.fps} FPS
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
            title="Zoom Out"
            className="rounded p-1 hover:bg-slate-800 hover:text-white"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="w-10 text-center font-mono text-[10px] text-slate-200">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
            title="Zoom In"
            className="rounded p-1 hover:bg-slate-800 hover:text-white"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            title="Fit to Screen"
            className="ml-1 inline-flex items-center gap-1 rounded border border-slate-800 bg-[#111820] px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-cyan-500/40 hover:text-white"
          >
            <Maximize2 className="h-3 w-3" />
            Fit
          </button>
        </div>
      </div>

      {/* Main Viewport Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-auto p-3 sm:p-5">
        <div
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
            transition: 'transform 120ms ease-out',
          }}
          className="flex items-center justify-center"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              cursor,
              maxHeight: '52vh',
              maxWidth: '100%',
            }}
            className="touch-none rounded-lg border border-slate-700/70 shadow-[0_18px_50px_-12px_rgba(0,0,0,0.85)]"
          />
        </div>
      </div>

      {/* Transport Playback Bar */}
      <div className="flex items-center gap-2 border-t border-slate-800/80 bg-[#0A0F14] px-3 py-2">
        <button
          type="button"
          onClick={onTogglePlay}
          title="Play / Pause (Space)"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-400 text-slate-950 transition hover:brightness-110"
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => {
            onSeek(0)
            setDisplayTime(0)
          }}
          title="Jump to Start"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-[#111820] text-slate-300 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <div className="hidden items-center gap-0.5 sm:flex">
          <button
            type="button"
            onClick={() => frameStep(-1)}
            title="Previous Frame"
            className="rounded-md border border-slate-800 bg-[#111820] p-1.5 text-slate-300 hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => frameStep(1)}
            title="Next Frame"
            className="rounded-md border border-slate-800 bg-[#111820] p-1.5 text-slate-300 hover:text-white"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(0.1, project.duration)}
          step={0.02}
          value={Math.min(project.duration, displayTime)}
          onChange={(e) => {
            const val = parseFloat(e.target.value)
            onSeek(val)
            setDisplayTime(val)
          }}
          className="h-1.5 flex-1 cursor-pointer accent-cyan-400"
        />

        <span className="shrink-0 font-mono text-[11px] text-slate-300">
          {displayTime.toFixed(2)}s / {project.duration.toFixed(1)}s
        </span>
      </div>
    </div>
  )
}