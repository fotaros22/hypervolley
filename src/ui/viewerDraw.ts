import { GOAL_Y_MAX, GOAL_Y_MIN, GOAL_Z_MAX, GOAL_Z_MIN, HALF_X } from '../sim/court';
import type { ViewerSnapshot } from './viewerModel';

export const VIEW_W = 1080;
export const VIEW_H = 680;

const COURT_LEFT = 165;
const COURT_TOP = 150;
const COURT_SCALE = 62.5;
const COURT_RIGHT = COURT_LEFT + 12 * COURT_SCALE;
const COURT_BOTTOM = COURT_TOP + 7 * COURT_SCALE;
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

interface Palette {
  bg: string;
  fg: string;
  line: string;
  muted: string;
  user: string;
  ai: string;
}

const FALLBACK: Palette = {
  bg: '#ffffff',
  fg: '#111111',
  line: '#d0d0d0',
  muted: '#666',
  user: '#2c5fd6',
  ai: '#d63c2c',
};

let cachedTheme: string | null = null;
let cachedPalette: Palette = FALLBACK;

function palette(): Palette {
  if (typeof document === 'undefined' || !document.body) return FALLBACK;
  const theme = document.body.dataset.theme ?? 'light';
  if (theme === cachedTheme) return cachedPalette;
  const style = getComputedStyle(document.body);
  const read = (name: string, fallback: string): string => {
    return style.getPropertyValue(name).trim() || fallback;
  };
  cachedPalette = {
    bg: read('--bg', FALLBACK.bg),
    fg: read('--fg', FALLBACK.fg),
    line: read('--line', FALLBACK.line),
    muted: read('--muted', FALLBACK.muted),
    user: read('--accent-user', FALLBACK.user),
    ai: read('--accent-ai', FALLBACK.ai),
  };
  cachedTheme = theme;
  return cachedPalette;
}

function mapX(x: number): number {
  return COURT_LEFT + x * COURT_SCALE;
}

function mapY(y: number): number {
  return COURT_TOP + (y + 3.5) * COURT_SCALE;
}

function drawCourt(ctx: CanvasRenderingContext2D, p: Palette, labels: { user: string; ai: string }): void {
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.strokeStyle = p.fg;
  ctx.lineWidth = 2;
  ctx.strokeRect(COURT_LEFT, COURT_TOP, 12 * COURT_SCALE, 7 * COURT_SCALE);
  ctx.strokeStyle = p.line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(mapX(HALF_X), COURT_TOP);
  ctx.lineTo(mapX(HALF_X), COURT_BOTTOM);
  ctx.stroke();
  ctx.fillStyle = p.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(labels.user, mapX(0.25), COURT_TOP + 12);
  ctx.fillText(labels.ai, mapX(HALF_X + 0.25), COURT_TOP + 12);
}

function drawGoalNets(ctx: CanvasRenderingContext2D, p: Palette): void {
  const netW = (GOAL_Y_MAX - GOAL_Y_MIN) * COURT_SCALE;
  const netH = (GOAL_Z_MAX - GOAL_Z_MIN) * COURT_SCALE;
  const midZ = (GOAL_Z_MAX + GOAL_Z_MIN) / 2;
  const floorY = mapY(0) + midZ * COURT_SCALE;
  const top = floorY - GOAL_Z_MAX * COURT_SCALE;
  const leftX = COURT_LEFT - 10 - netW;
  const rightX = COURT_RIGHT + 10;
  ctx.strokeStyle = p.fg;
  ctx.lineWidth = 2;
  ctx.strokeRect(leftX, top, netW, netH);
  ctx.strokeRect(rightX, top, netW, netH);
  ctx.strokeStyle = p.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(leftX + netW / 2, top);
  ctx.lineTo(leftX + netW / 2, top + netH);
  ctx.moveTo(rightX + netW / 2, top);
  ctx.lineTo(rightX + netW / 2, top + netH);
  ctx.moveTo(leftX, top + netH / 2);
  ctx.lineTo(leftX + netW, top + netH / 2);
  ctx.moveTo(rightX, top + netH / 2);
  ctx.lineTo(rightX + netW, top + netH / 2);
  ctx.stroke();
}

function drawPlayers(ctx: CanvasRenderingContext2D, snapshot: ViewerSnapshot, p: Palette): void {
  const radius = 0.3 * COURT_SCALE;
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const player of snapshot.players) {
    const px = mapX(player.x);
    const py = mapY(player.y);
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fillStyle = player.team === 'user' ? p.user : p.ai;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(player.number), px, py + 0.5);
  }
}

function drawBall(ctx: CanvasRenderingContext2D, snapshot: ViewerSnapshot, p: Palette): void {
  const floorX = mapX(snapshot.ball.x);
  const floorY = mapY(snapshot.ball.y);
  const radius = 0.12 * COURT_SCALE;
  ctx.beginPath();
  ctx.arc(floorX, floorY, radius * 0.9, 0, Math.PI * 2);
  ctx.fillStyle = p.line;
  ctx.fill();
  const ballY = floorY - snapshot.ball.z * COURT_SCALE;
  ctx.beginPath();
  ctx.arc(floorX, ballY, radius, 0, Math.PI * 2);
  ctx.fillStyle = p.fg;
  ctx.fill();
}

export function drawViewer(
  ctx: CanvasRenderingContext2D,
  snapshot: ViewerSnapshot,
  labels: { user: string; ai: string } = { user: 'USER', ai: 'AI' },
): void {
  const p = palette();
  drawCourt(ctx, p, labels);
  drawGoalNets(ctx, p);
  drawPlayers(ctx, snapshot, p);
  drawBall(ctx, snapshot, p);
}
