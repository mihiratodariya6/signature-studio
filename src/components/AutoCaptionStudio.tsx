import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Sparkles,
  Download,
  FileText,
  Play,
  Pause,
  Plus,
  Trash2,
  Sliders,
  ListVideo,
  Music2,
  Upload,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Languages,
} from 'lucide-react'
import type { LocalMediaInfo } from './VideoWorkspace'
import {
  CAPTION_FONTS,
  CAPTION_PRESETS,
  type CaptionOutputMode,
  type CaptionSegment,
  type CaptionStyle,
} from '../types/captions'
import { extractAudio16kHz } from '../utils/audioExtract'
import { downloadSRT } from '../utils/srtExport'
import {
  drawCaptionsOnCanvas,
  rebuildWordsForSegment,
} from '../utils/captionRenderer'
import { cleanIndicText, transliterateToEnglishABC } from '../utils/transliterate'

interface AutoCaptionStudioProps {
  media: LocalMediaInfo | null
  onSelectNewMedia: (file: File) => void
  onBack: () => void
}

type ModelChoice =
  | 'onnx-community/whisper-large-v3-turbo'
  | 'Xenova/whisper-small'
  | 'Xenova/whisper-base'

function parseLrcText(
  raw: string,
  totalDuration: number,
  convertToABC: boolean
): CaptionSegment[] {
  const lines = raw.split(/\r?\n/)
  const parsed: Array<{ time: number; text: string }> = []
  const lrcRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/

  for (const line of lines) {
    const match = line.trim().match(lrcRegex)
    if (!match) continue
    const mins = parseInt(match[1], 10)
    const secs = parseInt(match[2], 10)
    const msStr = (match[3] || '0').padEnd(3, '0').slice(0, 3)
    const time = Number((mins * 60 + secs + parseInt(msStr, 10) / 1000).toFixed(2))
    const text = cleanIndicText(match[4].trim())
    if (text) parsed.push({ time, text })
  }

  parsed.sort((a, b) => a.time - b.time)

  return parsed.map((item, idx) => {
    const nextTime = idx + 1 < parsed.length ? parsed[idx + 1].time : totalDuration
    const finalText = convertToABC ? transliterateToEnglishABC(item.text) : item.text
    const seg: CaptionSegment = {
      id: `lrc-${idx}-${Date.now()}`,
      start: item.time,
      end: Number(Math.max(item.time + 0.5, Math.min(totalDuration, nextTime)).toFixed(2)),
      text: finalText,
      originalText: item.text,
      words: [],
    }
    seg.words = rebuildWordsForSegment(seg)
    return seg
  })
}

