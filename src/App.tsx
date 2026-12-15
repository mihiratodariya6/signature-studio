import { useEffect, useState } from 'react'
import {
  Subtitles,
  Type,
  Clapperboard,
  Mic,
  Sparkles,
  AudioWaveform,
  Scissors,
  Film,
  Cpu,
  FolderKanban,
  Crown,
  Plus,
  Home,
  X,
  CheckCircle2,
  Smartphone,
  Download,
  ExternalLink,
} from 'lucide-react'
import { VideoWorkspace, type LocalMediaInfo } from './components/VideoWorkspace'
import { AutoCaptionStudio } from './components/AutoCaptionStudio'
import { KineticTypographyStudio } from './components/KineticTypographyStudio'
import { SignatureVoiceStudio } from './components/voiceStudio/SignatureVoiceStudio'
import { ScriptToVideoStudio } from './components/ScriptToVideoStudio'
import { VocalSeparationStudio } from './components/VocalSeparationStudio'
import { BackgroundChangeStudio } from './components/BackgroundChangeStudio'
import { SeoAndLegalHub } from './components/SeoAndLegalHub'
import { LegalPagesView, type InfoPageId } from './components/LegalPagesView'
import { hasFeatureAccess } from './config/featureAccess'
import { cloneFileIntoMemory } from './utils/audioExtract'
import { clearStudioDraft, loadDraftMedia } from './utils/draftStorage'

// Paste your Android APK / Play Store / GitHub Release download URL here whenever ready:
const APP_DOWNLOAD_URL = ''

type AppView =
  | 'dashboard'
  | 'captions'
  | 'kinetic'
  | 'script'
  | 'tts'
  | 'vocal-separation'
  | 'background-change'
  | InfoPageId

const PAGE_TITLES: Record<AppView, string> = {
  dashboard: 'Signature Studio — Free AI Auto Captions, Lyrics & Online Video Editor',
  kinetic: 'Kinetic Typography Studio — Signature Studio',
  script: 'Script to Video Studio — Signature Studio',
  tts: 'Signature Voice Studio — Signature Studio',
  captions: 'Auto Caption & Lyrics Studio — Signature Studio',
  'vocal-separation': 'AI Vocal & Instrumental Splitter — Signature Studio',
  'background-change': 'AI Video Background Changer — Signature Studio',
  guides: 'Creator Guides & Tutorials — Signature Studio',
  about: 'About Us — Signature Studio',
  'privacy-policy': 'Privacy Policy — Signature Studio',
  terms: 'Terms of Service — Signature Studio',
  disclaimer: 'Disclaimer — Signature Studio',
  contact: 'Contact Us — Signature Studio',
}

function getViewFromPathname(pathname: string): AppView {
  const clean = pathname.replace(/\/+$/, '') || '/'
  switch (clean) {
    case '/captions':
      return 'captions'
    case '/kinetic':
    case '/typography':
      return 'kinetic'
    case '/script':
      return 'script'
    case '/tts':
    case '/voice':
      return 'tts'
    case '/vocal-separation':
    case '/audio':
      return 'vocal-separation'
    case '/background-change':
    case '/bg-remove':
      return 'background-change'
    case '/guides':
      return 'guides'
    case '/about':
      return 'about'
    case '/privacy-policy':
      return 'privacy-policy'
    case '/terms':
      return 'terms'
    case '/disclaimer':
      return 'disclaimer'
    case '/contact':
      return 'contact'
    default:
      return 'dashboard'
  }
}

function getPathFromView(view: AppView): string {
  return view === 'dashboard' ? '/' : `/${view}`
}

interface ToolItem {
  id: string
  name: string
  desc: string
  icon: typeof Subtitles
  phase: string
  featured?: boolean
  statusText: string
}

