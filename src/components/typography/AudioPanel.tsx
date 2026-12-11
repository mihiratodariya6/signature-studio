import React, { useRef, useState } from 'react'
import {
  Download,
  Loader2,
  Lock,
  Mic,
  Music,
  Scissors,
  Sparkles,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { AudioTrackClip, AudioTrackRole } from '../../types/voice'

interface AudioPanelProps {
  audioTracks: AudioTrackClip[]
  selectedAudioId: string | null
  currentTime: number
  projectDuration: number
  onSelectAudio: (id: string | null) => void
  onImportAudioFile: (file: File, role: AudioTrackRole) => Promise<void>
  onUpdateAudioTrack: (id: string, patch: Partial<AudioTrackClip>) => void
  onSplitAudioTrack: (id: string, splitTime: number) => void
  onDeleteAudioTrack: (id: string) => void
  onDownloadWavMix: () => Promise<void>
  isMixingWav: boolean
}

export const AudioPanel: React.FC<AudioPanelProps> = ({
  audioTracks,
  selectedAudioId,
  currentTime,
  projectDuration,
  onSelectAudio,
  onImportAudioFile,
  onUpdateAudioTrack,
  onSplitAudioTrack,
  onDeleteAudioTrack,
  onDownloadWavMix,
  isMixingWav,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const pendingRoleRef = useRef<AudioTrackRole>('music')
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedTrack = audioTracks.find((t) => t.id === selectedAudioId) ?? null

  const triggerUpload = (role: AudioTrackRole) => {
    pendingRoleRef.current = role
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    setImporting(true)
    try {
      await onImportAudioFile(file, pendingRoleRef.current)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not decode this audio file.')
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="space-y-3.5 text-xs">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Import Controls */}
      <div className="space-y-2">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Import Audio Tracks
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={importing}
            onClick={() => triggerUpload('music')}
            className="flex flex-col items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-2 text-[10px] font-bold text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-40"
          >
            <Music className="h-4 w-4" />
            Music
          </button>
          <button
            type="button"
            disabled={importing}
            onClick={() => triggerUpload('voice')}
            className="flex flex-col items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/10 py-2 text-[10px] font-bold text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-40"
          >
            <Mic className="h-4 w-4" />
            Voice
          </button>
          <button
            type="button"
            disabled={importing}
            onClick={() => triggerUpload('sfx')}
            className="flex flex-col items-center gap-1 rounded-xl border border-violet-500/40 bg-violet-500/10 py-2 text-[10px] font-bold text-violet-200 transition hover:bg-violet-500/20 disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4" />
            SFX
          </button>
        </div>

        {importing && (
          <div className="flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] text-cyan-200">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Decoding audio &amp; generating waveform...
          </div>
        )}

        {error && (
          <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-300">
            {error}
          </p>
        )}
      </div>

      {/* Tracks List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Audio Tracks ({audioTracks.length})
          </span>
          {audioTracks.length > 0 && (
            <button
              type="button"
              disabled={isMixingWav}
              onClick={onDownloadWavMix}
              className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-40"
            >
              {isMixingWav ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Download className="h-3 w-3" />
              )}
              Mix WAV
            </button>
          )}
        </div>

        {audioTracks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-[#0D131A] p-3 text-center text-[11px] text-slate-400">
            No audio tracks yet. Import MP3 / WAV / M4A music, voiceover, or sound effects above.
          </div>
        ) : (
          <div className="space-y-1.5">
            {audioTracks.map((track) => {
              const selected = track.id === selectedAudioId
              const clipDur = Math.max(0.1, track.trimEnd - track.trimStart)
              return (
                <div
                  key={track.id}
                  onClick={() => onSelectAudio(track.id)}
                  className={`cursor-pointer rounded-xl border p-2 transition ${
                    selected
                      ? 'border-cyan-400/70 bg-cyan-500/10'
                      : 'border-slate-800 bg-[#0D131A] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="min-w-0">
                      <span className="block truncate text-[11px] font-bold text-white">
                        {track.name}
                      </span>
                      <span className="block text-[10px] text-slate-400">
                        {track.role.toUpperCase()} · {track.startTime.toFixed(1)}s →{' '}
                        {(track.startTime + clipDur).toFixed(1)}s
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        title={track.muted ? 'Unmute' : 'Mute'}
                        onClick={(e) => {
                          e.stopPropagation()
                          onUpdateAudioTrack(track.id, { muted: !track.muted })
                        }}
                        className={`rounded p-1 hover:bg-slate-800 ${
                          track.muted ? 'text-red-400' : 'text-emerald-300'
                        }`}
                      >
                        {track.muted ? (
                          <VolumeX className="h-3.5 w-3.5" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        title={track.locked ? 'Unlock Track' : 'Lock Track'}
                        onClick={(e) => {
                          e.stopPropagation()
                          onUpdateAudioTrack(track.id, { locked: !track.locked })
                        }}
                        className={`rounded p-1 hover:bg-slate-800 ${
                          track.locked ? 'text-amber-300' : 'text-slate-400'
                        }`}
                      >
                        {track.locked ? (
                          <Lock className="h-3 w-3" />
                        ) : (
                          <Unlock className="h-3 w-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        title="Delete Track"
                        onClick={(e) => {
                          e.stopPropagation()
                          onDeleteAudioTrack(track.id)
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-red-500/15 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Mini Waveform Preview */}
                  <div className="mt-1.5 flex h-6 items-end gap-[1.5px] overflow-hidden rounded bg-[#070B0F] px-1 py-0.5">
                    {track.waveformPeaks.slice(0, 48).map((peak, i) => (
                      <div
                        key={i}
                        style={{ height: `${Math.max(12, Math.round(peak * 100))}%` }}
                        className={`flex-1 rounded-full ${
                          track.muted
                            ? 'bg-slate-700'
                            : track.role === 'voice'
                              ? 'bg-amber-400/80'
                              : track.role === 'sfx'
                                ? 'bg-violet-400/80'
                                : 'bg-emerald-400/80'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Selected Audio Inspector */}
      {selectedTrack && (
        <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              Edit Track: {selectedTrack.name}
            </span>
            <button
              type="button"
              onClick={() => onSplitAudioTrack(selectedTrack.id, currentTime)}
              title="Split audio clip at current playhead"
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-700 bg-[#111820] px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:border-cyan-400"
            >
              <Scissors className="h-3 w-3 text-cyan-300" />
              Split @{currentTime.toFixed(1)}s
            </button>
          </div>

          {/* Volume */}
          <div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Volume</span>
              <span className="font-mono text-white">
                {Math.round(selectedTrack.volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={selectedTrack.volume}
              onChange={(e) =>
                onUpdateAudioTrack(selectedTrack.id, { volume: parseFloat(e.target.value) })
              }
              className="w-full accent-emerald-400"
            />
          </div>

          {/* Position + Trim */}
          <div className="grid grid-cols-3 gap-1.5">
            <label>
              <span className="block text-[9px] text-slate-400">Start (s)</span>
              <input
                type="number"
                min={0}
                max={projectDuration}
                step={0.1}
                value={selectedTrack.startTime}
                onChange={(e) =>
                  onUpdateAudioTrack(selectedTrack.id, {
                    startTime: Math.max(0, parseFloat(e.target.value) || 0),
                  })
                }
                className="mt-0.5 w-full rounded border border-slate-800 bg-[#0A0F14] px-1.5 py-1 font-mono text-[10px] text-white"
              />
            </label>
            <label>
              <span className="block text-[9px] text-slate-400">Trim In (s)</span>
              <input
                type="number"
                min={0}
                max={Math.max(0, selectedTrack.trimEnd - 0.1)}
                step={0.1}
                value={selectedTrack.trimStart}
                onChange={(e) => {
                  const val = Math.max(0, parseFloat(e.target.value) || 0)
                  onUpdateAudioTrack(selectedTrack.id, {
                    trimStart: Math.min(val, selectedTrack.trimEnd - 0.1),
                  })
                }}
                className="mt-0.5 w-full rounded border border-slate-800 bg-[#0A0F14] px-1.5 py-1 font-mono text-[10px] text-white"
              />
            </label>
            <label>
              <span className="block text-[9px] text-slate-400">Trim Out (s)</span>
              <input
                type="number"
                min={selectedTrack.trimStart + 0.1}
                max={selectedTrack.sourceDuration}
                step={0.1}
                value={selectedTrack.trimEnd}
                onChange={(e) => {
                  const val = Math.min(
                    selectedTrack.sourceDuration,
                    parseFloat(e.target.value) || selectedTrack.sourceDuration
                  )
                  onUpdateAudioTrack(selectedTrack.id, {
                    trimEnd: Math.max(selectedTrack.trimStart + 0.1, val),
                  })
                }}
                className="mt-0.5 w-full rounded border border-slate-800 bg-[#0A0F14] px-1.5 py-1 font-mono text-[10px] text-white"
              />
            </label>
          </div>

          {/* Fade In / Fade Out */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Fade In</span>
                <span className="font-mono text-white">{selectedTrack.fadeIn.toFixed(1)}s</span>
              </div>
              <input
                type="range"
                min={0}
                max={4}
                step={0.1}
                value={selectedTrack.fadeIn}
                onChange={(e) =>
                  onUpdateAudioTrack(selectedTrack.id, { fadeIn: parseFloat(e.target.value) })
                }
                className="w-full accent-cyan-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Fade Out</span>
                <span className="font-mono text-white">{selectedTrack.fadeOut.toFixed(1)}s</span>
              </div>
              <input
                type="range"
                min={0}
                max={4}
                step={0.1}
                value={selectedTrack.fadeOut}
                onChange={(e) =>
                  onUpdateAudioTrack(selectedTrack.id, { fadeOut: parseFloat(e.target.value) })
                }
                className="w-full accent-cyan-400"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}