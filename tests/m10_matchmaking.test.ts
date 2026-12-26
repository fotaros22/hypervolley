import { describe, expect, it } from 'vitest';
import {
  CODE_ALPHABET,
  CODE_LENGTH,
  MODE_SIZES,
  generateCode,
  parseCreateRoom,
  parseP2,
  validateP1,
  validateP2,
} from '../worker/core';
import { hasJoinParam, parseJoinCode, parseRoomCodeInput } from '../src/ui/matchmaking';

describe('M10 room-code matchmaking', () => {
  it('generates 6-char codes without 0, O, 1 or I across 1000 iterations', () => {
    expect(CODE_LENGTH).toBe(6);
    for (const ch of '0O1I') expect(CODE_ALPHABET).not.toContain(ch);
    for (let i = 0; i < 1000; i++) {
      const code = generateCode();
      expect(code).toHaveLength(6);
      for (const ch of code) expect(CODE_ALPHABET).toContain(ch);
      expect(code).not.toMatch(/[0O1I]/);
    }
  });

  it('validates mode sizes for p1 and p2', () => {
    expect(MODE_SIZES).toEqual({
      '1v2': { p1: 1, p2: 2 },
      '2v2': { p1: 2, p2: 2 },
      '3v3': { p1: 3, p2: 3 },
    });
    const ids = ['fotaros', 'ggnez', 'koukouale', 'mellios', 'tasos', 'qussqussquss'];
    for (const mode of ['1v2', '2v2', '3v3'] as const) {
      const p1 = ids.slice(0, MODE_SIZES[mode].p1);
      const p2 = ids.slice(3, 3 + MODE_SIZES[mode].p2);
      expect(validateP1(mode, p1).ok).toBe(true);
      expect(validateP1(mode, [...p1, 'bekar']).ok).toBe(false);
      expect(validateP2(mode, p1, p2).ok).toBe(true);
      expect(validateP2(mode, p1, [...p2, 'bekar']).ok).toBe(false);
      expect(parseCreateRoom({ mode, p1, seed: 42 }).ok).toBe(true);
      expect(parseP2({ p2 }, mode, p1).ok).toBe(true);
    }
    expect(parseCreateRoom({ mode: '4v4', p1: ['fotaros'], seed: 1 }).ok).toBe(false);
  });

  it('rejects duplicate picks and p2/p1 overlap', () => {
    expect(validateP1('2v2', ['fotaros', 'fotaros']).ok).toBe(false);
    expect(validateP2('2v2', ['fotaros', 'ggnez'], ['bekar', 'bekar']).ok).toBe(false);
    expect(validateP2('2v2', ['fotaros', 'ggnez'], ['fotaros', 'bekar']).ok).toBe(false);
    expect(parseCreateRoom({ mode: '2v2', p1: ['a', 'a'], seed: 1 }).ok).toBe(false);
    expect(parseP2({ p2: ['ggnez', 'bekar'] }, '2v2', ['fotaros', 'ggnez']).ok).toBe(false);
  });

  it('parses join codes from query and hash, and rejects invalid or absent params', () => {
    expect(parseJoinCode('?join=ABC234', '')).toBe('ABC234');
    expect(parseJoinCode('', '#join=abc234')).toBe('ABC234');
    expect(parseJoinCode('?foo=bar&join=GHJ567', '')).toBe('GHJ567');
    expect(parseJoinCode('', '#join=GHJ567')).toBe('GHJ567');
    expect(parseJoinCode('?join=ABC', '')).toBeNull();
    expect(parseJoinCode('?join=000000', '')).toBeNull();
    expect(parseJoinCode('?join=ABCDE1', '')).toBeNull();
    expect(parseJoinCode('', '')).toBeNull();
    expect(hasJoinParam('?join=ABC', '')).toBe(true);
    expect(hasJoinParam('', '#join=ABC')).toBe(true);
    expect(hasJoinParam('?foo=bar', '#other')).toBe(false);
  });

  it('parses typed room codes with trim and uppercase validation', () => {
    expect(parseRoomCodeInput('  abc234  ')).toBe('ABC234');
    expect(parseRoomCodeInput('GHJ567')).toBe('GHJ567');
    for (const invalid of ['', '   ', 'ABC23', 'ABC2345', 'ABC23O', 'ABC01I', 'ABC-23', 'ABC 23']) {
      expect(parseRoomCodeInput(invalid)).toBeNull();
    }
  });
});
