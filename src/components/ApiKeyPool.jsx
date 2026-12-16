import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Cpu,
  Save,
  Power,
} from 'lucide-react';
import { api } from '../api.js';

export default function ApiKeyPool({ settings, bots, onSettingsChanged }) {
  const [label, setLabel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [adding, setAdding] = useState(false);
  const [testingId, setTestingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const [routing, setRouting] = useState(settings?.routing || {});
  const [imageModel, setImageModel] = useState(
    settings?.models?.imageModel || 'gemini-nano-banana-2.1'
  );
  const [visionModel, setVisionModel] = useState(
    settings?.models?.visionModel || 'gemini-3.5-flash-lite'
  );
  const [savingRouting, setSavingRouting] = useState(false);

  useEffect(() => {
    if (settings) {
      setRouting(settings.routing || {});
      setImageModel(settings.models?.imageModel || 'gemini-nano-banana-2.1');
      setVisionModel(settings.models?.visionModel || 'gemini-3.5-flash-lite');
    }
  }, [settings]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2800);
  };

  const handleAddKey = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!apiKey.trim()) return;
    setAdding(true);
    try {
      await api.addKey({ label: label.trim(), apiKey: apiKey.trim() });
      setLabel('');
      setApiKey('');
      await onSettingsChanged();
      showToast('Gemini API key added to pool.');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setAdding(false);
    }
  };

  const handleToggleKey = async (key) => {
    await api.updateKey(key.id, { enabled: !key.enabled });
    await onSettingsChanged();
  };

  const handleDeleteKey = async (id) => {
    await api.deleteKey(id);
    await onSettingsChanged();
    showToast('API key removed.');
  };

  const handleTestKey = async (id) => {
    setTestingId(id);
    setErrorMsg('');
    try {
      const res = await api.testKey(id);
      await onSettingsChanged();
      if (res.ok) {
        showToast(`Key verified successfully using ${res.model}.`);
      } else {
        setErrorMsg(`Key test failed: ${res.error}`);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setTestingId(null);
    }
  };

  const handleSaveRouting = async () => {
    setSavingRouting(true);
    setErrorMsg('');
    try {
      await api.updateRouting({
        routing,
        models: { imageModel, visionModel },
      });
      await onSettingsChanged();
      showToast('Bot routing & Gemini model settings saved.');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSavingRouting(false);
    }
  };

  const keys = settings?.keys || [];

  return (
    <div className="max-w-5xl space-y-6">
      {/* Header Explanation */}
      <div className="rounded-2xl bg-gradient-to-br from-[#151924] to-[#10131B] border border-white/10 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#E2B86B]">
            <ShieldCheck className="w-3.5 h-3.5" /> Multi-Gemini API Key Pool
          </div>
          <h2 className="text-lg font-semibold text-white mt-1">
            Load Balance &amp; Failover Across Your Own Gemini API Keys
          </h2>
          <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
            Add multiple Gemini API keys below. You can dedicate specific keys to individual bots
            or let the engine auto-rotate across all active keys. If one key hits a rate limit,
            ArchiBot Studio automatically fails over to the next healthy key.
          </p>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-2xl font-bold font-mono text-[#E2B86B]">
            {keys.filter((k) => k.enabled).length}
            <span className="text-sm text-zinc-500 font-normal"> / {keys.length}</span>
          </div>
          <div className="text-[11px] text-zinc-400">Active Keys</div>
        </div>
      </div>

      {toastMsg && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/35 px-4 py-3 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {toastMsg}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-red-500/15 border border-red-500/35 px-4 py-3 text-xs text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Add Key Form */}
      <form
        onSubmit={handleAddKey}
        className="rounded-2xl bg-[#11141C] border border-white/8 p-5 space-y-4"
      >
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#E2B86B]" />
          Add Gemini API Key to Pool
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label (e.g. Redesign Key #1)"
            className="sm:col-span-4 rounded-xl bg-[#0A0C11] border border-white/10 px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E2B86B]/60"
          />
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="AIzaSy... (Paste your Gemini API key)"
            className="sm:col-span-6 rounded-xl bg-[#0A0C11] border border-white/10 px-3.5 py-2.5 text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E2B86B]/60"
          />
          <button
            type="submit"
            disabled={adding || !apiKey.trim()}
            className="sm:col-span-2 rounded-xl bg-[#E2B86B] hover:bg-[#ECC882] disabled:opacity-50 text-[#0B0D11] font-semibold text-xs py-2.5 px-4 transition cursor-pointer"
          >
            {adding ? 'Adding...' : 'Add Key'}
          </button>
        </div>
        <p className="text-[11px] text-zinc-500">
          Keys are stored locally on your machine in <code className="text-zinc-400">server/data/config.json</code> and never sent anywhere except Google&apos;s Gemini API.
        </p>
      </form>

      {/* Key Pool List */}
      <section className="rounded-2xl bg-[#11141C] border border-white/8 p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#E2B86B]" />
          Configured Gemini API Keys ({keys.length})
        </h3>

        {keys.length === 0 ? (
          <div className="rounded-xl bg-[#0A0C11] border border-dashed border-white/10 py-10 text-center text-xs text-zinc-500">
            No keys added yet. Paste your first Gemini API key above to start running bots.
          </div>
        ) : (
          <div className="space-y-2.5">
            {keys.map((k) => {
              const statusColor =
                k.status === 'healthy'
                  ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30'
                  : k.status === 'rate_limited'
                    ? 'text-amber-300 bg-amber-500/15 border-amber-500/30'
                    : k.status === 'error'
                      ? 'text-red-300 bg-red-500/15 border-red-500/30'
                      : 'text-zinc-400 bg-white/5 border-white/10';

              return (
                <div
                  key={k.id}
                  className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    k.enabled
                      ? 'bg-[#0C0F15] border-white/10'
                      : 'bg-[#0A0C10] border-white/5 opacity-60'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-sm font-semibold text-white">{k.label}</span>
                      <code className="text-[11px] text-zinc-400 bg-black/50 px-2 py-0.5 rounded border border-white/8">
                        {k.masked}
                      </code>
                      <span
                        className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${statusColor}`}
                      >
                        {k.status}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500 flex items-center gap-3 flex-wrap">
                      <span>Runs: {k.usageCount || 0}</span>
                      <span>Errors: {k.errorCount || 0}</span>
                      {k.lastUsedAt && (
                        <span>
                          Last used: {new Date(k.lastUsedAt).toLocaleTimeString()}
                        </span>
                      )}
                    </div>
                    {k.lastError && (
                      <p className="text-[11px] text-red-400 truncate max-w-xl">
                        Last error: {k.lastError}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={testingId === k.id}
                      onClick={() => handleTestKey(k.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/6 hover:bg-white/12 text-xs text-zinc-200 border border-white/10 transition cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${testingId === k.id ? 'animate-spin' : ''}`}
                      />
                      Test
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleKey(k)}
                      className={`p-2 rounded-lg border transition cursor-pointer ${
                        k.enabled
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : 'bg-white/5 border-white/10 text-zinc-500'
                      }`}
                      title={k.enabled ? 'Disable key' : 'Enable key'}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteKey(k.id)}
                      className="p-2 rounded-lg bg-white/5 hover:bg-red-500/20 border border-white/10 text-zinc-400 hover:text-red-300 transition cursor-pointer"
                      title="Delete key"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Per-Bot Routing & Model Configuration */}
      <section className="rounded-2xl bg-[#11141C] border border-white/8 p-5 space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#E2B86B]" />
            Per-Bot Key Routing &amp; Gemini Models
          </h3>
          <p className="text-xs text-zinc-400 mt-1">
            Assign each bot its own dedicated Gemini API key, or choose Auto-Rotate to distribute
            requests across all active keys automatically.
          </p>
        </div>

        <div className="space-y-3">
          {bots.map((bot) => (
            <div
              key={bot.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-[#0C0F15] border border-white/8"
            >
              <div>
                <div className="text-xs font-semibold text-white">{bot.name}</div>
                <div className="text-[11px] text-zinc-500">{bot.badge}</div>
              </div>
              <select
                value={routing[bot.id] || 'auto'}
                onChange={(e) =>
                  setRouting((prev) => ({ ...prev, [bot.id]: e.target.value }))
                }
                className="sm:w-72 rounded-lg bg-[#090B0F] border border-white/12 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E2B86B]/60"
              >
                <option value="auto">Auto-Rotate Pool (Round-Robin + Failover)</option>
                {keys.map((k) => (
                  <option key={k.id} value={k.id}>
                    Pin to: {k.label} ({k.masked})
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/8">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Gemini Image Generation Model
            </label>
            <input
              type="text"
              value={imageModel}
              onChange={(e) => setImageModel(e.target.value)}
              className="w-full rounded-xl bg-[#0A0C11] border border-white/10 px-3.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#E2B86B]/60"
            />
            <p className="text-[11px] text-zinc-500 mt-1">
              Recommended: <code>gemini-nano-banana-2.1</code> (fast) or <code>gemini-nano-banana-3</code> (flagship)
            </p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {['gemini-nano-banana-2.1', 'gemini-nano-banana-3', 'gemini-3.1-flash-lite-image'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setImageModel(preset)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono border transition cursor-pointer ${
                    imageModel === preset
                      ? 'bg-[#E2B86B]/20 border-[#E2B86B]/60 text-[#F7DFAC]'
                      : 'bg-[#0A0C11] border-white/10 text-zinc-400 hover:text-white'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Gemini Vision / Design Brief Model
            </label>
            <input
              type="text"
              value={visionModel}
              onChange={(e) => setVisionModel(e.target.value)}
              className="w-full rounded-xl bg-[#0A0C11] border border-white/10 px-3.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#E2B86B]/60"
            />
            <p className="text-[11px] text-zinc-500 mt-1">
              Used for room schedules, design notes &amp; key health checks
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={savingRouting}
            onClick={handleSaveRouting}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E2B86B] hover:bg-[#ECC882] text-[#0B0D11] font-semibold text-xs transition cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {savingRouting ? 'Saving...' : 'Save Routing & Models'}
          </button>
        </div>
      </section>
    </div>
  );
}
