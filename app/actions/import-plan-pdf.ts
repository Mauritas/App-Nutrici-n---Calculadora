'use server';

import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { extractText } from 'unpdf';
import { getDb, mapProfile } from '@/lib/db';
import { Profile } from '@/types/nutrition';
import { getOrCreateProfile } from './profile';

export interface ImportPlanResult {
  ok: boolean;
  error?: string;
  profile?: Profile;
  extracted?: {
    target_kcal: number;
    target_protein_g: number;
    target_carbs_g: number;
    target_fats_g: number;
    target_water_ml: number;
    plan_allergies: string | null;
    plan_dislikes: string | null;
    plan_pathologies: string | null;
    plan_objective: string | null;
  };
}

function parseLocaleFloat(raw: string): number {
  return parseFloat(raw.replace(/\./g, '').replace(',', '.'));
}

function parsePlanTextDeterministic(fullText: string) {
  const normalized = fullText.replace(/\r/g, '\n');

  // 1. Kcal finales del plan (ej: "Kcal finales del plan : 2700 kcal")
  const kcalMatch =
    normalized.match(/Kcal\s+finales\s+del\s+plan\s*[:=]\s*([\d.,]+)\s*kcal/i) ||
    normalized.match(/Kcal\s+finales[^0-9]{0,20}([\d.,]+)/i) ||
    normalized.match(/Calor[ií]as\s+finales[^0-9]{0,20}([\d.,]+)/i);

  // 2. Proteínas diarias (ej: "Cantidad de Proteína (alta biodisponibilidad) / día : 147 g" o "Proteinas ... = 147 g")
  const protMatch =
    normalized.match(/Cantidad\s+de\s+Prote[ií]na[^:\n]*:\s*([\d.,]+)\s*g/i) ||
    normalized.match(/Prote[ií]nas?[^\n]{0,60}=\s*([\d.,]+)\s*g/i);

  // 3. Grasas diarias (ej: "Grasas 2700 kcal x 0,28 = 756 kcal = 84 g")
  const fatMatch =
    normalized.match(/Grasas?[^\n]{0,80}=\s*([\d.,]+)\s*g/i) ||
    normalized.match(/Grasas?\s*[:=]\s*([\d.,]+)\s*g/i);

  // 4. Carbohidratos diarios (ej: "Carbohidratos 1356 kcal = 339 g")
  const carbMatch =
    normalized.match(/Carbohidratos?[^\n]{0,80}=\s*([\d.,]+)\s*g/i) ||
    normalized.match(/Carbohidratos?\s*[:=]\s*([\d.,]+)\s*g/i);

  // 5. Agua recomendada (ej: "Consumo de agua recomendado ... >3 Lt." o "2,5 Lt" o "2500 ml")
  let waterMl = 2500;
  const waterSection = normalized.match(/Consumo\s+de\s+agua[\s\S]{0,140}/i)?.[0] || normalized;
  const waterLtMatch = waterSection.match(/[>≥]?\s*(\d+(?:[.,]\d+)?)\s*(?:Lt\.?|Litros?|L\b)/i);
  const waterMlMatch = waterSection.match(/[>≥]?\s*(\d{3,4})\s*ml/i);

  if (waterLtMatch) {
    const liters = parseFloat(waterLtMatch[1].replace(',', '.'));
    if (Number.isFinite(liters) && liters >= 0.5 && liters <= 8) {
      waterMl = Math.round(liters * 1000);
    }
  } else if (waterMlMatch) {
    const ml = parseInt(waterMlMatch[1], 10);
    if (Number.isFinite(ml) && ml >= 500 && ml <= 8000) {
      waterMl = ml;
    }
  }

  const stopLookahead =
    '(?=\\n\\s*(?:Alergias\\s+Alimentarias|Intolerancias|Alimentos\\s+no\\s+tolerados|Preferencias\\s+Alimentarias|Alimentos\\s+menos\\s+consumidos|Afinidad|Cantidad\\s+de\\s+comidas|Insumos|An[aá]lisis)|$)';

  const isEmptyVal = (v: string | null) =>
    !v || /^(ninguna|ninguno|no|no refiere|sin alergias|sin intolerancias|-)\.?$/i.test(v.trim());

  // 6a. Alergias Alimentarias (solo si no es "Ninguna")
  const rawAllergyMatch = normalized.match(
    new RegExp(`Alergias\\s+Alimentarias\\s*:\\s*([\\s\\S]+?)${stopLookahead}`, 'i')
  );
  const rawAllergy = rawAllergyMatch
    ? rawAllergyMatch[1].replace(/\s+/g, ' ').replace(/\.$/, '').trim()
    : null;

  // 6b. Intolerancias / Alimentos no tolerados
  const rawIntoleranceMatch = normalized.match(
    new RegExp(
      `Intolerancias(?:\\s*\\/\\s*Alimentos\\s+no\\s+tolerados|\\s+Alimentarias)?\\s*:\\s*([\\s\\S]+?)${stopLookahead}`,
      'i'
    )
  );
  const rawIntolerance = rawIntoleranceMatch
    ? rawIntoleranceMatch[1].replace(/\s+/g, ' ').replace(/\.$/, '').trim()
    : null;

  // Combinar sin duplicar y sin mostrar "Ninguna"
  const allergyParts: string[] = [];
  if (rawAllergy && !isEmptyVal(rawAllergy)) allergyParts.push(rawAllergy);
  if (rawIntolerance && !isEmptyVal(rawIntolerance) && !allergyParts.includes(rawIntolerance)) {
    allergyParts.push(rawIntolerance);
  }
  const allergies = allergyParts.length > 0 ? allergyParts.join(' • ') : null;

  // 6c. Alimentos menos consumidos (separado de intolerancias)
  const dislikesMatch = normalized.match(
    new RegExp(`Alimentos\\s+menos\\s+consumidos\\s*:\\s*([\\s\\S]+?)${stopLookahead}`, 'i')
  );
  const rawDislikes = dislikesMatch
    ? dislikesMatch[1].replace(/\s+/g, ' ').replace(/\.$/, '').trim()
    : null;
  const dislikes = rawDislikes && !isEmptyVal(rawDislikes) ? rawDislikes : null;

  // 6d. Patología / Antecedentes (Página 2: Datos del paciente)
  const pathologyMatch = normalized.match(
    /Patolog[ií]a(?:\s*\/\s*Antec\.?)?\s*:\s*([\s\S]+?)(?=\n\s*(?:Medicaci[oó]n|Talla|Peso\s+actual|IMC|%\s*grasa|%\s*musculo|Cc\s*:|An[aá]lisis|Datos\s+alimentarios)|$)/i
  );
  const rawPathology = pathologyMatch
    ? pathologyMatch[1]
        .split(/\r?\n/)
        .map((line) => line.replace(/^[\s•·\-*]+/, '').trim())
        .filter(Boolean)
        .join(', ')
    : null;
  const pathologies = rawPathology && !isEmptyVal(rawPathology) ? rawPathology : null;

  // 7. Objetivo principal completo (sin truncar a 2 líneas ni 220 caracteres)
  const objMatch = normalized.match(
    /Objetivo\s*:\s*([\s\S]+?)(?=\n\s*(?:Paciente\s*:|Plan\s+alimentario|M\.?P\.?|Datos\s+del\s+paciente|Caracter[ií]sticas)|$)/i
  );
  const objective = objMatch
    ? objMatch[1].replace(/\s+/g, ' ').trim().slice(0, 600)
    : null;

  const rawKcal = kcalMatch ? parseLocaleFloat(kcalMatch[1]) : 0;
  const rawProt = protMatch ? parseLocaleFloat(protMatch[1]) : 0;
  const rawFat = fatMatch ? parseLocaleFloat(fatMatch[1]) : 0;
  const rawCarb = carbMatch ? parseLocaleFloat(carbMatch[1]) : 0;

  const target_kcal = Number.isFinite(rawKcal) ? Math.round(rawKcal) : 0;
  const target_protein_g = Number.isFinite(rawProt) ? Math.round(rawProt) : 0;
  const target_fats_g = Number.isFinite(rawFat) ? Math.min(300, Math.max(0, Math.round(rawFat))) : 0;
  const target_carbs_g = Number.isFinite(rawCarb) ? Math.min(1000, Math.max(0, Math.round(rawCarb))) : 0;

  return {
    target_kcal,
    target_protein_g,
    target_carbs_g,
    target_fats_g,
    target_water_ml: Math.min(8000, Math.max(500, Math.round(waterMl))),
    plan_allergies: allergies ? allergies.slice(0, 300) : null,
    plan_dislikes: dislikes ? dislikes.slice(0, 300) : null,
    plan_pathologies: pathologies ? pathologies.slice(0, 300) : null,
    plan_objective: objective ? objective.slice(0, 400) : null,
  };
}

