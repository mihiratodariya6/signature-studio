import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Clapperboard,
  Download,
  Image as ImageIcon,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react'
import { CAPTION_FONTS } from '../types/captions'

interface ScriptToVideoStudioProps {
  onBack: () => void
}

type AspectPreset = '9:16' | '16:9' | '1:1'

interface SceneItem {
  id: string
  text: string
  durationSec: number
  themeIndex: number
  imageUrl: string | null
}

interface SceneTheme {
  id: string
  name: string
  colors: [string, string, string]
  textColor: string
  accentColor: string
}

const SCENE_THEMES: SceneTheme[] = [
  {
    id: 'emerald-tech',
    name: 'Neon Tech',
    colors: ['#060D12', '#0E2430', '#061519'],
    textColor: '#FFFFFF',
    accentColor: '#22FF88',
  },
  {
    id: 'sunset-story',
    name: 'Sunset Story',
    colors: ['#1E0B24', '#661A46', '#D45538'],
    textColor: '#FFF7ED',
    accentColor: '#FDE047',
  },
  {
    id: 'royal-indigo',
    name: 'Royal Indigo',
    colors: ['#0A081E', '#1E1B4B', '#111827'],
    textColor: '#FFFFFF',
    accentColor: '#38BDF8',
  },
  {
    id: 'warm-amber',
    name: 'Warm Creator',
    colors: ['#181007', '#3B220B', '#120C06'],
    textColor: '#FEF3C7',
    accentColor: '#F59E0B',
  },
  {
    id: 'rose-reel',
    name: 'Rose Reels',
    colors: ['#1A0612', '#4C0D2E', '#14040E'],
    textColor: '#FFFFFF',
    accentColor: '#FB7185',
  },
  {
    id: 'mint-clean',
    name: 'Mint Slate',
    colors: ['#071412', '#0F2E28', '#050D0C'],
    textColor: '#ECFDF5',
    accentColor: '#34D399',
  },
]

const ASPECT_DIMS: Record<AspectPreset, { w: number; h: number }> = {
  '9:16': { w: 720, h: 1280 },
  '16:9': { w: 1280, h: 720 },
  '1:1': { w: 960, h: 960 },
}

const STARTER_SCRIPT = `Aaj aapne 30 second ma viral reel banavta shikhshe.
Pehla hook line aevu rakho ke lok scrolling rokine dekhe.
Pachhi short ane clear point aapo koi faltu vaat vagar.
Last ma simple action aapo ane Signature Studio thi HD ma export karo.`

function estimateSceneSeconds(text: string, speed: number): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length
  const base = Math.max(2.2, Math.min(8, words * 0.42 + 1.1))
  return Number((base / Math.max(0.6, speed)).toFixed(1))
}

