import React, { useState } from 'react'
import {
  X,
  KeyRound,
  ExternalLink,
  CheckCircle2,
  Trash2,
  ShieldCheck,
  Sparkles,
  Eye,
  EyeOff,
  Info,
} from 'lucide-react'
import { SHARED_DAILY_FREE_LIMIT, SHARED_MAX_CLIP_SECONDS } from '../utils/cloudTranscribe'

interface GroqKeyGuideModalProps {
  isOpen: boolean
  onClose: () => void
  userKey: string
  onSaveKey: (key: string) => void
  sharedUsedToday: number
}

const GUIDE_STEPS = [
  {
    step: 1,
    title: 'Groq Console kholo & Free Login karo',
    desc: 'Upar na "Create Free API Key" button par click karo ane Google account thi 1-click free Sign In karo (No Credit Card needed).',
    image: '/guide/step-1.png',
    visualHint: 'console.groq.com → Continue with Google',
  },
  {
    step: 2,
    title: '"API Keys" → "+ Create API Key" dabavo',
    desc: 'Upar right menu ma "API Keys" par click karo ane "+ Create API Key" button select karo.',
    image: '/guide/step-2.png',
    visualHint: 'API Keys → + Create API Key',
  },
  {
    step: 3,
    title: 'Key nu naam aapo & Copy karo',
    desc: 'Name ma "Signature Studio" lakhi ne Submit karo. Screen par "gsk_..." thi start thati key dekhaase — ene turant Copy kari lo.',
    image: '/guide/step-3.png',
    visualHint: 'Name: Signature Studio → Copy gsk_xxxx...',
  },
  {
    step: 4,
    title: 'Ahiya Paste kari ne Save dabavo',
    desc: 'Upar na box ma tamari "gsk_..." key paste kari ne "Save Key" click karo. Have tamne roj ~100 fast videos (2 hours audio) personal free malse!',
    image: '/guide/step-4.png',
    visualHint: 'Paste Key Above → Save Key → Done!',
  },
]

