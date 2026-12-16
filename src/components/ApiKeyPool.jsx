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
  Globe,
} from 'lucide-react';
import { api } from '../api.js';

const PROVIDERS = [
  {
    id: 'pollinations',
    name: 'Pollinations (100% Free)',
    badge: 'FREE FLUX',
    color: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/35',
    keyPlaceholder: 'No key needed (leave blank for built-in free FLUX)',
    defaultModel: 'flux',
    hint: '100% free, no signup or card required. Automatically pairs with Gemini Free Vision!',
    signupUrl: '',
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare AI (10k Free/day)',
    badge: 'CLOUDFLARE',
    color: 'text-orange-300 bg-orange-500/15 border-orange-500/35',
    keyPlaceholder: 'Cloudflare API Token (Workers AI permission)',
    baseUrlPlaceholder: 'Cloudflare Account ID (from dashboard URL)',
    defaultModel: '@cf/black-forest-labs/flux-1-schnell',
    hint: '10,000 free Neurons every day with NO credit card! Supports FLUX.1-schnell & SD img2img.',
    signupUrl: 'https://dash.cloudflare.com/',
  },
  {
    id: 'aihorde',
    name: 'AI Horde (100% Free GPU)',
    badge: 'AI HORDE',
    color: 'text-teal-300 bg-teal-500/15 border-teal-500/35',
    keyPlaceholder: 'Leave blank for anonymous free key, or paste free aihorde.net key',
    defaultModel: 'Deliberate',
    hint: '100% free community GPU network. Register a free key at aihorde.net for faster queue priority.',
    signupUrl: 'https://aihorde.net/register',
  },
  {
    id: 'nvidia',
    name: 'NVIDIA NIM (Free Credits)',
    badge: 'NVIDIA NIM',
    color: 'text-lime-300 bg-lime-500/15 border-lime-500/35',
    keyPlaceholder: 'nvapi-... (NVIDIA Build API key)',
    defaultModel: 'black-forest-labs/flux.1-schnell',
    hint: 'Free API credits on signup at build.nvidia.com (no credit card) for FLUX.1-schnell & SD3.',
    signupUrl: 'https://build.nvidia.com/',
  },
  {
    id: 'together',
    name: 'Together.ai (Free Credits)',
    badge: 'TOGETHER',
    color: 'text-indigo-300 bg-indigo-500/15 border-indigo-500/35',
    keyPlaceholder: 'Together API key (api.together.xyz)',
    defaultModel: 'black-forest-labs/FLUX.1-schnell-Free',
    hint: 'Free starter credits on signup with FLUX.1-schnell-Free.',
    signupUrl: 'https://api.together.xyz/',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    badge: 'GEMINI',
    color: 'text-amber-300 bg-amber-500/15 border-amber-500/35',
    keyPlaceholder: 'AIzaSy... or AQ.... (Google AI Studio key)',
    defaultModel: 'gemini-nano-banana-2.1',
    hint: 'Free Tier powers house photo Vision analysis & client briefs; Paid Tier unlocks Nano Banana 3.',
    signupUrl: 'https://aistudio.google.com/apikey',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    badge: 'OPENROUTER',
    color: 'text-sky-300 bg-sky-500/15 border-sky-500/35',
    keyPlaceholder: 'sk-or-v1-... (OpenRouter API key)',
    defaultModel: 'google/gemini-2.5-flash-image-preview',
    hint: 'One key routes to Gemini Image, FLUX, GPT-Image & more at openrouter.ai.',
    signupUrl: 'https://openrouter.ai/keys',
  },
  {
    id: 'huggingface',
    name: 'Hugging Face',
    badge: 'HUGGINGFACE',
    color: 'text-yellow-300 bg-yellow-500/15 border-yellow-500/35',
    keyPlaceholder: 'hf_... (Hugging Face Access Token)',
    defaultModel: 'black-forest-labs/FLUX.1-schnell',
    hint: 'Uses Hugging Face Inference Providers (requires HF PRO or credits).',
    signupUrl: 'https://huggingface.co/settings/tokens',
  },
  {
    id: 'openai-compatible',
    name: 'Custom Router / OpenAI',
    badge: 'CUSTOM',
    color: 'text-purple-300 bg-purple-500/15 border-purple-500/35',
    keyPlaceholder: 'sk-... (Gateway / Router API key)',
    baseUrlPlaceholder: 'Base URL (e.g. https://your-router.com/v1)',
    defaultModel: 'gpt-image-1',
    hint: 'Connect OmniRoute, LiteLLM, or any OpenAI-compatible Base URL.',
    signupUrl: '',
  },
];

