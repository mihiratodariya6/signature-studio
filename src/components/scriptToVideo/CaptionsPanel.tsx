import React, { useRef, useState } from 'react'
import { Download, Plus, Subtitles, Trash2, Upload, Wand2 } from 'lucide-react'
import type {
  S2VSubtitleCue,
  S2VSubtitleStyle,
} from '../../types/scriptToVideo'
import {
  downloadSrtFile,
  parseSrtToCues,
  shiftSubtitleCues,
} from '../../services/scriptToVideo/subtitleService'
import { ensureFontLoaded, getAllStudioFonts } from '../../services/typography/fontService'
import { ProBadge } from '../common/ProBadge'

interface CaptionsPanelProps {
  projectName: string
  subtitles: S2VSubtitleCue[]
  subtitleStyle: S2VSubtitleStyle
  currentTime: number
  onGenerateFromScenes: () => void
  onReplaceSubtitles: (cues: S2VSubtitleCue[]) => void
  onUpdateCue: (id: string, patch: Partial<S2VSubtitleCue>) => void
  onAddCue: (atTime: number) => void
  onDeleteCue: (id: string) => void
  onUpdateStyle: (patch: Partial<S2VSubtitleStyle>) => void
  onSeekTo: (time: number) => void
}

export const CaptionsPanel: React.FC<CaptionsPanelProps> = ({
  projectName,
  subtitles,
  subtitleStyle,
  currentTime,
  onGenerateFromScenes,
  onReplaceSubtitles,
  onUpdateCue,
  onAddCue,
  onDeleteCue,
  onUpdateStyle,
  onSeekTo,
}) => {
  const srtInputRef = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [section, setSection] = useState<'cues' | 'style'>('cues')

  const fonts = getAllStudioFonts()

  const handleImportSrt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setNotice(null)
    try {
      const text = await file.text()
      const parsed = parseSrtToCues(text)
      if (!parsed.length) {
        setNotice('No valid SRT subtitle cues were found in this file.')
        return
      }
      onReplaceSubtitles(parsed)
      setNotice(`Imported ${parsed.length} subtitle cues from "${file.name}".`)
    } catch {
      setNotice('Could not read the selected SRT file.')
    }
  }

  return (
    <div className="space-y-3 text-xs">
      <input
        ref={srtInputRef}
        type="file"
        accept=".srt,text/plain"
        className="hidden"
        onChange={handleImportSrt}
      />

      {/* Enable Toggle & Quick Actions */}
      <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
        <div className="flex items-center justify-between gap-2">
          <label className="flex cursor-pointer items-center gap-2 font-bold text-white">
            <input
              type="checkbox"
              checked={subtitleStyle.enabled}
              onChange={(e) => onUpdateStyle({ enabled: e.target.checked })}
              className="accent-cyan-400"
            />
            <Subtitles className="h-3.5 w-3.5 text-cyan-400" />
            <span>Show Subtitles</span>
          </label>
          <span className="font-mono text-[10px] text-slate-400">
            {subtitles.length} cues
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            onGenerateFromScenes()
            setNotice('Generated timed subtitles from your scene narrations & voiceovers.')
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 py-2 text-[11px] font-extrabold text-slate-950 transition hover:brightness-110"
        >
          <Wand2 className="h-3.5 w-3.5" />
          Generate Captions from Narration
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => srtInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#0A0F14] py-1.5 text-[10px] font-bold text-slate-200 hover:border-cyan-400"
          >
            <Upload className="h-3 w-3 text-cyan-400" />
            Import SRT
          </button>
          <button
            type="button"
            disabled={subtitles.length === 0}
            onClick={() => downloadSrtFile(subtitles, projectName)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#0A0F14] py-1.5 text-[10px] font-bold text-slate-200 hover:border-emerald-400 disabled:opacity-35"
          >
            <Download className="h-3 w-3 text-emerald-400" />
            Export SRT
          </button>
        </div>

        {notice && (
          <p className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[10px] font-semibold text-cyan-200">
            {notice}
          </p>
        )}
      </div>

      {/* Sub-tabs: Edit Cues vs Subtitle Styling */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-[#0A0F14] p-1">
        <button
          type="button"
          onClick={() => setSection('cues')}
          className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
            section === 'cues'
              ? 'bg-cyan-400 text-slate-950'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Subtitle Lines ({subtitles.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('style')}
          className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
            section === 'style'
              ? 'bg-cyan-400 text-slate-950'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Fonts &amp; Style
        </button>
      </div>

      {section === 'cues' ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => onAddCue(currentTime)}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/20"
            >
              <Plus className="h-3 w-3" />
              Add Line @{currentTime.toFixed(1)}s
            </button>

            {subtitles.length > 0 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Shift all subtitles earlier by 0.1s"
                  onClick={() => onReplaceSubtitles(shiftSubtitleCues(subtitles, -0.1))}
                  className="rounded border border-slate-700 bg-[#0D131A] px-1.5 py-0.5 text-[9px] font-bold text-slate-300 hover:border-cyan-400"
                >
                  -0.1s
                </button>
                <button
                  type="button"
                  title="Shift all subtitles later by 0.1s"
                  onClick={() => onReplaceSubtitles(shiftSubtitleCues(subtitles, 0.1))}
                  className="rounded border border-slate-700 bg-[#0D131A] px-1.5 py-0.5 text-[9px] font-bold text-slate-300 hover:border-cyan-400"
                >
                  +0.1s
                </button>
              </div>
            )}
          </div>

          {subtitles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#0D131A] p-4 text-center text-[11px] text-slate-400">
              Click <strong className="text-cyan-300">Generate Captions</strong> above or import an{' '}
              <code>.srt</code> file to add Gujarati, Hindi, or English subtitles.
            </div>
          ) : (
            <div className="space-y-2">
              {subtitles.map((cue, idx) => (
                <div
                  key={cue.id}
                  className="space-y-1.5 rounded-xl border border-slate-800 bg-[#0D131A] p-2.5"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSeekTo(cue.startTime)}
                      className="font-mono text-[10px] font-bold text-cyan-300 hover:underline"
                    >
                      #{idx + 1} · {cue.startTime.toFixed(1)}s → {cue.endTime.toFixed(1)}s
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCue(cue.id)}
                      className="rounded p-0.5 text-slate-400 hover:text-red-400"
                      title="Delete Subtitle Line"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>

                  <textarea
                    rows={2}
                    value={cue.text}
                    onChange={(e) => onUpdateCue(cue.id, { text: e.target.value })}
                    className="w-full resize-none rounded-lg border border-slate-800 bg-[#080C10] p-1.5 text-[11px] text-white outline-none focus:border-cyan-400"
                  />

                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="flex items-center gap-1 text-[9px] text-slate-400">
                      <span>In</span>
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        value={cue.startTime}
                        onChange={(e) => {
                          const s = Math.max(0, parseFloat(e.target.value) || 0)
                          onUpdateCue(cue.id, {
                            startTime: s,
                            endTime: Math.max(s + 0.25, cue.endTime),
                          })
                        }}
                        className="w-full rounded border border-slate-800 bg-[#080C10] px-1.5 py-0.5 font-mono text-[10px] text-white"
                      />
                    </label>
                    <label className="flex items-center gap-1 text-[9px] text-slate-400">
                      <span>Out</span>
                      <input
                        type="number"
                        min={cue.startTime + 0.2}
                        step={0.1}
                        value={cue.endTime}
                        onChange={(e) => {
                          const end = Math.max(
                            cue.startTime + 0.25,
                            parseFloat(e.target.value) || cue.startTime + 1
                          )
                          onUpdateCue(cue.id, { endTime: end })
                        }}
                        className="w-full rounded border border-slate-800 bg-[#080C10] px-1.5 py-0.5 font-mono text-[10px] text-white"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border border-slate-800 bg-[#0D131A] p-3">
          {/* Font Family */}
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
              Font Family (Gujarati / Hindi / English)
            </label>
            <select id="select-CaptionsPanel-1" aria-label="CaptionsPanel option 1"
              value={subtitleStyle.fontFamily}
              onChange={(e) => {
                const val = e.target.value
                void ensureFontLoaded(val, subtitleStyle.fontWeight, false)
                onUpdateStyle({ fontFamily: val })
              }}
              className="w-full rounded-lg border border-slate-800 bg-[#080C10] px-2 py-1.5 text-[11px] text-white outline-none focus:border-cyan-400"
            >
              {fonts.map((f) => (
                <option key={`${f.label}-${f.tag}`} value={f.value}>
                  {f.label} ({f.isCustom ? 'Custom' : f.category})
                </option>
              ))}
            </select>
          </div>

          {/* Animation */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-slate-400">
                Subtitle Animation
              </span>
              <ProBadge featureId="advanced_stagger_karaoke" compact />
            </div>
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  { id: 'none', label: 'None' },
                  { id: 'fade', label: 'Fade' },
                  { id: 'pop', label: 'Pop' },
                  { id: 'slide-up', label: 'Slide' },
                  { id: 'karaoke', label: 'Karaoke' },
                ] as Array<{ id: S2VSubtitleStyle['animation']; label: string }>
              ).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onUpdateStyle({ animation: a.id })}
                  className={`rounded border py-1 text-[9px] font-bold ${
                    subtitleStyle.animation === a.id
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#080C10] text-slate-400 hover:text-white'
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          {/* Size & Position Y */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Size</span>
                <span className="font-mono text-white">{subtitleStyle.fontSize}px</span>
              </div>
              <input
                type="range"
                min={22}
                max={96}
                value={subtitleStyle.fontSize}
                onChange={(e) => onUpdateStyle({ fontSize: parseInt(e.target.value, 10) })}
                className="w-full accent-cyan-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Position Y</span>
                <span className="font-mono text-white">{subtitleStyle.positionY}%</span>
              </div>
              <input
                type="range"
                min={12}
                max={92}
                value={subtitleStyle.positionY}
                onChange={(e) => onUpdateStyle({ positionY: parseInt(e.target.value, 10) })}
                className="w-full accent-cyan-400"
              />
            </div>
          </div>

          {/* Colors */}
          <div className="grid grid-cols-3 gap-2">
            <label className="text-center">
              <span className="block text-[9px] text-slate-400">Text</span>
              <input
                type="color"
                value={subtitleStyle.textColor}
                onChange={(e) => onUpdateStyle({ textColor: e.target.value })}
                className="mt-0.5 h-6 w-full cursor-pointer rounded bg-transparent"
              />
            </label>
            <label className="text-center">
              <span className="block text-[9px] text-slate-400">Highlight</span>
              <input
                type="color"
                value={subtitleStyle.highlightColor}
                onChange={(e) => onUpdateStyle({ highlightColor: e.target.value })}
                className="mt-0.5 h-6 w-full cursor-pointer rounded bg-transparent"
              />
            </label>
            <label className="text-center">
              <span className="block text-[9px] text-slate-400">Outline</span>
              <input
                type="color"
                value={subtitleStyle.outlineColor}
                onChange={(e) => onUpdateStyle({ outlineColor: e.target.value })}
                className="mt-0.5 h-6 w-full cursor-pointer rounded bg-transparent"
              />
            </label>
          </div>

          {/* Outline & Shadow */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="block text-[9px] text-slate-400">
                Outline ({subtitleStyle.outlineWidth}px)
              </span>
              <input
                type="range"
                min={0}
                max={12}
                value={subtitleStyle.outlineWidth}
                onChange={(e) => onUpdateStyle({ outlineWidth: parseInt(e.target.value, 10) })}
                className="w-full accent-cyan-400"
              />
            </div>
            <div>
              <span className="block text-[9px] text-slate-400">
                Shadow ({subtitleStyle.shadowBlur}px)
              </span>
              <input
                type="range"
                min={0}
                max={28}
                value={subtitleStyle.shadowBlur}
                onChange={(e) => onUpdateStyle({ shadowBlur: parseInt(e.target.value, 10) })}
                className="w-full accent-cyan-400"
              />
            </div>
          </div>

          {/* Background Pill */}
          <div className="space-y-1.5 border-t border-slate-800 pt-2">
            <div className="flex items-center justify-between">
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-200">
                <input
                  type="checkbox"
                  checked={subtitleStyle.bgEnabled}
                  onChange={(e) => onUpdateStyle({ bgEnabled: e.target.checked })}
                  className="accent-cyan-400"
                />
                <span>Caption Background Box</span>
              </label>
              {subtitleStyle.bgEnabled && (
                <input
                  type="color"
                  value={subtitleStyle.bgColor}
                  onChange={(e) => onUpdateStyle({ bgColor: e.target.value })}
                  className="h-5 w-8 cursor-pointer rounded bg-transparent"
                />
              )}
            </div>
            {subtitleStyle.bgEnabled && (
              <div>
                <div className="flex justify-between text-[9px] text-slate-400">
                  <span>Box Opacity</span>
                  <span className="font-mono text-white">
                    {Math.round(subtitleStyle.bgOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={subtitleStyle.bgOpacity}
                  onChange={(e) => onUpdateStyle({ bgOpacity: parseFloat(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}