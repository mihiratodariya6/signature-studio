import type { AudioTrackClip, AudioTrackRole } from '../../types/voice'

type AudioBufferMap = Map<string, AudioBuffer>

export interface DecodedAudioMeta {
  buffer: AudioBuffer
  duration: number
  waveformPeaks: number[]
}

/**
 * Generates normalized amplitude peaks (0..1) from a decoded AudioBuffer
 * for lightweight canvas/SVG waveform rendering.
 */
export function extractWaveformPeaks(buffer: AudioBuffer, peakCount: number = 96): number[] {
  const count = Math.max(16, Math.min(300, peakCount))
  const channelData = buffer.getChannelData(0)
  if (!channelData.length) return new Array(count).fill(0.05)

  const blockSize = Math.max(1, Math.floor(channelData.length / count))
  const peaks: number[] = []
  let maxPeak = 0.001

  for (let i = 0; i < count; i++) {
    const start = i * blockSize
    const end = Math.min(channelData.length, start + blockSize)
    let sumSq = 0
    for (let j = start; j < end; j++) {
      const sample = channelData[j]
      sumSq += sample * sample
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start))
    peaks.push(rms)
    if (rms > maxPeak) maxPeak = rms
  }

  return peaks.map((p) => Number(Math.max(0.04, Math.min(1, p / maxPeak)).toFixed(3)))
}

/**
 * Encodes an AudioBuffer (mono or stereo) into a standard 16-bit PCM WAV Blob.
 */
export function encodeAudioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, Math.max(1, buffer.numberOfChannels))
  const sampleRate = buffer.sampleRate
  const length = buffer.length
  const bytesPerSample = 2
  const blockAlign = numChannels * bytesPerSample
  const dataByteLength = length * blockAlign
  const arrayBuffer = new ArrayBuffer(44 + dataByteLength)
  const view = new DataView(arrayBuffer)

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataByteLength, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, dataByteLength, true)

  const channels: Float32Array[] = []
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch))
  }

  let offset = 44
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] ?? 0))
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += 2
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' })
}

/**
 * Splits an AudioTrackClip at a given project timeline time (seconds).
 * Returns two trimmed clips or null if splitTime is too close to the clip edges.
 */
