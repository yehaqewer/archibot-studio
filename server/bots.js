import fs from 'fs';
import path from 'path';
import { executeWithKeyPool } from './keyPool.js';
import { OUTPUTS_DIR } from './storage.js';

export const BOT_DEFINITIONS = [
  {
    id: 'modern-redesign',
    name: 'Modern Redesign Bot',
    shortName: 'Redesign Bot',
    tagline: 'Transforms raw client house photos into modern architectural renders',
    badge: 'Exterior & Facade',
    accent: '#E2B86B',
    requiresImage: true,
    presets: {
      styles: [
        'Modern Minimalist',
        'Contemporary Luxury',
        'Tropical Modern',
        'Japandi Warm Wood',
        'Scandinavian Clean',
        'Industrial Glass & Steel',
      ],
      intensities: [
        { id: 'subtle', label: 'Subtle Facade Refresh' },
        { id: 'overhaul', label: 'Full Modern Overhaul' },
        { id: 'dramatic', label: 'Dramatic Luxury Rebuild' },
      ],
      timesOfDay: [
        'Golden Hour Sunset',
        'Crisp Bright Daylight',
        'Architectural Dusk (Warm Interior Glow)',
      ],
    },
  },
  {
    id: 'floor-plan',
    name: 'Floor Plan & Layout Bot',
    shortName: 'Layout Bot',
    tagline: 'Generates clean 2D architectural floor plans & room schedules',
    badge: '2D Blueprint & Zones',
    accent: '#63B3ED',
    requiresImage: false,
    presets: {
      planStyles: [
        'Colored Presentation Floor Plan',
        'Classic Architectural Blueprint (CAD)',
        'Minimalist Black & White Plan',
        'Isometric 3D Cutaway Layout',
      ],
      floors: ['1-Story Bungalow', '2-Story Residence', 'Split-Level'],
      bedrooms: ['2 Bedrooms', '3 Bedrooms', '4 Bedrooms', '5+ Bedrooms'],
    },
  },
  {
    id: 'interior-staging',
    name: 'Interior Staging & Lighting Bot',
    shortName: 'Staging Bot',
    tagline: 'Furnishes raw or empty rooms with designer decor & realistic lighting',
    badge: 'Interior & Lighting',
    accent: '#A78BFA',
    requiresImage: true,
    presets: {
      roomTypes: [
        'Living Room',
        'Kitchen & Island',
        'Master Bedroom',
        'Dining Area',
        'Home Office',
        'Outdoor Patio / Lounge',
      ],
      styles: [
        'Modern Organic Warmth',
        'Contemporary Luxury',
        'Japandi Minimalist',
        'Soft Scandinavian',
        'Mid-Century Modern',
      ],
      lightingMoods: [
        'Warm Afternoon Sunbeams',
        'Evening Recessed & Cove Glow',
        'Bright Airy Natural Daylight',
      ],
    },
  },
];

export function getBotById(botId) {
  return BOT_DEFINITIONS.find((b) => b.id === botId);
}

