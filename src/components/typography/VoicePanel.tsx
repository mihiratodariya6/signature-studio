import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Download,
  Mic,
  Play,
  RefreshCw,
  Square,
  Wand2,
} from 'lucide-react'
import type { WordTimestamp } from '../../types/animation'
import type { TextLayer } from '../../types/typography'
import type { AudioTrackClip, VoiceLanguageCode, VoiceOption } from '../../types/voice'
import {
  MicVoiceoverRecorder,
  voiceService,
} from '../../services/typography/voiceService'
import {
  shiftWordTimestamps,
  updateWordTimestamp,
} from '../../services/typography/alignmentService'
import { ProBadge } from '../common/ProBadge'

interface VoicePanelProps {
  selectedTextLayer: TextLayer | null
  audioTracks: AudioTrackClip[]
  currentTime: number
  onAddRecordedVoice: (
    blob: Blob,
    name: string,
    startTime: number
  ) => Promise<AudioTrackClip | null>
  onSyncTextToAudio: (textLayerId: string, audioClipId: string) => Promise<void>
  onEstimateTextTiming: (textLayerId: string) => void
  onUpdateWordTimestamps: (textLayerId: string, timestamps: WordTimestamp[]) => void
}

export const VoicePanel: React.FC<VoicePanelProps> = ({
  selectedTextLayer,
  audioTracks,
  currentTime,
  onAddRecordedVoice,
  onSyncTextToAudio,
  onEstimateTextTiming,
  onUpdateWordTimestamps,
}) => {
  const [language, setLanguage] = useState<VoiceLanguageCode>('gu-IN')
  const [voices, setVoices] = useState<VoiceOption[]>([])
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>('')
  const [rate, setRate] = useState<number>(1.0)
  const [pitch, setPitch] = useState<number>(1.0)
  const [scriptDraft, setScriptDraft] = useState<string>('')
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null)

  const [isRecording, setIsRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [lastRecording, setLastRecording] = useState<{ url: string; name: string } | null>(null)
  const [syncAudioId, setSyncAudioId] = useState<string>('')
  const [isSyncing, setIsSyncing] = useState(false)

  const recorderRef = useRef<MicVoiceoverRecorder | null>(null)
  const recordTimerRef = useRef<number | null>(null)

  // Sync draft script with selected text layer when empty
  useEffect(() => {
    if (selectedTextLayer && !scriptDraft) {
      setScriptDraft(selectedTextLayer.text)
    }
  }, [selectedTextLayer, scriptDraft])

  // Discover real OS/browser voices for the selected language
  useEffect(() => {
    const refresh = () => {
      const list = voiceService.getVerifiedVoices(language)
      setVoices(list)
      setSelectedVoiceId((prev) =>
        list.some((v) => v.id === prev) ? prev : (list[0]?.id ?? '')
      )
    }
    refresh()
    const unsubscribe = voiceService.subscribeVoicesChanged(refresh)
    return () => {
      unsubscribe()
    }
  }, [language])

  // Default sync track selection
  useEffect(() => {
    if (!audioTracks.length) {
      setSyncAudioId('')
      return
    }
    if (!audioTracks.some((t) => t.id === syncAudioId)) {
      const preferred = audioTracks.find((t) => t.role === 'voice') ?? audioTracks[0]
      setSyncAudioId(preferred.id)
    }
  }, [audioTracks, syncAudioId])

  // Cleanup recorder & speech on unmount
  useEffect(() => {
    return () => {
      voiceService.stopAllPreviews()
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current)
      recorderRef.current?.cleanup()
    }
  }, [])

  const sentences = useMemo(() => {
    const source = (scriptDraft || selectedTextLayer?.text || '').trim()
    if (!source) return []
    return source
      .split(/\r?\n|(?<=[.!?।॥])\s+/)
      .map((s) => s.trim())
      .filter(Boolean)
  }, [scriptDraft, selectedTextLayer])

  const limitationNote = voiceService.getHonestLimitationNote(language, voices.length)

  const previewText = (text: string) => {
    setVoiceStatus(null)
    setIsSpeaking(true)
    voiceService.previewSpeech(
      {
        text,
        language,
        voiceId: selectedVoiceId,
        rate,
        pitch,
      },
      () => setIsSpeaking(false),
      (msg) => {
        setVoiceStatus(msg)
        setIsSpeaking(false)
      }
    )
  }

  const handleToggleRecording = async () => {
    setVoiceStatus(null)
    if (!isRecording) {
      try {
        const rec = new MicVoiceoverRecorder()
        recorderRef.current = rec
        await rec.start()
        setRecordSeconds(0)
        setIsRecording(true)
        recordTimerRef.current = window.setInterval(() => {
          setRecordSeconds((s) => Number((s + 0.1).toFixed(1)))
        }, 100)
      } catch (err) {
        setVoiceStatus(
          err instanceof Error ? err.message : 'Microphone permission denied or unavailable.'
        )
      }
    } else {
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current)
        recordTimerRef.current = null
      }
      setIsRecording(false)
      try {
        const result = await recorderRef.current?.stop()
        if (result) {
          const clipName = `Voiceover ${new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}`
          const added = await onAddRecordedVoice(result.blob, clipName, currentTime)
          if (added) {
            setSyncAudioId(added.id)
            setLastRecording({ url: added.src, name: `${clipName.replace(/\s+/g, '-')}.webm` })
            setVoiceStatus(`Recorded ${result.durationSec}s voiceover & added to Timeline!`)
          }
        }
      } catch (err) {
        setVoiceStatus(err instanceof Error ? err.message : 'Could not finish recording.')
      }
    }
  }

  const handleRunAudioSync = async () => {
    if (!selectedTextLayer || !syncAudioId) return
    setIsSyncing(true)
    setVoiceStatus(null)
    try {
      await onSyncTextToAudio(selectedTextLayer.id, syncAudioId)
      setVoiceStatus('Word timing aligned to audio onsets — refine any word manually below.')
    } catch (err) {
      setVoiceStatus(err instanceof Error ? err.message : 'Audio alignment failed.')
    } finally {
      setIsSyncing(false)
    }
  }

  return (
    <div className="space-y-3.5 text-xs">
      {/* Shared Voice Architecture Header */}
      <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
            Voice Preview Engine (Free)
          </span>
          <ProBadge featureId="advanced_voice_sync" compact />
        </div>

        {/* Language Picker */}
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { code: 'gu-IN', label: 'Gujarati' },
              { code: 'hi-IN', label: 'Hindi' },
              { code: 'en-IN', label: 'English' },
            ] as Array<{ code: VoiceLanguageCode; label: string }>
          ).map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => setLanguage(item.code)}
              className={`rounded-lg border py-1.5 text-[11px] font-bold transition ${
                language === item.code
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-[#0A0F14] text-slate-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Verified Voices Dropdown */}
        <div>
          <label className="mb-1 block text-[10px] text-slate-400">
            Verified System Voices ({voices.length})
          </label>
          <select id="select-VoicePanel-1" aria-label="VoicePanel option 1"
            value={selectedVoiceId}
            disabled={voices.length === 0}
            onChange={(e) => setSelectedVoiceId(e.target.value)}
            className="w-full rounded-lg border border-slate-800 bg-[#0A0F14] px-2 py-1.5 text-[11px] text-white outline-none focus:border-cyan-400 disabled:opacity-50"
          >
            {voices.length === 0 ? (
              <option value="">No installed voice detected for this language</option>
            ) : (
              voices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.lang}
                  {v.gender !== 'unknown' ? ` · ${v.gender}` : ''})
                </option>
              ))
            )}
          </select>
        </div>

        {/* Honest Rate & Pitch Controls (No Fake Emotion Sliders) */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Speed</span>
              <span className="font-mono text-white">{rate.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.6}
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
              max={1.5}
              step={0.05}
              value={pitch}
              onChange={(e) => setPitch(parseFloat(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
        </div>

        {/* Script Box + Preview / Stop */}
        <textarea
          rows={2}
          value={scriptDraft}
          onChange={(e) => setScriptDraft(e.target.value)}
          placeholder="Type Gujarati, Hindi, or English lines to preview..."
          className="w-full resize-none rounded-lg border border-slate-800 bg-[#0A0F14] p-2 text-[11px] text-white outline-none focus:border-cyan-400"
        />

        <div className="flex gap-1.5">
          {isSpeaking ? (
            <button
              type="button"
              onClick={() => {
                voiceService.stopAllPreviews()
                setIsSpeaking(false)
              }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/15 py-1.5 text-[11px] font-bold text-red-200"
            >
              <Square className="h-3 w-3" /> Stop Preview
            </button>
          ) : (
            <button
              type="button"
              disabled={!scriptDraft.trim() || !voiceService.isSpeechSupported()}
              onClick={() => previewText(scriptDraft)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-cyan-400 py-1.5 text-[11px] font-extrabold text-slate-950 hover:brightness-110 disabled:opacity-40"
            >
              <Play className="h-3 w-3" /> Preview Voice
            </button>
          )}
          {selectedTextLayer && (
            <button
              type="button"
              title="Copy text from selected layer"
              onClick={() => setScriptDraft(selectedTextLayer.text)}
              className="rounded-lg border border-slate-800 bg-[#0A0F14] px-2 text-[10px] font-semibold text-slate-300 hover:border-cyan-400"
            >
              Use Layer
            </button>
          )}
        </div>

        {/* Sentence-wise Preview List */}
        {sentences.length > 1 && (
          <div className="max-h-28 space-y-1 overflow-y-auto border-t border-slate-800 pt-2">
            <span className="block text-[9px] font-bold uppercase text-slate-500">
              Sentence-Wise Preview
            </span>
            {sentences.map((sent, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-md bg-[#0A0F14] px-2 py-1"
              >
                <span className="truncate text-[10px] text-slate-300">{sent}</span>
                <button
                  type="button"
                  onClick={() => previewText(sent)}
                  title="Preview this sentence"
                  className="shrink-0 rounded p-0.5 text-cyan-300 hover:bg-slate-800"
                >
                  <RefreshCw className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Honest Capability Note */}
        <p className="flex items-start gap-1.5 rounded-lg border border-slate-800/90 bg-[#080C10] p-2 text-[10px] leading-relaxed text-slate-400">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
          <span>{limitationNote}</span>
        </p>
      </div>

      {/* Real Microphone Voiceover Recorder (Exportable Audio!) */}
      <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-300">
          Record Mic Voiceover (Exportable)
        </span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={handleToggleRecording}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-extrabold transition ${
              isRecording
                ? 'border border-red-500 bg-red-500/20 text-red-200'
                : 'bg-amber-400 text-slate-950 hover:brightness-110'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="h-3.5 w-3.5" />
                Stop Recording ({recordSeconds.toFixed(1)}s)
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" />
                Record Voiceover @{currentTime.toFixed(1)}s
              </>
            )}
          </button>

          {lastRecording && (
            <a
              href={lastRecording.url}
              download={lastRecording.name}
              title="Download Recorded Voiceover"
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-[#0A0F14] px-2.5 text-slate-200 hover:border-cyan-400"
            >
              <Download className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {voiceStatus && (
          <p className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[10px] font-semibold text-cyan-200">
            {voiceStatus}
          </p>
        )}
      </div>

      {/* Voice-Synced Typography & Manual Word Timing */}
      <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-300">
          Voice-Synced Typography
        </span>

        {!selectedTextLayer ? (
          <p className="text-[11px] text-slate-400">
            Select a Text layer to synchronize karaoke word timings with an audio track.
          </p>
        ) : (
          <>
            <div className="flex gap-1.5">
              <select id="select-VoicePanel-2" aria-label="VoicePanel option 2"
                value={syncAudioId}
                disabled={audioTracks.length === 0}
                onChange={(e) => setSyncAudioId(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-slate-800 bg-[#0A0F14] px-2 py-1.5 text-[11px] text-white disabled:opacity-50"
              >
                {audioTracks.length === 0 ? (
                  <option value="">Import or record audio first</option>
                ) : (
                  audioTracks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.role})
                    </option>
                  ))
                )}
              </select>

              <button
                type="button"
                disabled={!syncAudioId || isSyncing}
                onClick={handleRunAudioSync}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-400 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-950 hover:brightness-110 disabled:opacity-40"
              >
                <Wand2 className="h-3.5 w-3.5" />
                {isSyncing ? 'Syncing...' : 'Sync'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => onEstimateTextTiming(selectedTextLayer.id)}
              className="w-full rounded-lg border border-slate-700 bg-[#0A0F14] py-1.5 text-[10px] font-semibold text-slate-300 hover:border-cyan-400 hover:text-white"
            >
              Generate Even Word Timing (Editable)
            </button>

            {selectedTextLayer.wordTimestamps && selectedTextLayer.wordTimestamps.length > 0 && (
              <div className="space-y-1.5 border-t border-slate-800 pt-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-400">
                    Words ({selectedTextLayer.wordTimestamps.length}) ·{' '}
                    <span className="text-amber-300">
                      {selectedTextLayer.wordTimestamps[0].source} — adjust manually
                    </span>
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWordTimestamps(
                          selectedTextLayer.id,
                          shiftWordTimestamps(selectedTextLayer.wordTimestamps || [], -0.1)
                        )
                      }
                      className="rounded border border-slate-700 px-1.5 py-0.5 text-[9px] text-slate-300 hover:border-cyan-400"
                    >
                      -0.1s
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWordTimestamps(
                          selectedTextLayer.id,
                          shiftWordTimestamps(selectedTextLayer.wordTimestamps || [], 0.1)
                        )
                      }
                      className="rounded border border-slate-700 px-1.5 py-0.5 text-[9px] text-slate-300 hover:border-cyan-400"
                    >
                      +0.1s
                    </button>
                  </div>
                </div>

                <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
                  {selectedTextLayer.wordTimestamps.map((wt) => (
                    <div
                      key={wt.id}
                      className="flex items-center gap-1.5 rounded bg-[#0A0F14] px-2 py-1 text-[10px]"
                    >
                      <span className="min-w-0 flex-1 truncate font-semibold text-white">
                        {wt.text}
                      </span>
                      <input
                        type="number"
                        step={0.05}
                        min={0}
                        value={wt.start}
                        onChange={(e) =>
                          onUpdateWordTimestamps(
                            selectedTextLayer.id,
                            updateWordTimestamp(
                              selectedTextLayer.wordTimestamps || [],
                              wt.id,
                              parseFloat(e.target.value) || 0,
                              wt.end
                            )
                          )
                        }
                        className="w-12 rounded border border-slate-800 bg-[#111820] px-1 py-0.5 font-mono text-[9px] text-cyan-200"
                      />
                      <span className="text-slate-600">→</span>
                      <input
                        type="number"
                        step={0.05}
                        min={0.05}
                        value={wt.end}
                        onChange={(e) =>
                          onUpdateWordTimestamps(
                            selectedTextLayer.id,
                            updateWordTimestamp(
                              selectedTextLayer.wordTimestamps || [],
                              wt.id,
                              wt.start,
                              parseFloat(e.target.value) || wt.start + 0.2
                            )
                          )
                        }
                        className="w-12 rounded border border-slate-800 bg-[#111820] px-1 py-0.5 font-mono text-[9px] text-emerald-200"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}