const STUDIO_TOOLS: ToolItem[] = [
  {
    id: 'captions',
    name: 'Auto Captions',
    desc: 'Gujarati, Hindi & English word-by-word animated captions',
    icon: Subtitles,
    phase: 'Live · Phase 2',
    featured: true,
    statusText: 'Real Whisper AI caption engine with live animated preview, SRT & video export.',
  },
  {
    id: 'kinetic',
    name: 'Kinetic Typography',
    desc: 'Lyric videos, pop-up, zoom, bounce & typewriter text motion',
    icon: Type,
    phase: 'Live · Phase 3',
    featured: true,
    statusText: 'Browser canvas animated text & lyric video generator.',
  },
  {
    id: 'script',
    name: 'Script to Video',
    desc: 'Turn scripts into multi-scene animated videos with voiceover',
    icon: Clapperboard,
    phase: 'Live · Phase 3',
    featured: true,
    statusText: 'Scene splitter with custom backgrounds, animated text, and audio.',
  },
  {
    id: 'tts',
    name: 'Signature Voice Studio',
    desc: 'Multilingual AI Text-to-Speech for Gujarati, Hindi & English scripts',
    icon: Mic,
    phase: 'Live · Phase 3',
    featured: true,
    statusText: 'Modular multilingual TTS platform with verified voices, preview & downloads.',
  },
  {
    id: 'viral',
    name: 'Viral Effects',
    desc: 'Newspaper effect, flight map route & breaking news templates',
    icon: Sparkles,
    phase: 'Phase 3',
    statusText: 'Ready-made Reels, Shorts, and business promo motion templates.',
  },
  {
    id: 'audio',
    name: 'Vocal & Audio Splitter',
    desc: 'Demucs AI vocal & instrumental stem separation with downloads',
    icon: AudioWaveform,
    phase: 'Live · Phase 4',
    featured: true,
    statusText: 'Separate songs into clean vocal and instrumental tracks via Demucs AI.',
  },
  {
    id: 'bg-remove',
    name: 'Background Changer',
    desc: 'MediaPipe AI video person cutout · Color, gradient, blur & image',
    icon: Scissors,
    phase: 'Live · Phase 4',
    featured: true,
    statusText: 'Client-side MediaPipe Selfie Segmentation video background replacement (₹0).',
  },
  {
    id: 'video-editor',
    name: 'Video Editor',
    desc: 'Trim, split, crop, 9:16 / 16:9 resize, speed & filters',
    icon: Film,
    phase: 'Phase 4',
    statusText: 'FFmpeg.wasm timeline tools without slowing down Auto Captions.',
  },
  {
    id: 'ai-studio',
    name: 'AI Studio',
    desc: 'Smart creator presets & batch social media workflows',
    icon: Cpu,
    phase: 'Phase 5',
    statusText: 'Unified AI toolkit for Pro creator productivity.',
  },
  {
    id: 'projects',
    name: 'My Projects',
    desc: 'Manage local drafts, exported SRTs & recent sessions',
    icon: FolderKanban,
    phase: 'Workspace',
    statusText: 'Temporary session history — your original videos stay private.',
  },
]

function detectAspect(w: number, h: number): string {
  if (!w || !h) return 'Unknown'
  const r = w / h
  if (Math.abs(r - 9 / 16) < 0.08) return '9:16 (Reels / Shorts)'
  if (Math.abs(r - 16 / 9) < 0.08) return '16:9 (YouTube)'
  if (Math.abs(r - 1) < 0.08) return '1:1 (Square)'
  if (Math.abs(r - 4 / 5) < 0.08) return '4:5 (Instagram)'
  return `${w}×${h}`
}

