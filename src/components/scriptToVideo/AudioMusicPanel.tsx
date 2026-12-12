import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Clock,
  Loader2,
  Lock,
  Music,
  Pause,
  Play,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { S2VAudioCategory, S2VAudioTrack } from '../../types/scriptToVideo'

interface AudioMusicPanelProps {
  audioTracks: S2VAudioTrack[]
  totalDuration: number
  musicMoodHint: string
  onUploadMusic: (file: File) => Promise<void>
  onUploadSfx: (file: File, category: S2VAudioCategory) => Promise<void>
  onUpdateAudioTrack: (id: string, patch: Partial<S2VAudioTrack>) => void
  onDeleteAudioTrack: (id: string) => Promise<void>
}

const SFX_CATEGORIES: Array<{ id: S2VAudioCategory; label: string }> = [
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'whoosh', label: 'Whoosh' },
  { id: 'impact', label: 'Impact' },
  { id: 'news', label: 'News' },
  { id: 'suspense', label: 'Suspense' },
  { id: 'ambient', label: 'Ambient' },
  { id: 'nature', label: 'Nature' },
  { id: 'transition', label: 'Transition' },
]

export const AudioMusicPanel: React.FC<AudioMusicPanelProps> = ({
  audioTracks,
  totalDuration,
  musicMoodHint,
  onUploadMusic,
  onUploadSfx,
  onUpdateAudioTrack,
  onDeleteAudioTrack,
}) => {
  const [selectedSfxCategory, setSelectedSfxCategory] = useState<S2VAudioCategory>('whoosh')
  const [filterRole, setFilterRole] = useState<'all' | 'music' | 'sfx'>('all')
  const [uploading, setUploading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null)

  const musicInputRef = useRef<HTMLInputElement>(null)
  const sfxInputRef = useRef<HTMLInputElement>(null)
  const audioElRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    return () => {
      audioElRef.current?.pause()
    }
  }, [])

  const musicAndSfxTracks = useMemo(
    () =>
      audioTracks.filter((t) => {
        if (t.role === 'voiceover') return false
        if (filterRole === 'all') return true
        return t.role === filterRole
      }),
    [audioTracks, filterRole]
  )

  const voiceCount = audioTracks.filter((t) => t.role === 'voiceover').length
  const musicCount = audioTracks.filter((t) => t.role === 'music').length
  const sfxCount = audioTracks.filter((t) => t.role === 'sfx').length

  const handleMusicChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setErrorMsg(null)
    setUploading(true)
    try {
      await onUploadMusic(file)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to decode background music file.')
    } finally {
      setUploading(false)
    }
  }

  const handleSfxChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setErrorMsg(null)
    setUploading(true)
    try {
      await onUploadSfx(file, selectedSfxCategory)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to decode sound effect file.')
    } finally {
      setUploading(false)
    }
  }

  const handleTogglePlay = (track: S2VAudioTrack) => {
    if (!track.objectUrl) return
    if (playingTrackId === track.id) {
      audioElRef.current?.pause()
      setPlayingTrackId(null)
      return
    }
    audioElRef.current?.pause()
    const audio = new Audio(track.objectUrl)
    audio.volume = Math.min(1, track.volume)
    audio.currentTime = track.trimStart
    audio.ontimeupdate = () => {
      if (audio.currentTime >= track.trimEnd) {
        audio.pause()
        setPlayingTrackId(null)
      }
    }
    audio.onended = () => setPlayingTrackId(null)
    audioElRef.current = audio
    setPlayingTrackId(track.id)
    audio.play().catch(() => setPlayingTrackId(null))
  }

  return (
    <div className="grid gap-5 text-xs lg:grid-cols-12">
      <input
        ref={musicInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={handleMusicChange}
      />
      <input
        ref={sfxInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={handleSfxChange}
      />

      {/* LEFT: Background Music & 8-Category SFX Uploaders */}
      <div className="space-y-4 lg:col-span-5">
        {/* Background Music Upload */}
        <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
              <Music className="h-4 w-4" />
              Background Music
            </h3>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
              {musicCount} track(s)
            </span>
          </div>

          <p className="rounded-xl border border-slate-800 bg-[#080C10] p-2.5 text-[11px] text-slate-300">
            <span className="font-bold text-cyan-300">Suggested Mood:</span> {musicMoodHint}
          </p>

          <button
            type="button"
            disabled={uploading}
            onClick={() => musicInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-500/50 bg-emerald-500/10 py-3 text-xs font-extrabold text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-40"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            Upload Background Music (MP3 / WAV / M4A)
          </button>

          <p className="text-[10px] leading-relaxed text-slate-400">
            Music volume defaults to <strong>35%</strong> with smooth Fade In/Out so it sits cleanly
            under your {voiceCount} voiceover track(s). Use only your own or properly licensed
            audio files.
          </p>
        </div>

        {/* Sound Effects (8 Categories) */}
        <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-violet-300">
              <Sparkles className="h-4 w-4" />
              Sound Effects (8 Categories)
            </h3>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
              {sfxCount} clip(s)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-2">
            {SFX_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedSfxCategory(cat.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                  selectedSfxCategory === cat.id
                    ? 'border-violet-400 bg-violet-500/15 text-violet-200'
                    : 'border-slate-800 bg-[#080C10] text-slate-400 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={uploading}
            onClick={() => sfxInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-violet-500/50 bg-violet-500/10 py-2.5 text-xs font-extrabold text-violet-200 transition hover:bg-violet-500/20 disabled:opacity-40"
          >
            <Upload className="h-4 w-4" />
            Upload &quot;{SFX_CATEGORIES.find((c) => c.id === selectedSfxCategory)?.label}&quot; SFX
          </button>

          {errorMsg && (
            <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-[11px] font-semibold text-red-300">
              {errorMsg}
            </p>
          )}
        </div>
      </div>

      {/* RIGHT: Multi-Track Music & SFX Mixer */}
      <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
            Music &amp; SFX Tracks ({musicAndSfxTracks.length})
          </h3>
          <div className="flex gap-1">
            {(
              [
                { id: 'all', label: `All (${musicCount + sfxCount})` },
                { id: 'music', label: `Music (${musicCount})` },
                { id: 'sfx', label: `SFX (${sfxCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterRole(tab.id)}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  filterRole === tab.id
                    ? 'bg-cyan-400 text-slate-950'
                    : 'border border-slate-800 bg-[#080C10] text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {musicAndSfxTracks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-[#080C10] p-10 text-center text-slate-400">
            <Music className="mx-auto h-8 w-8 text-slate-600" />
            <p className="mt-2 font-bold text-slate-200">No background music or SFX added yet</p>
            <p className="mt-1 text-[11px]">
              Upload your background soundtrack or sound effects on the left to adjust volume,
              trim, start position, and smooth fade-in / fade-out.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {musicAndSfxTracks.map((track) => {
              const clipDur = Math.max(0.1, track.trimEnd - track.trimStart)
              const isPlaying = playingTrackId === track.id
              const isMusic = track.role === 'music'

              return (
                <div
                  key={track.id}
                  className="space-y-3 rounded-xl border border-slate-800 bg-[#080C10] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTogglePlay(track)}
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-950 ${
                          isMusic ? 'bg-emerald-400' : 'bg-violet-400'
                        }`}
                      >
                        {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-white">
                            {track.name}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                              isMusic
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-violet-500/15 text-violet-300'
                            }`}
                          >
                            {track.category}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-400">
                          <Clock className="h-3 w-3" />
                          {track.startTime.toFixed(1)}s → {(track.startTime + clipDur).toFixed(1)}s
                          (Clip: {clipDur.toFixed(1)}s)
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onUpdateAudioTrack(track.id, { muted: !track.muted })}
                        title={track.muted ? 'Unmute' : 'Mute'}
                        className={`rounded-lg border border-slate-800 bg-[#111820] p-1.5 ${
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
                        onClick={() => onUpdateAudioTrack(track.id, { locked: !track.locked })}
                        title={track.locked ? 'Unlock' : 'Lock'}
                        className={`rounded-lg border border-slate-800 bg-[#111820] p-1.5 ${
                          track.locked ? 'text-amber-300' : 'text-slate-400'
                        }`}
                      >
                        {track.locked ? (
                          <Lock className="h-3.5 w-3.5" />
                        ) : (
                          <Unlock className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteAudioTrack(track.id)}
                        title="Delete Track"
                        className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Waveform Preview */}
                  <div className="flex h-8 items-end gap-[2px] overflow-hidden rounded-lg bg-[#05080C] px-2 py-1">
                    {track.waveformPeaks.map((p, i) => (
                      <div
                        key={i}
                        style={{ height: `${Math.max(12, Math.round(p * 100))}%` }}
                        className={`flex-1 rounded-full ${
                          track.muted
                            ? 'bg-slate-700'
                            : isMusic
                              ? 'bg-emerald-400/80'
                              : 'bg-violet-400/80'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Volume + Fade In / Out */}
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span>Volume</span>
                        <span className="font-mono text-white">
                          {Math.round(track.volume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1.5}
                        step={0.05}
                        value={track.volume}
                        onChange={(e) =>
                          onUpdateAudioTrack(track.id, { volume: parseFloat(e.target.value) })
                        }
                        className="w-full accent-emerald-400"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span>Fade In</span>
                        <span className="font-mono text-white">{track.fadeIn.toFixed(1)}s</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={5}
                        step={0.1}
                        value={track.fadeIn}
                        onChange={(e) =>
                          onUpdateAudioTrack(track.id, { fadeIn: parseFloat(e.target.value) })
                        }
                        className="w-full accent-cyan-400"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span>Fade Out</span>
                        <span className="font-mono text-white">{track.fadeOut.toFixed(1)}s</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={5}
                        step={0.1}
                        value={track.fadeOut}
                        onChange={(e) =>
                          onUpdateAudioTrack(track.id, { fadeOut: parseFloat(e.target.value) })
                        }
                        className="w-full accent-cyan-400"
                      />
                    </div>
                  </div>

                  {/* Start / Trim Controls */}
                  <div className="grid grid-cols-3 gap-2">
                    <label>
                      <span className="block text-[9px] text-slate-400">Timeline Start (s)</span>
                      <input
                        type="number"
                        min={0}
                        max={Math.max(60, totalDuration)}
                        step={0.1}
                        value={track.startTime}
                        onChange={(e) =>
                          onUpdateAudioTrack(track.id, {
                            startTime: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        className="mt-0.5 w-full rounded border border-slate-800 bg-[#0D131A] px-2 py-1 font-mono text-[10px] text-white"
                      />
                    </label>
                    <label>
                      <span className="block text-[9px] text-slate-400">Trim In (s)</span>
                      <input
                        type="number"
                        min={0}
                        max={Math.max(0, track.trimEnd - 0.1)}
                        step={0.1}
                        value={track.trimStart}
                        onChange={(e) => {
                          const v = Math.max(0, parseFloat(e.target.value) || 0)
                          onUpdateAudioTrack(track.id, {
                            trimStart: Math.min(v, track.trimEnd - 0.1),
                          })
                        }}
                        className="mt-0.5 w-full rounded border border-slate-800 bg-[#0D131A] px-2 py-1 font-mono text-[10px] text-white"
                      />
                    </label>
                    <label>
                      <span className="block text-[9px] text-slate-400">Trim Out (s)</span>
                      <input
                        type="number"
                        min={track.trimStart + 0.1}
                        max={track.sourceDuration}
                        step={0.1}
                        value={track.trimEnd}
                        onChange={(e) => {
                          const v = Math.min(
                            track.sourceDuration,
                            parseFloat(e.target.value) || track.sourceDuration
                          )
                          onUpdateAudioTrack(track.id, {
                            trimEnd: Math.max(track.trimStart + 0.1, v),
                          })
                        }}
                        className="mt-0.5 w-full rounded border border-slate-800 bg-[#0D131A] px-2 py-1 font-mono text-[10px] text-white"
                      />
                    </label>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}