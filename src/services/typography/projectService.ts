import type { TypographyProject } from '../../types/typography'

const DB_NAME = 'signature_studio_typography_projects_v1'
const DB_VERSION = 1
const STORE_NAME = 'projects'
const FALLBACK_STORAGE_KEY = 'sig_studio_typography_projects_fallback_v1'

export interface ProjectSummary {
  id: string
  name: string
  aspectRatio: TypographyProject['aspectRatio']
  width: number
  height: number
  duration: number
  layerCount: number
  audioTrackCount: number
  createdAt: number
  updatedAt: number
}

function sanitizeProjectForStorage(project: TypographyProject): TypographyProject {
  // Strip ephemeral blob: URLs that cannot survive browser restarts, while preserving metadata
  const safeAudio = project.audioTracks.filter((t) => !t.src.startsWith('blob:'))
  const safeLayers = project.layers.map((layer) => {
    if ((layer.kind === 'image' || layer.kind === 'video') && layer.src.startsWith('blob:')) {
      return { ...layer, src: '' }
    }
    return layer
  })
  const safeBg =
    project.background.mediaSrc && project.background.mediaSrc.startsWith('blob:')
      ? { ...project.background, mediaSrc: null }
      : project.background

  return {
    ...project,
    background: safeBg,
    layers: safeLayers,
    audioTracks: safeAudio,
    updatedAt: Date.now(),
  }
}

function openProjectsDb(): Promise<IDBDatabase | null> {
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

function readFallbackList(): TypographyProject[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(FALLBACK_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as TypographyProject[]) : []
  } catch {
    return []
  }
}

function writeFallbackList(list: TypographyProject[]): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(list.slice(0, 20)))
  } catch {
    // Ignore quota errors
  }
}

export async function saveProjectToDb(project: TypographyProject): Promise<void> {
  const clean = sanitizeProjectForStorage(project)
  const db = await openProjectsDb()

  if (!db) {
    const existing = readFallbackList().filter((p) => p.id !== clean.id)
    writeFallbackList([clean, ...existing])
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

export async function listProjectsFromDb(): Promise<ProjectSummary[]> {
  const db = await openProjectsDb()
  let all: TypographyProject[] = []

  if (!db) {
    all = readFallbackList()
  } else {
    all = await new Promise<TypographyProject[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const req = tx.objectStore(STORE_NAME).getAll()
        req.onsuccess = () => {
          db.close()
          resolve(Array.isArray(req.result) ? (req.result as TypographyProject[]) : [])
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
      aspectRatio: p.aspectRatio,
      width: p.width,
      height: p.height,
      duration: p.duration,
      layerCount: p.layers.length,
      audioTrackCount: p.audioTracks.length,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }))
}

export async function loadProjectFromDb(id: string): Promise<TypographyProject | null> {
  const db = await openProjectsDb()
  if (!db) {
    return readFallbackList().find((p) => p.id === id) ?? null
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(id)
      req.onsuccess = () => {
        db.close()
        resolve((req.result as TypographyProject | undefined) ?? null)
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

export async function deleteProjectFromDb(id: string): Promise<void> {
  const db = await openProjectsDb()
  if (!db) {
    writeFallbackList(readFallbackList().filter((p) => p.id !== id))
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

export async function duplicateProjectInDb(id: string): Promise<TypographyProject | null> {
  const original = await loadProjectFromDb(id)
  if (!original) return null

  const now = Date.now()
  const copy: TypographyProject = {
    ...(JSON.parse(JSON.stringify(original)) as TypographyProject),
    id: `proj-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name: `${original.name} (Copy)`,
    createdAt: now,
    updatedAt: now,
  }
  await saveProjectToDb(copy)
  return copy
}

export function exportProjectToJsonFile(project: TypographyProject): void {
  const clean = sanitizeProjectForStorage(project)
  const json = JSON.stringify(clean, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const slug = project.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'typography'
  const a = document.createElement('a')
  a.href = url
  a.download = `${slug}-signaturestudio.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function importProjectFromJsonFile(file: File): Promise<TypographyProject> {
  const text = await file.text()
  const parsed = JSON.parse(text) as Partial<TypographyProject>

  if (!parsed || parsed.schemaVersion !== 1 || !Array.isArray(parsed.layers)) {
    throw new Error('Invalid Signature Studio Typography project JSON file.')
  }

  const now = Date.now()
  const imported: TypographyProject = {
    ...(parsed as TypographyProject),
    id: `proj-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name: parsed.name || file.name.replace(/\.json$/i, '') || 'Imported Project',
    createdAt: now,
    updatedAt: now,
    audioTracks: Array.isArray(parsed.audioTracks)
      ? parsed.audioTracks.filter((t) => !t.src.startsWith('blob:'))
      : [],
  }

  await saveProjectToDb(imported)
  return imported
}