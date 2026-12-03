import fs from 'node:fs';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';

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

async function runSqlFile(relativePath) {
  const fullPath = path.resolve(process.cwd(), relativePath);
  const content = fs
    .readFileSync(fullPath, 'utf8')
    .replace(/^--.*$/gm, '');
  const statements = content
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  for (const stmt of statements) {
    await sql.query(stmt);
  }
}

async function main() {
  console.log('⏳ Ejecutando db/schema.sql en Neon...');
  await runSqlFile('db/schema.sql');
  console.log('✅ Esquema creado correctamente.');

  console.log('⏳ Ejecutando db/seed.sql en Neon...');
  await runSqlFile('db/seed.sql');
  console.log('✅ Alimentos iniciales cargados (20 ítems).');
}

main().catch((err) => {
  console.error('❌ Error al inicializar Neon:', err);
  process.exit(1);
});