function buildBotPrompt(botId, options = {}, hasImage = false) {
  const notes = options.notes?.trim()
    ? `\nAdditional client instructions: ${options.notes.trim()}`
    : '';

  if (botId === 'modern-redesign') {
    const style = options.style || 'Modern Minimalist';
    const intensity = options.intensity || 'overhaul';
    const timeOfDay = options.timeOfDay || 'Golden Hour Sunset';

    const intensityDesc =
      intensity === 'subtle'
        ? 'Preserve the exact existing structure, roofline, window positions, and camera angle, upgrading only paint, cladding, trim, landscaping, driveway, and lighting.'
        : intensity === 'dramatic'
          ? 'Reimagine the house from the same camera perspective and lot footprint into a flagship luxury modern architectural showcase with expansive floor-to-ceiling glazing, cantilevered elements, warm wood soffits, stone accents, and designer landscaping.'
          : 'Keep the overall house proportions, lot footprint, and camera perspective recognizable while modernizing the facade with clean architectural lines, contemporary siding/stucco, black-framed glass windows, warm cedar accents, sleek entryway, and manicured landscaping.';

    return `You are an elite residential architect and architectural visualization artist.
Redesign the uploaded raw house photograph into a photorealistic ${style} home.
${intensityDesc}
Lighting & atmosphere: ${timeOfDay}, shot on a full-frame 24mm architectural lens, ultra-realistic textures, natural shadows, crisp sky, Magazine-grade architectural photography.
Do NOT add text, watermarks, or labels onto the image.${notes}

After generating the image, also provide a concise bullet-point Designer Summary covering:
1. Key Facade & Structural Upgrades
2. Recommended Exterior Materials & Color Palette
3. Lighting & Landscaping Enhancements`;
  }

  if (botId === 'floor-plan') {
    const planStyle = options.planStyles || options.planStyle || 'Colored Presentation Floor Plan';
    const floors = options.floors || '1-Story Bungalow';
    const bedrooms = options.bedrooms || '3 Bedrooms';
    const area = options.area ? `Approximate target area: ${options.area}.` : '';

    const imageRef = hasImage
      ? 'Carefully inspect the uploaded house photo to infer its architectural footprint, entry orientation, window placements, and massing, and create a cohesive floor plan that matches this house.'
      : 'Design an efficient, modern residential layout from scratch based on the specifications below.';

    return `You are a licensed residential architect specializing in functional, modern house layouts.
${imageRef}
Generate a high-clarity top-down architectural floor plan image in the style of: ${planStyle}.
Specifications: ${floors}, ${bedrooms}. ${area}
Requirements for the generated floor plan image:
- Crisp orthogonal walls with clear wall thickness, door swings, window openings, and clean room proportions
- Logical zoning separating public living/kitchen/dining areas from private bedroom suites
- Clear, legible English room labels (e.g. Living Room, Kitchen, Master Suite, Bath, Garage/Entry)
- Realistic furniture layout silhouettes showing scale and circulation
- Clean architectural presentation background with neat margins${notes}

In addition to the floor plan image, provide a structured Room-by-Room Schedule & Layout Breakdown with:
1. Estimated room dimensions & approximate total floor area
2. Public vs. Private zoning strategy
3. Circulation & natural light notes`;
  }

  if (botId === 'interior-staging') {
    const roomType = options.roomType || 'Living Room';
    const style = options.style || 'Modern Organic Warmth';
    const lightingMood = options.lightingMood || 'Warm Afternoon Sunbeams';

    return `You are a luxury interior designer and architectural lighting specialist.
Transform the uploaded raw/empty/outdated room photo into a fully staged, magazine-ready ${roomType} in ${style} style.
CRITICAL: Preserve the exact room architecture, wall geometry, ceiling height, flooring perspective, and window/door locations from the original photo.
Stage the space with cohesive designer furniture, layered textiles, area rug, tasteful artwork, indoor greenery, and uncluttered proportions.
Lighting setup: ${lightingMood} with realistic shadows, soft indirect bounce light, and warm accent fixtures.
Photorealistic 8K interior photography, no watermarks or text on the image.${notes}

Also provide a concise Interior Staging & Lighting Brief covering:
1. Furniture & Spatial Arrangement
2. Materials, Textiles & Color Palette
3. Lighting Fixtures & Color Temperature Recommendations`;
  }

  throw new Error(`Unknown bot ID: ${botId}`);
}

function isModelNotFoundError(err) {
  const msg = (err?.message || String(err)).toLowerCase();
  return (
    msg.includes('not found') ||
    msg.includes('404') ||
    msg.includes('not supported for generatecontent') ||
    msg.includes('invalid model') ||
    msg.includes('modality')
  );
}

function extractDataUriParts(dataUri) {
  const match = String(dataUri || '').match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mime: match[1], base64: match[2] };
}

