// Uso (desde la carpeta backend/):
//   npm run supabase:check     -> verifica la conexion y las 5 tablas
//   npm run supabase:migrate   -> sube los datos de data/db.json a Supabase (no borra nada)
import '../src/env.js';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const tables = {
  medications: 'medications',
  patients: 'patients',
  prescriptions: 'prescriptions',
  adherenceRecords: 'adherence_records',
  reminderRecords: 'reminder_records',
};

const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key || url.includes('tu-proyecto') || key.startsWith('tu_')) {
  console.error('Falta configurar backend/.env con tu SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY reales.');
  process.exit(1);
}
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

async function check() {
  let ok = true;
  for (const table of Object.values(tables)) {
    try {
      const res = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, { headers });
      if (res.ok) console.log(`  OK     ${table}`);
      else {
        ok = false;
        const hint = res.status === 401 ? 'clave incorrecta' : res.status === 404 ? 'la tabla no existe: ejecuta supabase/schema.sql' : await res.text();
        console.log(`  ERROR  ${table} (${res.status}) ${hint}`);
      }
    } catch (error) {
      ok = false;
      console.log(`  ERROR  ${table}: no se pudo conectar (${error.cause?.code || error.message}). Revisa SUPABASE_URL.`);
    }
  }
  return ok;
}

async function migrate() {
  const dbPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'db.json');
  let data;
  try {
    data = JSON.parse(await readFile(dbPath, 'utf8'));
  } catch {
    console.log('No hay data/db.json; nada que migrar.');
    return;
  }
  // Orden por dependencias: primero medicamentos y pacientes, luego recetas y registros.
  for (const [collection, table] of Object.entries(tables)) {
    const rows = (data[collection] || []).map((entity) => ({ id: entity.id, data: entity }));
    if (!rows.length) { console.log(`  -      ${table}: 0 registros`); continue; }
    const res = await fetch(`${url}/rest/v1/${table}`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows),
    });
    if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
    console.log(`  OK     ${table}: ${rows.length} registros subidos`);
  }
}

console.log(`Supabase: ${url}`);
if (!(await check())) process.exit(1);
if (process.argv.includes('--migrate')) {
  console.log('Migrando data/db.json...');
  await migrate();
}
console.log('Listo.');
