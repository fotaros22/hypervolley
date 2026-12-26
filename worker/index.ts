import { generateCode, parseCreateRoom, parseP2 } from './core';
import type { Room } from './core';

interface KVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

interface Env {
  ROOMS: KVNamespace;
}

const TTL_SECONDS = 86400;
const MAX_CODE_ATTEMPTS = 5;

function isAllowedOrigin(origin: string): boolean {
  return /^https:\/\/([a-z0-9-]+\.)+github\.io$/i.test(origin) || /^http:\/\/localhost(:\d+)?$/i.test(origin);
}

function corsHeaders(origin: string | null): Record<string, string> {
  if (!origin || !isAllowedOrigin(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

function json(data: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  });
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

async function createRoom(request: Request, env: Env, origin: string | null): Promise<Response> {
  const parsed = parseCreateRoom(await readJson(request));
  if (!parsed.ok) return json({ error: parsed.error }, 400, origin);
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const code = generateCode();
    const key = `room:${code}`;
    if ((await env.ROOMS.get(key)) !== null) continue;
    await env.ROOMS.put(key, JSON.stringify(parsed.value), { expirationTtl: TTL_SECONDS });
    return json({ code }, 200, origin);
  }
  return json({ error: 'code_generation_failed' }, 500, origin);
}

async function getRoom(env: Env, key: string, origin: string | null): Promise<Response> {
  const raw = await env.ROOMS.get(key);
  if (raw === null) return json({ error: 'not_found' }, 404, origin);
  return new Response(raw, {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  });
}

async function joinRoom(
  key: string,
  request: Request,
  env: Env,
  origin: string | null,
): Promise<Response> {
  const raw = await env.ROOMS.get(key);
  if (raw === null) return json({ error: 'not_found' }, 404, origin);
  const room = JSON.parse(raw) as Room;
  if (room.p2 !== null) return json({ error: 'already_joined' }, 400, origin);
  const parsed = parseP2(await readJson(request), room.mode, room.p1);
  if (!parsed.ok) return json({ error: parsed.error }, 400, origin);
  const next: Room = { ...room, p2: parsed.value };
  await env.ROOMS.put(key, JSON.stringify(next), { expirationTtl: TTL_SECONDS });
  return json({ ok: true }, 200, origin);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const { pathname } = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (pathname === '/health') {
      if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405, origin);
      return json({ ok: true }, 200, origin);
    }
    if (pathname === '/room') {
      if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, origin);
      return createRoom(request, env, origin);
    }
    const match = pathname.match(/^\/room\/([^/]+)$/);
    if (match) {
      const code = decodeURIComponent(match[1]).toUpperCase();
      const key = `room:${code}`;
      if (request.method === 'GET') return getRoom(env, key, origin);
      if (request.method === 'PUT') return joinRoom(key, request, env, origin);
      return json({ error: 'method_not_allowed' }, 405, origin);
    }
    return json({ error: 'not_found' }, 404, origin);
  },
};
