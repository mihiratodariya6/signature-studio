import fs from 'node:fs'

const SITE_URL = 'https://signature-studio-plum-nine.vercel.app'
const GUIDE_SLUGS = [
  'gujarati-captions-reels',
  'hindi-auto-captions-youtube-shorts',
  'separate-vocals-from-song-free',
  'kinetic-typography-lyric-videos',
  'hinglish-gujlish-subtitles-engagement',
  'best-fonts-reels-captions-2026',
  'change-video-background-without-green-screen',
  'word-by-word-captions-vs-normal-subtitles',
  'free-alternative-to-capcut-captions',
  'export-srt-files-for-youtube',
  'vertical-vs-square-vs-horizontal-video-format',
  'ai-captions-boost-watch-time',
  'turn-script-into-voiceover-video-free',
  'top-10-caption-styles-instagram-reels',
  'make-karaoke-style-lyric-video-free',
  'gujarati-content-creators-tools-2026',
  'remove-background-noise-vlogs-free',
  'why-captions-increase-social-media-reach',
  'beginners-guide-first-viral-reel',
  'breaking-news-style-captions-videos',
]

// 1. Update vercel.json with all 20 /guides/<slug> rewrites & Cache-Control headers
const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'))
const existingHeaderSources = new Set((vercel.headers || []).map((h) => h.source))
for (const slug of GUIDE_SLUGS) {
  const src = `/guides/${slug}`
  if (!existingHeaderSources.has(src)) {
    vercel.headers.push({
      source: src,
      headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }],
    })
  }
}

const catchAll = vercel.rewrites.pop()
const existingRewriteSources = new Set(vercel.rewrites.map((r) => r.source))
for (const slug of GUIDE_SLUGS) {
  const src = `/guides/${slug}`
  if (!existingRewriteSources.has(src)) {
    vercel.rewrites.push({ source: src, destination: `/guides/${slug}.html` })
  }
}
vercel.rewrites.push(catchAll)
fs.writeFileSync('vercel.json', JSON.stringify(vercel, null, 2) + '\n', 'utf8')
console.log('Updated vercel.json with 20 /guides/<slug> rewrites!')

// 2. Update public/sitemap.xml with all 20 guide URLs
let sitemap = fs.readFileSync('public/sitemap.xml', 'utf8')
for (const slug of GUIDE_SLUGS) {
  const loc = `${SITE_URL}/guides/${slug}`
  if (!sitemap.includes(loc)) {
    const entry = `  <url>\n    <loc>${loc}</loc>\n    <lastmod>2026-12-15</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>\n`
    sitemap = sitemap.replace('</urlset>', `${entry}</urlset>`)
  }
}
fs.writeFileSync('public/sitemap.xml', sitemap, 'utf8')
console.log('Updated public/sitemap.xml with 20 guide URLs!')