async function fetchImageUrlToBase64(url) {
  if (url.startsWith('data:')) {
    const parsed = extractDataUriParts(url);
    if (parsed) return parsed;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch generated image URL (${res.status})`);
  const mime = res.headers.get('content-type') || 'image/png';
  const buf = Buffer.from(await res.arrayBuffer());
  return { mime, base64: buf.toString('base64') };
}

async function runOpenAICompatibleOrOpenRouter({
  baseUrl,
  apiKey,
  model,
  prompt,
  inputBase64,
  inputMimeType,
  extraHeaders = {},
}) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const contentParts = [{ type: 'text', text: prompt }];
  if (inputBase64) {
    contentParts.unshift({
      type: 'image_url',
      image_url: { url: `data:${inputMimeType || 'image/jpeg'};base64,${inputBase64}` },
    });
  }

  // 1) Try multimodal /chat/completions first (works with OpenRouter & multimodal gateways)
  const chatRes = await fetch(`${cleanBase}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      modalities: ['image', 'text'],
      messages: [{ role: 'user', content: contentParts }],
    }),
  });

  if (chatRes.ok) {
    const data = await chatRes.json();
    const msg = data.choices?.[0]?.message || {};
    let imageBase64 = null;
    let imageMime = 'image/png';
    let summaryText = '';

    // OpenRouter format: message.images = [{ type: 'image_url', image_url: { url: 'data:...' } }]
    if (Array.isArray(msg.images) && msg.images.length > 0) {
      const imgUrl = msg.images[0]?.image_url?.url || msg.images[0]?.url;
      if (imgUrl) {
        const parsed = await fetchImageUrlToBase64(imgUrl);
        imageBase64 = parsed.base64;
        imageMime = parsed.mime;
      }
    }

    if (typeof msg.content === 'string') {
      summaryText = msg.content.trim();
      // Some gateways embed a markdown image data URI or URL in content
      if (!imageBase64) {
        const dataMatch = msg.content.match(/data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=]+/);
        if (dataMatch) {
          const parsed = extractDataUriParts(dataMatch[0]);
          if (parsed) {
            imageBase64 = parsed.base64;
            imageMime = parsed.mime;
            summaryText = summaryText.replace(dataMatch[0], '').trim();
          }
        }
      }
    } else if (Array.isArray(msg.content)) {
      const texts = [];
      for (const part of msg.content) {
        if (part.type === 'text' && part.text) texts.push(part.text);
        if (!imageBase64 && part.type === 'image_url' && part.image_url?.url) {
          const parsed = await fetchImageUrlToBase64(part.image_url.url);
          imageBase64 = parsed.base64;
          imageMime = parsed.mime;
        }
      }
      summaryText = texts.join('\n').trim();
    }

    if (imageBase64) {
      return {
        imageBase64,
        imageMime,
        summaryText: summaryText || `Generated with ${model}.`,
        usedModel: model,
      };
    }
  } else {
    const errBody = await chatRes.text().catch(() => '');
    // If OpenRouter failed directly, surface the real error
    if (cleanBase.includes('openrouter.ai')) {
      throw new Error(`OpenRouter (${chatRes.status}): ${errBody.slice(0, 220)}`);
    }
  }

  // 2) Fallback for standard OpenAI-compatible image gateways: /images/generations
  const imgRes = await fetch(`${cleanBase}/images/generations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      prompt: prompt.slice(0, 3800),
      n: 1,
      size: '1024x1024',
      response_format: 'b64_json',
    }),
  });

  if (!imgRes.ok) {
    const errText = await imgRes.text().catch(() => '');
    throw new Error(`Gateway image error (${imgRes.status}): ${errText.slice(0, 220)}`);
  }

  const imgData = await imgRes.json();
  const first = imgData.data?.[0];
  if (first?.b64_json) {
    return {
      imageBase64: first.b64_json,
      imageMime: 'image/png',
      summaryText: first.revised_prompt || `Generated with ${model}.`,
      usedModel: model,
    };
  }
  if (first?.url) {
    const parsed = await fetchImageUrlToBase64(first.url);
    return {
      imageBase64: parsed.base64,
      imageMime: parsed.mime,
      summaryText: first.revised_prompt || `Generated with ${model}.`,
      usedModel: model,
    };
  }

  throw new Error(`Model "${model}" did not return an image.`);
}

async function runHuggingFaceImage({ apiKey, model, prompt, inputBase64, inputMimeType, config }) {
  const { InferenceClient } = await import('@huggingface/inference');
  const client = new InferenceClient(apiKey);
  const preferred = model || 'black-forest-labs/FLUX.1-schnell';
  const candidates = Array.from(
    new Set([
      preferred,
      'black-forest-labs/FLUX.1-schnell',
      'black-forest-labs/FLUX.1-dev',
      'stabilityai/stable-diffusion-xl-base-1.0',
    ])
  );

  let finalPrompt = prompt;

  // If a raw house photo was uploaded, describe it using any enabled Gemini free-tier text/vision key first
  if (inputBase64) {
    const geminiKey = config.keys?.find((k) => k.enabled && (k.provider || 'gemini') === 'gemini');
    if (geminiKey) {
      try {
        const { GoogleGenAI } = await import('@google/genai');
        const visionAi = new GoogleGenAI({ apiKey: geminiKey.apiKey });
        const vModel = config.models?.visionModel || 'gemini-3.5-flash-lite';
        const vRes = await visionAi.models.generateContent({
          model: vModel,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType: inputMimeType || 'image/jpeg',
                    data: inputBase64,
                  },
                },
                {
                  text: `Describe this exact house/room's structure, camera angle, roofline, windows, and layout in 3 concise sentences, then rewrite a single vivid photorealistic image-generation prompt to fulfill this request:\n${prompt}`,
                },
              ],
            },
          ],
        });
        if (vRes.text?.trim()) {
          finalPrompt = vRes.text.trim();
        }
      } catch {
        // Proceed with original prompt
      }
    }
  }

  let lastErr = null;
  for (const targetModel of candidates) {
    try {
      const blob = await client.textToImage({
        model: targetModel,
        inputs: finalPrompt.slice(0, 1800),
        provider: 'auto',
      });
      const mime = blob.type || 'image/png';
      const buf = Buffer.from(await blob.arrayBuffer());
      return {
        imageBase64: buf.toString('base64'),
        imageMime: mime,
        summaryText: `Generated via Hugging Face Inference Providers (${targetModel}).\n\nPrompt Brief:\n${finalPrompt.slice(0, 500)}`,
        usedModel: targetModel,
      };
    } catch (err) {
      lastErr = err;
    }
  }

  throw new Error(`Hugging Face Inference Providers failed: ${lastErr?.message || 'Unknown error'}`);
}

