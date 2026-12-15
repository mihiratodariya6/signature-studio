import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const DIST_DIR = path.resolve('dist')
const GUIDES_DIR = path.join(DIST_DIR, 'guides')
const SITE_URL = 'https://signature-studio-plum-nine.vercel.app'

const NAV_LINKS = [
  { href: '/guides', label: 'Creator Guides', active: true },
  { href: '/about', label: 'About Us' },
  { href: '/privacy-policy', label: 'Privacy Policy' },
  { href: '/terms', label: 'Terms of Service' },
  { href: '/disclaimer', label: 'Disclaimer' },
  { href: '/contact', label: 'Contact Us' },
]

function renderGuideArticle(article) {
  const canonicalUrl = `${SITE_URL}/guides/${article.slug}`
  const navHtml = NAV_LINKS.map(
    (item) => `<a href="${item.href}" class="tab ${item.active ? 'active' : ''}">${item.label}</a>`
  ).join('\n          ')

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#080D10" />
    <title>${article.title} — Signature Studio</title>
    <meta name="description" content="${article.description}" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
    <link rel="canonical" href="${canonicalUrl}" />
    <link rel="icon" type="image/png" href="/logo.webp" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Signature Studio" />
    <meta property="og:url" content="${canonicalUrl}" />
    <meta property="og:title" content="${article.title} — Signature Studio" />
    <meta property="og:description" content="${article.description}" />
    <meta property="og:image" content="${SITE_URL}/logo.webp" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${canonicalUrl}" />
    <meta name="twitter:title" content="${article.title}" />
    <meta name="twitter:description" content="${article.description}" />
    <style>
      :root { --bg:#080d10; --surface:#0f161b; --border:#1d2a33; --text:#f3f7fa; --muted:#9eb0be; --neon:#22ff88; --cyan:#00e5ff; }
      * { box-sizing: border-box; }
      body { margin:0; background:var(--bg); color:var(--text); font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; line-height:1.75; }
      a { color:var(--cyan); text-decoration:none; }
      a:hover { text-decoration:underline; }
      .wrap { max-width:980px; margin:0 auto; padding:24px 16px 64px; }
      .topbar { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:12px 16px; margin-bottom:24px; }
      .back-btn { display:inline-block; padding:8px 14px; border-radius:12px; border:1px solid var(--border); background:var(--bg); color:#fff; font-size:13px; font-weight:700; }
      .tabs { display:flex; flex-wrap:wrap; gap:6px; }
      .tab { padding:6px 12px; border-radius:8px; border:1px solid var(--border); background:var(--bg); color:var(--muted); font-size:12px; font-weight:700; }
      .tab.active { background:var(--neon); color:#080d10; border-color:var(--neon); }
      .card { background:var(--surface); border:1px solid var(--border); border-radius:18px; padding:28px; margin-bottom:20px; }
      .badge { display:inline-block; font-size:12px; font-weight:700; color:var(--neon); background:rgba(34,255,136,0.1); border:1px solid rgba(34,255,136,0.3); padding:4px 10px; border-radius:999px; margin-bottom:12px; }
      h1 { margin:0 0 8px; font-size:28px; line-height:1.25; }
      h2 { margin:26px 0 10px; font-size:20px; color:#fff; }
      h3 { margin:18px 0 8px; font-size:16px; color:#fff; }
      .subtitle { color:var(--cyan); font-size:13px; font-weight:600; margin:0 0 20px; }
      p, li { color:var(--muted); font-size:15px; }
      strong { color:#fff; }
      ul, ol { padding-left:22px; }
      li { margin-bottom:8px; }
      .cta-box { margin-top:28px; padding:20px; border-radius:14px; border:1px solid rgba(34,255,136,0.35); background:rgba(34,255,136,0.06); }
      .cta-box h3 { margin:0 0 6px; color:#fff; }
      .cta { display:inline-block; margin-top:10px; padding:10px 18px; border-radius:12px; background:var(--neon); color:#080d10; font-weight:800; font-size:13px; }
      footer { margin-top:28px; padding-top:16px; border-top:1px solid var(--border); display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px; font-size:12px; color:var(--muted); }
      .footer-links { display:flex; flex-wrap:wrap; gap:14px; }
    </style>
  </head>
  <body>
    <main class="wrap">
      <nav class="topbar" aria-label="Signature Studio Navigation">
        <a href="/guides" class="back-btn">&larr; All Creator Guides</a>
        <div class="tabs">
          ${navHtml}
        </div>
      </nav>

      <article class="card">
        <span class="badge">${article.category}</span>
        <h1>${article.title}</h1>
        <p class="subtitle">Published December 15, 2026 &middot; Signature Studio Creator Hub</p>
        ${article.bodyHtml}
        <div class="cta-box">
          <h3>Ready to try this workflow for free?</h3>
          <p>${article.ctaText}</p>
          <a href="${article.ctaHref}" class="cta">${article.ctaLabel} &rarr;</a>
        </div>
      </article>

      <footer>
        <span>&copy; 2026 Signature Studio &middot; Surat, Gujarat, India</span>
        <div class="footer-links">
          <a href="/">Home</a>
          <a href="/captions">Auto Captions</a>
          <a href="/vocal-separation">Vocal Splitter</a>
          <a href="/kinetic">Kinetic Typography</a>
          <a href="/background-change">Background Changer</a>
          <a href="/guides">All Guides</a>
          <a href="/privacy-policy">Privacy Policy</a>
        </div>
      </footer>
    </main>
  </body>
</html>`
}

async function run() {
  const batchFiles = ['guides-batch-1.mjs', 'guides-batch-2.mjs', 'guides-batch-3.mjs', 'guides-batch-4.mjs']
  const allArticles = []

  for (const file of batchFiles) {
    const fullPath = path.resolve('scripts', file)
    if (fs.existsSync(fullPath)) {
      const mod = await import(pathToFileURL(fullPath).href)
      if (Array.isArray(mod.default)) allArticles.push(...mod.default)
    }
  }

  if (allArticles.length === 0) {
    console.log('No guide batches found yet.')
    return
  }

  fs.mkdirSync(GUIDES_DIR, { recursive: true })
  for (const article of allArticles) {
    const outPath = path.join(GUIDES_DIR, `${article.slug}.html`)
    fs.writeFileSync(outPath, renderGuideArticle(article), 'utf8')
    console.log(`Generated guide article: dist/guides/${article.slug}.html`)
  }

  // Inject full article directory index into dist/guides.html
  const guidesIndexPath = path.join(DIST_DIR, 'guides.html')
  if (fs.existsSync(guidesIndexPath)) {
    let indexHtml = fs.readFileSync(guidesIndexPath, 'utf8')
    const listItems = allArticles
      .map(
        (a, i) =>
          `<li style="margin-bottom:12px;"><a href="/guides/${a.slug}" style="font-weight:700;color:#22ff88;">${i + 1}. ${a.title}</a><br/><span style="font-size:13px;color:#9eb0be;">${a.description}</span></li>`
      )
      .join('\n        ')

    const directorySection = `
      <section style="margin-top:28px;padding-top:20px;border-top:1px solid #1d2a33;">
        <h2>All Creator Tutorials &amp; Guides (${allArticles.length} Articles)</h2>
        <p>Browse our complete library of free step-by-step tutorials for Gujarati, Hindi, Hinglish, and English video creators:</p>
        <ul style="list-style:none;padding-left:0;">
        ${listItems}
        </ul>
      </section>
    `
    indexHtml = indexHtml.replace('</article>', `${directorySection}\n      </article>`)
    fs.writeFileSync(guidesIndexPath, indexHtml, 'utf8')
    console.log(`Updated dist/guides.html with ${allArticles.length} article links!`)
  }
}

run()
