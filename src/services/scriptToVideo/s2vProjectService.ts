import {
  DEFAULT_S2V_EXPORT_SETTINGS,
  DEFAULT_S2V_SUBTITLE_STYLE,
  S2V_ASPECT_DIMENSIONS,
  S2V_CATEGORIES,
  type S2VAspectRatio,
  type S2VCategory,
  type S2VLanguage,
  type S2VProjectSummary,
  type ScriptToVideoProject,
} from '../../types/scriptToVideo'
import { getTotalScenesDuration, parseScriptIntoScenesLocal } from './scriptParserService'

const DB_NAME = 'signature_studio_s2v_projects_v1'
const DB_VERSION = 1
const STORE_NAME = 'projects'
const FALLBACK_KEY = 'sig_studio_s2v_projects_fallback_v1'

export const STARTER_SCRIPTS: Record<S2VLanguage, string> = {
  'en-IN': `Stop scrolling for 10 seconds and watch how creators turn simple scripts into studio-grade videos.

First, write or paste your story in English, Hindi, or Gujarati.

Next, organize your scenes, attach your photos or video clips, and record a crisp voiceover.

Add background music, animated subtitles, and smooth transitions — then export right from your browser.`,
  'hi-IN': `सिर्फ 10 सेकंड रुकिए और देखिए कैसे एक साधारण स्क्रिप्ट से प्रोफेशनल वीडियो बनता है।

सबसे पहले अपनी कहानी या स्क्रिप्ट यहाँ पेस्ट करें और ऑटोमैटिक सीन बनाएं।

अब हर सीन में अपनी फोटो या वीडियो क्लिप जोड़ें और अपनी आवाज़ में वॉइसओवर रिकॉर्ड करें।

बैकग्राउंड म्यूज़िक, सबटाइटल और ट्रांज़िशन लगाकर सीधा अपने ब्राउज़र से वीडियो एक्सपोर्ट करें।`,
  'gu-IN': `ફક્ત 10 સેકન્ડ રોકાઓ અને જુઓ કે સાદી સ્ક્રિપ્ટમાંથી પ્રોફેશનલ વિડિયો કેવી રીતે બને છે.

સૌપ્રથમ તમારી સ્ક્રિપ્ટ ગુજરાતી, હિન્દી અથવા અંગ્રેજીમાં અહીં લખો કે પેસ્ટ કરો.

હવે દરેક સીનમાં તમારા ફોટા અથવા વિડિયો ક્લિપ્સ ઉમેરો અને માઇકથી વોઇસઓવર રેકોર્ડ કરો.

બેકગ્રાઉન્ડ મ્યુઝિક, સબટાઇટલ અને સ્મૂથ ટ્રાન્ઝિશન ઉમેરીને સીધો વિડિયો એક્સપોર્ટ કરો.`,
}

function stripRuntimeUrls(project: ScriptToVideoProject): ScriptToVideoProject {
  // Never store ephemeral objectUrl blobs inside project JSON — blobs live in IndexedDB media store
  return {
    ...project,
    mediaLibrary: project.mediaLibrary.map((asset) => {
      const rest = { ...asset }
      delete rest.objectUrl
      return rest
    }),
    audioTracks: project.audioTracks.map((track) => {
      const rest = { ...track }
      delete rest.objectUrl
      return rest
    }),
    updatedAt: Date.now(),
  }
}

