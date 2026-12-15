import React from 'react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Copy,
  Italic,
  Plus,
  Trash2,
  Underline,
} from 'lucide-react'
import type {
  ColorFillConfig,
  FillType,
  ShapeLayer,
  StudioLayer,
  TextAlignMode,
  TextCaseMode,
  TextLayer,
} from '../../types/typography'
import { getAllStudioFonts, ensureFontLoaded } from '../../services/typography/fontService'

interface PropertiesPanelProps {
  layer: StudioLayer | null
  projectDuration: number
  onUpdateLayer: (layerId: string, updater: (prev: StudioLayer) => StudioLayer) => void
  onDuplicateLayer?: (layerId: string) => void
  onDeleteLayer?: (layerId: string) => void
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  layer,
  projectDuration,
  onUpdateLayer,
  onDuplicateLayer,
  onDeleteLayer,
}) => {
  if (!layer) {
    return (
      <div className="rounded-xl border border-dashed border-slate-800 bg-[#0D131A] p-4 text-center text-xs text-slate-400">
        Select a layer on the canvas or in the Layers list to edit its typography and properties.
      </div>
    )
  }

  const updateBase = (patch: Partial<StudioLayer>) => {
    onUpdateLayer(layer.id, (prev) => ({ ...prev, ...patch }) as StudioLayer)
  }

  const updateText = (patch: Partial<TextLayer>) => {
    if (layer.kind !== 'text') return
    onUpdateLayer(layer.id, (prev) =>
      prev.kind === 'text' ? { ...prev, ...patch } : prev
    )
  }

  const updateShape = (patch: Partial<ShapeLayer>) => {
    if (layer.kind !== 'shape') return
    onUpdateLayer(layer.id, (prev) =>
      prev.kind === 'shape' ? { ...prev, ...patch } : prev
    )
  }

  const updateFill = (patch: Partial<ColorFillConfig>) => {
    if (layer.kind === 'text') {
      updateText({ fill: { ...layer.fill, ...patch } })
    } else if (layer.kind === 'shape') {
      updateShape({ fill: { ...layer.fill, ...patch } })
    }
  }

  const activeFill =
    layer.kind === 'text' || layer.kind === 'shape' ? layer.fill : null

  return (
    <div className="space-y-4 text-xs">
      {/* Selected Layer Header + Quick Duplicate & Delete */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0D131A] px-3 py-2">
        <div className="min-w-0">
          <span className="block truncate text-xs font-bold text-white">{layer.name}</span>
          <span className="block text-[10px] uppercase text-cyan-300">{layer.kind} layer</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {onDuplicateLayer && (
            <button
              type="button"
              onClick={() => onDuplicateLayer(layer.id)}
              title="Duplicate Layer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111820] px-2 py-1 text-[10px] font-bold text-slate-200 hover:border-cyan-400"
            >
              <Copy className="h-3 w-3" />
              Copy
            </button>
          )}
          {onDeleteLayer && (
            <button
              type="button"
              onClick={() => onDeleteLayer(layer.id)}
              title="Delete Layer (Delete key)"
              className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/15 px-2 py-1 text-[10px] font-bold text-red-300 hover:bg-red-500/25"
            >
              <Trash2 className="h-3 w-3" />
              Delete
            </button>
          )}
        </div>
      </div>

      {/* Text Content & Typography Controls */}
      {layer.kind === 'text' && (
        <>
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Text Content (Gujarati / Hindi / English)
            </label>
            <textarea
              rows={3}
              value={layer.text}
              onChange={(e) => updateText({ text: e.target.value })}
              className="w-full resize-none rounded-xl border border-slate-800 bg-[#0A0F14] p-2.5 text-xs leading-relaxed text-white outline-none focus:border-cyan-400"
            />
          </div>

          {/* Font Family & Weight */}
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                Font Family
              </label>
              <select id="select-PropertiesPanel-1" aria-label="PropertiesPanel option 1"
                value={layer.fontFamily}
                onChange={(e) => {
                  const val = e.target.value
                  void ensureFontLoaded(val, layer.fontWeight, layer.italic)
                  updateText({ fontFamily: val })
                }}
                className="w-full rounded-lg border border-slate-800 bg-[#0A0F14] px-2 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
              >
                {getAllStudioFonts().map((f) => (
                  <option key={`${f.label}-${f.tag}`} value={f.value}>
                    {f.label} ({f.isCustom ? 'Custom' : f.category})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                Weight
              </label>
              <select id="select-PropertiesPanel-2" aria-label="PropertiesPanel option 2"
                value={layer.fontWeight}
                onChange={(e) => {
                  const w = parseInt(e.target.value, 10)
                  void ensureFontLoaded(layer.fontFamily, w, layer.italic)
                  updateText({ fontWeight: w })
                }}
                className="w-full rounded-lg border border-slate-800 bg-[#0A0F14] px-2 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
              >
                <option value={500}>500</option>
                <option value={600}>600</option>
                <option value={700}>700</option>
                <option value={800}>800</option>
                <option value={900}>900</option>
              </select>
            </div>
          </div>

          {/* Font Size */}
          <div>
            <div className="mb-1 flex justify-between text-[11px] text-slate-400">
              <span>Font Size</span>
              <span className="font-mono text-white">{layer.fontSize}px</span>
            </div>
            <input
              type="range"
              min={20}
              max={220}
              value={layer.fontSize}
              onChange={(e) => updateText({ fontSize: parseInt(e.target.value, 10) })}
              className="w-full accent-cyan-400"
            />
          </div>

          {/* Format + Alignment + Case */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => updateText({ fontWeight: layer.fontWeight >= 800 ? 600 : 900 })}
              className={`rounded-lg border p-1.5 ${
                layer.fontWeight >= 800
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-[#0A0F14] text-slate-400'
              }`}
              title="Bold"
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateText({ italic: !layer.italic })}
              className={`rounded-lg border p-1.5 ${
                layer.italic
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-[#0A0F14] text-slate-400'
              }`}
              title="Italic"
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateText({ underline: !layer.underline })}
              className={`rounded-lg border p-1.5 ${
                layer.underline
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-[#0A0F14] text-slate-400'
              }`}
              title="Underline"
            >
              <Underline className="h-3.5 w-3.5" />
            </button>

            <div className="flex overflow-hidden rounded-lg border border-slate-800 bg-[#0A0F14]">
              {(
                [
                  { id: 'left', Icon: AlignLeft },
                  { id: 'center', Icon: AlignCenter },
                  { id: 'right', Icon: AlignRight },
                ] as Array<{ id: TextAlignMode; Icon: typeof AlignLeft }>
              ).map(({ id, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateText({ textAlign: id })}
                  className={`p-1.5 ${
                    layer.textAlign === id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>

            <div className="ml-auto flex overflow-hidden rounded-lg border border-slate-800 bg-[#0A0F14] text-[10px] font-bold">
              {(
                [
                  { id: 'none', label: 'Aa' },
                  { id: 'uppercase', label: 'AA' },
                  { id: 'lowercase', label: 'aa' },
                ] as Array<{ id: TextCaseMode; label: string }>
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => updateText({ textCase: c.id })}
                  className={`px-2 py-1 ${
                    layer.textCase === c.id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Spacing & Line Height */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <span className="block text-[10px] text-slate-400">
                Letter ({layer.letterSpacing})
              </span>
              <input
                type="range"
                min={-6}
                max={24}
                step={0.5}
                value={layer.letterSpacing}
                onChange={(e) => updateText({ letterSpacing: parseFloat(e.target.value) })}
                className="mt-1 w-full accent-cyan-400"
              />
            </div>
            <div>
              <span className="block text-[10px] text-slate-400">
                Word ({layer.wordSpacing})
              </span>
              <input
                type="range"
                min={-4}
                max={32}
                step={1}
                value={layer.wordSpacing}
                onChange={(e) => updateText({ wordSpacing: parseInt(e.target.value, 10) })}
                className="mt-1 w-full accent-cyan-400"
              />
            </div>
            <div>
              <span className="block text-[10px] text-slate-400">
                Line ({layer.lineHeight.toFixed(2)})
              </span>
              <input
                type="range"
                min={0.9}
                max={2.2}
                step={0.05}
                value={layer.lineHeight}
                onChange={(e) => updateText({ lineHeight: parseFloat(e.target.value) })}
                className="mt-1 w-full accent-cyan-400"
              />
            </div>
          </div>
        </>
      )}

      {/* Fill & Multi-Stop Gradients (for Text & Shape Layers) */}
      {activeFill && (
        <div className="space-y-2.5 rounded-xl border border-slate-800/90 bg-[#0D131A] p-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              Fill &amp; Gradients
            </span>
            <div className="flex gap-1">
              {(
                [
                  { id: 'solid', label: 'Solid' },
                  { id: 'linearGradient', label: 'Linear' },
                  { id: 'radialGradient', label: 'Radial' },
                ] as Array<{ id: FillType; label: string }>
              ).map((ft) => (
                <button
                  key={ft.id}
                  type="button"
                  onClick={() => updateFill({ type: ft.id })}
                  className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                    activeFill.type === ft.id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {ft.label}
                </button>
              ))}
            </div>
          </div>

          {activeFill.type === 'solid' ? (
            <label className="flex items-center justify-between">
              <span className="text-[11px] text-slate-300">Fill Color</span>
              <input
                type="color"
                value={activeFill.color}
                onChange={(e) => updateFill({ color: e.target.value })}
                className="h-7 w-14 cursor-pointer rounded bg-transparent"
              />
            </label>
          ) : (
            <div className="space-y-2">
              {activeFill.type === 'linearGradient' && (
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Direction Angle</span>
                    <span className="font-mono text-white">{activeFill.angle}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={activeFill.angle}
                    onChange={(e) => updateFill({ angle: parseInt(e.target.value, 10) })}
                    className="w-full accent-cyan-400"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                {activeFill.stops.map((stop, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="color"
                      value={stop.color}
                      onChange={(e) => {
                        const next = activeFill.stops.map((s, i) =>
                          i === idx ? { ...s, color: e.target.value } : s
                        )
                        updateFill({ stops: next })
                      }}
                      className="h-6 w-9 cursor-pointer rounded bg-transparent"
                    />
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={stop.offset}
                      onChange={(e) => {
                        const next = activeFill.stops.map((s, i) =>
                          i === idx ? { ...s, offset: parseFloat(e.target.value) } : s
                        )
                        updateFill({ stops: next })
                      }}
                      className="flex-1 accent-cyan-400"
                    />
                    {activeFill.stops.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateFill({
                            stops: activeFill.stops.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-red-400 hover:text-red-300"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}

                {activeFill.stops.length < 5 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateFill({
                        stops: [...activeFill.stops, { offset: 0.5, color: '#A855F7' }],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#0A0F14] px-2 py-1 text-[10px] font-semibold text-cyan-300 hover:border-cyan-400"
                  >
                    <Plus className="h-3 w-3" /> Add Color Stop
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Transform: Position, Size, Rotation, Opacity */}
      <div className="space-y-2.5 rounded-xl border border-slate-800/90 bg-[#0D131A] p-3">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Position, Transform &amp; Timing
        </span>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Pos X</span>
              <span className="font-mono text-white">{layer.x}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={95}
              step={0.5}
              value={layer.x}
              onChange={(e) => updateBase({ x: parseFloat(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Pos Y</span>
              <span className="font-mono text-white">{layer.y}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={95}
              step={0.5}
              value={layer.y}
              onChange={(e) => updateBase({ y: parseFloat(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Box Width</span>
              <span className="font-mono text-white">{layer.width}%</span>
            </div>
            <input
              type="range"
              min={15}
              max={96}
              step={1}
              value={layer.width}
              onChange={(e) => updateBase({ width: parseInt(e.target.value, 10) })}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Scale</span>
              <span className="font-mono text-white">{Math.round(layer.scale * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={3}
              step={0.05}
              value={layer.scale}
              onChange={(e) => updateBase({ scale: parseFloat(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Rotation</span>
              <span className="font-mono text-white">{layer.rotation}°</span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              step={1}
              value={layer.rotation}
              onChange={(e) => updateBase({ rotation: parseInt(e.target.value, 10) })}
              className="w-full accent-violet-400"
            />
          </div>
          <div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Opacity</span>
              <span className="font-mono text-white">{Math.round(layer.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={layer.opacity}
              onChange={(e) => updateBase({ opacity: parseFloat(e.target.value) })}
              className="w-full accent-emerald-400"
            />
          </div>
        </div>

        {/* Layer Start & End Timing */}
        <div className="grid grid-cols-2 gap-2 border-t border-slate-800 pt-2">
          <label>
            <span className="block text-[10px] text-slate-400">Start (sec)</span>
            <input
              type="number"
              min={0}
              max={Math.max(0, layer.endTime - 0.1)}
              step={0.1}
              value={layer.startTime}
              onChange={(e) => {
                const v = Math.max(0, parseFloat(e.target.value) || 0)
                updateBase({ startTime: Math.min(v, layer.endTime - 0.1) })
              }}
              className="mt-0.5 w-full rounded border border-slate-800 bg-[#0A0F14] px-2 py-1 font-mono text-white"
            />
          </label>
          <label>
            <span className="block text-[10px] text-slate-400">End (sec)</span>
            <input
              type="number"
              min={layer.startTime + 0.1}
              max={projectDuration}
              step={0.1}
              value={layer.endTime}
              onChange={(e) => {
                const v = Math.min(projectDuration, parseFloat(e.target.value) || projectDuration)
                updateBase({ endTime: Math.max(layer.startTime + 0.1, v) })
              }}
              className="mt-0.5 w-full rounded border border-slate-800 bg-[#0A0F14] px-2 py-1 font-mono text-white"
            />
          </label>
        </div>
      </div>
    </div>
  )
}