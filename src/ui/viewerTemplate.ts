import { VIEW_H, VIEW_W } from './viewerDraw';

export const VIEWER_TEMPLATE = `
<div class="viewer">
  <div class="viewer-hud">
    <div class="viewer-stat"><span class="viewer-label">SCORE</span><span class="viewer-score"><span class="viewer-team user">USER</span><span data-user-score>0</span><span class="viewer-sep">:</span><span data-ai-score>0</span><span class="viewer-team ai">AI</span></span></div>
    <div class="viewer-stat"><span class="viewer-label">CLOCK</span><span class="viewer-value" data-clock>00:00</span></div>
    <div class="viewer-stat"><span class="viewer-label">POSSESSION</span><span class="viewer-value ai" data-possession>AI 10.0s</span></div>
  </div>
  <div class="viewer-stage">
    <canvas class="viewer-canvas" data-canvas width="${VIEW_W}" height="${VIEW_H}"></canvas>
    <div class="viewer-end" data-end hidden><div class="viewer-end-title">MATCH_END</div><div class="viewer-end-score" data-end-score></div></div>
  </div>
  <div class="viewer-controls">
    <button type="button" class="viewer-btn viewer-play" data-play>Pause</button>
    <div class="viewer-speeds" role="group" aria-label="Playback speed">
      <button type="button" class="viewer-speed" data-speed="0.5">0.5x</button><button type="button" class="viewer-speed active" data-speed="1">1x</button><button type="button" class="viewer-speed" data-speed="2">2x</button><button type="button" class="viewer-speed" data-speed="4">4x</button><button type="button" class="viewer-speed" data-speed="8">8x</button><button type="button" class="viewer-speed" data-speed="16">16x</button>
    </div>
    <button type="button" class="viewer-btn" data-next-goal>Skip to next goal</button>
    <button type="button" class="viewer-btn" data-end-btn>Skip to end</button>
  </div>
  <div class="viewer-commentary" data-commentary aria-live="polite"></div>
</div>`;
