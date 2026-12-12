import type { AspectRatioPreset, TypographyProject } from '../../types/typography'
import {
  MultiTrackAudioEngine,
  encodeAudioBufferToWavBlob,
} from '../../services/typography/audioService'
import { renderTypographyScene } from './canvasRenderer'

export type ExportFormat = 'video' | 'png' | 'transparentPng' | 'gif' | 'wav' | 'mp3'
export type ExportResolution = '720p' | '1080p' | '4k'
export type ExportQuality = 'standard' | 'high' | 'ultra'

export interface ExportCapabilities {
  canRecordVideo: boolean
  supportsMp4: boolean
  preferredVideoMime: string
  preferredVideoExt: 'mp4' | 'webm'
  isMobileDevice: boolean
  supports4kWarning: string | null
}

export interface ExportRequestOptions {
  format: ExportFormat
  aspectRatio: AspectRatioPreset
  resolution: ExportResolution
  customWidth: number
  customHeight: number
  fps: 24 | 30 | 60
  quality: ExportQuality
  currentTime: number
}

export type MediaElementLookup = Map<string, HTMLImageElement | HTMLVideoElement>

export function detectExportCapabilities(): ExportCapabilities {
  const isMobile =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

  if (typeof MediaRecorder === 'undefined') {
    return {
      canRecordVideo: false,
      supportsMp4: false,
      preferredVideoMime: '',
      preferredVideoExt: 'webm',
      isMobileDevice: isMobile,
      supports4kWarning: 'Video recording is not supported in this browser.',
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
    preferredVideoMime: preferredMime,
    preferredVideoExt: mp4Mime ? 'mp4' : 'webm',
    isMobileDevice: isMobile,
    supports4kWarning: isMobile
      ? '4K video export may run out of memory on mobile devices. 1080p is recommended.'
      : null,
  }
}

export function resolveExportDimensions(
  aspectRatio: AspectRatioPreset,
  resolution: ExportResolution,
  customW: number,
  customH: number
): { width: number; height: number } {
  if (aspectRatio === 'custom') {
    const w = Math.max(240, Math.min(3840, Math.round(customW / 2) * 2))
    const h = Math.max(240, Math.min(3840, Math.round(customH / 2) * 2))
    return { width: w, height: h }
  }

  const shortSide = resolution === '720p' ? 720 : resolution === '4k' ? 2160 : 1080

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

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function slugifyName(name: string): string {
  return name.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'typography'
}

export async function exportPngFrame(
  project: TypographyProject,
  options: ExportRequestOptions,
  mediaElements: MediaElementLookup
): Promise<string> {
  const { width, height } = resolveExportDimensions(
    options.aspectRatio,
    options.resolution,
    options.customWidth,
    options.customHeight
  )
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not initialize export canvas.')

  const exportProject: TypographyProject =
    options.format === 'transparentPng'
      ? { ...project, background: { ...project.background, type: 'transparent' } }
      : project

  renderTypographyScene(ctx, exportProject, options.currentTime, {
    showTransparentCheckerboard: false,
    selectedLayerId: null,
    mediaElements,
  })

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('PNG encoding failed.')

  const suffix = options.format === 'transparentPng' ? '-transparent' : ''
  const filename = `${slugifyName(project.name)}${suffix}-signaturestudio.png`
  triggerBlobDownload(blob, filename)
  return `Exported ${width}×${height} ${
    options.format === 'transparentPng' ? 'Transparent PNG' : 'PNG'
  } (${filename}).`
}

export async function exportAudioMixWav(
  project: TypographyProject,
  audioEngine: MultiTrackAudioEngine
): Promise<string> {
  if (!project.audioTracks.length) {
    throw new Error('No audio tracks in this project to export.')
  }
  const mixed = await audioEngine.mixTracksToAudioBuffer(project.audioTracks, project.duration)
  if (!mixed) {
    throw new Error('All audio tracks are muted or empty.')
  }
  const wavBlob = encodeAudioBufferToWavBlob(mixed)
  const filename = `${slugifyName(project.name)}-signaturestudio.wav`
  triggerBlobDownload(wavBlob, filename)
  return `Exported lossless WAV audio (${filename}).`
}

export async function exportSynchronizedVideo(
  project: TypographyProject,
  options: ExportRequestOptions,
  audioEngine: MultiTrackAudioEngine,
  mediaElements: MediaElementLookup,
  onProgress: (pct: number) => void,
  cancelRef: React.RefObject<boolean>
): Promise<string> {
  const caps = detectExportCapabilities()
  if (!caps.canRecordVideo) {
    throw new Error('Video recording is not supported in this browser.')
  }

  const { width, height } = resolveExportDimensions(
    options.aspectRatio,
    options.resolution,
    options.customWidth,
    options.customHeight
  )

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Failed to create video export canvas.')

  const bitrate =
    options.quality === 'ultra'
      ? 14_000_000
      : options.quality === 'high'
        ? 8_000_000
        : 4_500_000

  let combinedStream: MediaStream | null = null
  let exportAudioCtx: AudioContext | null = null
  let exportAudioSrc: AudioBufferSourceNode | null = null
  let rafId = 0

  try {
    onProgress(1)
    const videoStream = canvas.captureStream(options.fps)
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()]

    const mixedBuffer = await audioEngine.mixTracksToAudioBuffer(
      project.audioTracks,
      project.duration
    )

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
      caps.preferredVideoMime
        ? { mimeType: caps.preferredVideoMime, videoBitsPerSecond: bitrate }
        : undefined
    )

    const chunks: BlobPart[] = []
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data)
    }

    const finished = new Promise<string>((resolve, reject) => {
      recorder.onerror = () => reject(new Error('MediaRecorder encountered an encoding error.'))
      recorder.onstop = () => {
        if (cancelRef.current) {
          resolve('Export cancelled.')
          return
        }
        if (!chunks.length) {
          reject(new Error('No video data was produced.'))
          return
        }
        const blob = new Blob(chunks, { type: caps.preferredVideoMime || 'video/webm' })
        const filename = `${slugifyName(project.name)}-signaturestudio.${caps.preferredVideoExt}`
        triggerBlobDownload(blob, filename)
        resolve(
          `Exported ${width}×${height} @ ${options.fps}fps ${caps.preferredVideoExt.toUpperCase()}${
            mixedBuffer ? ' + Synced Audio' : ''
          } (${filename}).`
        )
      }
    })

    recorder.start(200)
    if (exportAudioSrc && exportAudioCtx) {
      if (exportAudioCtx.state === 'suspended') {
        await exportAudioCtx.resume().catch(() => {})
      }
      exportAudioSrc.start(0)
    }

    const startPerf = performance.now()
    const renderNext = (now: number) => {
      if (cancelRef.current) {
        if (recorder.state !== 'inactive') recorder.stop()
        return
      }
      const elapsed = (now - startPerf) / 1000
      if (elapsed >= project.duration) {
        renderTypographyScene(ctx, project, project.duration - 0.01, {
          showTransparentCheckerboard: false,
          selectedLayerId: null,
          mediaElements,
        })
        onProgress(100)
        if (recorder.state !== 'inactive') recorder.stop()
        return
      }
      renderTypographyScene(ctx, project, elapsed, {
        showTransparentCheckerboard: false,
        selectedLayerId: null,
        mediaElements,
      })
      onProgress(Math.min(99, Math.round((elapsed / project.duration) * 100)))
      rafId = requestAnimationFrame(renderNext)
    }

    rafId = requestAnimationFrame(renderNext)
    return await finished
  } finally {
    cancelAnimationFrame(rafId)
    try {
      exportAudioSrc?.stop()
    } catch {
      // Ignore
    }
    combinedStream?.getTracks().forEach((tr) => tr.stop())
    if (exportAudioCtx && exportAudioCtx.state !== 'closed') {
      await exportAudioCtx.close().catch(() => {})
    }
  }
}

