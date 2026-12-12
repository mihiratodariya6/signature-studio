import type {
  ProjectMediaAsset,
  S2VAudioCategory,
  S2VAudioTrack,
  S2VMediaAssetKind,
  ScriptToVideoProject,
} from '../../types/scriptToVideo'
import { extractWaveformPeaks } from '../typography/audioService'

const MEDIA_DB_NAME = 'signature_studio_s2v_media_v1'
const MEDIA_DB_VERSION = 1
const MEDIA_STORE = 'blobs'

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(MEDIA_DB_NAME, MEDIA_DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(MEDIA_STORE)) {
          db.createObjectStore(MEDIA_STORE)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function saveBlobToMediaDb(blobKey: string, blob: Blob): Promise<void> {
  const db = await openMediaDb()
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEDIA_STORE, 'readwrite')
      tx.objectStore(MEDIA_STORE).put(blob, blobKey)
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

export async function loadBlobFromMediaDb(blobKey: string): Promise<Blob | null> {
  const db = await openMediaDb()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEDIA_STORE, 'readonly')
      const req = tx.objectStore(MEDIA_STORE).get(blobKey)
      req.onsuccess = () => {
        db.close()
        resolve(req.result instanceof Blob ? req.result : null)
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

export async function deleteBlobFromMediaDb(blobKey: string): Promise<void> {
  const db = await openMediaDb()
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEDIA_STORE, 'readwrite')
      tx.objectStore(MEDIA_STORE).delete(blobKey)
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

function probeImageMeta(url: string): Promise<{ width?: number; height?: number }> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight })
    img.onerror = () => resolve({})
    img.src = url
  })
}

function probeVideoMeta(
  url: string
): Promise<{ width?: number; height?: number; durationSec?: number }> {
  return new Promise((resolve) => {
    const vid = document.createElement('video')
    vid.preload = 'metadata'
    vid.muted = true
    vid.onloadedmetadata = () => {
      resolve({
        width: vid.videoWidth || undefined,
        height: vid.videoHeight || undefined,
        durationSec:
          Number.isFinite(vid.duration) && vid.duration > 0
            ? Number(vid.duration.toFixed(2))
            : undefined,
      })
    }
    vid.onerror = () => resolve({})
    vid.src = url
  })
}

async function decodeAudioBlobMeta(
  blob: Blob,
  objectUrl: string
): Promise<{ duration: number; waveformPeaks: number[] }> {
  try {
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtxCtor()
    try {
      const arrayBuf = await blob.arrayBuffer()
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0))
      return {
        duration: Number(Math.max(0.2, decoded.duration).toFixed(2)),
        waveformPeaks: extractWaveformPeaks(decoded, 72),
      }
    } finally {
      await ctx.close().catch(() => {})
    }
  } catch {
    // Fallback to HTMLAudioElement metadata if Web Audio decode fails
    const fallbackDur = await new Promise<number>((resolve) => {
      const el = document.createElement('audio')
      el.preload = 'metadata'
      el.onloadedmetadata = () => {
        resolve(Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 4)
      }
      el.onerror = () => resolve(4)
      el.src = objectUrl
    })
    return {
      duration: Number(Math.max(0.2, fallbackDur).toFixed(2)),
      waveformPeaks: new Array(48).fill(0.35),
    }
  }
}

/**
 * Persists an uploaded image/video/logo/overlay file into IndexedDB and returns a hydrated ProjectMediaAsset.
 */
