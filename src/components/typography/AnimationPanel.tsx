import React, { useState } from 'react'
import { Diamond, Plus, Trash2 } from 'lucide-react'
import type {
  AnimationDirection,
  AnimationGranularity,
  ContinuousAnimationType,
  EasingName,
  EntranceAnimationType,
  ExitAnimationType,
  KeyframePoint,
  KeyframeProperty,
  LayerAnimationConfig,
} from '../../types/animation'
import type { StudioLayer } from '../../types/typography'
import { ProBadge } from '../common/ProBadge'

interface AnimationPanelProps {
  layer: StudioLayer | null
  currentTime: number
  onUpdateAnimation: (patch: Partial<LayerAnimationConfig>) => void
  onUpdateKeyframes: (keyframes: KeyframePoint[]) => void
}

const ENTRANCES: Array<{ id: EntranceAnimationType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'fadeIn', label: 'Fade In' },
  { id: 'slideUp', label: 'Slide Up' },
  { id: 'slideDown', label: 'Slide Down' },
  { id: 'slideLeft', label: 'Slide Left' },
  { id: 'slideRight', label: 'Slide Right' },
  { id: 'zoomIn', label: 'Zoom In' },
  { id: 'popIn', label: 'Pop In' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'letterReveal', label: 'Letter Reveal' },
  { id: 'wordReveal', label: 'Word Reveal' },
  { id: 'maskReveal', label: 'Mask Reveal' },
  { id: 'scaleReveal', label: 'Scale Reveal' },
  { id: 'rotateIn', label: 'Rotate In' },
  { id: 'blurReveal', label: 'Blur Reveal' },
]

const EXITS: Array<{ id: ExitAnimationType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'fadeOut', label: 'Fade Out' },
  { id: 'slideOut', label: 'Slide Out' },
  { id: 'zoomOut', label: 'Zoom Out' },
  { id: 'shrink', label: 'Shrink' },
  { id: 'blurOut', label: 'Blur Out' },
  { id: 'rotateOut', label: 'Rotate Out' },
  { id: 'letterDisappear', label: 'Letter Out' },
  { id: 'wordDisappear', label: 'Word Out' },
]

const CONTINUOUS: Array<{ id: ContinuousAnimationType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'floating', label: 'Floating' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'shake', label: 'Shake' },
  { id: 'wave', label: 'Wave' },
  { id: 'swing', label: 'Swing' },
  { id: 'rotate', label: 'Rotate' },
  { id: 'glowPulse', label: 'Glow Pulse' },
  { id: 'neonFlicker', label: 'Neon Flicker' },
  { id: 'trackingAnimation', label: 'Tracking' },
  { id: 'glitchLoop', label: 'Glitch Loop' },
]

const KF_PROPS: Array<{ id: KeyframeProperty; label: string }> = [
  { id: 'x', label: 'Position X (%)' },
  { id: 'y', label: 'Position Y (%)' },
  { id: 'scale', label: 'Scale' },
  { id: 'rotation', label: 'Rotation (°)' },
  { id: 'opacity', label: 'Opacity (0–1)' },
  { id: 'blur', label: 'Blur (px)' },
  { id: 'glowBlur', label: 'Glow (px)' },
  { id: 'shadowBlur', label: 'Shadow (px)' },
  { id: 'color', label: 'Text Color' },
]

function toHexColor(value: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback
}