async function buildVisionEnhancedPrompt({ prompt, inputBase64, inputMimeType, botId, config }) {
  let imagePrompt = prompt
    .split('\n\nAfter generating')[0]
    .split('\n\nIn addition to')[0]
    .split('\n\nAlso provide')[0];
  let summaryText = '';

  const geminiKey = config.keys?.find((k) => k.enabled && (k.provider || 'gemini') === 'gemini');
  if (geminiKey) {
    try {
      const { GoogleGenAI } = await import('@google/genai');
      const visionAi = new GoogleGenAI({ apiKey: geminiKey.apiKey });
      const vModel = config.models?.visionModel || 'gemini-3.5-flash-lite';
      const parts = [];
      if (inputBase64) {
        parts.push({
          inlineData: {
            mimeType: inputMimeType || 'image/jpeg',
            data: inputBase64,
          },
        });
      }
      parts.push({
        text: `You are an expert residential architect. Based on ${
          inputBase64 ? 'the uploaded house/room photo and ' : ''
        }this client request:\n${prompt}\n\nReturn a JSON object with exactly two string fields:\n1. "imagePrompt": a concise, ultra-vivid single-paragraph architectural image generation prompt (under 450 characters, preserving the uploaded house's roofline, proportions, and camera angle if a photo was provided).\n2. "brief": a clear bullet-point ${
          botId === 'floor-plan'
            ? 'Room Schedule & Layout Breakdown'
            : 'Architectural Design Summary (materials, facade/interior upgrades, lighting)'
        } for the client.\nReturn ONLY valid JSON.`,
      });

      const vRes = await visionAi.models.generateContent({
        model: vModel,
        contents: [{ role: 'user', parts }],
      });
      const rawText = (vRes.text || '')
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(rawText);
      if (parsed.imagePrompt) imagePrompt = String(parsed.imagePrompt).trim();
      if (parsed.brief) summaryText = String(parsed.brief).trim();
    } catch {
      // Proceed cleanly with original prompt
    }
  }

  return { imagePrompt, summaryText };
}

