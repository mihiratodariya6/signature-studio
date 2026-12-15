import React, { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Globe,
  HelpCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react'
import type { InfoPageId } from './LegalPagesView'

interface SeoAndLegalHubProps {
  onLaunchCaptions: () => void
  onOpenPage: (page: InfoPageId) => void
}

const FAQ_ITEMS = [
  {
    q: 'Is Signature Studio completely free for Auto Captions and online video editing?',
    a: 'Yes. You can upload videos, generate AI word-by-word captions, apply 108+ pro templates and 34 fonts, export .SRT files, and download 1080p/720p/480p captioned videos for ₹0 directly in your browser. Power users can also plug in their own free Groq API key for ~100 fast cloud requests every day.',
  },
  {
    q: 'Does Signature Studio support Gujarati, Hindi, Hinglish, and English captions?',
    a: 'Yes. Signature Studio is specially built for Indian and global creators. You can generate captions in native Gujarati (ગુજરાતી), Hindi Devanagari (हिन्दी), English, or automatic English ABC transliteration (Hinglish & Gujlish) — complete with 16 dedicated Gujarati and Hindi designer fonts like Shrikhand, Rozha One, Baloo Bhai 2, and Kalam.',
  },
  {
    q: 'Will this work smoothly on mobile phones without hanging or heavy app downloads?',
    a: 'Yes. Unlike browser-only tools that crash mobile RAM, Signature Studio uses Fast Cloud AI by default so Android and iOS browsers generate exact word timestamps in 2–4 seconds with near-zero RAM usage. Desktop PCs also get an automatic Local Offline AI fallback.',
  },
  {
    q: 'Can I make clean plain-text lyrics videos and mixed-font viral Reels?',
    a: 'Yes. Select "Default (Plain Text)" or "Plain Lyric Center" for pure song lyrics without boxes or highlights, or choose from 108+ templates including AutoCap-style Mixed Dual-Font Word Build, Hormozi Viral, Karaoke Sweep, and Neon Glow. You can also tap individual words to spotlight them.',
  },
  {
    q: 'Are my videos stored on Signature Studio servers?',
    a: 'No. Your original video stays in temporary browser memory and auto-saved local browser drafts until you export. Only a lightweight temporary audio stream is sent for AI speech-to-text transcription and is immediately discarded — zero permanent video storage.',
  },
  {
    q: 'What happens if I refresh the browser while editing captions?',
    a: 'Signature Studio automatically saves your active video, caption lines, timings, and template styling locally in your browser draft storage. If you accidentally refresh, your editing session restores right where you left off and clears automatically after you export.',
  },
]

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Upload Any Reel, Short, or Song Video',
    desc: 'Select MP4, MOV, WebM, or MKV in 9:16, 16:9, 1:1, or 4:5 aspect ratio. Processing starts right inside your browser with zero account sign-up.',
  },
  {
    step: '02',
    title: 'Generate Word-by-Word AI Captions in Seconds',
    desc: 'Pick Song/Lyrics or Speech mode, choose Hindi, Gujarati, or English, and switch seamlessly between English ABC (Hinglish/Gujlish) and native script.',
  },
  {
    step: '03',
    title: 'Style with 108+ Templates & Export in HD',
    desc: 'Drag text anywhere, resize with one handle, spotlight key words, choose 1080p/720p/480p resolution, and download your captioned video or .SRT file.',
  },
]

const GUIDE_HIGHLIGHTS = [
  {
    tag: 'Reels & Shorts Growth',
    title: 'How Word-by-Word Animated Captions Boost Watch Time on Mute',
    summary:
      'Learn optimal word-count per line, vertical 9:16 safe zones, and Hinglish vs native script readability for Indian audiences.',
  },
  {
    tag: 'Music & Lyrics',
    title: 'Creating Clean Gujarati & Hindi Lyric Videos Without Watermarks',
    summary:
      'Step-by-step workflow using Song Mode, Vocal EQ Focus, Tap-to-Sync, .LRC chorus import, and 1080p browser export.',
  },
  {
    tag: 'YouTube SEO',
    title: 'Why .SRT Subtitle Files Help Videos Rank Higher in Search',
    summary:
      'How clean SubRip (.SRT) caption tracks improve search indexing, accessibility, and multi-language reach on YouTube.',
  },
]

