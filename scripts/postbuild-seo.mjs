import fs from 'node:fs'
import path from 'node:path'

const DIST_DIR = path.resolve('dist')
const SITE_URL = 'https://signature-studio-plum-nine.vercel.app'
const EMAIL = 'signaturestudio7006@gmail.com'

const NAV_LINKS = [
  { slug: 'guides', label: 'Creator Guides' },
  { slug: 'about', label: 'About Us' },
  { slug: 'privacy-policy', label: 'Privacy Policy' },
  { slug: 'terms', label: 'Terms of Service' },
  { slug: 'disclaimer', label: 'Disclaimer' },
  { slug: 'contact', label: 'Contact Us' },
]

function renderStaticPage({ slug, title, description, heading, subtitle, bodyHtml }) {
  const canonicalUrl = `${SITE_URL}/${slug}`
  const navHtml = NAV_LINKS.map((item) => {
    const active = item.slug === slug
    return `<a href="/${item.slug}" class="tab ${active ? 'active' : ''}">${item.label}</a>`
  }).join('\n          ')

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#080D10" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
    <link rel="canonical" href="${canonicalUrl}" />
    <link rel="icon" type="image/png" href="/logo.png" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Signature Studio" />
    <meta property="og:url" content="${canonicalUrl}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${SITE_URL}/logo.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${canonicalUrl}" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <style>
      :root {
        --bg: #080d10;
        --surface: #0f161b;
        --border: #1d2a33;
        --text: #f3f7fa;
        --muted: #9eb0be;
        --neon: #22ff88;
        --cyan: #00e5ff;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        background: var(--bg);
        color: var(--text);
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        line-height: 1.7;
      }
      a { color: var(--cyan); text-decoration: none; }
      a:hover { text-decoration: underline; }
      .wrap { max-width: 980px; margin: 0 auto; padding: 24px 16px 64px; }
      .topbar {
        display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
        gap: 12px; background: var(--surface); border: 1px solid var(--border);
        border-radius: 16px; padding: 12px 16px; margin-bottom: 24px;
      }
      .back-btn {
        display: inline-block; padding: 8px 14px; border-radius: 12px;
        border: 1px solid var(--border); background: var(--bg); color: #fff;
        font-size: 13px; font-weight: 700;
      }
      .tabs { display: flex; flex-wrap: wrap; gap: 6px; }
      .tab {
        padding: 6px 12px; border-radius: 8px; border: 1px solid var(--border);
        background: var(--bg); color: var(--muted); font-size: 12px; font-weight: 700;
      }
      .tab.active { background: var(--neon); color: #080d10; border-color: var(--neon); }
      .card {
        background: var(--surface); border: 1px solid var(--border);
        border-radius: 18px; padding: 28px; margin-bottom: 20px;
      }
      h1 { margin: 0 0 6px; font-size: 28px; line-height: 1.25; }
      h2 { margin: 24px 0 10px; font-size: 19px; color: #fff; }
      h3 { margin: 18px 0 8px; font-size: 16px; color: #fff; }
      .subtitle { color: var(--cyan); font-size: 13px; font-weight: 600; margin: 0 0 18px; }
      p, li { color: var(--muted); font-size: 15px; }
      strong { color: #fff; }
      ul, ol { padding-left: 22px; }
      li { margin-bottom: 8px; }
      .cta {
        display: inline-block; margin-top: 12px; padding: 10px 18px; border-radius: 12px;
        background: var(--neon); color: #080d10; font-weight: 800; font-size: 13px;
      }
      .field { margin-bottom: 14px; }
      label { display: block; font-size: 12px; font-weight: 700; color: var(--muted); margin-bottom: 6px; text-transform: uppercase; }
      input, select, textarea {
        width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--border);
        background: var(--bg); color: #fff; font-size: 14px;
      }
      button.cta { border: 0; cursor: pointer; }
      footer {
        margin-top: 28px; padding-top: 16px; border-top: 1px solid var(--border);
        display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px;
        font-size: 12px; color: var(--muted);
      }
      .footer-links { display: flex; flex-wrap: wrap; gap: 14px; }
    </style>
  </head>
  <body>
    <main class="wrap">
      <nav class="topbar" aria-label="Signature Studio Navigation">
        <a href="/" class="back-btn">&larr; Back to Studio</a>
        <div class="tabs">
          ${navHtml}
        </div>
      </nav>

      <article class="card">
        <h1>${heading}</h1>
        <p class="subtitle">${subtitle}</p>
        ${bodyHtml}
      </article>

      <footer>
        <span>&copy; 2026 Signature Studio &middot; Surat, Gujarat, India</span>
        <div class="footer-links">
          <a href="/captions">Auto Captions</a>
          <a href="/vocal-separation">Vocal Splitter</a>
          <a href="/background-change">Background Changer</a>
          <a href="/guides">Guides</a>
          <a href="/privacy-policy">Privacy Policy</a>
          <a href="/terms">Terms</a>
          <a href="/contact">Contact</a>
        </div>
      </footer>
    </main>
  </body>
</html>`
}

const STATIC_PAGES = [
  {
    slug: 'guides',
    title: 'Creator Guides: Auto Captions, Lyric Videos & Video SEO — Signature Studio',
    description:
      'Step-by-step tutorials for Gujarati, Hindi, Hinglish & English Reels captions, clean lyric videos without watermarks, and YouTube SRT subtitle SEO.',
    heading: 'Creator Guides: Viral Auto Captions, Lyric Videos & Video SEO',
    subtitle: 'Signature Studio Learning Hub · Practical Tutorials for Indian & Global Creators',
    bodyHtml: `
      <p>Practical, step-by-step tutorials for Instagram Reels, YouTube Shorts, and regional Indian video creators working in Gujarati, Hindi, Hinglish, and English.</p>

      <h2>Guide 01: How Word-by-Word Animated Captions Boost Retention on Instagram Reels &amp; YouTube Shorts</h2>
      <p>A large share of short-form viewers scroll Instagram Reels and YouTube Shorts on mute or low volume while commuting, studying, or working. Static two-line subtitles at the very bottom of the screen often get hidden behind app icons, descriptions, and like or share buttons. Dynamic word-by-word animated captions solve both problems by anchoring viewer attention right inside the safe central viewing zone.</p>
      <ul>
        <li><strong>Keep lines short (3 to 5 words):</strong> Short phrase bursts match natural speaking cadence and prevent visual clutter on 9:16 vertical screens. Use the Auto Break tool in Signature Studio to split long sentences cleanly.</li>
        <li><strong>Use Mixed Dual-Font Emphasis:</strong> Pairing a bold sans-serif font like Montserrat Black with an italic script accent on emotional or action words creates a professional editorial rhythm without distracting background boxes.</li>
        <li><strong>Respect the Vertical Safe Zone:</strong> Position captions around 65% to 78% from the top (or centered at 50% for lyric videos) so platform overlays never cover your text.</li>
        <li><strong>Match Script to Your Audience:</strong> For pan-India Reels, English ABC transliteration (Hinglish and Gujlish) is fastest to read on mobile, while poetic shayari, bhajans, and regional storytelling perform strongly in native Gujarati or Hindi Devanagari fonts such as Shrikhand and Rozha One.</li>
      </ul>
      <a href="/captions" class="cta">Try Auto Captions Now &rarr;</a>

      <h2>Guide 02: How to Create Clean Lyric Videos in Hindi, Gujarati &amp; English Without Watermarks</h2>
      <p>Music clips behave very differently from spoken podcasts because background drums, bass, and reverb can confuse standard speech recognition tools. Follow this reliable workflow in Signature Studio to lock every lyric line to the exact musical beat.</p>
      <ol>
        <li><strong>Select Song / Lyrics Mode + Vocal EQ Focus:</strong> Turn on Vocal EQ Focus before generating captions. This trims heavy low-end bass and harsh treble so vocal frequencies stand out clearly for AI transcription.</li>
        <li><strong>Pick Pure Plain Text or Aesthetic Karaoke:</strong> Choose Default Plain Text or Plain Lyric Center for minimalist lyrics, or pick from 1,388+ templates and 210+ Google Fonts for animated music Reels.</li>
        <li><strong>Use Tap-to-Sync or .LRC for 100% Exact Lyrics:</strong> Open the Lyrics Sync tab, paste official lyrics or an .LRC file, tap Spacebar on each beat, and run Align Words to tighten timing.</li>
        <li><strong>Export in 1080p Full HD:</strong> Render directly inside your browser with zero watermarks and zero server queues.</li>
      </ol>

      <h2>Guide 03: Why Exporting .SRT Subtitle Files Improves YouTube Search Rankings &amp; Watch Time</h2>
      <p>Burned-in animated captions look great on Instagram and WhatsApp Status, while YouTube long-form videos benefit massively from uploading a dedicated .SRT closed caption track alongside your video. Search crawlers read the exact spoken keywords inside your .SRT file, helping your video rank for regional search queries and reach auto-translated global audiences.</p>
      <p>Inside Signature Studio, you can edit misspelled names, run Auto Punctuate, fix overlapping timestamps in one click, and export a standards-compliant SubRip (.SRT) file ready for YouTube Studio, Premiere Pro, DaVinci Resolve, or CapCut.</p>
    `,
  },
  {
    slug: 'about',
    title: 'About Signature Studio — Free AI Video & Caption Suite for Indian Creators',
    description:
      'Learn about Signature Studio, built in Surat, Gujarat, India to provide free browser-based AI Auto Captions, Vocal Splitter, Kinetic Typography, and Video Background Changer.',
    heading: 'About Signature Studio',
    subtitle: 'Create. Caption. Inspire. — Built in Surat, Gujarat, India',
    bodyHtml: `
      <h2>Our Mission</h2>
      <p>Signature Studio was created to remove the financial and technical barriers facing independent video creators, lyric editors, educators, students, and small businesses. Most modern captioning and video editing platforms lock essential features — such as regional Indian fonts, HD export, or clean watermark-free lyrics — behind expensive recurring subscriptions or heavy desktop installations.</p>
      <p>Our goal is simple: deliver a fast, browser-native AI creator suite that works reliably on both Android phones and desktop computers for free, while giving creators full control over typography, timing, and privacy.</p>

      <h2>Designed Specifically for Indian &amp; Global Creators</h2>
      <p>Indian creators regularly blend Gujarati, Hindi, Hinglish, Gujlish, and English within the same 30-second Reel. Signature Studio supports regional workflows natively:</p>
      <ul>
        <li><strong>Smart Multi-Script Auto Captions:</strong> Generate word-by-word captions in original Gujarati or Hindi Devanagari script, English, or automatic Hinglish/Gujlish transliteration.</li>
        <li><strong>1,388+ Pro Templates &amp; 210+ Google Fonts:</strong> Includes flagship Reels styles, mixed dual-font layouts, lyric templates, and dedicated Gujarati and Hindi display fonts.</li>
        <li><strong>Browser-Based Vocal &amp; Instrumental Splitter:</strong> Separate vocals and instrumental background music locally inside your browser with zero server storage.</li>
        <li><strong>AI Video Background Changer:</strong> Segment subjects frame-by-frame locally with MediaPipe and replace backgrounds with solid colors, gradients, blur, or custom images.</li>
        <li><strong>Kinetic Typography, Script to Video &amp; Voice Studio:</strong> Build animated text videos and multilingual voiceovers right in your browser.</li>
      </ul>

      <h2>Privacy-First Architecture</h2>
      <p>Video preview rendering, drag-and-resize caption placement, vocal splitting, background replacement, and HD MP4/WebM export run locally inside your browser. Your personal videos stay on your device and are never permanently stored on our servers.</p>
      <a href="/contact" class="cta">Contact Signature Studio &rarr;</a>
    `,
  },
  {
    slug: 'privacy-policy',
    title: 'Privacy Policy — Signature Studio',
    description:
      'Signature Studio Privacy Policy explaining temporary media processing, zero permanent video storage, BYOK API keys, Google AdSense cookies, and DPDP user rights.',
    heading: 'Privacy Policy',
    subtitle: 'Effective Date: December 15, 2026 · Signature Studio',
    bodyHtml: `
      <p>At <strong>Signature Studio</strong> ("we," "our," or "us"), protecting the privacy of our creators and visitors is one of our highest priorities. This Privacy Policy explains what information is processed when you use Signature Studio, how temporary media files are handled, and how third-party advertising partners such as Google AdSense use cookies.</p>

      <h2>1. Video Files, Audio Extraction &amp; Zero Permanent Storage</h2>
      <p>Signature Studio is built with a privacy-first local-processing architecture. When you select a video or audio file in our dashboard, Auto Caption Studio, Vocal Splitter, or Background Changer, the original file remains inside your browser's temporary memory and optional local IndexedDB draft storage on your own device. Once you export your finished file or close/clear your session, temporary data is cleared automatically.</p>
      <p>When you choose Cloud AI transcription, your browser extracts only a lightweight temporary 16kHz mono audio stream (never your full video frames) and sends it securely over HTTPS to our transcription endpoint powered by Groq Whisper API. This temporary audio stream is used solely to return text and word timestamps and is never permanently stored, indexed, or sold by Signature Studio. Browser-based Vocal Separation and MediaPipe Background Replacement run locally on your device.</p>

      <h2>2. Personal API Keys (Bring Your Own Key — BYOK)</h2>
      <p>Users who choose to enter their own free third-party Groq API key do so voluntarily. Your personal API key is saved exclusively inside your browser's localStorage on your own device. We do not store personal API keys in any backend database, and you can delete your saved key at any time with one click.</p>

      <h2>3. Information You Voluntarily Provide (Contact &amp; Waitlist Forms)</h2>
      <p>If you submit your name, email address, or support inquiry through our Contact Us form, we use that information strictly to respond to your message or provide requested support. We never sell, rent, or trade your personal contact details to third-party marketers.</p>

      <h2>4. Google AdSense, DoubleClick Cookie &amp; Third-Party Advertising</h2>
      <p>To keep Signature Studio free for creators, we may display advertisements served by <strong>Google AdSense</strong> and Google-certified third-party ad networks.</p>
      <ul>
        <li>Third-party vendors, including Google, use cookies (including the DoubleClick DART cookie) to serve ads based on a user's prior visits to Signature Studio or other websites across the internet.</li>
        <li>Google's use of advertising cookies enables it and its partners to serve relevant ads to visitors based on their browsing activity.</li>
        <li>Users may opt out of personalized advertising at any time by visiting <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer">Google Ads Settings (adssettings.google.com)</a> or <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer">www.aboutads.info</a>.</li>
        <li>Signature Studio has no direct access to or control over cookies placed by third-party advertisers. You may disable cookies directly through your browser settings.</li>
      </ul>

      <h2>5. Log Files &amp; Hosting Analytics</h2>
      <p>Like most websites, our hosting provider (Vercel) automatically collects standard non-personally-identifying server logs such as IP address, browser type, device class, referring pages, and timestamps for security, abuse prevention, and performance optimization.</p>

      <h2>6. Children's Privacy</h2>
      <p>Signature Studio does not knowingly collect personally identifiable information from children under the age of 13. If you believe a child has submitted personal contact information through our forms, please contact us immediately so we can promptly remove the record.</p>

      <h2>7. Your Data Rights &amp; Contact</h2>
      <p>In accordance with applicable privacy principles including India's Digital Personal Data Protection (DPDP) framework and global privacy standards, you may request access to, correction of, or deletion of any contact information you submitted to us by emailing <a href="mailto:${EMAIL}"><strong>${EMAIL}</strong></a>. We may update this Privacy Policy periodically; updates will be reflected by the effective date at the top of this page.</p>
    `,
  },
  {
    slug: 'terms',
    title: 'Terms of Service — Signature Studio',
    description:
      'Terms of Service governing permitted use, user content ownership, fair usage quotas, intellectual property, and Indian governing law for Signature Studio.',
    heading: 'Terms of Service',
    subtitle: 'Effective Date: December 15, 2026 · Signature Studio',
    bodyHtml: `
      <p>Welcome to <strong>Signature Studio</strong>. By accessing or using our website, web tools, or mobile web application, you agree to comply with and be bound by these Terms of Service. If you do not agree with any part of these terms, please discontinue use of the platform.</p>

      <h2>1. Permitted Use of Studio Tools</h2>
      <p>Signature Studio grants you a non-exclusive, revocable right to use our free online captioning, vocal splitting, background changing, kinetic typography, voice studio, and video editing tools for personal, educational, and commercial social media content creation (including Instagram Reels, YouTube Shorts, YouTube videos, and client edits). You agree not to abuse, scrape, reverse-engineer, overload, or bypass fair-usage rate limits on our serverless APIs.</p>

      <h2>2. User Content &amp; Copyright Responsibility</h2>
      <p>You retain 100% ownership of the videos, audio, and captions you create using Signature Studio. You are solely responsible for ensuring that you own the rights or have necessary licenses and permissions to use any music, lyrics, voice recordings, or video footage you edit and publish. Signature Studio does not host, distribute, or claim ownership over your exported files.</p>

      <h2>3. Fair Usage Quotas &amp; Bring Your Own Key (BYOK)</h2>
      <p>To keep our shared Cloud AI tier free for all visitors, daily usage caps and clip duration limits apply to shared requests. Heavy creators may connect their own free third-party Groq API key, subject to Groq's own terms of service and free-tier rate limits, or use local browser processing where supported.</p>

      <h2>4. Intellectual Property &amp; Open-Source Components</h2>
      <p>The Signature Studio brand name, logo, original UI layouts, custom templates, and site copy belong to Signature Studio. Third-party fonts loaded via Google Fonts and open-source libraries remain subject to their respective open licenses.</p>

      <h2>5. Service Availability &amp; Limitation of Liability</h2>
      <p>All tools are provided on an "as-is" and "as-available" basis without warranties of uninterrupted uptime or 100% transcription accuracy. Because video rendering and draft storage rely on your browser's capabilities, Signature Studio shall not be liable for data loss caused by clearing browser cache, device crashes, or third-party API downtime.</p>

      <h2>6. Governing Law &amp; Contact</h2>
      <p>These Terms of Service are governed by and construed in accordance with the laws of India. Any disputes arising from the use of Signature Studio shall be subject to the jurisdiction of the courts in Surat, Gujarat, India. For questions, email <a href="mailto:${EMAIL}"><strong>${EMAIL}</strong></a>.</p>
    `,
  },
  {
    slug: 'disclaimer',
    title: 'Disclaimer — Signature Studio',
    description:
      'Transparency notice covering AI transcription accuracy, copyright responsibility, third-party services, and advertising disclosures on Signature Studio.',
    heading: 'Disclaimer',
    subtitle: 'Transparency & Usage Notice · Signature Studio',
    bodyHtml: `
      <h2>1. Automated AI Transcription &amp; Transliteration Accuracy</h2>
      <p>All captions, word-level timestamps, and Hinglish/Gujlish transliterations produced by Signature Studio are generated using automated speech-recognition models. Heavy background music, overlapping vocals, regional accents, or slang may occasionally result in spelling or timing errors. Creators should review and edit captions using our built-in Lines Editor and Word Timing tools before publishing videos publicly.</p>

      <h2>2. Copyright, Music &amp; Social Media Platform Rules</h2>
      <p>Signature Studio is strictly a technical editing utility. Using Signature Studio to add captions, separate vocals, or edit a song or video does not grant copyright clearance for that audio or footage. Creators are solely responsible for complying with YouTube, Instagram, and applicable copyright laws.</p>

      <h2>3. Third-Party Services, Trademarks &amp; External Links</h2>
      <p>Signature Studio may include links to external websites (such as Groq Console for optional personal API keys) and load open fonts from Google Fonts. We are not affiliated with, endorsed by, or responsible for the content, pricing changes, or availability of any external third-party service. All third-party product names and trademarks remain the property of their respective owners.</p>

      <h2>4. Advertising Disclosure</h2>
      <p>To keep Signature Studio accessible at zero cost, advertisements served by third-party partners such as Google AdSense may appear on pages of this website. The presence of an advertisement does not constitute a personal endorsement by Signature Studio.</p>
    `,
  },
  {
    slug: 'contact',
    title: 'Contact Us — Signature Studio Support & Business Inquiries',
    description:
      'Contact Signature Studio in Surat, Gujarat, India for technical support, bug reports, feature requests, privacy inquiries, or business collaborations.',
    heading: 'Contact Signature Studio',
    subtitle: 'Support, Bug Reports, Feature Requests & Business Inquiries',
    bodyHtml: `
      <p>Have a question about Auto Captions, Vocal Splitter, or Background Changer? Found a bug on your phone or browser, or want to collaborate on creator workflows? Reach out to us anytime.</p>
      <ul>
        <li><strong>Official Support Email:</strong> <a href="mailto:${EMAIL}">${EMAIL}</a></li>
        <li><strong>Location:</strong> Surat, Gujarat, India</li>
        <li><strong>Typical Response Time:</strong> Within 24–48 business hours</li>
      </ul>

      <h2>Send Us a Direct Message</h2>
      <form action="https://formsubmit.co/${EMAIL}" method="POST">
        <input type="hidden" name="_subject" value="Signature Studio Contact Form" />
        <input type="hidden" name="_template" value="table" />
        <input type="hidden" name="_next" value="${SITE_URL}/contact" />
        <div class="field">
          <label for="name">Your Name *</label>
          <input id="name" name="name" type="text" required placeholder="Full name or channel name" />
        </div>
        <div class="field">
          <label for="email">Email Address *</label>
          <input id="email" name="email" type="email" required placeholder="you@example.com" />
        </div>
        <div class="field">
          <label for="topic">Topic</label>
          <select id="topic" name="topic">
            <option>General Support / Feedback</option>
            <option>Bug Report (Mobile / PC)</option>
            <option>Feature or Font Request</option>
            <option>Business / Sponsorship / Agency Inquiry</option>
            <option>Copyright / Privacy Inquiry</option>
          </select>
        </div>
        <div class="field">
          <label for="message">Message *</label>
          <textarea id="message" name="message" rows="5" required placeholder="Include which tool you used and your question..."></textarea>
        </div>
        <button type="submit" class="cta">Send Message</button>
      </form>
    `,
  },
]

const TOOL_PAGES = [
  {
    slug: 'captions',
    title: 'Free AI Auto Captions & Lyrics Studio (Gujarati, Hindi, English) — Signature Studio',
    description:
      'Generate word-by-word animated auto captions for Instagram Reels, YouTube Shorts & lyric videos in Gujarati, Hindi, Hinglish & English with 1,388+ templates and 210+ fonts.',
    fallbackHtml: `
      <main style="max-width:860px;margin:40px auto;padding:24px;color:#f3f7fa;font-family:system-ui,sans-serif">
        <h1>AI Auto Captions &amp; Lyrics Studio — Signature Studio</h1>
        <p>Create word-by-word animated captions in Gujarati, Hindi, Hinglish, Gujlish, and English directly in your browser. Includes 1,388+ templates, 210+ Google Fonts, .SRT &amp; .LRC sync, and 1080p watermark-free export.</p>
      </main>`,
  },
  {
    slug: 'kinetic',
    title: 'Free Kinetic Typography & Lyric Video Maker Online — Signature Studio',
    description:
      'Design animated kinetic typography videos with 3D depth, metallic gradients, pop-up, zoom, bounce, and typewriter animations in Gujarati, Hindi, and English.',
    fallbackHtml: `
      <main style="max-width:860px;margin:40px auto;padding:24px;color:#f3f7fa;font-family:system-ui,sans-serif">
        <h1>Kinetic Typography Studio — Signature Studio</h1>
        <p>Create animated lyric and quote videos with custom keyframes, cubic bezier easing, 3D typography, and 210+ Google Fonts directly in your browser.</p>
      </main>`,
  },
  {
    slug: 'script',
    title: 'Free Script to Video Studio Online — Signature Studio',
    description:
      'Convert Gujarati, Hindi, and English scripts into narrated, scene-by-scene animated videos with local media library, voiceover recording, captions, and HD export.',
    fallbackHtml: `
      <main style="max-width:860px;margin:40px auto;padding:24px;color:#f3f7fa;font-family:system-ui,sans-serif">
        <h1>Script to Video Studio — Signature Studio</h1>
        <p>Turn written scripts in Gujarati, Hindi, or English into narrated multi-scene videos with synchronized subtitles, background music, and cinematic grading.</p>
      </main>`,
  },
  {
    slug: 'tts',
    title: 'Signature Voice Studio — Free Multilingual Text to Speech Online',
    description:
      'Generate natural voiceovers and audio narration in Gujarati, Hindi, and English directly in your browser with WAV download and studio controls.',
    fallbackHtml: `
      <main style="max-width:860px;margin:40px auto;padding:24px;color:#f3f7fa;font-family:system-ui,sans-serif">
        <h1>Signature Voice Studio (TTS) — Signature Studio</h1>
        <p>Convert text scripts into clear voiceovers and downloadable audio tracks directly in your browser for Reels, Shorts, and educational videos.</p>
      </main>`,
  },
  {
    slug: 'vocal-separation',
    title: 'Free Online Vocal & Instrumental Splitter (No Upload Storage) — Signature Studio',
    description:
      'Separate vocals and background instrumental music from songs directly inside your browser with Web Audio API processing and instant WAV downloads.',
    fallbackHtml: `
      <main style="max-width:860px;margin:40px auto;padding:24px;color:#f3f7fa;font-family:system-ui,sans-serif">
        <h1>Vocal &amp; Instrumental Audio Splitter — Signature Studio</h1>
        <p>Split any MP3, WAV, M4A, or MP4 audio track into separate Vocals and Instrumental karaoke WAV files directly in your browser with zero permanent file storage.</p>
      </main>`,
  },
  {
    slug: 'background-change',
    title: 'Free AI Video Background Remover & Changer Online — Signature Studio',
    description:
      'Remove and replace video backgrounds locally in your browser using MediaPipe SelfieSegmentation with custom colors, gradients, blur, or images.',
    fallbackHtml: `
      <main style="max-width:860px;margin:40px auto;padding:24px;color:#f3f7fa;font-family:system-ui,sans-serif">
        <h1>AI Video Background Changer — Signature Studio</h1>
        <p>Segment people from video frames locally using MediaPipe AI and replace the background with solid colors, gradients, blur, or custom images directly in your browser.</p>
      </main>`,
  },
]

const CANONICAL_SYNC_SCRIPT = `
    <script>
      (function () {
        var ORIGIN = '${SITE_URL}';
        function syncCanonical() {
          var cleanPath = window.location.pathname.replace(/\\/+$/, '') || '/';
          var targetUrl = cleanPath === '/' ? ORIGIN + '/' : ORIGIN + cleanPath;
          var link = document.querySelector('link[rel="canonical"]');
          if (!link) {
            link = document.createElement('link');
            link.setAttribute('rel', 'canonical');
            document.head.appendChild(link);
          }
          link.setAttribute('href', targetUrl);
          var ogUrl = document.querySelector('meta[property="og:url"]');
          if (ogUrl) ogUrl.setAttribute('content', targetUrl);
        }
        syncCanonical();
        var origPush = history.pushState;
        history.pushState = function () {
          origPush.apply(history, arguments);
          syncCanonical();
        };
        var origReplace = history.replaceState;
        history.replaceState = function () {
          origReplace.apply(history, arguments);
          syncCanonical();
        };
        window.addEventListener('popstate', syncCanonical);
      })();
    </script>`

// 1. Write 6 standalone zero-JS static HTML pages
for (const page of STATIC_PAGES) {
  const html = renderStaticPage(page)
  fs.writeFileSync(path.join(DIST_DIR, `${page.slug}.html`), html, 'utf8')
  fs.mkdirSync(path.join(DIST_DIR, page.slug), { recursive: true })
  fs.writeFileSync(path.join(DIST_DIR, page.slug, 'index.html'), html, 'utf8')
  console.log(`Generated static SEO page: dist/${page.slug}.html & dist/${page.slug}/index.html`)
}

// 2. Patch dist/index.html with canonical sync + crawlable home fallback inside #root
const baseIndexPath = path.join(DIST_DIR, 'index.html')
let baseIndexHtml = fs.readFileSync(baseIndexPath, 'utf8')

if (!baseIndexHtml.includes('function syncCanonical()')) {
  baseIndexHtml = baseIndexHtml.replace('</head>', `${CANONICAL_SYNC_SCRIPT}\n  </head>`)
}

const homeFallback = `<div id="root"><main style="max-width:900px;margin:40px auto;padding:24px;color:#f3f7fa;font-family:system-ui,sans-serif"><h1>Signature Studio — Free AI Auto Captions, Vocal Splitter &amp; Creator Video Suite</h1><p>Browser-based AI Auto Captions, Kinetic Typography, Script to Video, Signature Voice Studio, Vocal &amp; Instrumental Splitter, and AI Video Background Changer built for Gujarati, Hindi, Hinglish, and English creators.</p><nav><a href="/captions">Auto Captions</a> | <a href="/kinetic">Kinetic Typography</a> | <a href="/script">Script to Video</a> | <a href="/tts">Voice Studio</a> | <a href="/vocal-separation">Vocal Splitter</a> | <a href="/background-change">Background Changer</a> | <a href="/guides">Creator Guides</a> | <a href="/about">About Us</a> | <a href="/privacy-policy">Privacy Policy</a> | <a href="/terms">Terms of Service</a> | <a href="/disclaimer">Disclaimer</a> | <a href="/contact">Contact Us</a></nav></main></div>`

fs.writeFileSync(
  baseIndexPath,
  baseIndexHtml.replace('<div id="root"></div>', homeFallback),
  'utf8'
)
console.log('Updated dist/index.html with canonical sync & crawlable root fallback')

// 3. Generate prerendered tool shells with self-referencing canonicals & metadata
for (const tool of TOOL_PAGES) {
  const url = `${SITE_URL}/${tool.slug}`
  let html = baseIndexHtml
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${tool.title}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/>/,
      `<meta name="description" content="${tool.description}" />`
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
      `<link rel="canonical" href="${url}" />`
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:url" content="${url}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[\s\S]*?"\s*\/>/,
      `<meta property="og:title" content="${tool.title}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[\s\S]*?"\s*\/>/,
      `<meta property="og:description" content="${tool.description}" />`
    )
    .replace(
      /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:url" content="${url}" />`
    )
    .replace('<div id="root"></div>', `<div id="root">${tool.fallbackHtml}</div>`)

  fs.writeFileSync(path.join(DIST_DIR, `${tool.slug}.html`), html, 'utf8')
  fs.mkdirSync(path.join(DIST_DIR, tool.slug), { recursive: true })
  fs.writeFileSync(path.join(DIST_DIR, tool.slug, 'index.html'), html, 'utf8')
  console.log(`Generated prerendered tool route: dist/${tool.slug}.html & dist/${tool.slug}/index.html`)
}
