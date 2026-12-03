'use server';

import { auth } from '@clerk/nextjs/server';
import { getDb, mapFood } from '@/lib/db';
import {
  cacheOffProductInNeon,
  fetchOffByBarcode,
  OffProductCandidate,
  searchOffArgentina,
} from '@/lib/nutrition/openfoodfacts';
import { Food } from '@/types/nutrition';

const BARCODE_RE = /^\d{6,14}$/;

function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, '\\$&');
}

export async function searchFoods(query: string): Promise<Food[]> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('No autorizado.');
  }

  if (typeof query !== 'string') return [];
  const trimmed = query.trim().slice(0, 80);
  if (!trimmed) return [];

  const sql = getDb();
  const escaped = escapeLike(trimmed);
  const pattern = `%${escaped}%`;

  // Búsqueda inteligente en español:
  // 1) Full-Text Search con diccionario 'spanish' (stemming: nuez <-> nueces, lenteja <-> lentejas, etc.)
  // 2) Coincidencia parcial sin tildes (unaccent) sobre nombre, marca, categoría y sinónimos
  // 3) Similitud difusa por trigramas (pg_trgm) para tolerar errores de tipeo
  const rows = await sql`
    WITH q AS (
      SELECT
        lower(public.f_unaccent(${trimmed})) AS norm_q,
        lower(public.f_unaccent(${escaped})) AS esc_q,
        websearch_to_tsquery('spanish', public.f_unaccent(${trimmed})) AS tsq
    )
    SELECT
      f.*,
      (
        CASE WHEN lower(public.f_unaccent(f.name)) LIKE q.esc_q || '%' ESCAPE '\\' THEN 5.0 ELSE 0.0 END
        + CASE WHEN lower(public.f_unaccent(f.name || ' ' || COALESCE(f.brand, '') || ' ' || COALESCE(f.search_aliases, ''))) LIKE '%' || q.esc_q || '%' ESCAPE '\\' THEN 2.5 ELSE 0.0 END
        + ts_rank(
            to_tsvector('spanish', public.f_unaccent(
              COALESCE(f.name, '') || ' ' || COALESCE(f.brand, '') || ' ' || COALESCE(f.category, '') || ' ' || COALESCE(f.search_aliases, '')
            )),
            q.tsq
          ) * 4.0
        + word_similarity(q.norm_q, lower(public.f_unaccent(COALESCE(f.name, '') || ' ' || COALESCE(f.brand, '')))) * 2.0
      ) AS relevance
    FROM public.foods f, q
    WHERE
      (f.owner_user_id IS NULL OR f.owner_user_id = ${userId})
      AND (
        to_tsvector('spanish', public.f_unaccent(
          COALESCE(f.name, '') || ' ' || COALESCE(f.brand, '') || ' ' || COALESCE(f.category, '') || ' ' || COALESCE(f.search_aliases, '')
        )) @@ q.tsq
        OR lower(public.f_unaccent(
          COALESCE(f.name, '') || ' ' || COALESCE(f.brand, '') || ' ' || COALESCE(f.category, '') || ' ' || COALESCE(f.search_aliases, '')
        )) LIKE lower(public.f_unaccent(${pattern})) ESCAPE '\\'
        OR word_similarity(q.norm_q, lower(public.f_unaccent(COALESCE(f.name, '') || ' ' || COALESCE(f.brand, '')))) > 0.45
      )
    ORDER BY relevance DESC, f.is_official DESC, f.name ASC
    LIMIT 12
  `;

  return rows.map((row) => mapFood(row));
}

export async function searchGondolaLive(query: string): Promise<OffProductCandidate[]> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('No autorizado.');
  }

  if (typeof query !== 'string') return [];
  const trimmed = query.trim().slice(0, 80);
  if (trimmed.length < 2) return [];

  return await searchOffArgentina(trimmed);
}

export async function selectGondolaProduct(candidate: OffProductCandidate): Promise<Food> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('No autorizado.');
  }

  const barcode = typeof candidate?.barcode === 'string' ? candidate.barcode.trim() : '';
  if (!BARCODE_RE.test(barcode)) {
    throw new Error('Código de barras inválido.');
  }

  // Re-validar siempre desde Open Food Facts en el servidor para no confiar en valores del cliente
  const verified = await fetchOffByBarcode(barcode);
  if (!verified) {
    throw new Error('No se pudo verificar el producto en Open Food Facts.');
  }

  return await cacheOffProductInNeon(verified);
}

export async function getFoodByBarcode(barcode: string): Promise<Food | null> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('No autorizado.');
  }

  if (typeof barcode !== 'string') return null;
  const trimmed = barcode.trim();
  if (!BARCODE_RE.test(trimmed)) return null;

  const sql = getDb();
  const rows = await sql`
    SELECT *
    FROM public.foods
    WHERE barcode = ${trimmed}
      AND (owner_user_id IS NULL OR owner_user_id = ${userId})
    LIMIT 1
  `;

  if (rows.length > 0) {
    return mapFood(rows[0]);
  }

  // Fallback en vivo: buscar el código EAN en Open Food Facts y cachearlo en Neon
  const offProduct = await fetchOffByBarcode(trimmed);
  if (!offProduct) return null;

  return await cacheOffProductInNeon(offProduct);
}