function splitTextIntoScenes(raw: string, speed: number): SceneItem[] {
  const sentences = raw
    .split(/\r?\n|(?<=[.!?।॥])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

  const list = sentences.length ? sentences : ['Write your script to generate scenes.']

  return list.map((text, idx) => ({
    id: `scene-${idx}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text,
    durationSec: estimateSceneSeconds(text, speed),
    themeIndex: idx % SCENE_THEMES.length,
    imageUrl: null,
  }))
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (!words.length) return ['']
  const out: string[] = []
  let line = words[0]
  for (let i = 1; i < words.length; i++) {
    const test = `${line} ${words[i]}`
    if (ctx.measureText(test).width <= maxW) {
      line = test
    } else {
      out.push(line)
      line = words[i]
    }
  }
  out.push(line)
  return out
}

export const ScriptToVideoStudio: React.FC<ScriptToVideoStudioProps> = ({ onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imageCacheRef = useRef(new Map<string, HTMLImageElement>())
  const sceneImageInputRef = useRef<HTMLInputElement>(null)
  const activeUploadSceneIdRef = useRef<string | null>(null)
  const cancelExportRef = useRef(false)

  const [rawScript, setRawScript] = useState(STARTER_SCRIPT)
  const [voiceSpeed, setVoiceSpeed] = useState<number>(1.0)
  const [voiceLang, setVoiceLang] = useState<'hi-IN' | 'gu-IN' | 'en-IN'>('hi-IN')
  const [aspect, setAspect] = useState<AspectPreset>('9:16')
  const [fontFamily, setFontFamily] = useState<string>(
    CAPTION_FONTS[0]?.value || 'Montserrat, sans-serif'
  )
  const [scenes, setScenes] = useState<SceneItem[]>(() =>
    splitTextIntoScenes(STARTER_SCRIPT, 1.0)
  )
  const [selectedSceneId, setSelectedSceneId] = useState<string>('')

  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState(0)
  const [exportError, setExportError] = useState<string | null>(null)

  const totalDuration = useMemo(
    () => Math.max(1, scenes.reduce((sum, sc) => sum + Math.max(1, sc.durationSec), 0)),
    [scenes]
  )

  // Preload custom scene images
  useEffect(() => {
    for (const sc of scenes) {
      if (sc.imageUrl && !imageCacheRef.current.has(sc.imageUrl)) {
        const img = new Image()
        img.src = sc.imageUrl
        imageCacheRef.current.set(sc.imageUrl, img)
      }
    }
  }, [scenes])

  const stateRef = useRef({ scenes, aspect, fontFamily })
  useEffect(() => {
    stateRef.current = { scenes, aspect, fontFamily }
  }, [scenes, aspect, fontFamily])

  const findSceneAtTime = (list: SceneItem[], t: number) => {
    if (!list.length) {
      return {
        index: 0,
        scene: {
          id: 'empty',
          text: 'Add a scene to preview',
          durationSec: 2,
          themeIndex: 0,
          imageUrl: null,
        },
        localProgress: 0,
      }
    }
    let acc = 0
    for (let i = 0; i < list.length; i++) {
      const d = Math.max(1, list[i].durationSec)
      if (t < acc + d || i === list.length - 1) {
        return {
          index: i,
          scene: list[i],
          localProgress: Math.max(0, Math.min(1, (t - acc) / d)),
        }
      }
      acc += d
    }
    return { index: list.length - 1, scene: list[list.length - 1], localProgress: 1 }
  }

  const drawSceneFrame = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
    const { scenes: curScenes, fontFamily: curFont } = stateRef.current
    const { index, scene, localProgress } = findSceneAtTime(curScenes, t)
    const theme = SCENE_THEMES[scene.themeIndex % SCENE_THEMES.length] || SCENE_THEMES[0]

    const img = scene.imageUrl ? imageCacheRef.current.get(scene.imageUrl) : undefined
    if (img && img.complete && img.naturalWidth > 0) {
      const imgRatio = img.naturalWidth / img.naturalHeight
      const canRatio = w / h
      let dw = w
      let dh = h
      let ox = 0
      let oy = 0
      if (imgRatio > canRatio) {
        dw = h * imgRatio
        ox = (w - dw) / 2
      } else {
        dh = w / imgRatio
        oy = (h - dh) / 2
      }
      const zoom = 1 + 0.06 * localProgress
      ctx.save()
      ctx.translate(w / 2, h / 2)
      ctx.scale(zoom, zoom)
      ctx.drawImage(img, ox - w / 2, oy - h / 2, dw, dh)
      ctx.restore()
      ctx.fillStyle = 'rgba(0, 0, 0, 0.52)'
      ctx.fillRect(0, 0, w, h)
    } else {
      const grad = ctx.createLinearGradient(0, 0, w, h)
      grad.addColorStop(0, theme.colors[0])
      grad.addColorStop(0.5, theme.colors[1])
      grad.addColorStop(1, theme.colors[2])
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)
    }

    // Scene badge at top
    ctx.save()
    const badgeText = `SCENE ${index + 1} OF ${Math.max(1, curScenes.length)}`
    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.024)}px ${curFont}`
    ctx.textAlign = 'center'
    ctx.fillStyle = theme.accentColor
    ctx.fillText(badgeText, w / 2, h * 0.14)

    // Main caption / script text
    const baseSize = Math.round(Math.min(w, h) * 0.064)
    ctx.font = `800 ${baseSize}px ${curFont}`
    ctx.textBaseline = 'middle'
    const lines = wrapLines(ctx, scene.text || 'Scene text', w * 0.82)
    const lineH = baseSize * 1.32
    const totalH = lines.length * lineH
    const startY = h / 2 - totalH / 2 + lineH / 2

    const fadeIn = Math.min(1, localProgress / 0.18)
    const riseOffset = (1 - fadeIn) * (h * 0.035)
    ctx.globalAlpha = fadeIn
    ctx.shadowColor = 'rgba(0,0,0,0.75)'
    ctx.shadowBlur = 16

    lines.forEach((ln, i) => {
      const y = startY + i * lineH + riseOffset
      ctx.fillStyle = i === lines.length - 1 && lines.length > 1 ? theme.accentColor : theme.textColor
      ctx.fillText(ln, w / 2, y)
    })

    // Timeline bar at bottom
    ctx.globalAlpha = 1
    ctx.shadowBlur = 0
    ctx.fillStyle = 'rgba(255,255,255,0.14)'
    ctx.fillRect(w * 0.12, h - 38, w * 0.76, 5)
    ctx.fillStyle = theme.accentColor
    ctx.fillRect(w * 0.12, h - 38, w * 0.76 * Math.min(1, t / totalDuration), 5)
    ctx.restore()
  }

  // Preview animation loop
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dims = ASPECT_DIMS[aspect]
    canvas.width = dims.w
    canvas.height = dims.h
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let lastTs = performance.now()
    let playT = currentTime

    const step = (now: number) => {
      const dt = (now - lastTs) / 1000
      lastTs = now
      if (isPlaying) {
        playT += dt
        if (playT >= totalDuration) {
          playT = 0
          window.speechSynthesis?.cancel()
        }
        setCurrentTime(playT)
      }
      drawSceneFrame(ctx, dims.w, dims.h, isPlaying ? playT : currentTime)
      if (isPlaying) {
        rafId = requestAnimationFrame(step)
      }
    }

    drawSceneFrame(ctx, dims.w, dims.h, currentTime)
    if (isPlaying) {
      rafId = requestAnimationFrame(step)
    }

    return () => cancelAnimationFrame(rafId)
  }, [isPlaying, aspect, totalDuration, scenes, fontFamily, currentTime])

  const speakCurrentScene = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    try {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(text)
      utter.lang = voiceLang
      utter.rate = voiceSpeed
      window.speechSynthesis.speak(utter)
    } catch {
      // ignore if speech synthesis is restricted
    }
  }

  const togglePlay = () => {
    if (!isPlaying) {
      const startT = currentTime >= totalDuration - 0.05 ? 0 : currentTime
      setCurrentTime(startT)
      const { scene } = findSceneAtTime(scenes, startT)
      speakCurrentScene(scene.text)
      setIsPlaying(true)
    } else {
      window.speechSynthesis?.cancel()
      setIsPlaying(false)
    }
  }

  const handleAutoSplit = () => {
    const next = splitTextIntoScenes(rawScript, voiceSpeed)
    setScenes(next)
    setCurrentTime(0)
    setIsPlaying(false)
    window.speechSynthesis?.cancel()
  }

  const handleAddScene = () => {
    const newId = `scene-${Date.now()}`
    setScenes((prev) => [
      ...prev,
      {
        id: newId,
        text: 'New scene script line...',
        durationSec: 3.0,
        themeIndex: prev.length % SCENE_THEMES.length,
        imageUrl: null,
      },
    ])
  }

  const handleDeleteScene = (id: string) => {
    setScenes((prev) => (prev.length <= 1 ? prev : prev.filter((s) => s.id !== id)))
  }

  const handleUpdateSceneText = (id: string, text: string) => {
    setScenes((prev) => prev.map((s) => (s.id === id ? { ...s, text } : s)))
  }

  const handleUpdateSceneDuration = (id: string, durationSec: number) => {
    const safe = Number.isNaN(durationSec) ? 2.5 : Math.max(1, Math.min(20, durationSec))
    setScenes((prev) => prev.map((s) => (s.id === id ? { ...s, durationSec: safe } : s)))
  }

  const handleCycleTheme = (id: string) => {
    setScenes((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, themeIndex: (s.themeIndex + 1) % SCENE_THEMES.length } : s
      )
    )
  }

  const handleSceneImageChosen = (file: File) => {
    const targetId = activeUploadSceneIdRef.current || selectedSceneId
    if (!targetId) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.src = url
    imageCacheRef.current.set(url, img)
    setScenes((prev) => prev.map((s) => (s.id === targetId ? { ...s, imageUrl: url } : s)))
  }

  const handleExportVideo = async () => {
    if (typeof MediaRecorder === 'undefined') {
      setExportError('Video export is not supported in this browser.')
      return
    }
    setExportError(null)
    window.speechSynthesis?.cancel()
    setIsPlaying(false)
    cancelExportRef.current = false
    setIsExporting(true)
    setExportProgress(1)

    const dims = ASPECT_DIMS[aspect]
    const canvas = document.createElement('canvas')
    canvas.width = dims.w
    canvas.height = dims.h
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      setExportError('Canvas initialization failed.')
      setIsExporting(false)
      return
    }

    let stream: MediaStream | null = null
    let rafId = 0

    try {
      stream = canvas.captureStream(30)
      const mimeCandidates = [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ]
      const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType, videoBitsPerSecond: 5_000_000 } : undefined
      )

      const chunks: BlobPart[] = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }

      const donePromise = new Promise<void>((resolve) => {
        recorder.onstop = () => {
          if (!cancelExportRef.current && chunks.length > 0) {
            const ext = mimeType.includes('mp4') ? 'mp4' : 'webm'
            const blob = new Blob(chunks, { type: mimeType || 'video/webm' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `script-video-signaturestudio.${ext}`
            a.click()
            setTimeout(() => URL.revokeObjectURL(url), 1000)
          }
          resolve()
        }
      })

      recorder.start(200)
      const startPerf = performance.now()

      const tick = (now: number) => {
        if (cancelExportRef.current) {
          if (recorder.state !== 'inactive') recorder.stop()
          return
        }
        const elapsed = (now - startPerf) / 1000
        if (elapsed >= totalDuration) {
          drawSceneFrame(ctx, dims.w, dims.h, totalDuration - 0.01)
          setExportProgress(100)
          if (recorder.state !== 'inactive') recorder.stop()
          return
        }
        drawSceneFrame(ctx, dims.w, dims.h, elapsed)
        setExportProgress(Math.min(99, Math.round((elapsed / totalDuration) * 100)))
        rafId = requestAnimationFrame(tick)
      }

      rafId = requestAnimationFrame(tick)
      await donePromise
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.')
    } finally {
      cancelAnimationFrame(rafId)
      stream?.getTracks().forEach((tr) => tr.stop())
      setIsExporting(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 pt-4 sm:px-6">
      <input
        ref={sceneImageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleSceneImageChosen(f)
          e.target.value = ''
        }}
      />

      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-studio-border bg-studio-surface px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              window.speechSynthesis?.cancel()
              onBack()
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-xs font-semibold text-white transition hover:border-studio-cyan"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </button>
          <div>
            <h2 className="text-sm font-extrabold text-white sm:text-base">
              Script to Video Studio
            </h2>
            <p className="text-[11px] text-studio-cyan">
              Auto Scene Splitter · Voiceover Preview · Scene Backgrounds · Direct Video Export
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isExporting ? (
            <button
              onClick={() => {
                cancelExportRef.current = true
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/60 bg-red-500/20 px-4 py-2 text-xs font-extrabold text-red-200"
            >
              <Loader2 className="h-4 w-4 animate-spin" />
              {exportProgress}% · Cancel
            </button>
          ) : (
            <button
              onClick={handleExportVideo}
              className="inline-flex items-center gap-1.5 rounded-xl bg-studio-neon px-4 py-2 text-xs font-extrabold text-studio-bg shadow-[0_0_20px_-4px_rgba(34,255,136,0.5)] transition hover:brightness-110"
            >
              <Download className="h-4 w-4" />
              Export Video
            </button>
          )}
        </div>
      </div>

      {exportError && (
        <div className="flex items-center justify-between rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
          <span>{exportError}</span>
          <button onClick={() => setExportError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT: Video Preview */}
        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-studio-border bg-black">
            <div className="flex items-center justify-between border-b border-studio-border bg-studio-surface/90 px-4 py-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-bold text-studio-neon">
                <Clapperboard className="h-3.5 w-3.5" />
                Scene Storyboard Preview
              </span>
              <div className="flex gap-1">
                {(['9:16', '16:9', '1:1'] as AspectPreset[]).map((a) => (
                  <button
                    key={a}
                    onClick={() => setAspect(a)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                      aspect === a
                        ? 'bg-studio-cyan text-studio-bg'
                        : 'border border-studio-border bg-studio-bg text-studio-muted hover:text-white'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex max-h-[520px] items-center justify-center bg-[#040709] p-3">
              <canvas
                ref={canvasRef}
                onClick={togglePlay}
                className="max-h-[480px] max-w-full cursor-pointer rounded-xl border border-studio-border/60"
              />
            </div>

            <div className="flex items-center gap-3 border-t border-studio-border bg-studio-surface px-4 py-3">
              <button
                onClick={togglePlay}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-studio-neon text-studio-bg"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button
                onClick={() => {
                  window.speechSynthesis?.cancel()
                  setCurrentTime(0)
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-white hover:border-studio-cyan"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <input
                type="range"
                min={0}
                max={totalDuration}
                step={0.05}
                value={currentTime}
                onChange={(e) => setCurrentTime(parseFloat(e.target.value))}
                className="h-1.5 flex-1 cursor-pointer accent-[#22FF88]"
              />
              <span className="font-mono text-xs text-studio-muted">
                {currentTime.toFixed(1)}s / {totalDuration.toFixed(1)}s
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT: Script Input + Scene List */}
        <div className="space-y-4 rounded-2xl border border-studio-border bg-studio-surface p-4 text-xs lg:col-span-7">
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="text-[11px] font-bold uppercase text-studio-neon">
                Paste Script (Hindi, Gujarati, Hinglish or English)
              </label>
              <button
                onClick={handleAutoSplit}
                className="inline-flex items-center gap-1 rounded-lg bg-studio-cyan px-3 py-1 text-[11px] font-extrabold text-studio-bg hover:brightness-110"
              >
                <Sparkles className="h-3 w-3" />
                Auto-Split Into Scenes
              </button>
            </div>
            <textarea
              rows={4}
              value={rawScript}
              onChange={(e) => setRawScript(e.target.value)}
              className="w-full resize-none rounded-xl border border-studio-border bg-studio-bg p-3 text-xs leading-relaxed text-white outline-none focus:border-studio-neon"
            />
          </div>

          {/* Voiceover Language, Pace & Font */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                Voice Preview Accent
              </label>
              <select
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value as 'hi-IN' | 'gu-IN' | 'en-IN')}
                className="w-full rounded-xl border border-studio-border bg-studio-bg px-2.5 py-2 text-white"
              >
                <option value="hi-IN">Hindi (India)</option>
                <option value="gu-IN">Gujarati (India)</option>
                <option value="en-IN">English (India)</option>
              </select>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[10px] font-bold uppercase text-studio-muted">
                <span>Pace</span>
                <span className="font-mono text-studio-neon">{voiceSpeed.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.7}
                max={1.5}
                step={0.1}
                value={voiceSpeed}
                onChange={(e) => setVoiceSpeed(parseFloat(e.target.value))}
                className="mt-2 w-full accent-[#22FF88]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                Text Font
              </label>
              <select
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value)}
                className="w-full rounded-xl border border-studio-border bg-studio-bg px-2.5 py-2 text-white"
              >
                {CAPTION_FONTS.map((f) => (
                  <option key={f.label} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Scenes Editor */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-studio-cyan">
                Scenes ({scenes.length}) · Total {totalDuration.toFixed(1)}s
              </span>
              <button
                onClick={handleAddScene}
                className="inline-flex items-center gap-1 rounded-lg bg-studio-elevated px-2.5 py-1 text-[11px] font-bold text-white hover:bg-studio-border"
              >
                <Plus className="h-3.5 w-3.5" /> Add Scene
              </button>
            </div>

            <div className="max-h-[320px] space-y-2.5 overflow-y-auto pr-1">
              {scenes.map((sc, idx) => {
                const th = SCENE_THEMES[sc.themeIndex % SCENE_THEMES.length]
                return (
                  <div
                    key={sc.id}
                    onClick={() => setSelectedSceneId(sc.id)}
                    className={`space-y-2 rounded-xl border p-3 ${
                      selectedSceneId === sc.id
                        ? 'border-studio-neon bg-studio-elevated/70'
                        : 'border-studio-border bg-studio-bg/80'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-studio-neon">
                        Scene #{idx + 1}
                      </span>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            speakCurrentScene(sc.text)
                          }}
                          title="Listen voiceover for this scene"
                          className="inline-flex items-center gap-1 rounded-md border border-studio-cyan/40 bg-studio-cyan/10 px-2 py-0.5 text-[10px] font-bold text-studio-cyan"
                        >
                          <Volume2 className="h-3 w-3" /> Voice
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleCycleTheme(sc.id)
                          }}
                          className="rounded-md border border-studio-border bg-studio-surface px-2 py-0.5 text-[10px] font-semibold text-white"
                        >
                          BG: {th.name}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            activeUploadSceneIdRef.current = sc.id
                            setSelectedSceneId(sc.id)
                            sceneImageInputRef.current?.click()
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-studio-border bg-studio-surface px-2 py-0.5 text-[10px] font-semibold text-studio-neon"
                        >
                          <ImageIcon className="h-3 w-3" />
                          {sc.imageUrl ? 'Photo ✓' : 'Photo'}
                        </button>

                        <label
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[10px] text-studio-muted"
                        >
                          <span>Sec:</span>
                          <input
                            type="number"
                            step={0.5}
                            min={1}
                            max={20}
                            value={sc.durationSec}
                            onChange={(e) =>
                              handleUpdateSceneDuration(sc.id, parseFloat(e.target.value))
                            }
                            className="w-12 rounded border border-studio-border bg-studio-surface px-1 py-0.5 font-mono text-white"
                          />
                        </label>

                        {scenes.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDeleteScene(sc.id)
                            }}
                            className="p-0.5 text-studio-muted hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={sc.text}
                      onChange={(e) => handleUpdateSceneText(sc.id, e.target.value)}
                      className="w-full resize-none rounded-lg border border-studio-border bg-studio-surface p-2 text-xs text-white outline-none focus:border-studio-neon"
                    />
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}