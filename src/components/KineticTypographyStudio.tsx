import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Download,
  Image as ImageIcon,
  Loader2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  X,
} from 'lucide-react'
import { CAPTION_FONTS } from '../types/captions'

interface KineticTypographyStudioProps {
  onBack: () => void
}

type MotionStyle = 'pop' | 'zoom' | 'bounce' | 'typewriter' | 'slide' | 'glitch'
type AspectPreset = '9:16' | '16:9' | '1:1'

interface BgTheme {
  id: string
  name: string
  colors: [string, string, string]
  textColor: string
  accentColor: string
}

const BG_THEMES: BgTheme[] = [
  {
    id: 'cyber',
    name: 'Cyber Neon',
    colors: ['#060B10', '#0D1F2D', '#071418'],
    textColor: '#FFFFFF',
    accentColor: '#22FF88',
  },
  {
    id: 'sunset',
    name: 'Sunset Lyric',
    colors: ['#1F0C24', '#6D1D45', '#D95D39'],
    textColor: '#FFF7ED',
    accentColor: '#FDE047',
  },
  {
    id: 'royal',
    name: 'Royal Violet',
    colors: ['#0F0720', '#2B1055', '#1B0B3B'],
    textColor: '#FFFFFF',
    accentColor: '#00E5FF',
  },
  {
    id: 'obsidian',
    name: 'Pure Minimal',
    colors: ['#050505', '#121212', '#050505'],
    textColor: '#FFFFFF',
    accentColor: '#22FF88',
  },
  {
    id: 'gold',
    name: 'Luxury Gold',
    colors: ['#120E08', '#2B2110', '#0D0A06'],
    textColor: '#FEF3C7',
    accentColor: '#F59E0B',
  },
  {
    id: 'ocean',
    name: 'Deep Ocean',
    colors: ['#041C2C', '#0A3D62', '#03131E'],
    textColor: '#F0F9FF',
    accentColor: '#38BDF8',
  },
  {
    id: 'crimson',
    name: 'Fire Reels',
    colors: ['#1A0505', '#5C0B0B', '#140303'],
    textColor: '#FFFFFF',
    accentColor: '#FB7185',
  },
  {
    id: 'cream',
    name: 'Aesthetic Cream',
    colors: ['#FDE68A', '#FDBA74', '#F9A8D4'],
    textColor: '#1E1410',
    accentColor: '#9D174D',
  },
]

const ASPECT_DIMS: Record<AspectPreset, { w: number; h: number; label: string }> = {
  '9:16': { w: 720, h: 1280, label: '9:16 Reels / Shorts' },
  '16:9': { w: 1280, h: 720, label: '16:9 YouTube' },
  '1:1': { w: 960, h: 960, label: '1:1 Square' },
}

