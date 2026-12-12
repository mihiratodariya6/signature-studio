import React from 'react'
import type {
  MaterialEffectPreset,
  SceneVisualEffects,
  TextEffectsConfig,
  TextLayer,
} from '../../types/typography'
import { ProBadge } from '../common/ProBadge'

interface EffectsPanelProps {
  selectedTextLayer: TextLayer | null
  sceneVfx: SceneVisualEffects
  onUpdateTextEffects: (patch: Partial<TextEffectsConfig>) => void
  onUpdateSceneVfx: (patch: Partial<SceneVisualEffects>) => void
}

const MATERIALS: Array<{ id: MaterialEffectPreset; label: string }> = [
  { id: 'none', label: 'Standard' },
  { id: 'metallicGold', label: 'Gold' },
  { id: 'silver', label: 'Silver' },
  { id: 'chrome', label: 'Chrome' },
  { id: 'glass', label: 'Glass' },
  { id: 'fire', label: 'Fire' },
]

export const EffectsPanel: React.FC<EffectsPanelProps> = ({
  selectedTextLayer,
  sceneVfx,
  onUpdateTextEffects,
  onUpdateSceneVfx,
}) => {
  const fx = selectedTextLayer?.effects

  return (
    <div className="space-y-4 text-xs">
      {!fx ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-[#0D131A] p-3 text-center text-[11px] text-slate-400">
          Select a text layer to edit text materials, 3D extrusion, neon glow, shadows, and glitch.
        </div>
      ) : (
        <>
          {/* Metallic & Surface Materials */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                Surface Material
              </span>
              <ProBadge featureId="metallic_materials" />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {MATERIALS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateTextEffects({ material: m.id })}
                  className={`rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                    fx.material === m.id
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#0A0F14] text-slate-400 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3D Extrusion */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
            <div className="flex items-center justify-between">
              <label className="flex cursor-pointer items-center gap-2 font-bold text-white">
                <input
                  type="checkbox"
                  checked={fx.extrusion3DEnabled}
                  onChange={(e) => onUpdateTextEffects({ extrusion3DEnabled: e.target.checked })}
                  className="accent-cyan-400"
                />
                <span>3D Depth Extrusion</span>
              </label>
              <ProBadge featureId="advanced_3d_engine" compact />
            </div>
            {fx.extrusion3DEnabled && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div>
                  <span className="block text-[10px] text-slate-400">
                    Depth ({fx.extrusionDepth})
                  </span>
                  <input
                    type="range"
                    min={2}
                    max={26}
                    value={fx.extrusionDepth}
                    onChange={(e) =>
                      onUpdateTextEffects({ extrusionDepth: parseInt(e.target.value, 10) })
                    }
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">
                    Angle ({fx.extrusionAngle}°)
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={fx.extrusionAngle}
                    onChange={(e) =>
                      onUpdateTextEffects({ extrusionAngle: parseInt(e.target.value, 10) })
                    }
                    className="w-full accent-cyan-400"
                  />
                </div>
                <label className="text-center">
                  <span className="block text-[10px] text-slate-400">Side Color</span>
                  <input
                    type="color"
                    value={fx.extrusionColor}
                    onChange={(e) => onUpdateTextEffects({ extrusionColor: e.target.value })}
                    className="mt-0.5 h-6 w-full cursor-pointer rounded bg-transparent"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Stroke & Shadows */}
          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Outline, Shadow &amp; Glow
            </span>

            {/* Outline */}
            <div className="flex items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={fx.strokeEnabled}
                  onChange={(e) => onUpdateTextEffects({ strokeEnabled: e.target.checked })}
                  className="accent-cyan-400"
                />
                <span>Outline Stroke</span>
              </label>
              {fx.strokeEnabled && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="range"
                    min={1}
                    max={14}
                    value={fx.strokeWidth}
                    onChange={(e) =>
                      onUpdateTextEffects({ strokeWidth: parseInt(e.target.value, 10) })
                    }
                    className="w-16 accent-cyan-400"
                  />
                  <input
                    type="color"
                    value={fx.strokeColor}
                    onChange={(e) => onUpdateTextEffects({ strokeColor: e.target.value })}
                    className="h-5 w-7 cursor-pointer rounded bg-transparent"
                  />
                </div>
              )}
            </div>

            {/* Drop Shadow */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                  <input
                    type="checkbox"
                    checked={fx.dropShadowEnabled}
                    onChange={(e) => onUpdateTextEffects({ dropShadowEnabled: e.target.checked })}
                    className="accent-cyan-400"
                  />
                  <span>Drop Shadow</span>
                </label>
                {fx.dropShadowEnabled && (
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={fx.dropShadowBlur}
                    onChange={(e) =>
                      onUpdateTextEffects({ dropShadowBlur: parseInt(e.target.value, 10) })
                    }
                    className="w-24 accent-cyan-400"
                  />
                )}
              </div>
              {fx.dropShadowEnabled && (
                <div className="grid grid-cols-2 gap-2 pl-5">
                  <div>
                    <span className="block text-[9px] text-slate-400">
                      Offset X ({fx.dropShadowOffsetX}px)
                    </span>
                    <input
                      type="range"
                      min={-24}
                      max={24}
                      value={fx.dropShadowOffsetX}
                      onChange={(e) =>
                        onUpdateTextEffects({ dropShadowOffsetX: parseInt(e.target.value, 10) })
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>
                  <div>
                    <span className="block text-[9px] text-slate-400">
                      Offset Y ({fx.dropShadowOffsetY}px)
                    </span>
                    <input
                      type="range"
                      min={-24}
                      max={24}
                      value={fx.dropShadowOffsetY}
                      onChange={(e) =>
                        onUpdateTextEffects({ dropShadowOffsetY: parseInt(e.target.value, 10) })
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Inner Shadow */}
            <label className="flex cursor-pointer items-center justify-between text-slate-200">
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fx.innerShadowEnabled}
                  onChange={(e) => onUpdateTextEffects({ innerShadowEnabled: e.target.checked })}
                  className="accent-cyan-400"
                />
                Inner Shadow
              </span>
            </label>

            {/* Neon Glow */}
            <div className="flex items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={fx.neonGlowEnabled}
                  onChange={(e) => onUpdateTextEffects({ neonGlowEnabled: e.target.checked })}
                  className="accent-emerald-400"
                />
                <span>Neon Glow</span>
              </label>
              {fx.neonGlowEnabled && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="range"
                    min={4}
                    max={48}
                    value={fx.neonGlowIntensity}
                    onChange={(e) =>
                      onUpdateTextEffects({ neonGlowIntensity: parseInt(e.target.value, 10) })
                    }
                    className="w-16 accent-emerald-400"
                  />
                  <input
                    type="color"
                    value={fx.neonGlowColor}
                    onChange={(e) => onUpdateTextEffects({ neonGlowColor: e.target.value })}
                    className="h-5 w-7 cursor-pointer rounded bg-transparent"
                  />
                </div>
              )}
            </div>

            {/* Outer Glow */}
            <div className="flex items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={fx.outerGlowEnabled}
                  onChange={(e) => onUpdateTextEffects({ outerGlowEnabled: e.target.checked })}
                  className="accent-cyan-400"
                />
                <span>Outer Glow</span>
              </label>
              {fx.outerGlowEnabled && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="range"
                    min={4}
                    max={40}
                    value={fx.outerGlowBlur}
                    onChange={(e) =>
                      onUpdateTextEffects({ outerGlowBlur: parseInt(e.target.value, 10) })
                    }
                    className="w-16 accent-cyan-400"
                  />
                  <input
                    type="color"
                    value={fx.outerGlowColor}
                    onChange={(e) => onUpdateTextEffects({ outerGlowColor: e.target.value })}
                    className="h-5 w-7 cursor-pointer rounded bg-transparent"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Rounded Background Box */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
            <label className="flex cursor-pointer items-center gap-2 font-bold text-white">
              <input
                type="checkbox"
                checked={fx.backgroundBoxEnabled}
                onChange={(e) => onUpdateTextEffects({ backgroundBoxEnabled: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>Rounded Background Box</span>
            </label>
            {fx.backgroundBoxEnabled && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                <label className="text-center">
                  <span className="block text-[10px] text-slate-400">Color</span>
                  <input
                    type="color"
                    value={fx.backgroundBoxColor}
                    onChange={(e) => onUpdateTextEffects({ backgroundBoxColor: e.target.value })}
                    className="mt-0.5 h-6 w-full cursor-pointer rounded bg-transparent"
                  />
                </label>
                <div>
                  <span className="block text-[10px] text-slate-400">
                    Opacity ({Math.round(fx.backgroundBoxOpacity * 100)}%)
                  </span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={fx.backgroundBoxOpacity}
                    onChange={(e) =>
                      onUpdateTextEffects({ backgroundBoxOpacity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">
                    Radius ({fx.backgroundBoxRadius})
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={48}
                    value={fx.backgroundBoxRadius}
                    onChange={(e) =>
                      onUpdateTextEffects({ backgroundBoxRadius: parseInt(e.target.value, 10) })
                    }
                    className="w-full accent-cyan-400"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Emboss, Bevel, Glitch, Distortion & Blur */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Bevel, Glitch &amp; Distortion
              </span>
              <ProBadge featureId="advanced_bevel_emboss" compact />
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={fx.bevelEnabled}
                  onChange={(e) => onUpdateTextEffects({ bevelEnabled: e.target.checked })}
                  className="accent-cyan-400"
                />
                <span>Bevel Rim</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={fx.embossEnabled}
                  onChange={(e) => onUpdateTextEffects({ embossEnabled: e.target.checked })}
                  className="accent-cyan-400"
                />
                <span>Emboss</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={fx.glitchEnabled}
                  onChange={(e) => onUpdateTextEffects({ glitchEnabled: e.target.checked })}
                  className="accent-violet-400"
                />
                <span>RGB Glitch</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={fx.distortionEnabled}
                  onChange={(e) => onUpdateTextEffects({ distortionEnabled: e.target.checked })}
                  className="accent-violet-400"
                />
                <span>Wave Distort</span>
              </label>
            </div>

            {(fx.bevelEnabled || fx.embossEnabled) && (
              <div>
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Bevel / Emboss Depth</span>
                  <span className="font-mono text-white">
                    {(fx.embossEnabled ? fx.embossDepth : fx.bevelStrength).toFixed(1)}px
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={0.5}
                  value={fx.embossEnabled ? fx.embossDepth : fx.bevelStrength}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value)
                    onUpdateTextEffects({ embossDepth: v, bevelStrength: v })
                  }}
                  className="w-full accent-cyan-400"
                />
              </div>
            )}

            {fx.glitchEnabled && (
              <div>
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Glitch Split Intensity</span>
                  <span className="font-mono text-white">
                    {Math.round(fx.glitchIntensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1.5}
                  step={0.05}
                  value={fx.glitchIntensity}
                  onChange={(e) =>
                    onUpdateTextEffects({ glitchIntensity: parseFloat(e.target.value) })
                  }
                  className="w-full accent-violet-400"
                />
              </div>
            )}

            {fx.distortionEnabled && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="block text-[9px] text-slate-400">
                    Wave Height ({fx.distortionAmplitude}px)
                  </span>
                  <input
                    type="range"
                    min={2}
                    max={28}
                    value={fx.distortionAmplitude}
                    onChange={(e) =>
                      onUpdateTextEffects({ distortionAmplitude: parseInt(e.target.value, 10) })
                    }
                    className="w-full accent-violet-400"
                  />
                </div>
                <div>
                  <span className="block text-[9px] text-slate-400">
                    Wave Speed ({fx.distortionFrequency.toFixed(1)})
                  </span>
                  <input
                    type="range"
                    min={0.5}
                    max={6}
                    step={0.25}
                    value={fx.distortionFrequency}
                    onChange={(e) =>
                      onUpdateTextEffects({ distortionFrequency: parseFloat(e.target.value) })
                    }
                    className="w-full accent-violet-400"
                  />
                </div>
              </div>
            )}

            <div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Layer Blur</span>
                <span className="font-mono text-white">{fx.blur}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                step={0.5}
                value={fx.blur}
                onChange={(e) => onUpdateTextEffects({ blur: parseFloat(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </div>
          </div>
        </>
      )}

      {/* Global Scene Visual Effects */}
      <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
            Scene Visual FX
          </span>
          <ProBadge featureId="particle_effects" compact />
        </div>

        <div className="space-y-2 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-slate-200">
              <input
                type="checkbox"
                checked={sceneVfx.particlesEnabled}
                onChange={(e) => onUpdateSceneVfx({ particlesEnabled: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>Particles</span>
            </label>
            {sceneVfx.particlesEnabled && (
              <div className="flex items-center gap-1.5">
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={sceneVfx.particlesDensity}
                  onChange={(e) =>
                    onUpdateSceneVfx({ particlesDensity: parseInt(e.target.value, 10) })
                  }
                  className="w-16 accent-cyan-400"
                />
                <input
                  type="color"
                  value={sceneVfx.particlesColor}
                  onChange={(e) => onUpdateSceneVfx({ particlesColor: e.target.value })}
                  className="h-5 w-7 cursor-pointer rounded bg-transparent"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-slate-200">
              <input
                type="checkbox"
                checked={sceneVfx.lightLeaksEnabled}
                onChange={(e) => onUpdateSceneVfx({ lightLeaksEnabled: e.target.checked })}
                className="accent-violet-400"
              />
              <span>Light Leaks</span>
            </label>
            {sceneVfx.lightLeaksEnabled && (
              <div className="flex items-center gap-1.5">
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={sceneVfx.lightLeaksIntensity}
                  onChange={(e) =>
                    onUpdateSceneVfx({ lightLeaksIntensity: parseFloat(e.target.value) })
                  }
                  className="w-16 accent-violet-400"
                />
                <input
                  type="color"
                  value={sceneVfx.lightLeaksColor}
                  onChange={(e) => onUpdateSceneVfx({ lightLeaksColor: e.target.value })}
                  className="h-5 w-7 cursor-pointer rounded bg-transparent"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-slate-200">
              <input
                type="checkbox"
                checked={sceneVfx.filmGrainEnabled}
                onChange={(e) => onUpdateSceneVfx({ filmGrainEnabled: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>Film Grain</span>
            </label>
            {sceneVfx.filmGrainEnabled && (
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={sceneVfx.filmGrainIntensity}
                onChange={(e) =>
                  onUpdateSceneVfx({ filmGrainIntensity: parseFloat(e.target.value) })
                }
                className="w-20 accent-cyan-400"
              />
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-slate-200">
              <input
                type="checkbox"
                checked={sceneVfx.noiseEnabled}
                onChange={(e) => onUpdateSceneVfx({ noiseEnabled: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>Static Noise</span>
            </label>
            {sceneVfx.noiseEnabled && (
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={sceneVfx.noiseIntensity}
                onChange={(e) =>
                  onUpdateSceneVfx({ noiseIntensity: parseFloat(e.target.value) })
                }
                className="w-20 accent-cyan-400"
              />
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-slate-200">
              <input
                type="checkbox"
                checked={sceneVfx.vignetteEnabled}
                onChange={(e) => onUpdateSceneVfx({ vignetteEnabled: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>Vignette</span>
            </label>
            {sceneVfx.vignetteEnabled && (
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={sceneVfx.vignetteIntensity}
                onChange={(e) =>
                  onUpdateSceneVfx({ vignetteIntensity: parseFloat(e.target.value) })
                }
                className="w-20 accent-cyan-400"
              />
            )}
          </div>

          <div className="space-y-1.5 border-t border-slate-800/80 pt-2">
            <label className="flex cursor-pointer items-center gap-2 text-slate-200">
              <input
                type="checkbox"
                checked={sceneVfx.gradientOverlayEnabled}
                onChange={(e) => onUpdateSceneVfx({ gradientOverlayEnabled: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>Gradient Color Overlay</span>
            </label>
            {sceneVfx.gradientOverlayEnabled && (
              <div className="flex items-center gap-2 pl-5">
                <input
                  type="color"
                  value={sceneVfx.gradientOverlayColors[0]}
                  onChange={(e) =>
                    onUpdateSceneVfx({
                      gradientOverlayColors: [e.target.value, sceneVfx.gradientOverlayColors[1]],
                    })
                  }
                  className="h-5 w-7 cursor-pointer rounded bg-transparent"
                />
                <input
                  type="color"
                  value={sceneVfx.gradientOverlayColors[1]}
                  onChange={(e) =>
                    onUpdateSceneVfx({
                      gradientOverlayColors: [sceneVfx.gradientOverlayColors[0], e.target.value],
                    })
                  }
                  className="h-5 w-7 cursor-pointer rounded bg-transparent"
                />
                <input
                  type="range"
                  min={0.05}
                  max={0.75}
                  step={0.05}
                  value={sceneVfx.gradientOverlayOpacity}
                  onChange={(e) =>
                    onUpdateSceneVfx({ gradientOverlayOpacity: parseFloat(e.target.value) })
                  }
                  className="flex-1 accent-cyan-400"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}