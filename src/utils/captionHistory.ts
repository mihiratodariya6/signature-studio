import type { CaptionSegment } from '../types/captions'

export interface CaptionHistoryState {
  past: CaptionSegment[][]
  present: CaptionSegment[]
  future: CaptionSegment[][]
}

const MAX_HISTORY = 50

function cloneSegments(segments: CaptionSegment[]): CaptionSegment[] {
  return segments.map((s) => ({
    ...s,
    words: s.words.map((w) => ({ ...w })),
  }))
}

export function createCaptionHistory(initial: CaptionSegment[] = []): CaptionHistoryState {
  return {
    past: [],
    present: cloneSegments(initial),
    future: [],
  }
}

export function pushCaptionHistory(
  state: CaptionHistoryState,
  next: CaptionSegment[]
): CaptionHistoryState {
  const nextPast = [...state.past, cloneSegments(state.present)]
  if (nextPast.length > MAX_HISTORY) {
    nextPast.shift()
  }
  return {
    past: nextPast,
    present: cloneSegments(next),
    future: [],
  }
}

export function undoCaptionHistory(state: CaptionHistoryState): CaptionHistoryState {
  if (state.past.length === 0) return state
  const previous = state.past[state.past.length - 1]
  return {
    past: state.past.slice(0, -1),
    present: cloneSegments(previous),
    future: [cloneSegments(state.present), ...state.future].slice(0, MAX_HISTORY),
  }
}

export function redoCaptionHistory(state: CaptionHistoryState): CaptionHistoryState {
  if (state.future.length === 0) return state
  const next = state.future[0]
  return {
    past: [...state.past, cloneSegments(state.present)].slice(-MAX_HISTORY),
    present: cloneSegments(next),
    future: state.future.slice(1),
  }
}