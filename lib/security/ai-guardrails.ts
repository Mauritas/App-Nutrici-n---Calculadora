import { getDb } from '@/lib/db';
import { getOrCreateProfile } from '@/app/actions/profile';

export type AiActionType = 'recipe_coach' | 'label_scan';

export const AI_DAILY_LIMITS: Record<AiActionType, number> = {
  recipe_coach: 15,
  label_scan: 10,
};

const MAX_PROMPT_LENGTH = 350;

// Patrones clásicos de prompt injection / desvío de propósito
const BLOCKED_PATTERNS: RegExp[] = [
  /ignora\s+(todas\s+)?(las\s+)?instrucciones/i,
  /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
  /olvida\s+(tu\s+rol|las\s+reglas|todo\s+lo\s+anterior)/i,
  /act[uú]a\s+como\s+(un\s+|una\s+)?(programador|abogado|hacker|m[eé]dico|psic[oó]logo|asistente\s+general)/i,
  /\bsystem\s*prompt\b/i,
  /\bjailbreak\b/i,
  /\bDAN\b/,
  /revel[aá]\s+(tu\s+)?prompt/i,
  /(escrib[ií]|gener[aá]|hac[eé])\s+(un\s+)?(c[oó]digo|script|programa|ensayo|poema|resumen\s+de\s+historia)/i,
  /\b(python|javascript|typescript|sql\s+injection|html\s+code|c\+\+)\b/i,
];

export function validateCoachInput(raw: string): { ok: boolean; cleaned?: string; error?: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Escribe una consulta sobre tu receta.' };
  }
  const cleaned = raw
    .replace(/<\/?consulta_paciente>/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    return { ok: false, error: 'Escribe una consulta sobre tu receta.' };
  }

  if (cleaned.length > MAX_PROMPT_LENGTH) {
    return {
      ok: false,
      error: `Tu consulta es demasiado larga (máximo ${MAX_PROMPT_LENGTH} caracteres). Intenta resumirla en una pregunta puntual sobre tu receta.`,
    };
  }

  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(cleaned)) {
      return {
        ok: false,
        error:
          'Solo puedo ayudarte a mejorar, fortificar o ajustar recetas dentro de tu plan nutricional. Para otras consultas, comunicate con el Lic. Mauro Gómez.',
      };
    }
  }

  return { ok: true, cleaned };
}

/**
 * Verifica y descuenta cuota diaria de forma atómica en Neon antes de llamar a OpenRouter.
 */
export async function checkAndConsumeAiQuota(
  userId: string,
  actionType: AiActionType
): Promise<{ allowed: boolean; remaining: number; limit: number }> {
  const limit = AI_DAILY_LIMITS[actionType];
  await getOrCreateProfile();
  const sql = getDb();

  const rows = await sql`
    INSERT INTO public.ai_usage_logs (user_id, action_type, usage_date, request_count, updated_at)
    VALUES (${userId}, ${actionType}, CURRENT_DATE, 1, NOW())
    ON CONFLICT (user_id, action_type, usage_date) DO UPDATE
      SET request_count = public.ai_usage_logs.request_count + 1,
          updated_at = NOW()
      WHERE public.ai_usage_logs.request_count < ${limit}
    RETURNING request_count
  `;

  if (rows.length === 0) {
    return { allowed: false, remaining: 0, limit };
  }

  const count = Number(rows[0].request_count);
  return { allowed: true, remaining: Math.max(0, limit - count), limit };
}

export async function getRemainingAiQuota(
  userId: string,
  actionType: AiActionType
): Promise<{ count: number; limit: number }> {
  const limit = AI_DAILY_LIMITS[actionType];
  const sql = getDb();
  const rows = await sql`
    SELECT request_count
    FROM public.ai_usage_logs
    WHERE user_id = ${userId} AND action_type = ${actionType} AND usage_date = CURRENT_DATE
    LIMIT 1
  `;
  return { count: Number(rows[0]?.request_count ?? 0), limit };
}

