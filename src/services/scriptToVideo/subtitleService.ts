import type {
  S2VAudioTrack,
  S2VSubtitleCue,
  ScriptScene,
} from '../../types/scriptToVideo'
import { splitWordsSafe } from '../../engines/typography/grapheme'

function pad2(n: number): string {
  return String(Math.floor(Math.max(0, n))).padStart(2, '0')
}

function pad3(n: number): string {
  return String(Math.floor(Math.max(0, n))).padStart(3, '0')
}

export function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, seconds)
  const hrs = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = Math.floor(safe % 60)
  const ms = Math.round((safe - Math.floor(safe)) * 1000)
  return `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)},${pad3(Math.min(999, ms))}`
}

function parseSrtTimestamp(raw: string): number | null {
  const match = raw
    .trim()
    .match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/)
  if (!match) return null
  const hrs = parseInt(match[1], 10)
  const mins = parseInt(match[2], 10)
  const secs = parseInt(match[3], 10)
  const ms = parseInt(match[4].padEnd(3, '0'), 10)
  return Number((hrs * 3600 + mins * 60 + secs + ms / 1000).toFixed(3))
}

/**
 * Parses a standard .SRT subtitle file into editable S2VSubtitleCue items.
 * Supports UTF-8 Gujarati, Hindi, and English text cleanly.
 */
export function parseSrtToCues(srtText: string): S2VSubtitleCue[] {
  const normalized = srtText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim()
  if (!normalized) return []

  const blocks = normalized.split(/\n\s*\n+/)
  const cues: S2VSubtitleCue[] = []

  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i]
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines.length < 2) continue

    const timeLineIdx = lines.findIndex((l) => l.includes('-->'))
    if (timeLineIdx === -1) continue

    const [startRaw, endRaw] = lines[timeLineIdx].split('-->').map((s) => s.trim())
    const startTime = parseSrtTimestamp(startRaw || '')
    const endTime = parseSrtTimestamp((endRaw || '').split(/\s+/)[0] || '')
    if (startTime === null || endTime === null) continue

    const text = lines
      .slice(timeLineIdx + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim()
    if (!text) continue

    cues.push({
      id: `sub-srt-${Date.now()}-${i}`,
      startTime,
      endTime: Math.max(startTime + 0.25, endTime),
      text,
    })
  }

  return cues.sort((a, b) => a.startTime - b.startTime)
}

/**
 * Serializes subtitle cues into standard .SRT format.
 */
export function exportCuesToSrt(cues: S2VSubtitleCue[]): string {
  const sorted = [...cues].sort((a, b) => a.startTime - b.startTime)
  return sorted
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTime(cue.startTime)} --> ${formatSrtTime(cue.endTime)}\n${cue.text.trim()}`
    )
    .join('\n\n')
}

export function downloadSrtFile(cues: S2VSubtitleCue[], projectName: string): void {
  const content = exportCuesToSrt(cues)
  if (!content.trim()) return
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const slug = projectName.replace(/[^\w-]+/g, '-').toLowerCase() || 'script-video'
  const a = document.createElement('a')
  a.href = url
  a.download = `${slug}-signaturestudio.srt`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Generates clean, well-paced subtitle cues from scene narrations.
 * If a scene has an assigned voiceover clip, uses that voiceover's exact start & duration window.
 * Splits long narrations into crisp 6–8 word chunks using Unicode-safe grapheme splitting.
 */
export function generateSubtitlesFromScenes(
  scenes: ScriptScene[],
  audioTracks: S2VAudioTrack[],
  maxWordsPerCue: number = 7
): S2VSubtitleCue[] {
  const cues: S2VSubtitleCue[] = []
  let sceneCursor = 0

  for (let sIdx = 0; sIdx < scenes.length; sIdx++) {
    const scene = scenes[sIdx]
    const sceneDur = Math.max(0.5, scene.durationSec)
    const sceneStart = sceneCursor
    sceneCursor += sceneDur

    const text = scene.narrationText.trim()
    if (!text) continue

    // Prefer assigned voiceover timing window if available
    const boundVoice = scene.voiceoverTrackId
      ? audioTracks.find((t) => t.id === scene.voiceoverTrackId && !t.muted)
      : null

    const windowStart = boundVoice ? boundVoice.startTime : sceneStart
    const windowDur = boundVoice
      ? Math.max(0.5, Math.min(sceneDur, boundVoice.trimEnd - boundVoice.trimStart))
      : sceneDur

    const tokens = splitWordsSafe(text)
    if (!tokens.length) continue

    // Group words into readable chunks
    const groups: string[] = []
    for (let i = 0; i < tokens.length; i += maxWordsPerCue) {
      groups.push(
        tokens
          .slice(i, i + maxWordsPerCue)
          .map((t) => t.word)
          .join(' ')
      )
    }

    const weights = groups.map((g) => Math.max(3, splitWordsSafe(g).reduce((a, w) => a + w.graphemes.length, 0)))
    const totalWeight = weights.reduce((a, b) => a + b, 0)

    let cueCursor = windowStart
    groups.forEach((chunk, gIdx) => {
      const slice = (weights[gIdx] / totalWeight) * windowDur
      const startTime = Number(cueCursor.toFixed(2))
      const endTime = Number(Math.max(startTime + 0.3, cueCursor + slice).toFixed(2))
      cueCursor += slice

      cues.push({
        id: `sub-${Date.now()}-${sIdx}-${gIdx}`,
        startTime,
        endTime,
        text: chunk,
        sceneId: scene.id,
      })
    })
  }

  return cues
}

export function shiftSubtitleCues(cues: S2VSubtitleCue[], deltaSec: number): S2VSubtitleCue[] {
  return cues.map((c) => {
    const startTime = Number(Math.max(0, c.startTime + deltaSec).toFixed(2))
    const endTime = Number(Math.max(startTime + 0.25, c.endTime + deltaSec).toFixed(2))
    return { ...c, startTime, endTime }
  })
}