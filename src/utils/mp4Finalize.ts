// src/utils/mp4Finalize.ts
// Rewrites browser MediaRecorder fragmented MP4 into a standard, non-fragmented
// H.264 + AAC + faststart MP4 so WhatsApp, Instagram, Android & iOS open it cleanly.

import { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile, toBlobURL } from '@ffmpeg/util'

let ffmpegInstance: FFmpeg | null = null
let ffmpegLoadingPromise: Promise<FFmpeg> | null = null

const CORE_CDNS = [
  'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm',
  'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm',
]

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance) return ffmpegInstance
  if (ffmpegLoadingPromise) return ffmpegLoadingPromise

  ffmpegLoadingPromise = (async () => {
    const ffmpeg = new FFmpeg()
    let lastError: unknown = null

    for (const baseURL of CORE_CDNS) {
      try {
        const coreURL = await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript')
        const wasmURL = await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm')
        await ffmpeg.load({ coreURL, wasmURL })
        ffmpegInstance = ffmpeg
        return ffmpeg
      } catch (err) {
        lastError = err
      }
    }

    ffmpegLoadingPromise = null
    throw lastError instanceof Error
      ? lastError
      : new Error('Could not load FFmpeg core for MP4 finalization.')
  })()

  return ffmpegLoadingPromise
}

function fileDataToMp4Blob(data: Uint8Array | string): Blob | null {
  if (typeof data === 'string' || data.byteLength < 1024) return null
  // Copy into a plain ArrayBuffer (TypeScript 6.0 safe & detached from WASM heap)
  const copy = new Uint8Array(data.byteLength)
  copy.set(data)
  return new Blob([copy.buffer], { type: 'video/mp4' })
}

export async function finalizeWhatsAppSafeMp4(
  rawBlob: Blob,
  mimeType: string
): Promise<{ blob: Blob; finalized: boolean }> {
  const inputExt = mimeType.includes('mp4') ? 'mp4' : 'webm'
  const inputName = `input_${Date.now()}.${inputExt}`
  const outputName = `output_${Date.now()}.mp4`

  let ffmpeg: FFmpeg
  try {
    ffmpeg = await getFFmpeg()
  } catch {
    return { blob: rawBlob, finalized: false }
  }

  try {
    await ffmpeg.writeFile(inputName, await fetchFile(rawBlob))

    const isNonH264 = /vp8|vp9|av01/i.test(mimeType)

    // Fast path (~2-4 sec): copy H.264 video stream, standardize audio to AAC, move moov atom to front (+faststart)
    if (!isNonH264 && inputExt === 'mp4') {
      const fastCode = await ffmpeg.exec([
        '-i',
        inputName,
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-movflags',
        '+faststart',
        '-f',
        'mp4',
        outputName,
      ])

      if (fastCode === 0) {
        const out = fileDataToMp4Blob(await ffmpeg.readFile(outputName))
        if (out) return { blob: out, finalized: true }
      }

      // Secondary fast remux (if video has no audio track)
      const copyCode = await ffmpeg.exec([
        '-i',
        inputName,
        '-c',
        'copy',
        '-movflags',
        '+faststart',
        '-f',
        'mp4',
        outputName,
      ])

      if (copyCode === 0) {
        const out = fileDataToMp4Blob(await ffmpeg.readFile(outputName))
        if (out) return { blob: out, finalized: true }
      }
    }

    // Fallback: re-encode to universal H.264 (yuv420p) + AAC + faststart
    const transcodeCode = await ffmpeg.exec([
      '-i',
      inputName,
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-crf',
      '24',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      '-f',
      'mp4',
      outputName,
    ])

    if (transcodeCode === 0) {
      const out = fileDataToMp4Blob(await ffmpeg.readFile(outputName))
      if (out) return { blob: out, finalized: true }
    }

    return { blob: rawBlob, finalized: false }
  } catch {
    return { blob: rawBlob, finalized: false }
  } finally {
    await ffmpeg.deleteFile(inputName).catch(() => {})
    await ffmpeg.deleteFile(outputName).catch(() => {})
  }
}