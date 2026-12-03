import { getDb, mapFood } from '@/lib/db';
import { Food } from '@/types/nutrition';

const USER_AGENT = 'CalculoComidasApp/1.0 (Consultorio Lic. Mauro Gomez)';

function parseNum(val: unknown, max = 9999): number {
  if (val === null || val === undefined) return 0;
  const n = typeof val === 'number' ? val : parseFloat(String(val).replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(Math.round(n * 100) / 100, max);
}

function buildAliases(name: string, brand: string, category: string): string | null {
  const text = `${name} ${brand} ${category}`.toLowerCase();
  const aliases = new Set<string>();
  if (/\bprotein|proteín|proteic/i.test(text)) aliases.add('proteica proteico proteina proteinas protein');
  if (/nuez|nueces/i.test(text)) aliases.add('nuez nueces');
  if (/palta|aguacate/i.test(text)) aliases.add('palta aguacate');
  if (/yogur/i.test(text)) aliases.add('yogur yogurt yoghurt');
  if (/tres ni[nñ]as/i.test(text)) aliases.add('las 3 ninas las tres ninas');
  if (/seren[ií]sima/i.test(text)) aliases.add('serenisima la serenisima');
  return aliases.size > 0 ? Array.from(aliases).join(' ') : null;
}

function normalizeCategory(rawCategories: string | undefined, name: string): string {
  const c = `${rawCategories || ''} ${name}`.toLowerCase();
  if (/leche|yogur|queso|l[aá]cteo|manteca|crema|ricota|dairy|milk|cheese/.test(c)) return 'Lácteos';
  if (/pan|gallet|tostad|alfajor|bizcoch|bread|biscuit/.test(c)) return 'Panificados';
  if (/avena|arroz|fideo|pasta|harina|cereal|granola|polenta|quinoa/.test(c)) return 'Cereales';
  if (/pollo|carne|vacun|cerdo|jam[oó]n|at[uú]n|merluza|pescado|meat|fish/.test(c)) return 'Carnes y Pescados';
  if (/huevo|egg/.test(c)) return 'Huevos';
  if (/lenteja|garbanzo|poroto|soja|legumbr|arveja/.test(c)) return 'Legumbres';
  if (/nuez|almendra|man[ií]|casta[nñ]a|semilla|ch[ií]a|lino/.test(c)) return 'Frutos Secos y Semillas';
  if (/bebida vegetal|leche de almendra|leche de soja|leche de avena|notmilk|silk/.test(c)) return 'Bebidas Vegetales';
  if (/aceite|oliva|girasol|mayonesa/.test(c)) return 'Grasas y Aceites';
  if (/barra|barrita|chocolate|mermelada|miel|az[uú]car|postre/.test(c)) return 'Snacks y Dulces';
  return 'Almacén / Góndola';
}

export interface OffProductCandidate {
  barcode: string;
  name: string;
  brand: string | null;
  category: string;
  energy_kcal: number;
  proteins_g: number;
  total_carbs_g: number;
  total_fats_g: number;
  saturated_fats_g: number;
  sugars_g: number;
  fiber_g: number;
  sodium_mg: number;
  calcium_mg: number;
  iron_mg: number;
  potassium_mg: number;
  vitamin_c_mg: number;
}

interface RawOffProduct {
  code?: string;
  product_name?: string;
  brands?: string;
  categories?: string;
  nutriments?: Record<string, unknown>;
}

function parseRawOffProduct(p: RawOffProduct | undefined): OffProductCandidate | null {
  if (!p?.code || !p?.product_name) return null;
  const barcode = String(p.code).trim();
  const name = String(p.product_name).replace(/\s+/g, ' ').trim();
  if (name.length < 2 || barcode.length < 6) return null;

  const n = p.nutriments || {};
  const kcal = parseNum(
    n['energy-kcal_100g'] ?? (n['energy-kj_100g'] ? Number(n['energy-kj_100g']) / 4.184 : 0),
    950
  );
  const prot = parseNum(n.proteins_100g, 100);
  const carb = parseNum(n.carbohydrates_100g, 100);
  const fat = parseNum(n.fat_100g, 100);
  if (kcal === 0 && prot === 0 && carb === 0 && fat === 0) return null;

  const sodiumG =
    n.sodium_100g != null
      ? Number(n.sodium_100g)
      : n.salt_100g != null
        ? Number(n.salt_100g) / 2.5
        : 0;

  return {
    barcode,
    name,
    brand: p.brands ? String(p.brands).split(',')[0].trim() : null,
    category: normalizeCategory(p.categories, name),
    energy_kcal: kcal,
    proteins_g: prot,
    total_carbs_g: carb,
    total_fats_g: fat,
    saturated_fats_g: parseNum(n['saturated-fat_100g'], 100),
    sugars_g: parseNum(n.sugars_100g, 100),
    fiber_g: parseNum(n.fiber_100g, 100),
    sodium_mg: parseNum(sodiumG * 1000, 50000),
    calcium_mg: parseNum((Number(n.calcium_100g) || 0) * 1000, 50000),
    iron_mg: parseNum((Number(n.iron_100g) || 0) * 1000, 500),
    potassium_mg: parseNum((Number(n.potassium_100g) || 0) * 1000, 50000),
    vitamin_c_mg: parseNum((Number(n['vitamin-c_100g']) || 0) * 1000, 5000),
  };
}

export async function fetchOffByBarcode(barcode: string): Promise<OffProductCandidate | null> {
  const res = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=code,product_name,brands,categories,nutriments`,
    { headers: { 'User-Agent': USER_AGENT }, next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { status?: number; product?: RawOffProduct };
  if (data.status !== 1 || !data.product) return null;
  return parseRawOffProduct(data.product);
}

export async function searchOffArgentina(query: string): Promise<OffProductCandidate[]> {
  const url = `https://ar.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=12&fields=code,product_name,brands,categories,nutriments`;
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { products?: RawOffProduct[] };
  const products = Array.isArray(data.products) ? data.products : [];
  return products
    .map((p) => parseRawOffProduct(p))
    .filter((item): item is OffProductCandidate => item !== null)
    .slice(0, 8);
}

export async function cacheOffProductInNeon(item: OffProductCandidate): Promise<Food> {
  const sql = getDb();
  const sourceId = `off:${item.barcode}`;
  const aliases = buildAliases(item.name, item.brand || '', item.category);

  const rows = await sql`
    INSERT INTO public.foods (
      name, category, brand, barcode, serving_size_g,
      energy_kcal, proteins_g, total_carbs_g, total_fats_g,
      saturated_fats_g, sugars_g, fiber_g, sodium_mg,
      calcium_mg, iron_mg, potassium_mg, zinc_mg, vitamin_c_mg,
      source, source_id, search_aliases, is_official
    )
    VALUES (
      ${item.name}, ${item.category}, ${item.brand}, ${item.barcode}, 100.00,
      ${item.energy_kcal}, ${item.proteins_g}, ${item.total_carbs_g}, ${item.total_fats_g},
      ${item.saturated_fats_g}, ${item.sugars_g}, ${item.fiber_g}, ${item.sodium_mg},
      ${item.calcium_mg}, ${item.iron_mg}, ${item.potassium_mg}, 0.00, ${item.vitamin_c_mg},
      'openfoodfacts', ${sourceId}, ${aliases}, false
    )
    ON CONFLICT (barcode) DO UPDATE SET
      name = EXCLUDED.name,
      category = EXCLUDED.category,
      brand = COALESCE(EXCLUDED.brand, public.foods.brand),
      energy_kcal = EXCLUDED.energy_kcal,
      proteins_g = EXCLUDED.proteins_g,
      total_carbs_g = EXCLUDED.total_carbs_g,
      total_fats_g = EXCLUDED.total_fats_g,
      saturated_fats_g = EXCLUDED.saturated_fats_g,
      sugars_g = EXCLUDED.sugars_g,
      fiber_g = EXCLUDED.fiber_g,
      sodium_mg = EXCLUDED.sodium_mg,
      calcium_mg = EXCLUDED.calcium_mg,
      iron_mg = EXCLUDED.iron_mg,
      potassium_mg = EXCLUDED.potassium_mg,
      vitamin_c_mg = EXCLUDED.vitamin_c_mg,
      search_aliases = EXCLUDED.search_aliases
    WHERE public.foods.is_official = false
    RETURNING *
  `;

  if (rows.length > 0) {
    return mapFood(rows[0]);
  }

  // Si ya existía un alimento oficial con ese código de barras, devolverlo sin sobrescribir
  const existing = await sql`
    SELECT * FROM public.foods WHERE barcode = ${item.barcode} LIMIT 1
  `;
  return mapFood(existing[0]);
}

