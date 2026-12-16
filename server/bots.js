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

export async function runBotJob({ jobId, botId, inputFilePath, inputMimeType, options, onProgress }) {
  const bot = getBotById(botId);
  if (!bot) throw new Error(`Unknown bot: ${botId}`);

  if (bot.requiresImage && !inputFilePath) {
    throw new Error(`${bot.name} requires an uploaded house/room image.`);
  }

  onProgress?.('Preparing architectural brief & selecting Gemini API key...');

  const hasImage = Boolean(inputFilePath && fs.existsSync(inputFilePath));
  const prompt = buildBotPrompt(botId, options, hasImage);

  const parts = [{ text: prompt }];
  if (hasImage) {
    const imageBytes = fs.readFileSync(inputFilePath);
    parts.unshift({
      inlineData: {
        mimeType: inputMimeType || 'image/jpeg',
        data: imageBytes.toString('base64'),
      },
    });
  }

  onProgress?.(`Dispatching to ${bot.name} (Gemini Image Engine)...`);

  const { result, usedKey } = await executeWithKeyPool(botId, async ({ ai, config }) => {
    const preferredModel = config.models?.imageModel || 'gemini-nano-banana-2.1';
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
        `Model "${usedModel}" returned text but no generated image. Try another image model in Settings (e.g. gemini-2.5-flash-image).`
      );
    }

    let summaryText = textChunks.join('\n').trim();

    // If the image model didn't return detailed architectural notes, generate a quick brief with the vision model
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
        // Non-fatal: image is already generated
      }
    }

    return {
      imageBase64,
      imageMime,
      summaryText,
      usedModel,
    };
  });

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
