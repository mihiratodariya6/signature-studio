export interface SpeechRegion {
  start: number
  end: number
  averageEnergy: number
}

export interface AudioChunkSlice {
  samples: Float32Array
  offsetSeconds: number
  durationSeconds: number
}

/**
 * Energy-based Voice Activity Detection (VAD) on 16kHz mono PCM.
 * Identifies active vocal/speech intervals using adaptive noise floor thresholding.
 */
export function detectSpeechRegions(
  samples: Float32Array,
  sampleRate = 16000,
  options?: {
    frameMs?: number
    minSpeechSec?: number
    minSilenceSec?: number
    padSec?: number
  }
): SpeechRegion[] {
  if (!samples.length) return []

  const frameMs = options?.frameMs ?? 30
  const minSpeechSec = options?.minSpeechSec ?? 0.2
  const minSilenceSec = options?.minSilenceSec ?? 0.35
  const padSec = options?.padSec ?? 0.12

  const frameSize = Math.max(1, Math.floor((sampleRate * frameMs) / 1000))
  const frameCount = Math.floor(samples.length / frameSize)
  if (frameCount === 0) return []

  const energies = new Float32Array(frameCount)
  for (let f = 0; f < frameCount; f++) {
    let sumSq = 0
    const offset = f * frameSize
    for (let i = 0; i < frameSize; i++) {
      const s = samples[offset + i]
      sumSq += s * s
    }
    energies[f] = Math.sqrt(sumSq / frameSize)
  }

  // Adaptive threshold from 20th-percentile noise floor and 90th-percentile peak
  const sorted = Float32Array.from(energies).sort()
  const noiseFloor = sorted[Math.floor(frameCount * 0.2)] || 0.002
  const activeRef = sorted[Math.floor(frameCount * 0.9)] || 0.05
  if (activeRef < 0.003) return [] // Entire track is silent

  const threshold = Math.max(0.008, noiseFloor + (activeRef - noiseFloor) * 0.18)
  const frameSec = frameSize / sampleRate
  const maxGapFrames = Math.ceil(minSilenceSec / frameSec)

  const rawRegions: SpeechRegion[] = []
  let inSpeech = false
  let speechStart = 0
  let silenceRun = 0
  let energySum = 0
  let energyFrames = 0

  for (let f = 0; f < frameCount; f++) {
    const isActive = energies[f] >= threshold
    if (isActive) {
      if (!inSpeech) {
        inSpeech = true
        speechStart = f
        energySum = 0
        energyFrames = 0
      }
      silenceRun = 0
      energySum += energies[f]
      energyFrames++
    } else if (inSpeech) {
      silenceRun++
      if (silenceRun >= maxGapFrames) {
        const endFrame = f - silenceRun + 1
        const startSec = Math.max(0, speechStart * frameSec - padSec)
        const endSec = Math.min(samples.length / sampleRate, endFrame * frameSec + padSec)
        if (endSec - startSec >= minSpeechSec) {
          rawRegions.push({
            start: Number(startSec.toFixed(2)),
            end: Number(endSec.toFixed(2)),
            averageEnergy: energyFrames ? energySum / energyFrames : 0,
          })
        }
        inSpeech = false
        silenceRun = 0
      }
    }
  }

  if (inSpeech) {
    const startSec = Math.max(0, speechStart * frameSec - padSec)
    const endSec = samples.length / sampleRate
    if (endSec - startSec >= minSpeechSec) {
      rawRegions.push({
        start: Number(startSec.toFixed(2)),
        end: Number(endSec.toFixed(2)),
        averageEnergy: energyFrames ? energySum / energyFrames : 0,
      })
    }
  }

  // Merge overlapping padded regions
  const merged: SpeechRegion[] = []
  for (const reg of rawRegions) {
    const prev = merged[merged.length - 1]
    if (prev && reg.start <= prev.end + 0.05) {
      prev.end = Math.max(prev.end, reg.end)
      prev.averageEnergy = (prev.averageEnergy + reg.averageEnergy) / 2
    } else {
      merged.push({ ...reg })
    }
  }

  return merged
}

