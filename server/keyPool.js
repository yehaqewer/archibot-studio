import { GoogleGenAI } from '@google/genai';
import { loadConfig, saveConfig, maskApiKey } from './storage.js';

let roundRobinIndex = 0;

export function createGenAIClient(apiKey) {
  return new GoogleGenAI({ apiKey });
}

/**
 * Returns an ordered list of candidate API key records for a given bot.
 * If the bot is pinned to a specific key, that key is tried first, followed by
 * other enabled keys (across all providers) as automatic failover backups.
 */
function getOrderedCandidateKeys(config, botId) {
  const enabledKeys = config.keys.filter((k) => k.enabled && k.apiKey);
  if (enabledKeys.length === 0) return [];

  const assignedKeyId = config.routing?.[botId];
  if (assignedKeyId && assignedKeyId !== 'auto') {
    const pinned = enabledKeys.find((k) => k.id === assignedKeyId);
    if (pinned) {
      const others = enabledKeys.filter((k) => k.id !== assignedKeyId);
      return [pinned, ...others];
    }
  }

  // Round-robin rotation across enabled keys
  const start = roundRobinIndex % enabledKeys.length;
  roundRobinIndex = (roundRobinIndex + 1) % enabledKeys.length;
  return [...enabledKeys.slice(start), ...enabledKeys.slice(0, start)];
}

/**
 * Execute a bot operation using the multi-provider key pool with automatic failover.
 * `operation` receives ({ ai, keyRecord, provider, config }) and should return a result.
 */
export async function executeWithKeyPool(botId, operation) {
  const config = loadConfig();
  const candidates = getOrderedCandidateKeys(config, botId);

  if (candidates.length === 0) {
    throw new Error(
      'No active API keys configured. Open "API Key Pool" in the sidebar to add Gemini, OpenRouter, Hugging Face, or custom OpenAI-compatible keys.'
    );
  }

  const errors = [];

  for (let i = 0; i < candidates.length; i++) {
    const keyRecord = candidates[i];
    const provider = keyRecord.provider || 'gemini';
    const ai = provider === 'gemini' ? createGenAIClient(keyRecord.apiKey) : null;

    try {
      const result = await operation({ ai, keyRecord, provider, config });

      // Update key telemetry
      const freshConfig = loadConfig();
      const target = freshConfig.keys.find((k) => k.id === keyRecord.id);
      if (target) {
        target.usageCount = (target.usageCount || 0) + 1;
        target.lastUsedAt = new Date().toISOString();
        target.status = 'healthy';
        target.lastError = null;
        saveConfig(freshConfig);
      }

      return {
        result,
        usedKey: {
          id: keyRecord.id,
          label: keyRecord.label,
          provider,
          masked: maskApiKey(keyRecord.apiKey),
          failoverAttempts: i,
        },
      };
    } catch (err) {
      const msg = err?.message || String(err);
      errors.push(`[${keyRecord.label} (${provider})]: ${msg}`);

      // Record error on this key
      const freshConfig = loadConfig();
      const target = freshConfig.keys.find((k) => k.id === keyRecord.id);
      if (target) {
        target.errorCount = (target.errorCount || 0) + 1;
        target.lastError = msg.slice(0, 200);
        target.status = /429|quota|exhausted|rate|credit|limit/i.test(msg)
          ? 'rate_limited'
          : 'error';
        saveConfig(freshConfig);
      }
      // Automatically continue to next key/provider in pool
    }
  }

  throw new Error(
    `All ${candidates.length} API key(s) in the pool failed.\n${errors.join('\n')}`
  );
}

/**
 * Test a single API key using the appropriate endpoint for its provider.
 */