// ---------------------------------------------------------------------------
// Lightweight Pure-TypeScript Animated GIF89a Encoder (216 Web-Safe Palette)
// Safely capped at max 420px edge & max 8 seconds @ 10fps for mobile stability
// ---------------------------------------------------------------------------

function buildWebSafePalette(): Uint8Array {
  const palette = new Uint8Array(256 * 3)
  let idx = 0
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        palette[idx++] = r * 51
        palette[idx++] = g * 51
        palette[idx++] = b * 51
      }
    }
  }
  // Fill remaining 40 slots with grayscale ramp
  for (let i = 0; i < 40; i++) {
    const v = Math.round((i / 39) * 255)
    palette[idx++] = v
    palette[idx++] = v
    palette[idx++] = v
  }
  return palette
}

function quantizeRgbaToIndices(rgba: Uint8ClampedArray, pixelCount: number): Uint8Array {
  const out = new Uint8Array(pixelCount)
  for (let i = 0; i < pixelCount; i++) {
    const o = i * 4
    const r = Math.min(5, Math.round(rgba[o] / 51))
    const g = Math.min(5, Math.round(rgba[o + 1] / 51))
    const b = Math.min(5, Math.round(rgba[o + 2] / 51))
    out[i] = r * 36 + g * 6 + b
  }
  return out
}

