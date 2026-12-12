import type {
  ProjectMediaAsset,
  S2VAspectRatio,
  S2VAudioTrack,
  S2VExportSettings,
  ScriptToVideoProject,
} from '../../types/scriptToVideo'
import type { AudioTrackClip } from '../../types/voice'
import {
  MultiTrackAudioEngine,
  encodeAudioBufferToWavBlob,
} from '../../services/typography/audioService'
import { getTotalScenesDuration } from '../../services/scriptToVideo/scriptParserService'
import {
  getSceneTimelineRanges,
  renderS2VFrame,
  type S2VMediaElementMap,
} from './sceneRenderer'

export interface S2VExportCapabilities {
  canRecordVideo: boolean
  supportsMp4: boolean
  preferredMime: string
  preferredExt: 'mp4' | 'webm'
  isMobile: boolean
}

export interface S2VExportProgress {
  stage: 'preparing' | 'mixing-audio' | 'rendering' | 'finalizing'
  percent: number
  message: string
}

export function detectS2VExportCapabilities(): S2VExportCapabilities {
  const isMobile =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

  if (typeof MediaRecorder === 'undefined') {
    return {
      canRecordVideo: false,
      supportsMp4: false,
      preferredMime: '',
      preferredExt: 'webm',
      isMobile,
    }
  }

  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
  ]
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm',
  ]

  const mp4Mime = mp4Candidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
  const webmMime = webmCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
  const preferredMime = mp4Mime || webmMime

  return {
    canRecordVideo: true,
    supportsMp4: Boolean(mp4Mime),
    preferredMime,
    preferredExt: mp4Mime ? 'mp4' : 'webm',
    isMobile,
  }
}

export function resolveS2VExportDimensions(
  aspectRatio: S2VAspectRatio,
  resolution: '720p' | '1080p'
): { width: number; height: number } {
  const shortSide = resolution === '720p' ? 720 : 1080
  switch (aspectRatio) {
    case '9:16':
      return { width: shortSide, height: Math.round((shortSide * 16) / 9) }
    case '16:9':
      return { width: Math.round((shortSide * 16) / 9), height: shortSide }
    case '1:1':
      return { width: shortSide, height: shortSide }
    case '4:5':
      return { width: shortSide, height: Math.round((shortSide * 5) / 4) }
    default:
      return { width: 1080, height: 1920 }
  }
}

function slugifyProjectName(name: string): string {
  return name.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'script-video'
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function mapS2VAudioToEngineClips(tracks: S2VAudioTrack[]): AudioTrackClip[] {
  return tracks
    .filter((t): t is S2VAudioTrack & { objectUrl: string } => Boolean(t.objectUrl))
    .map((t) => ({
      id: t.id,
      name: t.name,
      role: t.role === 'voiceover' ? 'voice' : t.role,
      src: t.objectUrl,
      trimStart: t.trimStart,
      trimEnd: t.trimEnd,
      startTime: t.startTime,
      sourceDuration: t.sourceDuration,
      volume: t.volume,
      muted: t.muted,
      locked: t.locked,
      fadeIn: t.fadeIn,
      fadeOut: t.fadeOut,
      waveformPeaks: t.waveformPeaks,
    }))
}

async function preloadSingleMedia(
  asset: ProjectMediaAsset
): Promise<HTMLImageElement | HTMLVideoElement | null> {
  if (!asset.objectUrl) return null

  if (asset.mimeType.startsWith('video/')) {
    return new Promise((resolve) => {
      const vid = document.createElement('video')
      vid.src = asset.objectUrl || ''
      vid.muted = true
      vid.loop = true
      vid.playsInline = true
      vid.preload = 'auto'

      let settled = false
      const done = (ok: boolean) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(ok ? vid : null)
      }
      const timer = window.setTimeout(() => done(vid.readyState >= 1), 4000)
      vid.onloadeddata = () => done(true)
      vid.onerror = () => done(false)
      vid.load()
    })
  }

  return new Promise((resolve) => {
    const img = new Image()
    let settled = false
    const done = (ok: boolean) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(ok ? img : null)
    }
    const timer = window.setTimeout(() => done(img.complete && img.naturalWidth > 0), 4000)
    img.onload = () => done(true)
    img.onerror = () => done(false)
    img.src = asset.objectUrl || ''
  })
}

export async function preloadS2VMediaForExport(
  project: ScriptToVideoProject
): Promise<S2VMediaElementMap> {
  const usedIds = new Set(
    project.scenes
      .map((s) => s.mediaAssetId)
      .filter((id): id is string => Boolean(id))
  )
  const map: S2VMediaElementMap = new Map()
  const targets = project.mediaLibrary.filter((a) => usedIds.has(a.id))

  await Promise.all(
    targets.map(async (asset) => {
      const el = await preloadSingleMedia(asset)
      if (el) map.set(asset.id, el)
    })
  )

  return map
}

