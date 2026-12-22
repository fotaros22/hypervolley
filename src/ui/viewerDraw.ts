import { GOAL_Y_MAX, GOAL_Y_MIN, GOAL_Z_MAX, GOAL_Z_MIN, HALF_X } from '../sim/court';
import type { ViewerSnapshot } from './viewerModel';

export const VIEW_W = 1080;
export const VIEW_H = 680;

const COURT_LEFT = 165;
const COURT_TOP = 150;
const COURT_SCALE = 62.5;
const COURT_RIGHT = COURT_LEFT + 12 * COURT_SCALE;
const COURT_BOTTOM = COURT_TOP + 7 * COURT_SCALE;
const INK = '#17181a';
const MUTED = '#666a70';
const LINE = '#c8ccd0';
const USER = '#2c5fd6';
const AI = '#d63c2c';
const SHADOW = '#cfd2d6';
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

function mapX(x: number): number {
  return COURT_LEFT + x * COURT_SCALE;
}

function mapY(y: number): number {
  return COURT_TOP + (y + 3.5) * COURT_SCALE;
}

function drawCourt(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(COURT_LEFT, COURT_TOP, 12 * COURT_SCALE, 7 * COURT_SCALE);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(mapX(HALF_X), COURT_TOP);
  ctx.lineTo(mapX(HALF_X), COURT_BOTTOM);
  ctx.stroke();
  ctx.fillStyle = MUTED;
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('USER', mapX(0.25), COURT_TOP + 12);
  ctx.fillText('AI', mapX(HALF_X + 0.25), COURT_TOP + 12);
}

function drawGoalNets(ctx: CanvasRenderingContext2D): void {
  const netW = (GOAL_Y_MAX - GOAL_Y_MIN) * COURT_SCALE;
  const netH = (GOAL_Z_MAX - GOAL_Z_MIN) * COURT_SCALE;
  const midZ = (GOAL_Z_MAX + GOAL_Z_MIN) / 2;
  const floorY = mapY(0) + midZ * COURT_SCALE;
  const top = floorY - GOAL_Z_MAX * COURT_SCALE;
  const leftX = COURT_LEFT - 10 - netW;
  const rightX = COURT_RIGHT + 10;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(leftX, top, netW, netH);
  ctx.strokeRect(rightX, top, netW, netH);
  ctx.strokeStyle = LINE;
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

function drawPlayers(ctx: CanvasRenderingContext2D, snapshot: ViewerSnapshot): void {
  const radius = 0.3 * COURT_SCALE;
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const player of snapshot.players) {
    const px = mapX(player.x);
    const py = mapY(player.y);
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fillStyle = player.team === 'user' ? USER : AI;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(player.number), px, py + 0.5);
  }
}

function drawBall(ctx: CanvasRenderingContext2D, snapshot: ViewerSnapshot): void {
  const floorX = mapX(snapshot.ball.x);
  const floorY = mapY(snapshot.ball.y);
  const radius = 0.12 * COURT_SCALE;
  ctx.beginPath();
  ctx.arc(floorX, floorY, radius * 0.9, 0, Math.PI * 2);
  ctx.fillStyle = SHADOW;
  ctx.fill();
  const ballY = floorY - snapshot.ball.z * COURT_SCALE;
  ctx.beginPath();
  ctx.arc(floorX, ballY, radius, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
}

export function drawViewer(ctx: CanvasRenderingContext2D, snapshot: ViewerSnapshot): void {
  drawCourt(ctx);
  drawGoalNets(ctx);
  drawPlayers(ctx, snapshot);
  drawBall(ctx, snapshot);
}
