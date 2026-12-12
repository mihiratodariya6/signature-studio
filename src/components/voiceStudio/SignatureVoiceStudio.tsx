import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  FileText,
  FolderOpen,
  Globe,
  Heart,
  Info,
  Layers,
  Loader2,
  Mic,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Users,
  Volume2,
  X,
} from 'lucide-react'
import {
  DEFAULT_VOICE_SETTINGS,
  type VoiceGenerationSettings,
  type VoiceLanguageFilter,
  type VoiceProfile,
  type VoiceSynthesisProgress,
} from '../../types/voiceStudio'
import {
  PRIORITY_LANGUAGES,
  countUnicodeCharacters,
  estimateSpeechDurationSec,
  getPreviewPhraseForVoice,
  splitScriptIntoParagraphs,
  voiceProviderRegistry,
} from '../../services/voiceStudio/providerRegistry'

interface SignatureVoiceStudioProps {
  onBack: () => void
}

type LeftSection = 'tts' | 'library' | 'favourites' | 'projects' | 'pronunciation' | 'multispeaker'
type EngineFilter = 'all' | 'open-source-local' | 'browser-speech'

interface GeneratedAudioState {
  url: string
  blob: Blob
  durationSec: number
  voiceName: string
  languageCode: string
  filename: string
}

const FAVOURITES_STORAGE_KEY = 'sig_studio_voice_favourites_v1'

