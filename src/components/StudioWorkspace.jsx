import React, { useState, useRef, useMemo } from 'react';
import {
  Upload,
  Sparkles,
  LayoutGrid,
  Lamp,
  Play,
  Layers,
  X,
  Download,
  Copy,
  Check,
  AlertTriangle,
  KeyRound,
  Loader2,
  Eye,
  SplitSquareHorizontal,
  Maximize2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import BeforeAfterSlider from './BeforeAfterSlider.jsx';
import { api } from '../api.js';

const BOT_ICONS = {
  'modern-redesign': Sparkles,
  'floor-plan': LayoutGrid,
  'interior-staging': Lamp,
};

const DEFAULT_OPTIONS = {
  'modern-redesign': {
    style: 'Modern Minimalist',
    intensity: 'overhaul',
    timeOfDay: 'Golden Hour Sunset',
    notes: '',
  },
  'floor-plan': {
    planStyle: 'Colored Presentation Floor Plan',
    floors: '1-Story Bungalow',
    bedrooms: '3 Bedrooms',
    area: '180 sqm',
    notes: '',
  },
  'interior-staging': {
    roomType: 'Living Room',
    style: 'Modern Organic Warmth',
    lightingMood: 'Warm Afternoon Sunbeams',
    notes: '',
  },
};

export default function StudioWorkspace({
  bots,
  jobs,
  activeKeyCount,
  selectedJobId,
  onSelectJob,
  onJobsCreated,
  onOpenSettings,
}) {
  const [clientName, setClientName] = useState('');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const [selectedBots, setSelectedBots] = useState(['modern-redesign']);
  const [configTab, setConfigTab] = useState('modern-redesign');
  const [optionsByBot, setOptionsByBot] = useState(DEFAULT_OPTIONS);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [viewMode, setViewMode] = useState('slider'); // 'slider' | 'output'
  const [copied, setCopied] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState(null);

  const fileInputRef = useRef(null);

  const activeJob = useMemo(() => {
    if (selectedJobId) {
      const found = jobs.find((j) => j.id === selectedJobId);
      if (found) return found;
    }
    return jobs[0] || null;
  }, [jobs, selectedJobId]);

  const batchSiblings = useMemo(() => {
    if (!activeJob?.batchId) return [];
    return jobs.filter((j) => j.batchId === activeJob.batchId);
  }, [jobs, activeJob]);

  const handleFilePick = (picked) => {
    if (!picked) return;
    if (!picked.type.startsWith('image/')) {
      setErrorMsg('Please upload an image file (JPG, PNG, or WEBP).');
      return;
    }
    setErrorMsg('');
    setFile(picked);
    setPreviewUrl(URL.createObjectURL(picked));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) handleFilePick(dropped);
  };

  const toggleBot = (botId) => {
    setSelectedBots((prev) => {
      if (prev.includes(botId)) {
        if (prev.length === 1) return prev; // Keep at least one selected
        const next = prev.filter((id) => id !== botId);
        if (configTab === botId) setConfigTab(next[0]);
        return next;
      }
      setConfigTab(botId);
      return [...prev, botId];
    });
  };

  const updateBotOption = (botId, field, value) => {
    setOptionsByBot((prev) => ({
      ...prev,
      [botId]: {
        ...prev[botId],
        [field]: value,
      },
    }));
  };

  const requiresImage = selectedBots.some(
    (id) => bots.find((b) => b.id === id)?.requiresImage
  );

  const handleDispatch = async () => {
    setErrorMsg('');
    if (activeKeyCount === 0) {
      setErrorMsg(
        'No active Gemini API keys found. Add at least one Gemini API key in API Key Pool first.'
      );
      return;
    }
    if (requiresImage && !file) {
      setErrorMsg('Upload a raw house or room image to run the selected bot(s).');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('clientName', clientName.trim() || 'Client House Project');
      formData.append('bots', JSON.stringify(selectedBots));
      formData.append('optionsByBot', JSON.stringify(optionsByBot));
      if (file) {
        formData.append('image', file);
      }

      const res = await api.runJobs(formData);
      if (res.jobs?.length > 0) {
        onJobsCreated(res.jobs);
        onSelectJob(res.jobs[0].id);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyBrief = () => {
    if (!activeJob?.summary) return;
    navigator.clipboard.writeText(activeJob.summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const currentConfigBot = bots.find((b) => b.id === configTab) || bots[0];
  const currentOpts = optionsByBot[configTab] || {};

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* LEFT PANEL: Upload + Bot Selection + Dispatch Controls */}
      <div className="xl:col-span-5 space-y-5">
        {activeKeyCount === 0 && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 text-sm">
              <p className="font-semibold text-amber-200">Connect your Gemini API Keys</p>
              <p className="text-amber-200/80 text-xs mt-0.5">
                Add one or more Gemini API keys to activate your design bots with automatic rotation &amp; failover.
              </p>
              <button
                onClick={onOpenSettings}
                className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-400 text-[#0B0D11] hover:bg-amber-300 transition cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Open API Key Pool
              </button>
            </div>
          </div>
        )}

        {/* Step 1: Client Project & Image Dropzone */}
        <section className="rounded-2xl bg-[#11141C] border border-white/8 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#E2B86B]">
                01 / Client Input
              </span>
              <h2 className="text-base font-semibold text-white mt-0.5">
                Raw House or Room Photo
              </h2>
            </div>
            {file && (
              <button
                onClick={() => {
                  setFile(null);
                  setPreviewUrl(null);
                }}
                className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Clear
              </button>
            )}
          </div>

          <input
            type="text"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Client / Project Name (e.g. Reyes Residence — Facade)"
            className="w-full rounded-xl bg-[#0A0C11] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E2B86B]/60 transition"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`relative rounded-xl border-2 border-dashed transition cursor-pointer overflow-hidden ${
              isDragging
                ? 'border-[#E2B86B] bg-[#E2B86B]/10'
                : previewUrl
                  ? 'border-white/15 bg-[#0A0C11]'
                  : 'border-white/12 bg-[#0A0C11]/70 hover:border-white/25 hover:bg-[#0D1017]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />

            {previewUrl ? (
              <div className="relative h-52 w-full">
                <img
                  src={previewUrl}
                  alt="Client upload preview"
                  className="w-full h-full object-contain bg-[#090B0F]"
                />
                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between px-3 py-1.5 rounded-lg bg-black/75 backdrop-blur-md border border-white/10 text-xs">
                  <span className="truncate text-zinc-200 max-w-[70%]">{file?.name}</span>
                  <span className="text-[#E2B86B] font-medium">Click to replace</span>
                </div>
              </div>
            ) : (
              <div className="py-10 px-6 text-center">
                <div className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-3 text-[#E2B86B]">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium text-zinc-200">
                  Drop client house photo here, or click to browse
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  JPG, PNG, WEBP up to 20MB &bull; Optional for Floor Plan Bot
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Step 2: Select Bots (Single or Multi-Bot Auto-Pipeline) */}
        <section className="rounded-2xl bg-[#11141C] border border-white/8 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#E2B86B]">
                02 / Autonomous Bots
              </span>
              <h2 className="text-base font-semibold text-white mt-0.5">
                Assign Bots to This Image
              </h2>
            </div>
            <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-zinc-300">
              {selectedBots.length > 1 ? `${selectedBots.length}-Bot Pipeline` : 'Single Bot'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {bots.map((bot) => {
              const Icon = BOT_ICONS[bot.id] || Sparkles;
              const isSelected = selectedBots.includes(bot.id);
              return (
                <button
                  key={bot.id}
                  type="button"
                  onClick={() => toggleBot(bot.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition flex items-start gap-3.5 cursor-pointer ${
                    isSelected
                      ? 'bg-[#171C28] border-[#E2B86B]/55 shadow-[0_0_0_1px_rgba(226,184,107,0.18)]'
                      : 'bg-[#0C0F15] border-white/8 hover:border-white/18'
                  }`}
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: `${bot.accent}15`,
                      borderColor: `${bot.accent}40`,
                      color: bot.accent,
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">{bot.name}</span>
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center transition ${
                          isSelected
                            ? 'bg-[#E2B86B] border-[#E2B86B] text-[#0B0D11]'
                            : 'border-white/20 bg-transparent'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{bot.tagline}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 3: Bot Instructions & Presets */}
        {currentConfigBot && (
          <section className="rounded-2xl bg-[#11141C] border border-white/8 p-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#E2B86B]">
                  03 / Bot Parameters
                </span>
                <h2 className="text-base font-semibold text-white mt-0.5">
                  Configure Selected Bot{selectedBots.length > 1 ? 's' : ''}
                </h2>
              </div>

              {selectedBots.length > 1 && (
                <div className="flex items-center gap-1 bg-[#0A0C11] p-1 rounded-lg border border-white/8">
                  {selectedBots.map((id) => {
                    const b = bots.find((x) => x.id === id);
                    if (!b) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setConfigTab(id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                          configTab === id
                            ? 'bg-[#E2B86B] text-[#0B0D11]'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {b.shortName}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Dynamic controls per bot */}
            {configTab === 'modern-redesign' && (
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Architectural Style
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {currentConfigBot.presets.styles.map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => updateBotOption('modern-redesign', 'style', style)}
                        className={`px-3 py-2 rounded-lg text-xs font-medium border text-left transition cursor-pointer ${
                          currentOpts.style === style
                            ? 'bg-[#E2B86B]/15 border-[#E2B86B]/60 text-[#F7DFAC]'
                            : 'bg-[#0A0C11] border-white/8 text-zinc-300 hover:border-white/20'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Renovation Scope
                    </label>
                    <select
                      value={currentOpts.intensity}
                      onChange={(e) =>
                        updateBotOption('modern-redesign', 'intensity', e.target.value)
                      }
                      className="w-full rounded-lg bg-[#0A0C11] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E2B86B]/60"
                    >
                      {currentConfigBot.presets.intensities.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Lighting / Sky
                    </label>
                    <select
                      value={currentOpts.timeOfDay}
                      onChange={(e) =>
                        updateBotOption('modern-redesign', 'timeOfDay', e.target.value)
                      }
                      className="w-full rounded-lg bg-[#0A0C11] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E2B86B]/60"
                    >
                      {currentConfigBot.presets.timesOfDay.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {configTab === 'floor-plan' && (
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Layout Presentation Style
                  </label>
                  <select
                    value={currentOpts.planStyle}
                    onChange={(e) => updateBotOption('floor-plan', 'planStyle', e.target.value)}
                    className="w-full rounded-lg bg-[#0A0C11] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E2B86B]/60"
                  >
                    {currentConfigBot.presets.planStyles.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Levels
                    </label>
                    <select
                      value={currentOpts.floors}
                      onChange={(e) => updateBotOption('floor-plan', 'floors', e.target.value)}
                      className="w-full rounded-lg bg-[#0A0C11] border border-white/10 px-2.5 py-2 text-xs text-white"
                    >
                      {currentConfigBot.presets.floors.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Bedrooms
                    </label>
                    <select
                      value={currentOpts.bedrooms}
                      onChange={(e) => updateBotOption('floor-plan', 'bedrooms', e.target.value)}
                      className="w-full rounded-lg bg-[#0A0C11] border border-white/10 px-2.5 py-2 text-xs text-white"
                    >
                      {currentConfigBot.presets.bedrooms.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Target Area
                    </label>
                    <input
                      type="text"
                      value={currentOpts.area || ''}
                      onChange={(e) => updateBotOption('floor-plan', 'area', e.target.value)}
                      placeholder="e.g. 180 sqm"
                      className="w-full rounded-lg bg-[#0A0C11] border border-white/10 px-2.5 py-2 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {configTab === 'interior-staging' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Room Type
                    </label>
                    <select
                      value={currentOpts.roomType}
                      onChange={(e) =>
                        updateBotOption('interior-staging', 'roomType', e.target.value)
                      }
                      className="w-full rounded-lg bg-[#0A0C11] border border-white/10 px-3 py-2 text-xs text-white"
                    >
                      {currentConfigBot.presets.roomTypes.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Interior Style
                    </label>
                    <select
                      value={currentOpts.style}
                      onChange={(e) =>
                        updateBotOption('interior-staging', 'style', e.target.value)
                      }
                      className="w-full rounded-lg bg-[#0A0C11] border border-white/10 px-3 py-2 text-xs text-white"
                    >
                      {currentConfigBot.presets.styles.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Lighting Mood
                  </label>
                  <select
                    value={currentOpts.lightingMood}
                    onChange={(e) =>
                      updateBotOption('interior-staging', 'lightingMood', e.target.value)
                    }
                    className="w-full rounded-lg bg-[#0A0C11] border border-white/10 px-3 py-2 text-xs text-white"
                  >
                    {currentConfigBot.presets.lightingMoods.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Custom Client Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={currentOpts.notes || ''}
                onChange={(e) => updateBotOption(configTab, 'notes', e.target.value)}
                placeholder="e.g. Keep the existing garage door on the right, add warm wood slats and black window frames..."
                className="w-full rounded-xl bg-[#0A0C11] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E2B86B]/60 resize-none"
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-300">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={handleDispatch}
              className="w-full py-3.5 px-5 rounded-xl bg-[#E2B86B] hover:bg-[#ECC882] disabled:opacity-50 text-[#0B0D11] font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#E2B86B]/15 transition cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Dispatching to Bots...
                </>
              ) : selectedBots.length > 1 ? (
                <>
                  <Layers className="w-4 h-4" />
                  Run {selectedBots.length}-Bot Auto-Pipeline
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  Dispatch to {bots.find((b) => b.id === selectedBots[0])?.shortName}
                </>
              )}
            </button>
          </section>
        )}
      </div>

      {/* RIGHT PANEL: Live Output Canvas & Before/After Inspector */}
      <div className="xl:col-span-7 space-y-5">
        <div className="rounded-2xl bg-[#11141C] border border-white/8 p-5 min-h-[600px] flex flex-col">
          {/* Batch switcher if multiple bots were dispatched together */}
          {batchSiblings.length > 1 && (
            <div className="mb-4 pb-3 border-b border-white/8 flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 mr-1">
                Pipeline Outputs:
              </span>
              {batchSiblings.map((sib) => {
                const isCurrent = sib.id === activeJob?.id;
                return (
                  <button
                    key={sib.id}
                    onClick={() => onSelectJob(sib.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      isCurrent
                        ? 'bg-[#E2B86B]/15 border-[#E2B86B]/60 text-[#F7DFAC]'
                        : 'bg-[#0A0C11] border-white/10 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {sib.status === 'running' && (
                      <Loader2 className="w-3 h-3 animate-spin text-[#E2B86B]" />
                    )}
                    {sib.status === 'completed' && (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    )}
                    {sib.status === 'failed' && <XCircle className="w-3 h-3 text-red-400" />}
                    {sib.botName}
                  </button>
                );
              })}
            </div>
          )}

          {!activeJob ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-20 px-6">
              <div className="w-16 h-16 rounded-2xl bg-[#171C28] border border-white/10 flex items-center justify-center mb-4 text-[#E2B86B]">
                <Sparkles className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-semibold text-white">
                Ready for Your Next Client House
              </h3>
              <p className="text-sm text-zinc-400 max-w-md mt-1.5 leading-relaxed">
                Upload a raw house or room photo on the left, pick one or multiple specialized
                bots, and watch them automatically generate modern renders, 2D floor plans, or
                staged interiors.
              </p>
            </div>
          ) : (
            <div className="space-y-5 flex-1 flex flex-col">
              {/* Header Bar */}
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#E2B86B]">
                      {activeJob.botName}
                    </span>
                    <span className="text-zinc-600">&bull;</span>
                    <span className="text-xs text-zinc-400">
                      {new Date(activeJob.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-white mt-0.5">
                    {activeJob.clientName}
                  </h3>
                </div>

                {activeJob.status === 'completed' && activeJob.outputUrl && (
                  <div className="flex items-center gap-2">
                    {activeJob.inputUrl && (
                      <div className="flex items-center bg-[#0A0C11] p-1 rounded-lg border border-white/10">
                        <button
                          onClick={() => setViewMode('slider')}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                            viewMode === 'slider'
                              ? 'bg-white/12 text-white'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          <SplitSquareHorizontal className="w-3.5 h-3.5" />
                          Compare
                        </button>
                        <button
                          onClick={() => setViewMode('output')}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                            viewMode === 'output'
                              ? 'bg-white/12 text-white'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Result
                        </button>
                      </div>
                    )}

                    <button
                      onClick={() => setLightboxUrl(activeJob.outputUrl)}
                      className="p-2 rounded-lg bg-[#0A0C11] border border-white/10 text-zinc-300 hover:text-white hover:border-white/25 transition cursor-pointer"
                      title="Fullscreen"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>

                    <a
                      href={activeJob.outputUrl}
                      download={`${activeJob.clientName.replace(/\s+/g, '-').toLowerCase()}-${activeJob.botId}.png`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E2B86B] hover:bg-[#ECC882] text-[#0B0D11] font-semibold text-xs transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                  </div>
                )}
              </div>

              {/* Status: Running */}
              {activeJob.status === 'running' && (
                <div className="flex-1 rounded-xl bg-[#0A0C11] border border-white/8 flex flex-col items-center justify-center p-10 text-center">
                  <div className="relative w-16 h-16 mb-5">
                    <div className="absolute inset-0 rounded-full border-2 border-[#E2B86B]/20" />
                    <div className="absolute inset-0 rounded-full border-2 border-t-[#E2B86B] animate-spin" />
                    <Sparkles className="w-6 h-6 text-[#E2B86B] absolute inset-0 m-auto" />
                  </div>
                  <p className="text-sm font-semibold text-white">
                    {activeJob.botName} is working...
                  </p>
                  <p className="text-xs text-zinc-400 mt-1.5 font-mono">
                    {activeJob.progressText}
                  </p>
                </div>
              )}

              {/* Status: Failed */}
              {activeJob.status === 'failed' && (
                <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-5 space-y-2">
                  <div className="flex items-center gap-2 text-red-300 font-semibold text-sm">
                    <XCircle className="w-4 h-4" />
                    Bot Execution Failed
                  </div>
                  <p className="text-xs text-red-200/85 font-mono whitespace-pre-wrap leading-relaxed">
                    {activeJob.error}
                  </p>
                </div>
              )}

              {/* Status: Completed */}
              {activeJob.status === 'completed' && activeJob.outputUrl && (
                <>
                  {activeJob.inputUrl && viewMode === 'slider' ? (
                    <BeforeAfterSlider
                      beforeSrc={activeJob.inputUrl}
                      afterSrc={activeJob.outputUrl}
                      beforeLabel="Raw Client Photo"
                      afterLabel={activeJob.botName}
                    />
                  ) : (
                    <div className="relative w-full aspect-[16/10] bg-[#090B0F] rounded-xl overflow-hidden border border-white/10">
                      <img
                        src={activeJob.outputUrl}
                        alt={activeJob.botName}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}

                  {/* Telemetry Strip (Model + Key Pool info) */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-400">
                    {activeJob.usedModel && (
                      <span className="px-2.5 py-1 rounded-md bg-[#0A0C11] border border-white/8">
                        Model: <span className="text-zinc-200">{activeJob.usedModel}</span>
                      </span>
                    )}
                    {activeJob.usedKey && (
                      <span className="px-2.5 py-1 rounded-md bg-[#0A0C11] border border-white/8">
                        API Key: <span className="text-emerald-400">{activeJob.usedKey.label}</span>
                        {activeJob.usedKey.failoverAttempts > 0 && (
                          <span className="text-amber-400 ml-1.5">
                            (Failover #{activeJob.usedKey.failoverAttempts})
                          </span>
                        )}
                      </span>
                    )}
                  </div>

                  {/* Architectural Summary / Room Breakdown */}
                  {activeJob.summary && (
                    <div className="rounded-xl bg-[#0A0C11] border border-white/8 p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">
                          {activeJob.botId === 'floor-plan'
                            ? 'Room Schedule & Layout Breakdown'
                            : 'Architectural Design Brief'}
                        </span>
                        <button
                          onClick={handleCopyBrief}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-400 hover:text-white cursor-pointer"
                        >
                          {copied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copy for Client
                            </>
                          )}
                        </button>
                      </div>
                      <div className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">
                        {activeJob.summary}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-6 cursor-zoom-out"
        >
          <button
            onClick={() => setLightboxUrl(null)}
            className="absolute top-5 right-5 p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Fullscreen architectural output"
            className="max-w-full max-h-full rounded-xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
