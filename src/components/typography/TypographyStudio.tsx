import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Mic,
  Music,
  Palette,
  Shapes,
  Sliders,
  Sparkles,
  Type,
  Upload,
  Wand2,
  X,
} from 'lucide-react'
import {
  DEFAULT_LAYER_ANIMATION,
  type KeyframePoint,
  type LayerAnimationConfig,
  type WordTimestamp,
} from '../../types/animation'
import {
  DEFAULT_BACKGROUND,
  DEFAULT_SCENE_VFX,
  DEFAULT_TEXT_EFFECTS,
  type AspectRatioPreset,
  type BackgroundConfig,
  type SceneVisualEffects,
  type ShapeLayer,
  type ShapeType,
  type StudioLayer,
  type TextEffectsConfig,
  type TextLayer,
  type TextRole,
  type TypographyPreset,
  type TypographyProject,
} from '../../types/typography'
import type { AudioTrackClip, AudioTrackRole } from '../../types/voice'
import {
  STUDIO_FONTS,
  ensureFontLoaded,
  filterStudioFonts,
  uploadCustomFontFile,
} from '../../services/typography/fontService'
import {
  MultiTrackAudioEngine,
  encodeAudioBufferToWavBlob,
  splitAudioClipAtTime,
} from '../../services/typography/audioService'
import {
  alignWordsToAudioOnsets,
  estimateWordTimestamps,
} from '../../services/typography/alignmentService'
import { saveProjectToDb } from '../../services/typography/projectService'
import {
  instantiateSceneTemplate,
  type SceneTemplate,
} from '../../services/typography/sceneTemplateService'
import type { MediaElementLookup } from '../../engines/typography/exportEngine'
import type { FontCategory } from '../../types/captions'
import { TypographyToolbar } from './TypographyToolbar'
import { TypographyCanvas } from './TypographyCanvas'
import { TextLayerEditor } from './TextLayerEditor'
import { TemplatePanel } from './TemplatePanel'
import { MediaPanel } from './MediaPanel'
import { AudioPanel } from './AudioPanel'
import { VoicePanel } from './VoicePanel'
import { TimelineEditor } from './TimelineEditor'
import { PropertiesPanel } from './PropertiesPanel'
import { EffectsPanel } from './EffectsPanel'
import { AnimationPanel } from './AnimationPanel'
import { ProjectManagerModal } from './ProjectManagerModal'
import { ExportModal } from './ExportModal'

interface TypographyStudioProps {
  onBack: () => void
}

type LeftTab =
  | 'text'
  | 'fonts'
  | 'templates'
  | 'effects'
  | 'animations'
  | 'backgrounds'
  | 'shapes'
  | 'media'
  | 'audio'
  | 'voice'

type RightTab = 'properties' | 'effects' | 'animation'

const LOCAL_DRAFT_KEY = 'sig_studio_typography_active_draft_v1'

const ASPECT_PRESETS: Record<Exclude<AspectRatioPreset, 'custom'>, { w: number; h: number }> = {
  '9:16': { w: 1080, h: 1920 },
  '16:9': { w: 1920, h: 1080 },
  '1:1': { w: 1080, h: 1080 },
  '4:5': { w: 1080, h: 1350 },
}

function createInitialProject(): TypographyProject {
  const now = Date.now()
  const headline: TextLayer = {
    id: `layer-title-${now}`,
    name: 'Main Headline',
    kind: 'text',
    role: 'heading',
    visible: true,
    locked: false,
    x: 50,
    y: 45,
    width: 84,
    height: 30,
    rotation: 0,
    opacity: 1,
    scale: 1,
    startTime: 0,
    endTime: 6,
    zIndex: 2,
    text: 'SIGNATURE STUDIO',
    fontFamily: "'Montserrat', sans-serif",
    fontSize: 92,
    fontWeight: 900,
    italic: false,
    underline: false,
    textCase: 'uppercase',
    textAlign: 'center',
    letterSpacing: 3,
    wordSpacing: 0,
    lineHeight: 1.15,
    fill: {
      type: 'linearGradient',
      color: '#FFFFFF',
      angle: 110,
      stops: [
        { offset: 0, color: '#FFFFFF' },
        { offset: 0.6, color: '#00E5FF' },
        { offset: 1, color: '#22FF88' },
      ],
    },
    effects: {
      ...DEFAULT_TEXT_EFFECTS,
      outerGlowEnabled: true,
      outerGlowColor: '#00E5FF',
      outerGlowBlur: 18,
    },
    animation: {
      ...DEFAULT_LAYER_ANIMATION,
      entrance: 'popIn',
      entranceDuration: 0.75,
      granularity: 'word',
      wordStaggerDelay: 0.12,
    },
    keyframes: [],
  }

  const subtitle: TextLayer = {
    id: `layer-sub-${now}`,
    name: 'Subtitle Tagline',
    kind: 'text',
    role: 'subtitle',
    visible: true,
    locked: false,
    x: 50,
    y: 60,
    width: 78,
    height: 20,
    rotation: 0,
    opacity: 0.92,
    scale: 1,
    startTime: 0.5,
    endTime: 6,
    zIndex: 1,
    text: 'Create. Caption. Inspire.',
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    fontSize: 44,
    fontWeight: 700,
    italic: false,
    underline: false,
    textCase: 'none',
    textAlign: 'center',
    letterSpacing: 2,
    wordSpacing: 0,
    lineHeight: 1.25,
    fill: {
      type: 'solid',
      color: '#E2E8F0',
      angle: 135,
      stops: [
        { offset: 0, color: '#E2E8F0' },
        { offset: 1, color: '#00E5FF' },
      ],
    },
    effects: { ...DEFAULT_TEXT_EFFECTS },
    animation: {
      ...DEFAULT_LAYER_ANIMATION,
      entrance: 'slideUp',
      entranceDuration: 0.65,
    },
    keyframes: [],
  }

  return {
    schemaVersion: 1,
    id: `proj-${now}`,
    name: 'Untitled Typography',
    createdAt: now,
    updatedAt: now,
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
    fps: 30,
    duration: 6,
    background: { ...DEFAULT_BACKGROUND },
    visualEffects: { ...DEFAULT_SCENE_VFX },
    layers: [subtitle, headline],
    audioTracks: [],
  }
}

