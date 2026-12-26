// Cloudflare Worker (M10)
export const API_BASE = 'https://hypervolley-api.fotarosk22.workers.dev';

export type Mode = '1v2' | '2v2' | '3v3';

export interface Room {
  mode: Mode;
  p1: string[];
  seed: number;
  p2: string[] | null;
  createdAt: number;
}

export const JOIN_CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

export function parseRoomCodeInput(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return JOIN_CODE_PATTERN.test(code) ? code : null;
}

export function parseJoinCode(search: string, hash: string): string | null {
  const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const raw = query.get('join') ?? hashParams.get('join');
  if (raw === null) return null;
  return parseRoomCodeInput(raw);
}

export function hasJoinParam(search: string, hash: string): boolean {
  const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  return query.has('join') || hashParams.has('join');
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error ?? `http_${response.status}`;
  } catch {
    return `http_${response.status}`;
  }
}

export async function createRoom(
  mode: Mode,
  p1: readonly string[],
  seed: number,
): Promise<{ code: string }> {
  const response = await fetch(`${API_BASE}/room`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, p1, seed }),
  });
  if (!response.ok) throw new Error(await errorMessage(response));
  return (await response.json()) as { code: string };
}

export async function getRoom(code: string): Promise<Room | null> {
  const response = await fetch(`${API_BASE}/room/${encodeURIComponent(code)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(await errorMessage(response));
  return (await response.json()) as Room;
}

export async function submitP2(code: string, p2: readonly string[]): Promise<void> {
  const response = await fetch(`${API_BASE}/room/${encodeURIComponent(code)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ p2 }),
  });
  if (!response.ok) throw new Error(await errorMessage(response));
}

export function pollForP2(
  code: string,
  onReady: (room: Room) => void,
  interval = 2000,
  timeout = 10 * 60 * 1000,
): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = Date.now() + timeout;

  const stop = (): void => {
    stopped = true;
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };

  const poll = async (): Promise<void> => {
    if (stopped) return;
    try {
      const room = await getRoom(code);
      if (stopped) return;
      if (room?.p2) {
        stop();
        onReady(room);
        return;
      }
    } catch {
      void 0;
    }
    if (stopped) return;
    if (Date.now() >= deadline) {
      stop();
      return;
    }
    timer = setTimeout(() => void poll(), interval);
  };

  timer = setTimeout(() => void poll(), interval);
  return stop;
}
