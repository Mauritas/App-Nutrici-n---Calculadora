'use server';

import { auth } from '@clerk/nextjs/server';
import { getDb, mapFood } from '@/lib/db';
import {
  AI_DAILY_LIMITS,
  checkAndConsumeAiQuota,
} from '@/lib/security/ai-guardrails';
import { Food } from '@/types/nutrition';

export interface ScannedLabelResult {
  ok: boolean;
  error?: string;
  modelUsed?: string;
  data?: {
    name: string;
    brand: string;
    category: string;
    detected_basis_g: number;
    energy_kcal: number;
    proteins_g: number;
    total_carbs_g: number;
    total_fats_g: number;
    saturated_fats_g: number;
    fiber_g: number;
    sodium_mg: number;
    calcium_mg: number;
    iron_mg: number;
  };
}

function safeNum(val: unknown, max = 9999): number {
  if (val === null || val === undefined) return 0;
  const n = typeof val === 'number' ? val : parseFloat(String(val).replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(Math.round(n * 100) / 100, max);
}

interface OpenRouterModel {
  id: string;
  architecture?: {
    input_modalities?: string[];
  };
  pricing?: {
    prompt?: string | number;
    completion?: string | number;
    image?: string | number;
    request?: string | number;
  };
}

function isStrictlyZeroCost(m: OpenRouterModel): boolean {
  if (typeof m.id !== 'string' || !m.id.endsWith(':free')) return false;
  if (!m.pricing) return false;
  const promptCost = Number(m.pricing.prompt ?? NaN);
  const completionCost = Number(m.pricing.completion ?? NaN);
  const imageCost = Number(m.pricing.image ?? 0);
  const requestCost = Number(m.pricing.request ?? 0);
  return promptCost === 0 && completionCost === 0 && imageCost === 0 && requestCost === 0;
}

const IMAGE_DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

function validateRasterImageDataUrl(imageDataUrl: unknown): boolean {
  if (typeof imageDataUrl !== 'string') return false;
  const match = imageDataUrl.match(IMAGE_DATA_URL_RE);
  if (!match) return false;
  const mime = match[1];
  const base64 = match[2];
  const approxBytes = Math.floor((base64.length * 3) / 4);
  if (approxBytes === 0 || approxBytes > MAX_IMAGE_BYTES) return false;

  const buf = Buffer.from(base64.slice(0, 32), 'base64');
  if (buf.length < 12) return false;
  if (mime === 'jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (mime === 'png') return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (mime === 'webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

/**
 * Consulta el catálogo vivo de OpenRouter (cacheado 1 hora) y devuelve SOLO
 * modelos gratuitos (:free con costo $0 en prompt/completion/image) que soporten Visión.
 */
async function getLiveFreeVisionModels(): Promise<string[]> {
  const staticFallback = [
    'google/gemma-4-31b-it:free',
    'google/gemma-4-26b-a4b-it:free',
    'nvidia/nemotron-3.5-super-vl:free',
    'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
  ];

  try {
    const res = await fetch('https://openrouter.ai/api/v1/models', {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return staticFallback;

    const json = (await res.json()) as { data?: OpenRouterModel[] };
    const freeVision = (json.data || [])
      .filter(
        (m) =>
          isStrictlyZeroCost(m) &&
          Array.isArray(m.architecture?.input_modalities) &&
          m.architecture.input_modalities.includes('image')
      )
      .map((m) => m.id);

    if (freeVision.length === 0) return staticFallback;

    // Priorizar los modelos Vision :free más rápidos (MoE/Flash) para menor latencia en celular
    const priorityScore = (id: string) => {
      if (id.includes('gemma-4-26b')) return 100; // MoE 4B activos -> ~3x más rápido
      if (id.includes('ling-3.2-flash')) return 95; // Flash -> muy baja latencia
      if (id.includes('gemma-4-31b')) return 90;
      if (id.includes('gemma')) return 85;
      if (id.includes('qwen')) return 80;
      if (id.includes('nemotron-3.5-super-vl')) return 75;
      if (id.includes('vl') || id.includes('vision')) return 70;
      return 50;
    };

    return freeVision.sort((a, b) => priorityScore(b) - priorityScore(a));
  } catch {
    return staticFallback;
  }
}

export async function scanNutritionLabel(imageDataUrl: string): Promise<ScannedLabelResult> {
  const { userId } = await auth();
  if (!userId) {
    return { ok: false, error: 'No autorizado.' };
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      error:
        'El escáner automático no está disponible en este momento. Puedes cargar los valores manualmente abajo.',
    };
  }

  if (!validateRasterImageDataUrl(imageDataUrl)) {
    return { ok: false, error: 'Formato de imagen no válido (usa JPG, PNG o WebP de hasta 2 MB).' };
  }

  // Guardrail de cuota diaria atómico en Neon (máx. 10 escaneos/día por paciente)
  const quota = await checkAndConsumeAiQuota(userId, 'label_scan');
  if (!quota.allowed) {
    return {
      ok: false,
      error: `Alcanzaste el límite diario de ${AI_DAILY_LIMITS.label_scan} escaneos automáticos. Puedes cargar los datos manualmente abajo o volver mañana.`,
    };
  }

  const preferredRaw = process.env.OPENROUTER_VISION_MODEL?.trim();
  // Guardrail estricto: ignorar cualquier modelo que no termine en ':free'
  const preferred = preferredRaw && preferredRaw.endsWith(':free') ? preferredRaw : undefined;
  const liveFreeVision = await getLiveFreeVisionModels();
  const candidateModels = Array.from(
    new Set([...(preferred ? [preferred] : []), ...liveFreeVision])
  ).filter((id) => id.endsWith(':free'));

  if (candidateModels.length === 0) {
    return {
      ok: false,
      error: 'No hay modelos Vision gratuitos (:free) disponibles en OpenRouter en este momento.',
    };
  }

  const systemPrompt = `Eres un nutricionista experto en rótulos nutricionales de Argentina (MERCOSUR / CAA).
Analiza la foto y verifica si contiene información nutricional de un alimento (ya sea en formato de TABLA nutricional O en formato de PÁRRAFO/texto corrido típico de envases chicos en Argentina).
Devuelve ÚNICAMENTE un JSON válido (sin markdown, sin texto extra) con esta estructura exacta:
{
  "is_nutrition_info": true,
  "name": "Nombre del producto si se ve, o cadena vacía",
  "brand": "Marca si se ve, o cadena vacía",
  "category": "Categoría (Lácteos, Panificados, Cereales, Carnes, Snacks y Dulces, Bebidas Vegetales, Almacén / Góndola)",
  "basis_g": 100,
  "energy_kcal": 0,
  "proteins_g": 0,
  "total_carbs_g": 0,
  "total_fats_g": 0,
  "saturated_fats_g": 0,
  "fiber_g": 0,
  "sodium_mg": 0,
  "calcium_mg": 0,
  "iron_mg": 0
}
Reglas críticas:
0. Si la imagen NO corresponde a un rótulo, tabla o párrafo nutricional de un alimento/bebida (ej: selfie, paisaje, meme, captura de chat), devuelve {"is_nutrition_info": false}.
1. Si tiene valores "cada 100g" o "cada 100ml", lee esos y pon "basis_g": 100.
2. Si SOLO tiene valores "por porción" (ej: "Porción 30g" o "Porción 200ml"), pon "basis_g": 30 (o 200) y los valores tal cual figuran.
3. Si el valor energético aparece en kcal y kJ, usa SIEMPRE kcal.
4. Sodio, calcio y hierro van en mg (si aparece en g, multiplica por 1000).
5. Si un nutriente no figura o dice "no aporta cantidades significativas", pon 0.`;

  try {
    // OpenRouter permite hasta 3 modelos por request en `models` con `route: "fallback"`.
    // Si los primeros 3 están sin cuota (429/503), probamos automáticamente con el siguiente lote de modelos Vision :free.
    const batches: string[][] = [];
    for (let i = 0; i < Math.min(candidateModels.length, 12); i += 3) {
      batches.push(candidateModels.slice(i, i + 3));
    }

    let lastStatus = 0;
    let json: {
      model?: string;
      choices?: { message?: { content?: string } }[];
    } | null = null;

    for (const batch of batches) {
      let res: Response;
      try {
        res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          signal: AbortSignal.timeout(12000),
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
            'X-Title': 'Calculadora de Raciones - Lic. Mauro Gomez',
          },
          body: JSON.stringify({
            models: batch,
            route: 'fallback',
            temperature: 0.1,
            max_tokens: 900,
            reasoning: { effort: 'none' },
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: systemPrompt },
                  { type: 'image_url', image_url: { url: imageDataUrl } },
                ],
              },
            ],
          }),
        });
      } catch {
        continue;
      }

      if (res.ok) {
        const candidate = (await res.json()) as {
          model?: string;
          choices?: { message?: { content?: string; reasoning?: string } }[];
        };
        const text =
          candidate?.choices?.[0]?.message?.content ||
          candidate?.choices?.[0]?.message?.reasoning ||
          '';
        if (text.includes('{')) {
          json = candidate;
          break;
        }
        console.warn(`OpenRouter modelo ${candidate.model} devolvió respuesta sin JSON:`, text.slice(0, 200));
        continue;
      }

      lastStatus = res.status;
      const errText = await res.text().catch(() => '');
      console.warn(`OpenRouter batch [${batch.join(', ')}] falló (${res.status}):`, errText);
    }

    if (!json) {
      return {
        ok: false,
        error: `No se pudo interpretar la tabla nutricional (código ${lastStatus || 'sin JSON'}). Intenta acercar más la cámara a la tabla o carga los valores abajo.`,
      };
    }

    const msg = json?.choices?.[0]?.message as { content?: string; reasoning?: string } | undefined;
    const rawContent = msg?.content || msg?.reasoning || '';
    // Extraer el último bloque JSON válido (por si el modelo incluyó texto previo)
    const jsonMatches = rawContent.match(/\{[^{}]*"energy_kcal"[^{}]*\}/g) || rawContent.match(/\{[\s\S]*\}/g);
    const jsonStr = jsonMatches ? jsonMatches[jsonMatches.length - 1] : null;
    if (!jsonStr) {
      console.warn('OpenRouter rawContent sin JSON:', rawContent.slice(0, 300));
      return {
        ok: false,
        error: 'No se pudo interpretar la tabla nutricional en la imagen. Intenta con una foto más nítida o carga los valores abajo.',
      };
    }

    const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
    if (parsed.is_nutrition_info === false) {
      return {
        ok: false,
        error:
          'La foto no parece contener una tabla o párrafo de información nutricional. Saca una foto enfocando los valores nutricionales del envase.',
      };
    }
    const basisG = Math.max(1, safeNum(parsed.basis_g, 2000) || 100);
    const scale = 100 / basisG;

    return {
      ok: true,
      modelUsed: json.model || 'openrouter/free',
      data: {
        name: typeof parsed.name === 'string' ? parsed.name.trim().slice(0, 120) : '',
        brand: typeof parsed.brand === 'string' ? parsed.brand.trim().slice(0, 80) : '',
        category:
          typeof parsed.category === 'string' && parsed.category.trim()
            ? parsed.category.trim().slice(0, 60)
            : 'Almacén / Góndola',
        detected_basis_g: basisG,
        energy_kcal: safeNum(safeNum(parsed.energy_kcal) * scale, 950),
        proteins_g: safeNum(safeNum(parsed.proteins_g) * scale, 100),
        total_carbs_g: safeNum(safeNum(parsed.total_carbs_g) * scale, 100),
        total_fats_g: safeNum(safeNum(parsed.total_fats_g) * scale, 100),
        saturated_fats_g: safeNum(safeNum(parsed.saturated_fats_g) * scale, 100),
        fiber_g: safeNum(safeNum(parsed.fiber_g) * scale, 100),
        sodium_mg: safeNum(safeNum(parsed.sodium_mg) * scale, 50000),
        calcium_mg: safeNum(safeNum(parsed.calcium_mg) * scale, 50000),
        iron_mg: safeNum(safeNum(parsed.iron_mg) * scale, 500),
      },
    };
  } catch (err) {
    console.error('Error escaneando etiqueta:', err);
    return {
      ok: false,
      error: 'Error al analizar la imagen. Intenta nuevamente o ingresa los valores manualmente.',
    };
  }
}