export const SeoAndLegalHub: React.FC<SeoAndLegalHubProps> = ({
  onLaunchCaptions,
  onOpenPage,
}) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0)

  const [leadName, setLeadName] = useState('')
  const [leadContact, setLeadContact] = useState('')
  const [leadNiche, setLeadNiche] = useState('Instagram Reels / Shorts Creator')
  const [leadSubmitting, setLeadSubmitting] = useState(false)
  const [leadSuccess, setLeadSuccess] = useState<string | null>(null)
  const [leadError, setLeadError] = useState<string | null>(null)

  const handleLinkNav = (e: React.MouseEvent, target: InfoPageId) => {
    e.preventDefault()
    onOpenPage(target)
  }

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLeadError(null)
    setLeadSuccess(null)

    const cleanContact = leadContact.trim()
    if (!cleanContact || cleanContact.length < 5) {
      setLeadError('Please enter a valid email address or WhatsApp number.')
      return
    }

    setLeadSubmitting(true)
    const payload = {
      name: leadName.trim() || 'Creator',
      contact: cleanContact,
      niche: leadNiche,
      source: 'Signature Studio Creator Waitlist',
      _subject: `New Signature Studio Lead: ${leadName.trim() || 'Creator'}`,
      _template: 'table',
      _captcha: 'false',
      submittedAt: new Date().toISOString(),
    }

    try {
      const prevRaw = localStorage.getItem('sig_studio_leads_v1')
      const prevList = prevRaw ? (JSON.parse(prevRaw) as unknown[]) : []
      localStorage.setItem('sig_studio_leads_v1', JSON.stringify([...prevList, payload]))

      const endpoint =
        (import.meta.env.VITE_LEAD_WEBHOOK_URL as string | undefined)?.trim() ||
        'https://formsubmit.co/ajax/signaturestudio7006@gmail.com'

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        throw new Error('Lead submission failed.')
      }

      setLeadSuccess(
        'You are on the Priority Creator List! We will notify you first as Phase 3–4 tools & Android APK launch.'
      )
      setLeadName('')
      setLeadContact('')
    } catch {
      setLeadError('Could not submit right now. Please try again in a moment.')
    } finally {
      setLeadSubmitting(false)
    }
  }

  return (
    <div className="space-y-8 pt-4">
      {/* SEO & GEO Rich Editorial Guide Section */}
      <section className="rounded-2xl border border-studio-border bg-studio-surface p-5 sm:p-7">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-studio-cyan/30 bg-studio-cyan/10 px-3 py-1 text-[11px] font-bold text-studio-cyan">
            <Globe className="h-3.5 w-3.5" />
            Built for Indian & Global Creators
          </span>
          <h2 className="mt-3 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
            How to Generate Free AI Auto Captions & Lyric Videos Online
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-studio-muted sm:text-sm">
            Signature Studio combines fast Whisper Cloud AI, real-time HTML5 Canvas rendering, and
            regional typography so creators, editors, educators, and social media agencies can
            produce studio-grade captioned videos without watermarks or complex desktop timelines.
          </p>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {HOW_IT_WORKS.map((item) => (
            <article
              key={item.step}
              className="rounded-xl border border-studio-border bg-studio-bg/80 p-4"
            >
              <span className="font-mono text-xs font-black text-studio-neon">
                STEP {item.step}
              </span>
              <h3 className="mt-1.5 text-sm font-bold text-white">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-studio-muted">{item.desc}</p>
            </article>
          ))}
        </div>

        <div className="mt-6 grid gap-4 border-t border-studio-border pt-6 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <Zap className="mt-0.5 h-5 w-5 shrink-0 text-studio-neon" />
            <div>
              <h3 className="text-xs font-bold text-white">2–4 Second Cloud AI Sync</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-studio-muted">
                Exact word-level timestamps for fast Reels hooks, podcasts, and Bollywood or
                Gujarati song lyrics — smooth on both Android phones and laptops.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-studio-cyan" />
            <div>
              <h3 className="text-xs font-bold text-white">108+ Templates & 34 Fonts</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-studio-muted">
                Switch between Pure Plain Text lyrics, Mixed Dual-Font word builds, Hormozi bold
                punch, karaoke sweep, and Gujarati/Hindi display fonts in one tap.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-studio-neon" />
            <div>
              <h3 className="text-xs font-bold text-white">100% Private Browser Export</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-studio-muted">
                No cloud video storage, no forced sign-up wall, and automatic draft recovery until
                you export your finished MP4/WebM video.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Creator Guides & Tutorials Section (High-Value Original Content for AdSense & SEO) */}
      <section className="rounded-2xl border border-studio-border bg-studio-surface p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-studio-neon">
              <BookOpen className="h-3.5 w-3.5" />
              Creator Tutorials & Editing Guides
            </span>
            <h2 className="mt-1 text-lg font-extrabold text-white sm:text-xl">
              Learn Reels Captioning, Lyric Sync & YouTube Subtitle SEO
            </h2>
          </div>
          <a
            href="/guides"
            onClick={(e) => handleLinkNav(e, 'guides')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-studio-cyan/50 bg-studio-cyan/10 px-3.5 py-2 text-xs font-bold text-studio-cyan hover:bg-studio-cyan/20"
          >
            Read All Guides
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {GUIDE_HIGHLIGHTS.map((g) => (
            <a
              key={g.title}
              href="/guides"
              onClick={(e) => handleLinkNav(e, 'guides')}
              className="group flex flex-col justify-between rounded-xl border border-studio-border bg-studio-bg/85 p-4 transition hover:border-studio-neon/60"
            >
              <div>
                <span className="text-[10px] font-bold uppercase text-studio-cyan">{g.tag}</span>
                <h3 className="mt-1.5 text-sm font-bold text-white group-hover:text-studio-neon">
                  {g.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-studio-muted">{g.summary}</p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-studio-neon">
                Read Full Guide <ArrowRight className="h-3 w-3" />
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* Creator Leads & Early Access Waitlist Section */}
      <section
        id="creator-leads"
        className="relative overflow-hidden rounded-2xl border border-studio-neon/40 bg-gradient-to-br from-studio-surface via-studio-elevated/70 to-studio-surface p-5 sm:p-7"
      >
        <div className="pointer-events-none absolute -right-16 -bottom-16 h-48 w-48 rounded-full bg-studio-cyan/10 blur-3xl" />

        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-studio-neon/40 bg-studio-neon/10 px-3 py-1 text-[11px] font-bold text-studio-neon">
              <Users className="h-3.5 w-3.5" />
              Creator Community & Pro Waitlist
            </span>
            <h2 className="mt-3 text-xl font-extrabold text-white sm:text-2xl">
              Get Free Viral Presets, Android App Link & Phase 3–4 Early Access
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-studio-muted sm:text-sm">
              Join creators using Signature Studio for Reels, Shorts & agency client edits. Get
              notified first when Kinetic Typography, Text to Voice, Background Remover, Video
              Editor & the Android App go live.
            </p>
            <div className="mt-4 flex flex-wrap gap-3 text-[11px] font-semibold text-studio-cyan">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-studio-neon" /> Free Android APK Alert
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-studio-neon" /> Custom Agency / Business Inquiry
              </span>
            </div>
          </div>

          <form
            onSubmit={handleLeadSubmit}
            className="space-y-3 rounded-2xl border border-studio-border bg-studio-bg/90 p-4 sm:p-5 lg:col-span-6"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                  Your Name
                </label>
                <input
                  type="text"
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="e.g. Aarav / Studio Name"
                  className="w-full rounded-xl border border-studio-border bg-studio-surface px-3 py-2 text-xs text-white outline-none focus:border-studio-neon"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                  Email or WhatsApp Number *
                </label>
                <input
                  type="text"
                  required
                  value={leadContact}
                  onChange={(e) => setLeadContact(e.target.value)}
                  placeholder="you@example.com or +91..."
                  className="w-full rounded-xl border border-studio-border bg-studio-surface px-3 py-2 text-xs text-white outline-none focus:border-studio-neon"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                What Do You Create?
              </label>
              <select id="select-SeoAndLegalHub-1" aria-label="SeoAndLegalHub option 1"
                value={leadNiche}
                onChange={(e) => setLeadNiche(e.target.value)}
                className="w-full rounded-xl border border-studio-border bg-studio-surface px-3 py-2 text-xs text-white outline-none focus:border-studio-neon"
              >
                <option>Instagram Reels / Shorts Creator</option>
                <option>Music / Lyrics Video Editor</option>
                <option>YouTube / Podcast Creator</option>
                <option>Social Media Agency / Freelance Editor</option>
                <option>Business / Brand Marketing</option>
              </select>
            </div>

            {leadError && <p className="text-[11px] font-semibold text-red-400">{leadError}</p>}
            {leadSuccess && (
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-studio-neon">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {leadSuccess}
              </p>
            )}

            <button
              type="submit"
              disabled={leadSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-studio-neon to-studio-cyan py-2.5 text-xs font-extrabold text-studio-bg shadow-[0_0_20px_-4px_rgba(34,255,136,0.45)] transition hover:brightness-110 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {leadSubmitting ? 'Joining...' : 'Join Free Creator List'}
            </button>
          </form>
        </div>
      </section>

      {/* SEO & GEO FAQ Accordion */}
      <section className="rounded-2xl border border-studio-border bg-studio-surface p-5 sm:p-7">
        <div className="mb-4 flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-studio-cyan" />
          <h2 className="text-lg font-extrabold text-white">Frequently Asked Questions</h2>
        </div>

        <div className="space-y-2.5">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIdx === idx
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-xl border border-studio-border bg-studio-bg/80"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-bold text-white hover:text-studio-neon sm:text-sm"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-studio-cyan transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-studio-border/60 px-4 py-3 text-xs leading-relaxed text-studio-muted">
                    {item.a}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* AdSense-Compliant Footer with Real Crawlable Page Links */}
      <footer className="rounded-2xl border border-studio-border bg-studio-surface px-5 py-6 text-xs text-studio-muted">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-md space-y-2">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.webp"
                alt="Signature Studio"
                className="h-8 w-8 rounded-lg object-contain"
              />
              <div>
                <p className="text-sm font-extrabold text-white">Signature Studio</p>
                <p className="text-[11px] font-semibold text-studio-cyan">
                  Create. Caption. Inspire.
                </p>
              </div>
            </div>
            <p className="text-[11px] leading-relaxed">
              Free AI Auto Captions, lyric video maker, and modular online creator toolkit designed
              for Gujarati, Hindi, Hinglish, and English video creators.
            </p>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap gap-2">
            <button
              onClick={onLaunchCaptions}
              className="rounded-lg border border-studio-neon/40 bg-studio-neon/10 px-3 py-1.5 text-[11px] font-bold text-studio-neon hover:bg-studio-neon/20"
            >
              Auto Captions
            </button>
            <a
              href="/guides"
              onClick={(e) => handleLinkNav(e, 'guides')}
              className="rounded-lg border border-studio-border bg-studio-bg px-3 py-1.5 text-[11px] font-semibold text-white hover:border-studio-cyan"
            >
              Creator Guides
            </a>
            <a
              href="/about"
              onClick={(e) => handleLinkNav(e, 'about')}
              className="rounded-lg border border-studio-border bg-studio-bg px-3 py-1.5 text-[11px] font-semibold text-white hover:border-studio-cyan"
            >
              About Us
            </a>
            <a
              href="/privacy-policy"
              onClick={(e) => handleLinkNav(e, 'privacy-policy')}
              className="rounded-lg border border-studio-border bg-studio-bg px-3 py-1.5 text-[11px] font-semibold text-white hover:border-studio-cyan"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => handleLinkNav(e, 'terms')}
              className="rounded-lg border border-studio-border bg-studio-bg px-3 py-1.5 text-[11px] font-semibold text-white hover:border-studio-cyan"
            >
              Terms of Service
            </a>
            <a
              href="/disclaimer"
              onClick={(e) => handleLinkNav(e, 'disclaimer')}
              className="rounded-lg border border-studio-border bg-studio-bg px-3 py-1.5 text-[11px] font-semibold text-white hover:border-studio-cyan"
            >
              Disclaimer
            </a>
            <a
              href="/contact"
              onClick={(e) => handleLinkNav(e, 'contact')}
              className="rounded-lg border border-studio-border bg-studio-bg px-3 py-1.5 text-[11px] font-semibold text-white hover:border-studio-cyan"
            >
              Contact Us
            </a>
          </nav>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-studio-border pt-4 text-[11px]">
          <span>© {new Date().getFullYear()} Signature Studio. All rights reserved.</span>
          <span>Made in Surat, Gujarat · India</span>
        </div>
      </footer>
    </div>
  )
}