export function disposeExportMediaElements(map: S2VMediaElementMap): void {
  map.forEach((el) => {
    if (el instanceof HTMLVideoElement) {
      el.pause()
      el.removeAttribute('src')
      el.load()
    }
  })
  map.clear()
}

function syncVideosForExportFrame(
  project: ScriptToVideoProject,
  mediaElements: S2VMediaElementMap,
  timeSec: number
): void {
  const ranges = getSceneTimelineRanges(project.scenes)
  const active = ranges.find((r, i) => timeSec < r.endTime || i === ranges.length - 1)
  const activeAssetId = active?.scene.mediaAssetId ?? null
  const localTime = active ? Math.max(0, timeSec - active.startTime) : 0

  mediaElements.forEach((el, id) => {
    if (!(el instanceof HTMLVideoElement)) return
    if (id === activeAssetId) {
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 10
      const targetT = localTime % dur
      if (Math.abs(el.currentTime - targetT) > 0.45) {
        try {
          el.currentTime = targetT
        } catch {
          // Ignore seek errors while loading
        }
      }
      if (el.paused) {
        el.play().catch(() => {})
      }
    } else if (!el.paused) {
      el.pause()
    }
  })
}

/**
 * Exports a complete synchronized video file (Canvas video + mixed Web Audio tracks)
 * respecting scene order, transitions, effects, overlays, and subtitles.
 */
export async function exportScriptToVideoFile(
  project: ScriptToVideoProject,
  settings: S2VExportSettings,
  onProgress: (info: S2VExportProgress) => void,
  cancelRef: { current: boolean }
): Promise<{ filename: string; summary: string; cancelled: boolean }> {
  const caps = detectS2VExportCapabilities()
  if (!caps.canRecordVideo) {
    throw new Error(
      'This browser does not support MediaRecorder video export. Please try Chrome, Edge, or Firefox on desktop.'
    )
  }
  if (!project.scenes.length) {
    throw new Error('Add or generate at least one scene before exporting your video.')
  }

  const totalDuration = getTotalScenesDuration(project.scenes)
  const { width, height } = resolveS2VExportDimensions(project.aspectRatio, settings.resolution)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Could not initialize the HTML5 export canvas.')
  }

  const bitrate =
    settings.quality === 'ultra'
      ? 12_000_000
      : settings.quality === 'high'
        ? 7_500_000
        : 4_200_000

  let mediaElements: S2VMediaElementMap = new Map()
  const audioEngine = new MultiTrackAudioEngine()
  let combinedStream: MediaStream | null = null
  let exportAudioCtx: AudioContext | null = null
  let exportAudioSrc: AudioBufferSourceNode | null = null
  let rafId = 0

  try {
    onProgress({
      stage: 'preparing',
      percent: 4,
      message: 'Preloading scene images, videos & fonts...',
    })

    if (typeof document !== 'undefined' && 'fonts' in document) {
      await document.fonts.ready.catch(() => {})
    }

    mediaElements = await preloadS2VMediaForExport(project)
    if (cancelRef.current) {
      return { filename: '', summary: 'Export cancelled.', cancelled: true }
    }

    onProgress({
      stage: 'mixing-audio',
      percent: 12,
      message: 'Mixing voiceover, music & sound effects...',
    })

    const videoStream = canvas.captureStream(settings.fps)
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()]

    const engineClips = mapS2VAudioToEngineClips(project.audioTracks)
    const mixedBuffer = engineClips.length
      ? await audioEngine.mixTracksToAudioBuffer(engineClips, totalDuration)
      : null

    if (cancelRef.current) {
      return { filename: '', summary: 'Export cancelled.', cancelled: true }
    }

    if (mixedBuffer) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      exportAudioCtx = new AudioCtxCtor()
      const dest = exportAudioCtx.createMediaStreamDestination()
      exportAudioSrc = exportAudioCtx.createBufferSource()
      exportAudioSrc.buffer = mixedBuffer
      exportAudioSrc.connect(dest)
      tracks.push(...dest.stream.getAudioTracks())
    }

    combinedStream = new MediaStream(tracks)
    const recorder = new MediaRecorder(
      combinedStream,
      caps.preferredMime
        ? { mimeType: caps.preferredMime, videoBitsPerSecond: bitrate }
        : undefined
    )

    const chunks: BlobPart[] = []
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data)
    }

    const finished = new Promise<{ filename: string; summary: string; cancelled: boolean }>(
      (resolve, reject) => {
        recorder.onerror = () => {
          reject(new Error('Browser video encoder encountered an error during recording.'))
        }
        recorder.onstop = () => {
          if (cancelRef.current) {
            resolve({ filename: '', summary: 'Export cancelled.', cancelled: true })
            return
          }
          if (!chunks.length) {
            reject(new Error('No encoded video frames were produced.'))
            return
          }
          onProgress({
            stage: 'finalizing',
            percent: 100,
            message: 'Saving video file...',
          })
          const blob = new Blob(chunks, { type: caps.preferredMime || 'video/webm' })
          const filename = `${slugifyProjectName(project.name)}-signaturestudio.${caps.preferredExt}`
          triggerDownload(blob, filename)
          resolve({
            filename,
            cancelled: false,
            summary: `Exported ${width}×${height} @ ${settings.fps}fps ${caps.preferredExt.toUpperCase()}${
              mixedBuffer ? ' with synced audio' : ''
            } (${filename}).`,
          })
        }
      }
    )

    // Render frame 0 before starting recorder so output never opens on a blank black frame
    syncVideosForExportFrame(project, mediaElements, 0)
    renderS2VFrame(ctx, project, 0, {
      mediaElements,
      includeSubtitles: settings.includeSubtitles,
      showSafeGuides: false,
    })

    recorder.start(250)
    if (exportAudioSrc && exportAudioCtx) {
      if (exportAudioCtx.state === 'suspended') {
        await exportAudioCtx.resume().catch(() => {})
      }
      exportAudioSrc.start(0)
    }

    const startPerf = performance.now()

    const renderTick = (now: number) => {
      if (cancelRef.current) {
        if (recorder.state !== 'inactive') recorder.stop()
        return
      }

      const elapsed = (now - startPerf) / 1000
      if (elapsed >= totalDuration) {
        syncVideosForExportFrame(project, mediaElements, totalDuration - 0.01)
        renderS2VFrame(ctx, project, totalDuration - 0.01, {
          mediaElements,
          includeSubtitles: settings.includeSubtitles,
          showSafeGuides: false,
        })
        onProgress({
          stage: 'finalizing',
          percent: 99,
          message: 'Finalizing video container...',
        })
        if (recorder.state !== 'inactive') recorder.stop()
        return
      }

      syncVideosForExportFrame(project, mediaElements, elapsed)
      renderS2VFrame(ctx, project, elapsed, {
        mediaElements,
        includeSubtitles: settings.includeSubtitles,
        showSafeGuides: false,
      })

      const pct = Math.min(98, Math.max(14, Math.round(14 + (elapsed / totalDuration) * 84)))
      onProgress({
        stage: 'rendering',
        percent: pct,
        message: `Rendering ${elapsed.toFixed(1)}s / ${totalDuration.toFixed(1)}s...`,
      })

      rafId = requestAnimationFrame(renderTick)
    }

    rafId = requestAnimationFrame(renderTick)
    return await finished
  } finally {
    cancelAnimationFrame(rafId)
    try {
      exportAudioSrc?.stop()
    } catch {
      // Already stopped
    }
    combinedStream?.getTracks().forEach((tr) => tr.stop())
    if (exportAudioCtx && exportAudioCtx.state !== 'closed') {
      await exportAudioCtx.close().catch(() => {})
    }
    disposeExportMediaElements(mediaElements)
    await audioEngine.dispose().catch(() => {})
  }
}