export const GroqKeyGuideModal: React.FC<GroqKeyGuideModalProps> = ({
  isOpen,
  onClose,
  userKey,
  onSaveKey,
  sharedUsedToday,
}) => {
  const [inputKey, setInputKey] = useState(userKey)
  const [showKey, setShowKey] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [hiddenImages, setHiddenImages] = useState<Record<number, boolean>>({})

  if (!isOpen) return null

  const remainingShared = Math.max(0, SHARED_DAILY_FREE_LIMIT - sharedUsedToday)

  const handleSave = () => {
    const trimmed = inputKey.trim()
    if (!trimmed) {
      onSaveKey('')
      setStatusMsg('Removed personal key. Using shared free tier.')
      return
    }
    if (!trimmed.startsWith('gsk_') || trimmed.length < 20) {
      setStatusMsg('Invalid key format. Groq API keys always start with "gsk_".')
      return
    }
    onSaveKey(trimmed)
    setStatusMsg('Personal Free Groq API key saved locally! App daily limits unlocked.')
  }

  const handleClear = () => {
    setInputKey('')
    onSaveKey('')
    setStatusMsg('Personal key removed from this device.')
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-surface shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-studio-border px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-studio-neon/15 text-studio-neon">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white sm:text-base">
                Free Personal Cloud AI Key (BYOK)
              </h3>
              <p className="text-[11px] text-studio-cyan">
                100% Free · No Credit Card · Faster & Higher Limits on Phone & PC
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-studio-muted hover:bg-studio-elevated hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="space-y-5 overflow-y-auto p-5 text-xs">
          {/* Limits Comparison Card */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-studio-border bg-studio-bg p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-studio-muted">
                  App Shared Free Tier
                </span>
                <span className="rounded-full bg-studio-elevated px-2 py-0.5 text-[10px] font-bold text-studio-cyan">
                  {remainingShared}/{SHARED_DAILY_FREE_LIMIT} left today
                </span>
              </div>
              <ul className="mt-2 space-y-1 text-[11px] text-studio-muted">
                <li>• {SHARED_DAILY_FREE_LIMIT} Cloud AI videos/day per device</li>
                <li>• Max {SHARED_MAX_CLIP_SECONDS} sec clip length</li>
                <li>• Peak time par busy thay to auto-fallback</li>
              </ul>
            </div>

            <div className="rounded-xl border border-studio-neon/50 bg-studio-neon/5 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-studio-neon">
                  Your Own Free Groq Key
                </span>
                <span className="rounded-full bg-studio-neon/20 px-2 py-0.5 text-[10px] font-bold text-studio-neon">
                  ₹0 Recommended
                </span>
              </div>
              <ul className="mt-2 space-y-1 text-[11px] text-white/90">
                <li>• ~100 Cloud AI requests/day per model (free)</li>
                <li>• Up to 2 hours of audio/day · 30 min/hour</li>
                <li>• Long videos allowed · Zero wait queue</li>
              </ul>
            </div>
          </div>

          {/* Direct Create Link + Key Input */}
          <div className="space-y-3 rounded-xl border border-studio-border bg-studio-bg p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-white">Paste Your Free Groq API Key</span>
              <a
                href="https://console.groq.com/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-studio-neon to-studio-cyan px-3 py-1.5 text-[11px] font-extrabold text-studio-bg transition hover:brightness-110"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Create Free API Key on Groq
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={inputKey}
                  onChange={(e) => setInputKey(e.target.value)}
                  placeholder="gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  className="w-full rounded-xl border border-studio-border bg-studio-surface py-2.5 pl-3 pr-9 font-mono text-xs text-white outline-none focus:border-studio-neon"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-studio-muted hover:text-white"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <button
                onClick={handleSave}
                className="rounded-xl bg-studio-neon px-4 py-2 text-xs font-extrabold text-studio-bg transition hover:brightness-110"
              >
                Save Key
              </button>

              {userKey && (
                <button
                  onClick={handleClear}
                  title="Remove saved key"
                  className="inline-flex items-center gap-1 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {statusMsg && (
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-studio-neon">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {statusMsg}
              </p>
            )}

            <p className="flex items-center gap-1.5 text-[10px] text-studio-muted">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-studio-cyan" />
              Privacy Guarantee: Your key is stored ONLY inside your browser (localStorage), never saved in our database.
            </p>
          </div>

          {/* Step-by-Step Visual Guide (with automatic screenshot support) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-studio-cyan">
                30-Second Step-by-Step Guide
              </h4>
              <span className="inline-flex items-center gap-1 text-[10px] text-studio-muted">
                <Info className="h-3 w-3" /> 100% Free · No Card Required
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {GUIDE_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="flex flex-col justify-between rounded-xl border border-studio-border bg-studio-bg/90 p-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-studio-neon text-[11px] font-black text-studio-bg">
                        {item.step}
                      </span>
                      <h5 className="font-bold text-white">{item.title}</h5>
                    </div>
                    <p className="mt-2 text-[11px] leading-relaxed text-studio-muted">
                      {item.desc}
                    </p>
                  </div>

                  {/* Automatically shows custom screenshot from public/guide/step-X.png if added */}
                  {!hiddenImages[item.step] ? (
                    <img
                      src={item.image}
                      alt={`Step ${item.step}: ${item.title}`}
                      onError={() =>
                        setHiddenImages((prev) => ({ ...prev, [item.step]: true }))
                      }
                      className="mt-3 max-h-36 w-full rounded-lg border border-studio-border object-cover"
                    />
                  ) : (
                    <div className="mt-3 rounded-lg border border-dashed border-studio-border bg-studio-surface/70 px-3 py-2 font-mono text-[10px] text-studio-cyan">
                      {item.visualHint}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}