export async function testSingleApiKey(keyId) {
  const config = loadConfig();
  const keyRecord = config.keys.find((k) => k.id === keyId);
  if (!keyRecord) {
    throw new Error('API key not found.');
  }

  const provider = keyRecord.provider || 'gemini';

  try {
    let infoLabel = '';

    if (provider === 'gemini') {
      const ai = createGenAIClient(keyRecord.apiKey);
      const model = config.models?.visionModel || 'gemini-3.5-flash-lite';
      const res = await ai.models.generateContent({
        model,
        contents: 'Reply with OK in one word.',
      });
      infoLabel = `${model} (${res.text?.trim() || 'OK'})`;
    } else if (provider === 'openrouter') {
      const res = await fetch('https://openrouter.ai/api/v1/auth/key', {
        headers: { Authorization: `Bearer ${keyRecord.apiKey}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || `OpenRouter HTTP ${res.status}`);
      }
      infoLabel = `OpenRouter (${data.data?.label || 'Authenticated'})`;
    } else if (provider === 'huggingface') {
      const res = await fetch('https://huggingface.co/api/whoami-v2', {
        headers: { Authorization: `Bearer ${keyRecord.apiKey}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Hugging Face HTTP ${res.status}`);
      }
      infoLabel = `Hugging Face (@${data.name || 'verified'})`;
    } else if (provider === 'pollinations') {
      const res = await fetch(
        'https://image.pollinations.ai/prompt/minimalist%20house?width=256&height=256&nologo=true'
      );
      if (!res.ok && res.status !== 402 && res.status !== 429) {
        throw new Error(`Pollinations HTTP ${res.status}`);
      }
      infoLabel = `Pollinations Free (${keyRecord.model || 'flux'})`;
    } else if (provider === 'cloudflare') {
      const accountId = (keyRecord.baseUrl || '').trim();
      if (!accountId) throw new Error('Cloudflare Account ID is required.');
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/models/search?per_page=1`,
        { headers: { Authorization: `Bearer ${keyRecord.apiKey}` } }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data.errors?.[0]?.message || `Cloudflare HTTP ${res.status}`);
      }
      infoLabel = `Cloudflare Workers AI (10k free neurons/day)`;
    } else if (provider === 'aihorde') {
      const res = await fetch('https://stablehorde.net/api/v2/find_user', {
        headers: { apikey: keyRecord.apiKey || '0000000000' },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `AI Horde HTTP ${res.status}`);
      infoLabel = `AI Horde (${data.username || 'Anonymous Free'})`;
    } else if (provider === 'together') {
      const res = await fetch('https://api.together.xyz/v1/models', {
        headers: { Authorization: `Bearer ${keyRecord.apiKey}` },
      });
      if (!res.ok) throw new Error(`Together.ai HTTP ${res.status}`);
      infoLabel = `Together.ai (${keyRecord.model || 'FLUX.1-schnell-Free'})`;
    } else if (provider === 'nvidia') {
      if (!keyRecord.apiKey.startsWith('nvapi-')) {
        throw new Error('NVIDIA NIM API keys typically start with nvapi-');
      }
      infoLabel = `NVIDIA NIM (${keyRecord.model || 'flux.1-schnell'})`;
    } else if (provider === 'openai-compatible') {
      const base = (keyRecord.baseUrl || '').replace(/\/+$/, '');
      if (!base) throw new Error('Custom OpenAI-compatible key requires a Base URL.');
      const res = await fetch(`${base}/models`, {
        headers: { Authorization: `Bearer ${keyRecord.apiKey}` },
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status}: ${text.slice(0, 140)}`);
      }
      infoLabel = `Custom Gateway (${base})`;
    } else {
      throw new Error(`Unsupported provider: ${provider}`);
    }

    keyRecord.status = 'healthy';
    keyRecord.lastError = null;
    keyRecord.lastUsedAt = new Date().toISOString();
    saveConfig(config);

    return { ok: true, model: infoLabel };
  } catch (err) {
    const msg = err?.message || String(err);
    keyRecord.status = /429|quota|exhausted|rate|credit|limit/i.test(msg)
      ? 'rate_limited'
      : 'error';
    keyRecord.lastError = msg.slice(0, 200);
    saveConfig(config);
    return { ok: false, error: msg };
  }
}