async function runCloudflareWorkersAI({ accountId, apiKey, model, prompt, inputBase64, inputMimeType, botId, config }) {
  if (!accountId) throw new Error('Cloudflare Account ID is required.');
  const targetModel = model || '@cf/black-forest-labs/flux-1-schnell';
  const { imagePrompt, summaryText } = await buildVisionEnhancedPrompt({
    prompt,
    inputBase64,
    inputMimeType,
    botId,
    config,
  });

  const payload = { prompt: imagePrompt.slice(0, 1200) };
  if (targetModel.includes('flux-1-schnell')) {
    payload.num_steps = 4;
  } else if (targetModel.includes('img2img') && inputBase64) {
    payload.image = Array.from(Buffer.from(inputBase64, 'base64'));
    payload.strength = 0.65;
  }

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId.trim()}/ai/run/${targetModel}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Cloudflare AI (${res.status}): ${errText.slice(0, 220)}`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json();
    const b64 = data.result?.image;
    if (!b64) {
      throw new Error(data.errors?.[0]?.message || 'Cloudflare AI returned JSON without image data.');
    }
    return {
      imageBase64: b64,
      imageMime: 'image/jpeg',
      summaryText:
        summaryText || `Generated with Cloudflare Workers AI (${targetModel}).\n\nPrompt:\n${imagePrompt}`,
      usedModel: targetModel,
    };
  }

  const buf = Buffer.from(await res.arrayBuffer());
  return {
    imageBase64: buf.toString('base64'),
    imageMime: contentType.startsWith('image/') ? contentType : 'image/png',
    summaryText:
      summaryText || `Generated with Cloudflare Workers AI (${targetModel}).\n\nPrompt:\n${imagePrompt}`,
    usedModel: targetModel,
  };
}

async function runNvidiaNimImage({ apiKey, model, prompt, inputBase64, inputMimeType, botId, config }) {
  const targetModel = model || 'black-forest-labs/flux.1-schnell';
  const { imagePrompt, summaryText } = await buildVisionEnhancedPrompt({
    prompt,
    inputBase64,
    inputMimeType,
    botId,
    config,
  });

  const res = await fetch(`https://ai.api.nvidia.com/v1/genai/${targetModel}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt: imagePrompt.slice(0, 1200),
      width: 1024,
      height: 768,
      steps: targetModel.includes('schnell') ? 4 : 25,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`NVIDIA NIM (${res.status}): ${errText.slice(0, 220)}`);
  }

  const data = await res.json();
  const b64 = data.artifacts?.[0]?.base64 || data.image;
  if (!b64) throw new Error('NVIDIA NIM did not return image data.');

  return {
    imageBase64: b64,
    imageMime: 'image/jpeg',
    summaryText:
      summaryText || `Generated with NVIDIA NIM (${targetModel}).\n\nPrompt:\n${imagePrompt}`,
    usedModel: `nvidia/${targetModel}`,
  };
}

