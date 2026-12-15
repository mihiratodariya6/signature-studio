import React, { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  AudioWaveform,
  CheckCircle2,
  Download,
  Loader2,
  Music2,
  Upload,
  X,
} from 'lucide-react'
import {
  separateVocalsAndInstrumental,
  type VocalSeparationProgress,
  type VocalSeparationResult,
} from '../services/vocalSeparation'

interface VocalSeparationStudioProps {
  onBack: () => void
}

export const VocalSeparationStudio: React.FC<VocalSeparationStudioProps> = ({ onBack }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [progress, setProgress] = useState<VocalSeparationProgress | null>(null)
  const [result, setResult] = useState<VocalSeparationResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const resultRef = useRef<VocalSeparationResult | null>(null)

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      resultRef.current?.cleanup()
    }
  }, [])

  const handleFilePick = (file: File) => {
    resultRef.current?.cleanup()
    resultRef.current = null
    setResult(null)
    setError(null)
    setProgress(null)
    setSelectedFile(file)
  }

  const handleSeparate = async () => {
    if (!selectedFile) return
    setError(null)
    setIsProcessing(true)
    resultRef.current?.cleanup()
    resultRef.current = null
    setResult(null)

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const output = await separateVocalsAndInstrumental(selectedFile, {
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      })
      resultRef.current = output
      setResult(output)
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setError('Vocal separation cancelled.')
      } else {
        setError(err instanceof Error ? err.message : 'Vocal separation failed.')
      }
    } finally {
      abortRef.current = null
      setIsProcessing(false)
    }
  }

  const handleCancel = () => {
    abortRef.current?.abort()
    abortRef.current = null
  }

  const downloadBlob = (url: string, suffix: string) => {
    const base =
      selectedFile?.name.replace(/\.[^/.]+$/, '').replace(/[^\w.-]+/g, '-') || 'track'
    const a = document.createElement('a')
    a.href = url
    a.download = `${base}-${suffix}-signaturestudio.wav`
    a.click()
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 pt-4 sm:px-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-studio-border bg-studio-surface px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              handleCancel()
              onBack()
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-xs font-semibold text-white transition hover:border-studio-cyan"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </button>
          <div>
            <h2 className="text-sm font-extrabold text-white sm:text-base">
              AI Vocal &amp; Instrumental Splitter
            </h2>
            <p className="text-[11px] text-studio-cyan">
              Demucs AI Stem Separation · Separate Vocals &amp; Background Music
            </p>
          </div>
        </div>
      </div>

      {/* Upload & Trigger Card */}
      <div className="space-y-4 rounded-2xl border border-studio-border bg-studio-surface p-5">
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,video/mp4,video/webm"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) handleFilePick(f)
            e.target.value = ''
          }}
        />

        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-studio-border bg-studio-bg/70 px-6 py-10 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-studio-neon/15 text-studio-neon">
            <AudioWaveform className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-white">
            {selectedFile ? selectedFile.name : 'Upload Audio or Song File'}
          </h3>
          <p className="mt-1 text-xs text-studio-muted">
            {selectedFile
              ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Ready for Demucs separation`
              : 'MP3, WAV, M4A, OGG, or MP4 clip — vocals and instrumental will be split into 2 tracks.'}
              
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-4 py-2 text-xs font-bold text-white transition hover:border-studio-cyan disabled:opacity-40"
            >
              <Upload className="h-3.5 w-3.5 text-studio-cyan" />
              {selectedFile ? 'Change File' : 'Select Audio File'}
            </button>

            {isProcessing ? (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/60 bg-red-500/20 px-4 py-2 text-xs font-extrabold text-red-200 hover:bg-red-500/30"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
            ) : (
              <button
                type="button"
                disabled={!selectedFile}
                onClick={() => void handleSeparate()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-studio-neon to-studio-cyan px-5 py-2 text-xs font-extrabold text-studio-bg shadow-[0_0_20px_-4px_rgba(34,255,136,0.45)] transition hover:brightness-110 disabled:opacity-40"
              >
                <Music2 className="h-4 w-4" />
                Separate Vocals &amp; Music
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        {progress && isProcessing && (
          <div className="space-y-2 rounded-xl border border-studio-cyan/35 bg-studio-bg p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-semibold text-studio-cyan">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {progress.message}
              </span>
              <span className="font-mono text-studio-muted">{progress.percent}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-studio-surface">
              <div
                className="h-full bg-gradient-to-r from-studio-neon to-studio-cyan transition-all"
                style={{ width: `${Math.max(5, progress.percent)}%` }}
              />
            </div>
          </div>
        )}

        {/* Error Notice */}
        {error && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </span>
            <button type="button" onClick={() => setError(null)} className="hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Separated Output Tracks */}
        {result && (
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-2 text-xs font-bold text-studio-neon">
              <CheckCircle2 className="h-4 w-4" />
              Tracks separated! Preview or download below:
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-studio-neon/40 bg-studio-bg p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white">Vocals Track</span>
                  <button
                    type="button"
                    onClick={() => downloadBlob(result.vocalsUrl, 'vocals')}
                    className="inline-flex items-center gap-1 rounded-lg bg-studio-neon px-3 py-1.5 text-[11px] font-extrabold text-studio-bg hover:brightness-110"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </div>
                <audio controls src={result.vocalsUrl} className="w-full" />
              </div>

              <div className="space-y-3 rounded-xl border border-studio-cyan/40 bg-studio-bg p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white">Instrumental / Music</span>
                  <button
                    type="button"
                    onClick={() => downloadBlob(result.instrumentalUrl, 'instrumental')}
                    className="inline-flex items-center gap-1 rounded-lg bg-studio-cyan px-3 py-1.5 text-[11px] font-extrabold text-studio-bg hover:brightness-110"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </div>
                <audio controls src={result.instrumentalUrl} className="w-full" />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}