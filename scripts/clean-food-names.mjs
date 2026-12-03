import fs from 'node:fs';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';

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

const sql = neon(process.env.DATABASE_URL);

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Simplifica nombres técnicos de ARGENFOODS a español argentino natural.
 * Ej: "Huevo, gallina, entero" -> "Huevo entero (gallina)"
 *     "Banana, pulpa, fresca" -> "Banana fresca"
 *     "Trigo, pan francés" -> "Pan francés"
 *     "Ciruela, mermelada" -> "Mermelada de ciruela"
 */
function simplifyFoodName(rawName, source) {
  let name = rawName.replace(/\s+/g, ' ').trim();

  if (source !== 'argenfoods') {
    // Limpieza ligera para productos de góndola / seed
    name = name.replace(/\s+-\s+/g, ' ').replace(/\s+/g, ' ').trim();
    return capitalize(name);
  }

  // Quitar taxonomía latina entre paréntesis (ej: "(Amarantus caudatus)", "(Zea mays spp)")
  name = name.replace(/\s*\([A-Z][a-z]+\s+[a-z]+[^)]*\)/g, '').trim();

  // Casos especiales muy comunes de ARGENFOODS
  if (/^Huevo,\s*gallina,\s*entero/i.test(name)) {
    const rest = name.replace(/^Huevo,\s*gallina,\s*entero,?\s*/i, '').trim();
    return rest ? `Huevo entero (${rest}, gallina)` : 'Huevo entero (gallina)';
  }
  if (/^Huevo,\s*gallina,\s*clara/i.test(name)) {
    return 'Clara de huevo (gallina)';
  }
  if (/^Huevo,\s*gallina,\s*yema/i.test(name)) {
    return 'Yema de huevo (gallina)';
  }
  if (/^Huevo,\s*([^,]+),\s*(.+)$/i.test(name)) {
    const [, animal, part] = name.match(/^Huevo,\s*([^,]+),\s*(.+)$/i);
    return `Huevo ${part.trim()} (${animal.trim()})`;
  }

  // "Fruta, mermelada" -> "Mermelada de fruta"
  if (/^([^,]+),\s*mermelada$/i.test(name)) {
    const [, fruit] = name.match(/^([^,]+),\s*mermelada$/i);
    return `Mermelada de ${fruit.trim().toLowerCase()}`;
  }
  if (/^Batata,\s*dulce$/i.test(name)) return 'Dulce de batata';
  if (/^Leche,\s*dulce de leche$/i.test(name)) return 'Dulce de leche';

  // "Trigo, pan ..." / "Trigo, galletitas ..." / "Trigo, harina ..."
  if (/^Trigo,\s*(pan|gallet|bizcoch|grisin|tallar|fideo|s[eé]mola|salvado)/i.test(name)) {
    const rest = name.replace(/^Trigo,\s*/i, '').replace(/,\s*/g, ' ').replace(/"/g, '').trim();
    return capitalize(rest);
  }
  if (/^Trigo,\s*harina\s*(.*)$/i.test(name)) {
    const [, rest] = name.match(/^Trigo,\s*harina\s*(.*)$/i);
    return `Harina de trigo ${rest.replace(/,\s*/g, ' ').trim()}`.trim();
  }
  if (/^(Centeno|Maiz|Maíz|Cebada),\s*(pan|harina|choclo)\s*(.*)$/i.test(name)) {
    const [, grain, item, rest] = name.match(/^(Centeno|Maiz|Maíz|Cebada),\s*(pan|harina|choclo)\s*(.*)$/i);
    if (item.toLowerCase() === 'choclo') return 'Choclo (maíz)';
    const cleanRest = rest.replace(/,\s*/g, ' ').replace(/"/g, '').trim();
    return capitalize(`${item} de ${grain.toLowerCase()}${cleanRest ? ' ' + cleanRest : ''}`);
  }

  // "Cerdo, jamón cocido" -> "Jamón cocido de cerdo"
  if (/^Cerdo,\s*(jam[oó]n|chorizo|panceta|costilla)(.*)$/i.test(name)) {
    const [, cut, rest] = name.match(/^Cerdo,\s*(jam[oó]n|chorizo|panceta|costilla)(.*)$/i);
    const cleanRest = rest.replace(/^,\s*/, '').replace(/,\s*/g, ' ').trim();
    return capitalize(`${cut} de cerdo${cleanRest ? ' ' + cleanRest : ''}`);
  }

  // "Cuadril, colita" -> "Colita de cuadril"
  if (/^Cuadril,\s*(colita|coraz[oó]n|tapa)$/i.test(name)) {
    const [, part] = name.match(/^Cuadril,\s*(colita|coraz[oó]n|tapa)$/i);
    return `${capitalize(part)} de cuadril`;
  }

  // Limpieza general de partes redundantes en comas
  const parts = name
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p && !/^(pulpa|grano|parte comestible|pulpa y piel|entero)$/i.test(p));

  if (parts.length >= 2) {
    // Ej: "Arroz, blanco, pulido, crudo" -> "Arroz blanco crudo"
    const cleaned = parts
      .filter((p) => !/^pulido$/i.test(p))
      .join(' ')
      .replace(/"/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return capitalize(cleaned);
  }

  return capitalize(name.replace(/"/g, '').replace(/\s+/g, ' ').trim());
}

/**
 * Detecta si un alimento se mide mejor por unidad/medida casera estándar en Argentina.
 */
function detectStandardUnit(name, category) {
  const n = name.toLowerCase();
  const c = (category || '').toLowerCase();

  // Huevos
  if (/clara de huevo/.test(n)) return { label: 'unidad', weight: 33 };
  if (/yema de huevo/.test(n)) return { label: 'unidad', weight: 17 };
  if (/huevo/.test(n) && !/polvo|fideo|pasta|mayonesa/.test(n)) return { label: 'unidad', weight: 50 };

  // Frutas enteras
  if (/banana/.test(n) && !/licuado|chip|dulce/.test(n)) return { label: 'unidad', weight: 120 };
  if (/manzana/.test(n) && !/jugo|compota|dulce|mermelada/.test(n)) return { label: 'unidad', weight: 150 };
  if (/naranja/.test(n) && !/jugo|mermelada|dulce/.test(n)) return { label: 'unidad', weight: 160 };
  if (/mandarina/.test(n)) return { label: 'unidad', weight: 90 };
  if (/pera\b/.test(n) && !/dulce|mermelada/.test(n)) return { label: 'unidad', weight: 150 };
  if (/durazno/.test(n) && !/mermelada|dulce|jugo|bebible|yogur/.test(n)) return { label: 'unidad', weight: 140 };
  if (/ciruela/.test(n) && !/mermelada|dulce/.test(n)) return { label: 'unidad', weight: 60 };
  if (/kiwi/.test(n)) return { label: 'unidad', weight: 75 };
  if (/palta|aguacate/.test(n)) return { label: 'unidad', weight: 150 };
  if (/pomelo/.test(n) && !/jugo/.test(n)) return { label: 'unidad', weight: 200 };
  if (/damasco/.test(n) && !/mermelada/.test(n)) return { label: 'unidad', weight: 45 };
  if (/lim[oó]n/.test(n) && !/jugo|gallet/.test(n)) return { label: 'unidad', weight: 60 };

  // Verduras enteras
  if (/^tomate\b/.test(n) && !/salsa|pur[eé]|extracto/.test(n)) return { label: 'unidad', weight: 130 };
  if (/^papa\b/.test(n) && !/pur[eé]|frita|chip/.test(n)) return { label: 'unidad', weight: 150 };
  if (/^batata\b/.test(n) && !/dulce/.test(n)) return { label: 'unidad', weight: 150 };
  if (/^zanahoria/.test(n)) return { label: 'unidad', weight: 80 };
  if (/^cebolla\b/.test(n)) return { label: 'unidad', weight: 120 };
  if (/choclo/.test(n)) return { label: 'unidad', weight: 150 };

  // Panificados y galletitas
  if (/pan\b/.test(n) && !/rallado|panqueque|panceta/.test(n)) return { label: 'rebanada', weight: 25 };
  if (/tostad/.test(n)) return { label: 'unidad', weight: 10 };
  if (/galletit|bizcoch|vainilla|oblea/.test(n)) return { label: 'unidad', weight: 8 };
  if (/alfajor/.test(n)) return { label: 'unidad', weight: 50 };
  if (/medialuna|factura/.test(n)) return { label: 'unidad', weight: 45 };

  // Hamburguesas / medallones
  if (/hamburguesa|medall[oó]n/.test(n)) return { label: 'unidad', weight: 80 };

  // Fiambres
  if (/jam[oó]n|mortadela|lomito/.test(n)) return { label: 'feta', weight: 20 };

  // Leches y bebidas (vaso 200 ml)
  if ((/^leche\b|bebida vegetal|almendra sin az|yogur bebible/.test(n)) && !/polvo|condensada|dulce de leche/.test(n)) {
    return { label: 'vaso', weight: 200 };
  }
  if (/^yogur/.test(n) && !/bebible/.test(n)) return { label: 'pote', weight: 120 };

  // Aceites, manteca, untables y dulces (cucharada)
  if (/aceite|manteca|margarina|mayonesa/.test(n) && c.includes('grasa')) return { label: 'cucharada', weight: 15 };
  if (/mermelada|dulce de leche|miel|queso blanco|casancrem|untable/.test(n)) return { label: 'cucharada', weight: 20 };

  // Frutos secos (puñado estándar)
  if (/nuez|nueces|almendra|man[ií]|casta[nñ]a/.test(n) && !/leche|bebida|manteca|pasta/.test(n)) {
    return { label: 'puñado', weight: 30 };
  }

  return { label: null, weight: null };
}

async function main() {
  const rows = await sql`SELECT id, name, category, source, search_aliases FROM public.foods`;
  let renamedCount = 0;
  let unitCount = 0;

  const updates = rows.map((row) => {
    const newName = simplifyFoodName(row.name, row.source);
    const unit = detectStandardUnit(newName, row.category);

    const aliasParts = new Set((row.search_aliases || '').split(/\s+/).filter(Boolean));
    if (newName !== row.name) {
      aliasParts.add(row.name.replace(/[,()"]/g, ' ').replace(/\s+/g, ' ').trim());
      renamedCount++;
    }
    if (unit.label) {
      unitCount++;
    }

    const newAliases = aliasParts.size > 0 ? Array.from(aliasParts).join(' ') : null;
    return { id: row.id, newName, unit, newAliases };
  });

  // Ejecutar en lotes paralelos de 25 para máxima velocidad en Neon
  const BATCH_SIZE = 25;
  for (let i = 0; i < updates.length; i += BATCH_SIZE) {
    const batch = updates.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(
        (u) => sql`
          UPDATE public.foods
          SET
            name = ${u.newName},
            unit_label = ${u.unit.label},
            unit_weight_g = ${u.unit.weight},
            search_aliases = ${u.newAliases}
          WHERE id = ${u.id}
        `
      )
    );
  }

  console.log(`✅ Limpieza completada: ${renamedCount} nombres simplificados | ${unitCount} alimentos con unidad estándar asignada (sobre ${rows.length} totales).`);
}

main().catch((err) => {
  console.error('❌ Error:', err);
  process.exit(1);
});

