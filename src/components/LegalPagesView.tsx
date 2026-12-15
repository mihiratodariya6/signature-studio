import React, { useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FileText,
  Globe,
  Mail,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Subtitles,
  AlertTriangle,
} from 'lucide-react'

export type InfoPageId =
  | 'about'
  | 'privacy-policy'
  | 'terms'
  | 'disclaimer'
  | 'contact'
  | 'guides'

interface LegalPagesViewProps {
  page: InfoPageId
  onBack: () => void
  onNavigate: (page: InfoPageId) => void
  onLaunchCaptions: () => void
}

const NAV_TABS: Array<{ id: InfoPageId; label: string }> = [
  { id: 'guides', label: 'Creator Guides' },
  { id: 'about', label: 'About Us' },
  { id: 'privacy-policy', label: 'Privacy Policy' },
  { id: 'terms', label: 'Terms of Service' },
  { id: 'disclaimer', label: 'Disclaimer' },
  { id: 'contact', label: 'Contact Us' },
]

export const LegalPagesView: React.FC<LegalPagesViewProps> = ({
  page,
  onBack,
  onNavigate,
  onLaunchCaptions,
}) => {
  const [contactName, setContactName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactTopic, setContactTopic] = useState('General Support / Feedback')
  const [contactMsg, setContactMsg] = useState('')
  const [contactSubmitting, setContactSubmitting] = useState(false)
  const [contactSent, setContactSent] = useState(false)
  const [contactError, setContactError] = useState<string | null>(null)

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setContactError(null)
    setContactSubmitting(true)

    const endpoint =
      (import.meta.env.VITE_LEAD_WEBHOOK_URL as string | undefined)?.trim() ||
      'https://formsubmit.co/ajax/signaturestudio7006@gmail.com'

    const payload = {
      name: contactName.trim() || 'Visitor',
      email: contactEmail.trim(),
      topic: contactTopic,
      message: contactMsg.trim(),
      source: 'Signature Studio Contact Page',
      submittedAt: new Date().toISOString(),
      _subject: `Signature Studio Contact: ${contactTopic}`,
      _replyto: contactEmail.trim(),
      _template: 'table',
      _captcha: 'false',
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        throw new Error('Could not send message right now.')
      }
      setContactSent(true)
      setContactName('')
      setContactEmail('')
      setContactMsg('')
    } catch {
      setContactError(
        'Message send failed. Please email us directly at signaturestudio7006@gmail.com'
      )
    } finally {
      setContactSubmitting(false)
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 pb-16 sm:px-6">
      {/* Top Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-studio-border bg-studio-surface px-4 py-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg px-3.5 py-2 text-xs font-bold text-white transition hover:border-studio-cyan"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Studio
        </button>

        <div className="flex flex-wrap gap-1.5">
          {NAV_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onNavigate(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                page === tab.id
                  ? 'bg-studio-neon text-studio-bg'
                  : 'border border-studio-border bg-studio-bg text-studio-muted hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ==================== CREATOR GUIDES (RICH EDITORIAL SEO/ADSENSE CONTENT) ==================== */}
      {page === 'guides' && (
        <div className="space-y-6">
          <header className="rounded-2xl border border-studio-border bg-gradient-to-br from-studio-surface to-studio-elevated p-6 sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-studio-neon/40 bg-studio-neon/10 px-3 py-1 text-xs font-bold text-studio-neon">
              <BookOpen className="h-3.5 w-3.5" />
              Signature Studio Learning Hub
            </span>
            <h1 className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
              Creator Guides: Viral Auto Captions, Lyric Videos & Video SEO
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-studio-muted">
              Practical, step-by-step tutorials for Instagram Reels, YouTube Shorts, and regional
              Indian video creators in Gujarati, Hindi, Hinglish, and English.
            </p>
          </header>

          {/* Article 1 */}
          <article className="space-y-4 rounded-2xl border border-studio-border bg-studio-surface p-6 sm:p-8">
            <span className="text-xs font-bold uppercase tracking-wider text-studio-cyan">
              Guide 01 · Reels & Shorts Growth
            </span>
            <h2 className="text-xl font-extrabold text-white sm:text-2xl">
              How Word-by-Word Animated Captions Boost Retention on Instagram Reels & YouTube Shorts
            </h2>
            <p className="text-sm leading-relaxed text-studio-muted">
              A large share of short-form viewers scroll Instagram Reels and YouTube Shorts on mute
              or low volume while commuting, studying, or working. Static two-line subtitles at the
              very bottom of the screen often get hidden behind app icons, captions, and the like or
              share buttons. Dynamic word-by-word animated captions solve both problems by anchoring
              viewer attention right inside the safe central viewing zone.
            </p>
            <h3 className="text-base font-bold text-white">
              Best Practices for High-Retention Captions
            </h3>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-studio-muted">
              <li>
                <strong className="text-white">Keep lines short (3 to 5 words):</strong> Short
                phrase bursts match natural speaking cadence and prevent visual clutter on 9:16
                vertical screens. Use the Auto Break (5w) tool in Signature Studio to split long
                sentences cleanly.
              </li>
              <li>
                <strong className="text-white">Use Mixed Dual-Font Emphasis:</strong> Pairing a
                heavy bold sans-serif font like Montserrat Black with an italic script accent on
                emotional or action words creates a professional editorial rhythm without
                distracting boxes.
              </li>
              <li>
                <strong className="text-white">Respect the Vertical Safe Zone:</strong> Position
                captions around 65% to 78% from the top (or centered at 50% for lyric videos) so
                platform overlays never cover your text.
              </li>
              <li>
                <strong className="text-white">Match Script to Your Audience:</strong> For pan-India
                Reels, English ABC transliteration (Hinglish and Gujlish) is fastest to read on
                mobile, while poetic shayari, bhajans, and regional storytelling perform strongly in
                native Gujarati or Hindi Devanagari fonts such as Shrikhand and Rozha One.
              </li>
            </ul>
            <div className="pt-2">
              <button
                onClick={onLaunchCaptions}
                className="inline-flex items-center gap-2 rounded-xl bg-studio-neon px-4 py-2.5 text-xs font-extrabold text-studio-bg"
              >
                <Subtitles className="h-4 w-4" />
                Try Auto Captions Now
              </button>
            </div>
          </article>

          {/* Article 2 */}
          <article className="space-y-4 rounded-2xl border border-studio-border bg-studio-surface p-6 sm:p-8">
            <span className="text-xs font-bold uppercase tracking-wider text-studio-neon">
              Guide 02 · Music & Lyrics Editing
            </span>
            <h2 className="text-xl font-extrabold text-white sm:text-2xl">
              How to Create Clean Lyric Videos in Hindi, Gujarati & English Without Watermarks
            </h2>
            <p className="text-sm leading-relaxed text-studio-muted">
              Music clips behave very differently from spoken podcasts because background drums,
              bass, and reverb can confuse standard speech recognition tools. Follow this reliable
              workflow in Signature Studio to lock every lyric line to the exact musical beat.
            </p>
            <ol className="list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-studio-muted">
              <li>
                <strong className="text-white">Select Song / Lyrics Mode + Vocal EQ Focus:</strong>{' '}
                Turn on Vocal EQ Focus before generating captions. This trims heavy low-end bass and
                harsh treble so vocal frequencies stand out clearly for AI transcription.
              </li>
              <li>
                <strong className="text-white">Pick Pure Plain Text or Aesthetic Karaoke:</strong>{' '}
                If you want minimalist sunset-style lyrics without boxes or pop animations, choose
                the <span className="text-white">Default (Plain Text)</span> or{' '}
                <span className="text-white">Plain Lyric Center</span> template. For dynamic music
                Reels, try <span className="text-white">Scribble Crimson</span> or{' '}
                <span className="text-white">Aesthetic Karaoke</span>.
              </li>
              <li>
                <strong className="text-white">Use Tap-to-Sync or .LRC for 100% Exact Lyrics:</strong>{' '}
                Already have the official song lyrics? Open the Lyrics Sync tab, paste the lines (or
                an .LRC file with repeated chorus timestamps), and tap the Spacebar on each beat.
                Then run <span className="text-white">Align Words</span> to tighten individual word
                starts to vocal onsets.
              </li>
              <li>
                <strong className="text-white">Export in 1080p Full HD:</strong> Click Export Video,
                select 1080p Full HD at 30 FPS or 60 FPS, and render directly inside your browser
                with zero server queues.
              </li>
            </ol>
          </article>

          {/* Article 3 */}
          <article className="space-y-4 rounded-2xl border border-studio-border bg-studio-surface p-6 sm:p-8">
            <span className="text-xs font-bold uppercase tracking-wider text-studio-cyan">
              Guide 03 · YouTube SEO & Accessibility
            </span>
            <h2 className="text-xl font-extrabold text-white sm:text-2xl">
              Why Exporting .SRT Subtitle Files Improves YouTube Search Rankings & Watch Time
            </h2>
            <p className="text-sm leading-relaxed text-studio-muted">
              Burned-in animated captions look great on Instagram and WhatsApp Status, while YouTube
              long-form videos benefit massively from uploading a dedicated <code>.SRT</code> closed
              caption track alongside your video. Search crawlers read the exact spoken keywords
              inside your <code>.SRT</code> file, helping your video appear for regional search
              queries and auto-translated global audiences.
            </p>
            <p className="text-sm leading-relaxed text-studio-muted">
              Inside Signature Studio, you can edit any misspelled names, run Auto Punctuate, fix
              overlapping timestamps in one click, and click <strong className="text-white">Export .SRT</strong>{' '}
              to download a clean, standards-compliant SubRip file ready for YouTube Studio, Premiere
              Pro, DaVinci Resolve, or CapCut.
            </p>
          </article>
        </div>
      )}

      {/* ==================== ABOUT US (FULL PAGE) ==================== */}
      {page === 'about' && (
        <article className="space-y-6 rounded-2xl border border-studio-border bg-studio-surface p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-studio-neon/15 text-studio-neon">
              <Globe className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
                About Signature Studio
              </h1>
              <p className="text-xs font-semibold text-studio-cyan">
                Create. Caption. Inspire. — Built in Surat, Gujarat, India
              </p>
            </div>
          </div>

          <section className="space-y-3 text-sm leading-relaxed text-studio-muted">
            <h2 className="text-lg font-bold text-white">Our Mission</h2>
            <p>
              Signature Studio was created to remove the financial and technical barriers facing
              independent video creators, lyric editors, educators, students, and small businesses.
              Most modern captioning and video editing platforms lock essential features — such as
              regional Indian fonts, HD export, or clean watermark-free lyrics — behind expensive
              recurring subscriptions or heavy desktop installations that slow down everyday phones
              and laptops.
            </p>
            <p>
              Our goal is simple: deliver a fast, browser-native AI creator suite that works
              reliably on both Android phones and desktop computers for ₹0, while giving power users
              full creative control over typography, timing, and privacy.
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-studio-muted">
            <h2 className="text-lg font-bold text-white">
              Designed Specifically for Indian & Global Creators
            </h2>
            <p>
              While most caption tools are built only for English speech, Indian creators regularly
              blend Gujarati, Hindi, Hinglish, Gujlish, and English within the same 30-second Reel.
              Signature Studio solves this natively:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="text-white">Smart Multi-Script Output:</strong> Generate captions
                in original Gujarati or Hindi Devanagari script, translate directly into English, or
                convert seamlessly into clean English ABC (Hinglish / Gujlish) while keeping the
                original script backed up.
              </li>
              <li>
                <strong className="text-white">1,388+ Pro Templates & 210+ Google Fonts:</strong> From pure
                plain-text lyric videos and romantic cursive scripts to mixed dual-font viral word
                builds, karaoke sweeps, and 16 dedicated Gujarati and Hindi display fonts.
              </li>
              <li>
                <strong className="text-white">Hybrid Cloud + Offline Architecture:</strong> Fast
                Whisper Cloud AI delivers exact word-level timestamps in 2–4 seconds on mobile
                devices without RAM crashes, backed by optional Bring-Your-Own-Key (BYOK) free quota
                expansion and local offline Whisper fallback on PCs.
              </li>
              <li>
                <strong className="text-white">Zero Permanent Video Storage:</strong> Video preview
                rendering, drag-and-resize positioning, and HD MP4/WebM export run locally inside
                your browser. Your personal videos stay on your device.
              </li>
            </ul>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-studio-muted">
            <h2 className="text-lg font-bold text-white">Modular Creator Suite Roadmap</h2>
            <p>
              Signature Studio is expanding step by step into a 10-tool all-in-one workspace —
              featuring our live <strong className="text-white">Auto Caption & Lyrics Studio</strong>, Kinetic Typography, Script to Video, Signature Voice Studio, browser-based Vocal & Instrumental Splitter, and MediaPipe AI Video Background Changer, with more creator tools and our Android app on the way.
            </p>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-studio-border bg-studio-bg p-4">
            <div>
              <p className="text-sm font-bold text-white">Have suggestions or partnership ideas?</p>
              <p className="text-xs text-studio-muted">
                Reach out directly to the Signature Studio team in Surat, Gujarat.
              </p>
            </div>
            <button
              onClick={() => onNavigate('contact')}
              className="rounded-xl bg-studio-neon px-4 py-2 text-xs font-extrabold text-studio-bg"
            >
              Contact Us
            </button>
          </div>
        </article>
      )}

      {/* ==================== PRIVACY POLICY (FULL ADSENSE-COMPLIANT PAGE) ==================== */}
      {page === 'privacy-policy' && (
        <article className="space-y-6 rounded-2xl border border-studio-border bg-studio-surface p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-studio-cyan/15 text-studio-cyan">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-white sm:text-3xl">Privacy Policy</h1>
              <p className="text-xs text-studio-cyan">
                Effective Date: December 15, 2026 · Signature Studio
              </p>
            </div>
          </div>

          <div className="space-y-5 text-sm leading-relaxed text-studio-muted">
            <p>
              At <strong className="text-white">Signature Studio</strong> (&quot;we,&quot;
              &quot;our,&quot; or &quot;us&quot;), accessible from our website and mobile web
              application, protecting the privacy of our creators and visitors is one of our highest
              priorities. This Privacy Policy explains what information is processed when you use
              Signature Studio, how temporary media files are handled, and how third-party
              advertising partners such as Google AdSense use cookies.
            </p>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">
                1. Video Files, Audio Extraction & Zero Permanent Storage
              </h2>
              <p>
                Signature Studio is built with a privacy-first local-processing architecture. When
                you select a video file in our dashboard or Auto Caption Studio, the original video
                file remains inside your browser&apos;s temporary memory and optional local
                IndexedDB draft storage on your own device so you do not lose your edits if the page
                refreshes. Once you export your finished video or remove the clip, the local draft is
                cleared automatically.
              </p>
              <p>
                When you choose <strong className="text-white">Cloud Fast / Cloud Pro AI</strong>{' '}
                transcription, your browser extracts only a lightweight temporary 16kHz mono audio
                stream (never your full video frames) and sends it securely over HTTPS to our
                transcription endpoint powered by Groq Whisper API. This temporary audio stream is
                used solely to return text and word timestamps and is never permanently stored,
                indexed, or sold by Signature Studio. If you choose{' '}
                <strong className="text-white">Local Offline AI</strong> on desktop, audio
                transcription runs 100% on your own device with zero audio transmitted over the
                internet.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">
                2. Personal API Keys (Bring Your Own Key — BYOK)
              </h2>
              <p>
                Users who choose to enter their own free Groq API key do so voluntarily. Your
                personal API key is saved exclusively inside your browser&apos;s{' '}
                <code>localStorage</code> on your own device. We do not store personal API keys in
                any backend database, and you can delete your saved key at any time with one click.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">
                3. Information You Voluntarily Provide (Waitlist & Contact Forms)
              </h2>
              <p>
                If you submit your name, email address, WhatsApp contact, creator category, or
                support inquiry through our Creator Waitlist or Contact Us form, we use that
                information strictly to respond to your message, provide product launch alerts, or
                share requested creator updates. We never sell, rent, or trade your personal contact
                details to third-party marketers.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">
                4. Google AdSense, DoubleClick Cookie & Third-Party Advertising
              </h2>
              <p>
                To keep Signature Studio free for creators, we may display advertisements served by{' '}
                <strong className="text-white">Google AdSense</strong> and Google-certified
                third-party ad networks.
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  Third-party vendors, including Google, use cookies (such as the DoubleClick DART
                  cookie) to serve ads based on a user&apos;s prior visits to Signature Studio or
                  other websites across the internet.
                </li>
                <li>
                  Google&apos;s use of advertising cookies enables it and its partners to serve
                  relevant ads to visitors based on their browsing activity.
                </li>
                <li>
                  Users may opt out of personalized advertising at any time by visiting{' '}
                  <a
                    href="https://adssettings.google.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-studio-cyan underline"
                  >
                    Google Ads Settings (adssettings.google.com)
                  </a>{' '}
                  or by visiting{' '}
                  <a
                    href="https://www.aboutads.info/choices/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-studio-cyan underline"
                  >
                    www.aboutads.info
                  </a>
                  .
                </li>
                <li>
                  Signature Studio has no direct access to or control over cookies placed by
                  third-party advertisers. You may also disable cookies directly through your
                  browser settings.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">5. Log Files & Analytics</h2>
              <p>
                Like most websites, our hosting provider (Vercel) automatically collects standard
                non-personally-identifying server logs such as IP address, browser type, device
                class, referring pages, and timestamps for security, abuse prevention, and
                performance optimization.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">6. Children&apos;s Privacy</h2>
              <p>
                Signature Studio does not knowingly collect personally identifiable information from
                children under the age of 13. If you believe a child has submitted personal contact
                information through our forms, please contact us immediately and we will promptly
                remove the record.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">
                7. Your Data Rights & Policy Updates
              </h2>
              <p>
                In accordance with applicable privacy principles including India&apos;s Digital
                Personal Data Protection (DPDP) framework and global privacy standards, you may
                request access to, correction of, or deletion of any contact information you
                submitted to us by emailing{' '}
                <a
                  href="mailto:signaturestudio7006@gmail.com"
                  className="font-mono font-bold text-studio-neon hover:underline"
                >
                  signaturestudio7006@gmail.com
                </a>
                . We may update this Privacy Policy periodically; any updates will be reflected by
                the effective date at the top of this page.
              </p>
            </section>
          </div>
        </article>
      )}

      {/* ==================== TERMS OF SERVICE (FULL PAGE) ==================== */}
      {page === 'terms' && (
        <article className="space-y-6 rounded-2xl border border-studio-border bg-studio-surface p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-studio-neon/15 text-studio-neon">
              <Scale className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-white sm:text-3xl">Terms of Service</h1>
              <p className="text-xs text-studio-cyan">
                Effective Date: December 15, 2026 · Signature Studio
              </p>
            </div>
          </div>

          <div className="space-y-5 text-sm leading-relaxed text-studio-muted">
            <p>
              Welcome to <strong className="text-white">Signature Studio</strong>. By accessing or
              using our website, web tools, or mobile application, you agree to comply with and be
              bound by these Terms of Service. If you do not agree with any part of these terms,
              please discontinue use of the platform.
            </p>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">1. Permitted Use of Studio Tools</h2>
              <p>
                Signature Studio grants you a non-exclusive, revocable right to use our free online
                captioning, lyrics synchronization, and video editing tools for personal,
                educational, and commercial social media content creation (including Instagram
                Reels, YouTube Shorts, YouTube videos, and client edits). You agree not to abuse,
                scrape, reverse-engineer, overload, or bypass fair-usage rate limits on our
                serverless APIs.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">
                2. User Content & Copyright Responsibility
              </h2>
              <p>
                You retain 100% ownership of the videos, audio, and captions you create using
                Signature Studio. You are solely responsible for ensuring that you own the rights or
                have necessary licenses and permissions to use any music, lyrics, voice recordings,
                or video footage you edit and publish. Signature Studio does not host, distribute,
                or claim ownership over your exported videos.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">
                3. Fair Usage Quotas & Bring Your Own Key (BYOK)
              </h2>
              <p>
                To keep our shared Cloud AI tier free for all visitors, daily usage caps and clip
                duration limits apply to shared requests. Heavy creators may connect their own free
                third-party Groq API key, subject to Groq&apos;s own terms of service and free-tier
                rate limits, or switch to Local Offline processing on supported devices.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">
                4. Intellectual Property & Open-Source Components
              </h2>
              <p>
                The Signature Studio brand name, logo, original UI layouts, custom templates, and
                site copy belong to Signature Studio. Third-party fonts loaded via Google Fonts and
                open-source AI models remain subject to their respective open licenses.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">
                5. Service Availability & Limitation of Liability
              </h2>
              <p>
                All tools are provided on an &quot;as-is&quot; and &quot;as-available&quot; basis
                without warranties of uninterrupted uptime or 100% transcription accuracy. Because
                video rendering and draft storage rely on your browser&apos;s capabilities,
                Signature Studio shall not be liable for data loss caused by clearing browser cache,
                device crashes, or third-party API downtime.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">6. Governing Law</h2>
              <p>
                These Terms of Service are governed by and construed in accordance with the laws of
                India. Any disputes arising from the use of Signature Studio shall be subject to the
                jurisdiction of the courts in Surat, Gujarat, India.
              </p>
            </section>
          </div>
        </article>
      )}

      {/* ==================== DISCLAIMER (FULL PAGE) ==================== */}
      {page === 'disclaimer' && (
        <article className="space-y-6 rounded-2xl border border-studio-border bg-studio-surface p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-white sm:text-3xl">Disclaimer</h1>
              <p className="text-xs text-studio-cyan">
                Transparency & Usage Notice · Signature Studio
              </p>
            </div>
          </div>

          <div className="space-y-5 text-sm leading-relaxed text-studio-muted">
            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">
                1. Automated AI Transcription & Transliteration Accuracy
              </h2>
              <p>
                All captions, word-level timestamps, and Hinglish/Gujlish transliterations produced
                by Signature Studio are generated using automated speech-recognition models. Heavy
                background music, overlapping vocals, regional accents, or slang may occasionally
                result in spelling or timing errors. Creators should review and edit captions using
                our built-in Lines Editor and Word Timing tools before publishing videos publicly.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">
                2. Copyright, Music & Social Media Platform Rules
              </h2>
              <p>
                Signature Studio is strictly a technical editing utility. Using Signature Studio to
                add captions or lyrics to a song or video does not grant copyright clearance for
                that audio or footage. Creators are responsible for complying with YouTube,
                Instagram, and applicable copyright laws.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">
                3. Third-Party Services, Trademarks & External Links
              </h2>
              <p>
                Signature Studio may include links to external websites (such as Groq Console for
                optional personal API keys) and load open fonts from Google Fonts. We are not
                affiliated with, endorsed by, or responsible for the content, pricing changes, or
                availability of any external third-party service. All third-party product names and
                trademarks remain the property of their respective owners.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-white">4. Advertising Disclosure</h2>
              <p>
                To keep Signature Studio accessible at zero cost, advertisements served by third-party
                partners such as Google AdSense may appear on pages of this website. The presence of
                an advertisement does not constitute a personal endorsement by Signature Studio.
              </p>
            </section>
          </div>
        </article>
      )}

      {/* ==================== CONTACT US (FULL PAGE) ==================== */}
      {page === 'contact' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 rounded-2xl border border-studio-border bg-studio-surface p-6 sm:p-8 lg:col-span-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-studio-neon/15 text-studio-neon">
                <Mail className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold text-white">Contact Us</h1>
                <p className="text-xs text-studio-cyan">Signature Studio Support & Business</p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-studio-muted">
              Have a question about Auto Captions, found a bug on your phone or browser, need help
              setting up your free Groq API key, or want to collaborate on creator workflows? Send
              us a message anytime.
            </p>

            <div className="space-y-3 rounded-xl border border-studio-border bg-studio-bg p-4 text-xs">
              <div>
                <span className="block text-[10px] font-bold uppercase text-studio-muted">
                  Official Support Email
                </span>
                <a
                  href="mailto:signaturestudio7006@gmail.com"
                  className="mt-0.5 block font-mono text-sm font-bold text-studio-neon hover:underline"
                >
                  signaturestudio7006@gmail.com
                </a>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-studio-muted">
                  Location
                </span>
                <span className="mt-0.5 block font-semibold text-white">
                  Surat, Gujarat, India
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-studio-muted">
                  Typical Response Time
                </span>
                <span className="mt-0.5 block font-semibold text-studio-cyan">
                  Within 24–48 business hours
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-studio-border bg-studio-surface p-6 sm:p-8 lg:col-span-7">
            <h2 className="text-lg font-extrabold text-white">Send Us a Direct Message</h2>
            <p className="mt-1 text-xs text-studio-muted">
              Fill out the form below for technical support, feature requests, or agency inquiries.
            </p>

            {contactSent ? (
              <div className="mt-6 space-y-3 rounded-xl border border-studio-neon/40 bg-studio-neon/10 p-5 text-sm text-studio-neon">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-5 w-5" />
                  Thank you! Your message has been received.
                </div>
                <p className="text-xs text-white/80">
                  Our team will review your inquiry and get back to you soon.
                </p>
                <button
                  onClick={() => setContactSent(false)}
                  className="rounded-lg border border-studio-neon/50 px-3 py-1.5 text-xs font-bold text-studio-neon"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="mt-5 space-y-4 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Full name or channel name"
                      className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2.5 text-white outline-none focus:border-studio-neon"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2.5 text-white outline-none focus:border-studio-neon"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                    Topic
                  </label>
                  <select id="select-LegalPagesView-1" aria-label="LegalPagesView option 1"
                    value={contactTopic}
                    onChange={(e) => setContactTopic(e.target.value)}
                    className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2.5 text-white outline-none focus:border-studio-neon"
                  >
                    <option>General Support / Feedback</option>
                    <option>Bug Report (Mobile / PC)</option>
                    <option>Feature or Font Request</option>
                    <option>Business / Sponsorship / Agency Inquiry</option>
                    <option>Copyright / Privacy Inquiry</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-studio-muted">
                    Message *
                  </label>
                  <textarea
                    rows={5}
                    required
                    value={contactMsg}
                    onChange={(e) => setContactMsg(e.target.value)}
                    placeholder="Write your question or details here..."
                    className="w-full resize-none rounded-xl border border-studio-border bg-studio-bg p-3 text-white outline-none focus:border-studio-neon"
                  />
                </div>

                {contactError && (
                  <p className="text-[11px] font-semibold text-red-400">{contactError}</p>
                )}

                <button
                  type="submit"
                  disabled={contactSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-studio-neon to-studio-cyan px-5 py-2.5 text-xs font-extrabold text-studio-bg shadow-[0_0_20px_-4px_rgba(34,255,136,0.45)] transition hover:brightness-110 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {contactSubmitting ? 'Sending...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Bottom Legal Quick Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-studio-border pt-4 text-xs text-studio-muted">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-studio-neon" />© {new Date().getFullYear()}{' '}
          Signature Studio
        </span>
        <span className="inline-flex items-center gap-1.5">
          <FileText className="h-3.5 w-3.5 text-studio-cyan" />
          Privacy-first creator tools · Surat, India
        </span>
      </div>
    </main>
  )
}