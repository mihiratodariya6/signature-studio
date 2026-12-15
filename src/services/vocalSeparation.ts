// src/services/vocalSeparation.ts
// 100% Browser-Native Vocal & Instrumental Separator (Web Audio API Mid/Side + Vocal Band DSP)
// Zero server cost, works offline on Phone & PC without Hugging Face login.

export type VocalSeparationStage =
  | 'idle'
  | 'uploading'
  | 'queued'
  | 'separating'
  | 'downloading'
  | 'done'
  | 'error'

export interface VocalSeparationProgress {
  stage: VocalSeparationStage
  percent: number
  message: string
}

export interface VocalSeparationResult {
  vocalsBlob: Blob
  vocalsUrl: string
  instrumentalBlob: Blob
  instrumentalUrl: string
  cleanup: () => void
}

export interface VocalSeparationOptions {
  spaceUrl?: string
  hfToken?: string
  apiName?: string
  signal?: AbortSignal
  onProgress?: (progress: VocalSeparationProgress) => void
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    const err = new Error('Vocal separation cancelled.')
    err.name = 'AbortError'
    throw err
  }
}

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 16))
}

function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels)
  const sampleRate = buffer.sampleRate
  const length = buffer.length
  const bytesPerSample = 2
  const blockAlign = numChannels * bytesPerSample
  const dataSize = length * blockAlign

  const arrayBuffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(arrayBuffer)

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true) // 16-bit
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)

  const left = buffer.getChannelData(0)
  const right = numChannels > 1 ? buffer.getChannelData(1) : left

  let offset = 44
  for (let i = 0; i < length; i++) {
    const lSample = Math.max(-1, Math.min(1, left[i]))
    view.setInt16(offset, lSample < 0 ? lSample * 0x8000 : lSample * 0x7fff, true)
    offset += 2

    if (numChannels > 1) {
      const rSample = Math.max(-1, Math.min(1, right[i]))
      view.setInt16(offset, rSample < 0 ? rSample * 0x8000 : rSample * 0x7fff, true)
      offset += 2
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' })
}

async function applyVocalBandFilters(
  sourceData: Float32Array,
  sampleRate: number
): Promise<Float32Array> {
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext })
      .webkitOfflineAudioContext

  const offline = new OfflineCtx(1, sourceData.length, sampleRate)
  const inputBuffer = offline.createBuffer(1, sourceData.length, sampleRate)
  const copy = new Float32Array(sourceData.length)
  copy.set(sourceData)
  inputBuffer.copyToChannel(copy, 0)

  const src = offline.createBufferSource()
  src.buffer = inputBuffer

  // Trim sub-bass kick/rumble below 150 Hz
  const highpass = offline.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.frequency.value = 150
  highpass.Q.value = 0.8

  // Gentle presence boost around 2.2 kHz for clear lyrics/speech
  const presence = offline.createBiquadFilter()
  presence.type = 'peaking'
  presence.frequency.value = 2200
  presence.Q.value = 1.0
  presence.gain.value = 3.0

  // Trim high cymbal/hi-hat hiss above 6.5 kHz
  const lowpass = offline.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = 6500
  lowpass.Q.value = 0.8

  src.connect(highpass)
  highpass.connect(presence)
  presence.connect(lowpass)
  lowpass.connect(offline.destination)

  src.start(0)
  const rendered = await offline.startRendering()
  return rendered.getChannelData(0)
}

async function buildInstrumentalBuffer(
  sourceBuffer: AudioBuffer
): Promise<AudioBuffer> {
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext })
      .webkitOfflineAudioContext

  const numChannels = Math.min(2, sourceBuffer.numberOfChannels)
  const length = sourceBuffer.length
  const sampleRate = sourceBuffer.sampleRate
  const offline = new OfflineCtx(numChannels, length, sampleRate)

  const src = offline.createBufferSource()
  src.buffer = sourceBuffer

  if (numChannels === 1) {
    // Mono fallback: attenuate primary vocal frequency range (300 Hz - 3.4 kHz)
    const dipLow = offline.createBiquadFilter()
    dipLow.type = 'peaking'
    dipLow.frequency.value = 650
    dipLow.Q.value = 1.1
    dipLow.gain.value = -14

    const dipHigh = offline.createBiquadFilter()
    dipHigh.type = 'peaking'
    dipHigh.frequency.value = 2100
    dipHigh.Q.value = 1.1
    dipHigh.gain.value = -16

    src.connect(dipLow)
    dipLow.connect(dipHigh)
    dipHigh.connect(offline.destination)
    src.start(0)
    return offline.startRendering()
  }

  // Stereo Mid/Side Karaoke Matrix:
  // Keeps low-end bass (<160 Hz) + stereo instruments (L - R), cancels center-panned vocals
  const lowpassBass = offline.createBiquadFilter()
  lowpassBass.type = 'lowpass'
  lowpassBass.frequency.value = 160
  lowpassBass.Q.value = 0.7

  const highpassMusic = offline.createBiquadFilter()
  highpassMusic.type = 'highpass'
  highpassMusic.frequency.value = 160
  highpassMusic.Q.value = 0.7

  const splitter = offline.createChannelSplitter(2)
  const merger = offline.createChannelMerger(2)

  const invertR = offline.createGain()
  invertR.gain.value = -1

  const invertL = offline.createGain()
  invertL.gain.value = -1

  const sideGainL = offline.createGain()
  sideGainL.gain.value = 0.92

  const sideGainR = offline.createGain()
  sideGainR.gain.value = 0.92

  // Route 1: Preserve warm center + stereo bass below 160 Hz
  src.connect(lowpassBass)
  lowpassBass.connect(offline.destination)

  // Route 2: Above 160 Hz, compute (L - R) and (R - L) to strip center vocals
  src.connect(highpassMusic)
  highpassMusic.connect(splitter)

  // Left out = L - R
  splitter.connect(sideGainL, 0)
  splitter.connect(invertR, 1)
  invertR.connect(sideGainL)
  sideGainL.connect(merger, 0, 0)

  // Right out = R - L
  splitter.connect(sideGainR, 1)
  splitter.connect(invertL, 0)
  invertL.connect(sideGainR)
  sideGainR.connect(merger, 0, 1)

  merger.connect(offline.destination)

  src.start(0)
  return offline.startRendering()
}