const MAX_PDF_BYTES = 2 * 1024 * 1024;

export async function importPlanPdf(formData: FormData): Promise<ImportPlanResult> {
  const { userId } = await auth();
  if (!userId) {
    return { ok: false, error: 'No autorizado.' };
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: 'No se recibió ningún archivo PDF.' };
  }

  if (file.size > MAX_PDF_BYTES) {
    return { ok: false, error: 'El archivo PDF supera el límite permitido de 2 MB.' };
  }

  if (!file.name.toLowerCase().endsWith('.pdf') || (file.type && file.type !== 'application/pdf')) {
    return { ok: false, error: 'Por favor selecciona el archivo PDF de tu plan alimentario.' };
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);

    // Verificar firma mágica %PDF-
    if (
      bytes.length < 5 ||
      bytes[0] !== 0x25 ||
      bytes[1] !== 0x50 ||
      bytes[2] !== 0x44 ||
      bytes[3] !== 0x46 ||
      bytes[4] !== 0x2d
    ) {
      return { ok: false, error: 'El archivo seleccionado no es un PDF válido.' };
    }

    const { text } = await extractText(bytes, { mergePages: true });
    const fullText = (Array.isArray(text) ? text.join('\n') : String(text || '')).slice(0, 50_000);

    if (!fullText.trim()) {
      return {
        ok: false,
        error: 'El PDF no contiene texto seleccionable. Asegúrate de subir el archivo PDF original entregado por el Lic. Mauro Gómez.',
      };
    }

    const extracted = parsePlanTextDeterministic(fullText);

    if (
      !Number.isFinite(extracted.target_kcal) ||
      !Number.isFinite(extracted.target_protein_g) ||
      extracted.target_kcal < 800 ||
      extracted.target_kcal > 6000 ||
      extracted.target_protein_g < 20 ||
      extracted.target_protein_g > 400
    ) {
      return {
        ok: false,
        error:
          'No se pudieron detectar las calorías finales y proteínas del plan. Verifica que sea el PDF oficial del Plan Alimentario del Lic. Mauro Gómez.',
      };
    }

    // Asegurar que exista el perfil antes de actualizar
    await getOrCreateProfile();

    const sql = getDb();
    const updated = await sql`
      UPDATE public.profiles
      SET
        target_kcal = ${extracted.target_kcal},
        target_protein_g = ${extracted.target_protein_g},
        target_carbs_g = ${extracted.target_carbs_g || Math.round((extracted.target_kcal * 0.45) / 4)},
        target_fats_g = ${extracted.target_fats_g || Math.round((extracted.target_kcal * 0.28) / 9)},
        target_water_ml = ${extracted.target_water_ml},
        plan_allergies = ${extracted.plan_allergies},
        plan_dislikes = ${extracted.plan_dislikes},
        plan_pathologies = ${extracted.plan_pathologies},
        plan_objective = ${extracted.plan_objective},
        plan_uploaded_at = NOW(),
        updated_at = NOW()
      WHERE id = ${userId}
      RETURNING *
    `;

    revalidatePath('/dashboard');
    revalidatePath('/calculator');

    return {
      ok: true,
      profile: mapProfile(updated[0]),
      extracted,
    };
  } catch (err) {
    console.error('Error importando Plan PDF:', err);
    return {
      ok: false,
      error: 'Ocurrió un error al leer el PDF. Intenta nuevamente.',
    };
  }
}

