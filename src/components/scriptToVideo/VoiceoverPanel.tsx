import React, { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Clock,
  Loader2,
  Mic,
  Pause,
  Play,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type {
  S2VAudioTrack,
  S2VLanguage,
  ScriptScene,
} from '../../types/scriptToVideo'
import type { VoiceOption } from '../../types/voice'
import {
  MicVoiceoverRecorder,
  voiceService,
} from '../../services/typography/voiceService'

interface VoiceoverPanelProps {
  language: S2VLanguage
  scenes: ScriptScene[]
  selectedSceneId: string | null
  voiceoverTracks: S2VAudioTrack[]
  onSelectScene: (id: string) => void
  onUploadVoiceover: (file: File, sceneId: string | null) => Promise<void>
  onRecordVoiceoverComplete: (
    blob: Blob,
    name: string,
    sceneId: string | null
  ) => Promise<void>
  onUpdateAudioTrack: (id: string, patch: Partial<S2VAudioTrack>) => void
  onDeleteAudioTrack: (id: string) => Promise<void>
  onAssignVoiceToScene: (trackId: string, sceneId: string | null, syncSceneDuration: boolean) => void
}

export const VoiceoverPanel: React.FC<VoiceoverPanelProps> = ({
  language,
  scenes,
  selectedSceneId,
  voiceoverTracks,
  onSelectScene,
  onUploadVoiceover,
  onRecordVoiceoverComplete,
  onUpdateAudioTrack,
  onDeleteAudioTrack,
  onAssignVoiceToScene,
}) => {
  const [voices, setVoices] = useState<VoiceOption[]>([])
  const [selectedVoiceId, setSelectedVoiceId] = useState('')
  const [rate, setRate] = useState(1.0)
  const [pitch, setPitch] = useState(1.0)
  const [isSpeaking, setIsSpeaking] = useState(false)

  const [isRecording, setIsRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const uploadRef = useRef<HTMLInputElement>(null)
  const recorderRef = useRef<MicVoiceoverRecorder | null>(null)
  const timerRef = useRef<number | null>(null)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)

  const activeScene = scenes.find((s) => s.id === selectedSceneId) ?? scenes[0] ?? null

  useEffect(() => {
    const refresh = () => {
      const verified = voiceService.getVerifiedVoices(language)
      setVoices(verified)
      setSelectedVoiceId((prev) =>
        verified.some((v) => v.id === prev) ? prev : (verified[0]?.id ?? '')
      )
    }
    refresh()
    return voiceService.subscribeVoicesChanged(refresh)
  }, [language])

  useEffect(() => {
    return () => {
      voiceService.stopAllPreviews()
      if (timerRef.current) window.clearInterval(timerRef.current)
      recorderRef.current?.cleanup()
      previewAudioRef.current?.pause()
    }
  }, [])

  const limitationNote = voiceService.getHonestLimitationNote(language, voices.length)

  const handlePreviewSpeech = (text: string) => {
    setErrorMsg(null)
    setIsSpeaking(true)
    voiceService.previewSpeech(
      { text, language, voiceId: selectedVoiceId, rate, pitch },
      () => setIsSpeaking(false),
      (msg) => {
        setErrorMsg(msg)
        setIsSpeaking(false)
      }
    )
  }

  const handleToggleMicRecord = async () => {
    setErrorMsg(null)
    setStatusMsg(null)
    if (!isRecording) {
      try {
        const rec = new MicVoiceoverRecorder()
        recorderRef.current = rec
        await rec.start()
        setRecordSeconds(0)
        setIsRecording(true)
        timerRef.current = window.setInterval(() => {
          setRecordSeconds((s) => Number((s + 0.1).toFixed(1)))
        }, 100)
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Microphone permission denied or unavailable.'
        )
      }
    } else {
      if (timerRef.current) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
      setIsRecording(false)
      try {
        const res = await recorderRef.current?.stop()
        if (res) {
          const label = activeScene
            ? `Scene ${activeScene.order} Voiceover`
            : `Voiceover ${voiceoverTracks.length + 1}`
          await onRecordVoiceoverComplete(res.blob, label, activeScene?.id ?? null)
          setStatusMsg(`Recorded ${res.durationSec}s voiceover and saved to project!`)
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Recording could not be saved.')
      }
    }
  }

  const handleUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setErrorMsg(null)
    setStatusMsg(null)
    setUploading(true)
    try {
      await onUploadVoiceover(file, activeScene?.id ?? null)
      setStatusMsg(`Uploaded "${file.name}" to Voiceover Studio.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to decode voiceover file.')
    } finally {
      setUploading(false)
    }
  }

  const handleToggleTrackPlay = (track: S2VAudioTrack) => {
    if (!track.objectUrl) return
    if (playingTrackId === track.id) {
      previewAudioRef.current?.pause()
      setPlayingTrackId(null)
      return
    }
    previewAudioRef.current?.pause()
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
    previewAudioRef.current = audio
    setPlayingTrackId(track.id)
    audio.play().catch(() => setPlayingTrackId(null))
  }

  return (
    <div className="grid gap-5 text-xs lg:grid-cols-12">
      <input
        ref={uploadRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={handleUploadChange}
      />

      {/* LEFT: Record / Upload + Verified Browser Speech Preview */}
      <div className="space-y-4 lg:col-span-5">
        {/* Target Scene Picker + Record & Upload */}
        <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
            1. Record or Upload Voiceover
          </h3>

          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
              Target Scene for New Voiceover
            </label>
            <select id="select-VoiceoverPanel-1" aria-label="VoiceoverPanel option 1"
              value={activeScene?.id ?? ''}
              onChange={(e) => onSelectScene(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-[#080C10] px-2.5 py-2 text-xs text-white outline-none focus:border-cyan-400"
            >
              <option value="">Independent Full-Timeline Track</option>
              {scenes.map((s, idx) => (
                <option key={s.id} value={s.id}>
                  Scene #{idx + 1}: {s.title} ({s.durationSec}s)
                </option>
              ))}
            </select>
          </div>

          {activeScene && (
            <div className="rounded-xl border border-slate-800/90 bg-[#080C10] p-3">
              <span className="block text-[9px] font-bold uppercase text-cyan-300">
                Read Script Aloud (Scene #{activeScene.order})
              </span>
              <p className="mt-1 text-xs leading-relaxed text-slate-100">
                {activeScene.narrationText}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleToggleMicRecord}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition ${
                isRecording
                  ? 'border border-red-500 bg-red-500/20 text-red-200'
                  : 'bg-amber-400 text-slate-950 hover:brightness-110'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="h-3.5 w-3.5" />
                  Stop ({recordSeconds.toFixed(1)}s)
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  Record Mic
                </>
              )}
            </button>

            <button
              type="button"
              disabled={uploading}
              onClick={() => uploadRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-500/50 bg-cyan-500/10 py-2.5 text-xs font-extrabold text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-40"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              Upload Audio
            </button>
          </div>

          {statusMsg && (
            <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-[11px] font-semibold text-emerald-300">
              {statusMsg}
            </p>
          )}
          {errorMsg && (
            <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-[11px] font-semibold text-red-300">
              {errorMsg}
            </p>
          )}
        </div>

        {/* Multilingual OS SpeechSynthesis Preview (Honest) */}
        <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
              2. Browser Voice Preview ({language})
            </h3>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
              {voices.length} verified
            </span>
          </div>

          <select id="select-VoiceoverPanel-2" aria-label="VoiceoverPanel option 2"
            value={selectedVoiceId}
            disabled={voices.length === 0}
            onChange={(e) => setSelectedVoiceId(e.target.value)}
            className="w-full rounded-lg border border-slate-800 bg-[#080C10] px-2.5 py-2 text-[11px] text-white disabled:opacity-50"
          >
            {voices.length === 0 ? (
              <option value="">No installed OS voice detected for {language}</option>
            ) : (
              voices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.lang}
                  {v.gender !== 'unknown' ? ` · ${v.gender}` : ''})
                </option>
              ))
            )}
          </select>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Speed</span>
                <span className="font-mono text-white">{rate.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.5}
                step={0.05}
                value={rate}
                onChange={(e) => setRate(parseFloat(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Pitch</span>
                <span className="font-mono text-white">{pitch.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.4}
                step={0.05}
                value={pitch}
                onChange={(e) => setPitch(parseFloat(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>
          </div>

          <div className="flex gap-2">
            {isSpeaking ? (
              <button
                type="button"
                onClick={() => {
                  voiceService.stopAllPreviews()
                  setIsSpeaking(false)
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/15 py-2 font-bold text-red-200"
              >
                <Square className="h-3.5 w-3.5" />
                Stop Preview
              </button>
            ) : (
              <button
                type="button"
                disabled={!activeScene || !voiceService.isSpeechSupported()}
                onClick={() => activeScene && handlePreviewSpeech(activeScene.narrationText)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-cyan-400 py-2 font-extrabold text-slate-950 hover:brightness-110 disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5" />
                Preview Selected Scene
              </button>
            )}
          </div>

          <p className="flex items-start gap-2 rounded-xl border border-slate-800 bg-[#080C10] p-2.5 text-[10px] leading-relaxed text-slate-400">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
            <span>{limitationNote}</span>
          </p>
        </div>
      </div>

      {/* RIGHT: Voiceover Tracks List & Trim/Assign Controls */}
      <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4 lg:col-span-7">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
            Voiceover Tracks ({voiceoverTracks.length})
          </h3>
          <span className="text-[10px] text-slate-400">
            Mixes directly into Preview &amp; Video Export
          </span>
        </div>

        {voiceoverTracks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-[#080C10] p-10 text-center text-slate-400">
            <Mic className="mx-auto h-8 w-8 text-slate-600" />
            <p className="mt-2 font-bold text-slate-200">No voiceover recordings yet</p>
            <p className="mt-1 text-[11px]">
              Use <strong className="text-amber-300">Record Mic</strong> or{' '}
              <strong className="text-cyan-300">Upload Audio</strong> on the left to add narration.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {voiceoverTracks.map((track) => {
              const clipDur = Math.max(0.1, track.trimEnd - track.trimStart)
              const isPlayingThis = playingTrackId === track.id

              return (
                <div
                  key={track.id}
                  className="space-y-3 rounded-xl border border-slate-800 bg-[#080C10] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleTrackPlay(track)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-400 text-slate-950"
                      >
                        {isPlayingThis ? (
                          <Pause className="h-4 w-4" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <span className="block truncate text-xs font-extrabold text-white">
                          {track.name}
                        </span>
                        <span className="inline-flex items-center gap-2 text-[10px] text-slate-400">
                          <Clock className="h-3 w-3 text-amber-300" />
                          Starts @{track.startTime.toFixed(1)}s · Length {clipDur.toFixed(1)}s
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUpdateAudioTrack(track.id, { muted: !track.muted })}
                        className={`rounded-lg border border-slate-800 bg-[#111820] p-1.5 ${
                          track.muted ? 'text-red-400' : 'text-emerald-300'
                        }`}
                        title={track.muted ? 'Unmute' : 'Mute'}
                      >
                        {track.muted ? (
                          <VolumeX className="h-3.5 w-3.5" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteAudioTrack(track.id)}
                        className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20"
                        title="Delete Voiceover"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Waveform Bar */}
                  <div className="flex h-9 items-end gap-[2px] overflow-hidden rounded-lg bg-[#05080C] px-2 py-1">
                    {track.waveformPeaks.map((p, i) => (
                      <div
                        key={i}
                        style={{ height: `${Math.max(12, Math.round(p * 100))}%` }}
                        className={`flex-1 rounded-full ${
                          track.muted ? 'bg-slate-700' : 'bg-amber-400/80'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Scene Assignment + Volume + Timing/Trim */}
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[9px] font-bold uppercase text-slate-400">
                        Assign to Scene (Auto-aligns start time)
                      </label>
                      <div className="flex gap-1.5">
                        <select id="select-VoiceoverPanel-3" aria-label="VoiceoverPanel option 3"
                          value={track.sceneId ?? ''}
                          onChange={(e) =>
                            onAssignVoiceToScene(track.id, e.target.value || null, false)
                          }
                          className="min-w-0 flex-1 rounded-lg border border-slate-800 bg-[#0D131A] px-2 py-1 text-[11px] text-white"
                        >
                          <option value="">Manual Start Time</option>
                          {scenes.map((s, idx) => (
                            <option key={s.id} value={s.id}>
                              Scene #{idx + 1}: {s.title}
                            </option>
                          ))}
                        </select>
                        {track.sceneId && (
                          <button
                            type="button"
                            title="Match scene duration to this voiceover clip"
                            onClick={() => onAssignVoiceToScene(track.id, track.sceneId, true)}
                            className="shrink-0 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                          >
                            Fit Dur
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex justify-between text-[9px] font-bold uppercase text-slate-400">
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
                        className="mt-1 w-full accent-amber-400"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <label>
                      <span className="block text-[9px] text-slate-400">Start Time (s)</span>
                      <input
                        type="number"
                        min={0}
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