import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  Undo2,
  Redo2,
  Scissors,
  Combine,
  Search,
  Wand2,
  AlertTriangle,
  Clock,
  Settings2,
  X,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Move,
  Crosshair,
  Type,
  KeyRound,
  Save,
  Film,
} from 'lucide-react'
import type { LocalMediaInfo } from './VideoWorkspace'
import { finalizeWhatsAppSafeMp4 } from '../utils/mp4Finalize'
import { GOOGLE_FONTS_CATALOG, loadGoogleFont } from '../data/googleFonts'
import { safeWorkerCall } from '../utils/safeWorkerCall'
import { GroqKeyGuideModal } from './GroqKeyGuideModal'
import {
  CAPTION_FONTS,
  DEFAULT_PLAIN_STYLE,
  type CaptionDisplayMode,
  type CaptionOutputMode,
  type CaptionSegment,
  type CaptionStyle,
  type ExportFormatOption,
  type FontCategory,
  type TemplateCategory,
  type TimingSource,
  type TranscriptionMode,
} from '../types/captions'
import { ALL_CAPTION_TEMPLATES, TEMPLATE_CATEGORIES } from '../data/captionTemplates'
import { extractAudioDetailed } from '../utils/audioExtract'
import {
  CloudTranscribeError,
  SHARED_DAILY_FREE_LIMIT,
  SHARED_MAX_CLIP_SECONDS,
  getSharedCloudUsageToday,
  getStoredUserGroqKey,
  incrementSharedCloudUsageToday,
  isMobileDevice,
  saveStoredUserGroqKey,
  transcribeViaCloud,
} from '../utils/cloudTranscribe'
import {
  buildMediaKey,
  clearStudioDraft,
  loadDraftState,
  saveDraftMedia,
  saveDraftState,
} from '../utils/draftStorage'
import { downloadSRT, parseSRT } from '../utils/srtExport'
import { parseLrcContent } from '../utils/lrcParser'
import {
  drawCaptionsOnCanvas,
  getCaptionRenderKey,
  type CaptionBounds,
} from '../utils/captionRenderer'
import { cleanIndicText, transliterateToEnglishABC } from '../utils/transliterate'
import {
  autoBreakLongSegments,
  autoPunctuateSegments,
  clampWordsToSegment,
  estimateWordTimings,
  mergeCaptionSegments,
  preserveWordTimingsOnEdit,
  sanitizeAndRepairSegments,
  searchAndReplaceInSegments,
  splitCaptionSegment,
  validateSegments,
} from '../utils/captionValidation'
import {
  createCaptionHistory,
  pushCaptionHistory,
  redoCaptionHistory,
  undoCaptionHistory,
  type CaptionHistoryState,
} from '../utils/captionHistory'

interface AutoCaptionStudioProps {
  media: LocalMediaInfo | null
  onSelectNewMedia: (file: File) => void
  onBack: () => void
}

type ModelChoice =
  | 'cloud-turbo'
  | 'cloud-large'
  | 'Xenova/whisper-small'
  | 'Xenova/whisper-base'

type ExportResolutionPreset = 'original' | '1080p' | '720p' | '480p'

interface StudioExportOptions {
  resolution: ExportResolutionPreset
  fps: 24 | 30 | 60
  mimeType: string
}

interface MergedFontOption {
  label: string
  value: string
  sample: string
  tag: string
  category: FontCategory
}

const ALL_AVAILABLE_FONTS: MergedFontOption[] = (() => {
  const seen = new Set<string>()
  const merged: MergedFontOption[] = []
  for (const f of [...CAPTION_FONTS, ...GOOGLE_FONTS_CATALOG]) {
    const key = f.label.trim().toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    merged.push({
      label: f.label,
      value: f.value,
      sample: f.sample,
      tag: f.tag,
      category: f.category,
    })
  }
  return merged
})()

const RESOLUTION_PRESETS: Array<{
  id: ExportResolutionPreset
  label: string
  hint: string
  targetShortSide: number | null
  bitrate: number
}> = [
  { id: 'original', label: 'Original Quality', hint: 'Same as uploaded video', targetShortSide: null, bitrate: 6_000_000 },
  { id: '1080p', label: '1080p Full HD', hint: 'Best for Instagram Reels & YouTube', targetShortSide: 1080, bitrate: 5_500_000 },
  { id: '720p', label: '720p HD', hint: 'Balanced quality & fast export', targetShortSide: 720, bitrate: 3_500_000 },
  { id: '480p', label: '480p Fast Mobile', hint: 'Small file size for WhatsApp / Status', targetShortSide: 480, bitrate: 2_000_000 },
]

function computeExportDimensions(
  srcW: number,
  srcH: number,
  preset: ExportResolutionPreset
): { width: number; height: number } {
  const safeW = Math.max(240, srcW || 720)
  const safeH = Math.max(240, srcH || 1280)
  const spec = RESOLUTION_PRESETS.find((r) => r.id === preset)
  if (!spec || !spec.targetShortSide) {
    return {
      width: Math.round(safeW / 2) * 2,
      height: Math.round(safeH / 2) * 2,
    }
  }
  const shortSide = Math.min(safeW, safeH)
  const scale = Math.min(1, spec.targetShortSide / shortSide)
  return {
    width: Math.max(240, Math.round((safeW * scale) / 2) * 2),
    height: Math.max(240, Math.round((safeH * scale) / 2) * 2),
  }
}

