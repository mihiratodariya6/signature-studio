import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Loader2,
  Palette,
  Pause,
  Play,
  Scissors,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import {
  VideoBackgroundChanger,
  type BackgroundReplacement,
} from '../engines/backgroundChange'
import { finalizeWhatsAppSafeMp4 } from '../utils/mp4Finalize'

interface BackgroundChangeStudioProps {
  onBack: () => void
}

type BgMode = 'color' | 'gradient' | 'blur' | 'image'

const PRESET_COLORS = ['#00FF00', '#0B1220', '#1E1B4B', '#FFFFFF', '#00E5FF', '#F43F5E']
const PRESET_GRADIENTS: Array<{ label: string; from: string; to: string }> = [
  { label: 'Studio Cyber', from: '#07131A', to: '#0F3A47' },
  { label: 'Neon Dusk', from: '#1E1038', to: '#EC4899' },
  { label: 'Sunset Gold', from: '#7C2D12', to: '#F59E0B' },
  { label: 'Emerald Dark', from: '#041A12', to: '#10B981' },
]

export const BackgroundChangeStudio: React.FC<BackgroundChangeStudioProps> = ({ onBack }) => {
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [videoName, setVideoName] = useState<string>('video.mp4')
  const [isPlaying, setIsPlaying] = useState(false)
  const [bgMode, setBgMode] = useState<BgMode>('color')
  const [bgColor, setBgColor] = useState('#0B1220')
  const [bgGradient, setBgGradient] = useState(PRESET_GRADIENTS[0])
  const [blurPx, setBlurPx] = useState(14)
  const [bgImageEl, setBgImageEl] = useState<HTMLImageElement | null>(null)
  const [bgImageName, setBgImageName] = useState<string>('')

  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState(0)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoInputRef = useRef<HTMLInputElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const changerRef = useRef<VideoBackgroundChanger | null>(null)
  const busyFrameRef = useRef(false)
  const cancelExportRef = useRef(false)
  const videoUrlRef = useRef<string | null>(null)
  const bgImgUrlRef = useRef<string | null>(null)

  const getActiveBackground = useCallback((): BackgroundReplacement => {
    if (bgMode === 'image' && bgImageEl) {
      return { type: 'image', image: bgImageEl }
    }
    if (bgMode === 'gradient') {
      return { type: 'gradient', from: bgGradient.from, to: bgGradient.to }
    }
    if (bgMode === 'blur') {
      return { type: 'blur', blurPx }
    }
    return { type: 'color', color: bgColor }
  }, [bgMode, bgColor, bgGradient, blurPx, bgImageEl])

  const getOrCreateChanger = useCallback(() => {
    if (!changerRef.current) {
      changerRef.current = new VideoBackgroundChanger({ modelSelection: 1, edgeFeatherPx: 2 })
    }
    return changerRef.current
  }, [])

  const renderSingleFrame = useCallback(async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || video.readyState < 2 || busyFrameRef.current) return
    busyFrameRef.current = true
    try {
      const changer = getOrCreateChanger()
      await changer.renderFrameWithBackground(video, canvas, getActiveBackground())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Background segmentation failed.')
    } finally {
      busyFrameRef.current = false
    }
  }, [getActiveBackground, getOrCreateChanger])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cancelExportRef.current = true
      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current)
      if (bgImgUrlRef.current) URL.revokeObjectURL(bgImgUrlRef.current)
      void changerRef.current?.dispose()
      changerRef.current = null
    }
  }, [])

  // Live segmentation render loop while playing
  useEffect(() => {
    if (!isPlaying || isExporting) return
    let rafId = 0
    let stopped = false

    const tick = async () => {
      if (stopped) return
      await renderSingleFrame()
      if (!stopped && videoRef.current && !videoRef.current.paused && !videoRef.current.ended) {
        rafId = requestAnimationFrame(() => void tick())
      }
    }

    rafId = requestAnimationFrame(() => void tick())
    return () => {
      stopped = true
      cancelAnimationFrame(rafId)
    }
  }, [isPlaying, isExporting, renderSingleFrame])

  // Re-render current paused frame whenever background option changes
  useEffect(() => {
    if (videoUrl && !isPlaying && !isExporting) {
      void renderSingleFrame()
    }
  }, [videoUrl, bgMode, bgColor, bgGradient, blurPx, bgImageEl, isPlaying, isExporting, renderSingleFrame])

  const handleVideoPick = (file: File) => {
    setError(null)
    setNotice(null)
    setIsPlaying(false)
    if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current)
    const nextUrl = URL.createObjectURL(file)
    videoUrlRef.current = nextUrl
    setVideoUrl(nextUrl)
    setVideoName(file.name)
  }

  const handleBgImagePick = (file: File) => {
    setError(null)
    if (bgImgUrlRef.current) URL.revokeObjectURL(bgImgUrlRef.current)
    const imgUrl = URL.createObjectURL(file)
    bgImgUrlRef.current = imgUrl
    const img = new Image()
    img.onload = () => {
      setBgImageEl(img)
      setBgImageName(file.name)
      setBgMode('image')
    }
    img.onerror = () => setError('Could not load the selected background image.')
    img.src = imgUrl
  }

  const togglePlay = () => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) {
      v.play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false))
    } else {
      v.pause()
      setIsPlaying(false)
    }
  }

  const handleExportVideo = async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !videoUrl) return
    if (typeof MediaRecorder === 'undefined') {
      setError('MediaRecorder video export is not supported in this browser.')
      return
    }

    cancelExportRef.current = false
    setError(null)
    setNotice(null)
    setIsPlaying(false)
    setIsExporting(true)
    setExportProgress(2)

    let audioCtx: AudioContext | null = null
    let combinedStream: MediaStream | null = null
    let recorder: MediaRecorder | null = null

    try {
      video.pause()
      video.currentTime = 0
      await new Promise<void>((resolve) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked)
          resolve()
        }
        video.addEventListener('seeked', onSeeked)
      })

      await renderSingleFrame()

      const canvasStream = canvas.captureStream(30)
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()]

      // Attach audio track if browser allows captureStream on the video element
      const captureFn = (
        video as HTMLVideoElement & {
          captureStream?: () => MediaStream
          mozCaptureStream?: () => MediaStream
        }
      ).captureStream || (
        video as HTMLVideoElement & { mozCaptureStream?: () => MediaStream }
      ).mozCaptureStream

      if (typeof captureFn === 'function') {
        const vidStream = captureFn.call(video)
        tracks.push(...vidStream.getAudioTracks())
      } else {
        const AudioCtxClass =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        audioCtx = new AudioCtxClass()
        const dest = audioCtx.createMediaStreamDestination()
        tracks.push(...dest.stream.getAudioTracks())
      }

      combinedStream = new MediaStream(tracks)

      const preferredMimes = [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm',
      ]
      const chosenMime = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || ''

      recorder = new MediaRecorder(
        combinedStream,
        chosenMime ? { mimeType: chosenMime, videoBitsPerSecond: 4_500_000 } : undefined
      )

      const chunks: BlobPart[] = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }

      const donePromise = new Promise<boolean>((resolve, reject) => {
        if (!recorder) return resolve(false)
        recorder.onerror = () => reject(new Error('Video encoder failed during export.'))
        recorder.onstop = async () => {
          try {
            if (cancelExportRef.current || chunks.length === 0) {
              resolve(false)
              return
            }
            const isMp4 = chosenMime.includes('mp4')
            const rawBlob = new Blob(chunks, { type: chosenMime || 'video/webm' })
            let finalBlob = rawBlob
            if (isMp4) {
              setExportProgress(97)
              const finalized = await finalizeWhatsAppSafeMp4(rawBlob, chosenMime)
              finalBlob = finalized.blob
            }

            const base =
              videoName.replace(/\.[^/.]+$/, '').replace(/[^\w.-]+/g, '-') || 'video'
            const outName = `${base}-bg-signaturestudio.${isMp4 ? 'mp4' : 'webm'}`
            const url = URL.createObjectURL(finalBlob)
            const a = document.createElement('a')
            a.href = url
            a.download = outName
            a.click()
            setTimeout(() => URL.revokeObjectURL(url), 15000)
            setExportProgress(100)
            setNotice(`Exported "${outName}" successfully!`)
            resolve(true)
          } catch (err) {
            reject(err)
          }
        }
      })

      recorder.start(250)
      await video.play()

      while (!video.ended && !video.paused && !cancelExportRef.current) {
        await renderSingleFrame()
        setExportProgress(
          Math.min(95, Math.round((video.currentTime / (video.duration || 1)) * 95))
        )
        await new Promise((r) => requestAnimationFrame(r))
      }

      video.pause()
      if (recorder.state !== 'inactive') recorder.stop()
      await donePromise
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Background video export failed.')
    } finally {
      if (combinedStream) combinedStream.getTracks().forEach((t) => t.stop())
      if (audioCtx) await audioCtx.close().catch(() => {})
      setIsExporting(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 pt-4 sm:px-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-studio-border bg-studio-surface px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              cancelExportRef.current = true
              onBack()
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-xs font-semibold text-white transition hover:border-studio-cyan"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </button>
          <div>
            <h2 className="text-sm font-extrabold text-white sm:text-base">
              AI Video Background Changer
            </h2>
            <p className="text-[11px] text-studio-cyan">
              MediaPipe Selfie Segmentation · Local Browser Person Cutout · ₹0
            </p>
          </div>
        </div>

        {videoUrl && (
          <div className="flex items-center gap-2">
            {isExporting ? (
              <button
                type="button"
                onClick={() => {
                  cancelExportRef.current = true
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/60 bg-red-500/20 px-3.5 py-2 text-xs font-extrabold text-red-200"
              >
                <Loader2 className="h-4 w-4 animate-spin" />
                {exportProgress === 97 ? 'Finalizing MP4...' : `${exportProgress}% · Cancel`}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleExportVideo()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-studio-neon px-4 py-2 text-xs font-extrabold text-studio-bg shadow-[0_0_20px_-4px_rgba(34,255,136,0.5)] hover:brightness-110"
              >
                <Download className="h-4 w-4" />
                Export Video
              </button>
            )}
          </div>
        )}
      </div>

      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleVideoPick(f)
          e.target.value = ''
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleBgImagePick(f)
          e.target.value = ''
        }}
      />

      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-studio-neon/40 bg-studio-neon/10 px-4 py-2.5 text-xs text-studio-neon">
          <span className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {!videoUrl ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-studio-border bg-studio-surface px-6 py-16 text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-studio-neon/15 text-studio-neon">
            <Scissors className="h-7 w-7" />
          </div>
          <h3 className="text-base font-bold text-white">Upload a Video to Change Background</h3>
          <p className="mt-1 max-w-md text-xs text-studio-muted">
            Works 100% locally in your browser using MediaPipe AI. Replace background with a solid
            color, gradient, blur, or custom photo.
          </p>
          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-studio-neon px-5 py-2.5 text-sm font-extrabold text-studio-bg"
          >
            <Upload className="h-4 w-4" />
            Select Video File
          </button>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Preview Canvas */}
          <div className="overflow-hidden rounded-2xl border border-studio-border bg-black lg:col-span-8">
            <video
              ref={videoRef}
              src={videoUrl}
              playsInline
              onLoadedData={() => void renderSingleFrame()}
              onEnded={() => setIsPlaying(false)}
              className="hidden"
            />
            <div className="flex max-h-[520px] min-h-[300px] items-center justify-center bg-black p-2">
              <canvas
                ref={canvasRef}
                className="max-h-[500px] max-w-full rounded-lg object-contain"
              />
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-studio-border bg-studio-surface px-4 py-3">
              <button
                type="button"
                disabled={isExporting}
                onClick={togglePlay}
                className="inline-flex items-center gap-1.5 rounded-xl bg-studio-neon px-4 py-2 text-xs font-extrabold text-studio-bg disabled:opacity-40"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {isPlaying ? 'Pause' : 'Preview Live'}
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => videoInputRef.current?.click()}
                className="rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-xs font-semibold text-white hover:border-studio-cyan disabled:opacity-40"
              >
                Change Video
              </button>
            </div>
          </div>

          {/* Background Controls */}
          <div className="space-y-4 rounded-2xl border border-studio-border bg-studio-surface p-4 text-xs lg:col-span-4">
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-studio-bg p-1">
              {(
                [
                  { id: 'color', label: 'Color' },
                  { id: 'gradient', label: 'Gradient' },
                  { id: 'blur', label: 'Blur' },
                  { id: 'image', label: 'Image' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBgMode(tab.id)}
                  className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                    bgMode === tab.id
                      ? 'bg-studio-neon text-studio-bg'
                      : 'text-studio-muted hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {bgMode === 'color' && (
              <div className="space-y-3">
                <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-studio-cyan">
                  <Palette className="h-3.5 w-3.5" /> Solid Background Color
                </label>
                <div className="grid grid-cols-6 gap-2">
                  {PRESET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setBgColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`h-8 rounded-lg border-2 ${
                        bgColor === hex ? 'border-studio-neon' : 'border-studio-border'
                      }`}
                    />
                  ))}
                </div>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-10 w-full cursor-pointer rounded-xl border border-studio-border bg-studio-bg p-1"
                />
              </div>
            )}

            {bgMode === 'gradient' && (
              <div className="space-y-2.5">
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-studio-cyan">
                  <Sparkles className="h-3.5 w-3.5" /> Gradient Backdrops
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {PRESET_GRADIENTS.map((g) => (
                    <button
                      key={g.label}
                      type="button"
                      onClick={() => setBgGradient(g)}
                      style={{
                        background: `linear-gradient(135deg, ${g.from}, ${g.to})`,
                      }}
                      className={`rounded-xl border-2 px-3 py-4 text-left text-[11px] font-extrabold text-white ${
                        bgGradient.label === g.label
                          ? 'border-studio-neon'
                          : 'border-studio-border'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {bgMode === 'blur' && (
              <div className="space-y-2">
                <div className="flex justify-between text-[11px] text-studio-muted">
                  <span>Background Blur Strength</span>
                  <span className="font-mono text-white">{blurPx}px</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={30}
                  step={1}
                  value={blurPx}
                  onChange={(e) => setBlurPx(parseInt(e.target.value, 10))}
                  className="w-full accent-[#22FF88]"
                />
              </div>
            )}

            {bgMode === 'image' && (
              <div className="space-y-3">
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-studio-cyan">
                  <ImageIcon className="h-3.5 w-3.5" /> Custom Background Photo
                </span>
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-studio-cyan/60 bg-studio-bg py-5 text-xs font-bold text-studio-cyan hover:border-studio-neon hover:text-studio-neon"
                >
                  <Upload className="h-4 w-4" />
                  {bgImageName ? `Change (${bgImageName})` : 'Upload Background Image'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}