function loadSavedDraftProject(): TypographyProject {
  if (typeof window === 'undefined') return createInitialProject()
  try {
    const raw = localStorage.getItem(LOCAL_DRAFT_KEY)
    if (!raw) return createInitialProject()
    const parsed = JSON.parse(raw) as TypographyProject
    if (parsed && parsed.schemaVersion === 1 && Array.isArray(parsed.layers)) {
      const safeAudio = (parsed.audioTracks || []).filter((t) => !t.src.startsWith('blob:'))
      return { ...parsed, audioTracks: safeAudio }
    }
  } catch {
    // Fallback to clean project
  }
  return createInitialProject()
}

export const TypographyStudio: React.FC<TypographyStudioProps> = ({ onBack }) => {
  const [history, setHistory] = useState<{
    past: TypographyProject[]
    present: TypographyProject
    future: TypographyProject[]
  }>(() => ({
    past: [],
    present: loadSavedDraftProject(),
    future: [],
  }))

  const project = history.present
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    () => project.layers[project.layers.length - 1]?.id ?? null
  )
  const [selectedAudioId, setSelectedAudioId] = useState<string | null>(null)
  const [leftTab, setLeftTab] = useState<LeftTab>('templates')
  const [rightTab, setRightTab] = useState<RightTab>('properties')
  const [fontCategory, setFontCategory] = useState<FontCategory>('all')
  const [fontQuery, setFontQuery] = useState('')
  const [fontVersion, setFontVersion] = useState(0)
  const [fontUploadError, setFontUploadError] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isPreviewOnly, setIsPreviewOnly] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved'>('idle')
  const [showProjectsModal, setShowProjectsModal] = useState(false)
  const [showSettingsModal, setShowSettingsModal] = useState(false)
  const [showExportModal, setShowExportModal] = useState(false)
  const [isMixingWav, setIsMixingWav] = useState(false)

  const currentTimeRef = useRef<number>(0.8)
  const mediaElementsRef = useRef<MediaElementLookup>(new Map())
  const audioEngineRef = useRef<MultiTrackAudioEngine>(new MultiTrackAudioEngine())
  const fontFileInputRef = useRef<HTMLInputElement>(null)

  // Clean up Web Audio resources on unmount
  useEffect(() => {
    const engine = audioEngineRef.current
    return () => {
      void engine.dispose()
    }
  }, [])

  // Sync multi-track audio playback with play/pause state
  useEffect(() => {
    if (isPlaying) {
      void audioEngineRef.current.playFrom(project.audioTracks, currentTimeRef.current)
    } else {
      audioEngineRef.current.stop()
    }
  }, [isPlaying, project.audioTracks])

  const commitProject = useCallback(
    (updater: (prev: TypographyProject) => TypographyProject) => {
      setHistory((h) => {
        const next = { ...updater(h.present), updatedAt: Date.now() }
        const past = [...h.past.slice(-39), h.present]
        return { past, present: next, future: [] }
      })
      setSaveStatus('idle')
    },
    []
  )

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (!h.past.length) return h
      const previous = h.past[h.past.length - 1]
      return {
        past: h.past.slice(0, -1),
        present: previous,
        future: [h.present, ...h.future.slice(0, 39)],
      }
    })
  }, [])

  const handleRedo = useCallback(() => {
    setHistory((h) => {
      if (!h.future.length) return h
      const next = h.future[0]
      return {
        past: [...h.past.slice(-39), h.present],
        present: next,
        future: h.future.slice(1),
      }
    })
  }, [])

  const handleSaveProject = useCallback(() => {
    try {
      localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(project))
    } catch {
      // Ignore quota fallback
    }
    void saveProjectToDb(project).then(() => setSaveStatus('saved'))
  }, [project])

  // Auto-save smoothly to both quick draft & IndexedDB
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(project))
      } catch {
        // Ignore storage limits
      }
      void saveProjectToDb(project).then(() => setSaveStatus('saved'))
    }, 900)
    return () => window.clearTimeout(id)
  }, [project])

  // Keyboard shortcuts (Ctrl+Z, Ctrl+Y, Ctrl+S, Space, Delete/Backspace)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) handleRedo()
        else handleUndo()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        handleRedo()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        handleSaveProject()
      } else if (e.code === 'Space') {
        e.preventDefault()
        setIsPlaying((p) => !p)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayerId) {
        const target = project.layers.find((l) => l.id === selectedLayerId)
        if (target && !target.locked) {
          e.preventDefault()
          commitProject((p) => ({
            ...p,
            layers: p.layers.filter((l) => l.id !== selectedLayerId),
          }))
          setSelectedLayerId(null)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleUndo, handleRedo, handleSaveProject, selectedLayerId, project.layers, commitProject])

  const selectedLayer = useMemo(
    () => project.layers.find((l) => l.id === selectedLayerId) ?? null,
    [project.layers, selectedLayerId]
  )

  const selectedTextLayer = selectedLayer?.kind === 'text' ? selectedLayer : null

  const filteredFonts = useMemo(() => {
    void fontVersion
    return filterStudioFonts(fontCategory, fontQuery)
  }, [fontCategory, fontQuery, fontVersion])

  const updateLayerById = useCallback(
    (layerId: string, updater: (prev: StudioLayer) => StudioLayer) => {
      commitProject((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => (l.id === layerId ? updater(l) : l)),
      }))
    },
    [commitProject]
  )

  const handleSeek = useCallback(
    (t: number) => {
      currentTimeRef.current = t
      if (isPlaying) {
        void audioEngineRef.current.playFrom(project.audioTracks, t)
      }
    },
    [isPlaying, project.audioTracks]
  )

  const handleCreateNewProject = () => {
    setIsPlaying(false)
    audioEngineRef.current.stop()
    const fresh = createInitialProject()
    setHistory({ past: [], present: fresh, future: [] })
    setSelectedLayerId(fresh.layers[fresh.layers.length - 1]?.id ?? null)
    setSelectedAudioId(null)
    currentTimeRef.current = 0.8
    void saveProjectToDb(fresh)
  }

  const handleLoadProject = (loaded: TypographyProject) => {
    setIsPlaying(false)
    audioEngineRef.current.stop()
    setHistory({ past: [], present: loaded, future: [] })
    setSelectedLayerId(loaded.layers[loaded.layers.length - 1]?.id ?? null)
    setSelectedAudioId(null)
    currentTimeRef.current = 0
  }

  const handleDuplicateLayer = (id: string) => {
    const orig = project.layers.find((l) => l.id === id)
    if (!orig) return
    const copy = {
      ...(JSON.parse(JSON.stringify(orig)) as StudioLayer),
      id: `layer-${Date.now()}`,
      name: `${orig.name} Copy`,
      x: Math.min(90, orig.x + 3),
      y: Math.min(90, orig.y + 4),
      zIndex: project.layers.length + 1,
    }
    commitProject((p) => ({ ...p, layers: [...p.layers, copy] }))
    setSelectedLayerId(copy.id)
  }

  const handleDeleteLayer = (id: string) => {
    commitProject((p) => ({
      ...p,
      layers: p.layers.filter((l) => l.id !== id),
    }))
    if (selectedLayerId === id) setSelectedLayerId(null)
  }

  const handleSplitLayer = (id: string, splitTime: number) => {
    const target = project.layers.find((l) => l.id === id)
    if (!target || target.locked) return
    if (splitTime <= target.startTime + 0.15 || splitTime >= target.endTime - 0.15) return

    const splitLocal = splitTime - target.startTime
    const leftKfs = target.keyframes.filter((k) => k.time <= splitLocal)
    const rightKfs = target.keyframes
      .filter((k) => k.time >= splitLocal)
      .map((k) => ({ ...k, id: `${k.id}-r`, time: Number((k.time - splitLocal).toFixed(2)) }))

    const rightClone = {
      ...(JSON.parse(JSON.stringify(target)) as StudioLayer),
      id: `layer-${Date.now()}`,
      name: `${target.name} (2)`,
      startTime: Number(splitTime.toFixed(2)),
      keyframes: rightKfs,
      zIndex: target.zIndex + 1,
    }

    commitProject((prev) => ({
      ...prev,
      layers: [
        ...prev.layers.map((l) =>
          l.id === id
            ? ({ ...l, endTime: Number(splitTime.toFixed(2)), keyframes: leftKfs } as StudioLayer)
            : l
        ),
        rightClone,
      ],
    }))
    setSelectedLayerId(rightClone.id)
  }

  // Audio Handlers
  const handleImportAudioFile = async (file: File, role: AudioTrackRole) => {
    const { clip } = await audioEngineRef.current.createClipFromBlob(
      file,
      file.name.replace(/\.[^.]+$/, ''),
      role,
      currentTimeRef.current
    )
    commitProject((prev) => {
      const clipEnd = clip.startTime + (clip.trimEnd - clip.trimStart)
      return {
        ...prev,
        duration: Math.max(prev.duration, Math.min(120, Math.ceil(clipEnd))),
        audioTracks: [...prev.audioTracks, clip],
      }
    })
    setSelectedAudioId(clip.id)
  }

  const handleAddRecordedVoice = async (
    blob: Blob,
    name: string,
    startTime: number
  ): Promise<AudioTrackClip | null> => {
    const { clip } = await audioEngineRef.current.createClipFromBlob(blob, name, 'voice', startTime)
    commitProject((prev) => {
      const clipEnd = clip.startTime + (clip.trimEnd - clip.trimStart)
      return {
        ...prev,
        duration: Math.max(prev.duration, Math.min(120, Math.ceil(clipEnd))),
        audioTracks: [...prev.audioTracks, clip],
      }
    })
    setSelectedAudioId(clip.id)
    return clip
  }

  const handleUpdateAudioTrack = (id: string, patch: Partial<AudioTrackClip>) => {
    commitProject((prev) => ({
      ...prev,
      audioTracks: prev.audioTracks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }))
  }

  const handleSplitAudioTrack = (id: string, splitTime: number) => {
    const target = project.audioTracks.find((t) => t.id === id)
    if (!target || target.locked) return
    const split = splitAudioClipAtTime(target, splitTime)
    if (!split) return
    const [left, right] = split
    commitProject((prev) => ({
      ...prev,
      audioTracks: prev.audioTracks.flatMap((t) => (t.id === id ? [left, right] : [t])),
    }))
    setSelectedAudioId(right.id)
  }

  const handleDeleteAudioTrack = (id: string) => {
    commitProject((prev) => ({
      ...prev,
      audioTracks: prev.audioTracks.filter((t) => t.id !== id),
    }))
    if (selectedAudioId === id) setSelectedAudioId(null)
  }

  const handleDownloadWavMix = async () => {
    if (!project.audioTracks.length) return
    setIsMixingWav(true)
    try {
      const mixed = await audioEngineRef.current.mixTracksToAudioBuffer(
        project.audioTracks,
        project.duration
      )
      if (!mixed) return
      const wavBlob = encodeAudioBufferToWavBlob(mixed)
      const url = URL.createObjectURL(wavBlob)
      const a = document.createElement('a')
      const slug = project.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'typography'
      a.href = url
      a.download = `${slug}-signaturestudio.wav`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } finally {
      setIsMixingWav(false)
    }
  }

  // Voice-Synced Typography Handlers
  const handleSyncTextToAudio = async (textLayerId: string, audioClipId: string) => {
    const textLayer = project.layers.find(
      (l): l is TextLayer => l.id === textLayerId && l.kind === 'text'
    )
    const audioClip = project.audioTracks.find((a) => a.id === audioClipId)
    if (!textLayer || !audioClip) return

    let buffer = audioEngineRef.current.getCachedBuffer(audioClip.src)
    if (!buffer) {
      const decoded = await audioEngineRef.current.decodeFromUrl(audioClip.src)
      buffer = decoded.buffer
    }

    const timestamps = alignWordsToAudioOnsets(
      textLayer.text,
      buffer,
      audioClip.trimStart,
      audioClip.trimEnd
    )
    const clipDur = Math.max(0.4, audioClip.trimEnd - audioClip.trimStart)

    updateLayerById(textLayerId, (prev) =>
      prev.kind === 'text'
        ? {
            ...prev,
            startTime: audioClip.startTime,
            endTime: Number(Math.min(project.duration, audioClip.startTime + clipDur).toFixed(2)),
            wordTimestamps: timestamps,
            animation: {
              ...prev.animation,
              karaoke: { ...prev.animation.karaoke, enabled: true },
            },
          }
        : prev
    )
  }

  const handleEstimateTextTiming = (textLayerId: string) => {
    const textLayer = project.layers.find(
      (l): l is TextLayer => l.id === textLayerId && l.kind === 'text'
    )
    if (!textLayer) return
    const dur = Math.max(0.4, textLayer.endTime - textLayer.startTime)
    const timestamps = estimateWordTimestamps(textLayer.text, dur, 0)
    updateLayerById(textLayerId, (prev) =>
      prev.kind === 'text'
        ? {
            ...prev,
            wordTimestamps: timestamps,
            animation: {
              ...prev.animation,
              karaoke: { ...prev.animation.karaoke, enabled: true },
            },
          }
        : prev
    )
  }

  const handleUpdateWordTimestamps = (textLayerId: string, timestamps: WordTimestamp[]) => {
    updateLayerById(textLayerId, (prev) =>
      prev.kind === 'text' ? { ...prev, wordTimestamps: timestamps } : prev
    )
  }

  const applyFontToActiveText = (fontValue: string) => {
    const targetText =
      selectedTextLayer ??
      project.layers.find((l): l is TextLayer => l.kind === 'text') ??
      null
    if (!targetText) return
    void ensureFontLoaded(fontValue, targetText.fontWeight, targetText.italic)
    setSelectedLayerId(targetText.id)
    updateLayerById(targetText.id, (prev) =>
      prev.kind === 'text' ? { ...prev, fontFamily: fontValue } : prev
    )
  }

  const handleAddTextLayer = (role: TextRole) => {
    const maxZ = project.layers.reduce((m, l) => Math.max(m, l.zIndex), 0)
    const id = `text-${Date.now()}`
    const size = role === 'heading' ? 96 : role === 'subtitle' ? 58 : 42
    const label =
      role === 'heading' ? 'Heading' : role === 'subtitle' ? 'Subtitle' : 'Paragraph'

    const newLayer: TextLayer = {
      id,
      name: `${label} ${project.layers.length + 1}`,
      kind: 'text',
      role,
      visible: true,
      locked: false,
      x: 50,
      y: role === 'heading' ? 35 : role === 'subtitle' ? 55 : 68,
      width: 82,
      height: 24,
      rotation: 0,
      opacity: 1,
      scale: 1,
      startTime: 0,
      endTime: project.duration,
      zIndex: maxZ + 1,
      text:
        role === 'heading'
          ? 'YOUR HEADLINE'
          : role === 'subtitle'
            ? 'Stylish Subtitle Here'
            : 'Write your message in English, Gujarati or Hindi.',
      fontFamily: STUDIO_FONTS[0]?.value || "'Montserrat', sans-serif",
      fontSize: size,
      fontWeight: role === 'heading' ? 900 : 700,
      italic: false,
      underline: false,
      textCase: role === 'heading' ? 'uppercase' : 'none',
      textAlign: 'center',
      letterSpacing: role === 'heading' ? 2 : 0,
      wordSpacing: 0,
      lineHeight: 1.22,
      fill: {
        type: 'solid',
        color: '#FFFFFF',
        angle: 135,
        stops: [
          { offset: 0, color: '#FFFFFF' },
          { offset: 1, color: '#00E5FF' },
        ],
      },
      effects: { ...DEFAULT_TEXT_EFFECTS },
      animation: { ...DEFAULT_LAYER_ANIMATION },
      keyframes: [],
    }
    commitProject((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }))
    setSelectedLayerId(id)
    setRightTab('properties')
  }

  const handleAddShape = (shapeType: ShapeType) => {
    const maxZ = project.layers.reduce((m, l) => Math.max(m, l.zIndex), 0)
    const id = `shape-${Date.now()}`
    const shape: ShapeLayer = {
      id,
      name: `Shape (${shapeType})`,
      kind: 'shape',
      shapeType,
      visible: true,
      locked: false,
      x: 50,
      y: 50,
      width: shapeType === 'line' ? 50 : 28,
      height: shapeType === 'line' ? 1 : 16,
      rotation: 0,
      opacity: 0.9,
      scale: 1,
      startTime: 0,
      endTime: project.duration,
      zIndex: maxZ + 1,
      fill: {
        type: 'linearGradient',
        color: '#00E5FF',
        angle: 135,
        stops: [
          { offset: 0, color: '#00E5FF' },
          { offset: 1, color: '#8B5CF6' },
        ],
      },
      strokeColor: '#FFFFFF',
      strokeWidth: 0,
      borderRadius: 18,
      glowBlur: 12,
      glowColor: '#00E5FF',
      animation: { ...DEFAULT_LAYER_ANIMATION, entrance: 'zoomIn' },
      keyframes: [],
    }
    commitProject((prev) => ({ ...prev, layers: [...prev.layers, shape] }))
    setSelectedLayerId(id)
  }

  const handleAddMediaLayer = (file: File, kind: 'image' | 'video') => {
    const url = URL.createObjectURL(file)
    const maxZ = project.layers.reduce((m, l) => Math.max(m, l.zIndex), 0)
    const id = `${kind}-${Date.now()}`
    commitProject((prev) => ({
      ...prev,
      layers: [
        ...prev.layers,
        {
          id,
          name: file.name.slice(0, 22),
          kind,
          visible: true,
          locked: false,
          x: 50,
          y: 50,
          width: 48,
          height: 36,
          rotation: 0,
          opacity: 1,
          scale: 1,
          startTime: 0,
          endTime: prev.duration,
          zIndex: maxZ + 1,
          src: url,
          fileName: file.name,
          fit: 'contain',
          borderRadius: 16,
          mediaOffset: 0,
          animation: { ...DEFAULT_LAYER_ANIMATION, entrance: 'fadeIn' },
          keyframes: [],
        },
      ],
    }))
    setSelectedLayerId(id)
  }

  const handleApplyPreset = (preset: TypographyPreset, applyBg: boolean) => {
    void ensureFontLoaded(preset.fontFamily, preset.fontWeight, preset.italic)
    commitProject((prev) => {
      const targetId =
        selectedLayerId && prev.layers.some((l) => l.id === selectedLayerId && l.kind === 'text')
          ? selectedLayerId
          : prev.layers.find((l) => l.kind === 'text')?.id

      const nextBg = applyBg
        ? (JSON.parse(JSON.stringify(preset.recommendedBg)) as BackgroundConfig)
        : prev.background

      if (!targetId) {
        const created: TextLayer = {
          id: `text-${Date.now()}`,
          name: preset.name,
          kind: 'text',
          role: 'heading',
          visible: true,
          locked: false,
          x: 50,
          y: 50,
          width: 84,
          height: 30,
          rotation: 0,
          opacity: 1,
          scale: 1,
          startTime: 0,
          endTime: prev.duration,
          zIndex: prev.layers.length + 1,
          text: preset.sampleText,
          fontFamily: preset.fontFamily,
          fontSize: preset.fontSize,
          fontWeight: preset.fontWeight,
          italic: preset.italic,
          underline: preset.underline,
          textCase: preset.textCase,
          textAlign: 'center',
          letterSpacing: preset.letterSpacing,
          wordSpacing: 0,
          lineHeight: preset.lineHeight,
          fill: JSON.parse(JSON.stringify(preset.fill)),
          effects: JSON.parse(JSON.stringify(preset.effects)),
          animation: JSON.parse(JSON.stringify(preset.animation)),
          keyframes: [],
        }
        setSelectedLayerId(created.id)
        return { ...prev, background: nextBg, layers: [...prev.layers, created] }
      }

      return {
        ...prev,
        background: nextBg,
        layers: prev.layers.map((l) =>
          l.id === targetId && l.kind === 'text'
            ? {
                ...l,
                fontFamily: preset.fontFamily,
                fontSize: preset.fontSize,
                fontWeight: preset.fontWeight,
                italic: preset.italic,
                underline: preset.underline,
                textCase: preset.textCase,
                letterSpacing: preset.letterSpacing,
                lineHeight: preset.lineHeight,
                fill: JSON.parse(JSON.stringify(preset.fill)),
                effects: JSON.parse(JSON.stringify(preset.effects)),
                animation: JSON.parse(JSON.stringify(preset.animation)),
              }
            : l
        ),
      }
    })
  }

  const handleApplySceneTemplate = (template: SceneTemplate) => {
    for (const layer of template.layers) {
      if (layer.kind === 'text') {
        void ensureFontLoaded(layer.fontFamily, layer.fontWeight, layer.italic)
      }
    }
    const built = instantiateSceneTemplate(template)
    commitProject((prev) => ({
      ...prev,
      duration: Math.max(prev.duration, built.duration),
      background: built.background,
      visualEffects: built.visualEffects,
      layers: built.layers,
    }))
    const firstText = built.layers.find((l) => l.kind === 'text') ?? built.layers[0]
    setSelectedLayerId(firstText?.id ?? null)
    currentTimeRef.current = 0
  }

  const LEFT_NAV: Array<{ id: LeftTab; label: string; Icon: typeof Type }> = [
    { id: 'text', label: 'Text', Icon: Type },
    { id: 'fonts', label: 'Fonts', Icon: Sliders },
    { id: 'templates', label: 'Presets', Icon: LayoutTemplate },
    { id: 'effects', label: 'Effects', Icon: Sparkles },
    { id: 'animations', label: 'Motion', Icon: Wand2 },
    { id: 'backgrounds', label: 'BG', Icon: Palette },
    { id: 'shapes', label: 'Shapes', Icon: Shapes },
    { id: 'media', label: 'Media', Icon: ImageIcon },
    { id: 'audio', label: 'Audio', Icon: Music },
    { id: 'voice', label: 'Voice', Icon: Mic },
  ]

  return (
    <div className="flex min-h-[calc(100dvh-61px)] flex-col bg-[#070B0F] text-white">
      <TypographyToolbar
        projectName={project.name}
        onChangeProjectName={(name) => commitProject((p) => ({ ...p, name }))}
        onBack={onBack}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSaveProject={handleSaveProject}
        saveStatus={saveStatus}
        isPreviewOnly={isPreviewOnly}
        onTogglePreviewOnly={() => setIsPreviewOnly((v) => !v)}
        onOpenProjects={() => setShowProjectsModal(true)}
        onOpenExport={() => setShowExportModal(true)}
        onOpenSettings={() => setShowSettingsModal(true)}
      />

      {/* Main 3-Column Pro Workspace */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        {/* LEFT SIDEBAR: Tool Rail + Active Drawer */}
        {!isPreviewOnly && (
          <aside className="flex flex-col border-b border-slate-800/90 bg-[#0B1015] lg:col-span-3 lg:flex-row lg:border-b-0 lg:border-r">
            {/* Icon Rail */}
            <div className="flex gap-1 overflow-x-auto border-b border-slate-800/80 bg-[#080C10] p-1.5 lg:w-16 lg:flex-col lg:border-b-0 lg:border-r">
              {LEFT_NAV.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLeftTab(id)}
                  className={`flex shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-2 text-[10px] font-semibold transition lg:px-1 ${
                    leftTab === id
                      ? 'bg-cyan-500/15 text-cyan-300'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Panel Body */}
            <div className="max-h-[42vh] flex-1 overflow-y-auto p-3 lg:max-h-[calc(100dvh-280px)]">
              {leftTab === 'text' && (
                <TextLayerEditor
                  layers={project.layers}
                  selectedLayerId={selectedLayerId}
                  onSelectLayer={setSelectedLayerId}
                  onAddTextLayer={handleAddTextLayer}
                  onDuplicateLayer={handleDuplicateLayer}
                  onDeleteLayer={handleDeleteLayer}
                  onToggleLock={(id) =>
                    updateLayerById(id, (l) => ({ ...l, locked: !l.locked }))
                  }
                  onToggleVisible={(id) =>
                    updateLayerById(id, (l) => ({ ...l, visible: !l.visible }))
                  }
                  onRenameLayer={(id, name) => updateLayerById(id, (l) => ({ ...l, name }))}
                  onReorderLayer={(id, dir) => {
                    commitProject((prev) => {
                      const sorted = [...prev.layers].sort((a, b) => a.zIndex - b.zIndex)
                      const idx = sorted.findIndex((l) => l.id === id)
                      if (idx === -1) return prev
                      const swapIdx = dir === 'up' ? idx + 1 : idx - 1
                      if (swapIdx < 0 || swapIdx >= sorted.length) return prev
                      const temp = sorted[idx]
                      sorted[idx] = sorted[swapIdx]
                      sorted[swapIdx] = temp
                      return {
                        ...prev,
                        layers: sorted.map((l, i) => ({ ...l, zIndex: i + 1 })),
                      }
                    })
                  }}
                />
              )}

              {leftTab === 'fonts' && (
                <div className="space-y-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => fontFileInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-cyan-500/50 bg-cyan-500/10 py-2 text-[11px] font-bold text-cyan-200 transition hover:bg-cyan-500/20"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload Font (.TTF / .OTF / .WOFF2)
                  </button>
                  <input
                    ref={fontFileInputRef}
                    type="file"
                    accept=".ttf,.otf,.woff,.woff2"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (!file) return
                      setFontUploadError(null)
                      try {
                        const uploaded = await uploadCustomFontFile(file)
                        setFontVersion((v) => v + 1)
                        applyFontToActiveText(uploaded.value)
                      } catch {
                        setFontUploadError('Invalid or unsupported font file.')
                      }
                    }}
                  />
                  {fontUploadError && (
                    <p className="text-[11px] font-semibold text-red-400">{fontUploadError}</p>
                  )}

                  <input
                    type="text"
                    value={fontQuery}
                    onChange={(e) => setFontQuery(e.target.value)}
                    placeholder="Search Gujarati, Hindi, English fonts..."
                    className="w-full rounded-lg border border-slate-800 bg-[#0A0F14] px-2.5 py-1.5 text-white outline-none focus:border-cyan-400"
                  />
                  <div className="flex flex-wrap gap-1">
                    {(['all', 'gujarati', 'hindi', 'stylish', 'english'] as FontCategory[]).map(
                      (c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setFontCategory(c)}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                            fontCategory === c
                              ? 'bg-cyan-400 text-slate-950'
                              : 'border border-slate-800 bg-[#0E141B] text-slate-400 hover:text-white'
                          }`}
                        >
                          {c}
                        </button>
                      )
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {filteredFonts.map((f) => {
                      const active = selectedTextLayer?.fontFamily === f.value
                      return (
                        <button
                          key={`${f.label}-${f.tag}`}
                          type="button"
                          onClick={() => applyFontToActiveText(f.value)}
                          className={`rounded-xl border px-3 py-2 text-left transition ${
                            active
                              ? 'border-cyan-400 bg-cyan-500/10'
                              : 'border-slate-800 bg-[#0D131A] hover:border-slate-700'
                          }`}
                        >
                          <span
                            className="block truncate text-base font-bold text-white"
                            style={{ fontFamily: f.value }}
                          >
                            {f.sample}
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            {f.label} · {f.tag}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {leftTab === 'templates' && (
                <TemplatePanel
                  selectedTextLayer={selectedTextLayer}
                  currentBackground={project.background}
                  onApplyPreset={handleApplyPreset}
                  onApplySceneTemplate={handleApplySceneTemplate}
                />
              )}

              {leftTab === 'effects' && (
                <EffectsPanel
                  selectedTextLayer={selectedTextLayer}
                  sceneVfx={project.visualEffects}
                  onUpdateTextEffects={(patch: Partial<TextEffectsConfig>) => {
                    if (!selectedTextLayer) return
                    updateLayerById(selectedTextLayer.id, (prev) =>
                      prev.kind === 'text'
                        ? { ...prev, effects: { ...prev.effects, ...patch } }
                        : prev
                    )
                  }}
                  onUpdateSceneVfx={(patch: Partial<SceneVisualEffects>) =>
                    commitProject((prev) => ({
                      ...prev,
                      visualEffects: { ...prev.visualEffects, ...patch },
                    }))
                  }
                />
              )}

              {leftTab === 'animations' && (
                <AnimationPanel
                  layer={selectedLayer}
                  currentTime={currentTimeRef.current}
                  onUpdateAnimation={(patch: Partial<LayerAnimationConfig>) => {
                    if (!selectedLayer) return
                    updateLayerById(selectedLayer.id, (prev) => ({
                      ...prev,
                      animation: { ...prev.animation, ...patch },
                    }))
                  }}
                  onUpdateKeyframes={(keyframes: KeyframePoint[]) => {
                    if (!selectedLayer) return
                    updateLayerById(selectedLayer.id, (prev) => ({ ...prev, keyframes }))
                  }}
                />
              )}

              {(leftTab === 'backgrounds' || leftTab === 'shapes' || leftTab === 'media') && (
                <MediaPanel
                  mode={leftTab}
                  background={project.background}
                  onUpdateBackground={(patch) =>
                    commitProject((prev) => ({
                      ...prev,
                      background: { ...prev.background, ...patch },
                    }))
                  }
                  onAddShape={handleAddShape}
                  onAddMediaLayer={handleAddMediaLayer}
                />
              )}

              {leftTab === 'audio' && (
                <AudioPanel
                  audioTracks={project.audioTracks}
                  selectedAudioId={selectedAudioId}
                  currentTime={currentTimeRef.current}
                  projectDuration={project.duration}
                  onSelectAudio={setSelectedAudioId}
                  onImportAudioFile={handleImportAudioFile}
                  onUpdateAudioTrack={handleUpdateAudioTrack}
                  onSplitAudioTrack={handleSplitAudioTrack}
                  onDeleteAudioTrack={handleDeleteAudioTrack}
                  onDownloadWavMix={handleDownloadWavMix}
                  isMixingWav={isMixingWav}
                />
              )}

              {leftTab === 'voice' && (
                <VoicePanel
                  selectedTextLayer={selectedTextLayer}
                  audioTracks={project.audioTracks}
                  currentTime={currentTimeRef.current}
                  onAddRecordedVoice={handleAddRecordedVoice}
                  onSyncTextToAudio={handleSyncTextToAudio}
                  onEstimateTextTiming={handleEstimateTextTiming}
                  onUpdateWordTimestamps={handleUpdateWordTimestamps}
                />
              )}
            </div>
          </aside>
        )}

        {/* CENTER: Interactive Canvas Viewport */}
        <section className={isPreviewOnly ? 'lg:col-span-12' : 'lg:col-span-6'}>
          <TypographyCanvas
            project={project}
            selectedLayerId={selectedLayerId}
            onSelectLayer={setSelectedLayerId}
            onUpdateLayerTransform={(id, patch) =>
              updateLayerById(id, (prev) => ({ ...prev, ...patch }) as StudioLayer)
            }
            currentTimeRef={currentTimeRef}
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            onSeek={handleSeek}
            isPreviewOnly={isPreviewOnly}
            mediaElementsRef={mediaElementsRef}
          />
        </section>

        {/* RIGHT SIDEBAR: Inspector */}
        {!isPreviewOnly && (
          <aside className="flex flex-col border-t border-slate-800/90 bg-[#0B1015] lg:col-span-3 lg:border-l lg:border-t-0">
            <div className="grid grid-cols-3 border-b border-slate-800/80 p-1.5 text-[11px] font-bold">
              {(
                [
                  { id: 'properties', label: 'Properties' },
                  { id: 'effects', label: 'Effects' },
                  { id: 'animation', label: 'Motion' },
                ] as Array<{ id: RightTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRightTab(tab.id)}
                  className={`rounded-lg py-1.5 transition ${
                    rightTab === tab.id
                      ? 'bg-[#141D26] text-cyan-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="max-h-[48vh] flex-1 overflow-y-auto p-3 lg:max-h-[calc(100dvh-280px)]">
              {rightTab === 'properties' && (
                <PropertiesPanel
                  layer={selectedLayer}
                  projectDuration={project.duration}
                  onUpdateLayer={updateLayerById}
                  onDuplicateLayer={handleDuplicateLayer}
                  onDeleteLayer={handleDeleteLayer}
                />
              )}

              {rightTab === 'effects' && (
                <EffectsPanel
                  selectedTextLayer={selectedTextLayer}
                  sceneVfx={project.visualEffects}
                  onUpdateTextEffects={(patch) => {
                    if (!selectedTextLayer) return
                    updateLayerById(selectedTextLayer.id, (prev) =>
                      prev.kind === 'text'
                        ? { ...prev, effects: { ...prev.effects, ...patch } }
                        : prev
                    )
                  }}
                  onUpdateSceneVfx={(patch) =>
                    commitProject((prev) => ({
                      ...prev,
                      visualEffects: { ...prev.visualEffects, ...patch },
                    }))
                  }
                />
              )}

              {rightTab === 'animation' && (
                <AnimationPanel
                  layer={selectedLayer}
                  currentTime={currentTimeRef.current}
                  onUpdateAnimation={(patch) => {
                    if (!selectedLayer) return
                    updateLayerById(selectedLayer.id, (prev) => ({
                      ...prev,
                      animation: { ...prev.animation, ...patch },
                    }))
                  }}
                  onUpdateKeyframes={(keyframes) => {
                    if (!selectedLayer) return
                    updateLayerById(selectedLayer.id, (prev) => ({ ...prev, keyframes }))
                  }}
                />
              )}
            </div>
          </aside>
        )}
      </div>

      {/* BOTTOM: Professional Multi-Track Timeline */}
      {!isPreviewOnly && (
        <TimelineEditor
          project={project}
          selectedLayerId={selectedLayerId}
          selectedAudioId={selectedAudioId}
          currentTimeRef={currentTimeRef}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onSeek={handleSeek}
          onSelectLayer={setSelectedLayerId}
          onSelectAudio={setSelectedAudioId}
          onUpdateLayerTiming={(id, startTime, endTime) =>
            updateLayerById(id, (prev) => ({ ...prev, startTime, endTime }) as StudioLayer)
          }
          onSplitLayer={handleSplitLayer}
          onToggleLayerVisible={(id) =>
            updateLayerById(id, (l) => ({ ...l, visible: !l.visible }))
          }
          onToggleLayerLock={(id) => updateLayerById(id, (l) => ({ ...l, locked: !l.locked }))}
          onDeleteLayer={handleDeleteLayer}
          onUpdateAudioTiming={handleUpdateAudioTrack}
          onSplitAudio={handleSplitAudioTrack}
          onToggleAudioMute={(id) => {
            const target = project.audioTracks.find((a) => a.id === id)
            if (target) handleUpdateAudioTrack(id, { muted: !target.muted })
          }}
          onDeleteAudio={handleDeleteAudioTrack}
          onUpdateDuration={(duration) => commitProject((p) => ({ ...p, duration }))}
        />
      )}

      {/* IndexedDB Project Manager Modal */}
      <ProjectManagerModal
        isOpen={showProjectsModal}
        currentProject={project}
        onClose={() => setShowProjectsModal(false)}
        onCreateNewProject={handleCreateNewProject}
        onLoadProject={handleLoadProject}
      />

      {/* Pro Multi-Format Export Modal */}
      <ExportModal
        isOpen={showExportModal}
        project={project}
        currentTimeRef={currentTimeRef}
        audioEngineRef={audioEngineRef}
        mediaElementsRef={mediaElementsRef}
        onClose={() => setShowExportModal(false)}
        onPausePlayback={() => {
          setIsPlaying(false)
          audioEngineRef.current.stop()
        }}
      />

      {/* Canvas & Project Settings Modal */}
      {showSettingsModal && (
        <div
          onClick={() => setShowSettingsModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-800 bg-[#0D131A] p-5 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="inline-flex items-center gap-2 text-sm font-extrabold text-white">
                <Layers className="h-4 w-4 text-cyan-400" />
                Canvas &amp; Project Settings
              </h3>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="rounded p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <span className="mb-1.5 block text-[10px] font-bold uppercase text-slate-400">
                Aspect Ratio
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {(['9:16', '16:9', '1:1', '4:5'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() =>
                      commitProject((p) => ({
                        ...p,
                        aspectRatio: ratio,
                        width: ASPECT_PRESETS[ratio].w,
                        height: ASPECT_PRESETS[ratio].h,
                      }))
                    }
                    className={`rounded-lg border py-2 font-bold ${
                      project.aspectRatio === ratio
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-800 bg-[#0A0F14] text-slate-400'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="block text-[10px] font-bold uppercase text-slate-400">
                  Duration (sec)
                </span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  step={0.5}
                  value={project.duration}
                  onChange={(e) => {
                    const dur = Math.max(1, Math.min(120, parseFloat(e.target.value) || 6))
                    commitProject((p) => ({ ...p, duration: dur }))
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0A0F14] px-2.5 py-1.5 font-mono text-white"
                />
              </label>

              <label>
                <span className="block text-[10px] font-bold uppercase text-slate-400">
                  Frame Rate
                </span>
                <select id="select-TypographyStudio-1" aria-label="TypographyStudio option 1"
                  value={project.fps}
                  onChange={(e) =>
                    commitProject((p) => ({
                      ...p,
                      fps: parseInt(e.target.value, 10) as 24 | 30 | 60,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0A0F14] px-2.5 py-1.5 text-white"
                >
                  <option value={24}>24 FPS</option>
                  <option value={30}>30 FPS</option>
                  <option value={60}>60 FPS</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => {
                  handleCreateNewProject()
                  setShowSettingsModal(false)
                }}
                className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 font-bold text-red-300 hover:bg-red-500/20"
              >
                New Blank Project
              </button>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="rounded-lg bg-cyan-400 px-4 py-1.5 font-extrabold text-slate-950"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}