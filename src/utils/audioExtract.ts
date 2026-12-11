export interface AudioExtractOptions {
  /** Applies a Web Audio EQ/compressor vocal focus chain (NOT AI vocal separation). */
  vocalEqFocus?: boolean
  /** Maximum decoded duration allowed in browser memory (seconds). Default: 1200s (20 min). */
  maxDurationSeconds?: number
}

export interface ExtractedAudioResult {
  samples: Float32Array
  sampleRate: number
  duration: number
  peakAmplitude: number
  rmsAmplitude: number
  isSilent: boolean
  sourceChannels: number
}

function readBlobWithFallback(file: Blob): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') {
    return file.arrayBuffer().catch(() => readViaFileReader(file))
  }
  return readViaFileReader(file)
}

function readViaFileReader(file: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result)
      } else {
        reject(new Error('Could not read file bytes.'))
      }
    }
    reader.onerror = () =>
      reject(
        reader.error ||
          new Error('Permission expired while reading the video file. Please select the video again.')
      )
    reader.readAsArrayBuffer(file)
  })
}

/**
 * Android Chrome Fix: Immediately copies a freshly selected file into an in-memory File
 * while Android's temporary content:// picker permission is still active.
 */
export async function cloneFileIntoMemory(file: File): Promise<File> {
  const maxCloneBytes = 120 * 1024 * 1024
  if (file.size > maxCloneBytes) return file

  try {
    const buffer = await readBlobWithFallback(file)
    return new File([buffer], file.name, {
      type: file.type || 'video/mp4',
      lastModified: file.lastModified,
    })
  } catch {
    return file
  }
}

/**
 * Encodes 16kHz mono Float32Array into a tiny 16-bit PCM WAV Blob (~1.9 MB per minute)
 * so phone uploads finish in < 1 second and stay safely under serverless body limits.
 */
export function encodeFloat32ToWavBlob(samples: Float32Array, sampleRate = 16000): Blob {
  const numSamples = samples.length
  const buffer = new ArrayBuffer(44 + numSamples * 2)
  const view = new DataView(buffer)

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + numSamples * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM header size
  view.setUint16(20, 1, true) // PCM format
  view.setUint16(22, 1, true) // Mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // Byte rate
  view.setUint16(32, 2, true) // Block align
  view.setUint16(34, 16, true) // Bits per sample
  writeStr(36, 'data')
  view.setUint32(40, numSamples * 2, true)

  let offset = 44
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true)
    offset += 2
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

export async function extractAudioDetailed(
  file: File,
  options: AudioExtractOptions = {}
): Promise<ExtractedAudioResult> {
  const vocalEqFocus = options.vocalEqFocus ?? true
  const maxDurationSeconds = options.maxDurationSeconds ?? 1200

  const maxSafeBytes = 350 * 1024 * 1024
  if (file.size > maxSafeBytes) {
    throw new Error(
      `Media file (${(file.size / 1024 / 1024).toFixed(0)} MB) is too large for safe browser audio decoding (limit: 350 MB).`
    )
  }

  const AudioCtxClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!AudioCtxClass) {
    throw new Error('Web Audio API is not supported in this browser.')
  }

  const audioCtx = new AudioCtxClass()

  try {
    let arrayBuffer: ArrayBuffer | null = null
    try {
      arrayBuffer = await readBlobWithFallback(file)
    } catch {
      throw new Error(
        'Phone revoked file permission before processing. Please remove and re-select the video.'
      )
    }

    let decoded: AudioBuffer | null = null
    try {
      decoded = await audioCtx.decodeAudioData(arrayBuffer)
    } catch {
      throw new Error(
        'Unable to decode audio track. Ensure the file has an audio stream (AAC/MP3/Opus/WAV).'
      )
    } finally {
      arrayBuffer = null
    }

    if (!decoded.duration || decoded.duration <= 0.05) {
      throw new Error('Audio track is empty or too short to process.')
    }

    if (decoded.duration > maxDurationSeconds) {
      throw new Error(
        `Audio duration (${Math.round(decoded.duration / 60)} min) exceeds safe browser limit (${Math.round(maxDurationSeconds / 60)} min).`
      )
    }

    const sourceChannels = decoded.numberOfChannels
    const duration = decoded.duration
    const targetSampleRate = 16000
    const targetLength = Math.max(1, Math.ceil(duration * targetSampleRate))

    const offlineCtx = new OfflineAudioContext(1, targetLength, targetSampleRate)
    const source = offlineCtx.createBufferSource()
    source.buffer = decoded

    if (vocalEqFocus) {
      const highpass = offlineCtx.createBiquadFilter()
      highpass.type = 'highpass'
      highpass.frequency.value = 160
      highpass.Q.value = 0.85

      const presenceBoost = offlineCtx.createBiquadFilter()
      presenceBoost.type = 'peaking'
      presenceBoost.frequency.value = 2400
      presenceBoost.Q.value = 1.0
      presenceBoost.gain.value = 5.5

      const lowpass = offlineCtx.createBiquadFilter()
      lowpass.type = 'lowpass'
      lowpass.frequency.value = 4200
      lowpass.Q.value = 0.7

      const compressor = offlineCtx.createDynamicsCompressor()
      compressor.threshold.value = -24
      compressor.knee.value = 18
      compressor.ratio.value = 3.5
      compressor.attack.value = 0.005
      compressor.release.value = 0.15

      source.connect(highpass)
      highpass.connect(presenceBoost)
      presenceBoost.connect(lowpass)
      lowpass.connect(compressor)
      compressor.connect(offlineCtx.destination)
    } else {
      source.connect(offlineCtx.destination)
    }

    source.start(0)
    const rendered = await offlineCtx.startRendering()
    decoded = null

    const samples = rendered.getChannelData(0)

    let peakAmplitude = 0
    let sumSq = 0
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i]
      const abs = Math.abs(s)
      if (abs > peakAmplitude) peakAmplitude = abs
      sumSq += s * s
    }
    const rmsAmplitude = Math.sqrt(sumSq / Math.max(1, samples.length))
    const isSilent = peakAmplitude < 0.0025 || rmsAmplitude < 0.0005

    if (!isSilent && peakAmplitude > 0.005) {
      const scale = Math.min(12, 0.94 / peakAmplitude)
      for (let i = 0; i < samples.length; i++) {
        samples[i] = Math.max(-1, Math.min(1, samples[i] * scale))
      }
      peakAmplitude = Math.min(0.94, peakAmplitude * scale)
    }

    return {
      samples,
      sampleRate: targetSampleRate,
      duration,
      peakAmplitude,
      rmsAmplitude,
      isSilent,
      sourceChannels,
    }
  } finally {
    await audioCtx.close().catch(() => {})
  }
}

export async function extractAudio16kHz(
  file: File,
  vocalFilter = true
): Promise<Float32Array> {
  const result = await extractAudioDetailed(file, { vocalEqFocus: vocalFilter })
  if (result.isSilent) {
    throw new Error('Audio track appears completely silent. No speech or vocals detected.')
  }
  return result.samples
}