import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DATA_DIR = path.join(__dirname, 'data');
export const UPLOADS_DIR = path.join(__dirname, 'uploads');
export const INPUTS_DIR = path.join(UPLOADS_DIR, 'inputs');
export const OUTPUTS_DIR = path.join(UPLOADS_DIR, 'outputs');

const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
const JOBS_FILE = path.join(DATA_DIR, 'jobs.json');

export function ensureDirectories() {
  for (const dir of [DATA_DIR, UPLOADS_DIR, INPUTS_DIR, OUTPUTS_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

const DEFAULT_CONFIG = {
  keys: [],
  routing: {
    'modern-redesign': 'auto',
    'floor-plan': 'auto',
    'interior-staging': 'auto',
  },
  models: {
    imageModel: process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-2.1',
    visionModel: process.env.GEMINI_VISION_MODEL || 'gemini-3.5-flash-lite',
    fallbackImageModels: [
      'gemini-nano-banana-2.1',
      'gemini-3.1-flash-image',
      'gemini-nano-banana-3',
      'gemini-3.1-flash-lite-image',
      'gemini-2.5-flash-image',
    ],
  },
};

export function loadConfig() {
  ensureDirectories();
  let config = structuredClone(DEFAULT_CONFIG);

  if (fs.existsSync(CONFIG_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
      config = {
        ...DEFAULT_CONFIG,
        ...parsed,
        routing: { ...DEFAULT_CONFIG.routing, ...(parsed.routing || {}) },
        models: { ...DEFAULT_CONFIG.models, ...(parsed.models || {}) },
        keys: Array.isArray(parsed.keys) ? parsed.keys : [],
      };
    } catch {
      // Keep default if corrupt
    }
  }

  // Merge any env keys that are not yet stored
  const envSources = [
    {
      provider: 'gemini',
      prefix: 'Env Gemini Key',
      raw: [process.env.GEMINI_API_KEYS || '', process.env.GEMINI_API_KEY || ''].join(','),
    },
    {
      provider: 'openrouter',
      prefix: 'Env OpenRouter Key',
      raw: [process.env.OPENROUTER_API_KEYS || '', process.env.OPENROUTER_API_KEY || ''].join(','),
    },
    {
      provider: 'huggingface',
      prefix: 'Env HuggingFace Key',
      raw: [process.env.HF_API_KEYS || '', process.env.HF_TOKEN || ''].join(','),
    },
    {
      provider: 'together',
      prefix: 'Env Together Key',
      raw: [process.env.TOGETHER_API_KEYS || '', process.env.TOGETHER_API_KEY || ''].join(','),
    },
    {
      provider: 'nvidia',
      prefix: 'Env NVIDIA NIM Key',
      raw: [process.env.NVIDIA_API_KEYS || '', process.env.NVIDIA_API_KEY || ''].join(','),
    },
    {
      provider: 'aihorde',
      prefix: 'Env AI Horde Key',
      raw: [process.env.AIHORDE_API_KEYS || '', process.env.AIHORDE_API_KEY || ''].join(','),
    },
  ];

  let changed = false;
  for (const src of envSources) {
    const keysList = src.raw
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    keysList.forEach((rawKey, idx) => {
      if (!config.keys.some((k) => k.apiKey === rawKey)) {
        config.keys.push({
          id: uuidv4(),
          label: `${src.prefix} ${idx + 1}`,
          provider: src.provider,
          baseUrl: '',
          model: '',
          apiKey: rawKey,
          enabled: true,
          source: 'env',
          usageCount: 0,
          errorCount: 0,
          lastUsedAt: null,
          lastError: null,
          status: 'untested',
          createdAt: new Date().toISOString(),
        });
        changed = true;
      }
    });
  }

  // Ensure legacy keys have provider field
  for (const k of config.keys) {
    if (!k.provider) {
      k.provider = 'gemini';
      changed = true;
    }
  }

  // Merge Cloudflare Workers AI from env if present
  if (process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID) {
    const cfToken = process.env.CLOUDFLARE_API_TOKEN.trim();
    const cfAccount = process.env.CLOUDFLARE_ACCOUNT_ID.trim();
    if (!config.keys.some((k) => k.provider === 'cloudflare' && k.apiKey === cfToken)) {
      config.keys.push({
        id: uuidv4(),
        label: 'Env Cloudflare Workers AI',
        provider: 'cloudflare',
        baseUrl: cfAccount,
        model: '@cf/black-forest-labs/flux-1-schnell',
        apiKey: cfToken,
        enabled: true,
        source: 'env',
        usageCount: 0,
        errorCount: 0,
        lastUsedAt: null,
        lastError: null,
        status: 'untested',
        createdAt: new Date().toISOString(),
      });
      changed = true;
    }
  }

  // Always include built-in 100% Free Pollinations FLUX + AI Horde Community GPU fallbacks
  if (!config.keys.some((k) => k.provider === 'pollinations')) {
    config.keys.push({
      id: 'builtin-pollinations-free',
      label: 'Pollinations FLUX (100% Free)',
      provider: 'pollinations',
      baseUrl: 'https://image.pollinations.ai',
      model: 'flux',
      apiKey: 'free-public-endpoint',
      enabled: true,
      source: 'builtin',
      usageCount: 0,
      errorCount: 0,
      lastUsedAt: null,
      lastError: null,
      status: 'healthy',
      createdAt: new Date().toISOString(),
    });
    changed = true;
  }

  if (!config.keys.some((k) => k.provider === 'aihorde')) {
    config.keys.push({
      id: 'builtin-aihorde-free',
      label: 'AI Horde Community GPU (100% Free)',
      provider: 'aihorde',
      baseUrl: 'https://stablehorde.net',
      model: 'Deliberate',
      apiKey: '0000000000',
      enabled: true,
      source: 'builtin',
      usageCount: 0,
      errorCount: 0,
      lastUsedAt: null,
      lastError: null,
      status: 'healthy',
      createdAt: new Date().toISOString(),
    });
    changed = true;
  }

  if (changed || !fs.existsSync(CONFIG_FILE)) {
    saveConfig(config);
  }
  return config;
}

export function saveConfig(config) {
  ensureDirectories();
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
}

export function maskApiKey(apiKey) {
  if (!apiKey || apiKey.length < 10) return '••••••••';
  return `${apiKey.slice(0, 6)}••••••${apiKey.slice(-4)}`;
}

export function loadJobs() {
  ensureDirectories();
  if (!fs.existsSync(JOBS_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(JOBS_FILE, 'utf-8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveJobs(jobs) {
  ensureDirectories();
  // Keep latest 100 jobs
  const trimmed = jobs.slice(0, 100);
  fs.writeFileSync(JOBS_FILE, JSON.stringify(trimmed, null, 2), 'utf-8');
}
