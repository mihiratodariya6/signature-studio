import type { WordTimestamp } from '../../types/animation'
import { splitWordsSafe } from '../../engines/typography/grapheme'

/**
 * Estimates word-level timestamps weighted by visual grapheme length
 * (Unicode-safe for Gujarati, Hindi, and English).
 * Always tagged as source: 'estimated' so users know manual tuning is available.
 */
export function estimateWordTimestamps(
  text: string,
  durationSec: number,
  startOffsetSec: number = 0
): WordTimestamp[] {
  const tokens = splitWordsSafe(text)
  if (!tokens.length) return []

  const safeDur = Math.max(0.2, durationSec)
  const weights = tokens.map((t) => Math.max(2, t.graphemes.length + 1))
  const totalWeight = weights.reduce((a, b) => a + b, 0)

  let cursor = startOffsetSec
  return tokens.map((token, idx) => {
    const slice = (weights[idx] / totalWeight) * safeDur
    const start = Number(cursor.toFixed(3))
    const end = Number((cursor + slice).toFixed(3))
    cursor += slice
    return {
      id: `wt-${idx}-${Date.now()}`,
      text: token.word,
      start,
      end,
      source: 'estimated',
    }
  })
}

/**
 * Aligns words to real speech activity inside a decoded AudioBuffer
 * by detecting active RMS energy windows (leading/trailing silence removal
 * and energy-weighted word spans).
 * Tagged honestly as source: 'onset' (approximate — user can refine manually).
 */
export function alignWordsToAudioOnsets(
  text: string,
  buffer: AudioBuffer,
  trimStart: number = 0,
  trimEnd?: number
): WordTimestamp[] {
  const tokens = splitWordsSafe(text)
  if (!tokens.length) return []

  const sr = buffer.sampleRate
  const ch = buffer.getChannelData(0)
  const startSample = Math.max(0, Math.floor(trimStart * sr))
  const endSample = Math.min(ch.length, Math.floor((trimEnd ?? buffer.duration) * sr))
  const spanSamples = endSample - startSample
  if (spanSamples <= 256) {
    return estimateWordTimestamps(text, Math.max(0.5, (trimEnd ?? buffer.duration) - trimStart), 0)
  }

  // Analyze 25ms RMS frames
  const frameSize = Math.max(128, Math.floor(sr * 0.025))
  const frameCount = Math.floor(spanSamples / frameSize)
  const energies: number[] = []
  let maxEnergy = 0.0001

  for (let f = 0; f < frameCount; f++) {
    const fStart = startSample + f * frameSize
    const fEnd = Math.min(endSample, fStart + frameSize)
    let sum = 0
    for (let i = fStart; i < fEnd; i++) {
      const s = ch[i]
      sum += s * s
    }
    const rms = Math.sqrt(sum / Math.max(1, fEnd - fStart))
    energies.push(rms)
    if (rms > maxEnergy) maxEnergy = rms
  }

  // Detect active vocal region (above 9% of peak energy)
  const threshold = maxEnergy * 0.09
  let firstActiveFrame = 0
  let lastActiveFrame = Math.max(0, frameCount - 1)

  for (let f = 0; f < frameCount; f++) {
    if (energies[f] >= threshold) {
      firstActiveFrame = f
      break
    }
  }
  for (let f = frameCount - 1; f >= firstActiveFrame; f--) {
    if (energies[f] >= threshold) {
      lastActiveFrame = f
      break
    }
  }

  const activeStartSec = (firstActiveFrame * frameSize) / sr
  const activeEndSec = Math.max(activeStartSec + 0.25, ((lastActiveFrame + 1) * frameSize) / sr)
  const activeSpan = activeEndSec - activeStartSec

  // Weight each word by grapheme count inside the detected speech region
  const weights = tokens.map((t) => Math.max(2, t.graphemes.length + 1))
  const totalWeight = weights.reduce((a, b) => a + b, 0)

  let cursor = activeStartSec
  return tokens.map((token, idx) => {
    const slice = (weights[idx] / totalWeight) * activeSpan
    const start = Number(cursor.toFixed(3))
    const end = Number((cursor + slice).toFixed(3))
    cursor += slice
    return {
      id: `wt-onset-${idx}-${Date.now()}`,
      text: token.word,
      start,
      end,
      source: 'onset',
    }
  })
}

/**
 * Manual timing correction for a single word timestamp, clamped cleanly.
 */
export function updateWordTimestamp(
  list: WordTimestamp[],
  wordId: string,
  nextStart: number,
  nextEnd: number
): WordTimestamp[] {
  return list.map((w) => {
    if (w.id !== wordId) return w
    const s = Math.max(0, Number(nextStart.toFixed(2)))
    const e = Math.max(s + 0.05, Number(nextEnd.toFixed(2)))
    return { ...w, start: s, end: e, source: 'manual' }
  })
}

/**
 * Shifts all word timestamps forward/backward by `deltaSec` seconds.
 */
export function shiftWordTimestamps(list: WordTimestamp[], deltaSec: number): WordTimestamp[] {
  return list.map((w) => {
    const s = Math.max(0, Number((w.start + deltaSec).toFixed(2)))
    const e = Math.max(s + 0.05, Number((w.end + deltaSec).toFixed(2)))
    return { ...w, start: s, end: e, source: 'manual' }
  })
}