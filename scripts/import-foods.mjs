import fs from 'node:fs';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';
import * as XLSX from 'xlsx';

// Cargar DATABASE_URL desde .env.local si no está en process.env
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^([^#=]+)=(.*)$/);
    if (match) {
      const key = match[1].trim();
      const val = match[2].trim().replace(/^["']|["']$/g, '');
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('❌ Falta DATABASE_URL en .env.local');
  process.exit(1);
}

const sql = neon(databaseUrl);

const USER_AGENT = 'CalculoComidasApp/1.0 (Consultorio Lic. Mauro Gomez)';

const ARGENFOODS_FILES = [
  { file: 'Carnes.xls', category: 'Carnes' },
  { file: 'Cereales.xls', category: 'Cereales' },
  { file: 'Frutas.xls', category: 'Frutas' },
  { file: 'Grasas.xls', category: 'Grasas y Aceites' },
  { file: 'Huevo.xls', category: 'Huevos' },
  { file: 'Leche.xls', category: 'Lácteos' },
  { file: 'Misc.xls', category: 'Misceláneas' },
  { file: 'Pescados.xls', category: 'Pescados y Mariscos' },
  { file: 'ProdAz.xls', category: 'Azúcares y Dulces' },
  { file: 'Vegetales.xls', category: 'Verduras y Legumbres' },
];

// Códigos de barras clave de góndola argentina (tendencias proteicas y básicos)
const FEATURED_OFF_BARCODES = [
  '7790742358608', // La Serenísima Leche Protein
  '7790742214102', // La Serenísima Leche Protein Chocolate
  '7798338291803', // Las Tres Niñas Vida Activa Leche con Proteína
  '7790742343703', // La Serenísima Leche Descremada
  '7791337601017', // Yogurísimo / Ser
  '7790742172105', // La Serenísima Protein variante
];

const OFF_SEARCH_QUERIES = [
  { label: 'Top Argentina', url: 'https://world.openfoodfacts.org/api/v2/search?countries_tags_en=argentina&sort_by=unique_scans_n&page_size=100&page=1&fields=code,product_name,brands,categories,nutriments' },
  { label: 'Top Argentina p2', url: 'https://world.openfoodfacts.org/api/v2/search?countries_tags_en=argentina&sort_by=unique_scans_n&page_size=100&page=2&fields=code,product_name,brands,categories,nutriments' },
  { label: 'La Serenísima', url: 'https://world.openfoodfacts.org/api/v2/search?countries_tags_en=argentina&brands_tags=la-serenisima&sort_by=unique_scans_n&page_size=60&fields=code,product_name,brands,categories,nutriments' },
  { label: 'Las Tres Niñas', url: 'https://world.openfoodfacts.org/api/v2/search?countries_tags_en=argentina&brands_tags=las-tres-ninas&sort_by=unique_scans_n&page_size=40&fields=code,product_name,brands,categories,nutriments' },
  { label: 'Proteicos AR', url: 'https://ar.openfoodfacts.org/cgi/search.pl?search_terms=protein&search_simple=1&action=process&json=1&page_size=60&fields=code,product_name,brands,categories,nutriments' },
  { label: 'Yogures y Quesos AR', url: 'https://world.openfoodfacts.org/api/v2/search?countries_tags_en=argentina&brands_tags=yogurisimo,ser,casancrem,ilolay,tregar,milkaut&sort_by=unique_scans_n&page_size=60&fields=code,product_name,brands,categories,nutriments' },
  { label: 'Panes y Cereales AR', url: 'https://world.openfoodfacts.org/api/v2/search?countries_tags_en=argentina&brands_tags=fargo,bimbo,gallo,lucchetti,quaker,granix&sort_by=unique_scans_n&page_size=60&fields=code,product_name,brands,categories,nutriments' },
];

function parseNum(val, max = 9999) {
  if (val === null || val === undefined) return 0;
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val < 0) return 0;
    return Math.min(Math.round(val * 100) / 100, max);
  }
  const str = String(val).trim().replace(',', '.');
  if (!str || str === '...' || str === '-' || str.toLowerCase() === 'tr' || str.toLowerCase() === 'nd') {
    return 0;
  }
  const n = parseFloat(str);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(Math.round(n * 100) / 100, max);
}

function buildSearchAliases(name, brand = '', category = '') {
  const text = `${name} ${brand} ${category}`.toLowerCase();
  const aliases = new Set();

  if (/\bprotein|proteín|proteic/i.test(text)) {
    aliases.add('proteica proteico proteina proteinas protein');
  }
  if (/nuez|nueces/i.test(text)) aliases.add('nuez nueces');
  if (/palta|aguacate/i.test(text)) aliases.add('palta aguacate');
  if (/zapallo|calabaza|anco/i.test(text)) aliases.add('zapallo calabaza anco');
  if (/man[ií]|cacahuate/i.test(text)) aliases.add('mani cacahuate');
  if (/poroto|frijol|alubia/i.test(text)) aliases.add('poroto porotos frijol alubia');
  if (/ricota|ricotta/i.test(text)) aliases.add('ricota ricotta');
  if (/yogur/i.test(text)) aliases.add('yogur yogurt yoghurt');
  if (/choclo|ma[ií]z/i.test(text)) aliases.add('choclo maiz');
  if (/batata|boniato|camote/i.test(text)) aliases.add('batata boniato camote');
  if (/papa\b|patata/i.test(text)) aliases.add('papa patata');
  if (/frutilla|fresa/i.test(text)) aliases.add('frutilla fresa');
  if (/durazno|melocot[oó]n/i.test(text)) aliases.add('durazno melocoton');
  if (/anan[aá]|pi[nñ]a/i.test(text)) aliases.add('anana pina');
  if (/tres ni[nñ]as/i.test(text)) aliases.add('las 3 ninas las tres ninas');
  if (/seren[ií]sima/i.test(text)) aliases.add('serenisima la serenisima');

  return aliases.size > 0 ? Array.from(aliases).join(' ') : null;
}

function normalizeOffCategory(rawCategories, name) {
  const c = `${rawCategories || ''} ${name || ''}`.toLowerCase();
  if (/leche|yogur|queso|l[aá]cteo|manteca|crema|ricota|dulce de leche|dairy|milk|cheese/.test(c)) return 'Lácteos';
  if (/pan|gallet|tostad|factura|alfajor|bizcoch|bread|biscuit/.test(c)) return 'Panificados';
  if (/avena|arroz|fideo|pasta|harina|cereal|granola|polenta|quinoa/.test(c)) return 'Cereales';
  if (/pollo|carne|vacun|cerdo|jam[oó]n|at[uú]n|merluza|pescado|salm[oó]n|meat|fish/.test(c)) return 'Carnes y Pescados';
  if (/huevo|egg/.test(c)) return 'Huevos';
  if (/lenteja|garbanzo|poroto|soja|legumbr|arveja/.test(c)) return 'Legumbres';
  if (/nuez|almendra|man[ií]|casta[nñ]a|semilla|ch[ií]a|lino|s[eé]samo/.test(c)) return 'Frutos Secos y Semillas';
  if (/bebida vegetal|leche de almendra|leche de soja|leche de avena|notmilk|silk/.test(c)) return 'Bebidas Vegetales';
  if (/aceite|oliva|girasol|mayonesa/.test(c)) return 'Grasas y Aceites';
  if (/fruta|manzana|banana|naranja|frutilla|pera/.test(c)) return 'Frutas';
  if (/verdura|espinaca|tomate|zanahoria|lechuga|papa|batata|zapallo/.test(c)) return 'Verduras';
  if (/barra|barrita|chocolate|mermelada|miel|az[uú]car|postre/.test(c)) return 'Snacks y Dulces';
  if (/bebida|jugo|gaseosa|agua|infusi[oó]n|yerba|caf[eé]|t[eé]/.test(c)) return 'Bebidas';
  return 'Almacén / Góndola';
}

async function importArgenfoods() {
  console.log('\n📚 1/2 — Importando ARGENFOODS (Universidad Nacional de Luján)...');
  let totalImported = 0;

  for (const { file, category } of ARGENFOODS_FILES) {
    try {
      const url = `https://www.argenfood.unlu.edu.ar/Tablas/Grupo/${file}`;
      const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
      if (!res.ok) {
        console.warn(`  ⚠️ No se pudo descargar ${file} (${res.status})`);
        continue;
      }

      const buf = Buffer.from(await res.arrayBuffer());
      const wb = XLSX.read(buf, { type: 'buffer' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });

      // Ubicar fila de códigos de columna ('2*1' = Kcal, '3*1' = Proteínas) o fila de tags (<ENERC>)
      let codeRowIdx = rows.findIndex(
        (r) => Array.isArray(r) && Array.from(r).some((c) => String(c || '').trim() === '2*1')
      );
      let tagRowIdx = codeRowIdx - 1;

      if (codeRowIdx === -1) {
        tagRowIdx = rows.findIndex(
          (r) => Array.isArray(r) && Array.from(r).some((c) => String(c || '').toUpperCase().includes('<ENERC>'))
        );
        codeRowIdx = tagRowIdx;
      }

      if (codeRowIdx === -1) {
        console.warn(`  ⚠️ Formato no reconocido en ${file}`);
        continue;
      }

      const codeRow = Array.from(rows[codeRowIdx] || [], (c) => String(c || '').trim());
      const tagRow = Array.from(rows[tagRowIdx] || [], (c) => String(c || '').trim());

      const idxOf = (code, fallbackTag) => {
        const i = codeRow.indexOf(code);
        if (i !== -1) return i;
        if (fallbackTag) {
          return tagRow.findIndex((t) => (t || '').toUpperCase().includes(fallbackTag));
        }
        return -1;
      };

      const colKcal = idxOf('2*1', 'ENERC');
      const colProt = idxOf('3*1', 'PROTCNT');
      const colFat = idxOf('4*1', 'FAT');
      const colCarb = idxOf('6*1', 'CHOCDF');
      const colFiber = tagRow.findIndex((t) => (t || '').toUpperCase().includes('FIBTG'));
      const colNa = idxOf('13*1', '<NA>');
      const colK = idxOf('14*1', '<K>');
      const colCa = idxOf('15*1', '<CA>');
      const colFe = idxOf('17*1', '<FE>');
      const colZn = idxOf('18*1', '<ZN>');
      const colVitC = idxOf('24*1', '<VITC>');

      let fileCount = 0;

      for (let i = codeRowIdx + 1; i < rows.length; i++) {
        const row = rows[i];
        if (!Array.isArray(row) || row.length < 6) continue;

        const foodNum = row[0];
        const rawName = row[1];
        if (!rawName || typeof rawName !== 'string') continue;

        const numId = parseInt(String(foodNum), 10);
        if (!Number.isFinite(numId)) continue;

        const name = rawName.replace(/\s+/g, ' ').trim();
        if (name.length < 2) continue;

        const kcal = parseNum(colKcal >= 0 ? row[colKcal] : 0, 9999);
        const prot = parseNum(colProt >= 0 ? row[colProt] : 0, 100);
        const fat = parseNum(colFat >= 0 ? row[colFat] : 0, 100);
        const carb = parseNum(colCarb >= 0 ? row[colCarb] : 0, 100);

        // Descartar filas sin datos nutricionales útiles
        if (kcal === 0 && prot === 0 && fat === 0 && carb === 0) continue;

        // Nota: en algunos XLS de ARGENFOODS <FIBTG> está desfasado en cabecera respecto a codeRow
        const fiber =
          colFiber >= 0 && codeRow[colFiber] !== '13*1' && codeRow[colFiber] !== '5*1'
            ? parseNum(row[colFiber], 100)
            : 0;

        const sodium = parseNum(colNa >= 0 ? row[colNa] : 0, 50000);
        const potassium = parseNum(colK >= 0 ? row[colK] : 0, 50000);
        const calcium = parseNum(colCa >= 0 ? row[colCa] : 0, 50000);
        const iron = parseNum(colFe >= 0 ? row[colFe] : 0, 500);
        const zinc = parseNum(colZn >= 0 ? row[colZn] : 0, 500);
        const vitC = parseNum(colVitC >= 0 ? row[colVitC] : 0, 5000);

        const sourceId = `argenfoods:${file.replace('.xls', '').toLowerCase()}:${numId}`;
        const aliases = buildSearchAliases(name, '', category);

        await sql`
          INSERT INTO public.foods (
            name, category, brand, barcode, serving_size_g,
            energy_kcal, proteins_g, total_carbs_g, total_fats_g,
            saturated_fats_g, sugars_g, fiber_g, sodium_mg,
            calcium_mg, iron_mg, potassium_mg, zinc_mg, vitamin_c_mg,
            source, source_id, search_aliases, is_official
          )
          VALUES (
            ${name}, ${category}, ${null}, ${null}, 100.00,
            ${kcal}, ${prot}, ${carb}, ${fat},
            0.00, 0.00, ${fiber}, ${sodium},
            ${calcium}, ${iron}, ${potassium}, ${zinc}, ${vitC},
            'argenfoods', ${sourceId}, ${aliases}, true
          )
          ON CONFLICT (source_id) DO UPDATE SET
            name = EXCLUDED.name,
            category = EXCLUDED.category,
            energy_kcal = EXCLUDED.energy_kcal,
            proteins_g = EXCLUDED.proteins_g,
            total_carbs_g = EXCLUDED.total_carbs_g,
            total_fats_g = EXCLUDED.total_fats_g,
            fiber_g = EXCLUDED.fiber_g,
            sodium_mg = EXCLUDED.sodium_mg,
            calcium_mg = EXCLUDED.calcium_mg,
            iron_mg = EXCLUDED.iron_mg,
            potassium_mg = EXCLUDED.potassium_mg,
            zinc_mg = EXCLUDED.zinc_mg,
            vitamin_c_mg = EXCLUDED.vitamin_c_mg,
            search_aliases = EXCLUDED.search_aliases
        `;

        fileCount++;
        totalImported++;
      }

      console.log(`  ✅ ${file} (${category}): ${fileCount} alimentos`);
    } catch (err) {
      console.warn(`  ⚠️ Error procesando ${file}:`, err.message);
    }
  }

  console.log(`📚 Total ARGENFOODS cargados: ${totalImported}`);
  return totalImported;
}

function extractOffProduct(p) {
  if (!p || !p.code || !p.product_name) return null;
  const code = String(p.code).trim();
  const name = String(p.product_name).replace(/\s+/g, ' ').trim();
  if (name.length < 2 || code.length < 6) return null;

  const n = p.nutriments || {};
  const kcal = parseNum(
    n['energy-kcal_100g'] ?? (n['energy-kj_100g'] ? Number(n['energy-kj_100g']) / 4.184 : 0),
    950
  );
  const prot = parseNum(n.proteins_100g, 100);
  const carb = parseNum(n.carbohydrates_100g, 100);
  const fat = parseNum(n.fat_100g, 100);

  if (kcal === 0 && prot === 0 && carb === 0 && fat === 0) return null;

  const satFat = parseNum(n['saturated-fat_100g'], 100);
  const sugars = parseNum(n.sugars_100g, 100);
  const fiber = parseNum(n.fiber_100g, 100);

  const sodiumG = n.sodium_100g != null ? Number(n.sodium_100g) : n.salt_100g != null ? Number(n.salt_100g) / 2.5 : 0;
  const sodiumMg = parseNum(sodiumG * 1000, 50000);
  const calciumMg = parseNum((Number(n.calcium_100g) || 0) * 1000, 50000);
  const ironMg = parseNum((Number(n.iron_100g) || 0) * 1000, 500);
  const potassiumMg = parseNum((Number(n.potassium_100g) || 0) * 1000, 50000);
  const vitCMg = parseNum((Number(n['vitamin-c_100g']) || 0) * 1000, 5000);

  const brand = p.brands ? String(p.brands).split(',')[0].trim() : null;
  const category = normalizeOffCategory(p.categories, name);
  const aliases = buildSearchAliases(name, brand || '', category);

  return {
    name,
    category,
    brand,
    barcode: code,
    kcal,
    prot,
    carb,
    fat,
    satFat,
    sugars,
    fiber,
    sodiumMg,
    calciumMg,
    ironMg,
    potassiumMg,
    vitCMg,
    sourceId: `off:${code}`,
    aliases,
  };
}

async function upsertOffFood(item) {
  await sql`
    INSERT INTO public.foods (
      name, category, brand, barcode, serving_size_g,
      energy_kcal, proteins_g, total_carbs_g, total_fats_g,
      saturated_fats_g, sugars_g, fiber_g, sodium_mg,
      calcium_mg, iron_mg, potassium_mg, zinc_mg, vitamin_c_mg,
      source, source_id, search_aliases, is_official
    )
    VALUES (
      ${item.name}, ${item.category}, ${item.brand}, ${item.barcode}, 100.00,
      ${item.kcal}, ${item.prot}, ${item.carb}, ${item.fat},
      ${item.satFat}, ${item.sugars}, ${item.fiber}, ${item.sodiumMg},
      ${item.calciumMg}, ${item.ironMg}, ${item.potassiumMg}, 0.00, ${item.vitCMg},
      'openfoodfacts', ${item.sourceId}, ${item.aliases}, false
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
  `;
}

async function importOpenFoodFactsArgentina() {
  console.log('\n🛒 2/2 — Importando productos de góndola argentina (Open Food Facts)...');
  const seenBarcodes = new Set();
  let totalImported = 0;

  // 1. Códigos destacados (leches proteicas, etc.)
  for (const ean of FEATURED_OFF_BARCODES) {
    try {
      const res = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=code,product_name,brands,categories,nutriments`,
        { headers: { 'User-Agent': USER_AGENT } }
      );
      if (!res.ok) continue;
      const data = await res.json();
      if (data.status === 1 && data.product) {
        const item = extractOffProduct(data.product);
        if (item && !seenBarcodes.has(item.barcode)) {
          await upsertOffFood(item);
          seenBarcodes.add(item.barcode);
          totalImported++;
          console.log(`  ⭐ Destacado: ${item.name} (${item.brand || 'Sin marca'}) [${item.barcode}]`);
        }
      }
    } catch (err) {
      console.warn(`  ⚠️ Error en EAN ${ean}:`, err.message);
    }
  }

  // 2. Lotes curados de góndola argentina
  for (const q of OFF_SEARCH_QUERIES) {
    try {
      const res = await fetch(q.url, { headers: { 'User-Agent': USER_AGENT } });
      if (!res.ok) {
        console.warn(`  ⚠️ Consulta "${q.label}" devolvió ${res.status}`);
        continue;
      }
      const data = await res.json();
      const products = Array.isArray(data.products) ? data.products : [];
      let batchCount = 0;

      for (const p of products) {
        const item = extractOffProduct(p);
        if (!item || seenBarcodes.has(item.barcode)) continue;
        try {
          await upsertOffFood(item);
          seenBarcodes.add(item.barcode);
          batchCount++;
          totalImported++;
        } catch {
          // Ignorar conflictos puntuales de source_id
        }
      }

      console.log(`  ✅ ${q.label}: ${batchCount} productos cargados`);
    } catch (err) {
      console.warn(`  ⚠️ Error en consulta "${q.label}":`, err.message);
    }
  }

  console.log(`🛒 Total Open Food Facts Argentina cargados: ${totalImported}`);
  return totalImported;
}

async function main() {
  const onlyArgenfoods = process.argv.includes('--argenfoods');
  const onlyOff = process.argv.includes('--off');

  const argenCount = onlyOff ? 0 : await importArgenfoods();
  const offCount = onlyArgenfoods ? 0 : await importOpenFoodFactsArgentina();
  const [{ total }] = await sql`SELECT count(*)::int AS total FROM public.foods`;
  console.log(`\n🎉 Importación finalizada! ARGENFOODS: ${argenCount} | Góndola OFF: ${offCount} | Total en Neon: ${total} alimentos.`);
}

main().catch((err) => {
  console.error('❌ Error fatal en importación:', err);
  process.exit(1);
});
