import { randomUUID } from 'node:crypto';

export function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
}

export async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }

  if (chunks.length === 0) {
    return {};
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('El cuerpo de la peticion no es JSON valido.');
    error.statusCode = 400;
    throw error;
  }
}

export function routeParts(req) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  return {
    pathname: url.pathname,
    query: url.searchParams,
    parts: url.pathname.split('/').filter(Boolean)
  };
}

export function createEntity(payload) {
  return {
    ...payload,
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function updateEntity(current, payload) {
  return {
    ...current,
    ...payload,
    id: current.id,
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString()
  };
}

export function validateRequired(payload, fields) {
  const missing = fields.filter((field) => payload[field] == null || (typeof payload[field] === 'string' && !payload[field].trim()));
  if (missing.length > 0) {
    const error = new Error(`Faltan campos requeridos: ${missing.join(', ')}.`);
    error.statusCode = 422;
    throw error;
  }
}