function buildBrandedExportFilename(originalName: string, extension: string): string {
  const withoutExt = originalName.replace(/\.[^/.]+$/, '').trim() || 'video'
  const cleanBase =
    withoutExt
      .replace(/-?signaturestudio$/i, '')
      .replace(/[^\w.-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'video'
  return `${cleanBase}-signaturestudio.${extension}`
}

const TIMING_LABELS: Record<TimingSource, { label: string; tone: string }> = {
  'whisper-word': { label: 'Whisper Word', tone: 'text-studio-neon border-studio-neon/40' },
  'whisper-chunk': { label: 'Whisper Chunk', tone: 'text-studio-cyan border-studio-cyan/40' },
  'audio-onset': { label: 'Audio Onset', tone: 'text-studio-neon border-studio-neon/40' },
  estimated: { label: 'Estimated', tone: 'text-amber-300 border-amber-400/40' },
  manual: { label: 'Manual Sync', tone: 'text-studio-cyan border-studio-cyan/40' },
  lrc: { label: 'LRC', tone: 'text-studio-cyan border-studio-cyan/40' },
  srt: { label: 'SRT', tone: 'text-studio-muted border-studio-border' },
}

const FONT_CATEGORIES: Array<{ id: FontCategory; label: string }> = [
  { id: 'all', label: `All (${ALL_AVAILABLE_FONTS.length})` },
  { id: 'gujarati', label: 'Gujarati' },
  { id: 'hindi', label: 'Hindi' },
  { id: 'stylish', label: 'Stylish' },
  { id: 'english', label: 'English' },
]

function detectSupportedExportFormats(): ExportFormatOption[] {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return []
  const candidates: ExportFormatOption[] = [
    { label: 'MP4 (H.264 + AAC)', mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
    { label: 'MP4 (Browser Native)', mimeType: 'video/mp4', extension: 'mp4' },
    { label: 'WebM (VP9 + Opus)', mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { label: 'WebM (VP8 + Opus)', mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { label: 'WebM (Standard)', mimeType: 'video/webm', extension: 'webm' },
  ]
  return candidates.filter((c) => MediaRecorder.isTypeSupported(c.mimeType))
}

function clientToCanvasPoint(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number
): { x: number; y: number } | null {
  const rect = canvas.getBoundingClientRect()
  if (!rect.width || !rect.height || !canvas.width || !canvas.height) return null

  const canvasAspect = canvas.width / canvas.height
  const rectAspect = rect.width / rect.height

  let drawW = rect.width
  let drawH = rect.height
  let offsetX = 0
  let offsetY = 0

  if (rectAspect > canvasAspect) {
    drawW = rect.height * canvasAspect
    offsetX = (rect.width - drawW) / 2
  } else {
    drawH = rect.width / canvasAspect
    offsetY = (rect.height - drawH) / 2
  }

  return {
    x: ((clientX - rect.left - offsetX) / drawW) * canvas.width,
    y: ((clientY - rect.top - offsetY) / drawH) * canvas.height,
  }
}

export const AutoCaptionStudio: React.FC<AutoCaptionStudioProps> = ({
  media,
  onSelectNewMedia,
  onBack,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null)
  const whisperWorkerRef = useRef<Worker | null>(null)
  const alignmentWorkerRef = useRef<Worker | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const srtInputRef = useRef<HTMLInputElement>(null)
  const cachedAudioRef = useRef<{ fileKey: string; samples: Float32Array } | null>(null)
  const cancelExportRef = useRef<boolean>(false)
  const abortControllerRef = useRef<AbortController | null>(null)
  const draftHydratedKeyRef = useRef<string>('')

  // BYOK + Shared Daily Quota + Auto-Popup State
  const [userGroqKey, setUserGroqKey] = useState<string>(() => getStoredUserGroqKey())
  const [sharedUsedToday, setSharedUsedToday] = useState<number>(() => getSharedCloudUsageToday())
  const [showKeyModal, setShowKeyModal] = useState<boolean>(false)
  const [limitAlertReason, setLimitAlertReason] = useState<string | null>(null)
  const [showFallbackActions, setShowFallbackActions] = useState<boolean>(false)

  // Auto-Save Draft Badge State
  const [draftStatus, setDraftStatus] = useState<'idle' | 'restored' | 'saved' | 'cleared'>('idle')

  const openKeyModal = (alertReason: string | null = null) => {
    setLimitAlertReason(alertReason)
    setShowKeyModal(true)
  }

  const handleSaveUserKey = (key: string) => {
    saveStoredUserGroqKey(key)
    setUserGroqKey(key.trim())
    if (key.trim()) {
      setShowFallbackActions(false)
      setLimitAlertReason(null)
    }
  }

  // Interactive drag & resize refs
  const lastBoundsRef = useRef<CaptionBounds | null>(null)
  const interactionRef = useRef<{
    mode: 'none' | 'drag' | 'resize'
    startX: number
    startY: number
    initPosX: number
    initPosY: number
    initFontSize: number
    moved: boolean
  }>({
    mode: 'none',
    startX: 0,
    startY: 0,
    initPosX: 50,
    initPosY: 50,
    initFontSize: 5.2,
    moved: false,
  })
  const overlayFlagsRef = useRef({
    showSelectionBox: false,
    snapCenterX: false,
    snapCenterY: false,
  })
  const [canvasCursor, setCanvasCursor] = useState<'pointer' | 'grab' | 'grabbing' | 'nwse-resize'>(
    'pointer'
  )

  // Controls state
  const [language, setLanguage] = useState<'auto' | 'gu' | 'hi' | 'en'>('hi')
  const [outputMode, setOutputMode] = useState<CaptionOutputMode>('hinglish')
  const [transcriptionMode, setTranscriptionMode] = useState<TranscriptionMode>('song')
  const [modelId, setModelId] = useState<ModelChoice>('cloud-turbo')
  const [vocalEqFocus, setVocalEqFocus] = useState<boolean>(true)

  // Caption History (Undo/Redo)
  const [history, setHistory] = useState<CaptionHistoryState>(() => createCaptionHistory([]))
  const segments = history.present

  const commitSegments = useCallback(
    (updater: CaptionSegment[] | ((prev: CaptionSegment[]) => CaptionSegment[])) => {
      setHistory((prev) => {
        const next = typeof updater === 'function' ? updater(prev.present) : updater
        return pushCaptionHistory(prev, next)
      })
    },
    []
  )

  const handleUndo = useCallback(() => setHistory((h) => undoCaptionHistory(h)), [])
  const handleRedo = useCallback(() => setHistory((h) => redoCaptionHistory(h)), [])

  const [style, setStyle] = useState<CaptionStyle>(DEFAULT_PLAIN_STYLE)
  const [activeTab, setActiveTab] = useState<'style' | 'timeline' | 'lyrics'>('style')
  const [styleSection, setStyleSection] = useState<'templates' | 'fonts' | 'customize'>('templates')
  const [templateCategory, setTemplateCategory] = useState<TemplateCategory>('all')
  const [templateSearch, setTemplateSearch] = useState<string>('')
  const [visibleTemplatesCount, setVisibleTemplatesCount] = useState<number>(48)
  const [fontCategory, setFontCategory] = useState<FontCategory>('all')
  const [fontSearch, setFontSearch] = useState<string>('')
  const [visibleFontsCount, setVisibleFontsCount] = useState<number>(40)

  const segmentsRef = useRef<CaptionSegment[]>(segments)
  const styleRef = useRef<CaptionStyle>(style)
  const lastRenderKeyRef = useRef<string>('')
  const lastUiSyncRef = useRef<number>(0)

  const updateStyle = useCallback(
    (updater: CaptionStyle | ((prev: CaptionStyle) => CaptionStyle)) => {
      setStyle((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater
        styleRef.current = next
        lastRenderKeyRef.current = ''
        return next
      })
    },
    []
  )

  useEffect(() => {
    segmentsRef.current = segments
    lastRenderKeyRef.current = ''
  }, [segments])

  useEffect(() => {
    styleRef.current = style
    lastRenderKeyRef.current = ''
  }, [style])

  // Dynamically load selected Google Fonts & redraw canvas once font finishes downloading
  useEffect(() => {
    loadGoogleFont(style.fontFamily)
    if (style.accentFontFamily) {
      loadGoogleFont(style.accentFontFamily)
    }
    let cancelled = false
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => {
        if (!cancelled) {
          lastRenderKeyRef.current = ''
        }
      })
    }
    return () => {
      cancelled = true
    }
  }, [style.fontFamily, style.accentFontFamily])

  const applyTemplate = (preset: CaptionStyle) => {
    loadGoogleFont(preset.fontFamily)
    if (preset.accentFontFamily) {
      loadGoogleFont(preset.accentFontFamily)
    }
    updateStyle((prev) => ({
      ...preset,
      positionX: preset.templateCategory === 'plain' ? preset.positionX : prev.positionX,
      positionY: preset.templateCategory === 'plain' ? preset.positionY : prev.positionY,
    }))
  }

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase()
    return ALL_CAPTION_TEMPLATES.filter((t) => {
      const catOk = templateCategory === 'all' || t.templateCategory === templateCategory
      const queryOk =
        !q ||
        t.presetName.toLowerCase().includes(q) ||
        (t.templateTag || '').toLowerCase().includes(q) ||
        t.animation.toLowerCase().includes(q)
      return catOk && queryOk
    })
  }, [templateCategory, templateSearch])

  const visibleTemplates = useMemo(
    () => filteredTemplates.slice(0, visibleTemplatesCount),
    [filteredTemplates, visibleTemplatesCount]
  )

  const filteredFonts = useMemo(() => {
    const q = fontSearch.trim().toLowerCase()
    return ALL_AVAILABLE_FONTS.filter((f) => {
      const catOk = fontCategory === 'all' || f.category === fontCategory
      const queryOk =
        !q || f.label.toLowerCase().includes(q) || f.tag.toLowerCase().includes(q)
      return catOk && queryOk
    })
  }, [fontCategory, fontSearch])

  const visibleFonts = useMemo(
    () => filteredFonts.slice(0, visibleFontsCount),
    [filteredFonts, visibleFontsCount]
  )

  // Lazy-load Google Fonts for currently visible template cards
  useEffect(() => {
    if (activeTab !== 'style' || styleSection !== 'templates') return
    const families = new Set<string>()
    for (const t of visibleTemplates) {
      families.add(t.fontFamily)
      if (t.accentFontFamily) families.add(t.accentFontFamily)
    }
    families.forEach((fam) => loadGoogleFont(fam))
  }, [activeTab, styleSection, visibleTemplates])

  // Lazy-load Google Fonts for currently visible font cards
  useEffect(() => {
    if (activeTab !== 'style' || styleSection !== 'fonts') return
    visibleFonts.forEach((f) => loadGoogleFont(f.label))
  }, [activeTab, styleSection, visibleFonts])

  const [expandedWordSegId, setExpandedWordSegId] = useState<string | null>(null)
  const [showSearchBar, setShowSearchBar] = useState<boolean>(false)
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [replaceQuery, setReplaceQuery] = useState<string>('')
  const [batchNotice, setBatchNotice] = useState<string>('')

  const [rawLyrics, setRawLyrics] = useState<string>('')
  const [isTapSyncing, setIsTapSyncing] = useState<boolean>(false)
  const [syncLines, setSyncLines] = useState<string[]>([])
  const [syncCursor, setSyncCursor] = useState<number>(0)
  const [syncNotice, setSyncNotice] = useState<string>('')

  const [aiStatus, setAiStatus] = useState<
    'idle' | 'extracting' | 'loading' | 'transcribing' | 'aligning' | 'done' | 'error'
  >('idle')
  const [aiMessage, setAiMessage] = useState<string>('')
  const [aiProgress, setAiProgress] = useState<number>(0)

  const [isPlaying, setIsPlaying] = useState(false)
  const [displayTime, setDisplayTime] = useState(0)

  // Export Modal + Resolution Settings
  const supportedFormats = useMemo(() => detectSupportedExportFormats(), [])
  const [showExportModal, setShowExportModal] = useState(false)
  const [exportOptions, setExportOptions] = useState<StudioExportOptions>(() => ({
    resolution: '1080p',
    fps: 30,
    mimeType: supportedFormats[0]?.mimeType || '',
  }))
  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState(0)
  const [exportError, setExportError] = useState<string | null>(null)
  const [exportSuccessNotice, setExportSuccessNotice] = useState<string | null>(null)

  const validationIssues = useMemo(
    () => validateSegments(segments, media?.duration),
    [segments, media?.duration]
  )

  const issueSegmentIds = useMemo(
    () => new Set(validationIssues.map((i) => i.segmentId)),
    [validationIssues]
  )

  const currentMediaKey = useMemo(
    () => (media ? buildMediaKey(media.name, media.sizeMB, media.duration) : ''),
    [media]
  )

  // Hydrate saved draft on page refresh (or save new video file into IndexedDB)
  useEffect(() => {
    cachedAudioRef.current = null
    if (!media || !currentMediaKey) {
      draftHydratedKeyRef.current = ''
      return
    }

    let cancelled = false

    const hydrateOrStoreMedia = async () => {
      await saveDraftMedia({
        mediaKey: currentMediaKey,
        file: media.file,
        name: media.name,
        sizeMB: media.sizeMB,
        width: media.width,
        height: media.height,
        duration: media.duration,
        aspectLabel: media.aspectLabel,
      })

      const saved = await loadDraftState()
      if (cancelled) return

      if (saved && saved.mediaKey === currentMediaKey) {
        setHistory(createCaptionHistory(saved.segments || []))
        if (saved.style) updateStyle(saved.style)
        if (typeof saved.rawLyrics === 'string') setRawLyrics(saved.rawLyrics)
        if (saved.language) setLanguage(saved.language)
        if (saved.outputMode) setOutputMode(saved.outputMode)
        if (saved.transcriptionMode) setTranscriptionMode(saved.transcriptionMode)
        if (typeof saved.vocalEqFocus === 'boolean') setVocalEqFocus(saved.vocalEqFocus)
        setDraftStatus('restored')
      } else {
        setDraftStatus('idle')
      }

      draftHydratedKeyRef.current = currentMediaKey
    }

    hydrateOrStoreMedia()

    return () => {
      cancelled = true
      cachedAudioRef.current = null
    }
  }, [media, currentMediaKey, updateStyle])

  // Auto-save editing draft (captions, style, lyrics, settings) smoothly whenever user edits
  useEffect(() => {
    if (!media || !currentMediaKey || draftHydratedKeyRef.current !== currentMediaKey) return
    if (
      segments.length === 0 &&
      !rawLyrics.trim() &&
      style.presetName === DEFAULT_PLAIN_STYLE.presetName
    ) {
      return
    }

    const timer = window.setTimeout(async () => {
      const ok = await saveDraftState({
        mediaKey: currentMediaKey,
        segments,
        style,
        rawLyrics,
        language,
        outputMode,
        transcriptionMode,
        vocalEqFocus,
      })
      if (ok) setDraftStatus('saved')
    }, 450)

    return () => window.clearTimeout(timer)
  }, [
    media,
    currentMediaKey,
    segments,
    style,
    rawLyrics,
    language,
    outputMode,
    transcriptionMode,
    vocalEqFocus,
  ])

  // Spawn background workers (event/timeout/crash handling managed via safeWorkerCall)
  useEffect(() => {
    const wWorker = new Worker(new URL('../workers/whisperWorker.ts', import.meta.url), {
      type: 'module',
    })
    const aWorker = new Worker(new URL('../workers/alignmentWorker.ts', import.meta.url), {
      type: 'module',
    })

    whisperWorkerRef.current = wWorker
    alignmentWorkerRef.current = aWorker

    return () => {
      abortControllerRef.current?.abort()
      wWorker.terminate()
      aWorker.terminate()
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) handleRedo()
        else handleUndo()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        handleRedo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleUndo, handleRedo])

  useEffect(() => {
    let rafId = 0

    const renderLoop = (now: number) => {
      const video = videoRef.current
      const canvas = overlayCanvasRef.current

      if (video && canvas) {
        const w = video.videoWidth || 720
        const h = video.videoHeight || 1280
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w
          canvas.height = h
          lastRenderKeyRef.current = ''
        }

        const t = video.currentTime
        const ov = overlayFlagsRef.current
        const key = getCaptionRenderKey(w, h, t, segmentsRef.current, styleRef.current, ov)

        if (key !== lastRenderKeyRef.current) {
          const ctx = canvas.getContext('2d')
          if (ctx) {
            ctx.clearRect(0, 0, w, h)
            lastBoundsRef.current = drawCaptionsOnCanvas(
              ctx,
              w,
              h,
              t,
              segmentsRef.current,
              styleRef.current,
              ov
            )
          }
          lastRenderKeyRef.current = key
        }

        if (now - lastUiSyncRef.current >= 100) {
          lastUiSyncRef.current = now
          setDisplayTime((prev) => (Math.abs(prev - t) >= 0.05 ? t : prev))
        }
      }

      rafId = requestAnimationFrame(renderLoop)
    }

    rafId = requestAnimationFrame(renderLoop)
    return () => cancelAnimationFrame(rafId)
  }, [])

  const hitTestCanvas = (pt: { x: number; y: number }): 'resize' | 'box' | 'outside' => {
    const b = lastBoundsRef.current
    if (!b) return 'outside'

    const dx = pt.x - (b.handleX + 4)
    const dy = pt.y - (b.handleY + 4)
    const hitR = Math.max(24, b.handleRadius * 2.2)
    if (dx * dx + dy * dy <= hitR * hitR) return 'resize'

    const pad = 16
    if (
      pt.x >= b.x - pad &&
      pt.x <= b.x + b.width + pad &&
      pt.y >= b.y - pad &&
      pt.y <= b.y + b.height + pad
    ) {
      return 'box'
    }
    return 'outside'
  }

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = overlayCanvasRef.current
    if (!canvas) return
    const pt = clientToCanvasPoint(canvas, e.clientX, e.clientY)
    if (!pt) return

    const hit = hitTestCanvas(pt)
    if (hit === 'outside') {
      overlayFlagsRef.current = { showSelectionBox: false, snapCenterX: false, snapCenterY: false }
      lastRenderKeyRef.current = ''
      togglePlay()
      return
    }

    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    overlayFlagsRef.current.showSelectionBox = true
    lastRenderKeyRef.current = ''

    interactionRef.current = {
      mode: hit === 'resize' ? 'resize' : 'drag',
      startX: pt.x,
      startY: pt.y,
      initPosX: styleRef.current.positionX,
      initPosY: styleRef.current.positionY,
      initFontSize: styleRef.current.fontSize,
      moved: false,
    }
    setCanvasCursor(hit === 'resize' ? 'nwse-resize' : 'grabbing')
  }

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = overlayCanvasRef.current
    if (!canvas) return
    const pt = clientToCanvasPoint(canvas, e.clientX, e.clientY)
    if (!pt) return

    const inter = interactionRef.current
    if (inter.mode === 'none') {
      const hit = hitTestCanvas(pt)
      const shouldShow = hit !== 'outside'
      if (overlayFlagsRef.current.showSelectionBox !== shouldShow) {
        overlayFlagsRef.current.showSelectionBox = shouldShow
        lastRenderKeyRef.current = ''
      }
      setCanvasCursor(hit === 'resize' ? 'nwse-resize' : hit === 'box' ? 'grab' : 'pointer')
      return
    }

    e.preventDefault()
    const dx = pt.x - inter.startX
    const dy = pt.y - inter.startY
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) inter.moved = true

    if (inter.mode === 'drag') {
      let nextX = inter.initPosX + (dx / canvas.width) * 100
      let nextY = inter.initPosY + (dy / canvas.height) * 100

      const snapX = Math.abs(nextX - 50) < 2.2
      const snapY = Math.abs(nextY - 50) < 2.2
      if (snapX) nextX = 50
      if (snapY) nextY = 50

      nextX = Math.max(8, Math.min(92, Math.round(nextX)))
      nextY = Math.max(8, Math.min(92, Math.round(nextY)))

      overlayFlagsRef.current = {
        showSelectionBox: true,
        snapCenterX: snapX,
        snapCenterY: snapY,
      }

      updateStyle((prev) => ({ ...prev, positionX: nextX, positionY: nextY }))
    } else if (inter.mode === 'resize') {
      const diagDelta = (dx * 0.65 + dy * 0.65) / canvas.height
      const nextSize = Number(
        Math.max(2.2, Math.min(12.5, inter.initFontSize + diagDelta * 18)).toFixed(1)
      )
      updateStyle((prev) => ({ ...prev, fontSize: nextSize }))
    }
  }

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = overlayCanvasRef.current
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId)
    }
    interactionRef.current.mode = 'none'
    overlayFlagsRef.current.snapCenterX = false
    overlayFlagsRef.current.snapCenterY = false
    lastRenderKeyRef.current = ''
    setCanvasCursor('grab')
  }

  const handleCanvasPointerLeave = () => {
    if (interactionRef.current.mode === 'none') {
      overlayFlagsRef.current = { showSelectionBox: false, snapCenterX: false, snapCenterY: false }
      lastRenderKeyRef.current = ''
      setCanvasCursor('pointer')
    }
  }

  const getOrExtractAudio = async (): Promise<Float32Array> => {
    if (!media) throw new Error('No media loaded.')
    const fileKey = `${media.name}-${media.sizeMB}-${vocalEqFocus ? 'eq' : 'raw'}`
    if (cachedAudioRef.current?.fileKey === fileKey) {
      return cachedAudioRef.current.samples
    }
    const extracted = await extractAudioDetailed(media.file, { vocalEqFocus })
    if (extracted.isSilent) {
      throw new Error('Audio track is silent. Please check your video sound or add captions manually.')
    }
    cachedAudioRef.current = { fileKey, samples: extracted.samples }
    return extracted.samples
  }

  const startLocalWhisperWorker = async (
    audio: Float32Array,
    localModel: 'Xenova/whisper-small' | 'Xenova/whisper-base',
    noticeMessage: string
  ) => {
    if (!media || !whisperWorkerRef.current) return
    setAiStatus('loading')
    setAiProgress(12)
    setAiMessage(noticeMessage)

    try {
      const data = await safeWorkerCall<{
        status: string
        segments?: CaptionSegment[]
        timingSource?: string
      }>(
        whisperWorkerRef.current,
        {
          type: 'transcribe',
          audio,
          modelId: localModel,
          language,
          outputMode,
          transcriptionMode,
          duration: media.duration,
        },
        {
          timeoutMs: 180000,
          onProgress: (progressData) => {
            if (progressData.status === 'loading') {
              setAiStatus('loading')
              setAiMessage(progressData.message)
              setAiProgress(progressData.progress || 10)
            } else if (progressData.status === 'transcribing') {
              setAiStatus('transcribing')
              setAiMessage(progressData.message)
              setAiProgress(progressData.progress || 60)
            }
          },
        }
      )

      const incoming: CaptionSegment[] = data.segments || []
      commitSegments(incoming)
      setAiStatus('done')
      setAiProgress(100)
      setAiMessage(
        incoming.length
          ? `Generated ${incoming.length} caption line(s) (${data.timingSource === 'whisper-word' ? 'Whisper word timestamps' : 'chunk timestamps'}).`
          : 'No clear vocals detected. Try Song Mode or Lyrics Sync.'
      )
      setActiveTab('style')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI transcription failed.'
      if (/timeout|crash|messageerror/i.test(msg) && whisperWorkerRef.current) {
        whisperWorkerRef.current.terminate()
        whisperWorkerRef.current = new Worker(
          new URL('../workers/whisperWorker.ts', import.meta.url),
          { type: 'module' }
        )
      }
      setAiStatus('error')
      setAiMessage(msg)
    }
  }

  const triggerOfflineFallbackOnPC = async () => {
    if (!media) return
    setModelId('Xenova/whisper-small')
    try {
      setAiStatus('extracting')
      setAiProgress(8)
      setAiMessage('Preparing audio for Local Offline AI on PC...')
      const audio = await getOrExtractAudio()
      await startLocalWhisperWorker(
        audio,
        'Xenova/whisper-small',
        'Starting Local Offline Whisper...'
      )
    } catch (err) {
      setAiStatus('error')
      setAiMessage(err instanceof Error ? err.message : 'Audio extraction failed.')
    }
  }

  const handleGenerateCaptions = async () => {
    if (!media) return
    setShowFallbackActions(false)

    const isCloud = modelId === 'cloud-turbo' || modelId === 'cloud-large'
    const mobile = isMobileDevice()

    if (isCloud) {
      const hasOwnKey = Boolean(userGroqKey)
      const currentSharedUsed = getSharedCloudUsageToday()

      // Shared Free Tier Checks -> Auto-Open "Create Free API Key" Popup
      if (!hasOwnKey) {
        if (media.duration > SHARED_MAX_CLIP_SECONDS + 5) {
          const reason = `This video is longer than the ${SHARED_MAX_CLIP_SECONDS}-second Shared Free Tier limit.`
          setAiStatus('error')
          setAiMessage(`${reason} Create your own free Groq API key to process longer videos!`)
          setShowFallbackActions(true)
          openKeyModal(reason)
          return
        }

        if (currentSharedUsed >= SHARED_DAILY_FREE_LIMIT) {
          const reason = `You used all ${SHARED_DAILY_FREE_LIMIT}/${SHARED_DAILY_FREE_LIMIT} shared free Cloud videos for today.`
          setAiStatus('error')
          setAiMessage(`${reason} Add your own free Groq API key for ~100 fast videos/day!`)
          setShowFallbackActions(true)
          openKeyModal(reason)
          return
        }
      }

      const controller = new AbortController()
      abortControllerRef.current = controller

      try {
        setAiStatus('extracting')
        setAiProgress(8)
        setAiMessage('Extracting lightweight audio for Cloud AI...')
        const samples = await getOrExtractAudio()

        const cacheKey = [
          media.name,
          media.sizeMB,
          Math.round(media.duration),
          language,
          outputMode,
          transcriptionMode,
          modelId,
          vocalEqFocus ? 'eq' : 'raw',
        ].join('|')

        setAiStatus('transcribing')
        setAiProgress(20)
        const result = await transcribeViaCloud({
          samples,
          duration: media.duration,
          language,
          outputMode,
          transcriptionMode,
          model: modelId === 'cloud-large' ? 'whisper-large-v3' : 'whisper-large-v3-turbo',
          cacheKey,
          userApiKey: userGroqKey || undefined,
          signal: controller.signal,
          onProgress: (pct, msg) => {
            setAiProgress(pct)
            setAiMessage(msg)
          },
        })

        if (!result.fromCache && !hasOwnKey) {
          setSharedUsedToday(incrementSharedCloudUsageToday())
        }

        commitSegments(result.segments)
        setAiStatus('done')
        setAiProgress(100)
        setAiMessage(
          result.fromCache
            ? `Loaded ${result.segments.length} cached caption line(s) (0 API quota used)!`
            : result.segments.length
              ? `Cloud AI generated ${result.segments.length} exact caption line(s)!`
              : 'No clear vocals detected. Try Lyrics Sync tab.'
        )
        setActiveTab('style')
      } catch (err) {
        // Auto-Popup immediately when main API hits HTTP 429 Rate Limit due to high traffic
        if (err instanceof CloudTranscribeError && err.isRateLimit) {
          const waitHint = err.retryAfterSec
            ? `~${err.retryAfterSec} seconds`
            : '1 minute'
          const reason = hasOwnKey
            ? `Your Groq API key hit its temporary rate limit. Retry in ${waitHint}.`
            : `Main Cloud API is full right now due to high user traffic (Rate Limit).`
          setAiStatus('error')
          setAiMessage(
            hasOwnKey
              ? `${reason} You can also switch to Local Offline (PC) or Lyrics Sync.`
              : `${reason} Create your own free Groq API key (takes 30 sec) for instant access!`
          )
          setShowFallbackActions(true)
          openKeyModal(reason)
          return
        }

        setAiStatus('error')
        setAiMessage(err instanceof Error ? err.message : 'Cloud transcription failed.')
        if (mobile) setShowFallbackActions(true)
      } finally {
        abortControllerRef.current = null
      }
      return
    }

    if (!whisperWorkerRef.current) return
    try {
      setAiStatus('extracting')
      setAiProgress(8)
      setAiMessage(
        vocalEqFocus
          ? 'Decoding audio & applying Vocal EQ Focus (non-AI)...'
          : 'Decoding 16kHz mono audio track...'
      )
      const audio = await getOrExtractAudio()
      await startLocalWhisperWorker(
        audio,
        modelId === 'Xenova/whisper-base' ? 'Xenova/whisper-base' : 'Xenova/whisper-small',
        'Starting Local Offline Whisper...'
      )
    } catch (err) {
      setAiStatus('error')
      setAiMessage(err instanceof Error ? err.message : 'Audio extraction failed.')
    }
  }

  const handleCancelCloudAI = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
      setAiStatus('error')
      setAiMessage('Transcription cancelled.')
    }
  }

  const handleAlignWordsToAudio = async () => {
    if (!media || !alignmentWorkerRef.current || !segments.length) return
    try {
      setAiStatus('extracting')
      setAiProgress(8)
      setAiMessage('Preparing audio for onset & VAD word alignment...')
      const audio = await getOrExtractAudio()

      const data = await safeWorkerCall<{
        status: string
        segments?: CaptionSegment[]
        note?: string
      }>(
        alignmentWorkerRef.current,
        {
          type: 'align',
          audio,
          sampleRate: 16000,
          segments,
          language,
          duration: media.duration,
        },
        {
          timeoutMs: 120000,
          onProgress: (progressData) => {
            if (progressData.status === 'aligning') {
              setAiStatus('aligning')
              setAiMessage(progressData.message)
              setAiProgress(progressData.progress || 40)
            }
          },
        }
      )

      commitSegments(data.segments || [])
      setAiStatus('done')
      setAiProgress(100)
      setAiMessage(data.note || 'Word alignment finished.')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not run word alignment.'
      if (/timeout|crash|messageerror/i.test(msg) && alignmentWorkerRef.current) {
        alignmentWorkerRef.current.terminate()
        alignmentWorkerRef.current = new Worker(
          new URL('../workers/alignmentWorker.ts', import.meta.url),
          { type: 'module' }
        )
      }
      setAiStatus('error')
      setAiMessage(msg)
    }
  }

  const shiftAllTimings = (deltaSec: number) => {
    if (!segments.length) return
    const maxDur = media?.duration
    commitSegments((prev) =>
      sanitizeAndRepairSegments(
        prev.map((seg) => {
          const nextStart = Math.max(0, Number((seg.start + deltaSec).toFixed(2)))
          const nextEnd = Math.max(nextStart + 0.2, Number((seg.end + deltaSec).toFixed(2)))
          return {
            ...seg,
            start: nextStart,
            end: maxDur ? Math.min(maxDur, nextEnd) : nextEnd,
            words: clampWordsToSegment(
              seg.words.map((w) => ({
                ...w,
                start: Math.max(0, Number((w.start + deltaSec).toFixed(2))),
                end: Math.max(0.05, Number((w.end + deltaSec).toFixed(2))),
              })),
              nextStart,
              maxDur ? Math.min(maxDur, nextEnd) : nextEnd
            ),
          }
        }),
        maxDur
      )
    )
    setBatchNotice(`Shifted all captions by ${deltaSec > 0 ? '+' : ''}${deltaSec.toFixed(1)}s.`)
  }

  const convertAllSegmentsToABC = () => {
    commitSegments((prev) =>
      prev.map((seg) => {
        const base = seg.originalText || seg.text
        const abcText = transliterateToEnglishABC(base)
        const nextText = abcText || seg.text
        return {
          ...seg,
          originalText: base,
          text: nextText,
          words: preserveWordTimingsOnEdit(seg, nextText),
        }
      })
    )
    setBatchNotice('Switched captions to Hinglish / Gujlish (English ABC). Original text preserved.')
  }

  const restoreOriginalScript = () => {
    commitSegments((prev) =>
      prev.map((seg) => {
        if (!seg.originalText) return seg
        const cleanOrig = cleanIndicText(seg.originalText, language === 'hi' || language === 'gu')
        const nextText = cleanOrig || seg.originalText
        return {
          ...seg,
          text: nextText,
          words: preserveWordTimingsOnEdit(seg, nextText),
        }
      })
    )
    setBatchNotice('Restored original script.')
  }

  const toggleWordEmphasis = (segId: string, wordIdx: number) => {
    commitSegments((prev) =>
      prev.map((seg) => {
        if (seg.id !== segId) return seg
        return {
          ...seg,
          words: seg.words.map((w, i) =>
            i === wordIdx ? { ...w, emphasized: !w.emphasized } : w
          ),
        }
      })
    )
  }

  const stampNextLyricLine = useCallback(() => {
    const video = videoRef.current
    if (!video || !media || !isTapSyncing) return

    const t = Number(video.currentTime.toFixed(2))

    if (syncCursor >= syncLines.length) {
      commitSegments((prev) => {
        if (!prev.length) return prev
        const copy = [...prev]
        const endVal = Number(
          Math.min(media.duration, Math.max(copy[copy.length - 1].start + 0.3, t)).toFixed(2)
        )
        const last = {
          ...copy[copy.length - 1],
          end: endVal,
          timingSource: 'manual' as const,
        }
        last.words = estimateWordTimings(last.text, last.start, last.end, 'manual')
        copy[copy.length - 1] = last
        return copy
      })
      video.pause()
      setIsTapSyncing(false)
      setSyncNotice('All lyrics synced to exact beat! Use Align Words or Export Video.')
      return
    }

    const orig = cleanIndicText(syncLines[syncCursor])
    const displayText = outputMode === 'hinglish' ? transliterateToEnglishABC(orig) : orig
    const fallbackEnd = Number(Math.min(media.duration, t + 4.0).toFixed(2))

    const nextSeg: CaptionSegment = {
      id: `sync-${syncCursor}-${Date.now()}`,
      start: t,
      end: Math.max(t + 0.3, fallbackEnd),
      text: displayText || orig,
      originalText: orig,
      words: estimateWordTimings(displayText || orig, t, Math.max(t + 0.3, fallbackEnd), 'manual'),
      timingSource: 'manual',
    }

    commitSegments((prev) => {
      const updated = [...prev]
      if (updated.length > 0) {
        const prevEnd = Number(Math.max(updated[updated.length - 1].start + 0.25, t).toFixed(2))
        const prevItem = {
          ...updated[updated.length - 1],
          end: prevEnd,
          words: estimateWordTimings(
            updated[updated.length - 1].text,
            updated[updated.length - 1].start,
            prevEnd,
            'manual'
          ),
        }
        updated[updated.length - 1] = prevItem
      }
      return [...updated, nextSeg]
    })

    setSyncCursor((c) => c + 1)
  }, [commitSegments, isTapSyncing, media, outputMode, syncCursor, syncLines])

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
      .map((l) => l.replace(/\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/g, '').trim())
      .filter(Boolean)

    if (!lines.length) {
      setSyncNotice('First paste your song lyrics (1 line per caption) in the box above.')
      return
    }

    setSyncLines(lines)
    setSyncCursor(0)
    commitSegments([])
    setSyncNotice('Press SPACE or tap the neon button each time the highlighted line starts!')
    setIsTapSyncing(true)

    videoRef.current.currentTime = 0
    videoRef.current.play()
  }

  const handleImportLrc = () => {
    if (!media) return
    const { segments: parsed, warnings } = parseLrcContent(
      rawLyrics,
      media.duration,
      outputMode === 'hinglish'
    )
    if (!parsed.length) {
      setSyncNotice(
        warnings[0] || 'No valid [mm:ss.xx] timestamps found. Use Tap-to-Sync for plain lyrics.'
      )
      return
    }
    commitSegments(parsed)
    setIsTapSyncing(false)
    setSyncNotice(
      warnings.length
        ? `Imported ${parsed.length} LRC lines (${warnings.length} warning(s) auto-handled).`
        : `Imported ${parsed.length} exact .LRC lyric lines (chorus repeats supported)!`
    )
    setActiveTab('timeline')
  }

  const handleImportSrtFile = async (file: File) => {
    const raw = await file.text()
    const parsed = parseSRT(raw, media?.duration, outputMode === 'hinglish')
    if (!parsed.length) {
      setBatchNotice('Could not find valid SRT blocks in that file.')
      return
    }
    commitSegments(parsed)
    setBatchNotice(`Imported ${parsed.length} subtitle lines from ${file.name}.`)
    setActiveTab('timeline')
  }

  const updateSegmentText = (id: string, text: string) => {
    commitSegments((prev) =>
      prev.map((seg) => {
        if (seg.id !== id) return seg
        return {
          ...seg,
          text,
          words: preserveWordTimingsOnEdit(seg, text),
        }
      })
    )
  }

  const updateSegmentTime = (id: string, field: 'start' | 'end', value: number) => {
    if (Number.isNaN(value)) return
    const clamped = Math.max(0, media?.duration ? Math.min(media.duration, value) : value)
    commitSegments((prev) =>
      prev.map((seg) => {
        if (seg.id !== id) return seg
        const start = field === 'start' ? clamped : seg.start
        const end = field === 'end' ? Math.max(start + 0.15, clamped) : Math.max(start + 0.15, seg.end)
        return {
          ...seg,
          start: Number(start.toFixed(2)),
          end: Number(end.toFixed(2)),
          words: clampWordsToSegment(seg.words, start, end),
          timingSource: 'manual',
        }
      })
    )
  }

  const updateWordTiming = (
    segId: string,
    wordIdx: number,
    field: 'start' | 'end',
    value: number
  ) => {
    if (Number.isNaN(value)) return
    commitSegments((prev) =>
      prev.map((seg) => {
        if (seg.id !== segId) return seg
        const nextWords = seg.words.map((w, i) =>
          i === wordIdx
            ? {
                ...w,
                [field]: Number(Math.max(0, value).toFixed(2)),
                timingSource: 'manual' as const,
              }
            : w
        )
        const clamped = clampWordsToSegment(nextWords, seg.start, seg.end)
        return { ...seg, words: clamped, timingSource: 'manual' }
      })
    )
  }

  const snapWordStartToPlayhead = (segId: string, wordIdx: number) => {
    const t = Number((videoRef.current?.currentTime ?? displayTime).toFixed(2))
    commitSegments((prev) =>
      prev.map((seg) => {
        if (seg.id !== segId) return seg
        const nextStart = Math.min(seg.start, t)
        const nextEnd = Math.max(seg.end, t + 0.25)
        const nextWords = seg.words.map((w, i) => {
          if (i === wordIdx) {
            return {
              ...w,
              start: t,
              end: Math.max(t + 0.15, w.end),
              timingSource: 'manual' as const,
            }
          }
          if (i === wordIdx - 1) {
            return {
              ...w,
              end: Math.max(w.start + 0.08, t),
            }
          }
          return w
        })
        return {
          ...seg,
          start: Number(nextStart.toFixed(2)),
          end: Number(nextEnd.toFixed(2)),
          words: clampWordsToSegment(nextWords, nextStart, nextEnd),
          timingSource: 'manual',
        }
      })
    )
  }

  const handleSplitSegment = (id: string) => {
    commitSegments((prev) => {
      const idx = prev.findIndex((s) => s.id === id)
      if (idx === -1) return prev
      const split = splitCaptionSegment(prev[idx])
      if (!split) return prev
      const copy = [...prev]
      copy.splice(idx, 1, split[0], split[1])
      return copy
    })
  }

  const handleMergeWithNext = (id: string) => {
    commitSegments((prev) => {
      const idx = prev.findIndex((s) => s.id === id)
      if (idx === -1 || idx >= prev.length - 1) return prev
      const merged = mergeCaptionSegments(prev[idx], prev[idx + 1])
      const copy = [...prev]
      copy.splice(idx, 2, merged)
      return copy
    })
  }

  const addManualSegment = () => {
    const baseStart = segments.length
      ? segments[segments.length - 1].end
      : videoRef.current?.currentTime || 0
    const safeStart = Number(Math.max(0, baseStart).toFixed(2))
    const safeEnd = Number(
      Math.min(media?.duration || safeStart + 2, safeStart + 2).toFixed(2)
    )
    const newSeg: CaptionSegment = {
      id: `manual-${Date.now()}`,
      start: safeStart,
      end: Math.max(safeStart + 0.4, safeEnd),
      text: 'New caption text',
      originalText: 'New caption text',
      words: estimateWordTimings(
        'New caption text',
        safeStart,
        Math.max(safeStart + 0.4, safeEnd),
        'manual'
      ),
      timingSource: 'manual',
    }
    commitSegments((prev) => [...prev, newSeg])
  }

  const deleteSegment = (id: string) => {
    commitSegments((prev) => prev.filter((s) => s.id !== id))
  }

  const seekTo = (time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time
      setDisplayTime(time)
      lastRenderKeyRef.current = ''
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
    if (typeof MediaRecorder === 'undefined') {
      setExportError('Video recording export is not supported in this browser.')
      return
    }

    cancelExportRef.current = false
    setExportError(null)
    setExportSuccessNotice(null)
    setIsExporting(true)
    setExportProgress(1)
    setShowExportModal(false)

    let exportVideo: HTMLVideoElement | null = null
    let audioCtx: AudioContext | null = null
    let combinedStream: MediaStream | null = null
    let recorder: MediaRecorder | null = null
    let drawRaf = 0
    let exportedFileName = ''

    try {
      // Ensure active fonts are loaded before rendering export frames
      loadGoogleFont(styleRef.current.fontFamily)
      if (styleRef.current.accentFontFamily) {
        loadGoogleFont(styleRef.current.accentFontFamily)
      }
      if (typeof document !== 'undefined' && 'fonts' in document) {
        await document.fonts.ready.catch(() => {})
      }

      exportVideo = document.createElement('video')
      exportVideo.src = media.url
      exportVideo.muted = false
      exportVideo.playsInline = true
      exportVideo.crossOrigin = 'anonymous'

      await new Promise<void>((resolve, reject) => {
        if (!exportVideo) return reject(new Error('Export player unavailable.'))
        exportVideo.onloadedmetadata = () => resolve()
        exportVideo.onerror = () => reject(new Error('Failed to load video stream for export.'))
      })

      const srcW = exportVideo.videoWidth || media.width || 720
      const srcH = exportVideo.videoHeight || media.height || 1280
      const { width: outW, height: outH } = computeExportDimensions(
        srcW,
        srcH,
        exportOptions.resolution
      )

      const canvas = document.createElement('canvas')
      canvas.width = outW
      canvas.height = outH
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Could not initialize 2D export canvas.')

      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      audioCtx = new AudioCtxClass()
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume().catch(() => {})
      }
      const sourceNode = audioCtx.createMediaElementSource(exportVideo)
      const destNode = audioCtx.createMediaStreamDestination()
      sourceNode.connect(destNode)

      const canvasStream = canvas.captureStream(exportOptions.fps)
      const combinedTracks = [
        ...canvasStream.getVideoTracks(),
        ...destNode.stream.getAudioTracks(),
      ]
      combinedStream = new MediaStream(combinedTracks)

      const chosenMime =
        exportOptions.mimeType && MediaRecorder.isTypeSupported(exportOptions.mimeType)
          ? exportOptions.mimeType
          : supportedFormats[0]?.mimeType || ''

      const resSpec = RESOLUTION_PRESETS.find((r) => r.id === exportOptions.resolution)
      const targetBitrate = resSpec?.bitrate ?? 5_500_000

      recorder = new MediaRecorder(
        combinedStream,
        chosenMime ? { mimeType: chosenMime, videoBitsPerSecond: targetBitrate } : undefined
      )

      const chunks: BlobPart[] = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }

      const exportPromise = new Promise<boolean>((resolve, reject) => {
        if (!recorder) return resolve(false)
        recorder.onerror = () => reject(new Error('Browser video encoder encountered an error.'))
        recorder.onstop = async () => {
          try {
            if (!cancelExportRef.current && chunks.length > 0) {
              const isMp4 = chosenMime.includes('mp4')
              const ext = isMp4 ? 'mp4' : 'webm'
              exportedFileName = buildBrandedExportFilename(media.name, ext)
              const rawBlob = new Blob(chunks, { type: chosenMime || 'video/webm' })

              let finalBlob = rawBlob
              if (isMp4) {
                setExportProgress(97)
                const result = await finalizeWhatsAppSafeMp4(rawBlob, chosenMime)
                finalBlob = result.blob
              }

              setExportProgress(100)
              const url = URL.createObjectURL(finalBlob)
              const a = document.createElement('a')
              a.href = url
              a.download = exportedFileName
              a.click()
              setTimeout(() => URL.revokeObjectURL(url), 15000)
              resolve(true)
              return
            }
            resolve(false)
          } catch (err) {
            reject(err instanceof Error ? err : new Error('Failed to finalize exported video.'))
          }
        }
      })

      const activeSegments = segmentsRef.current
      const activeStyle = styleRef.current

      const drawFrame = () => {
        if (!exportVideo) return
        if (cancelExportRef.current) {
          exportVideo.pause()
          if (recorder && recorder.state !== 'inactive') recorder.stop()
          return
        }
        ctx.drawImage(exportVideo, 0, 0, outW, outH)
        drawCaptionsOnCanvas(ctx, outW, outH, exportVideo.currentTime, activeSegments, activeStyle)
        setExportProgress(
          Math.min(95, Math.round((exportVideo.currentTime / (exportVideo.duration || 1)) * 95))
        )
        if (!exportVideo.ended && !exportVideo.paused) {
          drawRaf = requestAnimationFrame(drawFrame)
        }
      }

      exportVideo.onended = () => {
        cancelAnimationFrame(drawRaf)
        setExportProgress(96)
        if (recorder && recorder.state !== 'inactive') recorder.stop()
      }

      recorder.start(250)
      await exportVideo.play()
      drawFrame()
      const didFinish = await exportPromise

      // Clear auto-saved temporary draft once video is exported successfully
      if (didFinish) {
        await clearStudioDraft()
        setDraftStatus('cleared')
        setExportSuccessNotice(
          `Exported "${exportedFileName}" (${outW}×${outH})! Auto-saved draft cleared.`
        )
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Video export failed.')
    } finally {
      cancelAnimationFrame(drawRaf)
      if (exportVideo) {
        exportVideo.pause()
        exportVideo.src = ''
      }
      if (combinedStream) {
        combinedStream.getTracks().forEach((t) => t.stop())
      }
      if (audioCtx) {
        await audioCtx.close().catch(() => {})
      }
      setIsExporting(false)
    }
  }

  const isBusy =
    aiStatus === 'extracting' ||
    aiStatus === 'loading' ||
    aiStatus === 'transcribing' ||
    aiStatus === 'aligning'

  const remainingShared = Math.max(0, SHARED_DAILY_FREE_LIMIT - sharedUsedToday)
  const previewExt = (exportOptions.mimeType || supportedFormats[0]?.mimeType || '').includes('mp4')
    ? 'mp4'
    : 'webm'
  const previewFileName = media
    ? buildBrandedExportFilename(media.name, previewExt)
    : `video-signaturestudio.${previewExt}`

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
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold text-white sm:text-base">
                Auto Caption & Lyrics Studio
              </h2>
              {draftStatus === 'saved' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-studio-neon/35 bg-studio-neon/10 px-2 py-0.5 text-[10px] font-bold text-studio-neon">
                  <Save className="h-2.5 w-2.5" />
                  Draft Auto-Saved
                </span>
              )}
              {draftStatus === 'restored' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-studio-cyan/40 bg-studio-cyan/10 px-2 py-0.5 text-[10px] font-bold text-studio-cyan">
                  <CheckCircle2 className="h-2.5 w-2.5" />
                  Draft Restored
                </span>
              )}
            </div>
            <p className="text-[11px] text-studio-cyan">
              Plain Default · {ALL_CAPTION_TEMPLATES.length} Pro Templates · {ALL_AVAILABLE_FONTS.length} Fonts · Mixed-Font Build
            </p>
          </div>
        </div>

        <div className="relative flex flex-wrap items-center gap-2">
          {/* BYOK / Create Your Free API Key Button */}
          <button
            onClick={() => openKeyModal(null)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
              userGroqKey
                ? 'border-studio-neon/50 bg-studio-neon/10 text-studio-neon hover:bg-studio-neon/20'
                : 'border-studio-cyan/50 bg-studio-cyan/10 text-studio-cyan hover:bg-studio-cyan/20'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            {userGroqKey
              ? 'Own API Key Active'
              : `Create Free Key (${remainingShared}/${SHARED_DAILY_FREE_LIMIT})`}
          </button>

          <button
            disabled={!segments.length}
            onClick={() =>
              downloadSRT(
                segments,
                media ? buildBrandedExportFilename(media.name, 'srt') : 'captions-signaturestudio.srt'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated px-3.5 py-2 text-xs font-bold text-white transition hover:border-studio-cyan disabled:opacity-40"
          >
            <FileText className="h-4 w-4 text-studio-cyan" />
            Export .SRT
          </button>

          {isExporting ? (
            <button
              onClick={() => {
                cancelExportRef.current = true
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/60 bg-red-500/20 px-3.5 py-2 text-xs font-extrabold text-red-200 transition hover:bg-red-500/30"
            >
              <Loader2 className="h-4 w-4 animate-spin" />
              {exportProgress === 97 ? 'Finalizing MP4...' : `${exportProgress}% · Cancel`}
            </button>
          ) : (
            <button
              disabled={!media}
              onClick={() => setShowExportModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-studio-neon px-4 py-2 text-xs font-extrabold text-studio-bg shadow-[0_0_20px_-4px_rgba(34,255,136,0.5)] transition hover:brightness-110 disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              Export Video
            </button>
          )}
        </div>
      </div>

      {exportSuccessNotice && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-studio-neon/40 bg-studio-neon/10 px-4 py-2.5 text-xs text-studio-neon">
          <span className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {exportSuccessNotice}
          </span>
          <button
            onClick={() => setExportSuccessNotice(null)}
            className="text-studio-neon/80 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {exportError && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {exportError}
          </span>
          <button onClick={() => setExportError(null)} className="text-red-200 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {!media ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-studio-border bg-studio-surface px-6 py-16 text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-studio-neon/15 text-studio-neon">
            <Upload className="h-7 w-7" />
          </div>
          <h3 className="text-base font-bold text-white">Upload a Video to Start</h3>
          <p className="mt-1 max-w-md text-xs text-studio-muted">
            Upload any Hindi, Gujarati, or English video or song clip. Fast Cloud AI works smoothly on both phones and PCs.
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
          {/* LEFT: AI Controls + Interactive Drag/Resize Video Preview */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-studio-border bg-studio-surface p-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                    Audio Mode
                  </label>
                  <select id="select-AutoCaptionStudio-1" aria-label="AutoCaptionStudio option 1"
                    value={transcriptionMode}
                    onChange={(e) => setTranscriptionMode(e.target.value as TranscriptionMode)}
                    className="w-full rounded-xl border border-studio-cyan/50 bg-studio-bg px-2.5 py-2 text-xs font-bold text-studio-cyan outline-none focus:border-studio-cyan"
                  >
                    <option value="song">Song / Lyrics</option>
                    <option value="speech">Speech / Reels</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                    Language
                  </label>
                  <select id="select-AutoCaptionStudio-2" aria-label="AutoCaptionStudio option 2"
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
                    Caption Script
                  </label>
                  <select id="select-AutoCaptionStudio-3" aria-label="AutoCaptionStudio option 3"
                    value={outputMode}
                    onChange={(e) => setOutputMode(e.target.value as CaptionOutputMode)}
                    className="w-full rounded-xl border border-studio-neon/50 bg-studio-bg px-2.5 py-2 text-xs font-bold text-studio-neon outline-none focus:border-studio-neon"
                  >
                    <option value="hinglish">English ABC</option>
                    <option value="original">Original Script</option>
                    <option value="translate">Translate EN</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                    AI Engine
                  </label>
                  <select id="select-AutoCaptionStudio-4" aria-label="AutoCaptionStudio option 4"
                    value={modelId}
                    onChange={(e) => setModelId(e.target.value as ModelChoice)}
                    className="w-full rounded-xl border border-studio-border bg-studio-bg px-2.5 py-2 text-xs font-semibold text-white outline-none focus:border-studio-neon"
                  >
                    <option value="cloud-turbo">Cloud Fast (Phone & PC)</option>
                    <option value="cloud-large">Cloud Pro (Large-v3)</option>
                    <option value="Xenova/whisper-small">Local Offline (Small ~240MB)</option>
                    <option value="Xenova/whisper-base">Local Offline (Base ~75MB)</option>
                  </select>
                </div>

                <div className="flex items-end">
                  {isBusy && abortControllerRef.current ? (
                    <button
                      onClick={handleCancelCloudAI}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-500/60 bg-red-500/20 px-3 py-2 text-xs font-extrabold text-red-200 transition hover:bg-red-500/30"
                    >
                      <X className="h-4 w-4" />
                      Cancel
                    </button>
                  ) : (
                    <button
                      disabled={isBusy}
                      onClick={handleGenerateCaptions}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-studio-neon to-studio-cyan px-3 py-2 text-xs font-extrabold text-studio-bg shadow-[0_0_20px_-4px_rgba(34,255,136,0.45)] transition hover:brightness-110 disabled:opacity-50"
                    >
                      {isBusy ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Working...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          Auto Captions
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-studio-muted">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={vocalEqFocus}
                    onChange={(e) => setVocalEqFocus(e.target.checked)}
                    className="accent-[#22FF88]"
                  />
                  <span>Vocal EQ Focus (non-AI bass/treble trim)</span>
                </label>

                {segments.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      disabled={isBusy}
                      onClick={handleAlignWordsToAudio}
                      title="Align word starts to local audio energy onsets"
                      className="inline-flex items-center gap-1 rounded-lg border border-studio-cyan/40 bg-studio-cyan/10 px-2.5 py-1 text-[11px] font-bold text-studio-cyan hover:bg-studio-cyan/20 disabled:opacity-40"
                    >
                      <Wand2 className="h-3 w-3" />
                      Align Words
                    </button>

                    <div className="inline-flex items-center overflow-hidden rounded-lg border border-studio-border bg-studio-bg">
                      <button
                        onClick={() => shiftAllTimings(-0.1)}
                        className="px-2 py-1 text-[11px] font-bold text-white hover:bg-studio-elevated"
                      >
                        -0.1s
                      </button>
                      <span className="border-x border-studio-border px-1.5 py-1 text-[10px] text-studio-muted">
                        Sync
                      </span>
                      <button
                        onClick={() => shiftAllTimings(0.1)}
                        className="px-2 py-1 text-[11px] font-bold text-white hover:bg-studio-elevated"
                      >
                        +0.1s
                      </button>
                    </div>

                    <button
                      onClick={convertAllSegmentsToABC}
                      className="inline-flex items-center gap-1 rounded-lg border border-studio-neon/40 bg-studio-neon/10 px-2.5 py-1 text-[11px] font-bold text-studio-neon hover:bg-studio-neon/20"
                    >
                      <Languages className="h-3 w-3" />
                      ABC
                    </button>
                    <button
                      onClick={restoreOriginalScript}
                      className="rounded-lg border border-studio-border bg-studio-bg px-2 py-1 text-[11px] font-semibold text-white hover:border-studio-cyan"
                    >
                      Original
                    </button>
                  </div>
                )}
              </div>

              {aiStatus !== 'idle' && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`flex items-center gap-1.5 font-medium ${
                        aiStatus === 'error'
                          ? 'text-red-400'
                          : aiStatus === 'done'
                            ? 'text-studio-neon'
                            : 'text-studio-cyan'
                      }`}
                    >
                      {aiStatus === 'error' && <AlertCircle className="h-3.5 w-3.5 shrink-0" />}
                      {aiStatus === 'done' && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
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

                  {showFallbackActions && (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-studio-cyan/30 bg-studio-bg/90 p-2.5 text-[11px]">
                      <button
                        onClick={() => openKeyModal(limitAlertReason)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-studio-neon px-3 py-1.5 font-extrabold text-studio-bg"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Create Free Own Key (30s)
                      </button>
                      <button
                        onClick={() => {
                          setActiveTab('lyrics')
                          setShowFallbackActions(false)
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-studio-cyan/50 bg-studio-cyan/10 px-3 py-1.5 font-bold text-studio-cyan"
                      >
                        <Music2 className="h-3.5 w-3.5" />
                        Use Lyrics Tap-to-Sync / .LRC
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Interactive Video + Draggable/Resizable Caption Stage */}
            <div className="overflow-hidden rounded-2xl border border-studio-border bg-black">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-studio-border bg-studio-surface/90 px-3.5 py-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-studio-cyan">
                  <Move className="h-3.5 w-3.5" />
                  Drag text anywhere · Green dot to resize
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => updateStyle(DEFAULT_PLAIN_STYLE)}
                    title="Reset to clean Plain Text (no template effect)"
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                      style.animation === 'none'
                        ? 'border-studio-neon bg-studio-neon/15 text-studio-neon'
                        : 'border-studio-border bg-studio-bg text-studio-muted hover:text-white'
                    }`}
                  >
                    <Type className="h-2.5 w-2.5" />
                    Plain Text
                  </button>
                  <button
                    onClick={() => updateStyle((p) => ({ ...p, positionX: 50, positionY: 18 }))}
                    className="rounded-md border border-studio-border bg-studio-bg px-2 py-0.5 text-[10px] font-semibold text-studio-muted hover:border-studio-cyan hover:text-white"
                  >
                    Top
                  </button>
                  <button
                    onClick={() => updateStyle((p) => ({ ...p, positionX: 50, positionY: 50 }))}
                    className="inline-flex items-center gap-1 rounded-md border border-studio-border bg-studio-bg px-2 py-0.5 text-[10px] font-semibold text-studio-neon hover:border-studio-neon"
                  >
                    <Crosshair className="h-2.5 w-2.5" />
                    Center
                  </button>
                  <button
                    onClick={() => updateStyle((p) => ({ ...p, positionX: 50, positionY: 80 }))}
                    className="rounded-md border border-studio-border bg-studio-bg px-2 py-0.5 text-[10px] font-semibold text-studio-muted hover:border-studio-cyan hover:text-white"
                  >
                    Bottom
                  </button>
                </div>
              </div>

              <div className="relative mx-auto flex max-h-[520px] items-center justify-center select-none">
                <video
                  ref={videoRef}
                  src={media.url}
                  playsInline
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => {
                    setIsPlaying(false)
                    if (videoRef.current) setDisplayTime(videoRef.current.currentTime)
                  }}
                  className="max-h-[520px] w-full object-contain"
                />
                <canvas
                  ref={overlayCanvasRef}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  onPointerLeave={handleCanvasPointerLeave}
                  style={{ cursor: canvasCursor }}
                  className="absolute inset-0 mx-auto h-full max-h-[520px] w-full touch-none object-contain"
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
                  value={displayTime}
                  onChange={(e) => seekTo(parseFloat(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer accent-[#22FF88]"
                />
                <span className="font-mono text-xs text-studio-muted">
                  {displayTime.toFixed(1)}s / {media.duration.toFixed(1)}s
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT: 3-Tab Panel */}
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
                Templates & Fonts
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
              <div className="flex max-h-[620px] flex-col p-4 text-xs">
                <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-xl bg-studio-bg p-1">
                  <button
                    onClick={() => setStyleSection('templates')}
                    className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                      styleSection === 'templates'
                        ? 'bg-studio-neon text-studio-bg'
                        : 'text-studio-muted hover:text-white'
                    }`}
                  >
                    Templates ({ALL_CAPTION_TEMPLATES.length})
                  </button>
                  <button
                    onClick={() => setStyleSection('fonts')}
                    className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                      styleSection === 'fonts'
                        ? 'bg-studio-neon text-studio-bg'
                        : 'text-studio-muted hover:text-white'
                    }`}
                  >
                    Fonts ({ALL_AVAILABLE_FONTS.length})
                  </button>
                  <button
                    onClick={() => setStyleSection('customize')}
                    className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                      styleSection === 'customize'
                        ? 'bg-studio-neon text-studio-bg'
                        : 'text-studio-muted hover:text-white'
                    }`}
                  >
                    Style & Glow
                  </button>
                </div>

                {styleSection === 'templates' && (
                  <div className="flex flex-1 flex-col space-y-2.5 overflow-hidden">
                    <input
                      type="text"
                      value={templateSearch}
                      onChange={(e) => {
                        setTemplateSearch(e.target.value)
                        setVisibleTemplatesCount(48)
                      }}
                      placeholder="Find a template (e.g. Plain, Scribble, Rose, Gujarati, Neon)..."
                      className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-xs text-white outline-none focus:border-studio-neon"
                    />

                    <div className="flex flex-wrap gap-1">
                      {TEMPLATE_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          onClick={() => {
                            setTemplateCategory(cat.id)
                            setVisibleTemplatesCount(48)
                          }}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                            templateCategory === cat.id
                              ? 'bg-studio-cyan text-studio-bg'
                              : 'border border-studio-border bg-studio-bg text-studio-muted hover:text-white'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 overflow-y-auto pr-1">
                      {visibleTemplates.map((preset, idx) => {
                        const isSelected = style.presetName === preset.presetName
                        const isPlain = preset.animation === 'none'
                        const isDarkText = preset.textColor.toLowerCase() === '#1e1410'

                        return (
                          <button
                            key={`${preset.presetName}-${idx}`}
                            onClick={() => applyTemplate(preset)}
                            className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                              isSelected
                                ? 'border-studio-neon bg-studio-elevated shadow-[0_0_16px_-6px_rgba(34,255,136,0.5)]'
                                : 'border-studio-border bg-studio-bg hover:border-studio-cyan/60'
                            }`}
                          >
                            <div
                              className={`mb-2 flex h-14 w-full items-center justify-center overflow-hidden rounded-lg px-2 ${
                                isDarkText
                                  ? 'bg-gradient-to-br from-[#FDBA74] via-[#FB923C] to-[#F472B6]'
                                  : 'bg-gradient-to-br from-[#0B1218] via-[#101E28] to-[#080D10]'
                              }`}
                            >
                              <span
                                className="truncate px-1.5 py-0.5 text-sm leading-tight"
                                style={{
                                  fontFamily: preset.fontFamily,
                                  fontWeight: preset.fontWeight,
                                  fontStyle: preset.fontStyle,
                                  color: preset.textColor,
                                  textTransform: preset.uppercase ? 'uppercase' : 'none',
                                  backgroundColor:
                                    preset.bgOpacity > 0 ? preset.bgColor : 'transparent',
                                  borderRadius: preset.bgOpacity > 0 ? '6px' : undefined,
                                  textShadow:
                                    preset.glowBlur > 0
                                      ? `0 0 10px ${preset.glowColor}`
                                      : preset.shadow
                                        ? '0 2px 4px rgba(0,0,0,0.9)'
                                        : undefined,
                                }}
                              >
                                {isPlain ? (
                                  'pure lyrics'
                                ) : (
                                  <>
                                    go{' '}
                                    <span
                                      style={{
                                        fontFamily: preset.accentFontFamily || preset.fontFamily,
                                        fontStyle: preset.accentFontFamily
                                          ? preset.accentFontStyle || 'italic'
                                          : preset.fontStyle,
                                        color:
                                          preset.animation === 'box'
                                            ? '#080D10'
                                            : preset.highlightColor,
                                        backgroundColor:
                                          preset.animation === 'box'
                                            ? preset.highlightColor
                                            : 'transparent',
                                        borderRadius: preset.animation === 'box' ? '4px' : undefined,
                                        padding: preset.animation === 'box' ? '0 4px' : undefined,
                                      }}
                                    >
                                      viral
                                    </span>
                                  </>
                                )}
                              </span>
                            </div>

                            <div className="flex items-start justify-between gap-1">
                              <div className="min-w-0">
                                <span className="block truncate text-[11px] font-extrabold text-white">
                                  {preset.presetName}
                                </span>
                                <span className="block truncate text-[9px] text-studio-cyan">
                                  {preset.templateTag || preset.animation}
                                </span>
                              </div>
                              {preset.progressiveBuild && (
                                <span className="shrink-0 rounded bg-studio-elevated px-1.5 py-0.5 text-[8px] font-bold uppercase text-studio-neon">
                                  Build
                                </span>
                              )}
                            </div>
                          </button>
                        )
                      })}

                      {filteredTemplates.length > visibleTemplatesCount && (
                        <button
                          type="button"
                          onClick={() => setVisibleTemplatesCount((c) => c + 48)}
                          className="col-span-2 rounded-xl border border-studio-cyan/40 bg-studio-bg py-2 text-center text-[11px] font-bold text-studio-cyan transition hover:border-studio-neon hover:text-studio-neon"
                        >
                          Load More Templates ({visibleTemplates.length} / {filteredTemplates.length})
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {styleSection === 'fonts' && (
                  <div className="flex flex-1 flex-col space-y-2.5 overflow-hidden">
                    <input
                      type="text"
                      value={fontSearch}
                      onChange={(e) => {
                        setFontSearch(e.target.value)
                        setVisibleFontsCount(40)
                      }}
                      placeholder="Search 200+ fonts (e.g. Shrikhand, Rozha, Montserrat, Pacifico)..."
                      className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-xs text-white outline-none focus:border-studio-neon"
                    />

                    <div className="flex flex-wrap gap-1.5">
                      {FONT_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          onClick={() => {
                            setFontCategory(cat.id)
                            setVisibleFontsCount(40)
                          }}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                            fontCategory === cat.id
                              ? 'bg-studio-cyan text-studio-bg'
                              : 'border border-studio-border bg-studio-bg text-studio-muted hover:text-white'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2 overflow-y-auto pr-1">
                      {visibleFonts.map((font) => {
                        const active = style.fontFamily === font.value
                        return (
                          <button
                            key={font.label}
                            onClick={() => {
                              loadGoogleFont(font.label)
                              updateStyle((p) => ({ ...p, fontFamily: font.value }))
                            }}
                            className={`rounded-xl border px-3 py-2.5 text-left transition ${
                              active
                                ? 'border-studio-neon bg-studio-neon/10 text-studio-neon'
                                : 'border-studio-border bg-studio-bg text-white hover:border-studio-cyan/50'
                            }`}
                          >
                            <span
                              className="block truncate text-base font-bold"
                              style={{ fontFamily: font.value }}
                            >
                              {font.sample}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] font-semibold text-white/90">
                              {font.label}
                            </span>
                            <span className="text-[9px] text-studio-muted">{font.tag}</span>
                          </button>
                        )
                      })}

                      {filteredFonts.length > visibleFontsCount && (
                        <button
                          type="button"
                          onClick={() => setVisibleFontsCount((c) => c + 40)}
                          className="col-span-2 rounded-xl border border-studio-cyan/40 bg-studio-bg py-2 text-center text-[11px] font-bold text-studio-cyan transition hover:border-studio-neon hover:text-studio-neon"
                        >
                          Load More Fonts ({visibleFonts.length} / {filteredFonts.length})
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {styleSection === 'customize' && (
                  <div className="space-y-4 overflow-y-auto pr-1">
                    <div>
                      <label className="mb-1.5 block text-[10px] font-bold uppercase text-studio-neon">
                        Text Format & Alignment
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() =>
                            updateStyle((p) => ({
                              ...p,
                              fontWeight:
                                p.fontWeight === '900' || p.fontWeight === '800' ? '600' : '900',
                            }))
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                            style.fontWeight === '900' || style.fontWeight === '800'
                              ? 'border-studio-neon bg-studio-neon/15 text-studio-neon'
                              : 'border-studio-border bg-studio-bg text-studio-muted'
                          }`}
                        >
                          <Bold className="h-3.5 w-3.5" />
                          Bold
                        </button>

                        <button
                          onClick={() =>
                            updateStyle((p) => ({
                              ...p,
                              fontStyle: p.fontStyle === 'italic' ? 'normal' : 'italic',
                            }))
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                            style.fontStyle === 'italic'
                              ? 'border-studio-neon bg-studio-neon/15 text-studio-neon'
                              : 'border-studio-border bg-studio-bg text-studio-muted'
                          }`}
                        >
                          <Italic className="h-3.5 w-3.5" />
                          Italic
                        </button>

                        <button
                          onClick={() => updateStyle((p) => ({ ...p, underline: !p.underline }))}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                            style.underline
                              ? 'border-studio-neon bg-studio-neon/15 text-studio-neon'
                              : 'border-studio-border bg-studio-bg text-studio-muted'
                          }`}
                        >
                          <Underline className="h-3.5 w-3.5" />
                        </button>

                        <div className="ml-auto flex items-center overflow-hidden rounded-lg border border-studio-border bg-studio-bg">
                          {(
                            [
                              { id: 'left', Icon: AlignLeft },
                              { id: 'center', Icon: AlignCenter },
                              { id: 'right', Icon: AlignRight },
                            ] as const
                          ).map(({ id, Icon }) => (
                            <button
                              key={id}
                              onClick={() => updateStyle((p) => ({ ...p, textAlign: id }))}
                              className={`p-1.5 ${
                                style.textAlign === id
                                  ? 'bg-studio-cyan text-studio-bg'
                                  : 'text-studio-muted hover:text-white'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                          Caption Mode
                        </label>
                        <select id="select-AutoCaptionStudio-5" aria-label="AutoCaptionStudio option 5"
                          value={style.mode}
                          onChange={(e) =>
                            updateStyle((p) => ({
                              ...p,
                              mode: e.target.value as CaptionDisplayMode,
                            }))
                          }
                          className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-white"
                        >
                          <option value="sentence">Plain Line / Sentence</option>
                          <option value="word">Word-by-Word</option>
                          <option value="single">1 Word Pop (Single)</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                          Animation Effect
                        </label>
                        <select id="select-AutoCaptionStudio-6" aria-label="AutoCaptionStudio option 6"
                          value={style.animation}
                          onChange={(e) =>
                            updateStyle((p) => ({
                              ...p,
                              animation: e.target.value as CaptionStyle['animation'],
                            }))
                          }
                          className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-white"
                        >
                          <option value="none">None (Pure Plain Text)</option>
                          <option value="build">Word Build (Beat Reveal)</option>
                          <option value="fade">Smooth Lyric Fade</option>
                          <option value="slide">Slide Up Line</option>
                          <option value="pop">Pop Highlight</option>
                          <option value="bounce">Bounce Hop</option>
                          <option value="karaoke">Karaoke Sweep</option>
                          <option value="glow">Neon Glow Pulse</option>
                          <option value="box">Active Pill Box</option>
                          <option value="highlight">Color Highlight</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase text-studio-cyan">
                        Mixed Accent Font (for Spoken / Emphasized Words)
                      </label>
                      <select id="select-AutoCaptionStudio-7" aria-label="AutoCaptionStudio option 7"
                        value={style.accentFontFamily || ''}
                        onChange={(e) => {
                          if (e.target.value) loadGoogleFont(e.target.value)
                          updateStyle((p) => ({
                            ...p,
                            accentFontFamily: e.target.value,
                            accentScale: e.target.value ? p.accentScale || 1.2 : 1.0,
                          }))
                        }}
                        className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-white"
                      >
                        <option value="">Same as Base Font (No Mixed Font)</option>
                        {ALL_AVAILABLE_FONTS.map((font) => (
                          <option key={font.label} value={font.value}>
                            {font.label} ({font.tag})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      <label className="rounded-xl border border-studio-border bg-studio-bg p-2">
                        <span className="block text-[9px] text-studio-muted">Text</span>
                        <input
                          type="color"
                          value={style.textColor}
                          onChange={(e) => updateStyle((p) => ({ ...p, textColor: e.target.value }))}
                          className="mt-1 h-6 w-full cursor-pointer rounded bg-transparent"
                        />
                      </label>
                      <label className="rounded-xl border border-studio-border bg-studio-bg p-2">
                        <span className="block text-[9px] text-studio-muted">Highlight</span>
                        <input
                          type="color"
                          value={style.highlightColor}
                          onChange={(e) =>
                            updateStyle((p) => ({ ...p, highlightColor: e.target.value }))
                          }
                          className="mt-1 h-6 w-full cursor-pointer rounded bg-transparent"
                        />
                      </label>
                      <label className="rounded-xl border border-studio-border bg-studio-bg p-2">
                        <span className="block text-[9px] text-studio-muted">Outline</span>
                        <input
                          type="color"
                          value={style.strokeColor}
                          onChange={(e) =>
                            updateStyle((p) => ({ ...p, strokeColor: e.target.value }))
                          }
                          className="mt-1 h-6 w-full cursor-pointer rounded bg-transparent"
                        />
                      </label>
                      <label className="rounded-xl border border-studio-border bg-studio-bg p-2">
                        <span className="block text-[9px] text-studio-muted">Glow</span>
                        <input
                          type="color"
                          value={style.glowColor}
                          onChange={(e) => updateStyle((p) => ({ ...p, glowColor: e.target.value }))}
                          className="mt-1 h-6 w-full cursor-pointer rounded bg-transparent"
                        />
                      </label>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-[11px] text-studio-muted">
                          <span>Font Size (or drag green corner dot)</span>
                          <span className="font-mono text-white">{style.fontSize.toFixed(1)}%</span>
                        </div>
                        <input
                          type="range"
                          min={2.2}
                          max={12.5}
                          step={0.1}
                          value={style.fontSize}
                          onChange={(e) =>
                            updateStyle((p) => ({ ...p, fontSize: parseFloat(e.target.value) }))
                          }
                          className="w-full accent-[#22FF88]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between text-[11px] text-studio-muted">
                            <span>Horizontal X</span>
                            <span className="font-mono text-white">{style.positionX}%</span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={90}
                            step={1}
                            value={style.positionX}
                            onChange={(e) =>
                              updateStyle((p) => ({
                                ...p,
                                positionX: parseInt(e.target.value, 10),
                              }))
                            }
                            className="w-full accent-[#00E5FF]"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] text-studio-muted">
                            <span>Vertical Y</span>
                            <span className="font-mono text-white">{style.positionY}%</span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={92}
                            step={1}
                            value={style.positionY}
                            onChange={(e) =>
                              updateStyle((p) => ({
                                ...p,
                                positionY: parseInt(e.target.value, 10),
                              }))
                            }
                            className="w-full accent-[#00E5FF]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between text-[11px] text-studio-muted">
                            <span>Neon Glow</span>
                            <span className="font-mono text-white">{style.glowBlur}</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={30}
                            step={1}
                            value={style.glowBlur}
                            onChange={(e) =>
                              updateStyle((p) => ({
                                ...p,
                                glowBlur: parseInt(e.target.value, 10),
                              }))
                            }
                            className="w-full accent-[#22FF88]"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] text-studio-muted">
                            <span>Letter Spacing</span>
                            <span className="font-mono text-white">{style.letterSpacing}px</span>
                          </div>
                          <input
                            type="range"
                            min={-2}
                            max={8}
                            step={0.5}
                            value={style.letterSpacing}
                            onChange={(e) =>
                              updateStyle((p) => ({
                                ...p,
                                letterSpacing: parseFloat(e.target.value),
                              }))
                            }
                            className="w-full accent-[#00E5FF]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between text-[11px] text-studio-muted">
                            <span>Box Opacity</span>
                            <span className="font-mono text-white">
                              {Math.round(style.bgOpacity * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={style.bgOpacity}
                            onChange={(e) =>
                              updateStyle((p) => ({
                                ...p,
                                bgOpacity: parseFloat(e.target.value),
                              }))
                            }
                            className="w-full accent-[#00E5FF]"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] text-studio-muted">
                            <span>Outline</span>
                            <span className="font-mono text-white">{style.strokeWidth}</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={10}
                            step={1}
                            value={style.strokeWidth}
                            onChange={(e) =>
                              updateStyle((p) => ({
                                ...p,
                                strokeWidth: parseInt(e.target.value, 10),
                              }))
                            }
                            className="w-full accent-[#22FF88]"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 pt-1">
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(style.progressiveBuild)}
                          onChange={(e) =>
                            updateStyle((p) => ({ ...p, progressiveBuild: e.target.checked }))
                          }
                          className="accent-[#22FF88]"
                        />
                        <span>Build Word-by-Word</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={style.uppercase}
                          onChange={(e) =>
                            updateStyle((p) => ({ ...p, uppercase: e.target.checked }))
                          }
                          className="accent-[#22FF88]"
                        />
                        <span>ALL CAPS</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={style.shadow}
                          onChange={(e) =>
                            updateStyle((p) => ({ ...p, shadow: e.target.checked }))
                          }
                          className="accent-[#22FF88]"
                        />
                        <span>Drop Shadow</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'timeline' && (
              <div className="flex max-h-[620px] flex-col p-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    <button
                      disabled={history.past.length === 0}
                      onClick={handleUndo}
                      title="Undo (Ctrl+Z)"
                      className="rounded-lg border border-studio-border bg-studio-bg p-1.5 text-white hover:border-studio-cyan disabled:opacity-35"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      disabled={history.future.length === 0}
                      onClick={handleRedo}
                      title="Redo (Ctrl+Y)"
                      className="rounded-lg border border-studio-border bg-studio-bg p-1.5 text-white hover:border-studio-cyan disabled:opacity-35"
                    >
                      <Redo2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setShowSearchBar((v) => !v)}
                      title="Search & Replace"
                      className={`rounded-lg border p-1.5 transition ${
                        showSearchBar
                          ? 'border-studio-neon bg-studio-neon/15 text-studio-neon'
                          : 'border-studio-border bg-studio-bg text-white hover:border-studio-cyan'
                      }`}
                    >
                      <Search className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => srtInputRef.current?.click()}
                      className="rounded-lg border border-studio-border bg-studio-bg px-2 py-1 text-[11px] font-semibold text-studio-cyan hover:border-studio-cyan"
                    >
                      Import .SRT
                    </button>
                    <input
                      ref={srtInputRef}
                      type="file"
                      accept=".srt,text/plain"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) handleImportSrtFile(f)
                        e.target.value = ''
                      }}
                    />
                  </div>

                  <button
                    onClick={addManualSegment}
                    className="inline-flex items-center gap-1 rounded-lg bg-studio-elevated px-2.5 py-1.5 text-xs font-bold text-white hover:bg-studio-border"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>

                {segments.length > 0 && (
                  <div className="mb-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <button
                      onClick={() => {
                        commitSegments((prev) => autoPunctuateSegments(prev))
                        setBatchNotice('Applied auto-punctuation & capitalization.')
                      }}
                      className="rounded-lg border border-studio-border bg-studio-bg px-2 py-1 font-semibold text-studio-muted hover:border-studio-cyan hover:text-white"
                    >
                      Auto Punctuate
                    </button>
                    <button
                      onClick={() => {
                        commitSegments((prev) => autoBreakLongSegments(prev, 5))
                        setBatchNotice('Split long lines to max 5 words.')
                      }}
                      className="rounded-lg border border-studio-border bg-studio-bg px-2 py-1 font-semibold text-studio-muted hover:border-studio-cyan hover:text-white"
                    >
                      Auto Break (5w)
                    </button>
                    {validationIssues.length > 0 && (
                      <button
                        onClick={() => {
                          commitSegments((prev) =>
                            sanitizeAndRepairSegments(prev, media?.duration)
                          )
                          setBatchNotice('Repaired overlaps & invalid durations.')
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-400/10 px-2 py-1 font-bold text-amber-300 hover:bg-amber-400/20"
                      >
                        <AlertTriangle className="h-3 w-3" />
                        Fix {validationIssues.length} Issue(s)
                      </button>
                    )}
                  </div>
                )}

                {showSearchBar && (
                  <div className="mb-2.5 grid grid-cols-1 gap-1.5 rounded-xl border border-studio-border bg-studio-bg p-2.5 text-xs sm:grid-cols-3">
                    <input
                      type="text"
                      placeholder="Find word..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="rounded-lg border border-studio-border bg-studio-surface px-2 py-1 text-white outline-none focus:border-studio-neon"
                    />
                    <input
                      type="text"
                      placeholder="Replace with..."
                      value={replaceQuery}
                      onChange={(e) => setReplaceQuery(e.target.value)}
                      className="rounded-lg border border-studio-border bg-studio-surface px-2 py-1 text-white outline-none focus:border-studio-neon"
                    />
                    <button
                      onClick={() => {
                        const { segments: updated, replacedCount } = searchAndReplaceInSegments(
                          segments,
                          searchQuery,
                          replaceQuery
                        )
                        if (replacedCount > 0) commitSegments(updated)
                        setBatchNotice(
                          replacedCount > 0
                            ? `Replaced ${replacedCount} match(es).`
                            : 'No matching text found.'
                        )
                      }}
                      className="rounded-lg bg-studio-neon px-2.5 py-1 font-extrabold text-studio-bg"
                    >
                      Replace All
                    </button>
                  </div>
                )}

                {batchNotice && (
                  <div className="mb-2.5 flex items-center justify-between rounded-lg border border-studio-border bg-studio-bg/90 px-2.5 py-1.5 text-[11px] text-studio-cyan">
                    <span>{batchNotice}</span>
                    <button onClick={() => setBatchNotice('')} className="text-studio-muted">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}

                {segments.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-studio-border py-12 text-center text-xs text-studio-muted">
                    Click <strong className="text-studio-neon">Auto Captions</strong> above, import{' '}
                    <strong className="text-studio-cyan">.SRT</strong>, or use{' '}
                    <strong className="text-studio-cyan">Lyrics Sync</strong>.
                  </div>
                ) : (
                  <div className="space-y-2.5 overflow-y-auto pr-1">
                    {segments.map((seg, idx) => {
                      const isActive = displayTime >= seg.start && displayTime <= seg.end
                      const hasIssue = issueSegmentIds.has(seg.id)
                      const isWordOpen = expandedWordSegId === seg.id
                      const sourceMeta = TIMING_LABELS[seg.timingSource ?? 'estimated']

                      return (
                        <div
                          key={seg.id}
                          onClick={() => seekTo(seg.start)}
                          className={`rounded-xl border p-3 transition ${
                            hasIssue
                              ? 'border-amber-400/70 bg-amber-500/5'
                              : isActive
                                ? 'border-studio-neon bg-studio-elevated/80'
                                : 'border-studio-border bg-studio-bg/80 hover:border-studio-cyan/50'
                          }`}
                        >
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1 font-mono text-[11px]">
                              <input
                                type="number"
                                step={0.05}
                                value={seg.start}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  updateSegmentTime(seg.id, 'start', parseFloat(e.target.value))
                                }
                                className="w-15 rounded border border-studio-border bg-studio-surface px-1.5 py-0.5 text-white"
                              />
                              <span className="text-studio-muted">→</span>
                              <input
                                type="number"
                                step={0.05}
                                value={seg.end}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  updateSegmentTime(seg.id, 'end', parseFloat(e.target.value))
                                }
                                className="w-15 rounded border border-studio-border bg-studio-surface px-1.5 py-0.5 text-white"
                              />
                              <span
                                className={`ml-1 rounded-full border px-1.5 py-0.5 font-sans text-[9px] font-semibold ${sourceMeta.tone}`}
                              >
                                {sourceMeta.label}
                              </span>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setExpandedWordSegId(isWordOpen ? null : seg.id)
                                }}
                                title="Edit individual word timestamps"
                                className={`inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-[10px] font-bold ${
                                  isWordOpen
                                    ? 'bg-studio-cyan/20 text-studio-cyan'
                                    : 'text-studio-muted hover:text-white'
                                }`}
                              >
                                <Clock className="h-3 w-3" />
                                Timing
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleSplitSegment(seg.id)
                                }}
                                title="Split line into 2 captions"
                                className="rounded p-1 text-studio-muted hover:text-studio-cyan"
                              >
                                <Scissors className="h-3.5 w-3.5" />
                              </button>
                              {idx < segments.length - 1 && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleMergeWithNext(seg.id)
                                  }}
                                  title="Merge with next line"
                                  className="rounded p-1 text-studio-muted hover:text-studio-neon"
                                >
                                  <Combine className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  deleteSegment(seg.id)
                                }}
                                title="Delete line"
                                className="rounded p-1 text-studio-muted hover:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <textarea
                            rows={2}
                            value={seg.text}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => updateSegmentText(seg.id, e.target.value)}
                            className="w-full resize-none rounded-lg border border-studio-border bg-studio-surface p-2 text-xs font-medium text-white outline-none focus:border-studio-neon"
                          />

                          {seg.words.length > 0 && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="mt-2 flex flex-wrap items-center gap-1"
                            >
                              {seg.words.map((w, wIdx) => (
                                <button
                                  key={`${seg.id}-chip-${wIdx}`}
                                  onClick={() => toggleWordEmphasis(seg.id, wIdx)}
                                  title="Tap to spotlight / accent-font this word"
                                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                                    w.emphasized
                                      ? 'border-studio-neon bg-studio-neon/20 text-studio-neon'
                                      : 'border-studio-border bg-studio-surface text-studio-muted hover:border-studio-cyan hover:text-white'
                                  }`}
                                >
                                  {w.word}
                                </button>
                              ))}
                            </div>
                          )}

                          {isWordOpen && seg.words.length > 0 && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="mt-2 space-y-1.5 rounded-lg border border-studio-border bg-studio-surface/80 p-2"
                            >
                              <span className="block text-[10px] font-bold uppercase text-studio-cyan">
                                Word-Level Timing Adjustment
                              </span>
                              {seg.words.map((w, wIdx) => (
                                <div
                                  key={`${seg.id}-w-${wIdx}`}
                                  className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]"
                                >
                                  <span className="min-w-[64px] truncate font-semibold text-white">
                                    {w.word}
                                  </span>
                                  <div className="flex items-center gap-1 font-mono">
                                    <input
                                      type="number"
                                      step={0.05}
                                      value={w.start}
                                      onChange={(e) =>
                                        updateWordTiming(
                                          seg.id,
                                          wIdx,
                                          'start',
                                          parseFloat(e.target.value)
                                        )
                                      }
                                      className="w-14 rounded border border-studio-border bg-studio-bg px-1 py-0.5 text-white"
                                    />
                                    <span className="text-studio-muted">–</span>
                                    <input
                                      type="number"
                                      step={0.05}
                                      value={w.end}
                                      onChange={(e) =>
                                        updateWordTiming(
                                          seg.id,
                                          wIdx,
                                          'end',
                                          parseFloat(e.target.value)
                                        )
                                      }
                                      className="w-14 rounded border border-studio-border bg-studio-bg px-1 py-0.5 text-white"
                                    />
                                    <button
                                      onClick={() => snapWordStartToPlayhead(seg.id, wIdx)}
                                      title="Set word start to current video time"
                                      className="rounded bg-studio-elevated px-1.5 py-0.5 font-sans text-[10px] font-bold text-studio-neon hover:bg-studio-border"
                                    >
                                      @Now
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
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
                    Song Lyrics Sync (Chorus & Multi-LRC Supported)
                  </label>
                  <p className="text-[11px] text-studio-muted">
                    Paste Hindi, Gujarati, or English song lyrics or <code>.LRC</code> timestamps (including repeated chorus tags like <code>[00:10.00][01:02.00]</code>). Original lyrics are always preserved.
                  </p>
                </div>

                <textarea
                  rows={8}
                  value={rawLyrics}
                  onChange={(e) => setRawLyrics(e.target.value)}
                  placeholder={`Paste plain lyrics (one line per beat), OR .LRC format:\n[00:02.10][00:45.20] Tum hi ho...\n[00:05.40] Ab tum hi ho...`}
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
                    Import .LRC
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

      {/* Export Resolution & Branded Filename Modal */}
      {showExportModal && media && (
        <div
          onClick={() => setShowExportModal(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-studio-border bg-studio-surface shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-studio-border px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-studio-neon/15 text-studio-neon">
                  <Settings2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">Export Video Settings</h3>
                  <p className="text-[11px] text-studio-cyan">Choose quality before rendering</p>
                </div>
              </div>
              <button
                onClick={() => setShowExportModal(false)}
                className="rounded-lg p-1.5 text-studio-muted hover:bg-studio-elevated hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5 text-xs">
              {/* Resolution Presets */}
              <div>
                <label className="mb-2 block text-[10px] font-bold uppercase text-studio-neon">
                  Select Export Resolution
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {RESOLUTION_PRESETS.map((preset) => {
                    const dims = computeExportDimensions(media.width, media.height, preset.id)
                    const active = exportOptions.resolution === preset.id
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setExportOptions((prev) => ({ ...prev, resolution: preset.id }))
                        }
                        className={`rounded-xl border p-2.5 text-left transition ${
                          active
                            ? 'border-studio-neon bg-studio-neon/10'
                            : 'border-studio-border bg-studio-bg hover:border-studio-cyan/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-extrabold text-white">{preset.label}</span>
                        </div>
                        <span className="mt-0.5 block font-mono text-[10px] text-studio-cyan">
                          {dims.width} × {dims.height}
                        </span>
                        <span className="mt-0.5 block text-[9px] text-studio-muted">
                          {preset.hint}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* FPS & Format */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                    Frame Rate (FPS)
                  </label>
                  <select id="select-AutoCaptionStudio-8" aria-label="AutoCaptionStudio option 8"
                    value={exportOptions.fps}
                    onChange={(e) =>
                      setExportOptions((prev) => ({
                        ...prev,
                        fps: parseInt(e.target.value, 10) as 24 | 30 | 60,
                      }))
                    }
                    className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-white"
                  >
                    <option value={24}>24 FPS (Cinema)</option>
                    <option value={30}>30 FPS (Standard)</option>
                    <option value={60}>60 FPS (Ultra Smooth)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                    Video Format
                  </label>
                  <select id="select-AutoCaptionStudio-9" aria-label="AutoCaptionStudio option 9"
                    value={exportOptions.mimeType}
                    onChange={(e) =>
                      setExportOptions((prev) => ({ ...prev, mimeType: e.target.value }))
                    }
                    className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-white"
                  >
                    {supportedFormats.length > 0 ? (
                      supportedFormats.map((fmt) => (
                        <option key={fmt.mimeType} value={fmt.mimeType}>
                          {fmt.label}
                        </option>
                      ))
                    ) : (
                      <option value="">Default Browser Format</option>
                    )}
                  </select>
                </div>
              </div>

              {/* Output File Name Preview */}
              <div className="rounded-xl border border-studio-border bg-studio-bg p-3">
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-studio-muted">
                  <Film className="h-3 w-3 text-studio-neon" /> Output File Name
                </span>
                <p className="mt-1 truncate font-mono text-xs font-bold text-white">
                  {previewFileName}
                </p>
              </div>

              <p className="text-[10px] leading-relaxed text-studio-muted">
                Keep this tab open until export finishes. Once exported, your temporary auto-saved draft will clear automatically.
              </p>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowExportModal(false)}
                  className="rounded-xl border border-studio-border bg-studio-bg px-4 py-2.5 text-xs font-bold text-studio-muted hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExportVideo}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-studio-neon px-4 py-2.5 text-xs font-extrabold text-studio-bg shadow-[0_0_20px_-4px_rgba(34,255,136,0.5)] transition hover:brightness-110"
                >
                  <Download className="h-4 w-4" />
                  Start Export ({exportOptions.resolution})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BYOK & Auto-Popup Limit Modal */}
      <GroqKeyGuideModal
        isOpen={showKeyModal}
        onClose={() => {
          setShowKeyModal(false)
          setLimitAlertReason(null)
        }}
        userKey={userGroqKey}
        onSaveKey={handleSaveUserKey}
        sharedUsedToday={sharedUsedToday}
        limitAlertReason={limitAlertReason}
        onSwitchToOffline={!isMobileDevice() ? triggerOfflineFallbackOnPC : undefined}
        onOpenLyricsSync={() => {
          setActiveTab('lyrics')
          setShowFallbackActions(false)
        }}
      />
    </div>
  )
}