export function splitAudioClipAtTime(
  clip: AudioTrackClip,
  splitTime: number
): [AudioTrackClip, AudioTrackClip] | null {
  const clipDuration = Math.max(0.1, clip.trimEnd - clip.trimStart)
  const clipEnd = clip.startTime + clipDuration
  if (splitTime <= clip.startTime + 0.15 || splitTime >= clipEnd - 0.15) {
    return null
  }

  const offsetIntoClip = splitTime - clip.startTime
  const splitSourcePoint = Number((clip.trimStart + offsetIntoClip).toFixed(3))
  const splitRatio = offsetIntoClip / clipDuration
  const peakSplitIdx = Math.max(
    2,
    Math.min(clip.waveformPeaks.length - 2, Math.round(clip.waveformPeaks.length * splitRatio))
  )

  const left: AudioTrackClip = {
    ...clip,
    id: `${clip.id}-a`,
    trimEnd: splitSourcePoint,
    fadeOut: Math.min(clip.fadeOut, Math.max(0, offsetIntoClip * 0.4)),
    waveformPeaks: clip.waveformPeaks.slice(0, peakSplitIdx),
  }

  const rightDuration = clipEnd - splitTime
  const right: AudioTrackClip = {
    ...clip,
    id: `audio-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name: `${clip.name} (2)`,
    startTime: Number(splitTime.toFixed(3)),
    trimStart: splitSourcePoint,
    fadeIn: Math.min(clip.fadeIn, Math.max(0, rightDuration * 0.4)),
    waveformPeaks: clip.waveformPeaks.slice(peakSplitIdx),
  }

  return [left, right]
}

/**
 * Web Audio multi-track playback, decoding, and OfflineAudioContext mixdown engine.
 */
export class MultiTrackAudioEngine {
  private ctx: AudioContext | null = null
  private bufferCache: AudioBufferMap = new Map()
  private activeSources: AudioBufferSourceNode[] = []

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = new AudioCtxCtor()
    }
    return this.ctx
  }

  public getCachedBuffer(src: string): AudioBuffer | null {
    return this.bufferCache.get(src) ?? null
  }

  public async decodeFromUrl(src: string): Promise<DecodedAudioMeta> {
    const cached = this.bufferCache.get(src)
    if (cached) {
      return {
        buffer: cached,
        duration: cached.duration,
        waveformPeaks: extractWaveformPeaks(cached),
      }
    }

    const ctx = this.ensureContext()
    const response = await fetch(src)
    const arrayBuffer = await response.arrayBuffer()
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0))
    this.bufferCache.set(src, decoded)

    return {
      buffer: decoded,
      duration: decoded.duration,
      waveformPeaks: extractWaveformPeaks(decoded),
    }
  }

  public async createClipFromBlob(
    blob: Blob,
    name: string,
    role: AudioTrackRole,
    startTime: number = 0
  ): Promise<{ clip: AudioTrackClip; buffer: AudioBuffer }> {
    const src = URL.createObjectURL(blob)
    const meta = await this.decodeFromUrl(src)
    const safeDur = Number(Math.max(0.2, meta.duration).toFixed(3))

    const clip: AudioTrackClip = {
      id: `audio-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      role,
      src,
      trimStart: 0,
      trimEnd: safeDur,
      startTime: Math.max(0, Number(startTime.toFixed(3))),
      sourceDuration: safeDur,
      volume: 1,
      muted: false,
      locked: false,
      fadeIn: 0,
      fadeOut: 0,
      waveformPeaks: meta.waveformPeaks,
    }

    return { clip, buffer: meta.buffer }
  }

  public stop(): void {
    for (const node of this.activeSources) {
      try {
        node.stop()
        node.disconnect()
      } catch {
        // Already stopped
      }
    }
    this.activeSources = []
  }

  public async playFrom(tracks: AudioTrackClip[], timelineTime: number): Promise<void> {
    this.stop()
    const playable = tracks.filter((t) => !t.muted && t.volume > 0.001)
    if (!playable.length) return

    const ctx = this.ensureContext()
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {})
    }

    const now = ctx.currentTime + 0.02

    for (const track of playable) {
      let buffer = this.bufferCache.get(track.src)
      if (!buffer) {
        try {
          const decoded = await this.decodeFromUrl(track.src)
          buffer = decoded.buffer
        } catch {
          continue
        }
      }

      const clipDur = Math.max(0.05, track.trimEnd - track.trimStart)
      const clipEnd = track.startTime + clipDur
      if (clipEnd <= timelineTime) continue

      const delaySec = Math.max(0, track.startTime - timelineTime)
      const alreadyPassed = Math.max(0, timelineTime - track.startTime)
      const sourceOffset = Math.min(buffer.duration - 0.02, track.trimStart + alreadyPassed)
      const remainingDur = Math.max(0.02, clipDur - alreadyPassed)

      const source = ctx.createBufferSource()
      source.buffer = buffer

      const gain = ctx.createGain()
      const startAt = now + delaySec
      const endAt = startAt + remainingDur
      const targetVol = Math.max(0.0001, Math.min(1.5, track.volume))

      // Apply Fade In & Fade Out envelopes accurately
      if (track.fadeIn > 0.01 && alreadyPassed < track.fadeIn) {
        const fadeLeft = Math.min(remainingDur, track.fadeIn - alreadyPassed)
        const startRatio = alreadyPassed / track.fadeIn
        gain.gain.setValueAtTime(Math.max(0.0001, targetVol * startRatio), startAt)
        gain.gain.linearRampToValueAtTime(targetVol, startAt + fadeLeft)
      } else {
        gain.gain.setValueAtTime(targetVol, startAt)
      }

      if (track.fadeOut > 0.01) {
        const fadeOutStart = Math.max(startAt, endAt - track.fadeOut)
        gain.gain.setValueAtTime(targetVol, fadeOutStart)
        gain.gain.linearRampToValueAtTime(0.0001, endAt)
      }

      source.connect(gain)
      gain.connect(ctx.destination)
      source.start(startAt, sourceOffset, remainingDur)
      this.activeSources.push(source)
    }
  }

  /**
   * Renders all unmuted timeline audio tracks into a single stereo AudioBuffer
   * for WAV download or synchronized video export.
   */
  public async mixTracksToAudioBuffer(
    tracks: AudioTrackClip[],
    totalDuration: number,
    sampleRate: number = 44100
  ): Promise<AudioBuffer | null> {
    const active = tracks.filter((t) => !t.muted && t.volume > 0.001)
    if (!active.length || totalDuration <= 0.05) return null

    const frameCount = Math.max(1, Math.ceil(totalDuration * sampleRate))
    const offline = new OfflineAudioContext(2, frameCount, sampleRate)

    for (const track of active) {
      let buffer = this.bufferCache.get(track.src)
      if (!buffer) {
        try {
          const meta = await this.decodeFromUrl(track.src)
          buffer = meta.buffer
        } catch {
          continue
        }
      }

      const clipDur = Math.max(0.05, Math.min(track.trimEnd - track.trimStart, totalDuration - track.startTime))
      if (clipDur <= 0.02 || track.startTime >= totalDuration) continue

      const srcNode = offline.createBufferSource()
      srcNode.buffer = buffer

      const gain = offline.createGain()
      const startAt = Math.max(0, track.startTime)
      const endAt = Math.min(totalDuration, startAt + clipDur)
      const targetVol = Math.max(0.0001, Math.min(1.5, track.volume))

      if (track.fadeIn > 0.01) {
        gain.gain.setValueAtTime(0.0001, startAt)
        gain.gain.linearRampToValueAtTime(targetVol, Math.min(endAt, startAt + track.fadeIn))
      } else {
        gain.gain.setValueAtTime(targetVol, startAt)
      }

      if (track.fadeOut > 0.01) {
        const foStart = Math.max(startAt, endAt - track.fadeOut)
        gain.gain.setValueAtTime(targetVol, foStart)
        gain.gain.linearRampToValueAtTime(0.0001, endAt)
      }

      srcNode.connect(gain)
      gain.connect(offline.destination)
      srcNode.start(startAt, Math.max(0, track.trimStart), clipDur)
    }

    return offline.startRendering()
  }

  public async dispose(): Promise<void> {
    this.stop()
    this.bufferCache.clear()
    if (this.ctx && this.ctx.state !== 'closed') {
      await this.ctx.close().catch(() => {})
    }
    this.ctx = null
  }
}