function getProviderMeta(id) {
  return PROVIDERS.find((p) => p.id === id) || PROVIDERS[0];
}

export default function ApiKeyPool({ settings, bots, onSettingsChanged }) {
  const [provider, setProvider] = useState('cloudflare');
  const [label, setLabel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [customModel, setCustomModel] = useState('');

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
    setTimeout(() => setToastMsg(''), 3000);
  };

  const activeProviderMeta = getProviderMeta(provider);

  const needsKey = provider !== 'pollinations' && provider !== 'aihorde';
  const needsBaseUrl = provider === 'openai-compatible' || provider === 'cloudflare';

  const handleAddKey = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (needsKey && !apiKey.trim()) return;
    setAdding(true);
    try {
      await api.addKey({
        provider,
        label: label.trim(),
        apiKey: apiKey.trim(),
        baseUrl: needsBaseUrl ? baseUrl.trim() : '',
        model: customModel.trim(),
      });
      setLabel('');
      setApiKey('');
      setBaseUrl('');
      setCustomModel('');
      await onSettingsChanged();
      showToast(`${activeProviderMeta.name} key added to unified pool.`);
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
        showToast(`Key verified: ${res.model}`);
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
      showToast('Bot routing & model settings saved.');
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
            <ShieldCheck className="w-3.5 h-3.5" /> Multi-Provider AI Router &amp; Key Pool
          </div>
          <h2 className="text-lg font-semibold text-white mt-1">
            Combine Gemini, OpenRouter, Hugging Face &amp; Custom Gateways in One Pool
          </h2>
          <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
            Add keys from multiple providers below. Assign specific keys to individual bots or
            enable Auto-Rotate — if one key or provider hits a quota limit, ArchiBot Studio
            automatically fails over to the next active provider in your pool.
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
          <span className="break-all">{errorMsg}</span>
        </div>
      )}

      {/* Add Key Form */}
      <form
        onSubmit={handleAddKey}
        className="rounded-2xl bg-[#11141C] border border-white/8 p-5 space-y-4"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#E2B86B]" />
            Add Provider Key to Pool
          </h3>
          <div className="flex items-center gap-1.5 flex-wrap">
            {PROVIDERS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProvider(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                  provider === p.id
                    ? 'bg-[#E2B86B] border-[#E2B86B] text-[#0B0D11]'
                    : 'bg-[#0A0C11] border-white/10 text-zinc-300 hover:border-white/25'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className="text-xs text-zinc-400">{activeProviderMeta.hint}</p>
          {activeProviderMeta.signupUrl && (
            <a
              href={activeProviderMeta.signupUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-[#E2B86B] hover:underline shrink-0"
            >
              Get Free Key &rarr;
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={`Label (e.g. ${activeProviderMeta.name} #1)`}
            className="sm:col-span-4 rounded-xl bg-[#0A0C11] border border-white/10 px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E2B86B]/60"
          />
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={activeProviderMeta.keyPlaceholder}
            className="sm:col-span-8 rounded-xl bg-[#0A0C11] border border-white/10 px-3.5 py-2.5 text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E2B86B]/60"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          {needsBaseUrl && (
            <div className="sm:col-span-6 relative">
              <Globe className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder={
                  activeProviderMeta.baseUrlPlaceholder || 'Base URL or Account ID'
                }
                className="w-full rounded-xl bg-[#0A0C11] border border-white/10 pl-8 pr-3.5 py-2.5 text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E2B86B]/60"
              />
            </div>
          )}
          <input
            type="text"
            value={customModel}
            onChange={(e) => setCustomModel(e.target.value)}
            placeholder={`Optional Model Override (default: ${activeProviderMeta.defaultModel})`}
            className={`${
              needsBaseUrl ? 'sm:col-span-4' : 'sm:col-span-10'
            } rounded-xl bg-[#0A0C11] border border-white/10 px-3.5 py-2.5 text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E2B86B]/60`}
          />
          <button
            type="submit"
            disabled={adding || (needsKey && !apiKey.trim())}
            className="sm:col-span-2 rounded-xl bg-[#E2B86B] hover:bg-[#ECC882] disabled:opacity-50 text-[#0B0D11] font-semibold text-xs py-2.5 px-4 transition cursor-pointer"
          >
            {adding ? 'Adding...' : 'Add Key'}
          </button>
        </div>

        <p className="text-[11px] text-zinc-500">
          For permanent keys on Render Free Tier, set env vars:{' '}
          <code className="text-zinc-400">CLOUDFLARE_ACCOUNT_ID</code> +{' '}
          <code className="text-zinc-400">CLOUDFLARE_API_TOKEN</code>,{' '}
          <code className="text-zinc-400">NVIDIA_API_KEYS</code>,{' '}
          <code className="text-zinc-400">TOGETHER_API_KEYS</code>,{' '}
          <code className="text-zinc-400">GEMINI_API_KEYS</code>, or{' '}
          <code className="text-zinc-400">OPENROUTER_API_KEYS</code>.
        </p>
      </form>

      {/* Key Pool List */}
      <section className="rounded-2xl bg-[#11141C] border border-white/8 p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#E2B86B]" />
          Configured Provider Keys ({keys.length})
        </h3>

        {keys.length === 0 ? (
          <div className="rounded-xl bg-[#0A0C11] border border-dashed border-white/10 py-10 text-center text-xs text-zinc-500">
            No keys added yet. Add a Gemini, OpenRouter, Hugging Face, or custom OpenAI-compatible key above.
          </div>
        ) : (
          <div className="space-y-2.5">
            {keys.map((k) => {
              const pMeta = getProviderMeta(k.provider);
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
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded border ${pMeta.color}`}
                      >
                        {pMeta.badge}
                      </span>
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
                      {k.model && <span className="text-zinc-300">Model: {k.model}</span>}
                      {k.baseUrl && <span className="text-zinc-400 truncate max-w-xs">{k.baseUrl}</span>}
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
            Per-Bot Key Routing &amp; Default Gemini Models
          </h3>
          <p className="text-xs text-zinc-400 mt-1">
            Pin each bot to a specific provider key (with automatic failover to the rest of the
            pool) or choose Auto-Rotate across all active keys.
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
                className="sm:w-80 rounded-lg bg-[#090B0F] border border-white/12 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E2B86B]/60"
              >
                <option value="auto">Auto-Rotate Pool (All Providers + Failover)</option>
                {keys.map((k) => (
                  <option key={k.id} value={k.id}>
                    Pin to: [{getProviderMeta(k.provider).badge}] {k.label} ({k.masked})
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/8">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Default Gemini Image Model
            </label>
            <input
              type="text"
              value={imageModel}
              onChange={(e) => setImageModel(e.target.value)}
              className="w-full rounded-xl bg-[#0A0C11] border border-white/10 px-3.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#E2B86B]/60"
            />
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
              Default Gemini Vision / Brief Model
            </label>
            <input
              type="text"
              value={visionModel}
              onChange={(e) => setVisionModel(e.target.value)}
              className="w-full rounded-xl bg-[#0A0C11] border border-white/10 px-3.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#E2B86B]/60"
            />
            <p className="text-[11px] text-zinc-500 mt-1">
              Works on Free Tier! Also powers house photo analysis when failing over to Hugging Face FLUX.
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