export default function App() {
  const [media, setMedia] = useState<LocalMediaInfo | null>(null)
  const [view, setView] = useState<AppView>(() =>
    typeof window !== 'undefined' ? getViewFromPathname(window.location.pathname) : 'dashboard'
  )
  const [selectedTool, setSelectedTool] = useState<ToolItem | null>(null)
  const [showAppModal, setShowAppModal] = useState(false)

  const navigateTo = (nextView: AppView) => {
    setView(nextView)
    const nextPath = getPathFromView(nextView)
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Sync browser Back/Forward buttons & dynamic SEO page title
  useEffect(() => {
    document.title = PAGE_TITLES[view] || PAGE_TITLES.dashboard
  }, [view])

  useEffect(() => {
    const onPopState = () => {
      setView(getViewFromPathname(window.location.pathname))
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // Restore unsaved editing draft automatically after page refresh (only on home/captions routes)
  useEffect(() => {
    const initialView = getViewFromPathname(window.location.pathname)
    if (initialView !== 'dashboard' && initialView !== 'captions') return

    let active = true
    loadDraftMedia().then((saved) => {
      if (!active || !saved || !saved.file) return
      const url = URL.createObjectURL(saved.file)
      setMedia({
        file: saved.file,
        url,
        name: saved.name,
        sizeMB: saved.sizeMB,
        width: saved.width,
        height: saved.height,
        duration: saved.duration,
        aspectLabel: saved.aspectLabel,
      })
      setView('captions')
    })
    return () => {
      active = false
    }
  }, [])

  const handleMediaReady = (info: LocalMediaInfo | null) => {
    setMedia(info)
    if (!info) {
      clearStudioDraft()
    }
  }

  const handleDirectFile = async (rawFile: File) => {
    const file = await cloneFileIntoMemory(rawFile)
    if (media?.url) URL.revokeObjectURL(media.url)
    const url = URL.createObjectURL(file)
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.src = url
    v.onloadedmetadata = () => {
      setMedia({
        file,
        url,
        name: file.name,
        sizeMB: (file.size / (1024 * 1024)).toFixed(2),
        width: v.videoWidth,
        height: v.videoHeight,
        duration: v.duration,
        aspectLabel: detectAspect(v.videoWidth, v.videoHeight),
      })
    }
  }

  const openTool = (tool: ToolItem) => {
    if (tool.id === 'captions') {
      navigateTo('captions')
      return
    }
    if (tool.id === 'kinetic') {
      navigateTo('kinetic')
      return
    }
    if (tool.id === 'script') {
      navigateTo('script')
      return
    }
    if (tool.id === 'tts') {
      navigateTo('tts')
      return
    }
    if (tool.id === 'audio' && hasFeatureAccess('vocal_separation')) {
      navigateTo('vocal-separation')
      return
    }
    if (tool.id === 'bg-remove' && hasFeatureAccess('background_change')) {
      navigateTo('background-change')
      return
    }
    setSelectedTool(tool)
  }

  const scrollToUpload = () => {
    navigateTo('dashboard')
    setTimeout(() => {
      document.getElementById('upload-workspace')?.scrollIntoView({ behavior: 'smooth' })
    }, 60)
  }

  const handleDownloadAppClick = () => {
    if (APP_DOWNLOAD_URL.trim()) {
      window.open(APP_DOWNLOAD_URL.trim(), '_blank', 'noopener,noreferrer')
      return
    }
    setShowAppModal(true)
  }

  const isInfoPage =
    view !== 'dashboard' &&
    view !== 'captions' &&
    view !== 'kinetic' &&
    view !== 'script' &&
    view !== 'tts' &&
    view !== 'vocal-separation' &&
    view !== 'background-change'

  return (
    <div className="min-h-screen bg-studio-bg pb-24 text-white lg:pb-12">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-studio-border bg-studio-bg/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <button
            onClick={() => navigateTo('dashboard')}
            className="flex items-center gap-3 text-left"
          >
            <img
              src="/logo.webp"
              alt="Signature Studio Logo"
              className="h-9 w-9 rounded-xl object-contain"
            />
            <div>
              <h1 className="text-sm font-extrabold tracking-tight text-white sm:text-base">
                Signature Studio
              </h1>
              <p className="text-[11px] font-semibold tracking-wide text-studio-cyan">
                Create. Caption. Inspire.
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-studio-border bg-studio-surface px-3 py-1 text-xs font-medium text-studio-muted md:inline-block">
              Free Plan · Guest Mode
            </span>

            {/* Download App Button */}
            <button
              onClick={handleDownloadAppClick}
              className="inline-flex items-center gap-1.5 rounded-xl border border-studio-cyan/50 bg-studio-cyan/10 px-3 py-2 text-xs font-extrabold text-studio-cyan transition hover:bg-studio-cyan/20"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Download App</span>
              <span className="sm:hidden">App</span>
            </button>

            <button
              onClick={() =>
                setSelectedTool({
                  id: 'pro',
                  name: 'Signature Studio Pro',
                  desc: 'Subscription system arrives in Phase 5',
                  icon: Crown,
                  phase: 'Phase 5',
                  statusText:
                    'Right now everything in Phase 1–4 is 100% free & self-contained. Admin-configurable Pro plans & Razorpay will be wired in Phase 5.',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-studio-neon to-studio-cyan px-3.5 py-2 text-xs font-extrabold text-studio-bg shadow-[0_0_20px_-4px_rgba(0,229,255,0.4)] transition hover:brightness-110"
            >
              <Crown className="h-3.5 w-3.5" />
              Upgrade Pro
            </button>
          </div>
        </div>
      </header>

      {view === 'captions' ? (
        <AutoCaptionStudio
          media={media}
          onSelectNewMedia={handleDirectFile}
          onBack={() => navigateTo('dashboard')}
        />
      ) : view === 'kinetic' ? (
        <KineticTypographyStudio onBack={() => navigateTo('dashboard')} />
      ) : view === 'script' ? (
        <ScriptToVideoStudio onBack={() => navigateTo('dashboard')} />
      ) : view === 'tts' ? (
        <SignatureVoiceStudio onBack={() => navigateTo('dashboard')} />
      ) : view === 'vocal-separation' ? (
        <VocalSeparationStudio onBack={() => navigateTo('dashboard')} />
      ) : view === 'background-change' ? (
        <BackgroundChangeStudio onBack={() => navigateTo('dashboard')} />
      ) : isInfoPage ? (
        <LegalPagesView
          page={view}
          onBack={() => navigateTo('dashboard')}
          onNavigate={(nextPage) => navigateTo(nextPage)}
          onLaunchCaptions={() => navigateTo('captions')}
        />
      ) : (
        <main className="mx-auto max-w-7xl space-y-6 px-4 pt-5 sm:px-6">
          {/* Welcome Hero + Account Status */}
          <section className="grid gap-4 lg:grid-cols-3">
            <div className="relative overflow-hidden rounded-2xl border border-studio-border bg-gradient-to-br from-studio-surface via-studio-surface to-studio-elevated p-5 sm:p-6 lg:col-span-2">
              <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-studio-neon/10 blur-3xl" />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-studio-neon/30 bg-studio-neon/10 px-3 py-1 text-[11px] font-bold text-studio-neon">
                <Sparkles className="h-3 w-3" />
                AI Video & Caption Creator
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Viral Auto Captions & Kinetic Video — Built Free.
              </h2>
              <p className="mt-2 max-w-xl text-xs leading-relaxed text-studio-muted sm:text-sm">
                Designed for Reels, Shorts & YouTube creators in Gujarati, Hindi, and English.
                Upload a clip below and generate animated word-by-word captions right in your browser.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  onClick={() => navigateTo('captions')}
                  className="inline-flex items-center gap-2 rounded-xl bg-studio-neon px-4 py-2.5 text-sm font-extrabold text-studio-bg shadow-[0_0_24px_-4px_rgba(34,255,136,0.45)] transition hover:brightness-110"
                >
                  <Subtitles className="h-4 w-4" />
                  Launch Auto Captions
                </button>
                <button
                  onClick={scrollToUpload}
                  className="inline-flex items-center gap-2 rounded-xl border border-studio-border bg-studio-bg/60 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-studio-cyan/60"
                >
                  <Plus className="h-4 w-4 text-studio-cyan" />
                  Quick Upload
                </button>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-studio-border bg-studio-surface p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-studio-muted">
                    Workspace Status
                  </span>
                  <span className="rounded-md bg-studio-elevated px-2 py-0.5 text-[11px] font-bold text-studio-neon">
                    Phase 4 Live
                  </span>
                </div>
                <p className="mt-3 text-2xl font-extrabold text-white">Free Tier</p>
                <p className="mt-1 text-xs text-studio-muted">
                  {media ? `1 active temporary clip (${media.sizeMB} MB)` : 'No temporary video loaded'}
                </p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-studio-bg">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-studio-neon to-studio-cyan transition-all"
                    style={{ width: media ? '45%' : '12%' }}
                  />
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 text-[11px] text-studio-muted">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-studio-cyan" />
                <span>Fast Cloud AI + Offline Fallback · ₹0</span>
              </div>
            </div>
          </section>

          {/* Live Video Upload & Preview */}
          <VideoWorkspace
            media={media}
            onMediaReady={handleMediaReady}
            onOpenCaptions={() => navigateTo('captions')}
          />

          {/* 10 Main Studio Tools */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-white sm:text-lg">AI Creator Suite</h2>
              <span className="text-xs text-studio-muted">10 Modular Tools</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {STUDIO_TOOLS.map((tool) => {
                const Icon = tool.icon
                return (
                  <button
                    key={tool.id}
                    onClick={() => openTool(tool)}
                    className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                      tool.featured
                        ? 'border-studio-neon/70 bg-studio-elevated/80 shadow-[0_0_24px_-8px_rgba(34,255,136,0.4)] hover:border-studio-neon'
                        : 'border-studio-border bg-studio-surface hover:border-studio-cyan/50 hover:bg-studio-elevated/60'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                            tool.featured
                              ? 'bg-studio-neon text-studio-bg'
                              : 'bg-studio-bg text-studio-cyan group-hover:bg-studio-cyan/15'
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                            tool.featured
                              ? 'border-studio-neon/40 bg-studio-neon/15 text-studio-neon'
                              : 'border-studio-border bg-studio-bg text-studio-muted'
                          }`}
                        >
                          {tool.phase}
                        </span>
                      </div>
                      <h3 className="mt-3.5 text-sm font-bold text-white">{tool.name}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-studio-muted">{tool.desc}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>

          {/* SEO/GEO Content, Guides Preview, FAQ, Creator Leads & Full-Page Legal Footer */}
          <SeoAndLegalHub
            onLaunchCaptions={() => navigateTo('captions')}
            onOpenPage={(targetPage) => navigateTo(targetPage)}
          />
        </main>
      )}

      {/* Download App Modal (shown until APP_DOWNLOAD_URL is filled) */}
      {showAppModal && (
        <div
          onClick={() => setShowAppModal(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-4 backdrop-blur-sm sm:items-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-studio-border bg-studio-surface p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-studio-cyan/15 text-studio-cyan">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    Signature Studio Android App
                  </h3>
                  <span className="text-xs font-semibold text-studio-neon">
                    Fast Mobile Experience · Free APK
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowAppModal(false)}
                className="rounded-lg p-1 text-studio-muted hover:bg-studio-elevated hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-studio-muted">
              <p>
                Our official Android APK build is getting finalized! Meanwhile, you can install
                Signature Studio right now as a lightweight app on your phone:
              </p>
              <div className="rounded-xl border border-studio-border bg-studio-bg p-3 text-white/90">
                <p className="font-bold text-studio-cyan">Instant Install (Chrome / Safari):</p>
                <p className="mt-1 text-[11px] text-studio-muted">
                  Tap your browser menu (⋮) → <strong className="text-white">Add to Home screen</strong>{' '}
                  or <strong className="text-white">Install app</strong>.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {APP_DOWNLOAD_URL.trim() ? (
                <a
                  href={APP_DOWNLOAD_URL.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-studio-neon px-4 py-2 text-xs font-extrabold text-studio-bg"
                >
                  <Download className="h-4 w-4" />
                  Download APK
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                <button
                  onClick={() => {
                    setShowAppModal(false)
                    navigateTo('dashboard')
                    setTimeout(() => {
                      document
                        .getElementById('creator-leads')
                        ?.scrollIntoView({ behavior: 'smooth' })
                    }, 80)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-studio-neon px-4 py-2 text-xs font-extrabold text-studio-bg"
                >
                  <Download className="h-4 w-4" />
                  Get APK Launch Alert
                </button>
              )}
              <button
                onClick={() => setShowAppModal(false)}
                className="rounded-xl border border-studio-border bg-studio-bg px-4 py-2 text-xs font-bold text-white hover:border-studio-cyan"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tool Detail Modal */}
      {selectedTool && (
        <div
          onClick={() => setSelectedTool(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-studio-border bg-studio-surface p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-studio-neon/15 text-studio-neon">
                  <selectedTool.icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">{selectedTool.name}</h3>
                  <span className="text-xs font-semibold text-studio-cyan">
                    {selectedTool.phase}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setSelectedTool(null)}
                className="rounded-lg p-1 text-studio-muted hover:bg-studio-elevated hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-studio-muted">
              {selectedTool.statusText}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setSelectedTool(null)}
                className="rounded-xl bg-studio-elevated px-4 py-2 text-xs font-bold text-white hover:bg-studio-border"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-studio-border bg-studio-surface/95 px-2 py-2 backdrop-blur-md lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1 text-center text-[11px] font-semibold">
          <button
            onClick={() => navigateTo('dashboard')}
            className={`flex flex-col items-center gap-1 rounded-xl py-1 ${
              view === 'dashboard' ? 'text-studio-neon' : 'text-studio-muted'
            }`}
          >
            <Home className="h-5 w-5" />
            Home
          </button>
          <button
            onClick={() => navigateTo('captions')}
            className={`flex flex-col items-center gap-1 rounded-xl py-1 ${
              view === 'captions' ? 'text-studio-neon' : 'text-studio-muted'
            }`}
          >
            <Subtitles className="h-5 w-5" />
            Captions
          </button>
          <button
            onClick={scrollToUpload}
            className="flex flex-col items-center gap-1 rounded-xl py-1 text-studio-muted"
          >
            <Sparkles className="h-5 w-5" />
            Tools
          </button>
          <button
            onClick={() => navigateTo('guides')}
            className={`flex flex-col items-center gap-1 rounded-xl py-1 ${
              view === 'guides' ? 'text-studio-neon' : 'text-studio-muted'
            }`}
          >
            <FolderKanban className="h-5 w-5" />
            Guides
          </button>
        </div>
      </nav>
    </div>
  )
}