/**
 * Exports the full mixed voiceover + music + SFX audio as a lossless WAV file.
 */
export async function exportS2VAudioMixWav(project: ScriptToVideoProject): Promise<string> {
  const clips = mapS2VAudioToEngineClips(project.audioTracks)
  if (!clips.length) {
    throw new Error('No audio tracks available in this project to export.')
  }
  const engine = new MultiTrackAudioEngine()
  try {
    const totalDuration = getTotalScenesDuration(project.scenes)
    const mixed = await engine.mixTracksToAudioBuffer(clips, totalDuration)
    if (!mixed) {
      throw new Error('All audio tracks are currently muted or empty.')
    }
    const wavBlob = encodeAudioBufferToWavBlob(mixed)
    const filename = `${slugifyProjectName(project.name)}-signaturestudio.wav`
    triggerDownload(wavBlob, filename)
    return `Exported lossless WAV audio mix (${filename}).`
  } finally {
    await engine.dispose().catch(() => {})
  }
}

/**
 * Exports a clean PNG thumbnail frame at the given timestamp.
 */
export async function exportS2VThumbnailPng(
  project: ScriptToVideoProject,
  timeSec: number = 0.5
): Promise<string> {
  const { width, height } = resolveS2VExportDimensions(project.aspectRatio, '1080p')
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not initialize PNG export canvas.')

  const mediaElements = await preloadS2VMediaForExport(project)
  try {
    renderS2VFrame(ctx, project, timeSec, {
      mediaElements,
      includeSubtitles: project.exportSettings.includeSubtitles,
      showSafeGuides: false,
    })
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('PNG thumbnail export failed.')
    const filename = `${slugifyProjectName(project.name)}-thumbnail-signaturestudio.png`
    triggerDownload(blob, filename)
    return `Exported ${width}×${height} PNG thumbnail (${filename}).`
  } finally {
    disposeExportMediaElements(mediaElements)
  }
}