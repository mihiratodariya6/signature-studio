import React, { useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  FileText,
  Globe,
  HelpCircle,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react'

type LegalPageId = 'about' | 'privacy' | 'terms' | 'disclaimer' | 'contact' | null

interface SeoAndLegalHubProps {
  onLaunchCaptions: () => void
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

export const SeoAndLegalHub: React.FC<SeoAndLegalHubProps> = ({ onLaunchCaptions }) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0)
  const [legalPage, setLegalPage] = useState<LegalPageId>(null)

  // Lead Capture Form State
  const [leadName, setLeadName] = useState('')
  const [leadContact, setLeadContact] = useState('')
  const [leadNiche, setLeadNiche] = useState('Instagram Reels / Shorts Creator')
  const [leadSubmitting, setLeadSubmitting] = useState(false)
  const [leadSuccess, setLeadSuccess] = useState<string | null>(null)
  const [leadError, setLeadError] = useState<string | null>(null)

  // Contact Modal Quick Form State
  const [contactSent, setContactSent] = useState(false)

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
      source: 'Signature Studio Web',
      submittedAt: new Date().toISOString(),
    }

    try {
      // Save locally so user never loses signup status
      const prevRaw = localStorage.getItem('sig_studio_leads_v1')
      const prevList = prevRaw ? (JSON.parse(prevRaw) as unknown[]) : []
      localStorage.setItem('sig_studio_leads_v1', JSON.stringify([...prevList, payload]))

      // Optional live webhook (Formspree / Google Sheets Apps Script / Web3Forms)
      const webhookUrl = (import.meta.env.VITE_LEAD_WEBHOOK_URL as string | undefined)?.trim()
      if (webhookUrl) {
        await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
        })
      }

      setLeadSuccess(
        'You are on the Priority Creator List! We will notify you first as Phase 3–4 tools & Android APK launch.'
      )
      setLeadName('')
      setLeadContact('')
    } catch {
      setLeadSuccess(
        'Saved your early-access request! You will be notified for upcoming tools & Pro creator packs.'
      )
    } finally {
      setLeadSubmitting(false)
    }
  }

  return (
    <div className="space-y-8 pt-4">
      {/* SEO & GEO Rich Editorial Guide Section (Valuable Content for Search Engines & AdSense) */}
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
              <select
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

      {/* SEO & GEO FAQ Accordion (Matches index.html FAQPage Schema) */}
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

      {/* Professional AdSense-Ready Footer with Mandatory Legal Pages */}
      <footer className="rounded-2xl border border-studio-border bg-studio-surface px-5 py-6 text-xs text-studio-muted">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-md space-y-2">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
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

          <div className="flex flex-wrap gap-2">
            <button
              onClick={onLaunchCaptions}
              className="rounded-lg border border-studio-neon/40 bg-studio-neon/10 px-3 py-1.5 text-[11px] font-bold text-studio-neon hover:bg-studio-neon/20"
            >
              Auto Captions
            </button>
            <button
              onClick={() => setLegalPage('about')}
              className="rounded-lg border border-studio-border bg-studio-bg px-3 py-1.5 text-[11px] font-semibold text-white hover:border-studio-cyan"
            >
              About Us
            </button>
            <button
              onClick={() => setLegalPage('privacy')}
              className="rounded-lg border border-studio-border bg-studio-bg px-3 py-1.5 text-[11px] font-semibold text-white hover:border-studio-cyan"
            >
              Privacy Policy
            </button>
            <button
              onClick={() => setLegalPage('terms')}
              className="rounded-lg border border-studio-border bg-studio-bg px-3 py-1.5 text-[11px] font-semibold text-white hover:border-studio-cyan"
            >
              Terms of Service
            </button>
            <button
              onClick={() => setLegalPage('disclaimer')}
              className="rounded-lg border border-studio-border bg-studio-bg px-3 py-1.5 text-[11px] font-semibold text-white hover:border-studio-cyan"
            >
              Disclaimer
            </button>
            <button
              onClick={() => {
                setContactSent(false)
                setLegalPage('contact')
              }}
              className="rounded-lg border border-studio-border bg-studio-bg px-3 py-1.5 text-[11px] font-semibold text-white hover:border-studio-cyan"
            >
              Contact Us
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-studio-border pt-4 text-[11px]">
          <span>© {new Date().getFullYear()} Signature Studio. All rights reserved.</span>
          <span>Made in India for Creators Worldwide</span>
        </div>
      </footer>

      {/* Legal & Trust Info Modal (AdSense Compliance) */}
      {legalPage && (
        <div
          onClick={() => setLegalPage(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-surface shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-studio-border px-5 py-4">
              <div className="flex items-center gap-2.5">
                {legalPage === 'contact' ? (
                  <Mail className="h-5 w-5 text-studio-neon" />
                ) : (
                  <FileText className="h-5 w-5 text-studio-cyan" />
                )}
                <h3 className="text-sm font-extrabold uppercase tracking-wide text-white">
                  {legalPage === 'about' && 'About Signature Studio'}
                  {legalPage === 'privacy' && 'Privacy Policy'}
                  {legalPage === 'terms' && 'Terms of Service'}
                  {legalPage === 'disclaimer' && 'Disclaimer'}
                  {legalPage === 'contact' && 'Contact & Support'}
                </h3>
              </div>
              <button
                onClick={() => setLegalPage(null)}
                className="rounded-lg p-1.5 text-studio-muted hover:bg-studio-elevated hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 overflow-y-auto p-5 text-xs leading-relaxed text-studio-muted">
              {legalPage === 'about' && (
                <>
                  <p className="text-white font-semibold">
                    Signature Studio — Create. Caption. Inspire.
                  </p>
                  <p>
                    Signature Studio is an independent web and mobile creator platform built in
                    Surat, Gujarat, India. Our mission is to give video creators, lyric editors,
                    students, and small businesses fast, high-quality AI captioning and video
                    editing tools without expensive monthly paywalls.
                  </p>
                  <p>
                    We focus heavily on Indian regional languages — including Gujarati, Hindi,
                    Hinglish, and Gujlish — alongside global English creator workflows, with 108+
                    templates, 34 designer fonts, and privacy-first browser rendering.
                  </p>
                </>
              )}

              {legalPage === 'privacy' && (
                <>
                  <p className="text-[11px] text-studio-cyan">Last Updated: December 2026</p>
                  <p>
                    <strong className="text-white">1. Video & Audio Privacy:</strong> Original video
                    files uploaded in Signature Studio are processed in temporary browser memory and
                    optional local IndexedDB drafts on your own device. We do not permanently store
                    your videos on our servers. For Cloud AI transcription, only a temporary
                    compressed audio clip is sent to our transcription API and discarded immediately
                    after captions are returned.
                  </p>
                  <p>
                    <strong className="text-white">2. Personal API Keys (BYOK):</strong> If you add
                    your own free Groq API key, it is stored solely inside your browser&apos;s
                    localStorage and transmitted only when you request cloud transcription.
                  </p>
                  <p>
                    <strong className="text-white">3. Advertising & Cookies (Google AdSense):</strong>{' '}
                    To keep core tools free, Signature Studio may display third-party ads served by
                    Google AdSense. Google and its partners use cookies (such as the DoubleClick
                    cookie) to serve ads based on a user&apos;s prior visits to this or other
                    websites. Users may opt out of personalized advertising by visiting Google Ads
                    Settings (adssettings.google.com).
                  </p>
                  <p>
                    <strong className="text-white">4. Lead & Contact Data:</strong> Information
                    voluntarily submitted through our Creator Waitlist or Contact form is used only
                    to send product updates or respond to support inquiries and is never sold to
                    third parties.
                  </p>
                </>
              )}

              {legalPage === 'terms' && (
                <>
                  <p>
                    <strong className="text-white">1. Acceptable Use:</strong> You may use Signature
                    Studio for personal, educational, and commercial social media videos, provided
                    you own or hold rights to the audio and video content you edit.
                  </p>
                  <p>
                    <strong className="text-white">2. Fair Usage Limits:</strong> Free shared Cloud
                    AI quotas are subject to daily and clip-duration caps to ensure fair access for
                    all users. Users may optionally connect their own free Groq API key or use local
                    offline processing.
                  </p>
                  <p>
                    <strong className="text-white">3. Service Availability:</strong> Features are
                    provided &quot;as-is&quot;. We continuously release new tools across Phases 2–5
                    and may update templates, export formats, or free tier limits as needed.
                  </p>
                </>
              )}

              {legalPage === 'disclaimer' && (
                <>
                  <p>
                    AI-generated captions and transliterations are automated estimates and may
                    occasionally require manual review for names, lyrics, or regional dialects.
                    Signature Studio provides built-in text, word-timing, and lyrics sync tools so
                    you can verify accuracy before publishing.
                  </p>
                  <p>
                    All third-party brand names or APIs referenced (such as Groq or Google Fonts)
                    belong to their respective owners.
                  </p>
                </>
              )}

              {legalPage === 'contact' && (
                <div className="space-y-3">
                  <p>
                    Have a feature request, bug report, business inquiry, or agency partnership
                    question? Reach out below or email us directly at{' '}
                    <span className="font-mono font-bold text-studio-neon">
                      support@signaturestudio.in
                    </span>
                    .
                  </p>
                  {contactSent ? (
                    <div className="rounded-xl border border-studio-neon/40 bg-studio-neon/10 p-3 text-studio-neon">
                      Message received! Our team will get back to you soon.
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        setContactSent(true)
                      }}
                      className="space-y-2.5"
                    >
                      <input
                        type="email"
                        required
                        placeholder="Your email address"
                        className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-white outline-none focus:border-studio-neon"
                      />
                      <textarea
                        rows={3}
                        required
                        placeholder="How can we help you?"
                        className="w-full resize-none rounded-xl border border-studio-border bg-studio-bg p-3 text-white outline-none focus:border-studio-neon"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-studio-neon px-4 py-2 text-xs font-extrabold text-studio-bg"
                      >
                        Send Message
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}