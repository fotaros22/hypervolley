import { MODE_SIZES } from '../draft/aiPick';
import type { Mode } from '../draft/aiPick';
import { mountTeamDraft } from './matchDraft';
import { createRoom, getRoom, pollForP2, submitP2 } from './matchmaking';
import type { Room } from './matchmaking';
import { renderError, renderRoomPanel, renderStatus } from './matchmakingView';

export interface MatchReady {
  mode: Mode;
  seed: number;
  p1: string[];
  p2: string[];
}

export interface MatchmakingHandlers {
  onMatchReady: (match: MatchReady) => void;
  onBack: () => void;
}

export function mountMatchmakingP1(
  root: HTMLElement,
  mode: Mode,
  seed: number,
  handlers: MatchmakingHandlers,
): () => void {
  let disposed = false;
  let stopPoll: (() => void) | undefined;
  let timer: number | undefined;

  const cleanup = (): void => {
    disposed = true;
    stopPoll?.();
    stopPoll = undefined;
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timer = undefined;
    }
  };

  const finish = (room: Room): void => {
    if (disposed) return;
    stopPoll?.();
    stopPoll = undefined;
    renderStatus(root, 'Opponent ready. Watch.');
    timer = window.setTimeout(() => {
      timer = undefined;
      if (!disposed) {
        handlers.onMatchReady({
          mode: room.mode,
          seed: room.seed,
          p1: room.p1,
          p2: room.p2 ?? [],
        });
      }
    }, 500);
  };

  const create = async (p1: string[]): Promise<void> => {
    renderStatus(root, 'Creating room...');
    try {
      const { code } = await createRoom(mode, p1, seed);
      if (disposed) return;
      renderRoomPanel(root, code, () => {
        cleanup();
        handlers.onBack();
      });
      stopPoll = pollForP2(code, finish);
    } catch {
      if (!disposed) renderError(root, 'Could not create room.', handlers.onBack);
    }
  };

  const size = MODE_SIZES[mode].user;
  mountTeamDraft(root, {
    mode,
    seed,
    size,
    prompt: `P1 PICK 1/${size}`,
    pickLabel: 'PICKED / P1',
    onComplete: (ids) => void create(ids),
  });
  return cleanup;
}

export function mountJoin(
  root: HTMLElement,
  code: string | null,
  handlers: MatchmakingHandlers,
): () => void {
  let disposed = false;
  let timer: number | undefined;

  const cleanup = (): void => {
    disposed = true;
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timer = undefined;
    }
  };

  const start = (room: Room): void => {
    mountTeamDraft(root, {
      mode: room.mode,
      seed: room.seed,
      size: MODE_SIZES[room.mode].ai,
      excludedIds: room.p1,
      excludedLabel: 'P1',
      prompt: 'You are P2. Draft your team.',
      pickLabel: 'PICKED / P2',
      onComplete: (p2) => void submit(room, p2),
    });
  };

  const submit = async (room: Room, p2: string[]): Promise<void> => {
    if (!code) return;
    renderStatus(root, 'Submitting team...');
    try {
      await submitP2(code, p2);
      if (disposed) return;
      renderStatus(root, 'Opponent notified. Watch.');
      timer = window.setTimeout(() => {
        timer = undefined;
        if (!disposed) {
          handlers.onMatchReady({
            mode: room.mode,
            seed: room.seed,
            p1: room.p1,
            p2,
          });
        }
      }, 500);
    } catch {
      if (!disposed) renderError(root, 'Could not submit team.', handlers.onBack);
    }
  };

  const load = async (): Promise<void> => {
    if (!code) {
      renderError(root, 'Room not found', handlers.onBack);
      return;
    }
    renderStatus(root, 'Loading room...');
    try {
      const room = await getRoom(code);
      if (disposed) return;
      if (!room) {
        renderError(root, 'Room not found', handlers.onBack);
        return;
      }
      if (room.p2) {
        renderStatus(root, 'Match already in progress. Watch.');
        timer = window.setTimeout(() => {
          timer = undefined;
          if (!disposed) {
            handlers.onMatchReady({
              mode: room.mode,
              seed: room.seed,
              p1: room.p1,
              p2: room.p2 ?? [],
            });
          }
        }, 500);
        return;
      }
      start(room);
    } catch {
      if (!disposed) renderError(root, 'Could not load room.', handlers.onBack);
    }
  };

  void load();
  return cleanup;
}