export const AutoCaptionStudio: React.FC<AutoCaptionStudioProps> = ({
  media,
  onSelectNewMedia,
  onBack,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null)
  const workerRef = useRef<Worker | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [language, setLanguage] = useState<'auto' | 'gu' | 'hi' | 'en'>('hi')
  const [outputMode, setOutputMode] = useState<CaptionOutputMode>('hinglish')
  const [modelId, setModelId] = useState<ModelChoice>('Xenova/whisper-small')
  const [vocalFilter, setVocalFilter] = useState<boolean>(true)

  const [segments, setSegments] = useState<CaptionSegment[]>([])
  const [style, setStyle] = useState<CaptionStyle>(CAPTION_PRESETS[0])
  const [activeTab, setActiveTab] = useState<'style' | 'timeline' | 'lyrics'>('style')

  // Song Lyrics Tap-to-Sync state
  const [rawLyrics, setRawLyrics] = useState<string>('')
  const [isTapSyncing, setIsTapSyncing] = useState<boolean>(false)
  const [syncLines, setSyncLines] = useState<string[]>([])
  const [syncCursor, setSyncCursor] = useState<number>(0)
  const [syncNotice, setSyncNotice] = useState<string>('')

  const [aiStatus, setAiStatus] = useState<
    'idle' | 'extracting' | 'loading' | 'transcribing' | 'done' | 'error'
  >('idle')
  const [aiMessage, setAiMessage] = useState<string>('')
  const [aiProgress, setAiProgress] = useState<number>(0)

  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)

  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState(0)

  // Initialize Whisper Web Worker
  useEffect(() => {
    const worker = new Worker(new URL('../workers/whisperWorker.ts', import.meta.url), {
      type: 'module',
    })

    worker.onmessage = (e: MessageEvent) => {
      const data = e.data
      if (data.status === 'loading') {
        setAiStatus('loading')
        setAiMessage(data.message)
        setAiProgress(data.progress || 10)
      } else if (data.status === 'transcribing') {
        setAiStatus('transcribing')
        setAiMessage(data.message)
        setAiProgress(data.progress || 65)
      } else if (data.status === 'complete') {
        setSegments(data.segments || [])
        setAiStatus('done')
        setAiProgress(100)
        setAiMessage(
          data.segments?.length
            ? `Generated ${data.segments.length} clean caption segments.`
            : 'No clear speech detected. Try Lyrics Sync tab for music tracks.'
        )
        setActiveTab('timeline')
      } else if (data.status === 'error') {
        setAiStatus('error')
        setAiMessage(data.error || 'AI transcription failed.')
      }
    }

    workerRef.current = worker
    return () => worker.terminate()
  }, [])

  // Sync live Canvas caption overlay with video playback
  useEffect(() => {
    let rafId = 0

    const renderLoop = () => {
      const video = videoRef.current
      const canvas = overlayCanvasRef.current
      if (video && canvas) {
        const w = video.videoWidth || 720
        const h = video.videoHeight || 1280
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w
          canvas.height = h
        }
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.clearRect(0, 0, w, h)
          drawCaptionsOnCanvas(ctx, w, h, video.currentTime, segments, style)
        }
        setCurrentTime(video.currentTime)
      }
      rafId = requestAnimationFrame(renderLoop)
    }

    rafId = requestAnimationFrame(renderLoop)
    return () => cancelAnimationFrame(rafId)
  }, [segments, style])

  // Instant 1-Click Script Conversion (changes text ONLY, keeps exact beat timings)
  const convertAllSegmentsToABC = () => {
    setSegments((prev) =>
      prev.map((seg) => {
        const base = seg.originalText || seg.text
        const abcText = transliterateToEnglishABC(base)
        const updated = { ...seg, originalText: base, text: abcText || seg.text }
        return { ...updated, words: rebuildWordsForSegment(updated) }
      })
    )
  }

  const restoreOriginalScript = () => {
    setSegments((prev) =>
      prev.map((seg) => {
        if (!seg.originalText) return seg
        const cleanOrig = cleanIndicText(seg.originalText, true)
        const updated = { ...seg, text: cleanOrig || seg.originalText }
        return { ...updated, words: rebuildWordsForSegment(updated) }
      })
    )
  }

  // Tap-to-Sync step handler
  const stampNextLyricLine = useCallback(() => {
    const video = videoRef.current
    if (!video || !media || !isTapSyncing) return

    const t = Number(video.currentTime.toFixed(2))

    if (syncCursor >= syncLines.length) {
      setSegments((prev) => {
        if (!prev.length) return prev
        const copy = [...prev]
        const last = {
          ...copy[copy.length - 1],
          end: Math.max(copy[copy.length - 1].start + 0.3, t),
        }
        last.words = rebuildWordsForSegment(last)
        copy[copy.length - 1] = last
        return copy
      })
      video.pause()
      setIsTapSyncing(false)
      setSyncNotice('All lyrics synced to exact beat! Switch styles or Export Video.')
      return
    }

    const orig = cleanIndicText(syncLines[syncCursor])
    const displayText =
      outputMode === 'hinglish' ? transliterateToEnglishABC(orig) : orig

    const nextSeg: CaptionSegment = {
      id: `sync-${syncCursor}-${Date.now()}`,
      start: t,
      end: Number(Math.min(media.duration, t + 3.5).toFixed(2)),
      text: displayText,
      originalText: orig,
      words: [],
    }
    nextSeg.words = rebuildWordsForSegment(nextSeg)

    setSegments((prev) => {
      const updated = [...prev]
      if (updated.length > 0) {
        const prevItem = {
          ...updated[updated.length - 1],
          end: Number(Math.max(updated[updated.length - 1].start + 0.25, t).toFixed(2)),
        }
        prevItem.words = rebuildWordsForSegment(prevItem)
        updated[updated.length - 1] = prevItem
      }
      return [...updated, nextSeg]
    })

    setSyncCursor((c) => c + 1)
  }, [isTapSyncing, media, outputMode, syncCursor, syncLines])

  useEffect(() => {
    if (!isTapSyncing) return
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT') return
      if (e.code === 'Space') {
        e.preventDefault()
        stampNextLyricLine()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isTapSyncing, stampNextLyricLine])

  const handleStartTapSync = () => {
    if (!media || !videoRef.current) return
    const lines = rawLyrics
      .split(/\r?\n/)
      .map((l) => l.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '').trim())
      .filter(Boolean)

    if (!lines.length) {
      setSyncNotice('First paste your song lyrics (1 line per caption) in the box above.')
      return
    }

    setSyncLines(lines)
    setSyncCursor(0)
    setSegments([])
    setSyncNotice('Press SPACE or tap the neon button each time the line starts!')
    setIsTapSyncing(true)

    videoRef.current.currentTime = 0
    videoRef.current.play()
  }

  const handleImportLrc = () => {
    if (!media) return
    const parsed = parseLrcText(rawLyrics, media.duration, outputMode === 'hinglish')
    if (!parsed.length) {
      setSyncNotice('No [mm:ss.xx] timestamps found. Use Start Tap-to-Sync for plain lyrics!')
      return
    }
    setSegments(parsed)
    setIsTapSyncing(false)
    setSyncNotice(`Imported ${parsed.length} exact .LRC lyric lines!`)
    setActiveTab('timeline')
  }

  const handleGenerateCaptions = async () => {
    if (!media || !workerRef.current) return
    try {
      setAiStatus('extracting')
      setAiProgress(10)
      setAiMessage(
        vocalFilter
          ? 'Extracting audio & applying vocal boost...'
          : 'Extracting 16kHz audio track...'
      )
      const audio = await extractAudio16kHz(media.file, vocalFilter)

      workerRef.current.postMessage({
        type: 'transcribe',
        audio,
        modelId,
        language,
        outputMode,
        duration: media.duration,
      })
    } catch (err) {
      setAiStatus('error')
      setAiMessage(
        err instanceof Error
          ? `Audio decode failed: ${err.message}`
          : 'Could not extract audio from this video.'
      )
    }
  }

  const updateSegmentText = (id: string, text: string) => {
    setSegments((prev) =>
      prev.map((seg) => {
        if (seg.id !== id) return seg
        const updated = { ...seg, text }
        return { ...updated, words: rebuildWordsForSegment(updated) }
      })
    )
  }

  const updateSegmentTime = (id: string, field: 'start' | 'end', value: number) => {
    if (Number.isNaN(value)) return
    setSegments((prev) =>
      prev.map((seg) => {
        if (seg.id !== id) return seg
        const updated = { ...seg, [field]: Math.max(0, value) }
        return { ...updated, words: rebuildWordsForSegment(updated) }
      })
    )
  }

  const addManualSegment = () => {
    const lastEnd = segments.length ? segments[segments.length - 1].end : currentTime
    const newSeg: CaptionSegment = {
      id: `manual-${Date.now()}`,
      start: Number(lastEnd.toFixed(2)),
      end: Number((lastEnd + 2).toFixed(2)),
      text: 'New caption text',
      originalText: 'New caption text',
      words: [],
    }
    newSeg.words = rebuildWordsForSegment(newSeg)
    setSegments((prev) => [...prev, newSeg])
  }

  const deleteSegment = (id: string) => {
    setSegments((prev) => prev.filter((s) => s.id !== id))
  }

  const seekTo = (time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time
    }
  }

  const togglePlay = () => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) {
      v.play()
      setIsPlaying(true)
    } else {
      v.pause()
      setIsPlaying(false)
    }
  }

  const handleExportVideo = async () => {
    if (!media) return
    setIsExporting(true)
    setExportProgress(1)

    const exportVideo = document.createElement('video')
    exportVideo.src = media.url
    exportVideo.muted = false
    exportVideo.playsInline = true
    exportVideo.crossOrigin = 'anonymous'

    await new Promise<void>((resolve, reject) => {
      exportVideo.onloadedmetadata = () => resolve()
      exportVideo.onerror = () => reject(new Error('Failed to load video for export'))
    })

    const canvas = document.createElement('canvas')
    canvas.width = exportVideo.videoWidth || 720
    canvas.height = exportVideo.videoHeight || 1280
    const ctx = canvas.getContext('2d')!

    const audioCtx = new AudioContext()
    const sourceNode = audioCtx.createMediaElementSource(exportVideo)
    const destNode = audioCtx.createMediaStreamDestination()
    sourceNode.connect(destNode)

    const canvasStream = canvas.captureStream(30)
    const combinedTracks = [
      ...canvasStream.getVideoTracks(),
      ...destNode.stream.getAudioTracks(),
    ]
    const combinedStream = new MediaStream(combinedTracks)

    const preferredMimes = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ]
    const mimeType = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || ''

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
        const ext = mimeType.includes('mp4') ? 'mp4' : 'webm'
        const blob = new Blob(chunks, { type: mimeType || 'video/webm' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${media.name.replace(/\.[^/.]+$/, '')}-captioned.${ext}`
        a.click()
        URL.revokeObjectURL(url)
        audioCtx.close()
        resolve()
      }
    })

    let drawRaf = 0
    const drawFrame = () => {
      ctx.drawImage(exportVideo, 0, 0, canvas.width, canvas.height)
      drawCaptionsOnCanvas(
        ctx,
        canvas.width,
        canvas.height,
        exportVideo.currentTime,
        segments,
        style
      )
      setExportProgress(
        Math.min(99, Math.round((exportVideo.currentTime / (exportVideo.duration || 1)) * 100))
      )
      if (!exportVideo.ended && !exportVideo.paused) {
        drawRaf = requestAnimationFrame(drawFrame)
      }
    }

    exportVideo.onended = () => {
      cancelAnimationFrame(drawRaf)
      setExportProgress(100)
      recorder.stop()
    }

    recorder.start(200)
    await exportVideo.play()
    drawFrame()
    await donePromise
    setIsExporting(false)
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 pt-4 sm:px-6">
      {/* Studio Top Bar */}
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
              Auto Caption & Lyrics Studio
            </h2>
            <p className="text-[11px] text-studio-cyan">
              Hinglish / Gujlish ABC · Original Script · English Translation · Custom Fonts
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            disabled={!segments.length}
            onClick={() => downloadSRT(segments, media?.name)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated px-3.5 py-2 text-xs font-bold text-white transition hover:border-studio-cyan disabled:opacity-40"
          >
            <FileText className="h-4 w-4 text-studio-cyan" />
            Export .SRT
          </button>

          <button
            disabled={!media || isExporting}
            onClick={handleExportVideo}
            className="inline-flex items-center gap-1.5 rounded-xl bg-studio-neon px-4 py-2 text-xs font-extrabold text-studio-bg shadow-[0_0_20px_-4px_rgba(34,255,136,0.5)] transition hover:brightness-110 disabled:opacity-40"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Rendering {exportProgress}%
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Export Video
              </>
            )}
          </button>
        </div>
      </div>

      {!media ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-studio-border bg-studio-surface px-6 py-16 text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-studio-neon/15 text-studio-neon">
            <Upload className="h-7 w-7" />
          </div>
          <h3 className="text-base font-bold text-white">Upload a Video to Start</h3>
          <p className="mt-1 max-w-md text-xs text-studio-muted">
            Upload any Hindi, Gujarati, or English video/song clip and output captions in English ABC or native script.
          </p>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="mt-5 rounded-xl bg-studio-neon px-5 py-2.5 text-sm font-extrabold text-studio-bg"
          >
            Select Video File
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/x-matroska"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) onSelectNewMedia(f)
            }}
          />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* LEFT: AI Controls + Live Preview */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-studio-border bg-studio-surface p-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                    Song / Speech Lang
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as 'auto' | 'gu' | 'hi' | 'en')}
                    className="w-full rounded-xl border border-studio-border bg-studio-bg px-2.5 py-2 text-xs font-semibold text-white outline-none focus:border-studio-neon"
                  >
                    <option value="hi">Hindi</option>
                    <option value="gu">Gujarati</option>
                    <option value="en">English</option>
                    <option value="auto">Auto Detect</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-studio-neon">
                    Caption Text Format
                  </label>
                  <select
                    value={outputMode}
                    onChange={(e) => setOutputMode(e.target.value as CaptionOutputMode)}
                    className="w-full rounded-xl border border-studio-neon/50 bg-studio-bg px-2.5 py-2 text-xs font-bold text-studio-neon outline-none focus:border-studio-neon"
                  >
                    <option value="hinglish">English ABC (Hinglish / Gujlish)</option>
                    <option value="original">Original Script (Hindi / GU)</option>
                    <option value="translate">English Translation</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                    Free AI Model
                  </label>
                  <select
                    value={modelId}
                    onChange={(e) => setModelId(e.target.value as ModelChoice)}
                    className="w-full rounded-xl border border-studio-border bg-studio-bg px-2.5 py-2 text-xs font-semibold text-white outline-none focus:border-studio-neon"
                  >
                    <option value="Xenova/whisper-small">Whisper Small (Best Beat)</option>
                    <option value="onnx-community/whisper-large-v3-turbo">
                      Whisper Large-v3-Turbo
                    </option>
                    <option value="Xenova/whisper-base">Whisper Base (Fast)</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    disabled={
                      aiStatus === 'extracting' ||
                      aiStatus === 'loading' ||
                      aiStatus === 'transcribing'
                    }
                    onClick={handleGenerateCaptions}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-studio-neon to-studio-cyan px-3 py-2 text-xs font-extrabold text-studio-bg shadow-[0_0_20px_-4px_rgba(34,255,136,0.45)] transition hover:brightness-110 disabled:opacity-50"
                  >
                    {aiStatus === 'extracting' ||
                    aiStatus === 'loading' ||
                    aiStatus === 'transcribing' ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Running...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Auto Captions
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-studio-muted">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={vocalFilter}
                    onChange={(e) => setVocalFilter(e.target.checked)}
                    className="accent-[#22FF88]"
                  />
                  <span>Vocal Boost Filter (cuts bass for songs)</span>
                </label>

                {segments.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={convertAllSegmentsToABC}
                      className="inline-flex items-center gap-1 rounded-lg border border-studio-neon/40 bg-studio-neon/10 px-2.5 py-1 text-[11px] font-bold text-studio-neon hover:bg-studio-neon/20"
                    >
                      <Languages className="h-3 w-3" />
                      Switch to English ABC
                    </button>
                    <button
                      onClick={restoreOriginalScript}
                      className="rounded-lg border border-studio-border bg-studio-bg px-2.5 py-1 text-[11px] font-semibold text-white hover:border-studio-cyan"
                    >
                      Original
                    </button>
                  </div>
                )}
              </div>

              {aiStatus !== 'idle' && (
                <div className="mt-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`flex items-center gap-1.5 font-medium ${
                        aiStatus === 'error'
                          ? 'text-red-400'
                          : aiStatus === 'done'
                            ? 'text-studio-neon'
                            : 'text-studio-cyan'
                      }`}
                    >
                      {aiStatus === 'error' && <AlertCircle className="h-3.5 w-3.5" />}
                      {aiStatus === 'done' && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {aiMessage}
                    </span>
                    {aiStatus !== 'error' && (
                      <span className="font-mono text-studio-muted">{aiProgress}%</span>
                    )}
                  </div>
                  {aiStatus !== 'error' && aiStatus !== 'done' && (
                    <div className="h-1.5 overflow-hidden rounded-full bg-studio-bg">
                      <div
                        className="h-full bg-gradient-to-r from-studio-neon to-studio-cyan transition-all"
                        style={{ width: `${aiProgress}%` }}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Live Video + Synced Canvas Stage */}
            <div className="overflow-hidden rounded-2xl border border-studio-border bg-black">
              <div className="relative mx-auto flex max-h-[520px] items-center justify-center">
                <video
                  ref={videoRef}
                  src={media.url}
                  playsInline
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onClick={togglePlay}
                  className="max-h-[520px] w-full cursor-pointer object-contain"
                />
                <canvas
                  ref={overlayCanvasRef}
                  className="pointer-events-none absolute inset-0 mx-auto h-full max-h-[520px] w-full object-contain"
                />
              </div>

              <div className="flex items-center gap-3 border-t border-studio-border bg-studio-surface px-4 py-3">
                <button
                  onClick={togglePlay}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-studio-neon text-studio-bg"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={media.duration || 1}
                  step={0.05}
                  value={currentTime}
                  onChange={(e) => seekTo(parseFloat(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer accent-[#22FF88]"
                />
                <span className="font-mono text-xs text-studio-muted">
                  {currentTime.toFixed(1)}s / {media.duration.toFixed(1)}s
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT: 3-Tab Panel (Styles + Fonts / Lines / Lyrics Sync) */}
          <div className="flex flex-col rounded-2xl border border-studio-border bg-studio-surface lg:col-span-5">
            <div className="grid grid-cols-3 border-b border-studio-border p-1.5">
              <button
                onClick={() => setActiveTab('style')}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                  activeTab === 'style'
                    ? 'bg-studio-elevated text-studio-neon'
                    : 'text-studio-muted hover:text-white'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                Fonts & Styles
              </button>
              <button
                onClick={() => setActiveTab('timeline')}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                  activeTab === 'timeline'
                    ? 'bg-studio-elevated text-studio-neon'
                    : 'text-studio-muted hover:text-white'
                }`}
              >
                <ListVideo className="h-3.5 w-3.5" />
                Lines ({segments.length})
              </button>
              <button
                onClick={() => setActiveTab('lyrics')}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                  activeTab === 'lyrics'
                    ? 'bg-studio-elevated text-studio-neon'
                    : 'text-studio-muted hover:text-white'
                }`}
              >
                <Music2 className="h-3.5 w-3.5" />
                Lyrics Sync
              </button>
            </div>

            {activeTab === 'style' && (
              <div className="space-y-4 overflow-y-auto p-4 text-xs">
                {/* Font Family Picker */}
                <div>
                  <label className="mb-2 block text-[11px] font-bold uppercase text-studio-neon">
                    Caption Font Style
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {CAPTION_FONTS.map((font) => {
                      const active = style.fontFamily === font.value
                      return (
                        <button
                          key={font.label}
                          onClick={() => setStyle({ ...style, fontFamily: font.value })}
                          className={`rounded-xl border px-3 py-2 text-left transition ${
                            active
                              ? 'border-studio-neon bg-studio-neon/10 text-studio-neon'
                              : 'border-studio-border bg-studio-bg text-white hover:border-studio-cyan/50'
                          }`}
                        >
                          <span
                            className="block truncate text-sm font-bold"
                            style={{ fontFamily: font.value }}
                          >
                            {font.label}
                          </span>
                          <span className="text-[10px] text-studio-muted">{font.tag}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Presets */}
                <div>
                  <label className="mb-2 block text-[11px] font-bold uppercase text-studio-muted">
                    Caption Presets
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {CAPTION_PRESETS.map((preset) => (
                      <button
                        key={preset.presetName}
                        onClick={() => setStyle(preset)}
                        className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                          style.presetName === preset.presetName
                            ? 'border-studio-cyan bg-studio-cyan/10 text-studio-cyan'
                            : 'border-studio-border bg-studio-bg text-white hover:border-studio-cyan/50'
                        }`}
                      >
                        {preset.presetName}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase text-studio-muted">
                      Caption Mode
                    </label>
                    <select
                      value={style.mode}
                      onChange={(e) =>
                        setStyle({ ...style, mode: e.target.value as 'word' | 'sentence' })
                      }
                      className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-white"
                    >
                      <option value="word">Word-by-Word</option>
                      <option value="sentence">Sentence</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase text-studio-muted">
                      Word Effect
                    </label>
                    <select
                      value={style.animation}
                      onChange={(e) =>
                        setStyle({
                          ...style,
                          animation: e.target.value as CaptionStyle['animation'],
                        })
                      }
                      className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-white"
                    >
                      <option value="pop">Pop Highlight</option>
                      <option value="box">Active Pill Box</option>
                      <option value="karaoke">Karaoke Fill</option>
                      <option value="highlight">Color Highlight</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <label className="rounded-xl border border-studio-border bg-studio-bg p-2">
                    <span className="block text-[10px] text-studio-muted">Text Color</span>
                    <input
                      type="color"
                      value={style.textColor}
                      onChange={(e) => setStyle({ ...style, textColor: e.target.value })}
                      className="mt-1 h-7 w-full cursor-pointer rounded bg-transparent"
                    />
                  </label>
                  <label className="rounded-xl border border-studio-border bg-studio-bg p-2">
                    <span className="block text-[10px] text-studio-muted">Highlight</span>
                    <input
                      type="color"
                      value={style.highlightColor}
                      onChange={(e) => setStyle({ ...style, highlightColor: e.target.value })}
                      className="mt-1 h-7 w-full cursor-pointer rounded bg-transparent"
                    />
                  </label>
                  <label className="rounded-xl border border-studio-border bg-studio-bg p-2">
                    <span className="block text-[10px] text-studio-muted">Outline</span>
                    <input
                      type="color"
                      value={style.strokeColor}
                      onChange={(e) => setStyle({ ...style, strokeColor: e.target.value })}
                      className="mt-1 h-7 w-full cursor-pointer rounded bg-transparent"
                    />
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-[11px] text-studio-muted">
                      <span>Font Size</span>
                      <span className="font-mono text-white">{style.fontSize.toFixed(1)}%</span>
                    </div>
                    <input
                      type="range"
                      min={2.5}
                      max={9}
                      step={0.1}
                      value={style.fontSize}
                      onChange={(e) => setStyle({ ...style, fontSize: parseFloat(e.target.value) })}
                      className="w-full accent-[#22FF88]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-studio-muted">
                      <span>Vertical Position</span>
                      <span className="font-mono text-white">{style.positionY}%</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={92}
                      step={1}
                      value={style.positionY}
                      onChange={(e) =>
                        setStyle({ ...style, positionY: parseInt(e.target.value, 10) })
                      }
                      className="w-full accent-[#00E5FF]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-studio-muted">
                      <span>Background Box Opacity</span>
                      <span className="font-mono text-white">{Math.round(style.bgOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={style.bgOpacity}
                      onChange={(e) => setStyle({ ...style, bgOpacity: parseFloat(e.target.value) })}
                      className="w-full accent-[#00E5FF]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-studio-muted">
                      <span>Outline Thickness</span>
                      <span className="font-mono text-white">{style.strokeWidth}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={1}
                      value={style.strokeWidth}
                      onChange={(e) =>
                        setStyle({ ...style, strokeWidth: parseInt(e.target.value, 10) })
                      }
                      className="w-full accent-[#22FF88]"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-4 pt-1">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={style.uppercase}
                      onChange={(e) => setStyle({ ...style, uppercase: e.target.checked })}
                      className="accent-[#22FF88]"
                    />
                    <span>ALL CAPS</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={style.shadow}
                      onChange={(e) => setStyle({ ...style, shadow: e.target.checked })}
                      className="accent-[#22FF88]"
                    />
                    <span>Drop Shadow</span>
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'timeline' && (
              <div className="flex max-h-[560px] flex-col p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-studio-muted">
                    Click line to jump & edit
                  </span>
                  <div className="flex items-center gap-1.5">
                    {segments.length > 0 && (
                      <button
                        onClick={convertAllSegmentsToABC}
                        className="rounded-lg border border-studio-neon/40 bg-studio-neon/10 px-2.5 py-1.5 text-[11px] font-bold text-studio-neon"
                      >
                        ABC Mode
                      </button>
                    )}
                    <button
                      onClick={addManualSegment}
                      className="inline-flex items-center gap-1 rounded-lg bg-studio-elevated px-2.5 py-1.5 text-xs font-bold text-white hover:bg-studio-border"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                </div>

                {segments.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-studio-border py-12 text-center text-xs text-studio-muted">
                    Click <strong className="text-studio-neon">Auto Captions</strong> above or use{' '}
                    <strong className="text-studio-cyan">Lyrics Sync</strong> for exact song lyrics.
                  </div>
                ) : (
                  <div className="space-y-2.5 overflow-y-auto pr-1">
                    {segments.map((seg) => {
                      const isActive = currentTime >= seg.start && currentTime <= seg.end
                      return (
                        <div
                          key={seg.id}
                          onClick={() => seekTo(seg.start)}
                          className={`rounded-xl border p-3 transition ${
                            isActive
                              ? 'border-studio-neon bg-studio-elevated/80'
                              : 'border-studio-border bg-studio-bg/80 hover:border-studio-cyan/50'
                          }`}
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 font-mono text-[11px]">
                              <input
                                type="number"
                                step={0.1}
                                value={seg.start}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  updateSegmentTime(seg.id, 'start', parseFloat(e.target.value))
                                }
                                className="w-16 rounded border border-studio-border bg-studio-surface px-1.5 py-0.5 text-white"
                              />
                              <span className="text-studio-muted">→</span>
                              <input
                                type="number"
                                step={0.1}
                                value={seg.end}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  updateSegmentTime(seg.id, 'end', parseFloat(e.target.value))
                                }
                                className="w-16 rounded border border-studio-border bg-studio-surface px-1.5 py-0.5 text-white"
                              />
                              <span className="text-studio-muted">sec</span>
                            </div>

                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                deleteSegment(seg.id)
                              }}
                              className="rounded p-1 text-studio-muted hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <textarea
                            rows={2}
                            value={seg.text}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => updateSegmentText(seg.id, e.target.value)}
                            className="w-full resize-none rounded-lg border border-studio-border bg-studio-surface p-2 text-xs font-medium text-white outline-none focus:border-studio-neon"
                          />
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'lyrics' && (
              <div className="flex flex-1 flex-col space-y-3 p-4 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-studio-neon">
                    Song Lyrics Sync (100% Exact Match)
                  </label>
                  <p className="text-[11px] text-studio-muted">
                    Paste Hindi, Gujarati, or English song lyrics. If <strong>English ABC</strong> is selected above, Hindi/Gujarati lyrics auto-convert into Hinglish/Gujlish!
                  </p>
                </div>

                <textarea
                  rows={8}
                  value={rawLyrics}
                  onChange={(e) => setRawLyrics(e.target.value)}
                  placeholder={`Paste lyrics here (one line per beat), e.g.\nMere nakhre chura leti hai...\n\nOR paste .LRC format:\n[00:02.10] Mere nakhre chura leti hai`}
                  className="w-full resize-none rounded-xl border border-studio-border bg-studio-bg p-3 text-xs leading-relaxed text-white outline-none focus:border-studio-neon"
                />

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleStartTapSync}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-studio-neon px-3 py-2.5 text-xs font-extrabold text-studio-bg shadow-[0_0_20px_-4px_rgba(34,255,136,0.45)] transition hover:brightness-110"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Start Tap-to-Sync
                  </button>
                  <button
                    onClick={handleImportLrc}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-studio-cyan/50 bg-studio-cyan/10 px-3 py-2.5 text-xs font-bold text-studio-cyan transition hover:bg-studio-cyan/20"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Auto-Import .LRC
                  </button>
                </div>

                {syncNotice && (
                  <div className="rounded-xl border border-studio-border bg-studio-bg/80 p-2.5 text-[11px] text-studio-cyan">
                    {syncNotice}
                  </div>
                )}

                {isTapSyncing && (
                  <div className="space-y-3 rounded-2xl border border-studio-neon/70 bg-studio-elevated p-4">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold uppercase text-studio-neon">
                        LIVE BEAT SYNC ({Math.min(syncCursor, syncLines.length)} / {syncLines.length})
                      </span>
                      <button
                        onClick={() => {
                          setIsTapSyncing(false)
                          videoRef.current?.pause()
                        }}
                        className="inline-flex items-center gap-1 text-studio-muted hover:text-white"
                      >
                        <RotateCcw className="h-3 w-3" /> Stop
                      </button>
                    </div>

                    <div className="rounded-xl bg-studio-bg p-3 text-center">
                      <span className="block text-[10px] uppercase text-studio-muted">
                        {syncCursor < syncLines.length ? 'Next Line to Stamp' : 'Final Step'}
                      </span>
                      <p className="mt-1 text-sm font-extrabold text-white">
                        {syncCursor < syncLines.length
                          ? syncLines[syncCursor]
                          : 'Tap once more to end last line!'}
                      </p>
                    </div>

                    <button
                      onClick={stampNextLyricLine}
                      className="w-full rounded-xl bg-gradient-to-r from-studio-neon to-studio-cyan py-3 text-sm font-black text-studio-bg shadow-[0_0_24px_-4px_rgba(34,255,136,0.5)] active:scale-95"
                    >
                      {syncCursor < syncLines.length
                        ? 'TAP ON BEAT (or Press SPACE)'
                        : 'FINISH SYNC (SPACE)'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}