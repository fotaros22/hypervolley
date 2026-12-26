import { MATCH_TICKS, TICKS_PER_SECOND, formatClock } from '../sim/match';
import { buildCommentary, visibleCommentary } from './commentary';
import type { MatchResult } from './runMatch';
import { buildViewerModel, getSnapshot } from './viewerModel';
import type { ViewerModel } from './viewerModel';
import { VIEW_H, VIEW_W, drawViewer } from './viewerDraw';
import { VIEWER_TEMPLATE } from './viewerTemplate';

export const SPEED_TABLE = { 0.5: 2.5, 1: 5, 2: 10, 4: 20, 8: 40, 16: 80 } as const;
export type ViewerSpeed = keyof typeof SPEED_TABLE;

export interface ViewerHandle {
  destroy(): void;
  onMatchEnd(callback: (result: MatchResult) => void): void;
}

const SPEEDS: readonly ViewerSpeed[] = [0.5, 1, 2, 4, 8, 16];

function query<T extends Element>(root: HTMLElement, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`missing viewer element: ${selector}`);
  return el;
}

export function mountViewer(container: HTMLElement, matchResult: MatchResult): ViewerHandle {
  container.innerHTML = VIEWER_TEMPLATE;
  const canvas = query<HTMLCanvasElement>(container, '[data-canvas]');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(VIEW_W * dpr);
  canvas.height = Math.round(VIEW_H * dpr);
  const maybeCtx = canvas.getContext('2d');
  if (!maybeCtx) throw new Error('Canvas 2D is unavailable');
  const ctx: CanvasRenderingContext2D = maybeCtx;
  const playBtn = query<HTMLButtonElement>(container, '[data-play]');
  const nextGoalBtn = query<HTMLButtonElement>(container, '[data-next-goal]');
  const endBtn = query<HTMLButtonElement>(container, '[data-end-btn]');
  const endOverlay = query<HTMLElement>(container, '[data-end]');
  const endScoreEl = query<HTMLElement>(container, '[data-end-score]');
  const clockEl = query<HTMLElement>(container, '[data-clock]');
  const userScoreEl = query<HTMLElement>(container, '[data-user-score]');
  const aiScoreEl = query<HTMLElement>(container, '[data-ai-score]');
  const possessionEl = query<HTMLElement>(container, '[data-possession]');
  const commentaryEl = query<HTMLElement>(container, '[data-commentary]');
  const speedBtns = SPEEDS.map((value) => query<HTMLButtonElement>(container, `[data-speed="${value}"]`));
  const labels = matchResult.labels ?? { user: 'USER', ai: 'AI' };
  query<HTMLElement>(container, '.viewer-team.user').textContent = labels.user;
  query<HTMLElement>(container, '.viewer-team.ai').textContent = labels.ai;

  const model: ViewerModel = buildViewerModel(matchResult);
  const commentary = buildCommentary(matchResult);
  let cursor = 0;
  let speed: ViewerSpeed = 1;
  let playing = true;
  let ended = false;
  let endNotified = false;
  let raf = 0;
  let lastTs = 0;
  let destroyed = false;
  let endCallback: ((result: MatchResult) => void) | null = null;

  function render(): void {
    const snapshot = getSnapshot(model, cursor);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawViewer(ctx, snapshot, labels);
    clockEl.textContent = formatClock(Math.floor(Math.min(cursor, MATCH_TICKS)));
    userScoreEl.textContent = String(snapshot.score.user);
    aiScoreEl.textContent = String(snapshot.score.ai);
    const possession = snapshot.possession;
    possessionEl.textContent = `${possession.team === 'user' ? labels.user : labels.ai} ${possession.remaining.toFixed(1)}s`;
    possessionEl.className = `viewer-value ${possession.team}`;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    const visible = visibleCommentary(commentary, cursor);
    if (commentaryEl.dataset.count !== String(visible.length)) {
      commentaryEl.dataset.count = String(visible.length);
      const lines = visible.map((line) => {
        const el = document.createElement('div');
        el.className = 'viewer-commentary-line';
        el.textContent = line.text;
        return el;
      });
      commentaryEl.replaceChildren(...lines);
    }
  }

  function cancelLoop(): void {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function finish(): void {
    cancelLoop();
    cursor = model.endTick;
    playing = false;
    ended = true;
    render();
    endScoreEl.textContent = `${labels.user} ${matchResult.score.user} - ${matchResult.score.ai} ${labels.ai}`;
    endOverlay.hidden = false;
    if (!endNotified) {
      endNotified = true;
      endCallback?.(matchResult);
    }
  }

  function frame(ts: number): void {
    raf = 0;
    if (destroyed || !playing || ended) return;
    const dt = Math.max(0, Math.min(0.25, (ts - lastTs) / 1000));
    lastTs = ts;
    cursor = Math.min(model.endTick, cursor + dt * TICKS_PER_SECOND * SPEED_TABLE[speed]);
    if (cursor >= model.endTick) {
      finish();
      return;
    }
    render();
    raf = requestAnimationFrame(frame);
  }

  function kick(): void {
    if (destroyed || raf || !playing || ended) return;
    lastTs = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function setPlaying(next: boolean): void {
    playing = next;
    if (playing) kick();
    else cancelLoop();
    render();
  }

  function restart(): void {
    ended = false;
    endNotified = false;
    endOverlay.hidden = true;
    cursor = 0;
    setPlaying(true);
  }

  function togglePlay(): void {
    if (ended) {
      restart();
      return;
    }
    setPlaying(!playing);
  }

  function skipToNextGoal(): void {
    const goal = model.goals.find((mark) => mark.tick > cursor + 1e-6);
    if (!goal) {
      finish();
      return;
    }
    playing = false;
    cancelLoop();
    cursor = goal.tick;
    render();
  }

  const markSpeed = (): void => {
    speedBtns.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.speed) === speed);
    });
  }

  playBtn.addEventListener('click', togglePlay);
  nextGoalBtn.addEventListener('click', skipToNextGoal);
  endBtn.addEventListener('click', finish);
  speedBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      speed = Number(btn.dataset.speed) as ViewerSpeed;
      markSpeed();
    });
  });

  const redraw = (): void => {
    if (!destroyed) render();
  };
  window.addEventListener('hv-themechange', redraw);

  markSpeed();
  render();
  kick();

  return {
    destroy(): void {
      destroyed = true;
      window.removeEventListener('hv-themechange', redraw);
      cancelLoop();
      container.replaceChildren();
    },
    onMatchEnd(callback: (result: MatchResult) => void): void {
      endCallback = callback;
      if (ended) callback(matchResult);
    },
  };
}
