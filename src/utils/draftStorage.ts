import type {
  CaptionOutputMode,
  CaptionSegment,
  CaptionStyle,
  TranscriptionMode,
} from '../types/captions'

const DB_NAME = 'signature_studio_drafts_v1'
const STORE_NAME = 'drafts'
const MEDIA_RECORD_KEY = 'active_media'
const STATE_RECORD_KEY = 'active_state'

export interface SavedDraftMedia {
  mediaKey: string
  file: File
  name: string
  sizeMB: string
  width: number
  height: number
  duration: number
  aspectLabel: string
  updatedAt: number
}

export interface SavedDraftState {
  mediaKey: string
  segments: CaptionSegment[]
  style: CaptionStyle
  rawLyrics: string
  language: 'auto' | 'gu' | 'hi' | 'en'
  outputMode: CaptionOutputMode
  transcriptionMode: TranscriptionMode
  vocalEqFocus: boolean
  updatedAt: number
}

export function buildMediaKey(name: string, sizeMB: string, duration: number): string {
  return `${name}|${sizeMB}|${Math.round(duration || 0)}`
}

function openDraftDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null)
  }

  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

async function putRecord<T>(key: string, value: T): Promise<boolean> {
  const db = await openDraftDb()
  if (!db) return false
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(value, key)
      tx.oncomplete = () => {
        db.close()
        resolve(true)
      }
      tx.onerror = () => {
        db.close()
        resolve(false)
      }
    } catch {
      db.close()
      resolve(false)
    }
  })
}

async function getRecord<T>(key: string): Promise<T | null> {
  const db = await openDraftDb()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(key)
      req.onsuccess = () => {
        db.close()
        resolve((req.result as T) ?? null)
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

export async function saveDraftMedia(media: Omit<SavedDraftMedia, 'updatedAt'>): Promise<boolean> {
  // Skip persisting massive files (>150MB) to keep mobile storage safe
  if (media.file.size > 150 * 1024 * 1024) return false
  return putRecord<SavedDraftMedia>(MEDIA_RECORD_KEY, {
    ...media,
    updatedAt: Date.now(),
  })
}

export async function loadDraftMedia(): Promise<SavedDraftMedia | null> {
  return getRecord<SavedDraftMedia>(MEDIA_RECORD_KEY)
}

export async function saveDraftState(state: Omit<SavedDraftState, 'updatedAt'>): Promise<boolean> {
  return putRecord<SavedDraftState>(STATE_RECORD_KEY, {
    ...state,
    updatedAt: Date.now(),
  })
}

export async function loadDraftState(): Promise<SavedDraftState | null> {
  return getRecord<SavedDraftState>(STATE_RECORD_KEY)
}

export async function clearStudioDraft(): Promise<void> {
  const db = await openDraftDb()
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      store.delete(MEDIA_RECORD_KEY)
      store.delete(STATE_RECORD_KEY)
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