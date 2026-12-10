import React, { useRef, useState } from 'react'
import {
  Upload,
  ShieldCheck,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Subtitles,
  Film,
  Volume2,
} from 'lucide-react'

export interface LocalMediaInfo {
  file: File
  url: string
  name: string
  sizeMB: string
  width: number
  height: number
  duration: number
  aspectLabel: string
}

interface VideoWorkspaceProps {
  media: LocalMediaInfo | null
  onMediaReady: (info: LocalMediaInfo | null) => void
  onOpenCaptions: () => void
}

function detectAspectRatio(w: number, h: number): string {
  if (!w || !h) return 'Unknown'
  const r = w / h
  if (Math.abs(r - 9 / 16) < 0.08) return '9:16 (Reels / Shorts)'
  if (Math.abs(r - 16 / 9) < 0.08) return '16:9 (YouTube)'
  if (Math.abs(r - 1) < 0.08) return '1:1 (Square)'
  if (Math.abs(r - 4 / 5) < 0.08) return '4:5 (Instagram)'
  return `${w}×${h}`
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export const VideoWorkspace: React.FC<VideoWorkspaceProps> = ({
  media,
  onMediaReady,
  onOpenCaptions,
}) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const handleFile = (file: File) => {
    setError(null)

    const validTypes = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska']
    const ext = file.name.split('.').pop()?.toLowerCase() || ''
    if (!validTypes.includes(file.type) && !['mp4', 'mov', 'webm', 'mkv'].includes(ext)) {
      setError('Unsupported format. Please upload MP4, MOV, WebM, or MKV.')
      return
    }

    const maxMB = 200
    if (file.size > maxMB * 1024 * 1024) {
      setError(`File size ${(file.size / 1024 / 1024).toFixed(1)} MB exceeds the ${maxMB} MB Free browser limit.`)
      return
    }

    if (media?.url) URL.revokeObjectURL(media.url)
    const objectUrl = URL.createObjectURL(file)

    const probeVideo = document.createElement('video')
    probeVideo.preload = 'metadata'
    probeVideo.src = objectUrl

    probeVideo.onloadedmetadata = () => {
      const width = probeVideo.videoWidth
      const height = probeVideo.videoHeight
      const duration = probeVideo.duration

      if (!duration || Number.isNaN(duration)) {
        URL.revokeObjectURL(objectUrl)
        setError('Could not read video stream. Try a standard H.264 MP4 file.')
        return
      }

      onMediaReady({
        file,
        url: objectUrl,
        name: file.name,
        sizeMB: (file.size / (1024 * 1024)).toFixed(2),
        width,
        height,
        duration,
        aspectLabel: detectAspectRatio(width, height),
      })
    }

    probeVideo.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      setError('Corrupted or browser-unsupported video codec.')
    }
  }

  const handleClear = () => {
    if (media?.url) URL.revokeObjectURL(media.url)
    onMediaReady(null)
    setError(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <section
      id="upload-workspace"
      className="rounded-2xl border border-studio-border bg-studio-surface p-4 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white sm:text-lg">
            Quick Upload & Video Preview
          </h2>
          <p className="text-xs text-studio-muted">
            MP4, MOV, WebM, MKV · Processed locally in temporary memory (₹0 storage)
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-studio-cyan/30 bg-studio-cyan/10 px-3 py-1 text-[11px] font-semibold text-studio-cyan">
          <ShieldCheck className="h-3.5 w-3.5" />
          100% Private · Auto-Cleared on Close
        </span>
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!media ? (
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setIsDragging(false)
            const file = e.dataTransfer.files?.[0]
            if (file) handleFile(file)
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-10 text-center transition ${
            isDragging
              ? 'border-studio-neon bg-studio-neon/10'
              : 'border-studio-border bg-studio-bg/70 hover:border-studio-neon/70 hover:bg-studio-elevated/40'
          }`}
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-studio-neon/15 text-studio-neon">
            <Upload className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-white">
            Tap to select video or drag & drop here
          </p>
          <p className="mt-1 text-xs text-studio-muted">
            9:16 Reels, 16:9 YouTube, 1:1 & 4:5 supported · Up to 200 MB
          </p>
          <input
            ref={inputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/x-matroska"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) handleFile(file)
            }}
          />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="relative overflow-hidden rounded-xl border border-studio-border bg-black">
            <video
              src={media.url}
              controls
              playsInline
              className="mx-auto max-h-80 w-full object-contain"
            />
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-studio-border bg-studio-bg/80 p-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-studio-neon">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span className="truncate">{media.name}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-studio-border/60 bg-studio-surface p-2.5">
                  <span className="flex items-center gap-1 text-[10px] uppercase text-studio-muted">
                    <Film className="h-3 w-3 text-studio-cyan" /> Format
                  </span>
                  <span className="mt-0.5 block font-semibold text-white">
                    {media.aspectLabel}
                  </span>
                </div>

                <div className="rounded-lg border border-studio-border/60 bg-studio-surface p-2.5">
                  <span className="text-[10px] uppercase text-studio-muted">Resolution</span>
                  <span className="mt-0.5 block font-mono font-semibold text-white">
                    {media.width} × {media.height}
                  </span>
                </div>

                <div className="rounded-lg border border-studio-border/60 bg-studio-surface p-2.5">
                  <span className="flex items-center gap-1 text-[10px] uppercase text-studio-muted">
                    <Volume2 className="h-3 w-3 text-studio-neon" /> Duration
                  </span>
                  <span className="mt-0.5 block font-mono font-semibold text-white">
                    {formatDuration(media.duration)}
                  </span>
                </div>

                <div className="rounded-lg border border-studio-border/60 bg-studio-surface p-2.5">
                  <span className="text-[10px] uppercase text-studio-muted">File Size</span>
                  <span className="mt-0.5 block font-mono font-semibold text-white">
                    {media.sizeMB} MB
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={onOpenCaptions}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-studio-neon px-4 py-2.5 text-sm font-bold text-studio-bg shadow-[0_0_24px_-4px_rgba(34,255,136,0.45)] transition hover:brightness-110"
              >
                <Subtitles className="h-4 w-4" />
                Open Auto Caption Studio
              </button>

              <button
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 rounded-xl border border-studio-border px-3.5 py-2.5 text-xs font-semibold text-studio-muted transition hover:border-red-400/60 hover:text-red-300"
              >
                <Trash2 className="h-4 w-4" />
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}