export async function separateVocalsAndInstrumental(
  audioFile: File | Blob,
  options: VocalSeparationOptions = {}
): Promise<VocalSeparationResult> {
  const { signal, onProgress } = options

  const report = (stage: VocalSeparationStage, percent: number, message: string) => {
    onProgress?.({ stage, percent, message })
  }

  let audioCtx: AudioContext | null = null

  try {
    throwIfAborted(signal)
    report('uploading', 15, 'Decoding audio track in browser...')
    await yieldToUi()

    const arrayBuffer = await audioFile.arrayBuffer()
    throwIfAborted(signal)

    const AudioCtxClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    audioCtx = new AudioCtxClass()

    const decoded = await audioCtx.decodeAudioData(arrayBuffer)
    throwIfAborted(signal)

    const sampleRate = decoded.sampleRate
    const length = decoded.length
    const isStereo = decoded.numberOfChannels >= 2

    // Step 1: Extract center-focused vocal signal
    report('separating', 40, 'Isolating center-channel vocals...')
    await yieldToUi()

    const left = decoded.getChannelData(0)
    const right = isStereo ? decoded.getChannelData(1) : left
    const rawCenter = new Float32Array(length)

    for (let i = 0; i < length; i++) {
      if (isStereo) {
        const mid = (left[i] + right[i]) * 0.5
        const side = Math.abs(left[i] - right[i]) * 0.5
        // Suppress wide stereo instruments while keeping center lead vocals
        const midEnergy = Math.abs(mid)
        const mask =
          midEnergy + side > 1e-6
            ? Math.max(0.08, Math.min(1, midEnergy / (midEnergy + side * 1.35)))
            : 0
        rawCenter[i] = mid * mask
      } else {
        rawCenter[i] = left[i]
      }
    }

    throwIfAborted(signal)
    const filteredVocals = await applyVocalBandFilters(rawCenter, sampleRate)
    throwIfAborted(signal)

    const OfflineCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext })
        .webkitOfflineAudioContext
    const tempCtx = new OfflineCtx(1, length, sampleRate)
    const vocalBuffer = tempCtx.createBuffer(1, length, sampleRate)
    const vocalCopy = new Float32Array(length)
    vocalCopy.set(filteredVocals)
    vocalBuffer.copyToChannel(vocalCopy, 0)

    // Step 2: Build stereo bass-preserved karaoke instrumental
    report('separating', 72, 'Extracting instrumental & background music...')
    await yieldToUi()

    const instrumentalBuffer = await buildInstrumentalBuffer(decoded)
    throwIfAborted(signal)

    // Step 3: Encode both stems to downloadable WAV blobs
    report('downloading', 90, 'Encoding Vocals & Instrumental WAV tracks...')
    await yieldToUi()

    const vocalsBlob = encodeAudioBufferToWav(vocalBuffer)
    const instrumentalBlob = encodeAudioBufferToWav(instrumentalBuffer)

    const vocalsUrl = URL.createObjectURL(vocalsBlob)
    const instrumentalUrl = URL.createObjectURL(instrumentalBlob)

    report('done', 100, 'Vocals & Instrumental separated locally in browser!')

    return {
      vocalsBlob,
      vocalsUrl,
      instrumentalBlob,
      instrumentalUrl,
      cleanup: () => {
        URL.revokeObjectURL(vocalsUrl)
        URL.revokeObjectURL(instrumentalUrl)
      },
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Vocal separation failed.'
    report('error', 0, message)
    throw err
  } finally {
    if (audioCtx) {
      await audioCtx.close().catch(() => {})
    }
  }
}