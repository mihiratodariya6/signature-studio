import React from 'react'
import { Check, Crown, Sparkles, X } from 'lucide-react'
import { SUBSCRIPTION_CONFIG } from '../../config/featureAccess'

interface SignatureProModalProps {
  isOpen: boolean
  onClose: () => void
  allowPreviewInPhaseOne?: boolean
}

const PRO_HIGHLIGHTS = [
  '3D Extruded Typography, Metallic Gold, Silver, Chrome & Glass Materials',
  'Advanced Multi-Property Keyframe Editor & Custom Cubic Bezier Curves',
  'Particles, Light Leaks, Glitch Engine & Mask Reveal Animations',
  'Premium Cinematic, Lyrics, Documentary, News & Wedding Template Packs',
  'Voice-Synced Typography & High-Resolution 4K / 60 FPS Export Presets',
]

export const SignatureProModal: React.FC<SignatureProModalProps> = ({
  isOpen,
  onClose,
  allowPreviewInPhaseOne = false,
}) => {
  if (!isOpen) return null
  if (!SUBSCRIPTION_CONFIG.upgradeModalEnabled && !allowPreviewInPhaseOne) {
    return null
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0D1318] shadow-2xl"
      >
        {/* Header */}
        <div className="relative border-b border-slate-800 bg-gradient-to-r from-cyan-500/10 via-violet-500/10 to-amber-500/10 px-6 py-5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Signature Pro modal"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-200">
            <Crown className="h-3 w-3 text-amber-300" />
            Signature Pro
          </div>
          <h2 className="mt-2.5 text-lg font-extrabold text-white sm:text-xl">
            Pro Creative Tools — Unlocked Free in Phase 1
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Every implemented Typography &amp; Kinetic Studio feature is currently 100% free with no
            subscription or payment required.
          </p>
        </div>

        {/* Highlights */}
        <div className="space-y-4 p-6">
          <div className="space-y-2.5">
            {PRO_HIGHLIGHTS.map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-xs text-slate-200">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 text-cyan-300">
                  <Check className="h-2.5 w-2.5" />
                </span>
                <span>{item}</span>
              </div>
            ))}
          </div>

          {/* Future Plans Area (No hardcoded pricing or billing active in Phase 1) */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {SUBSCRIPTION_CONFIG.plans
              .filter((p) => p.id !== 'free')
              .map((plan) => (
                <div
                  key={plan.id}
                  className="rounded-xl border border-slate-800 bg-[#080C10] p-3.5"
                >
                  <span className="block text-xs font-bold text-white">{plan.name}</span>
                  <span className="mt-1 block text-[11px] text-cyan-300">
                    Future Release · Not Active Yet
                  </span>
                </div>
              ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:text-white"
            >
              Close
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:brightness-110"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Continue Free in Phase 1
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}