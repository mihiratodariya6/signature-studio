import fs from 'node:fs'
import path from 'node:path'

const HOST = 'signature-studio-plum-nine.vercel.app'
const KEY = "ae94a657d60d45159335164c6252acbb"
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`
const ENDPOINT = 'https://api.indexnow.org/indexnow'
const SITEMAP_PATH = path.resolve('public', 'sitemap.xml')

function extractUrlsFromSitemap(xmlText) {
  const matches = [...xmlText.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)]
  return [...new Set(matches.map((m) => m[1].trim()).filter(Boolean))]
}

async function run() {
  const xml = fs.readFileSync(SITEMAP_PATH, 'utf8')
  const urlList = extractUrlsFromSitemap(xml)
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList }),
  })
  console.log('Submitted URLs:', urlList.length, '| Status:', res.status, res.statusText)
  const body = await res.text()
  if (body) console.log('Response:', body)
}

run().catch(console.error)