export function createNewS2VProject(opts?: {
  name?: string
  language?: S2VLanguage
  category?: S2VCategory
  aspectRatio?: S2VAspectRatio
  scriptText?: string
  autoGenerateScenes?: boolean
}): ScriptToVideoProject {
  const now = Date.now()
  const language: S2VLanguage = opts?.language ?? 'en-IN'
  const category: S2VCategory = opts?.category ?? 'instagram-reels'
  const aspectRatio: S2VAspectRatio = opts?.aspectRatio ?? '9:16'
  const dims = S2V_ASPECT_DIMENSIONS[aspectRatio]
  const catMeta = S2V_CATEGORIES.find((c) => c.id === category) ?? S2V_CATEGORIES[0]
  const scriptText = opts?.scriptText ?? STARTER_SCRIPTS[language]
  const scenes =
    opts?.autoGenerateScenes === false
      ? []
      : parseScriptIntoScenesLocal(scriptText, language, category)

  return {
    schemaVersion: 1,
    id: `s2v-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name: opts?.name?.trim() || 'Untitled Script Video',
    status: scenes.length > 0 ? 'scenes-ready' : 'draft',
    createdAt: now,
    updatedAt: now,
    language,
    category,
    aspectRatio,
    width: dims.width,
    height: dims.height,
    fps: 30,
    scriptText,
    scenes,
    mediaLibrary: [],
    audioTracks: [],
    subtitles: [],
    subtitleStyle: { ...DEFAULT_S2V_SUBTITLE_STYLE },
    textOverlays: [],
    exportSettings: { ...DEFAULT_S2V_EXPORT_SETTINGS },
    thumbnailAccent: [...catMeta.colors] as [string, string],
  }
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
          store.createIndex('updatedAt', 'updatedAt', { unique: false })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

function readFallback(): ScriptToVideoProject[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(FALLBACK_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as ScriptToVideoProject[]) : []
  } catch {
    return []
  }
}

function writeFallback(list: ScriptToVideoProject[]): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(list.slice(0, 15)))
  } catch {
    // Ignore storage quota errors
  }
}

export async function saveS2VProject(project: ScriptToVideoProject): Promise<void> {
  const clean = stripRuntimeUrls(project)
  const db = await openDb()

  if (!db) {
    const next = [clean, ...readFallback().filter((p) => p.id !== clean.id)]
    writeFallback(next)
    return
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(clean)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    } catch {
      db.close()
      resolve()
    }
  })
}

export async function listS2VProjects(): Promise<S2VProjectSummary[]> {
  const db = await openDb()
  let all: ScriptToVideoProject[] = []

  if (!db) {
    all = readFallback()
  } else {
    all = await new Promise<ScriptToVideoProject[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const req = tx.objectStore(STORE_NAME).getAll()
        req.onsuccess = () => {
          db.close()
          resolve(Array.isArray(req.result) ? (req.result as ScriptToVideoProject[]) : [])
        }
        req.onerror = () => {
          db.close()
          resolve([])
        }
      } catch {
        db.close()
        resolve([])
      }
    })
  }

  return all
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .map((p) => ({
      id: p.id,
      name: p.name,
      status: p.status,
      language: p.language,
      category: p.category,
      aspectRatio: p.aspectRatio,
      width: p.width,
      height: p.height,
      sceneCount: p.scenes.length,
      totalDurationSec: getTotalScenesDuration(p.scenes),
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      thumbnailAccent: p.thumbnailAccent || ['#090D16', '#164E63'],
    }))
}

export async function loadS2VProject(id: string): Promise<ScriptToVideoProject | null> {
  const db = await openDb()
  if (!db) {
    return readFallback().find((p) => p.id === id) ?? null
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(id)
      req.onsuccess = () => {
        db.close()
        resolve((req.result as ScriptToVideoProject | undefined) ?? null)
      }
      req.onerror = () => {
        db.close()
        resolve(null)
      }
    } catch {
      db.close()
      resolve(null)
    }
  })
}

export async function deleteS2VProject(id: string): Promise<void> {
  const db = await openDb()
  if (!db) {
    writeFallback(readFallback().filter((p) => p.id !== id))
    return
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(id)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    } catch {
      db.close()
      resolve()
    }
  })
}

export async function duplicateS2VProject(id: string): Promise<ScriptToVideoProject | null> {
  const orig = await loadS2VProject(id)
  if (!orig) return null
  const now = Date.now()
  const copy: ScriptToVideoProject = {
    ...(JSON.parse(JSON.stringify(orig)) as ScriptToVideoProject),
    id: `s2v-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name: `${orig.name} (Copy)`,
    createdAt: now,
    updatedAt: now,
  }
  await saveS2VProject(copy)
  return copy
}

export function exportS2VProjectJson(project: ScriptToVideoProject): void {
  const clean = stripRuntimeUrls(project)
  const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const slug = project.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'script-video'
  const a = document.createElement('a')
  a.href = url
  a.download = `${slug}-signaturestudio.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function importS2VProjectJson(file: File): Promise<ScriptToVideoProject> {
  const text = await file.text()
  const parsed = JSON.parse(text) as Partial<ScriptToVideoProject>
  if (!parsed || parsed.schemaVersion !== 1 || !Array.isArray(parsed.scenes)) {
    throw new Error('Invalid Signature Studio Script-to-Video project JSON file.')
  }
  const now = Date.now()
  const imported: ScriptToVideoProject = {
    ...(parsed as ScriptToVideoProject),
    id: `s2v-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name: parsed.name || file.name.replace(/\.json$/i, '') || 'Imported Video Project',
    createdAt: now,
    updatedAt: now,
  }
  await saveS2VProject(imported)
  return imported
}