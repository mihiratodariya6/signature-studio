import React, { useRef } from 'react'
import {
  Circle,
  Image as ImageIcon,
  Minus,
  Square,
  Star,
  Tag,
  Trash2,
  Upload,
  Video,
} from 'lucide-react'
import type { BackgroundConfig, BackgroundType, ShapeType } from '../../types/typography'

interface MediaPanelProps {
  mode: 'backgrounds' | 'shapes' | 'media'
  background: BackgroundConfig
  onUpdateBackground: (patch: Partial<BackgroundConfig>) => void
  onAddShape: (shapeType: ShapeType) => void
  onAddMediaLayer: (file: File, kind: 'image' | 'video') => void
}

const GRADIENT_PRESETS: Array<{ name: string; stops: [string, string, string] }> = [
  { name: 'Midnight Teal', stops: ['#060A0F', '#0D212D', '#07101C'] },
  { name: 'Violet Dusk', stops: ['#0C061C', '#2B1154', '#0F0820'] },
  { name: 'Sunset Flame', stops: ['#1D0819', '#6B1C3E', '#C94D32'] },
  { name: 'Luxury Noir', stops: ['#080705', '#1F180D', '#0A0806'] },
  { name: 'Ocean Deep', stops: ['#031320', '#0A3B5C', '#041724'] },
  { name: 'Emerald Dark', stops: ['#04120D', '#0B2F24', '#050F0B'] },
]