async function runAIHordeImage({ apiKey, model, prompt, inputBase64, inputMimeType, botId, config }) {
  const targetModel = model || 'Deliberate';
  const { imagePrompt, summaryText } = await buildVisionEnhancedPrompt({
    prompt,
    inputBase64,
    inputMimeType,
    botId,
    config,
  });

  const headers = {
    'Content-Type': 'application/json',
    apikey: apiKey || '0000000000',
    'Client-Agent': 'ArchiBotStudio:1.0:web',
  };

  const submitRes = await fetch('https://stablehorde.net/api/v2/generate/async', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      prompt: imagePrompt.slice(0, 800),
      params: {
        width: 512,
        height: 512,
        steps: 20,
        n: 1,
      },
      models: [targetModel],
      nsfw: false,
      censor_nsfw: true,
    }),
  });

  if (!submitRes.ok) {
    const errText = await submitRes.text().catch(() => '');
    throw new Error(`AI Horde submit (${submitRes.status}): ${errText.slice(0, 180)}`);
  }

  const { id } = await submitRes.json();
  if (!id) throw new Error('AI Horde did not return a job ID.');

  // Poll up to ~45 seconds
  for (let attempt = 0; attempt < 15; attempt++) {
    await new Promise((r) => setTimeout(r, 3000));
    const checkRes = await fetch(`https://stablehorde.net/api/v2/generate/check/${id}`);
    const check = await checkRes.json().catch(() => ({}));
    if (check.faulted) throw new Error('AI Horde worker faulted while generating.');
    if (check.done) break;
  }

  const statusRes = await fetch(`https://stablehorde.net/api/v2/generate/status/${id}`);
  const statusData = await statusRes.json().catch(() => ({}));
  const gen = statusData.generations?.[0];
  if (!gen?.img) {
    throw new Error('AI Horde timed out waiting for a free community GPU worker. Retry or add a free Cloudflare/NVIDIA key.');
  }

  const parsed = await fetchImageUrlToBase64(gen.img);
  return {
    imageBase64: parsed.base64,
    imageMime: parsed.mime,
    summaryText:
      summaryText || `Generated on AI Horde Free Community GPU (${gen.model || targetModel}).\n\nPrompt:\n${imagePrompt}`,
    usedModel: `aihorde/${gen.model || targetModel}`,
  };
}