const DEFAULT_SCRIPT = `Stop scrolling right now
Create viral lyric videos
Gujarati, Hindi & English
100% Free in Signature Studio`

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (!words.length) return ['']
  const lines: string[] = []
  let current = words[0]
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`
    if (ctx.measureText(test).width <= maxWidth) {
      current = test
    } else {
      lines.push(current)
      current = words[i]
    }
  }
  lines.push(current)
  return lines
}

function easeOutBack(x: number): number {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}

function easeOutBounce(x: number): number {
  const n1 = 7.5625
  const d1 = 2.75
  if (x < 1 / d1) return n1 * x * x
  if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75
  if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375
  return n1 * (x -= 2.625 / d1) * x + 0.984375
}

export const KineticTypographyStudio: React.FC<KineticTypographyStudioProps> = ({ onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const bgImgRef = useRef<HTMLImageElement | null>(null)
  const bgInputRef = useRef<HTMLInputElement>(null)
  const audioInputRef = useRef<HTMLInputElement>(null)
  const cancelExportRef = useRef(false)

  const [scriptText, setScriptText] = useState(DEFAULT_SCRIPT)
  const [motion, setMotion] = useState<MotionStyle>('pop')
  const [aspect, setAspect] = useState<AspectPreset>('9:16')
  const [secPerLine, setSecPerLine] = useState<number>(2.4)
  const [theme, setTheme] = useState<BgTheme>(BG_THEMES[0])
  const [fontFamily, setFontFamily] = useState<string>(CAPTION_FONTS[0]?.value || 'Montserrat, sans-serif')
  const [fontSize, setFontSize] = useState<number>(72)
  const [textColor, setTextColor] = useState<string>(BG_THEMES[0].textColor)
  const [accentColor, setAccentColor] = useState<string>(BG_THEMES[0].accentColor)
  const [uppercase, setUppercase] = useState<boolean>(false)
  const [glowEnabled, setGlowEnabled] = useState<boolean>(true)
  const [particlesEnabled, setParticlesEnabled] = useState<boolean>(true)

  const [bgImageUrl, setBgImageUrl] = useState<string | null>(null)
  const [audioFile, setAudioFile] = useState<{ name: string; url: string } | null>(null)

  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState(0)
  const [exportError, setExportError] = useState<string | null>(null)

  const lines = useMemo(
    () =>
      scriptText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean),
    [scriptText]
  )

  const totalDuration = Math.max(1, lines.length * secPerLine)

  const stateRef = useRef({
    lines,
    motion,
    secPerLine,
    theme,
    fontFamily,
    fontSize,
    textColor,
    accentColor,
    uppercase,
    glowEnabled,
    particlesEnabled,
  })

  useEffect(() => {
    stateRef.current = {
      lines,
      motion,
      secPerLine,
      theme,
      fontFamily,
      fontSize,
      textColor,
      accentColor,
      uppercase,
      glowEnabled,
      particlesEnabled,
    }
  }, [
    lines,
    motion,
    secPerLine,
    theme,
    fontFamily,
    fontSize,
    textColor,
    accentColor,
    uppercase,
    glowEnabled,
    particlesEnabled,
  ])

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      if (bgImageUrl) URL.revokeObjectURL(bgImageUrl)
      if (audioFile?.url) URL.revokeObjectURL(audioFile.url)
    }
  }, [bgImageUrl, audioFile])

  const drawFrameAt = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
    const s = stateRef.current
    const dur = Math.max(0.5, s.secPerLine)
    const activeLines = s.lines.length ? s.lines : ['Type your lyrics or script']
    const idx = Math.min(activeLines.length - 1, Math.floor(t / dur))
    const localT = t - idx * dur
    const progress = Math.max(0, Math.min(1, localT / dur))

    // 1. Background (Custom Image or Animated Gradient)
    if (bgImgRef.current && bgImgRef.current.complete && bgImgRef.current.naturalWidth > 0) {
      const img = bgImgRef.current
      const imgAspect = img.naturalWidth / img.naturalHeight
      const canvasAspect = w / h
      let dw = w
      let dh = h
      let ox = 0
      let oy = 0
      if (imgAspect > canvasAspect) {
        dw = h * imgAspect
        ox = (w - dw) / 2
      } else {
        dh = w / imgAspect
        oy = (h - dh) / 2
      }
      // Subtle slow Ken Burns zoom
      const zoom = 1 + 0.05 * Math.sin(t * 0.4)
      ctx.save()
      ctx.translate(w / 2, h / 2)
      ctx.scale(zoom, zoom)
      ctx.drawImage(img, ox - w / 2, oy - h / 2, dw, dh)
      ctx.restore()
      ctx.fillStyle = 'rgba(0,0,0,0.45)'
      ctx.fillRect(0, 0, w, h)
    } else {
      const shift = Math.sin(t * 0.6) * 0.25
      const grad = ctx.createLinearGradient(0, 0, w * (0.8 + shift), h)
      grad.addColorStop(0, s.theme.colors[0])
      grad.addColorStop(0.5, s.theme.colors[1])
      grad.addColorStop(1, s.theme.colors[2])
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)
    }

    // 2. Subtle Animated Particles
    if (s.particlesEnabled) {
      ctx.save()
      for (let i = 0; i < 24; i++) {
        const seed = i * 97.31
        const px = ((seed * 13.7 + t * (12 + (i % 5) * 6)) % (w + 40)) - 20
        const py = ((seed * 29.1 - t * (18 + (i % 4) * 8)) % (h + 40) + h + 40) % (h + 40) - 20
        const r = 1.5 + (i % 3) * 1.4
        ctx.fillStyle = i % 2 === 0 ? s.accentColor : s.textColor
        ctx.globalAlpha = 0.16 + 0.1 * Math.sin(t * 2 + i)
        ctx.beginPath()
        ctx.arc(px, py, r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    // 3. Text & Motion Calculations
    const rawLine = s.uppercase ? activeLines[idx].toUpperCase() : activeLines[idx]
    const scaledFont = Math.round((s.fontSize / 720) * Math.min(w, h))
    ctx.font = `800 ${scaledFont}px ${s.fontFamily}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    let displayLine = rawLine
    let scale = 1
    let offsetY = 0
    let alpha = 1
    let glitchOffset = 0

    const enterP = Math.min(1, localT / Math.min(0.45, dur * 0.35))
    const exitP = localT > dur - 0.22 ? Math.max(0, (dur - localT) / 0.22) : 1

    if (s.motion === 'pop') {
      scale = 0.4 + 0.6 * easeOutBack(enterP)
      alpha = Math.min(1, enterP * 2) * exitP
    } else if (s.motion === 'zoom') {
      scale = 0.85 + 0.28 * progress
      alpha = Math.min(1, enterP * 1.6) * exitP
    } else if (s.motion === 'bounce') {
      offsetY = -(1 - easeOutBounce(enterP)) * (h * 0.16)
      alpha = Math.min(1, enterP * 2.5) * exitP
    } else if (s.motion === 'slide') {
      offsetY = (1 - Math.pow(1 - enterP, 3)) * 0 + (1 - enterP) * (h * 0.09)
      alpha = enterP * exitP
    } else if (s.motion === 'typewriter') {
      const typeDur = Math.max(0.4, dur * 0.72)
      const chars = Math.max(1, Math.floor((Math.min(localT, typeDur) / typeDur) * rawLine.length))
      const showCursor = Math.floor(t * 4) % 2 === 0
      displayLine = rawLine.slice(0, chars) + (chars < rawLine.length && showCursor ? '|' : '')
      alpha = exitP
    } else if (s.motion === 'glitch') {
      scale = 0.92 + 0.08 * easeOutBack(enterP)
      glitchOffset = localT < 0.35 || Math.sin(t * 28) > 0.85 ? (Math.sin(t * 90) * 8) : 0
      alpha = exitP
    }

    const wrapped = wrapCanvasText(ctx, displayLine, w * 0.84)
    const lineHeight = scaledFont * 1.28
    const blockH = wrapped.length * lineHeight
    const startY = h / 2 - blockH / 2 + lineHeight / 2

    ctx.save()
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
    ctx.translate(w / 2, h / 2 + offsetY)
    ctx.scale(scale, scale)
    ctx.translate(-w / 2, -h / 2)

    wrapped.forEach((lineStr, i) => {
      const y = startY + i * lineHeight

      if (s.motion === 'glitch' && Math.abs(glitchOffset) > 0.5) {
        ctx.fillStyle = '#00E5FF'
        ctx.fillText(lineStr, w / 2 - glitchOffset, y)
        ctx.fillStyle = '#FF2A85'
        ctx.fillText(lineStr, w / 2 + glitchOffset, y)
      }

      if (s.glowEnabled) {
        ctx.shadowColor = s.accentColor
        ctx.shadowBlur = 24
      } else {
        ctx.shadowColor = 'rgba(0,0,0,0.65)'
        ctx.shadowBlur = 10
      }

      ctx.fillStyle = i === wrapped.length - 1 && wrapped.length > 1 ? s.accentColor : s.textColor
      ctx.fillText(lineStr, w / 2, y)
    })

    ctx.restore()

    // 4. Subtle Progress Bar at Bottom
    ctx.save()
    ctx.fillStyle = 'rgba(255,255,255,0.12)'
    ctx.fillRect(w * 0.15, h - 34, w * 0.7, 4)
    ctx.fillStyle = s.accentColor
    ctx.fillRect(w * 0.15, h - 34, w * 0.7 * Math.min(1, t / Math.max(0.1, activeLines.length * dur)), 4)
    ctx.restore()
  }

  // Live Preview Loop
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

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000
      lastTs = now

      if (isPlaying) {
        playT += dt
        if (playT >= totalDuration) {
          playT = 0
          if (audioRef.current) {
            audioRef.current.currentTime = 0
          }
        }
        setCurrentTime(playT)
      }

      drawFrameAt(ctx, dims.w, dims.h, isPlaying ? playT : currentTime)

      if (isPlaying) {
        rafId = requestAnimationFrame(tick)
      }
    }

    drawFrameAt(ctx, dims.w, dims.h, currentTime)
    if (isPlaying) {
      rafId = requestAnimationFrame(tick)
    }

    return () => cancelAnimationFrame(rafId)
  }, [
    isPlaying,
    aspect,
    totalDuration,
    lines,
    motion,
    secPerLine,
    theme,
    fontFamily,
    fontSize,
    textColor,
    accentColor,
    uppercase,
    glowEnabled,
    particlesEnabled,
    bgImageUrl,
    currentTime,
  ])

  const togglePlay = () => {
    if (!isPlaying) {
      if (currentTime >= totalDuration - 0.05) {
        setCurrentTime(0)
        if (audioRef.current) audioRef.current.currentTime = 0
      }
      audioRef.current?.play().catch(() => {})
      setIsPlaying(true)
    } else {
      audioRef.current?.pause()
      setIsPlaying(false)
    }
  }

  const handleRestart = () => {
    setCurrentTime(0)
    if (audioRef.current) audioRef.current.currentTime = 0
  }

  const handleSelectTheme = (t: BgTheme) => {
    setTheme(t)
    setTextColor(t.textColor)
    setAccentColor(t.accentColor)
  }

  const handleBgUpload = (file: File) => {
    if (bgImageUrl) URL.revokeObjectURL(bgImageUrl)
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      bgImgRef.current = img
      setBgImageUrl(url)
    }
    img.src = url
  }

  const handleAudioUpload = (file: File) => {
    if (audioFile?.url) URL.revokeObjectURL(audioFile.url)
    const url = URL.createObjectURL(file)
    setAudioFile({ name: file.name, url })
  }

  const handleExportVideo = async () => {
    if (typeof MediaRecorder === 'undefined') {
      setExportError('Video export is not supported in this browser.')
      return
    }
    setExportError(null)
    setIsPlaying(false)
    audioRef.current?.pause()
    cancelExportRef.current = false
    setIsExporting(true)
    setExportProgress(1)

    const dims = ASPECT_DIMS[aspect]
    const canvas = document.createElement('canvas')
    canvas.width = dims.w
    canvas.height = dims.h
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      setExportError('Could not initialize export canvas.')
      setIsExporting(false)
      return
    }

    let audioCtx: AudioContext | null = null
    let exportAudio: HTMLAudioElement | null = null
    let combinedStream: MediaStream | null = null
    let rafId = 0

    try {
      const canvasStream = canvas.captureStream(30)
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()]

      if (audioFile?.url) {
        exportAudio = document.createElement('audio')
        exportAudio.src = audioFile.url
        exportAudio.crossOrigin = 'anonymous'
        const AudioCtxClass =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        audioCtx = new AudioCtxClass()
        const srcNode = audioCtx.createMediaElementSource(exportAudio)
        const destNode = audioCtx.createMediaStreamDestination()
        srcNode.connect(destNode)
        tracks.push(...destNode.stream.getAudioTracks())
      }

      combinedStream = new MediaStream(tracks)
      const mimeCandidates = [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ]
      const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
      const recorder = new MediaRecorder(
        combinedStream,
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
            a.download = `kinetic-${motion}-signaturestudio.${ext}`
            a.click()
            setTimeout(() => URL.revokeObjectURL(url), 1000)
          }
          resolve()
        }
      })

      recorder.start(200)
      if (exportAudio) await exportAudio.play().catch(() => {})

      const startPerf = performance.now()
      const renderExportFrame = (now: number) => {
        if (cancelExportRef.current) {
          exportAudio?.pause()
          if (recorder.state !== 'inactive') recorder.stop()
          return
        }
        const elapsed = (now - startPerf) / 1000
        if (elapsed >= totalDuration) {
          drawFrameAt(ctx, dims.w, dims.h, totalDuration - 0.01)
          setExportProgress(100)
          exportAudio?.pause()
          if (recorder.state !== 'inactive') recorder.stop()
          return
        }
        drawFrameAt(ctx, dims.w, dims.h, elapsed)
        setExportProgress(Math.min(99, Math.round((elapsed / totalDuration) * 100)))
        rafId = requestAnimationFrame(renderExportFrame)
      }

      rafId = requestAnimationFrame(renderExportFrame)
      await donePromise
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.')
    } finally {
      cancelAnimationFrame(rafId)
      exportAudio?.pause()
      combinedStream?.getTracks().forEach((tr) => tr.stop())
      if (audioCtx) await audioCtx.close().catch(() => {})
      setIsExporting(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 pt-4 sm:px-6">
      {audioFile && <audio ref={audioRef} src={audioFile.url} className="hidden" />}

      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-studio-border bg-studio-surface px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-xs font-semibold text-white transition hover:border-studio-cyan"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </button>
          <div>
            <h2 className="text-sm font-extrabold text-white sm:text-base">
              Kinetic Typography Studio
            </h2>
            <p className="text-[11px] text-studio-cyan">
              6 Motion Presets · 34 Fonts · Custom BG & Music · Direct Video Export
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
        {/* LEFT: Live Canvas Stage */}
        <div className="space-y-3 lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-studio-border bg-black">
            <div className="flex items-center justify-between border-b border-studio-border bg-studio-surface/90 px-4 py-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-bold text-studio-neon">
                <Sparkles className="h-3.5 w-3.5" />
                Live 60fps Motion Preview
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

            <div className="flex max-h-[540px] items-center justify-center bg-[#040709] p-3">
              <canvas
                ref={canvasRef}
                onClick={togglePlay}
                className="max-h-[500px] max-w-full cursor-pointer rounded-xl border border-studio-border/60 shadow-2xl"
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
                onClick={handleRestart}
                title="Restart"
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
                onChange={(e) => {
                  const val = parseFloat(e.target.value)
                  setCurrentTime(val)
                  if (audioRef.current) audioRef.current.currentTime = val
                }}
                className="h-1.5 flex-1 cursor-pointer accent-[#22FF88]"
              />
              <span className="font-mono text-xs text-studio-muted">
                {currentTime.toFixed(1)}s / {totalDuration.toFixed(1)}s
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT: Controls */}
        <div className="space-y-4 rounded-2xl border border-studio-border bg-studio-surface p-4 text-xs lg:col-span-6">
          {/* Script / Lyrics Input */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-studio-neon">
                <Type className="h-3.5 w-3.5" />
                Lyrics / Script Lines (1 line = 1 animated slide)
              </label>
              <span className="text-[10px] text-studio-muted">{lines.length} slides</span>
            </div>
            <textarea
              rows={5}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              placeholder="Write 1 phrase per line in Gujarati, Hindi, Hinglish, or English..."
              className="w-full resize-none rounded-xl border border-studio-border bg-studio-bg p-3 text-xs leading-relaxed text-white outline-none focus:border-studio-neon"
            />
          </div>

          {/* Animation Style Picker */}
          <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase text-studio-cyan">
              Motion Effect
            </label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {(
                [
                  { id: 'pop', label: 'Pop-Up' },
                  { id: 'zoom', label: 'Zoom' },
                  { id: 'bounce', label: 'Bounce' },
                  { id: 'typewriter', label: 'Typewriter' },
                  { id: 'slide', label: 'Slide Up' },
                  { id: 'glitch', label: 'Glitch' },
                ] as Array<{ id: MotionStyle; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMotion(m.id)}
                  className={`rounded-xl border py-2 text-[11px] font-bold transition ${
                    motion === m.id
                      ? 'border-studio-neon bg-studio-neon/15 text-studio-neon'
                      : 'border-studio-border bg-studio-bg text-studio-muted hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Font & Speed */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                Font Family (34 Gujarati / Hindi / English)
              </label>
              <select
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value)}
                className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-white outline-none focus:border-studio-neon"
              >
                {CAPTION_FONTS.map((f) => (
                  <option key={f.label} value={f.value}>
                    {f.label} ({f.tag})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[10px] font-bold uppercase text-studio-muted">
                <span>Seconds per Line</span>
                <span className="font-mono text-studio-neon">{secPerLine.toFixed(1)}s</span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                step={0.2}
                value={secPerLine}
                onChange={(e) => setSecPerLine(parseFloat(e.target.value))}
                className="mt-2 w-full accent-[#22FF88]"
              />
            </div>
          </div>

          {/* Background Theme Picker */}
          <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase text-studio-muted">
              Background Theme
            </label>
            <div className="grid grid-cols-4 gap-2">
              {BG_THEMES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => handleSelectTheme(t)}
                  className={`rounded-xl border p-2 text-left transition ${
                    theme.id === t.id
                      ? 'border-studio-neon ring-1 ring-studio-neon/40'
                      : 'border-studio-border hover:border-studio-cyan/50'
                  }`}
                  style={{
                    background: `linear-gradient(135deg, ${t.colors[0]}, ${t.colors[1]}, ${t.colors[2]})`,
                  }}
                >
                  <span
                    className="block truncate text-[10px] font-extrabold"
                    style={{ color: t.textColor }}
                  >
                    {t.name}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Colors + Size */}
          <div className="grid grid-cols-3 gap-3">
            <label className="rounded-xl border border-studio-border bg-studio-bg p-2">
              <span className="block text-[10px] text-studio-muted">Main Text</span>
              <input
                type="color"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="mt-1 h-6 w-full cursor-pointer rounded bg-transparent"
              />
            </label>
            <label className="rounded-xl border border-studio-border bg-studio-bg p-2">
              <span className="block text-[10px] text-studio-muted">Accent / Glow</span>
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="mt-1 h-6 w-full cursor-pointer rounded bg-transparent"
              />
            </label>
            <div className="rounded-xl border border-studio-border bg-studio-bg p-2">
              <div className="flex justify-between text-[10px] text-studio-muted">
                <span>Size</span>
                <span className="font-mono text-white">{fontSize}</span>
              </div>
              <input
                type="range"
                min={36}
                max={120}
                step={2}
                value={fontSize}
                onChange={(e) => setFontSize(parseInt(e.target.value, 10))}
                className="mt-2 w-full accent-[#00E5FF]"
              />
            </div>
          </div>

          {/* Optional Custom BG Image & Audio Track */}
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-studio-border bg-studio-bg px-3 py-2">
              <button
                onClick={() => bgInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-studio-cyan hover:text-white"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                {bgImageUrl ? 'Change BG Image' : 'Upload BG Image'}
              </button>
              {bgImageUrl && (
                <button
                  onClick={() => {
                    bgImgRef.current = null
                    setBgImageUrl(null)
                  }}
                  className="text-red-400 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <input
                ref={bgInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleBgUpload(f)
                  e.target.value = ''
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-studio-border bg-studio-bg px-3 py-2">
              <button
                onClick={() => audioInputRef.current?.click()}
                className="inline-flex min-w-0 items-center gap-1.5 truncate text-[11px] font-bold text-studio-neon hover:text-white"
              >
                <Music className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {audioFile ? audioFile.name : 'Add Music / Voiceover'}
                </span>
              </button>
              {audioFile && (
                <button
                  onClick={() => setAudioFile(null)}
                  className="shrink-0 text-red-400 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleAudioUpload(f)
                  e.target.value = ''
                }}
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap gap-4 pt-1 text-[11px]">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={uppercase}
                onChange={(e) => setUppercase(e.target.checked)}
                className="accent-[#22FF88]"
              />
              <span>ALL CAPS</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={glowEnabled}
                onChange={(e) => setGlowEnabled(e.target.checked)}
                className="accent-[#22FF88]"
              />
              <span>Neon Glow</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={particlesEnabled}
                onChange={(e) => setParticlesEnabled(e.target.checked)}
                className="accent-[#22FF88]"
              />
              <span>Floating Particles</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  )
}