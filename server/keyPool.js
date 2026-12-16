import { GoogleGenAI } from '@google/genai';
import { loadConfig, saveConfig, maskApiKey } from './storage.js';

let roundRobinIndex = 0;

/**
 * Returns an ordered list of candidate API key records for a given bot.
 * If the bot is pinned to a specific key, that key is tried first, followed by
 * other enabled keys as automatic failover backups.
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

function createGenAIClient(apiKey) {
  // Vertex AI Express Mode API keys start with "AQ."
  if (apiKey && apiKey.startsWith('AQ.')) {
    return new GoogleGenAI({ vertexai: true, apiKey });
  }
  return new GoogleGenAI({ apiKey });
}

/**
 * Execute a Gemini operation using the multi-key pool with automatic failover.
 * `operation` receives ({ ai, keyRecord, config }) and should return a result.
 */
export async function executeWithKeyPool(botId, operation) {
  const config = loadConfig();
  const candidates = getOrderedCandidateKeys(config, botId);

  if (candidates.length === 0) {
    throw new Error(
      'No active Gemini API keys configured. Open "API Key Pool" in the sidebar to add one or more Gemini API keys.'
    );
  }

  const errors = [];

  for (let i = 0; i < candidates.length; i++) {
    const keyRecord = candidates[i];
    const ai = createGenAIClient(keyRecord.apiKey);

    try {
      const result = await operation({ ai, keyRecord, config });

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
          masked: maskApiKey(keyRecord.apiKey),
          failoverAttempts: i,
        },
      };
    } catch (err) {
      const msg = err?.message || String(err);
      errors.push(`[${keyRecord.label}]: ${msg}`);

      // Record error on this key
      const freshConfig = loadConfig();
      const target = freshConfig.keys.find((k) => k.id === keyRecord.id);
      if (target) {
        target.errorCount = (target.errorCount || 0) + 1;
        target.lastError = msg.slice(0, 180);
        target.status = /429|quota|exhausted|rate/i.test(msg)
          ? 'rate_limited'
          : 'error';
        saveConfig(freshConfig);
      }

      // Continue to next key in pool on failover
    }
  }

  throw new Error(
    `All ${candidates.length} Gemini API key(s) failed.\n${errors.join('\n')}`
  );
}

/**
 * Test a single Gemini API key by running a minimal lightweight prompt.
 */
export async function testSingleApiKey(keyId) {
  const config = loadConfig();
  const keyRecord = config.keys.find((k) => k.id === keyId);
  if (!keyRecord) {
    throw new Error('API key not found.');
  }

  const ai = createGenAIClient(keyRecord.apiKey);
  const model = config.models?.visionModel || 'gemini-2.5-flash';

  try {
    const res = await ai.models.generateContent({
      model,
      contents: 'Reply with OK in one word.',
    });
    const text = res.text?.trim() || 'OK';

    keyRecord.status = 'healthy';
    keyRecord.lastError = null;
    keyRecord.lastUsedAt = new Date().toISOString();
    saveConfig(config);

    return { ok: true, model, reply: text };
  } catch (err) {
    const msg = err?.message || String(err);
    keyRecord.status = /429|quota|exhausted|rate/i.test(msg)
      ? 'rate_limited'
      : 'error';
    keyRecord.lastError = msg.slice(0, 180);
    saveConfig(config);
    return { ok: false, error: msg };
  }
}
