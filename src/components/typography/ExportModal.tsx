import React, { useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Music,
  Sparkles,
  X,
} from 'lucide-react'
import type { AspectRatioPreset, TypographyProject } from '../../types/typography'
import type { MultiTrackAudioEngine } from '../../services/typography/audioService'
import {
  detectExportCapabilities,
  exportAnimatedGif,
  exportAudioMixMp3,
  exportAudioMixWav,
  exportPngFrame,
  exportSynchronizedVideo,
  resolveExportDimensions,
  type ExportFormat,
  type ExportQuality,
  type ExportResolution,
  type MediaElementLookup,
} from '../../engines/typography/exportEngine'
import { ProBadge } from '../common/ProBadge'

interface ExportModalProps {
  isOpen: boolean
  project: TypographyProject
  currentTimeRef: React.RefObject<number>
  audioEngineRef: React.RefObject<MultiTrackAudioEngine>
  mediaElementsRef: React.RefObject<MediaElementLookup>
  onClose: () => void
  onPausePlayback: () => void
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  project,
  currentTimeRef,
  audioEngineRef,
  mediaElementsRef,
  onClose,
  onPausePlayback,
}) => {
  const caps = useMemo(() => detectExportCapabilities(), [])

  const [format, setFormat] = useState<ExportFormat>('video')
  const [aspectRatio, setAspectRatio] = useState<AspectRatioPreset>(project.aspectRatio)
  const [resolution, setResolution] = useState<ExportResolution>('1080p')
  const [customWidth, setCustomWidth] = useState<number>(project.width)
  const [customHeight, setCustomHeight] = useState<number>(project.height)
  const [fps, setFps] = useState<24 | 30 | 60>(project.fps)
  const [quality, setQuality] = useState<ExportQuality>('high')

  const [isExporting, setIsExporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const cancelRef = useRef(false)

  if (!isOpen) return null

  const dims = resolveExportDimensions(aspectRatio, resolution, customWidth, customHeight)
  const isImageFormat = format === 'png' || format === 'transparentPng'
  const isAudioOnly = format === 'wav' || format === 'mp3'

  const handleStartExport = async () => {
    setErrorMsg(null)
    setSuccessMsg(null)
    onPausePlayback()
    cancelRef.current = false
    setIsExporting(true)
    setProgress(0)

    const opts = {
      format,
      aspectRatio,
      resolution,
      customWidth,
      customHeight,
      fps,
      quality,
      currentTime: currentTimeRef.current,
    }

    try {
      let msg = ''
      if (format === 'png' || format === 'transparentPng') {
        msg = await exportPngFrame(project, opts, mediaElementsRef.current)
        setProgress(100)
      } else if (format === 'wav') {
        msg = await exportAudioMixWav(project, audioEngineRef.current)
        setProgress(100)
      } else if (format === 'mp3') {
        msg = await exportAudioMixMp3(project, audioEngineRef.current, setProgress)
      } else if (format === 'gif') {
        msg = await exportAnimatedGif(
          project,
          opts,
          mediaElementsRef.current,
          setProgress,
          cancelRef
        )
      } else {
        msg = await exportSynchronizedVideo(
          project,
          opts,
          audioEngineRef.current,
          mediaElementsRef.current,
          setProgress,
          cancelRef
        )
      }
      setSuccessMsg(msg)
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Export failed. If MP3 encoder failed to load offline, use WAV export.'
      )
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div
      onClick={() => !isExporting && onClose()}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-800 bg-[#0D131A] text-xs shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#0A0F14] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-emerald-400" />
            <div>
              <h3 className="text-sm font-extrabold text-white">Export Typography Studio</h3>
              <p className="text-[10px] text-slate-400">
                Files download locally with <span className="text-cyan-300">-signaturestudio</span>{' '}
                naming
              </p>
            </div>
          </div>
          {!isExporting && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="max-h-[76vh] space-y-4 overflow-y-auto p-5">
          {/* Format Picker */}
          <div>
            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Export Format
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {(
                [
                  {
                    id: 'video',
                    label: caps.supportsMp4 ? 'Video (MP4)' : 'Video (WebM)',
                    sub: 'Synced Audio',
                    Icon: Film,
                  },
                  { id: 'png', label: 'PNG Image', sub: 'Full Res Frame', Icon: ImageIcon },
                  {
                    id: 'transparentPng',
                    label: 'Transparent PNG',
                    sub: 'No Background',
                    Icon: Sparkles,
                  },
                  { id: 'gif', label: 'Animated GIF', sub: 'Looping (≤8s)', Icon: Sparkles },
                  { id: 'wav', label: 'Audio (WAV)', sub: 'Lossless Mix', Icon: Music },
                  { id: 'mp3', label: 'Audio (MP3)', sub: '192kbps FFmpeg', Icon: Music },
                ] as Array<{ id: ExportFormat; label: string; sub: string; Icon: typeof Film }>
              ).map(({ id, label, sub, Icon }) => (
                <button
                  key={id}
                  type="button"
                  disabled={
                    isExporting ||
                    ((id === 'wav' || id === 'mp3') && project.audioTracks.length === 0)
                  }
                  onClick={() => setFormat(id)}
                  className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition disabled:opacity-35 ${
                    format === id
                      ? 'border-cyan-400 bg-cyan-500/15 text-white'
                      : 'border-slate-800 bg-[#0A0F14] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <Icon className="h-4 w-4 text-cyan-300" />
                  <span className="mt-1.5 text-[11px] font-bold">{label}</span>
                  <span className="text-[9px] text-slate-400">{sub}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Aspect Ratio + Dimensions */}
          {!isAudioOnly && (
            <div className="space-y-3 rounded-xl border border-slate-800 bg-[#0A0F14] p-3">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Aspect Ratio
                  </span>
                  <span className="font-mono text-[10px] text-cyan-300">
                    Output: {dims.width} × {dims.height} px
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {(['9:16', '16:9', '1:1', '4:5', 'custom'] as AspectRatioPreset[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={isExporting}
                      onClick={() => setAspectRatio(r)}
                      className={`rounded-lg border py-1.5 text-[10px] font-bold capitalize ${
                        aspectRatio === r
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#10161D] text-slate-400 hover:text-white'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {aspectRatio === 'custom' ? (
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    <span className="block text-[10px] text-slate-400">Width (px)</span>
                    <input
                      type="number"
                      min={240}
                      max={3840}
                      step={2}
                      value={customWidth}
                      onChange={(e) => setCustomWidth(parseInt(e.target.value, 10) || 1080)}
                      className="mt-0.5 w-full rounded border border-slate-800 bg-[#10161D] px-2 py-1 font-mono text-white"
                    />
                  </label>
                  <label>
                    <span className="block text-[10px] text-slate-400">Height (px)</span>
                    <input
                      type="number"
                      min={240}
                      max={3840}
                      step={2}
                      value={customHeight}
                      onChange={(e) => setCustomHeight(parseInt(e.target.value, 10) || 1920)}
                      className="mt-0.5 w-full rounded border border-slate-800 bg-[#10161D] px-2 py-1 font-mono text-white"
                    />
                  </label>
                </div>
              ) : (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      Resolution
                    </span>
                    <ProBadge featureId="advanced_export" compact />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['720p', '1080p', '4k'] as ExportResolution[]).map((res) => (
                      <button
                        key={res}
                        type="button"
                        disabled={isExporting}
                        onClick={() => setResolution(res)}
                        className={`rounded-lg border py-1.5 text-[11px] font-bold uppercase ${
                          resolution === res
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                            : 'border-slate-800 bg-[#10161D] text-slate-400 hover:text-white'
                        }`}
                      >
                        {res}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* FPS & Quality for Video */}
              {format === 'video' && (
                <div className="grid grid-cols-2 gap-2 border-t border-slate-800 pt-2.5">
                  <div>
                    <span className="mb-1 block text-[10px] text-slate-400">Frame Rate</span>
                    <div className="grid grid-cols-3 gap-1">
                      {([24, 30, 60] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          disabled={isExporting}
                          onClick={() => setFps(f)}
                          className={`rounded border py-1 font-mono text-[10px] font-bold ${
                            fps === f
                              ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                              : 'border-slate-800 bg-[#10161D] text-slate-400'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="mb-1 block text-[10px] text-slate-400">Video Bitrate</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['standard', 'high', 'ultra'] as ExportQuality[]).map((q) => (
                        <button
                          key={q}
                          type="button"
                          disabled={isExporting}
                          onClick={() => setQuality(q)}
                          className={`rounded border py-1 text-[10px] font-bold capitalize ${
                            quality === q
                              ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                              : 'border-slate-800 bg-[#10161D] text-slate-400'
                          }`}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Honest Browser Codec & 4K Notices */}
          {format === 'video' && !caps.supportsMp4 && (
            <p className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                This browser does not expose native MP4 MediaRecorder encoding; video will export as
                high-quality <strong>WebM</strong>.
              </span>
            </p>
          )}

          {resolution === '4k' && !isImageFormat && !isAudioOnly && caps.supports4kWarning && (
            <p className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{caps.supports4kWarning}</span>
            </p>
          )}

          {/* Progress Bar */}
          {isExporting && (
            <div className="space-y-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
              <div className="flex items-center justify-between text-[11px] font-bold text-cyan-200">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Rendering {format.toUpperCase()}...
                </span>
                <span className="font-mono">{progress}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-900">
                <div
                  style={{ width: `${progress}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
                />
              </div>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-[11px] font-semibold text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-[11px] font-semibold text-red-300">
              {errorMsg}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2 pt-1">
            {isExporting ? (
              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true
                }}
                className="rounded-xl border border-red-500/50 bg-red-500/20 px-4 py-2 font-extrabold text-red-200"
              >
                Cancel Export
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-700 bg-[#111820] px-4 py-2 font-bold text-slate-300 hover:text-white"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleStartExport}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-2 font-extrabold text-slate-950 transition hover:brightness-110"
                >
                  <Download className="h-4 w-4" />
                  Start Export
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}