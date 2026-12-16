import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

import {
  ensureDirectories,
  INPUTS_DIR,
  UPLOADS_DIR,
  loadConfig,
  saveConfig,
  maskApiKey,
  loadJobs,
  saveJobs,
} from './storage.js';
import { testSingleApiKey } from './keyPool.js';
import { BOT_DEFINITIONS, getBotById, runBotJob } from './bots.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

ensureDirectories();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// --- Optional Studio Password Protection (active when STUDIO_PASSWORD is set) ---
const STUDIO_PASSWORD = (process.env.STUDIO_PASSWORD || '').trim();
const validSessionTokens = new Set();

function parseCookieToken(req) {
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|;\s*)studio_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

function isRequestAuthenticated(req) {
  if (!STUDIO_PASSWORD) return true;
  const headerToken = req.headers['x-studio-token'] || '';
  const cookieToken = parseCookieToken(req);
  return validSessionTokens.has(headerToken) || validSessionTokens.has(cookieToken);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/auth/status', (req, res) => {
  res.json({
    protected: Boolean(STUDIO_PASSWORD),
    authenticated: isRequestAuthenticated(req),
  });
});

app.post('/api/auth/login', (req, res) => {
  if (!STUDIO_PASSWORD) {
    return res.json({ ok: true, token: 'open' });
  }
  const password = String(req.body?.password || '');
  if (password !== STUDIO_PASSWORD) {
    return res.status(401).json({ error: 'Incorrect Studio password.' });
  }
  const token = uuidv4() + '-' + uuidv4();
  validSessionTokens.add(token);
  res.setHeader(
    'Set-Cookie',
    `studio_token=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`
  );
  res.json({ ok: true, token });
});

app.post('/api/auth/logout', (req, res) => {
  const headerToken = req.headers['x-studio-token'] || '';
  const cookieToken = parseCookieToken(req);
  validSessionTokens.delete(headerToken);
  validSessionTokens.delete(cookieToken);
  res.setHeader('Set-Cookie', 'studio_token=; Path=/; HttpOnly; Max-Age=0');
  res.json({ ok: true });
});

function requireStudioAuth(req, res, next) {
  if (isRequestAuthenticated(req)) return next();
  return res.status(401).json({ error: 'Authentication required.' });
}

app.use('/uploads', requireStudioAuth, express.static(UPLOADS_DIR));
app.use('/api', (req, res, next) => {
  if (req.path === '/health' || req.path.startsWith('/auth/')) return next();
  return requireStudioAuth(req, res, next);
});

