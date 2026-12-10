import type { CaptionSegment } from '../types/captions'

function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, seconds)
  const hrs = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = Math.floor(safe % 60)
  const ms = Math.floor((safe % 1) * 1000)

  const pad = (n: number, len = 2) => n.toString().padStart(len, '0')
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`
}

export function generateSRT(segments: CaptionSegment[]): string {
  return segments
    .map((seg, idx) => {
      const start = formatSrtTime(seg.start)
      const end = formatSrtTime(seg.end)
      return `${idx + 1}\n${start} --> ${end}\n${seg.text.trim()}\n`
    })
    .join('\n')
}

export function downloadSRT(segments: CaptionSegment[], baseName = 'signature-captions') {
  const content = '\uFEFF' + generateSRT(segments) // UTF-8 BOM for Gujarati/Hindi
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${baseName.replace(/\.[^/.]+$/, '')}.srt`
  a.click()
  URL.revokeObjectURL(url)
}