export async function createMediaAssetFromFile(
  file: File,
  kind: S2VMediaAssetKind
): Promise<ProjectMediaAsset> {
  const id = `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const blobKey = `s2v-blob-${id}`
  await saveBlobToMediaDb(blobKey, file)

  const objectUrl = URL.createObjectURL(file)
  const isVideo = file.type.startsWith('video/')
  const meta: { width?: number; height?: number; durationSec?: number } = isVideo
    ? await probeVideoMeta(objectUrl)
    : await probeImageMeta(objectUrl)

  return {
    id,
    name: file.name,
    kind,
    mimeType: file.type || (isVideo ? 'video/mp4' : 'image/png'),
    sizeBytes: file.size,
    width: meta.width,
    height: meta.height,
    durationSec: meta.durationSec,
    createdAt: Date.now(),
    blobKey,
    objectUrl,
  }
}

/**
 * Replaces the underlying binary blob of an existing media asset (preserving all scene assignments).
 */
export async function replaceMediaAssetFile(
  existing: ProjectMediaAsset,
  file: File
): Promise<ProjectMediaAsset> {
  if (existing.objectUrl) {
    URL.revokeObjectURL(existing.objectUrl)
  }
  await saveBlobToMediaDb(existing.blobKey, file)
  const objectUrl = URL.createObjectURL(file)
  const isVideo = file.type.startsWith('video/')
  const meta: { width?: number; height?: number; durationSec?: number } = isVideo
    ? await probeVideoMeta(objectUrl)
    : await probeImageMeta(objectUrl)

  return {
    ...existing,
    name: file.name,
    mimeType: file.type || existing.mimeType,
    sizeBytes: file.size,
    width: meta.width,
    height: meta.height,
    durationSec: meta.durationSec,
    objectUrl,
  }
}

/**
 * Persists an audio file or mic recording into IndexedDB and returns a ready S2VAudioTrack.
 */
export async function createAudioTrackFromBlob(
  blob: Blob,
  name: string,
  role: 'voiceover' | 'music' | 'sfx',
  category: S2VAudioCategory,
  startTime: number = 0,
  sceneId: string | null = null
): Promise<S2VAudioTrack> {
  const id = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const blobKey = `s2v-aud-${id}`
  await saveBlobToMediaDb(blobKey, blob)

  const objectUrl = URL.createObjectURL(blob)
  const meta = await decodeAudioBlobMeta(blob, objectUrl)

  return {
    id,
    name: name.replace(/\.[^.]+$/, '') || 'Audio Clip',
    role,
    category,
    mimeType: blob.type || 'audio/webm',
    sizeBytes: blob.size,
    blobKey,
    objectUrl,
    sceneId,
    startTime: Number(Math.max(0, startTime).toFixed(2)),
    trimStart: 0,
    trimEnd: meta.duration,
    sourceDuration: meta.duration,
    volume: role === 'music' ? 0.35 : 1,
    muted: false,
    locked: false,
    fadeIn: role === 'music' ? 0.5 : 0,
    fadeOut: role === 'music' ? 0.8 : 0,
    waveformPeaks: meta.waveformPeaks,
  }
}

/**
 * Hydrates all persisted media & audio blobKeys from IndexedDB into fresh browser objectUrls.
 */
export async function hydrateProjectBlobs(
  project: ScriptToVideoProject
): Promise<ScriptToVideoProject> {
  const hydratedMedia = await Promise.all(
    project.mediaLibrary.map(async (asset) => {
      if (asset.objectUrl) return asset
      const blob = await loadBlobFromMediaDb(asset.blobKey)
      if (!blob) return asset
      return { ...asset, objectUrl: URL.createObjectURL(blob) }
    })
  )

  const hydratedAudio = await Promise.all(
    project.audioTracks.map(async (track) => {
      if (track.objectUrl) return track
      const blob = await loadBlobFromMediaDb(track.blobKey)
      if (!blob) return track
      return { ...track, objectUrl: URL.createObjectURL(blob) }
    })
  )

  return {
    ...project,
    mediaLibrary: hydratedMedia,
    audioTracks: hydratedAudio,
  }
}

/**
 * Releases all browser objectUrls held by a project to prevent memory leaks.
 */
export function revokeProjectObjectUrls(project: ScriptToVideoProject | null): void {
  if (!project) return
  for (const asset of project.mediaLibrary) {
    if (asset.objectUrl && asset.objectUrl.startsWith('blob:')) {
      URL.revokeObjectURL(asset.objectUrl)
    }
  }
  for (const track of project.audioTracks) {
    if (track.objectUrl && track.objectUrl.startsWith('blob:')) {
      URL.revokeObjectURL(track.objectUrl)
    }
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}