// Multer storage for client raw house images
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, INPUTS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `${Date.now()}-${uuidv4().slice(0, 8)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (JPG, PNG, WEBP) are supported.'));
    }
  },
});

// In-memory cache synchronized with disk
let jobsCache = loadJobs();

function updateJob(jobId, patch) {
  const idx = jobsCache.findIndex((j) => j.id === jobId);
  if (idx !== -1) {
    jobsCache[idx] = { ...jobsCache[idx], ...patch };
    saveJobs(jobsCache);
  }
}

// --- Bot Metadata ---
app.get('/api/bots', (_req, res) => {
  res.json({ bots: BOT_DEFINITIONS });
});

// --- Settings & Multi-Gemini API Key Pool ---
app.get('/api/settings', (_req, res) => {
  const config = loadConfig();
  res.json({
    keys: config.keys.map((k) => ({
      id: k.id,
      label: k.label,
      provider: k.provider || 'gemini',
      baseUrl: k.baseUrl || '',
      model: k.model || '',
      masked: maskApiKey(k.apiKey),
      enabled: k.enabled,
      source: k.source || 'ui',
      usageCount: k.usageCount || 0,
      errorCount: k.errorCount || 0,
      lastUsedAt: k.lastUsedAt,
      lastError: k.lastError,
      status: k.status || 'untested',
      createdAt: k.createdAt,
    })),
    routing: config.routing,
    models: config.models,
  });
});

app.post('/api/keys', (req, res) => {
  const { label, apiKey, provider, baseUrl, model } = req.body || {};
  const trimmedKey = String(apiKey || '').trim();
  const validProviders = [
    'gemini',
    'pollinations',
    'cloudflare',
    'aihorde',
    'together',
    'nvidia',
    'openrouter',
    'huggingface',
    'openai-compatible',
  ];
  const normalizedProvider = validProviders.includes(provider) ? provider : 'gemini';

  const finalKey =
    normalizedProvider === 'pollinations' && !trimmedKey
      ? 'free-public-endpoint'
      : normalizedProvider === 'aihorde' && !trimmedKey
        ? '0000000000'
        : trimmedKey;

  if (!finalKey || finalKey.length < 6) {
    return res.status(400).json({ error: 'Please enter a valid API key / token.' });
  }

  const trimmedBaseUrl = String(baseUrl || '').trim();
  if (normalizedProvider === 'openai-compatible' && !trimmedBaseUrl) {
    return res
      .status(400)
      .json({ error: 'Base URL is required for Custom OpenAI-Compatible providers (e.g. https://api.openai.com/v1).' });
  }
  if (normalizedProvider === 'cloudflare' && !trimmedBaseUrl) {
    return res
      .status(400)
      .json({ error: 'Cloudflare Account ID is required for Cloudflare Workers AI.' });
  }

  const config = loadConfig();
  if (
    config.keys.some(
      (k) => k.apiKey === finalKey && (k.provider || 'gemini') === normalizedProvider
    )
  ) {
    return res.status(409).json({ error: 'This API key is already in your pool.' });
  }

  const labelMap = {
    gemini: 'Gemini Key',
    pollinations: 'Pollinations FLUX (Free)',
    cloudflare: 'Cloudflare Workers AI',
    aihorde: 'AI Horde Community GPU',
    together: 'Together.ai FLUX',
    nvidia: 'NVIDIA NIM',
    openrouter: 'OpenRouter Key',
    huggingface: 'Hugging Face Token',
    'openai-compatible': 'Custom Gateway',
  };

  const newKey = {
    id: uuidv4(),
    label: String(label || '').trim() || `${labelMap[normalizedProvider] || 'API Key'} ${config.keys.length + 1}`,
    provider: normalizedProvider,
    baseUrl: trimmedBaseUrl,
    model: String(model || '').trim(),
    apiKey: finalKey,
    enabled: true,
    source: 'ui',
    usageCount: 0,
    errorCount: 0,
    lastUsedAt: null,
    lastError: null,
    status: 'untested',
    createdAt: new Date().toISOString(),
  };

  config.keys.push(newKey);
  saveConfig(config);

  res.status(201).json({
    key: {
      ...newKey,
      apiKey: undefined,
      masked: maskApiKey(newKey.apiKey),
    },
  });
});

app.patch('/api/keys/:id', (req, res) => {
  const config = loadConfig();
  const key = config.keys.find((k) => k.id === req.params.id);
  if (!key) return res.status(404).json({ error: 'Key not found.' });

  if (typeof req.body.enabled === 'boolean') key.enabled = req.body.enabled;
  if (typeof req.body.label === 'string' && req.body.label.trim()) {
    key.label = req.body.label.trim();
  }
  saveConfig(config);
  res.json({ ok: true });
});

app.delete('/api/keys/:id', (req, res) => {
  const config = loadConfig();
  const before = config.keys.length;
  config.keys = config.keys.filter((k) => k.id !== req.params.id);
  if (config.keys.length === before) {
    return res.status(404).json({ error: 'Key not found.' });
  }

  // Reset any bot routing that pointed to the deleted key
  for (const botId of Object.keys(config.routing || {})) {
    if (config.routing[botId] === req.params.id) {
      config.routing[botId] = 'auto';
    }
  }

  saveConfig(config);
  res.json({ ok: true });
});

app.post('/api/keys/:id/test', async (req, res) => {
  try {
    const result = await testSingleApiKey(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.put('/api/settings/routing', (req, res) => {
  const { routing, models } = req.body || {};
  const config = loadConfig();
  if (routing && typeof routing === 'object') {
    config.routing = { ...config.routing, ...routing };
  }
  if (models && typeof models === 'object') {
    config.models = {
      ...config.models,
      imageModel: String(models.imageModel || config.models.imageModel).trim(),
      visionModel: String(models.visionModel || config.models.visionModel).trim(),
    };
  }
  saveConfig(config);
  res.json({ ok: true, routing: config.routing, models: config.models });
});

// --- Automation Jobs & Multi-Bot Pipeline ---
app.get('/api/jobs', (_req, res) => {
  res.json({ jobs: jobsCache });
});

app.post('/api/jobs/run', upload.single('image'), (req, res) => {
  try {
    const clientName = String(req.body.clientName || '').trim() || 'Untitled Client Project';
    const rawBots = req.body.bots ? JSON.parse(req.body.bots) : [];
    const optionsByBot = req.body.optionsByBot ? JSON.parse(req.body.optionsByBot) : {};

    if (!Array.isArray(rawBots) || rawBots.length === 0) {
      return res.status(400).json({ error: 'Select at least one bot to run.' });
    }

    const inputFile = req.file;
    const inputUrl = inputFile ? `/uploads/inputs/${inputFile.filename}` : null;
    const batchId = uuidv4().slice(0, 8);

    const createdJobs = [];

    for (const botId of rawBots) {
      const bot = getBotById(botId);
      if (!bot) continue;

      if (bot.requiresImage && !inputFile) {
        return res
          .status(400)
          .json({ error: `${bot.name} requires an uploaded raw house/room image.` });
      }

      const job = {
        id: uuidv4(),
        batchId,
        clientName,
        botId,
        botName: bot.name,
        status: 'running',
        progressText: 'Queued in automation pipeline...',
        inputUrl,
        outputUrl: null,
        summary: null,
        options: optionsByBot[botId] || {},
        usedModel: null,
        usedKey: null,
        error: null,
        createdAt: new Date().toISOString(),
        completedAt: null,
      };

      jobsCache.unshift(job);
      createdJobs.push(job);
    }

    saveJobs(jobsCache);

    // Execute all dispatched bots in parallel asynchronously!
    for (const job of createdJobs) {
      runBotJob({
        jobId: job.id,
        botId: job.botId,
        inputFilePath: inputFile?.path || null,
        inputMimeType: inputFile?.mimetype || null,
        options: job.options,
        onProgress: (text) => updateJob(job.id, { progressText: text }),
      })
        .then((result) => {
          updateJob(job.id, {
            status: 'completed',
            progressText: 'Completed',
            outputUrl: result.outputUrl,
            summary: result.summary,
            usedModel: result.usedModel,
            usedKey: result.usedKey,
            completedAt: new Date().toISOString(),
          });
        })
        .catch((err) => {
          updateJob(job.id, {
            status: 'failed',
            progressText: 'Failed',
            error: err?.message || 'Unknown error during bot execution.',
            completedAt: new Date().toISOString(),
          });
        });
    }

    res.status(202).json({ jobs: createdJobs });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/jobs/:id', (req, res) => {
  jobsCache = jobsCache.filter((j) => j.id !== req.params.id);
  saveJobs(jobsCache);
  res.json({ ok: true });
});

// Serve built frontend in production
const DIST_DIR = path.join(__dirname, '..', 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`ArchiBot Studio API running at http://localhost:${PORT}`);
});