async function runPollinationsFreeImage({ model, prompt, inputBase64, inputMimeType, botId, config }) {
  const targetModel = model || 'flux';
  const { imagePrompt, summaryText } = await buildVisionEnhancedPrompt({
    prompt,
    inputBase64,
    inputMimeType,
    botId,
    config,
  });

  // Sanitize prompt for URL path segment (slashes/newlines cause 404 on Pollinations)
  const safePrompt = imagePrompt
    .replace(/[^a-zA-Z0-9 ,.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 380);
  const encoded = encodeURIComponent(safePrompt || 'modern minimalist house architectural render');
  const seed = Math.floor(Math.random() * 1000000);
  const url = `https://image.pollinations.ai/prompt/${encoded}?model=${encodeURIComponent(
    targetModel
  )}&width=1024&height=768&seed=${seed}&nologo=true`;

  const res = await fetch(url);
  if (res.status === 402 || res.status === 429) {
    // Render's shared server IP hit Pollinations' per-network free limit —
    // return the direct image URL so the user's own browser loads it from their own IP!
    return {
      directOutputUrl: url,
      summaryText:
        summaryText ||
        `Generated via Pollinations Free (${targetModel}) using your browser network.\n\nArchitectural Prompt:\n${imagePrompt}`,
      usedModel: `pollinations/${targetModel}`,
    };
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Pollinations (${res.status}): ${errText.slice(0, 180)}`);
  }

  const mime = res.headers.get('content-type') || 'image/jpeg';
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength < 2000) {
    throw new Error('Pollinations returned an empty or invalid image.');
  }

  return {
    imageBase64: buf.toString('base64'),
    imageMime: mime,
    summaryText:
      summaryText ||
      `Generated with Pollinations Free (${targetModel}).\n\nArchitectural Prompt:\n${imagePrompt}`,
    usedModel: `pollinations/${targetModel}`,
  };
}

export async function runBotJob({ jobId, botId, inputFilePath, inputMimeType, options, onProgress }) {
  const bot = getBotById(botId);
  if (!bot) throw new Error(`Unknown bot: ${botId}`);

  if (bot.requiresImage && !inputFilePath) {
    throw new Error(`${bot.name} requires an uploaded house/room image.`);
  }

  onProgress?.('Preparing architectural brief & selecting active AI provider...');

  const hasImage = Boolean(inputFilePath && fs.existsSync(inputFilePath));
  const prompt = buildBotPrompt(botId, options, hasImage);

  let inputBase64 = null;
  const parts = [{ text: prompt }];
  if (hasImage) {
    const imageBytes = fs.readFileSync(inputFilePath);
    inputBase64 = imageBytes.toString('base64');
    parts.unshift({
      inlineData: {
        mimeType: inputMimeType || 'image/jpeg',
        data: inputBase64,
      },
    });
  }

  onProgress?.(`Dispatching to ${bot.name} via Multi-Provider Router...`);

  const { result, usedKey } = await executeWithKeyPool(
    botId,
    async ({ ai, keyRecord, provider, config }) => {
      if (provider === 'pollinations') {
        return runPollinationsFreeImage({
          model: keyRecord.model || 'flux',
          prompt,
          inputBase64,
          inputMimeType,
          botId,
          config,
        });
      }

      if (provider === 'cloudflare') {
        return runCloudflareWorkersAI({
          accountId: keyRecord.baseUrl,
          apiKey: keyRecord.apiKey,
          model: keyRecord.model || '@cf/black-forest-labs/flux-1-schnell',
          prompt,
          inputBase64,
          inputMimeType,
          botId,
          config,
        });
      }

      if (provider === 'nvidia') {
        return runNvidiaNimImage({
          apiKey: keyRecord.apiKey,
          model: keyRecord.model || 'black-forest-labs/flux.1-schnell',
          prompt,
          inputBase64,
          inputMimeType,
          botId,
          config,
        });
      }

      if (provider === 'aihorde') {
        return runAIHordeImage({
          apiKey: keyRecord.apiKey,
          model: keyRecord.model || 'Deliberate',
          prompt,
          inputBase64,
          inputMimeType,
          botId,
          config,
        });
      }

      if (provider === 'together') {
        const { imagePrompt, summaryText } = await buildVisionEnhancedPrompt({
          prompt,
          inputBase64,
          inputMimeType,
          botId,
          config,
        });
        const res = await runOpenAICompatibleOrOpenRouter({
          baseUrl: 'https://api.together.xyz/v1',
          apiKey: keyRecord.apiKey,
          model: keyRecord.model || 'black-forest-labs/FLUX.1-schnell-Free',
          prompt: imagePrompt,
          inputBase64: null,
          inputMimeType: null,
        });
        return {
          ...res,
          summaryText: summaryText || res.summaryText,
        };
      }

      if (provider === 'openrouter') {
        const model = keyRecord.model || 'google/gemini-2.5-flash-image-preview';
        return runOpenAICompatibleOrOpenRouter({
          baseUrl: 'https://openrouter.ai/api/v1',
          apiKey: keyRecord.apiKey,
          model,
          prompt,
          inputBase64,
          inputMimeType,
          extraHeaders: {
            'HTTP-Referer': 'https://archibot-studio.onrender.com',
            'X-Title': 'ArchiBot Studio',
          },
        });
      }

      if (provider === 'huggingface') {
        return runHuggingFaceImage({
          apiKey: keyRecord.apiKey,
          model: keyRecord.model || 'black-forest-labs/FLUX.1-schnell',
          prompt,
          inputBase64,
          inputMimeType,
          config,
        });
      }

      if (provider === 'openai-compatible') {
        const baseUrl = keyRecord.baseUrl;
        if (!baseUrl) throw new Error('Custom provider is missing its Base URL.');
        const model = keyRecord.model || 'gpt-image-1';
        return runOpenAICompatibleOrOpenRouter({
          baseUrl,
          apiKey: keyRecord.apiKey,
          model,
          prompt,
          inputBase64,
          inputMimeType,
        });
      }

      // Default: Google Gemini API
      const preferredModel =
        keyRecord.model || config.models?.imageModel || 'gemini-nano-banana-2.1';
      const fallbackModels = config.models?.fallbackImageModels || [
        'gemini-nano-banana-2.1',
        'gemini-3.1-flash-image',
        'gemini-nano-banana-3',
        'gemini-3.1-flash-lite-image',
        'gemini-2.5-flash-image',
      ];
      const modelsToTry = Array.from(new Set([preferredModel, ...fallbackModels]));

      let lastModelErr = null;
      let response = null;
      let usedModel = preferredModel;

      for (const modelName of modelsToTry) {
        try {
          usedModel = modelName;
          response = await ai.models.generateContent({
            model: modelName,
            contents: [{ role: 'user', parts }],
            config: {
              responseModalities: ['TEXT', 'IMAGE'],
            },
          });
          break;
        } catch (err) {
          lastModelErr = err;
          if (isModelNotFoundError(err)) {
            continue;
          }
          throw err;
        }
      }

      if (!response) {
        throw lastModelErr || new Error('Image generation failed across configured models.');
      }

      const candidates = response.candidates || [];
      const responseParts = candidates[0]?.content?.parts || [];

      let imageBase64 = null;
      let imageMime = 'image/png';
      const textChunks = [];

      for (const part of responseParts) {
        if (part.inlineData?.data && !imageBase64) {
          imageBase64 = part.inlineData.data;
          imageMime = part.inlineData.mimeType || 'image/png';
        } else if (part.text) {
          textChunks.push(part.text);
        }
      }

      if (!imageBase64) {
        throw new Error(
          `Model "${usedModel}" returned text but no generated image. Try another image model in Settings.`
        );
      }

      let summaryText = textChunks.join('\n').trim();

      if (summaryText.length < 40) {
        try {
          const visionModel = config.models?.visionModel || 'gemini-3.5-flash-lite';
          const briefRes = await ai.models.generateContent({
            model: visionModel,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    inlineData: {
                      mimeType: imageMime,
                      data: imageBase64,
                    },
                  },
                  {
                    text:
                      botId === 'floor-plan'
                        ? 'Provide a concise, well-structured architectural room schedule and layout rationale for this generated floor plan (bullet points, estimated room sizes, zoning notes).'
                        : 'Provide a concise, well-structured architectural design summary for this rendered home/room (key upgrades, materials palette, and lighting highlights in 4-6 bullet points).',
                  },
                ],
              },
            ],
          });
          summaryText = briefRes.text?.trim() || summaryText;
        } catch {
          // Non-fatal
        }
      }

      return {
        imageBase64,
        imageMime,
        summaryText,
        usedModel,
      };
    }
  );

  if (result.directOutputUrl) {
    return {
      outputUrl: result.directOutputUrl,
      summary: result.summaryText || 'Design generated successfully.',
      usedModel: result.usedModel,
      usedKey,
    };
  }

  onProgress?.('Saving high-resolution output to Studio workspace...');

  const ext = result.imageMime.includes('jpeg') || result.imageMime.includes('jpg') ? 'jpg' : 'png';
  const outputFilename = `${jobId}.${ext}`;
  const outputPath = path.join(OUTPUTS_DIR, outputFilename);
  fs.writeFileSync(outputPath, Buffer.from(result.imageBase64, 'base64'));

  return {
    outputUrl: `/uploads/outputs/${outputFilename}`,
    summary: result.summaryText || 'Design generated successfully.',
    usedModel: result.usedModel,
    usedKey,
  };
}
