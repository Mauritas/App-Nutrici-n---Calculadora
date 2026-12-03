'use server';

import { auth } from '@clerk/nextjs/server';
import { getDb } from '@/lib/db';
import { WaterLog } from '@/types/nutrition';
import { getOrCreateProfile } from './profile';

export async function getTodayWaterLog(): Promise<WaterLog> {
  const { userId } = await auth();
  if (!userId) {
    return { log_date: new Date().toISOString().slice(0, 10), amount_ml: 0, target_ml: 2500 };
  }

  const profile = await getOrCreateProfile();
  const targetMl = profile?.target_water_ml ?? 2500;
  const sql = getDb();

  const rows = await sql`
    SELECT log_date::text AS log_date, amount_ml
    FROM public.water_logs
    WHERE user_id = ${userId} AND log_date = CURRENT_DATE
    LIMIT 1
  `;

  if (rows.length > 0) {
    return {
      log_date: String(rows[0].log_date),
      amount_ml: Number(rows[0].amount_ml),
      target_ml: targetMl,
    };
  }

  return {
    log_date: new Date().toISOString().slice(0, 10),
    amount_ml: 0,
    target_ml: targetMl,
  };
}

export async function setTodayWaterIntake(amountMl: number): Promise<WaterLog> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('No autorizado.');
  }

  const profile = await getOrCreateProfile();
  const targetMl = profile?.target_water_ml ?? 2500;
  const numericAmount = Number(amountMl);
  const safeAmount = Number.isFinite(numericAmount)
    ? Math.max(0, Math.min(10000, Math.round(numericAmount)))
    : 0;
  const sql = getDb();

  const rows = await sql`
    INSERT INTO public.water_logs (user_id, log_date, amount_ml, updated_at)
    VALUES (${userId}, CURRENT_DATE, ${safeAmount}, NOW())
    ON CONFLICT (user_id, log_date) DO UPDATE SET
      amount_ml = ${safeAmount},
      updated_at = NOW()
    RETURNING log_date::text AS log_date, amount_ml
  `;

  return {
    log_date: String(rows[0].log_date),
    amount_ml: Number(rows[0].amount_ml),
    target_ml: targetMl,
  };
}

