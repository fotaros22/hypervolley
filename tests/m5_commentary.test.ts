import { describe, expect, it } from 'vitest';
import { getPlayer } from '../src/data/players';
import { buildCommentary, visibleCommentary } from '../src/ui/commentary';
import type { MatchResult } from '../src/ui/runMatch';

const result: MatchResult = {
  seed: 1,
  mode: '2v2',
  userTeam: [getPlayer('fotaros'), getPlayer('ggnez')],
  aiTeam: [getPlayer('bekar'), getPlayer('tasos')],
  score: { user: 2, ai: 1 },
  events: [
    { tick: 60, type: 'goal', team: 'user', playerId: 'fotaros', pos: { x: 12, y: 0, z: 1.2 } },
    { tick: 120, type: 'save', team: 'ai', playerId: 'tasos', pos: { x: 11.8, y: 0, z: 1 } },
    { tick: 180, type: 'save', team: 'user', playerId: 'fotaros', pos: { x: 0.8, y: 0, z: 1 } },
    { tick: 240, type: 'goal', team: 'ai', playerId: 'tasos', pos: { x: 0, y: 0.2, z: 1.2 } },
    { tick: 300, type: 'goal', team: 'user', playerId: 'ggnez', pos: { x: 12, y: -0.3, z: 1.3 } },
    { tick: 360, type: 'save', team: 'user', playerId: 'ggnez', pos: { x: 0.2, y: 0.2, z: 1 } },
    { tick: 420, type: 'save', team: 'ai', playerId: 'bekar', pos: { x: 12.6, y: 0, z: 1 } },
  ],
};

describe('M5 commentary feed', () => {
  it('formats goal lines with running score and close saves only within 0.5m', () => {
    const lines = buildCommentary(result);
    expect(lines).toEqual([
      { tick: 60, text: '00:01  fotaros scores for user (1-0)' },
      { tick: 120, text: '00:02  tasos saves a close one' },
      { tick: 240, text: '00:04  tasos scores for ai (1-1)' },
      { tick: 300, text: '00:05  ggnez scores for user (2-1)' },
      { tick: 360, text: '00:06  ggnez saves a close one' },
    ]);
    for (const line of lines) {
      expect(line.text).not.toContain('!');
      expect(line.text).toMatch(/^\d{2}:\d{2}  /);
    }
  });

  it('reveals lines only up to the viewer cursor', () => {
    const lines = buildCommentary(result);
    expect(visibleCommentary(lines, 0)).toEqual([]);
    expect(visibleCommentary(lines, 120)).toHaveLength(2);
    expect(visibleCommentary(lines, 299)).toHaveLength(3);
    expect(visibleCommentary(lines, 360)).toHaveLength(5);
    expect(visibleCommentary(lines, 10000)).toHaveLength(5);
  });

  it('derives commentary from a real match event log', () => {
    const real: MatchResult = {
      ...result,
      events: [
        { tick: 60, type: 'goal', team: 'ai', playerId: 'bekar' },
        { tick: 120, type: 'goal', team: 'ai', playerId: 'tasos' },
      ],
      score: { user: 0, ai: 2 },
    };
    expect(buildCommentary(real).map((l) => l.text)).toEqual([
      '00:01  bekar scores for ai (0-1)',
      '00:02  tasos scores for ai (0-2)',
    ]);
  });
});