function lzwEncodeFrame(indices: Uint8Array, minCodeSize: number): number[] {
  const clearCode = 1 << minCodeSize
  const eoiCode = clearCode + 1
  const bytes: number[] = []
  let bitBuf = 0
  let bitCount = 0

  const emitCode = (code: number, size: number) => {
    bitBuf |= code << bitCount
    bitCount += size
    while (bitCount >= 8) {
      bytes.push(bitBuf & 0xff)
      bitBuf >>= 8
      bitCount -= 8
    }
  }

  let codeSize = minCodeSize + 1
  let nextCode = eoiCode + 1
  let dict = new Map<number, number>()

  emitCode(clearCode, codeSize)

  if (indices.length > 0) {
    let prefix = indices[0]
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i]
      const key = (prefix << 8) | k
      const found = dict.get(key)
      if (found !== undefined) {
        prefix = found
      } else {
        emitCode(prefix, codeSize)
        if (nextCode < 4096) {
          dict.set(key, nextCode++)
          if (nextCode > (1 << codeSize) && codeSize < 12) {
            codeSize++
          }
        } else {
          emitCode(clearCode, codeSize)
          dict = new Map<number, number>()
          codeSize = minCodeSize + 1
          nextCode = eoiCode + 1
        }
        prefix = k
      }
    }
    emitCode(prefix, codeSize)
  }

  emitCode(eoiCode, codeSize)
  if (bitCount > 0) bytes.push(bitBuf & 0xff)
  return bytes
}

export async function exportAnimatedGif(
  project: TypographyProject,
  options: ExportRequestOptions,
  mediaElements: MediaElementLookup,
  onProgress: (pct: number) => void,
  cancelRef: React.RefObject<boolean>
): Promise<string> {
  const target = resolveExportDimensions(
    options.aspectRatio,
    options.resolution,
    options.customWidth,
    options.customHeight
  )
  const maxEdge = 420
  const scale = Math.min(1, maxEdge / Math.max(target.width, target.height))
  const w = Math.max(120, Math.round((target.width * scale) / 2) * 2)
  const h = Math.max(120, Math.round((target.height * scale) / 2) * 2)

  const gifFps = 10
  const cappedDuration = Math.min(project.duration, 8)
  const totalFrames = Math.max(2, Math.round(cappedDuration * gifFps))
  const delayCs = Math.round(100 / gifFps)

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Could not initialize GIF canvas.')

  const out: number[] = []
  const pushStr = (s: string) => {
    for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i))
  }
  const pushU16 = (v: number) => {
    out.push(v & 0xff, (v >> 8) & 0xff)
  }

  // GIF89a Header + Logical Screen Descriptor
  pushStr('GIF89a')
  pushU16(w)
  pushU16(h)
  out.push(0xf7, 0x00, 0x00) // Global color table (256 colors)

  const palette = buildWebSafePalette()
  for (let i = 0; i < palette.length; i++) out.push(palette[i])

  // NETSCAPE2.0 Infinite Loop Application Extension
  out.push(0x21, 0xff, 0x0b)
  pushStr('NETSCAPE2.0')
  out.push(0x03, 0x01, 0x00, 0x00, 0x00)

  for (let f = 0; f < totalFrames; f++) {
    if (cancelRef.current) return 'GIF export cancelled.'

    const t = (f / totalFrames) * cappedDuration
    renderTypographyScene(ctx, project, t, {
      showTransparentCheckerboard: false,
      selectedLayerId: null,
      mediaElements,
    })

    const imgData = ctx.getImageData(0, 0, w, h)
    const indices = quantizeRgbaToIndices(imgData.data, w * h)
    const compressed = lzwEncodeFrame(indices, 8)

    // Graphic Control Extension
    out.push(0x21, 0xf9, 0x04, 0x04)
    pushU16(delayCs)
    out.push(0x00, 0x00)

    // Image Descriptor
    out.push(0x2c)
    pushU16(0)
    pushU16(0)
    pushU16(w)
    pushU16(h)
    out.push(0x00) // No local color table

    // LZW Minimum Code Size + Sub-blocks
    out.push(8)
    let pos = 0
    while (pos < compressed.length) {
      const chunkLen = Math.min(255, compressed.length - pos)
      out.push(chunkLen)
      for (let k = 0; k < chunkLen; k++) out.push(compressed[pos + k])
      pos += chunkLen
    }
    out.push(0x00) // Block terminator

    onProgress(Math.min(99, Math.round(((f + 1) / totalFrames) * 100)))
    // Yield briefly so UI stays responsive on mobile devices
    await new Promise((r) => setTimeout(r, 0))
  }

  out.push(0x3b) // GIF Trailer
  const blob = new Blob([new Uint8Array(out)], { type: 'image/gif' })
  const filename = `${slugifyName(project.name)}-signaturestudio.gif`
  triggerBlobDownload(blob, filename)
  onProgress(100)

  return `Exported ${w}×${h} Animated GIF (${cappedDuration.toFixed(1)}s @ ${gifFps}fps · ${filename}).`
}

