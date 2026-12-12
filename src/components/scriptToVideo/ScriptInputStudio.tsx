import React, { useRef } from 'react'
import { FileText, Sparkles, Trash2, Upload, Wand2 } from 'lucide-react'
import {
  S2V_ASPECT_DIMENSIONS,
  S2V_CATEGORIES,
  type S2VAspectRatio,
  type S2VCategory,
  type S2VLanguage,
  type ScriptToVideoProject,
} from '../../types/scriptToVideo'
import { STARTER_SCRIPTS } from '../../services/scriptToVideo/s2vProjectService'

interface ScriptInputStudioProps {
  project: ScriptToVideoProject
  onChangeScript: (scriptText: string) => void
  onChangeLanguage: (language: S2VLanguage) => void
  onChangeCategory: (category: S2VCategory) => void
  onChangeAspectRatio: (ratio: S2VAspectRatio) => void
  onGenerateScenes: () => void
}

export const ScriptInputStudio: React.FC<ScriptInputStudioProps> = ({
  project,
  onChangeScript,
  onChangeLanguage,
  onChangeCategory,
  onChangeAspectRatio,
  onGenerateScenes,
}) => {
  const txtInputRef = useRef<HTMLInputElement>(null)

  const wordCount = project.scriptText.trim()
    ? project.scriptText.trim().split(/\s+/).length
    : 0
  const estMinutes = Math.max(0.1, wordCount / (project.language === 'en-IN' ? 145 : 125))

  const handleImportTxt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const text = await file.text()
    if (text.trim()) onChangeScript(text)
  }

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <input
        ref={txtInputRef}
        type="file"
        accept=".txt,text/plain"
        className="hidden"
        onChange={handleImportTxt}
      />

      {/* Left: Full Script Editor */}
      <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4 sm:p-5 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-extrabold text-white">Script Input Studio</h2>
            <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
              {wordCount} words · ~{Math.round(estMinutes * 60)}s
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => txtInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111820] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-400"
            >
              <Upload className="h-3.5 w-3.5 text-cyan-400" />
              Import TXT
            </button>
            <button
              type="button"
              onClick={() => onChangeScript(STARTER_SCRIPTS[project.language])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111820] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-emerald-400"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              Load Sample
            </button>
            <button
              type="button"
              disabled={!project.scriptText.trim()}
              onClick={() => onChangeScript('')}
              className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-red-300 hover:bg-red-500/20 disabled:opacity-35"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>

        <textarea
          rows={13}
          value={project.scriptText}
          onChange={(e) => onChangeScript(e.target.value)}
          placeholder="Paste or type your complete video script here in Gujarati, Hindi, or English. Separate scenes with blank lines or punctuation for best automatic scene breakdown..."
          className="w-full resize-y rounded-xl border border-slate-800 bg-[#070B0F] p-4 text-sm leading-relaxed text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#090E13] px-3.5 py-2.5">
          <p className="text-[11px] text-slate-400">
            <strong className="text-cyan-300">Local Rule-Based Splitter (Offline):</strong> Splits
            paragraphs &amp; sentences into timed scenes without needing any paid API key.
          </p>
          <button
            type="button"
            disabled={!project.scriptText.trim()}
            onClick={onGenerateScenes}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-cyan-500/15 transition hover:brightness-110 disabled:opacity-40"
          >
            <Wand2 className="h-4 w-4" />
            Generate Scenes
          </button>
        </div>
      </div>

      {/* Right: Language, Category & Format Configuration */}
      <div className="space-y-4 rounded-2xl border border-slate-800/90 bg-[#0B1015] p-4 text-xs sm:p-5 lg:col-span-4">
        <div>
          <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Script Language
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'en-IN', label: 'English', sub: 'Default' },
                { id: 'hi-IN', label: 'Hindi', sub: 'Devanagari' },
                { id: 'gu-IN', label: 'Gujarati', sub: 'Regional' },
              ] as Array<{ id: S2VLanguage; label: string; sub: string }>
            ).map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => onChangeLanguage(lang.id)}
                className={`rounded-xl border px-2 py-2.5 text-center transition ${
                  project.language === lang.id
                    ? 'border-cyan-400 bg-cyan-500/15 text-white'
                    : 'border-slate-800 bg-[#080C10] text-slate-400 hover:text-white'
                }`}
              >
                <span className="block text-xs font-extrabold">{lang.label}</span>
                <span className="block text-[9px] opacity-75">{lang.sub}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Video Format &amp; Aspect Ratio
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(['9:16', '16:9', '1:1', '4:5'] as S2VAspectRatio[]).map((ratio) => {
              const info = S2V_ASPECT_DIMENSIONS[ratio]
              return (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => onChangeAspectRatio(ratio)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    project.aspectRatio === ratio
                      ? 'border-cyan-400 bg-cyan-500/15 text-white'
                      : 'border-slate-800 bg-[#080C10] text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="block font-mono text-xs font-extrabold text-cyan-300">
                    {ratio}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-slate-300">
                    {info.width}×{info.height}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Video Category (10 Presets)
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {S2V_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onChangeCategory(cat.id)}
                className={`rounded-lg border px-2.5 py-2 text-left text-[11px] font-semibold transition ${
                  project.category === cat.id
                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-800 bg-[#080C10] text-slate-400 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}