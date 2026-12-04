'use server';

import { auth, currentUser } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { getDb, mapProfile } from '@/lib/db';
import { Profile } from '@/types/nutrition';

export async function getOrCreateProfile(): Promise<Profile | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const sql = getDb();
  const existing = await sql`
    SELECT * FROM public.profiles WHERE id = ${userId} LIMIT 1
  `;

  if (existing.length > 0) {
    return mapProfile(existing[0]);
  }

  const user = await currentUser();
  const fullName =
    [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
    user?.emailAddresses?.[0]?.emailAddress?.split('@')[0] ||
    'Paciente';

  const inserted = await sql`
    INSERT INTO public.profiles (id, full_name, target_kcal, target_carbs_g, target_protein_g, target_fats_g)
    VALUES (${userId}, ${fullName}, 2000.00, 250.00, 100.00, 66.00)
    ON CONFLICT (id) DO UPDATE SET updated_at = NOW()
    RETURNING *
  `;

  return mapProfile(inserted[0]);
}

export async function updateProfilePlan(input: {
  target_kcal: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fats_g: number;
  target_water_ml?: number;
}): Promise<Profile> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('No autorizado.');
  }

  // Asegurar que exista el perfil antes de actualizar
  await getOrCreateProfile();

  const clamp = (v: number, min: number, max: number, fallback: number) =>
    Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Math.round(Number(v)))) : fallback;

  const targetKcal = clamp(input.target_kcal, 800, 6000, 2000);
  const targetProtein = clamp(input.target_protein_g, 20, 400, 100);
  const targetCarbs = clamp(input.target_carbs_g, 20, 1000, 250);
  const targetFats = clamp(input.target_fats_g, 15, 300, 66);
  const waterTarget = clamp(input.target_water_ml ?? 2500, 500, 8000, 2500);

  const sql = getDb();
  const updated = await sql`
    UPDATE public.profiles
    SET
      target_kcal = ${targetKcal},
      target_protein_g = ${targetProtein},
      target_carbs_g = ${targetCarbs},
      target_fats_g = ${targetFats},
      target_water_ml = ${waterTarget},
      updated_at = NOW()
    WHERE id = ${userId}
    RETURNING *
  `;

  return mapProfile(updated[0]);
}

export async function updateMealSchedule(input: {
  has_desayuno: boolean;
  has_merienda: boolean;
  colaciones_count: number;
}): Promise<Profile> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('No autorizado.');
  }

  await getOrCreateProfile();

  const hasDesayuno = Boolean(input.has_desayuno);
  const hasMerienda = Boolean(input.has_merienda);
  const colacionesCount = Number.isFinite(Number(input.colaciones_count))
    ? Math.max(0, Math.min(2, Math.round(Number(input.colaciones_count))))
    : 1;

  const sql = getDb();
  const updated = await sql`
    UPDATE public.profiles
    SET
      has_desayuno = ${hasDesayuno},
      has_merienda = ${hasMerienda},
      colaciones_count = ${colacionesCount},
      updated_at = NOW()
    WHERE id = ${userId}
    RETURNING *
  `;

  revalidatePath('/dashboard');
  revalidatePath('/calculator');
  revalidatePath('/recipes');

  return mapProfile(updated[0]);
}