export const AnimationPanel: React.FC<AnimationPanelProps> = ({
  layer,
  currentTime,
  onUpdateAnimation,
  onUpdateKeyframes,
}) => {
  const [kfProp, setKfProp] = useState<KeyframeProperty>('y')

  if (!layer) {
    return (
      <div className="rounded-xl border border-dashed border-slate-800 bg-[#0D131A] p-4 text-center text-xs text-slate-400">
        Select a layer to configure kinetic animations, word/letter stagger, karaoke, and keyframes.
      </div>
    )
  }

  const anim = layer.animation
  const localTime = Math.max(0, Number((currentTime - layer.startTime).toFixed(2)))

  const handleAddKeyframe = () => {
    let defaultVal: number | string = 0
    if (kfProp === 'x') defaultVal = layer.x
    else if (kfProp === 'y') defaultVal = layer.y
    else if (kfProp === 'scale') defaultVal = layer.scale
    else if (kfProp === 'rotation') defaultVal = layer.rotation
    else if (kfProp === 'opacity') defaultVal = layer.opacity
    else if (kfProp === 'color') defaultVal = layer.kind === 'text' ? layer.fill.color : '#00E5FF'

    const nextKf: KeyframePoint = {
      id: `kf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      time: localTime,
      property: kfProp,
      value: defaultVal,
      easing: anim.easing,
      cubicBezier: anim.cubicBezier,
    }
    onUpdateKeyframes([...layer.keyframes, nextKf])
  }

  const hasKaraokeBg =
    Boolean(anim.karaoke.activeWordBg) && anim.karaoke.activeWordBg !== 'transparent'

  return (
    <div className="space-y-4 text-xs">
      {/* Entrance / Exit / Continuous */}
      <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-cyan-300">
          Motion Presets &amp; Timing
        </span>

        <div className="grid grid-cols-1 gap-2">
          <div>
            <label className="mb-1 block text-[10px] text-slate-400">Entrance Animation</label>
            <select id="select-AnimationPanel-1" aria-label="AnimationPanel option 1"
              value={anim.entrance}
              onChange={(e) =>
                onUpdateAnimation({ entrance: e.target.value as EntranceAnimationType })
              }
              className="w-full rounded-lg border border-slate-800 bg-[#0A0F14] px-2.5 py-1.5 text-white outline-none focus:border-cyan-400"
            >
              {ENTRANCES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[10px] text-slate-400">Exit Animation</label>
              <select id="select-AnimationPanel-2" aria-label="AnimationPanel option 2"
                value={anim.exit}
                onChange={(e) => onUpdateAnimation({ exit: e.target.value as ExitAnimationType })}
                className="w-full rounded-lg border border-slate-800 bg-[#0A0F14] px-2.5 py-1.5 text-white outline-none focus:border-cyan-400"
              >
                {EXITS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-slate-400">Continuous Loop</label>
              <select id="select-AnimationPanel-3" aria-label="AnimationPanel option 3"
                value={anim.continuous}
                onChange={(e) =>
                  onUpdateAnimation({ continuous: e.target.value as ContinuousAnimationType })
                }
                className="w-full rounded-lg border border-slate-800 bg-[#0A0F14] px-2.5 py-1.5 text-white outline-none focus:border-cyan-400"
              >
                {CONTINUOUS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Duration / Delay / Exit Duration */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div>
            <span className="block text-[9px] text-slate-400">
              Enter ({anim.entranceDuration.toFixed(2)}s)
            </span>
            <input
              type="range"
              min={0.1}
              max={3}
              step={0.05}
              value={anim.entranceDuration}
              onChange={(e) => onUpdateAnimation({ entranceDuration: parseFloat(e.target.value) })}
              className="mt-1 w-full accent-cyan-400"
            />
          </div>
          <div>
            <span className="block text-[9px] text-slate-400">
              Delay ({anim.entranceDelay.toFixed(2)}s)
            </span>
            <input
              type="range"
              min={0}
              max={3}
              step={0.05}
              value={anim.entranceDelay}
              onChange={(e) => onUpdateAnimation({ entranceDelay: parseFloat(e.target.value) })}
              className="mt-1 w-full accent-cyan-400"
            />
          </div>
          <div>
            <span className="block text-[9px] text-slate-400">
              Exit ({anim.exitDuration.toFixed(2)}s)
            </span>
            <input
              type="range"
              min={0.1}
              max={2.5}
              step={0.05}
              value={anim.exitDuration}
              onChange={(e) => onUpdateAnimation({ exitDuration: parseFloat(e.target.value) })}
              className="mt-1 w-full accent-cyan-400"
            />
          </div>
        </div>

        {/* Continuous Speed & Intensity */}
        {anim.continuous !== 'none' && (
          <div className="grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-2">
            <div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Loop Speed</span>
                <span className="font-mono text-white">{anim.continuousSpeed.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={3}
                step={0.1}
                value={anim.continuousSpeed}
                onChange={(e) =>
                  onUpdateAnimation({ continuousSpeed: parseFloat(e.target.value) })
                }
                className="w-full accent-violet-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Intensity</span>
                <span className="font-mono text-white">
                  {Math.round(anim.continuousIntensity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1.5}
                step={0.05}
                value={anim.continuousIntensity}
                onChange={(e) =>
                  onUpdateAnimation({ continuousIntensity: parseFloat(e.target.value) })
                }
                className="w-full accent-violet-400"
              />
            </div>
          </div>
        )}

        {/* Direction, Loop & Repeat Count */}
        <div className="space-y-2 border-t border-slate-800/80 pt-2">
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'normal', label: 'Normal' },
                { id: 'reverse', label: 'Reverse' },
                { id: 'alternate', label: 'Alternate' },
              ] as Array<{ id: AnimationDirection; label: string }>
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onUpdateAnimation({ direction: d.id })}
                className={`rounded-md border py-1 text-[10px] font-semibold ${
                  anim.direction === d.id
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-[#0A0F14] text-slate-400 hover:text-white'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-200">
              <input
                type="checkbox"
                checked={anim.loop}
                onChange={(e) => onUpdateAnimation({ loop: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>Loop Animation</span>
            </label>
            {anim.loop && (
              <label className="flex items-center gap-1.5 text-[10px] text-slate-400">
                <span>Repeats (0=∞)</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={anim.repeatCount}
                  onChange={(e) =>
                    onUpdateAnimation({ repeatCount: Math.max(0, parseInt(e.target.value, 10) || 0) })
                  }
                  className="w-12 rounded border border-slate-800 bg-[#0A0F14] px-1.5 py-0.5 font-mono text-white"
                />
              </label>
            )}
          </div>
        </div>
      </div>

      {/* Word-by-Word / Letter-by-Letter & Karaoke (Gujarati/Hindi Safe) */}
      {layer.kind === 'text' && (
        <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              Word / Letter &amp; Karaoke
            </span>
            <ProBadge featureId="advanced_stagger_karaoke" compact />
          </div>

          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: 'sentence', label: 'Whole' },
                { id: 'line', label: 'Line' },
                { id: 'word', label: 'Word' },
                { id: 'letter', label: 'Letter' },
              ] as Array<{ id: AnimationGranularity; label: string }>
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onUpdateAnimation({ granularity: g.id })}
                className={`rounded-lg border py-1 text-[10px] font-bold ${
                  anim.granularity === g.id
                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-800 bg-[#0A0F14] text-slate-400 hover:text-white'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          {/* Stagger Order */}
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'forward', label: 'Order: Start→End' },
                { id: 'reverse', label: 'End→Start' },
                { id: 'center', label: 'From Center' },
              ] as Array<{ id: LayerAnimationConfig['staggerOrder']; label: string }>
            ).map((ord) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => onUpdateAnimation({ staggerOrder: ord.id })}
                className={`rounded border py-1 text-[9px] font-semibold ${
                  anim.staggerOrder === ord.id
                    ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-800 bg-[#0A0F14] text-slate-400 hover:text-white'
                }`}
              >
                {ord.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="block text-[10px] text-slate-400">
                Word Delay ({anim.wordStaggerDelay.toFixed(2)}s)
              </span>
              <input
                type="range"
                min={0.02}
                max={0.4}
                step={0.01}
                value={anim.wordStaggerDelay}
                onChange={(e) => onUpdateAnimation({ wordStaggerDelay: parseFloat(e.target.value) })}
                className="w-full accent-emerald-400"
              />
            </div>
            <div>
              <span className="block text-[10px] text-slate-400">
                Letter Delay ({anim.letterStaggerDelay.toFixed(3)}s)
              </span>
              <input
                type="range"
                min={0.01}
                max={0.18}
                step={0.005}
                value={anim.letterStaggerDelay}
                onChange={(e) =>
                  onUpdateAnimation({ letterStaggerDelay: parseFloat(e.target.value) })
                }
                className="w-full accent-emerald-400"
              />
            </div>
            <div>
              <span className="block text-[10px] text-slate-400">
                Track In ({anim.animateLetterSpacing}px)
              </span>
              <input
                type="range"
                min={-12}
                max={32}
                step={1}
                value={anim.animateLetterSpacing}
                onChange={(e) =>
                  onUpdateAnimation({ animateLetterSpacing: parseInt(e.target.value, 10) })
                }
                className="w-full accent-cyan-400"
              />
            </div>
            <div>
              <span className="block text-[10px] text-slate-400">
                Word Expand ({anim.animateWordSpacing}px)
              </span>
              <input
                type="range"
                min={-8}
                max={32}
                step={1}
                value={anim.animateWordSpacing}
                onChange={(e) =>
                  onUpdateAnimation({ animateWordSpacing: parseInt(e.target.value, 10) })
                }
                className="w-full accent-cyan-400"
              />
            </div>
          </div>

          {/* Karaoke Highlight */}
          <div className="space-y-2 border-t border-slate-800 pt-2">
            <label className="flex cursor-pointer items-center gap-2 font-bold text-white">
              <input
                type="checkbox"
                checked={anim.karaoke.enabled}
                onChange={(e) =>
                  onUpdateAnimation({
                    karaoke: { ...anim.karaoke, enabled: e.target.checked },
                  })
                }
                className="accent-emerald-400"
              />
              <span>Karaoke Word Highlight</span>
            </label>

            {anim.karaoke.enabled && (
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0A0F14] px-2 py-1">
                  <span className="text-[10px] text-slate-400">Word Color</span>
                  <input
                    type="color"
                    value={toHexColor(anim.karaoke.activeWordColor, '#22FF88')}
                    onChange={(e) =>
                      onUpdateAnimation({
                        karaoke: { ...anim.karaoke, activeWordColor: e.target.value },
                      })
                    }
                    className="h-5 w-7 cursor-pointer rounded bg-transparent"
                  />
                </label>

                <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0A0F14] px-2 py-1">
                  <label className="flex cursor-pointer items-center gap-1 text-[10px] text-slate-400">
                    <input
                      type="checkbox"
                      checked={hasKaraokeBg}
                      onChange={(e) =>
                        onUpdateAnimation({
                          karaoke: {
                            ...anim.karaoke,
                            activeWordBg: e.target.checked ? '#00E5FF' : 'transparent',
                          },
                        })
                      }
                      className="accent-cyan-400"
                    />
                    <span>BG Pill</span>
                  </label>
                  {hasKaraokeBg && (
                    <input
                      type="color"
                      value={toHexColor(anim.karaoke.activeWordBg, '#00E5FF')}
                      onChange={(e) =>
                        onUpdateAnimation({
                          karaoke: { ...anim.karaoke, activeWordBg: e.target.value },
                        })
                      }
                      className="h-5 w-7 cursor-pointer rounded bg-transparent"
                    />
                  )}
                </div>

                <div>
                  <span className="block text-[10px] text-slate-400">
                    Pop Scale ({anim.karaoke.activeWordScale.toFixed(2)}x)
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={1.45}
                    step={0.02}
                    value={anim.karaoke.activeWordScale}
                    onChange={(e) =>
                      onUpdateAnimation({
                        karaoke: {
                          ...anim.karaoke,
                          activeWordScale: parseFloat(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-emerald-400"
                  />
                </div>

                <div>
                  <span className="block text-[10px] text-slate-400">
                    Word Glow ({anim.karaoke.activeWordGlow}px)
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={32}
                    step={1}
                    value={anim.karaoke.activeWordGlow}
                    onChange={(e) =>
                      onUpdateAnimation({
                        karaoke: {
                          ...anim.karaoke,
                          activeWordGlow: parseInt(e.target.value, 10),
                        },
                      })
                    }
                    className="w-full accent-emerald-400"
                  />
                </div>

                <label className="col-span-2 flex cursor-pointer items-center gap-2 text-[11px] text-slate-300">
                  <input
                    type="checkbox"
                    checked={anim.karaoke.progressiveReveal}
                    onChange={(e) =>
                      onUpdateAnimation({
                        karaoke: { ...anim.karaoke, progressiveReveal: e.target.checked },
                      })
                    }
                    className="accent-emerald-400"
                  />
                  <span>Progressive Text Reveal (reveal as spoken)</span>
                </label>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Easing Curves + Cubic Bezier */}
      <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
            Easing &amp; Curve
          </span>
          <ProBadge featureId="custom_animation_curves" compact />
        </div>

        <select id="select-AnimationPanel-4" aria-label="AnimationPanel option 4"
          value={anim.easing}
          onChange={(e) => onUpdateAnimation({ easing: e.target.value as EasingName })}
          className="w-full rounded-lg border border-slate-800 bg-[#0A0F14] px-2.5 py-1.5 text-white"
        >
          <option value="linear">Linear</option>
          <option value="easeIn">Ease In</option>
          <option value="easeOut">Ease Out</option>
          <option value="easeInOut">Ease In Out</option>
          <option value="cubicBezier">Custom Cubic Bezier</option>
        </select>

        {anim.easing === 'cubicBezier' && (
          <div className="grid grid-cols-4 gap-1.5 pt-1">
            {(['P1X', 'P1Y', 'P2X', 'P2Y'] as const).map((lbl, idx) => (
              <label key={lbl} className="text-center">
                <span className="block text-[9px] text-slate-400">{lbl}</span>
                <input
                  type="number"
                  step={0.05}
                  min={idx % 2 === 0 ? 0 : -1}
                  max={idx % 2 === 0 ? 1 : 2}
                  value={anim.cubicBezier[idx]}
                  onChange={(e) => {
                    const next: [number, number, number, number] = [...anim.cubicBezier]
                    next[idx] = parseFloat(e.target.value) || 0
                    onUpdateAnimation({ cubicBezier: next })
                  }}
                  className="mt-0.5 w-full rounded border border-slate-800 bg-[#0A0F14] px-1 py-1 text-center font-mono text-[10px] text-white"
                />
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Real Keyframes Editor */}
      <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-200">
            <Diamond className="h-3 w-3 text-amber-300" />
            Keyframes ({layer.keyframes.length})
          </span>
          <ProBadge featureId="advanced_keyframes" compact />
        </div>

        <div className="flex gap-1.5">
          <select id="select-AnimationPanel-5" aria-label="AnimationPanel option 5"
            value={kfProp}
            onChange={(e) => setKfProp(e.target.value as KeyframeProperty)}
            className="min-w-0 flex-1 rounded-lg border border-slate-800 bg-[#0A0F14] px-2 py-1 text-[11px] text-white"
          >
            {KF_PROPS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleAddKeyframe}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 hover:brightness-110"
          >
            <Plus className="h-3 w-3" />
            @{localTime.toFixed(1)}s
          </button>
        </div>

        {layer.keyframes.length > 0 && (
          <div className="max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
            {layer.keyframes.map((kf) => (
              <div
                key={kf.id}
                className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0A0F14] px-2 py-1 text-[11px]"
              >
                <span className="w-14 truncate font-semibold text-cyan-300">{kf.property}</span>
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  value={kf.time}
                  onChange={(e) => {
                    const t = Math.max(0, parseFloat(e.target.value) || 0)
                    onUpdateKeyframes(
                      layer.keyframes.map((k) => (k.id === kf.id ? { ...k, time: t } : k))
                    )
                  }}
                  className="w-12 rounded border border-slate-800 bg-[#111820] px-1 py-0.5 font-mono text-[10px] text-white"
                />
                {kf.property === 'color' ? (
                  <input
                    type="color"
                    value={toHexColor(String(kf.value), '#00E5FF')}
                    onChange={(e) =>
                      onUpdateKeyframes(
                        layer.keyframes.map((k) =>
                          k.id === kf.id ? { ...k, value: e.target.value } : k
                        )
                      )
                    }
                    className="h-5 w-10 cursor-pointer rounded bg-transparent"
                  />
                ) : (
                  <input
                    type="number"
                    step={kf.property === 'scale' || kf.property === 'opacity' ? 0.1 : 2}
                    value={Number(kf.value)}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value) || 0
                      onUpdateKeyframes(
                        layer.keyframes.map((k) => (k.id === kf.id ? { ...k, value: v } : k))
                      )
                    }}
                    className="w-14 rounded border border-slate-800 bg-[#111820] px-1 py-0.5 font-mono text-[10px] text-white"
                  />
                )}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateKeyframes(layer.keyframes.filter((k) => k.id !== kf.id))
                  }
                  className="ml-auto text-slate-400 hover:text-red-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}