export const MediaPanel: React.FC<MediaPanelProps> = ({
  mode,
  background,
  onUpdateBackground,
  onAddShape,
  onAddMediaLayer,
}) => {
  const bgFileRef = useRef<HTMLInputElement>(null)
  const layerImageRef = useRef<HTMLInputElement>(null)
  const layerVideoRef = useRef<HTMLInputElement>(null)

  const handleBgFile = (file: File) => {
    const isVideo = file.type.startsWith('video/')
    const url = URL.createObjectURL(file)
    onUpdateBackground({
      type: isVideo ? 'video' : 'image',
      mediaSrc: url,
      mediaFileName: file.name,
    })
  }

  if (mode === 'shapes') {
    const shapes: Array<{ type: ShapeType; label: string; Icon: typeof Square }> = [
      { type: 'rectangle', label: 'Rectangle', Icon: Square },
      { type: 'roundedRect', label: 'Rounded Box', Icon: Square },
      { type: 'circle', label: 'Circle / Glow', Icon: Circle },
      { type: 'line', label: 'Accent Line', Icon: Minus },
      { type: 'star', label: 'Star Badge', Icon: Star },
      { type: 'badge', label: 'Pill Tag', Icon: Tag },
    ]
    return (
      <div className="space-y-3 text-xs">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Add Graphic Elements
        </span>
        <div className="grid grid-cols-2 gap-2">
          {shapes.map(({ type, label, Icon }) => (
            <button
              key={type}
              type="button"
              onClick={() => onAddShape(type)}
              className="flex flex-col items-center gap-2 rounded-xl border border-slate-800 bg-[#10161D] p-3 text-slate-200 transition hover:border-cyan-400/60 hover:bg-[#151E28]"
            >
              <Icon className="h-5 w-5 text-cyan-300" />
              <span className="text-[11px] font-semibold">{label}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (mode === 'media') {
    return (
      <div className="space-y-3 text-xs">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Add Image, Logo or Video Layer
        </span>

        <button
          type="button"
          onClick={() => layerImageRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-500/50 bg-cyan-500/10 py-3 font-bold text-cyan-200 transition hover:bg-cyan-500/15"
        >
          <ImageIcon className="h-4 w-4" />
          Upload Image / Logo Layer
        </button>

        <button
          type="button"
          onClick={() => layerVideoRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-violet-500/50 bg-violet-500/10 py-3 font-bold text-violet-200 transition hover:bg-violet-500/15"
        >
          <Video className="h-4 w-4" />
          Upload Video Layer
        </button>

        <p className="text-[11px] leading-relaxed text-slate-400">
          Uploaded images, brand logos, and video clips are placed as movable, resizable layers in
          your timeline and stay 100% local in your browser.
        </p>

        <input
          ref={layerImageRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onAddMediaLayer(f, 'image')
            e.target.value = ''
          }}
        />
        <input
          ref={layerVideoRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onAddMediaLayer(f, 'video')
            e.target.value = ''
          }}
        />
      </div>
    )
  }

  // Backgrounds Mode
  const bgTypes: Array<{ id: BackgroundType; label: string }> = [
    { id: 'solid', label: 'Solid' },
    { id: 'gradient', label: 'Gradient' },
    { id: 'animatedGradient', label: 'Animated' },
    { id: 'image', label: 'Image' },
    { id: 'video', label: 'Video' },
    { id: 'transparent', label: 'Transparent' },
  ]

  return (
    <div className="space-y-4 text-xs">
      <div>
        <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Background Type
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {bgTypes.map((bt) => (
            <button
              key={bt.id}
              type="button"
              onClick={() => onUpdateBackground({ type: bt.id })}
              className={`rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                background.type === bt.id
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-[#10161D] text-slate-400 hover:text-white'
              }`}
            >
              {bt.label}
            </button>
          ))}
        </div>
      </div>

      {background.type === 'solid' && (
        <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#10161D] p-3">
          <span className="font-semibold text-slate-200">Solid Color</span>
          <input
            type="color"
            value={background.color}
            onChange={(e) => onUpdateBackground({ color: e.target.value })}
            className="h-7 w-12 cursor-pointer rounded bg-transparent"
          />
        </label>
      )}

      {(background.type === 'gradient' || background.type === 'animatedGradient') && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-1.5">
            {GRADIENT_PRESETS.map((gp) => (
              <button
                key={gp.name}
                type="button"
                onClick={() =>
                  onUpdateBackground({
                    gradientStops: [
                      { offset: 0, color: gp.stops[0] },
                      { offset: 0.5, color: gp.stops[1] },
                      { offset: 1, color: gp.stops[2] },
                    ],
                  })
                }
                className="rounded-lg border border-slate-800 p-2 text-left transition hover:border-cyan-400/60"
                style={{
                  background: `linear-gradient(135deg, ${gp.stops[0]}, ${gp.stops[1]}, ${gp.stops[2]})`,
                }}
              >
                <span className="text-[10px] font-bold text-white">{gp.name}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {background.gradientStops.slice(0, 3).map((stop, idx) => (
              <label
                key={idx}
                className="rounded-lg border border-slate-800 bg-[#10161D] p-2 text-center"
              >
                <span className="block text-[9px] text-slate-400">Stop {idx + 1}</span>
                <input
                  type="color"
                  value={stop.color}
                  onChange={(e) => {
                    const nextStops = background.gradientStops.map((s, i) =>
                      i === idx ? { ...s, color: e.target.value } : s
                    )
                    onUpdateBackground({ gradientStops: nextStops })
                  }}
                  className="mt-1 h-6 w-full cursor-pointer rounded bg-transparent"
                />
              </label>
            ))}
          </div>

          <div>
            <div className="mb-1 flex justify-between text-[11px] text-slate-400">
              <span>Gradient Angle</span>
              <span className="font-mono text-white">{background.gradientAngle}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              value={background.gradientAngle}
              onChange={(e) =>
                onUpdateBackground({ gradientAngle: parseInt(e.target.value, 10) })
              }
              className="w-full accent-cyan-400"
            />
          </div>

          {background.type === 'animatedGradient' && (
            <div>
              <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                <span>Motion Speed</span>
                <span className="font-mono text-white">{background.animationSpeed.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={2}
                step={0.05}
                value={background.animationSpeed}
                onChange={(e) =>
                  onUpdateBackground({ animationSpeed: parseFloat(e.target.value) })
                }
                className="w-full accent-cyan-400"
              />
            </div>
          )}
        </div>
      )}

      {(background.type === 'image' || background.type === 'video') && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => bgFileRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-500/50 bg-cyan-500/10 py-3 font-bold text-cyan-200 hover:bg-cyan-500/15"
          >
            <Upload className="h-4 w-4" />
            {background.mediaFileName || `Upload Background ${background.type === 'video' ? 'Video' : 'Image'}`}
          </button>

          {background.mediaSrc && (
            <button
              type="button"
              onClick={() =>
                onUpdateBackground({
                  type: 'solid',
                  mediaSrc: null,
                  mediaFileName: null,
                })
              }
              className="inline-flex items-center gap-1 text-[11px] text-red-400 hover:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove background media
            </button>
          )}

          <div>
            <div className="mb-1 flex justify-between text-[11px] text-slate-400">
              <span>Background Blur</span>
              <span className="font-mono text-white">{background.blur}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              value={background.blur}
              onChange={(e) => onUpdateBackground({ blur: parseInt(e.target.value, 10) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-[11px] text-slate-400">
              <span>Darken Overlay</span>
              <span className="font-mono text-white">{Math.round(background.dimOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.85}
              step={0.05}
              value={background.dimOpacity}
              onChange={(e) => onUpdateBackground({ dimOpacity: parseFloat(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <input
            ref={bgFileRef}
            type="file"
            accept={background.type === 'video' ? 'video/*' : 'image/*'}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) handleBgFile(f)
              e.target.value = ''
            }}
          />
        </div>
      )}

      {background.type === 'transparent' && (
        <p className="rounded-xl border border-slate-800 bg-[#10161D] p-3 text-[11px] leading-relaxed text-slate-300">
          Transparent canvas enabled. Export as <strong className="text-cyan-300">Transparent PNG</strong>{' '}
          to drop your typography over any video editor.
        </p>
      )}
    </div>
  )
}