// ---------------------------------------------------------------------------
// On-Demand MP3 Encoder via @ffmpeg/ffmpeg (Lazy loaded only when requested)
// ---------------------------------------------------------------------------

type FfmpegInstance = import('@ffmpeg/ffmpeg').FFmpeg
let cachedFfmpeg: FfmpegInstance | null = null

export async function exportAudioMixMp3(
  project: TypographyProject,
  audioEngine: MultiTrackAudioEngine,
  onProgress: (pct: number) => void
): Promise<string> {
  if (!project.audioTracks.length) {
    throw new Error('No audio tracks in this project to export.')
  }

  onProgress(10)
  const mixed = await audioEngine.mixTracksToAudioBuffer(project.audioTracks, project.duration)
  if (!mixed) {
    throw new Error('All audio tracks are muted or empty.')
  }

  const wavBlob = encodeAudioBufferToWavBlob(mixed)
  onProgress(28)

  const [{ FFmpeg }, { toBlobURL }] = await Promise.all([
    import('@ffmpeg/ffmpeg'),
    import('@ffmpeg/util'),
  ])

  if (!cachedFfmpeg) {
    const instance = new FFmpeg()
    const baseUrl = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm'
    await instance.load({
      coreURL: await toBlobURL(`${baseUrl}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${baseUrl}/ffmpeg-core.wasm`, 'application/wasm'),
    })
    cachedFfmpeg = instance
  }

  onProgress(55)
  const wavBytes = new Uint8Array(await wavBlob.arrayBuffer())
  const inputName = 'mix_in.wav'
  const outputName = 'mix_out.mp3'

  try {
    await cachedFfmpeg.writeFile(inputName, wavBytes)
    await cachedFfmpeg.exec(['-i', inputName, '-b:a', '192k', outputName])
    onProgress(88)

    const rawOut = await cachedFfmpeg.readFile(outputName)
    if (typeof rawOut === 'string') {
      throw new Error('Unexpected MP3 encoder output.')
    }

    const safeBytes = new Uint8Array(new ArrayBuffer(rawOut.byteLength))
    safeBytes.set(rawOut)
    const mp3Blob = new Blob([safeBytes], { type: 'audio/mpeg' })
    const filename = `${slugifyName(project.name)}-signaturestudio.mp3`
    triggerBlobDownload(mp3Blob, filename)
    onProgress(100)
    return `Exported 192kbps MP3 audio (${filename}).`
  } finally {
    await cachedFfmpeg.deleteFile(inputName).catch(() => {})
    await cachedFfmpeg.deleteFile(outputName).catch(() => {})
  }
}