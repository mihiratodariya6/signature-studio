export type TimelineTrackKind =
  | 'text'
  | 'background'
  | 'shape'
  | 'image'
  | 'video'
  | 'voice'
  | 'music'
  | 'sfx'

export interface TimelineViewportState {
  /** Pixels per second on the horizontal timeline ruler */
  zoomPxPerSec: number
  scrollLeftPx: number
  trackHeightPx: number
  snapToPlayhead: boolean
  snapToClips: boolean
  snapThresholdSec: number
}

export interface TimelineSelectionState {
  selectedLayerId: string | null
  selectedAudioId: string | null
  selectedKeyframeId: string | null
}

export const DEFAULT_TIMELINE_VIEWPORT: TimelineViewportState = {
  zoomPxPerSec: 90,
  scrollLeftPx: 0,
  trackHeightPx: 44,
  snapToPlayhead: true,
  snapToClips: true,
  snapThresholdSec: 0.12,
}