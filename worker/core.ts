export type Mode = '1v2' | '2v2' | '3v3';

export const MODES: readonly Mode[] = ['1v2', '2v2', '3v3'];
export const MODE_SIZES: Record<Mode, { p1: number; p2: number }> = {
  '1v2': { p1: 1, p2: 2 },
  '2v2': { p1: 2, p2: 2 },
  '3v3': { p1: 3, p2: 3 },
};

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;

export interface Room {
  mode: Mode;
  p1: string[];
  seed: number;
  p2: string[] | null;
  createdAt: number;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export function generateCode(rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    const index = Math.min(CODE_ALPHABET.length - 1, Math.floor(rng() * CODE_ALPHABET.length));
    code += CODE_ALPHABET[index];
  }
  return code;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string' && item.length > 0);
}

function hasDuplicates(values: readonly string[]): boolean {
  return new Set(values).size !== values.length;
}

export function isMode(value: unknown): value is Mode {
  return typeof value === 'string' && (MODES as readonly string[]).includes(value);
}

export function validateP1(mode: Mode, p1: unknown): Result<string[]> {
  if (!isStringArray(p1)) return { ok: false, error: 'invalid_p1' };
  if (p1.length !== MODE_SIZES[mode].p1) return { ok: false, error: 'invalid_p1_size' };
  if (hasDuplicates(p1)) return { ok: false, error: 'duplicate_p1' };
  return { ok: true, value: [...p1] };
}

export function validateP2(mode: Mode, p1: readonly string[], p2: unknown): Result<string[]> {
  if (!isStringArray(p2)) return { ok: false, error: 'invalid_p2' };
  if (p2.length !== MODE_SIZES[mode].p2) return { ok: false, error: 'invalid_p2_size' };
  if (hasDuplicates(p2)) return { ok: false, error: 'duplicate_p2' };
  if (p2.some((id) => p1.includes(id))) return { ok: false, error: 'p2_overlaps_p1' };
  return { ok: true, value: [...p2] };
}

export function parseCreateRoom(body: unknown, now: number = Date.now()): Result<Room> {
  if (!isRecord(body)) return { ok: false, error: 'invalid_body' };
  if (!isMode(body.mode)) return { ok: false, error: 'invalid_mode' };
  if (typeof body.seed !== 'number' || !Number.isFinite(body.seed)) {
    return { ok: false, error: 'invalid_seed' };
  }
  const p1 = validateP1(body.mode, body.p1);
  if (!p1.ok) return p1;
  return {
    ok: true,
    value: { mode: body.mode, p1: p1.value, seed: body.seed, p2: null, createdAt: now },
  };
}

export function parseP2(body: unknown, mode: Mode, p1: readonly string[]): Result<string[]> {
  if (!isRecord(body)) return { ok: false, error: 'invalid_body' };
  return validateP2(mode, p1, body.p2);
}
