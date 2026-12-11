import React, { useEffect, useState } from 'react'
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
  AlertTriangle,
  Cpu,
  Music2,
} from 'lucide-react'
import { SHARED_DAILY_FREE_LIMIT, SHARED_MAX_CLIP_SECONDS } from '../utils/cloudTranscribe'

interface GroqKeyGuideModalProps {
  isOpen: boolean
  onClose: () => void
  userKey: string
  onSaveKey: (key: string) => void
  sharedUsedToday: number
  limitAlertReason?: string | null
  onSwitchToOffline?: () => void
  onOpenLyricsSync?: () => void
}

const GUIDE_STEPS = [
  {
    step: 1,
    title: 'Open Groq Console & Sign In Free',
    desc: 'Click the "Create Free API Key on Groq" button above. On the login screen, click "Continue with Google" (or GitHub / Email) for a free account — no credit card required.',
    actionPath: 'console.groq.com/keys → Continue with Google',
  },
  {
    step: 2,
    title: 'Click "+ Create API Key"',
    desc: 'Once logged in, you will land on the API Keys dashboard. Click the "+ Create API Key" button on the top-right side.',
    actionPath: 'API Keys → + Create API Key',
  },
  {
    step: 3,
    title: 'Wait for Verification & Keep No Expiration',
    desc: 'A "Create API Key" popup will open. Keep Expiration set to "No expiration" and wait 2–3 seconds for the Cloudflare security check to finish verifying.',
    actionPath: 'Expiration: No expiration → Wait for Cloudflare check',
  },
  {
    step: 4,
    title: 'Enter a Display Name & Submit',
    desc: 'Type any name in the "Display Name" field (for example, your name or "Signature Studio"), then click the "Submit" button.',
    actionPath: 'Display Name → Click Submit',
  },
  {
    step: 5,
    title: 'Copy Your New API Key Immediately',
    desc: 'Your new key (starting with "gsk_") will appear on screen. Groq shows this key only once, so click "Copy" right away and then click "Done".',
    actionPath: 'Click Copy (gsk_...) → Click Done',
  },
  {
    step: 6,
    title: 'Paste & Save in Signature Studio',
    desc: 'Come back here, paste your copied "gsk_..." key into the input box above, and click "Save Key". You now have ~100 fast requests/day (up to 2 hours of audio/day) free!',
    actionPath: 'Paste gsk_... above → Click Save Key',
  },
]

export const GroqKeyGuideModal: React.FC<GroqKeyGuideModalProps> = ({
  isOpen,
  onClose,
  userKey,
  onSaveKey,
  sharedUsedToday,
  limitAlertReason,
  onSwitchToOffline,
  onOpenLyricsSync,
}) => {
  const [inputKey, setInputKey] = useState(userKey)
  const [showKey, setShowKey] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      setInputKey(userKey)
      setStatusMsg(null)
    }
  }, [isOpen, userKey])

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
    setStatusMsg('Personal Free Groq API key saved! Close this popup and click Auto Captions.')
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
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-surface shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-studio-border px-5 py-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                limitAlertReason
                  ? 'bg-amber-400/15 text-amber-300'
                  : 'bg-studio-neon/15 text-studio-neon'
              }`}
            >
              {limitAlertReason ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <KeyRound className="h-5 w-5" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white sm:text-base">
                {limitAlertReason
                  ? 'Shared Cloud Limit Reached — Create Your Free Key'
                  : 'Free Personal Cloud AI Key (BYOK)'}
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
          {/* Auto-Triggered Limit Alert Banner */}
          {limitAlertReason && (
            <div className="space-y-2.5 rounded-xl border border-amber-400/50 bg-amber-500/10 p-4">
              <div className="flex items-start gap-2.5 text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div>
                  <p className="font-bold text-amber-100">{limitAlertReason}</p>
                  <p className="mt-1 text-[11px] text-amber-200/85">
                    Create your own free Groq API key below in 30 seconds to keep generating fast captions with zero waiting.
                  </p>
                </div>
              </div>

              {(onSwitchToOffline || onOpenLyricsSync) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {onSwitchToOffline && (
                    <button
                      onClick={() => {
                        onClose()
                        onSwitchToOffline()
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-studio-cyan/50 bg-studio-bg px-3 py-1.5 text-[11px] font-bold text-studio-cyan hover:bg-studio-elevated"
                    >
                      <Cpu className="h-3.5 w-3.5" />
                      Use Local Offline AI (PC)
                    </button>
                  )}
                  {onOpenLyricsSync && (
                    <button
                      onClick={() => {
                        onClose()
                        onOpenLyricsSync()
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-3 py-1.5 text-[11px] font-bold text-white hover:border-studio-neon"
                    >
                      <Music2 className="h-3.5 w-3.5 text-studio-neon" />
                      Use Lyrics Tap-to-Sync / .LRC
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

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
                <li>• Shared by all free users — can fill up at peak times</li>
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

          {/* 6-Step Clean English Guide */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-studio-cyan">
                How to Get Your Free API Key (6 Easy Steps)
              </h4>
              <span className="inline-flex items-center gap-1 text-[10px] text-studio-muted">
                <Info className="h-3 w-3" /> Takes ~30 seconds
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

                  <div className="mt-3 rounded-lg border border-dashed border-studio-border bg-studio-surface/70 px-3 py-2 font-mono text-[10px] text-studio-cyan">
                    {item.actionPath}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}