function loadFavouriteIds(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(FAVOURITES_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function slugifyName(name: string): string {
  return name.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'voiceover'
}

export const SignatureVoiceStudio: React.FC<SignatureVoiceStudioProps> = ({ onBack }) => {
  const [projectName, setProjectName] = useState('Untitled Voiceover')
  const [leftSection, setLeftSection] = useState<LeftSection>('tts')
  const [languageFilter, setLanguageFilter] = useState<VoiceLanguageFilter>('en')
  const [scriptText, setScriptText] = useState(
    PRIORITY_LANGUAGES.find((l) => l.code === 'en')?.sampleText ?? PRIORITY_LANGUAGES[0].sampleText
  )
  const [splitMode, setSplitMode] = useState(false)

  const [voices, setVoices] = useState<VoiceProfile[]>([])
  const [selectedVoiceId, setSelectedVoiceId] = useState<string | null>(null)
  const [favouriteIds, setFavouriteIds] = useState<string[]>(() => loadFavouriteIds())
  const [voiceSearch, setVoiceSearch] = useState('')
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female' | 'unspecified'>('all')
  const [engineFilter, setEngineFilter] = useState<EngineFilter>('all')

  const [settings, setSettings] = useState<VoiceGenerationSettings>({ ...DEFAULT_VOICE_SETTINGS })

  const [isGenerating, setIsGenerating] = useState(false)
  const [isSpeakingLive, setIsSpeakingLive] = useState(false)
  const [isLivePaused, setIsLivePaused] = useState(false)
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null)
  const [loadingPreviewVoiceId, setLoadingPreviewVoiceId] = useState<string | null>(null)
  const [progress, setProgress] = useState<VoiceSynthesisProgress | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [savedNotice, setSavedNotice] = useState(false)

  // Real generated downloadable WAV audio state & player controls
  const [generatedAudio, setGeneratedAudio] = useState<GeneratedAudioState | null>(null)
  const [isAudioPlaying, setIsAudioPlaying] = useState(false)
  const [audioCurrentTime, setAudioCurrentTime] = useState(0)
  const [audioDuration, setAudioDuration] = useState(0)

  const txtInputRef = useRef<HTMLInputElement>(null)
  const mainAudioRef = useRef<HTMLAudioElement | null>(null)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)
  const previewUrlRef = useRef<string | null>(null)
  const generatedUrlRef = useRef<string | null>(null)

  const refreshVoices = useCallback(() => {
    const detected = voiceProviderRegistry.listAllVerifiedVoices()
    setVoices(detected)
  }, [])

  const stopPreviewAudioEl = useCallback(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause()
      previewAudioRef.current = null
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setPreviewingVoiceId(null)
    setLoadingPreviewVoiceId(null)
  }, [])

  useEffect(() => {
    refreshVoices()
    const unsub = voiceProviderRegistry.subscribeAllVoiceChanges(refreshVoices)
    const retryTimer = window.setTimeout(refreshVoices, 350)
    return () => {
      window.clearTimeout(retryTimer)
      unsub()
      voiceProviderRegistry.cancelAll()
      stopPreviewAudioEl()
      if (mainAudioRef.current) {
        mainAudioRef.current.pause()
      }
      if (generatedUrlRef.current) {
        URL.revokeObjectURL(generatedUrlRef.current)
        generatedUrlRef.current = null
      }
    }
  }, [refreshVoices, stopPreviewAudioEl])

  const langCounts = useMemo(
    () => ({
      en: voices.filter((v) => v.languageBase === 'en').length,
      gu: voices.filter((v) => v.languageBase === 'gu').length,
      hi: voices.filter((v) => v.languageBase === 'hi').length,
      all: voices.length,
    }),
    [voices]
  )

  const languageCompatibleVoices = useMemo(() => {
    if (languageFilter === 'all') return voices
    return voices.filter((v) => v.languageBase === languageFilter)
  }, [voices, languageFilter])

  const filteredLibraryVoices = useMemo(() => {
    const q = voiceSearch.trim().toLowerCase()
    const baseList =
      leftSection === 'favourites'
        ? voices.filter((v) => favouriteIds.includes(v.id))
        : languageCompatibleVoices

    return baseList.filter((v) => {
      const genderOk = genderFilter === 'all' || v.gender === genderFilter
      const engineOk = engineFilter === 'all' || v.providerCategory === engineFilter
      const queryOk =
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.languageLabel.toLowerCase().includes(q) ||
        v.languageCode.toLowerCase().includes(q) ||
        (v.accent || '').toLowerCase().includes(q) ||
        v.providerName.toLowerCase().includes(q) ||
        v.modelName.toLowerCase().includes(q)
      return genderOk && engineOk && queryOk
    })
  }, [
    voices,
    languageCompatibleVoices,
    favouriteIds,
    leftSection,
    voiceSearch,
    genderFilter,
    engineFilter,
  ])

  useEffect(() => {
    if (!languageCompatibleVoices.length) {
      setSelectedVoiceId(null)
      return
    }
    const stillValid = languageCompatibleVoices.some((v) => v.id === selectedVoiceId)
    if (!stillValid) {
      setSelectedVoiceId(languageCompatibleVoices[0].id)
    }
  }, [languageCompatibleVoices, selectedVoiceId])

  const selectedVoice = useMemo(
    () => voices.find((v) => v.id === selectedVoiceId) ?? null,
    [voices, selectedVoiceId]
  )

  const paragraphs = useMemo(() => splitScriptIntoParagraphs(scriptText), [scriptText])
  const charCount = useMemo(() => countUnicodeCharacters(scriptText), [scriptText])
  const wordCount = useMemo(
    () => (scriptText.trim() ? scriptText.trim().split(/\s+/).length : 0),
    [scriptText]
  )
  const estDurationSec = useMemo(
    () =>
      estimateSpeechDurationSec(
        scriptText,
        selectedVoice?.capabilities.supportsRate ? settings.rate : 1.0,
        languageFilter
      ),
    [scriptText, settings.rate, languageFilter, selectedVoice]
  )

  const activeLangMeta =
    PRIORITY_LANGUAGES.find((l) => l.code === languageFilter) ?? PRIORITY_LANGUAGES[0]

  const toggleFavourite = (voiceId: string) => {
    setFavouriteIds((prev) => {
      const next = prev.includes(voiceId)
        ? prev.filter((id) => id !== voiceId)
        : [...prev, voiceId]
      try {
        localStorage.setItem(FAVOURITES_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Ignore storage errors
      }
      return next
    })
  }

  const handleImportTxt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setErrorMessage(null)
    try {
      const text = await file.text()
      if (!text.trim()) {
        setErrorMessage('The selected .TXT file is empty.')
        return
      }
      setScriptText(text)
      setStatusMessage(`Loaded "${file.name}" (${countUnicodeCharacters(text)} characters).`)
    } catch {
      setErrorMessage('Could not read the selected .TXT file.')
    }
  }

  const handleCancelOrStopAll = () => {
    voiceProviderRegistry.cancelAll()
    stopPreviewAudioEl()
    if (mainAudioRef.current) {
      mainAudioRef.current.pause()
      mainAudioRef.current.currentTime = 0
    }
    setIsAudioPlaying(false)
    setAudioCurrentTime(0)
    setIsGenerating(false)
    setIsSpeakingLive(false)
    setIsLivePaused(false)
    setProgress(null)
  }

  const handleToggleLivePauseResume = () => {
    if (!selectedVoice) return
    const provider = voiceProviderRegistry.getProvider(selectedVoice.providerId)
    if (!provider) return
    if (isLivePaused) {
      provider.resume?.()
      setIsLivePaused(false)
    } else {
      provider.pause?.()
      setIsLivePaused(true)
    }
  }

  const handleGenerateOrSpeak = async (overrideParagraphText?: string) => {
    setErrorMessage(null)
    setStatusMessage(null)

    const textToSpeak = (overrideParagraphText ?? scriptText).trim()
    if (!textToSpeak) {
      setErrorMessage('Enter or paste a script before generating speech.')
      return
    }
    if (!selectedVoice) {
      setErrorMessage(`No verified ${activeLangMeta.label} voice is selected.`)
      return
    }

    const provider = voiceProviderRegistry.getProvider(selectedVoice.providerId)
    if (!provider) {
      setErrorMessage('Selected voice provider is unavailable.')
      return
    }

    stopPreviewAudioEl()
    if (mainAudioRef.current) {
      mainAudioRef.current.pause()
      setIsAudioPlaying(false)
    }

    const isDownloadableEngine = selectedVoice.capabilities.supportsDownloadableAudio
    setIsGenerating(isDownloadableEngine)
    setIsSpeakingLive(!isDownloadableEngine)
    setIsLivePaused(false)
    setProgress({
      percent: 4,
      stage: 'preparing',
      message: isDownloadableEngine
        ? `Initializing ${selectedVoice.name}...`
        : `Speaking with ${selectedVoice.name}...`,
    })

    try {
      const result = await provider.synthesize({
        text: textToSpeak,
        paragraphs: overrideParagraphText ? [overrideParagraphText] : paragraphs,
        voice: selectedVoice,
        settings,
        onProgress: (p) => setProgress(p),
      })

      if (result.mode === 'audio-buffer' && result.audioBlob) {
        if (generatedUrlRef.current) {
          URL.revokeObjectURL(generatedUrlRef.current)
        }
        const nextUrl = URL.createObjectURL(result.audioBlob)
        generatedUrlRef.current = nextUrl
        const filename = `${slugifyName(projectName)}-${selectedVoice.languageBase}-signaturestudio.wav`
        setGeneratedAudio({
          url: nextUrl,
          blob: result.audioBlob,
          durationSec: result.durationSec,
          voiceName: selectedVoice.name,
          languageCode: selectedVoice.languageCode,
          filename,
        })
        setAudioCurrentTime(0)
        setAudioDuration(result.durationSec)
        setStatusMessage(result.notice || `Generated ${result.durationSec}s WAV audio ready to play & download.`)
      } else if (result.notice) {
        setStatusMessage(result.notice)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Speech synthesis failed.'
      if (!msg.toLowerCase().includes('cancelled')) {
        setErrorMessage(msg)
      } else {
        setStatusMessage('Generation cancelled.')
      }
    } finally {
      setIsGenerating(false)
      setIsSpeakingLive(false)
      setIsLivePaused(false)
    }
  }

  const handlePreviewVoice = async (voice: VoiceProfile) => {
    setErrorMessage(null)
    if (previewingVoiceId === voice.id || loadingPreviewVoiceId === voice.id) {
      handleCancelOrStopAll()
      return
    }

    const provider = voiceProviderRegistry.getProvider(voice.providerId)
    if (!provider) return

    handleCancelOrStopAll()
    setLoadingPreviewVoiceId(voice.id)
    try {
      const res = await provider.previewVoice(voice, getPreviewPhraseForVoice(voice), settings)
      setLoadingPreviewVoiceId(null)

      if (res.mode === 'audio-buffer' && res.audioBlob) {
        const url = URL.createObjectURL(res.audioBlob)
        previewUrlRef.current = url
        const audio = new Audio(url)
        audio.volume = Math.min(1, settings.volume)
        audio.onended = () => stopPreviewAudioEl()
        audio.onerror = () => stopPreviewAudioEl()
        previewAudioRef.current = audio
        setPreviewingVoiceId(voice.id)
        await audio.play()
      }
    } catch (err) {
      setLoadingPreviewVoiceId(null)
      setPreviewingVoiceId(null)
      const msg = err instanceof Error ? err.message : 'Voice preview failed.'
      if (!msg.toLowerCase().includes('cancelled')) {
        setErrorMessage(msg)
      }
    }
  }

  const handleToggleGeneratedAudioPlay = () => {
    const el = mainAudioRef.current
    if (!el || !generatedAudio) return
    if (isAudioPlaying) {
      el.pause()
      setIsAudioPlaying(false)
    } else {
      el.volume = Math.min(1, settings.volume)
      el.play()
        .then(() => setIsAudioPlaying(true))
        .catch(() => setIsAudioPlaying(false))
    }
  }

  const handleDownloadGeneratedWav = () => {
    if (!generatedAudio) return
    const a = document.createElement('a')
    a.href = generatedAudio.url
    a.download = generatedAudio.filename
    a.click()
  }

  const LEFT_NAV: Array<{ id: LeftSection; label: string; Icon: typeof Mic; badge?: string }> = [
    { id: 'tts', label: 'Text to Speech', Icon: Mic },
    { id: 'library', label: 'Voice Library', Icon: Globe, badge: String(voices.length) },
    { id: 'favourites', label: 'Favourites', Icon: Heart, badge: String(favouriteIds.length) },
    { id: 'projects', label: 'Projects', Icon: FolderOpen, badge: 'Phase F' },
    { id: 'pronunciation', label: 'Pronunciation', Icon: BookOpen, badge: 'Phase F' },
    { id: 'multispeaker', label: 'Multi-Speaker', Icon: Users, badge: 'Phase F' },
  ]

  return (
    <div className="flex min-h-[calc(100dvh-61px)] flex-col bg-[#070B0F] text-white">
      <input
        ref={txtInputRef}
        type="file"
        accept=".txt,text/plain"
        className="hidden"
        onChange={handleImportTxt}
      />

      {/* Hidden Audio Element for Real Generated WAV Playback */}
      {generatedAudio && (
        <audio
          ref={mainAudioRef}
          src={generatedAudio.url}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration
            if (Number.isFinite(d) && d > 0) setAudioDuration(d)
          }}
          onTimeUpdate={(e) => setAudioCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => {
            setIsAudioPlaying(false)
            setAudioCurrentTime(0)
          }}
        />
      )}

      {/* TOP BAR */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0B1015] px-3 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              handleCancelOrStopAll()
              onBack()
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111820] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/60 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Studio Home
          </button>

          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-emerald-400 text-slate-950">
              <Mic className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="hidden text-xs font-extrabold tracking-tight text-cyan-300 sm:inline">
                  Signature Voice Studio
                </span>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => {
                    setProjectName(e.target.value)
                    setSavedNotice(false)
                  }}
                  aria-label="Voice Project Name"
                  className="w-36 rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-xs font-extrabold text-white outline-none hover:border-slate-700 focus:border-cyan-400 focus:bg-[#111820] sm:w-48"
                />
              </div>
              <p className="text-[10px] text-slate-400">
                Phase 1 Free · Local Open-Source Neural TTS (WAV) + Device Speech · EN / GU / HI
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refreshVoices}
            title="Re-scan installed browser & local neural voices"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111820] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/60"
          >
            <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Scan Voices ({voices.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSavedNotice(true)
              setStatusMessage(
                'Session settings remembered. Full IndexedDB project & audio history persistence arrives in Phase F.'
              )
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111820] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-emerald-400/60"
          >
            {savedNotice ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Save className="h-3.5 w-3.5 text-emerald-400" />
            )}
            <span className="hidden sm:inline">Save</span>
          </button>

          {generatedAudio && (
            <button
              type="button"
              onClick={handleDownloadGeneratedWav}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:brightness-110"
            >
              <Download className="h-3.5 w-3.5" />
              Export WAV
            </button>
          )}
        </div>
      </header>

      {/* MAIN 3-COLUMN WORKSPACE */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        {/* LEFT SIDEBAR: Navigation + Quick Voice Picker */}
        <aside className="flex flex-col border-b border-slate-800/90 bg-[#0B1015] lg:col-span-3 lg:border-b-0 lg:border-r">
          <div className="flex gap-1 overflow-x-auto border-b border-slate-800/80 bg-[#080C10] p-2 lg:flex-col">
            {LEFT_NAV.map(({ id, label, Icon, badge }) => (
              <button
                key={id}
                type="button"
                onClick={() => setLeftSection(id)}
                className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  leftSection === id
                    ? 'bg-cyan-500/15 text-cyan-300'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </span>
                {badge && (
                  <span className="rounded-full bg-slate-800/90 px-2 py-0.5 font-mono text-[9px] text-slate-300">
                    {badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Left Quick Compatible Voices List */}
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs lg:max-h-[calc(100dvh-390px)]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Verified {activeLangMeta.label} Voices ({languageCompatibleVoices.length})
              </span>
            </div>

            {languageCompatibleVoices.length === 0 ? (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-200">
                <p className="font-bold">No {activeLangMeta.label} voice found</p>
                <p className="mt-1 text-[10px] text-amber-100/85">
                  We strictly filter to verified compatible voices and never display unsupported
                  voices under {activeLangMeta.label}.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {languageCompatibleVoices.slice(0, 14).map((v) => {
                  const isSel = selectedVoice?.id === v.id
                  const isFav = favouriteIds.includes(v.id)
                  const isPrev = previewingVoiceId === v.id
                  const isLoadingPrev = loadingPreviewVoiceId === v.id
                  const isNeural = v.providerCategory === 'open-source-local'

                  return (
                    <div
                      key={v.id}
                      onClick={() => setSelectedVoiceId(v.id)}
                      className={`cursor-pointer rounded-xl border p-2.5 transition ${
                        isSel
                          ? 'border-cyan-400 bg-cyan-500/10'
                          : isNeural
                            ? 'border-emerald-500/35 bg-[#0A1414] hover:border-emerald-400/60'
                            : 'border-slate-800 bg-[#0D131A] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {isNeural && <Cpu className="h-3 w-3 shrink-0 text-emerald-400" />}
                            <span className="block truncate text-[11px] font-bold text-white">
                              {v.name}
                            </span>
                          </div>
                          <span className="mt-0.5 block font-mono text-[9px] text-cyan-300">
                            {v.languageCode}
                            {v.capabilities.supportsDownloadableAudio ? ' · WAV Download' : ' · Live'}
                            {v.accent ? ` · ${v.accent}` : ''}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              void handlePreviewVoice(v)
                            }}
                            title="Preview Voice"
                            className={`rounded-lg p-1.5 ${
                              isPrev
                                ? 'bg-red-500/20 text-red-300'
                                : 'bg-slate-800 text-cyan-300 hover:bg-cyan-500/20'
                            }`}
                          >
                            {isLoadingPrev ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : isPrev ? (
                              <Square className="h-3 w-3" />
                            ) : (
                              <Play className="h-3 w-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              toggleFavourite(v.id)
                            }}
                            title="Toggle Favourite"
                            className={`rounded-lg p-1.5 ${
                              isFav
                                ? 'text-rose-400'
                                : 'text-slate-500 hover:text-rose-300'
                            }`}
                          >
                            <Heart className={`h-3 w-3 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </aside>

        {/* CENTER WORKSPACE: Text Editor OR Full Voice Library */}
        <main className="flex flex-col space-y-4 p-4 sm:p-5 lg:col-span-6">
          {/* Priority Language Selector (English default, Gujarati, Hindi, All) */}
          <div className="space-y-2 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Language Priority (Strict Verified Matching)
              </span>
              <span className="font-mono text-[10px] text-emerald-300">
                3 Local Neural WAV Models + {Math.max(0, voices.length - 3)} Device Voices
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PRIORITY_LANGUAGES.map((lang) => {
                const count = langCounts[lang.code]
                const active = languageFilter === lang.code
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setLanguageFilter(lang.code)}
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-800 bg-[#080C10] text-slate-400 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold">{lang.label}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                          count > 0
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-slate-800 text-slate-500'
                        }`}
                      >
                        {count}
                      </span>
                    </div>
                    <span className="mt-0.5 block text-[10px] opacity-80">{lang.nativeLabel}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {leftSection === 'library' || leftSection === 'favourites' ? (
            /* VOICE LIBRARY / FAVOURITES VIEW */
            <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-white">
                  {leftSection === 'favourites'
                    ? `My Favourite Voices (${filteredLibraryVoices.length})`
                    : `Verified Voice Library — ${activeLangMeta.label} (${filteredLibraryVoices.length})`}
                </h2>

                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'all', label: 'All Engines' },
                      { id: 'open-source-local', label: 'Local Neural (WAV)' },
                      { id: 'browser-speech', label: 'Device Speech' },
                    ] as Array<{ id: EngineFilter; label: string }>
                  ).map((eng) => (
                    <button
                      key={eng.id}
                      type="button"
                      onClick={() => setEngineFilter(eng.id)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        engineFilter === eng.id
                          ? 'bg-emerald-400 text-slate-950'
                          : 'border border-slate-800 bg-[#080C10] text-slate-400 hover:text-white'
                      }`}
                    >
                      {eng.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={voiceSearch}
                    onChange={(e) => setVoiceSearch(e.target.value)}
                    placeholder="Search voice name, MMS Neural, gu-IN, hi-IN, en-IN, accent..."
                    className="w-full rounded-xl border border-slate-800 bg-[#080C10] py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-cyan-400"
                  />
                </div>
                <div className="flex items-center gap-1">
                  {(['all', 'female', 'male', 'unspecified'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGenderFilter(g)}
                      className={`rounded-full px-2 py-1 text-[10px] font-bold capitalize ${
                        genderFilter === g
                          ? 'bg-cyan-400 text-slate-950'
                          : 'border border-slate-800 bg-[#080C10] text-slate-400 hover:text-white'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {filteredLibraryVoices.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 bg-[#080C10] p-8 text-center text-slate-400">
                  <Globe className="mx-auto h-7 w-7 text-slate-600" />
                  <p className="mt-2 font-bold text-slate-200">No matching verified voices found</p>
                  <p className="mt-1 text-[11px]">
                    Adjust your search, gender, or engine filters above.
                  </p>
                </div>
              ) : (
                <div className="grid max-h-[54vh] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                  {filteredLibraryVoices.map((voice) => {
                    const isSel = selectedVoice?.id === voice.id
                    const isFav = favouriteIds.includes(voice.id)
                    const isPrev = previewingVoiceId === voice.id
                    const isLoadingPrev = loadingPreviewVoiceId === voice.id

                    return (
                      <div
                        key={voice.id}
                        className={`space-y-2.5 rounded-xl border p-3 transition ${
                          isSel
                            ? 'border-cyan-400 bg-cyan-500/10'
                            : voice.capabilities.supportsDownloadableAudio
                              ? 'border-emerald-500/35 bg-[#091214] hover:border-emerald-400/70'
                              : 'border-slate-800 bg-[#080C10] hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="block truncate text-xs font-extrabold text-white">
                              {voice.name}
                            </span>
                            <span className="block text-[10px] text-slate-400">
                              {voice.providerName} · {voice.modelName}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleFavourite(voice.id)}
                            className={`rounded-lg p-1 ${
                              isFav ? 'text-rose-400' : 'text-slate-500 hover:text-rose-300'
                            }`}
                          >
                            <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-200">
                            {voice.languageLabel} ({voice.languageCode})
                          </span>
                          {voice.accent && (
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-slate-200">
                              {voice.accent}
                            </span>
                          )}
                          {voice.gender !== 'unspecified' && (
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] capitalize text-slate-300">
                              {voice.gender}
                            </span>
                          )}
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                              voice.capabilities.supportsDownloadableAudio
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {voice.capabilities.supportsDownloadableAudio
                              ? 'Downloadable WAV'
                              : 'Live Preview Only'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => void handlePreviewVoice(voice)}
                            className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg border py-1.5 text-[10px] font-bold ${
                              isPrev
                                ? 'border-red-500/40 bg-red-500/15 text-red-200'
                                : 'border-slate-700 bg-[#111820] text-slate-200 hover:border-cyan-400'
                            }`}
                          >
                            {isLoadingPrev ? (
                              <>
                                <Loader2 className="h-3 w-3 animate-spin" /> Loading...
                              </>
                            ) : isPrev ? (
                              <>
                                <Square className="h-3 w-3" /> Stop
                              </>
                            ) : (
                              <>
                                <Play className="h-3 w-3" /> Preview
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedVoiceId(voice.id)
                              setLeftSection('tts')
                            }}
                            className={`flex-1 rounded-lg py-1.5 text-[10px] font-extrabold ${
                              isSel
                                ? 'border border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                                : 'bg-cyan-400 text-slate-950 hover:brightness-110'
                            }`}
                          >
                            {isSel ? 'Selected' : 'Select Voice'}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ) : leftSection === 'projects' ||
            leftSection === 'pronunciation' ||
            leftSection === 'multispeaker' ? (
            /* HONEST PHASE ROADMAP CARD FOR UPCOMING PHASES */
            <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-6 text-xs">
              <div className="flex items-center gap-2 text-cyan-300">
                <Sparkles className="h-4 w-4" />
                <h2 className="text-sm font-extrabold text-white capitalize">
                  {leftSection === 'multispeaker'
                    ? 'Multi-Speaker Dialogue Studio'
                    : leftSection === 'pronunciation'
                      ? 'Pronunciation Dictionary (GU / HI / EN)'
                      : 'Voice Projects & Generated Audio History'}
                </h2>
              </div>
              <p className="leading-relaxed text-slate-300">
                This module&apos;s TypeScript schema is wired in{' '}
                <code>src/types/voiceStudio.ts</code> and will be activated with real IndexedDB
                storage and local neural audio generation in <strong>Phase F</strong>.
              </p>
              <button
                type="button"
                onClick={() => setLeftSection('tts')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-2 text-xs font-extrabold text-slate-950"
              >
                Back to Text to Speech Editor
              </button>
            </div>
          ) : (
            /* TEXT TO SPEECH EDITOR VIEW */
            <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4">
              {/* Editor Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-cyan-400" />
                  <h2 className="text-sm font-extrabold text-white">Text to Speech Editor</h2>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                    {charCount} chars · {wordCount} words
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => txtInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111820] px-2.5 py-1 font-semibold text-slate-200 hover:border-cyan-400"
                  >
                    <Upload className="h-3 w-3 text-cyan-400" />
                    Import TXT
                  </button>
                  <button
                    type="button"
                    onClick={() => setScriptText(activeLangMeta.sampleText)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111820] px-2.5 py-1 font-semibold text-slate-200 hover:border-emerald-400"
                  >
                    <Sparkles className="h-3 w-3 text-emerald-400" />
                    Load {activeLangMeta.label} Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => setSplitMode((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold ${
                      splitMode
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-700 bg-[#111820] text-slate-200 hover:border-cyan-400'
                    }`}
                  >
                    <Layers className="h-3 w-3" />
                    Paragraphs ({paragraphs.length})
                  </button>
                  <button
                    type="button"
                    disabled={!scriptText.trim()}
                    onClick={() => setScriptText('')}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1 font-semibold text-red-300 hover:bg-red-500/20 disabled:opacity-35"
                  >
                    <Trash2 className="h-3 w-3" />
                    Clear
                  </button>
                </div>
              </div>

              {/* Unicode-Safe Textarea */}
              <textarea
                rows={10}
                value={scriptText}
                onChange={(e) => setScriptText(e.target.value)}
                dir="auto"
                placeholder="Type or paste your English, Gujarati (ગુજરાતી), or Hindi (हिन्दी) script here..."
                className="w-full resize-y rounded-xl border border-slate-800 bg-[#070B0F] p-4 text-sm leading-relaxed text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400"
              />

              {/* Optional Paragraph Split Preview */}
              {splitMode && (
                <div className="space-y-2 rounded-xl border border-slate-800 bg-[#080C10] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-cyan-300">
                      Paragraph Breakdown ({paragraphs.length} segments)
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Click Generate/Play on any paragraph individually
                    </span>
                  </div>
                  {paragraphs.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      Enter text separated by line breaks to split into paragraphs.
                    </p>
                  ) : (
                    <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                      {paragraphs.map((para, idx) => (
                        <div
                          key={idx}
                          className={`flex items-start justify-between gap-2 rounded-lg border p-2 ${
                            progress?.activeParagraphIndex === idx &&
                            (isGenerating || isSpeakingLive)
                              ? 'border-cyan-400 bg-cyan-500/10'
                              : 'border-slate-800 bg-[#0D131A]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-mono text-[9px] font-bold text-cyan-300">
                              Paragraph #{idx + 1} · ~
                              {estimateSpeechDurationSec(para, settings.rate, languageFilter)}s
                            </span>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-200">
                              {para}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={!selectedVoice || isGenerating}
                            onClick={() => void handleGenerateOrSpeak(para)}
                            title={`Generate / Play Paragraph #${idx + 1}`}
                            className="shrink-0 rounded-lg border border-slate-700 bg-[#111820] p-1.5 text-cyan-300 hover:border-cyan-400 disabled:opacity-35"
                          >
                            <Play className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Neural Model Progress Bar */}
              {isGenerating && progress && (
                <div className="space-y-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-emerald-200">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {progress.message}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-emerald-300">
                      {progress.percent}%
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-900">
                    <div
                      style={{ width: `${Math.max(4, progress.percent)}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
                    />
                  </div>
                </div>
              )}

              {/* Selected Voice & Generate Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#080C10] p-3">
                <div className="min-w-0 space-y-0.5">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    Active Voice
                  </span>
                  {selectedVoice ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs font-extrabold text-white">
                        {selectedVoice.name}
                      </span>
                      <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-200">
                        {selectedVoice.languageCode}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                        <Clock className="h-3 w-3" /> ~{estDurationSec}s est.
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-amber-300">
                      No verified {activeLangMeta.label} voice selected
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {isGenerating ? (
                    <button
                      type="button"
                      onClick={handleCancelOrStopAll}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/50 bg-red-500/15 px-4 py-2 text-xs font-extrabold text-red-200"
                    >
                      <X className="h-3.5 w-3.5" /> Cancel
                    </button>
                  ) : isSpeakingLive ? (
                    <>
                      <button
                        type="button"
                        onClick={handleToggleLivePauseResume}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/50 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-200"
                      >
                        {isLivePaused ? (
                          <>
                            <Play className="h-3.5 w-3.5" /> Resume
                          </>
                        ) : (
                          <>
                            <Pause className="h-3.5 w-3.5" /> Pause
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelOrStopAll}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/50 bg-red-500/15 px-3.5 py-2 text-xs font-extrabold text-red-200"
                      >
                        <Square className="h-3.5 w-3.5" /> Stop
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={!selectedVoice || !scriptText.trim()}
                      onClick={() => void handleGenerateOrSpeak()}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-cyan-500/15 transition hover:brightness-110 disabled:opacity-40"
                    >
                      <Volume2 className="h-4 w-4" />
                      {selectedVoice?.capabilities.supportsDownloadableAudio
                        ? 'Generate WAV Audio'
                        : 'Speak Live Preview'}
                    </button>
                  )}
                </div>
              </div>

              {statusMessage && (
                <div className="flex items-start justify-between gap-2 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-[11px] text-cyan-200">
                  <span className="inline-flex items-start gap-2">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{statusMessage}</span>
                  </span>
                  <button type="button" onClick={() => setStatusMessage(null)}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {errorMessage && (
                <div className="flex items-start justify-between gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-[11px] font-semibold text-red-300">
                  <span className="inline-flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{errorMessage}</span>
                  </span>
                  <button type="button" onClick={() => setErrorMessage(null)}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </main>

        {/* RIGHT SIDEBAR: Voice Details & Capability-Gated Controls */}
        <aside className="flex flex-col space-y-4 border-t border-slate-800/90 bg-[#0B1015] p-4 text-xs lg:col-span-3 lg:border-l lg:border-t-0">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-cyan-300">
              <Sliders className="h-3.5 w-3.5" />
              Voice Settings
            </span>
            <button
              type="button"
              onClick={() => setSettings({ ...DEFAULT_VOICE_SETTINGS })}
              title="Reset settings to default"
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>

          {!selectedVoice ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#080C10] p-4 text-[11px] leading-relaxed text-slate-400">
              Select a verified voice to inspect its real provider capabilities and supported
              controls.
            </div>
          ) : (
            <>
              {/* Verified Voice Metadata */}
              <div className="space-y-2 rounded-xl border border-slate-800 bg-[#080C10] p-3">
                <span className="block text-xs font-extrabold text-white">
                  {selectedVoice.name}
                </span>
                <div className="space-y-1 text-[10px] text-slate-400">
                  <div className="flex justify-between gap-2">
                    <span>Provider</span>
                    <span className="text-right font-semibold text-slate-200">
                      {selectedVoice.providerName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Model</span>
                    <span className="text-right font-semibold text-slate-200">
                      {selectedVoice.modelName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Language</span>
                    <span className="font-mono font-bold text-cyan-300">
                      {selectedVoice.languageLabel} ({selectedVoice.languageCode})
                    </span>
                  </div>
                  {selectedVoice.accent && (
                    <div className="flex justify-between gap-2">
                      <span>Accent</span>
                      <span className="font-semibold text-slate-200">{selectedVoice.accent}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span>Audio Export</span>
                    <span
                      className={`font-bold ${
                        selectedVoice.capabilities.supportsDownloadableAudio
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                      }`}
                    >
                      {selectedVoice.capabilities.supportsDownloadableAudio
                        ? 'Real WAV Download'
                        : 'Live Playback Only'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Strictly Capability-Gated Controls */}
              <div className="space-y-3 rounded-xl border border-slate-800 bg-[#080C10] p-3">
                <span className="block text-[10px] font-bold uppercase text-slate-400">
                  Supported Controls for This Engine
                </span>

                {selectedVoice.capabilities.supportsRate && (
                  <div>
                    <div className="mb-1 flex justify-between text-[10px] text-slate-300">
                      <span>Speaking Speed</span>
                      <span className="font-mono font-bold text-cyan-300">
                        {settings.rate.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.8}
                      step={0.05}
                      value={settings.rate}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, rate: parseFloat(e.target.value) }))
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>
                )}

                {selectedVoice.capabilities.supportsPitch && (
                  <div>
                    <div className="mb-1 flex justify-between text-[10px] text-slate-300">
                      <span>Voice Pitch</span>
                      <span className="font-mono font-bold text-cyan-300">
                        {settings.pitch.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.6}
                      step={0.05}
                      value={settings.pitch}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, pitch: parseFloat(e.target.value) }))
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>
                )}

                {selectedVoice.capabilities.supportsVolume && (
                  <div>
                    <div className="mb-1 flex justify-between text-[10px] text-slate-300">
                      <span>Output Volume</span>
                      <span className="font-mono font-bold text-emerald-300">
                        {Math.round(settings.volume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={settings.volume}
                      onChange={(e) => {
                        const vol = parseFloat(e.target.value)
                        setSettings((s) => ({ ...s, volume: vol }))
                        if (mainAudioRef.current) mainAudioRef.current.volume = Math.min(1, vol)
                      }}
                      className="w-full accent-emerald-400"
                    />
                  </div>
                )}

                {selectedVoice.capabilities.supportsPauses && (
                  <div>
                    <div className="mb-1 flex justify-between text-[10px] text-slate-300">
                      <span>Pause Between Paragraphs</span>
                      <span className="font-mono font-bold text-white">
                        {settings.pauseBetweenParagraphsMs}ms
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2000}
                      step={50}
                      value={settings.pauseBetweenParagraphsMs}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          pauseBetweenParagraphsMs: parseInt(e.target.value, 10),
                        }))
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>
                )}

                {!selectedVoice.capabilities.supportsEmotion && (
                  <p className="rounded-lg border border-slate-800 bg-[#0D131A] p-2 text-[10px] leading-relaxed text-slate-400">
                    Emotion, Stability, and Similarity controls are hidden because{' '}
                    <strong className="text-slate-200">{selectedVoice.providerName}</strong> does
                    not support neural emotion conditioning.
                  </p>
                )}
              </div>

              {/* Honest Provider Transparency Note */}
              <div className="rounded-xl border border-slate-800 bg-[#080C10] p-3 text-[10px] leading-relaxed text-slate-400">
                <span className="mb-1 block font-bold uppercase text-cyan-300">
                  Engine &amp; License Transparency
                </span>
                {selectedVoice.providerNote}
              </div>
            </>
          )}
        </aside>
      </div>

      {/* BOTTOM AUDIO PLAYER & DOWNLOAD BAR */}
      <footer className="border-t border-slate-800/90 bg-[#090D12] px-4 py-2.5 text-xs">
        {generatedAudio ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleToggleGeneratedAudioPlay}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950"
            >
              {isAudioPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                if (mainAudioRef.current) {
                  mainAudioRef.current.pause()
                  mainAudioRef.current.currentTime = 0
                }
                setIsAudioPlaying(false)
                setAudioCurrentTime(0)
              }}
              title="Stop"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-[#111820] text-slate-300 hover:border-cyan-400"
            >
              <Square className="h-3.5 w-3.5" />
            </button>

            <div className="min-w-[160px] flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="truncate font-bold text-white">
                  {generatedAudio.voiceName} ({generatedAudio.languageCode})
                </span>
                <span className="shrink-0 font-mono text-cyan-300">
                  {audioCurrentTime.toFixed(1)}s / {(audioDuration || generatedAudio.durationSec).toFixed(1)}s
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0.1, audioDuration || generatedAudio.durationSec)}
                step={0.05}
                value={audioCurrentTime}
                onChange={(e) => {
                  const t = parseFloat(e.target.value)
                  if (mainAudioRef.current) mainAudioRef.current.currentTime = t
                  setAudioCurrentTime(t)
                }}
                className="h-1.5 w-full cursor-pointer accent-emerald-400"
              />
            </div>

            <button
              type="button"
              onClick={handleDownloadGeneratedWav}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:brightness-110"
            >
              <Download className="h-3.5 w-3.5" />
              Download WAV
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={!selectedVoice || !scriptText.trim() || isGenerating}
                onClick={() => {
                  if (isSpeakingLive) handleToggleLivePauseResume()
                  else void handleGenerateOrSpeak()
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400 text-slate-950 disabled:opacity-35"
              >
                {isSpeakingLive && !isLivePaused ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
              </button>

              {(isSpeakingLive || isGenerating) && (
                <button
                  type="button"
                  onClick={handleCancelOrStopAll}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/40 bg-red-500/15 text-red-300"
                >
                  <Square className="h-3.5 w-3.5" />
                </button>
              )}

              <div>
                <span className="block text-[11px] font-bold text-white">
                  {progress?.message ||
                    (selectedVoice
                      ? `Ready · ${selectedVoice.name} (${selectedVoice.languageCode})`
                      : 'Select a verified voice to generate or preview speech')}
                </span>
                <span className="block text-[10px] text-slate-400">
                  {paragraphs.length} paragraph(s) · ~{estDurationSec}s estimated duration
                </span>
              </div>
            </div>

            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
              Select MMS Neural (EN / GU / HI) for real downloadable WAV audio
            </span>
          </div>
        )}
      </footer>
    </div>
  )
}