/**
 * Splits long 16kHz audio into manageable chunks (default 28s with 2s overlap)
 * aligned near low-energy pause boundaries where possible to prevent mid-word cuts.
 */
export function buildSafeAudioChunks(
  samples: Float32Array,
  sampleRate = 16000,
  maxChunkSec = 28,
  overlapSec = 2
): AudioChunkSlice[] {
  const totalSec = samples.length / sampleRate
  if (totalSec <= maxChunkSec + 2) {
    return [{ samples, offsetSeconds: 0, durationSeconds: totalSec }]
  }

  const chunks: AudioChunkSlice[] = []
  const stepSec = Math.max(10, maxChunkSec - overlapSec)
  let cursorSec = 0

  while (cursorSec < totalSec) {
    let endSec = Math.min(totalSec, cursorSec + maxChunkSec)

    // Search +/- 1.5s around target boundary for lowest energy point (quiet breath/pause)
    if (endSec < totalSec) {
      const searchStart = Math.max(cursorSec + 10, endSec - 1.5)
      const searchEnd = Math.min(totalSec, endSec + 1.5)
      const winSize = Math.floor(sampleRate * 0.08)
      let bestSec = endSec
      let lowestRms = Number.POSITIVE_INFINITY

      for (let t = searchStart; t <= searchEnd; t += 0.08) {
        const idx = Math.floor(t * sampleRate)
        if (idx + winSize >= samples.length) break
        let sum = 0
        for (let i = 0; i < winSize; i++) {
          const s = samples[idx + i]
          sum += s * s
        }
        const rms = Math.sqrt(sum / winSize)
        if (rms < lowestRms) {
          lowestRms = rms
          bestSec = t
        }
      }
      endSec = bestSec
    }

    const startIdx = Math.floor(cursorSec * sampleRate)
    const endIdx = Math.min(samples.length, Math.floor(endSec * sampleRate))
    chunks.push({
      samples: samples.subarray(startIdx, endIdx),
      offsetSeconds: Number(cursorSec.toFixed(2)),
      durationSeconds: Number(((endIdx - startIdx) / sampleRate).toFixed(2)),
    })

    if (endSec >= totalSec) break
    cursorSec = Math.max(cursorSec + stepSec, endSec - overlapSec)
  }

  return chunks
}

/**
 * Finds local amplitude onset peaks inside a time window for audio-guided word alignment.
 */
export function detectLocalOnsets(
  samples: Float32Array,
  startSec: number,
  endSec: number,
  sampleRate = 16000
): number[] {
  const startIdx = Math.max(0, Math.floor(startSec * sampleRate))
  const endIdx = Math.min(samples.length, Math.floor(endSec * sampleRate))
  if (endIdx - startIdx < sampleRate * 0.1) return []

  const hop = Math.floor(sampleRate * 0.02) // 20ms hop
  const win = Math.floor(sampleRate * 0.04) // 40ms window
  const frameCount = Math.floor((endIdx - startIdx - win) / hop)
  if (frameCount < 3) return []

  const env = new Float32Array(frameCount)
  let maxEnv = 0
  for (let f = 0; f < frameCount; f++) {
    let sum = 0
    const base = startIdx + f * hop
    for (let i = 0; i < win; i++) {
      const s = samples[base + i]
      sum += s * s
    }
    env[f] = Math.sqrt(sum / win)
    if (env[f] > maxEnv) maxEnv = env[f]
  }
  if (maxEnv < 0.004) return []

  const onsets: number[] = []
  const minPeakDelta = maxEnv * 0.14
  const minGapSec = 0.14
  let lastOnset = startSec - minGapSec

  for (let f = 1; f < frameCount - 1; f++) {
    const flux = env[f] - env[f - 1]
    if (flux > minPeakDelta && env[f] >= env[f + 1]) {
      const t = startSec + (f * hop) / sampleRate
      if (t - lastOnset >= minGapSec) {
        onsets.push(Number(t.toFixed(2)))
        lastOnset = t
      }
    }
  }

  return onsets
}