export async function saveScannedFood(input: {
  name: string;
  brand?: string;
  category: string;
  energy_kcal: number;
  proteins_g: number;
  total_carbs_g: number;
  total_fats_g: number;
  saturated_fats_g?: number;
  fiber_g?: number;
  sodium_mg?: number;
  calcium_mg?: number;
  iron_mg?: number;
}): Promise<Food> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('No autorizado.');
  }

  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 120) : '';
  if (!name) {
    throw new Error('El nombre del alimento es obligatorio.');
  }

  const category =
    typeof input.category === 'string' && input.category.trim()
      ? input.category.trim().slice(0, 60)
      : 'Almacén / Góndola';
  const brand =
    typeof input.brand === 'string' && input.brand.trim()
      ? input.brand.trim().slice(0, 80)
      : null;

  const sql = getDb();
  const sourceId = `scan:${userId}:${Date.now()}`;

  const rows = await sql`
    INSERT INTO public.foods (
      name, category, brand, barcode, serving_size_g,
      energy_kcal, proteins_g, total_carbs_g, total_fats_g,
      saturated_fats_g, sugars_g, fiber_g, sodium_mg,
      calcium_mg, iron_mg, potassium_mg, zinc_mg, vitamin_c_mg,
      source, source_id, is_official, owner_user_id
    )
    VALUES (
      ${name},
      ${category},
      ${brand},
      ${null},
      100.00,
      ${safeNum(input.energy_kcal, 950)},
      ${safeNum(input.proteins_g, 100)},
      ${safeNum(input.total_carbs_g, 100)},
      ${safeNum(input.total_fats_g, 100)},
      ${safeNum(input.saturated_fats_g ?? 0, 100)},
      0.00,
      ${safeNum(input.fiber_g ?? 0, 100)},
      ${safeNum(input.sodium_mg ?? 0, 50000)},
      ${safeNum(input.calcium_mg ?? 0, 50000)},
      ${safeNum(input.iron_mg ?? 0, 500)},
      0.00,
      0.00,
      0.00,
      'label_scan',
      ${sourceId},
      false,
      ${userId}
    )
    RETURNING *
  `;

  return mapFood(rows[0]);
}

