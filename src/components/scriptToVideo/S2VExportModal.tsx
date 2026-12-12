import React, { useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Music,
  Play,
  Subtitles,
  X,
} from 'lucide-react'
import type { S2VExportSettings, ScriptToVideoProject } from '../../types/scriptToVideo'
import {
  detectS2VExportCapabilities,
  exportS2VAudioMixWav,
  exportS2VThumbnailPng,
  exportScriptToVideoFile,
  resolveS2VExportDimensions,
  type S2VExportProgress,
} from '../../engines/scriptToVideo/videoExportEngine'
import { getTotalScenesDuration } from '../../services/scriptToVideo/scriptParserService'
import { downloadSrtFile } from '../../services/scriptToVideo/subtitleService'
import { ProBadge } from '../common/ProBadge'

interface S2VExportModalProps {
  isOpen: boolean
  project: ScriptToVideoProject
  onClose: () => void
  onUpdateExportSettings: (patch: Partial<S2VExportSettings>) => void
  onMarkExported: () => void
  onOpenPreview: () => void
}

export const S2VExportModal: React.FC<S2VExportModalProps> = ({
  isOpen,
  project,
  onClose,
  onUpdateExportSettings,
  onMarkExported,
  onOpenPreview,
}) => {
  const caps = useMemo(() => detectS2VExportCapabilities(), [])
  const [isExporting, setIsExporting] = useState(false)
  const [progress, setProgress] = useState<S2VExportProgress | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [busyExtra, setBusyExtra] = useState<'wav' | 'png' | null>(null)

  const cancelRef = useRef(false)

  if (!isOpen) return null

  const settings = project.exportSettings
  const totalDuration = getTotalScenesDuration(project.scenes)
  const dims = resolveS2VExportDimensions(project.aspectRatio, settings.resolution)
  const activeAudioCount = project.audioTracks.filter((t) => !t.muted && t.objectUrl).length
  const assignedMediaCount = project.scenes.filter((s) => Boolean(s.mediaAssetId)).length

  const handleStartVideoExport = async () => {
    setErrorMsg(null)
    setSuccessMsg(null)
    cancelRef.current = false
    setIsExporting(true)
    setProgress({ stage: 'preparing', percent: 2, message: 'Starting export...' })

    try {
      const result = await exportScriptToVideoFile(
        project,
        settings,
        (info) => setProgress(info),
        cancelRef
      )
      if (result.cancelled) {
        setErrorMsg('Export was cancelled.')
      } else {
        setSuccessMsg(result.summary)
        onMarkExported()
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Video export failed.')
    } finally {
      setIsExporting(false)
    }
  }

  const handleExportWav = async () => {
    setErrorMsg(null)
    setSuccessMsg(null)
    setBusyExtra('wav')
    try {
      const msg = await exportS2VAudioMixWav(project)
      setSuccessMsg(msg)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'WAV export failed.')
    } finally {
      setBusyExtra(null)
    }
  }

  const handleExportThumbnail = async () => {
    setErrorMsg(null)
    setSuccessMsg(null)
    setBusyExtra('png')
    try {
      const msg = await exportS2VThumbnailPng(project, 0.5)
      setSuccessMsg(msg)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Thumbnail PNG export failed.')
    } finally {
      setBusyExtra(null)
    }
  }

  return (
    <div
      onClick={() => !isExporting && onClose()}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-800 bg-[#0D131A] text-xs shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#0A0F14] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-emerald-400" />
            <div>
              <h3 className="text-sm font-extrabold text-white">Export Script to Video</h3>
              <p className="text-[10px] text-slate-400">
                Real browser Canvas + Web Audio rendering · Downloads locally with{' '}
                <span className="text-cyan-300">-signaturestudio</span>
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

        <div className="max-h-[78vh] space-y-4 overflow-y-auto p-5">
          {/* Project Summary Strip */}
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-[#0A0F14] p-3 sm:grid-cols-4">
            <div>
              <span className="block text-[9px] uppercase text-slate-400">Output</span>
              <span className="font-mono text-[11px] font-bold text-cyan-300">
                {dims.width}×{dims.height}
              </span>
            </div>
            <div>
              <span className="block text-[9px] uppercase text-slate-400">Scenes</span>
              <span className="font-mono text-[11px] font-bold text-white">
                {project.scenes.length} ({assignedMediaCount} media)
              </span>
            </div>
            <div>
              <span className="block text-[9px] uppercase text-slate-400">Duration</span>
              <span className="font-mono text-[11px] font-bold text-white">
                {totalDuration.toFixed(1)}s
              </span>
            </div>
            <div>
              <span className="block text-[9px] uppercase text-slate-400">Audio Tracks</span>
              <span className="font-mono text-[11px] font-bold text-emerald-300">
                {activeAudioCount} active
              </span>
            </div>
          </div>

          {/* Resolution Picker (720p, 1080p, honest 4K Future Pro) */}
          <div className="space-y-3 rounded-xl border border-slate-800 bg-[#0A0F14] p-3.5">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-slate-400">Resolution</span>
                <ProBadge featureId="advanced_export" compact />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['720p', '1080p'] as const).map((res) => (
                  <button
                    key={res}
                    type="button"
                    disabled={isExporting}
                    onClick={() => onUpdateExportSettings({ resolution: res })}
                    className={`rounded-xl border py-2 text-center font-extrabold uppercase transition ${
                      settings.resolution === res
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-800 bg-[#10161D] text-slate-400 hover:text-white'
                    }`}
                  >
                    {res}
                    <span className="block text-[9px] font-normal text-slate-400">
                      {res === '720p' ? 'Fast · Mobile Safe' : 'Full HD'}
                    </span>
                  </button>
                ))}

                <div
                  title="4K browser video encoding requires hardware WebCodecs pipeline planned for a future update."
                  className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#090D12] py-2 text-center opacity-60"
                >
                  <span className="font-extrabold text-slate-400">4K UHD</span>
                  <span className="text-[9px] text-amber-300">Future Pro</span>
                </div>
              </div>
            </div>

            {/* FPS & Video Bitrate */}
            <div className="grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-3">
              <div>
                <span className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                  Frame Rate
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {([24, 30, 60] as const).map((fps) => (
                    <button
                      key={fps}
                      type="button"
                      disabled={isExporting}
                      onClick={() => onUpdateExportSettings({ fps })}
                      className={`rounded-lg border py-1.5 font-mono text-[10px] font-bold ${
                        settings.fps === fps
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#10161D] text-slate-400 hover:text-white'
                      }`}
                    >
                      {fps}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                  Bitrate Quality
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(['standard', 'high', 'ultra'] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={isExporting}
                      onClick={() => onUpdateExportSettings({ quality: q })}
                      className={`rounded-lg border py-1.5 text-[10px] font-bold capitalize ${
                        settings.quality === q
                          ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                          : 'border-slate-800 bg-[#10161D] text-slate-400 hover:text-white'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Subtitles Burn-In Toggle */}
            <label className="flex cursor-pointer items-center justify-between border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-200">
              <span className="inline-flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  disabled={isExporting}
                  checked={settings.includeSubtitles}
                  onChange={(e) => onUpdateExportSettings({ includeSubtitles: e.target.checked })}
                  className="accent-cyan-400"
                />
                Burn-in Subtitles ({project.subtitles.length} cues)
              </span>
              <span className="font-mono text-[10px] text-cyan-300">
                Format: {caps.preferredExt.toUpperCase()}
              </span>
            </label>
          </div>

          {/* Honest Browser Codec Support Message */}
          {!caps.canRecordVideo ? (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-[11px] text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                MediaRecorder video export is unavailable in this browser. You can still export
                your Thumbnail PNG, WAV Audio Mix, or SRT Subtitles below.
              </span>
            </div>
          ) : !caps.supportsMp4 ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Native MP4 recording is not exposed by this browser; your video will export cleanly
                as high-quality <strong>WebM</strong> (compatible with YouTube, Chrome, VLC &amp;
                modern editors).
              </span>
            </div>
          ) : null}

          {/* Progress Indicator */}
          {isExporting && progress && (
            <div className="space-y-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-3.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-cyan-200">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {progress.message}
                </span>
                <span className="font-mono">{progress.percent}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-900">
                <div
                  style={{ width: `${progress.percent}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
                />
              </div>
              <p className="text-[10px] text-slate-300">
                Keep this tab visible while real-time audio &amp; video sync renders.
              </p>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-[11px] font-semibold text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-[11px] font-semibold text-red-300">
              {errorMsg}
            </div>
          )}

          {/* Extra Companion Exports */}
          <div className="grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-3">
            <button
              type="button"
              disabled={isExporting || busyExtra !== null || project.scenes.length === 0}
              onClick={handleExportThumbnail}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#10161D] py-2 text-[10px] font-bold text-slate-200 hover:border-cyan-400 disabled:opacity-35"
            >
              {busyExtra === 'png' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImageIcon className="h-3.5 w-3.5 text-cyan-400" />
              )}
              PNG Frame
            </button>

            <button
              type="button"
              disabled={isExporting || busyExtra !== null || activeAudioCount === 0}
              onClick={handleExportWav}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#10161D] py-2 text-[10px] font-bold text-slate-200 hover:border-amber-400 disabled:opacity-35"
            >
              {busyExtra === 'wav' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Music className="h-3.5 w-3.5 text-amber-400" />
              )}
              Audio WAV
            </button>

            <button
              type="button"
              disabled={isExporting || project.subtitles.length === 0}
              onClick={() => downloadSrtFile(project.subtitles, project.name)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#10161D] py-2 text-[10px] font-bold text-slate-200 hover:border-emerald-400 disabled:opacity-35"
            >
              <Subtitles className="h-3.5 w-3.5 text-emerald-400" />
              Subtitles SRT
            </button>
          </div>

          {/* Footer Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {!isExporting && (
              <button
                type="button"
                disabled={project.scenes.length === 0}
                onClick={() => {
                  onClose()
                  onOpenPreview()
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 font-bold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-35"
              >
                <Play className="h-3.5 w-3.5" />
                Preview First
              </button>
            )}

            <div className="ml-auto flex items-center gap-2">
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
                    disabled={!caps.canRecordVideo || project.scenes.length === 0}
                    onClick={handleStartVideoExport}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-2 font-extrabold text-slate-950 transition hover:brightness-110 disabled:opacity-40"
                  >
                    <Download className="h-4 w-4" />
                    Export {caps.preferredExt.toUpperCase()} Video
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}