import { mkdir, readFile, writeFile, open, unlink, rename } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDbPath = path.resolve(__dirname, '..', 'data', 'db.json');

const initialState = {
  medications: [],
  patients: [],
  prescriptions: [],
  pharmacies: [],
  adherenceRecords: [],
  reminderRecords: [],
  pushSubscriptions: []
};

export class JsonStore {
  constructor(dbPath = process.env.DB_PATH || defaultDbPath) {
    this.dbPath = dbPath;
  }

  async read() {
    try {
      const raw = await readFile(this.dbPath, 'utf8');
      return { ...initialState, ...JSON.parse(raw) };
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
      await this.write(initialState);
      return { ...initialState };
    }
  }

  async write(data) {
    await mkdir(path.dirname(this.dbPath), { recursive: true });
    const temporary = `${this.dbPath}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(data, null, 2), 'utf8');
    await rename(temporary, this.dbPath);
  }

  async mutate(collection, action) {
    await mkdir(path.dirname(this.dbPath), { recursive: true });
    const lockPath = `${this.dbPath}.lock`;
    let lock;
    for (let attempt = 0; attempt < 100; attempt++) {
      try {
        lock = await open(lockPath, 'wx');
        break;
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
    }
    if (!lock) throw new Error('Almacenamiento ocupado. Intenta de nuevo.');
    try {
      const data = await this.read();
      action(data[collection]);
      await this.write(data);
    } finally {
      await lock.close();
      await unlink(lockPath);
    }
  }

  async save(collection, entity, insert = false) {
    await this.mutate(collection, (items) => {
      if (collection === 'adherenceRecords' && items.some((item) => item.prescriptionId === entity.prescriptionId && item.scheduledAt === entity.scheduledAt && item.id !== entity.id)) {
        throw Object.assign(new Error('Esta dosis ya fue registrada.'), { statusCode: 409 });
      }
      const index = items.findIndex((item) => item.id === entity.id);
      if (index < 0) items.push(entity);
      else if (!insert) items[index] = entity;
    });
  }

  async remove(collection, id) {
    await this.mutate(collection, (items) => {
      const index = items.findIndex((item) => item.id === id);
      if (index >= 0) items.splice(index, 1);
    });
  }
}

const tableMap = {
  medications: 'medications',
  patients: 'patients',
  prescriptions: 'prescriptions',
  pharmacies: 'pharmacies',
  adherenceRecords: 'adherence_records',
  reminderRecords: 'reminder_records',
  pushSubscriptions: 'push_subscriptions'
};

export class SupabaseStore {
  constructor({
    url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
  } = {}) {
    if (!url || !key) {
      throw new Error('Configura SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY para usar Supabase.');
    }

    this.url = url.replace(/\/$/, '');
    this.key = key;
  }

  headers(extra = {}) {
    return {
      apikey: this.key,
      Authorization: `Bearer ${this.key}`,
      'Content-Type': 'application/json',
      ...extra
    };
  }

  async request(table, options = {}) {
    const response = await fetch(`${this.url}/rest/v1/${table}${options.query || ''}`, {
      ...options,
      headers: this.headers(options.headers)
    });

    if (!response.ok) {
      throw Object.assign(new Error(response.status === 409 ? 'El registro ya existe.' : `No se pudo guardar o consultar Supabase (${response.status}).`), { statusCode: response.status === 409 ? 409 : 502 });
    }

    if (response.status === 204 || response.headers.get('content-length') === '0') {
      return null;
    }

    const body = await response.text();
    return body ? JSON.parse(body) : null;
  }

  async readCollection(collectionName) {
    const rows = await this.request(tableMap[collectionName], {
      method: 'GET',
      query: '?select=id,data,created_at,updated_at'
    });

    return rows.map((row) => ({
      ...row.data,
      id: row.id,
      createdAt: row.data.createdAt || row.created_at,
      updatedAt: row.data.updatedAt || row.updated_at
    }));
  }

  async read() {
    const entries = await Promise.all(
      Object.keys(tableMap).map(async (collectionName) => {
        return [collectionName, await this.readCollection(collectionName)];
      })
    );

    return Object.fromEntries(entries);
  }

  async save(collectionName, entity, insert = false) {
    await this.request(tableMap[collectionName], {
      method: 'POST',
      headers: { Prefer: `${insert ? '' : 'resolution=merge-duplicates,'}return=minimal` },
      body: JSON.stringify({ id: entity.id, data: entity })
    });
  }

  async remove(collectionName, id) {
    await this.request(tableMap[collectionName], {
      method: 'DELETE', query: `?id=eq.${encodeURIComponent(id)}`,
      headers: { Prefer: 'return=minimal' }
    });
  }
}

export function createStore() {
  if (process.env.USE_SUPABASE === 'false') {
    return new JsonStore();
  }

  if (process.env.USE_SUPABASE === 'true' || process.env.SUPABASE_URL) {
    return new SupabaseStore();
  }

  return new JsonStore();
}
