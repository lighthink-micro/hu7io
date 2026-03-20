import { describe, it, expect } from 'vitest';
import { calcLevel, XP_PER_LEVEL } from '../src/modules/xp/xp.service';

describe('XP / Level system', () => {
  it('level 1 at 0 XP', () => expect(calcLevel(0)).toBe(1));
  it('level 1 below threshold', () => expect(calcLevel(XP_PER_LEVEL - 1)).toBe(1));
  it('level 2 at exactly XP_PER_LEVEL', () => expect(calcLevel(XP_PER_LEVEL)).toBe(2));
  it('level 3 at 2x XP_PER_LEVEL', () => expect(calcLevel(XP_PER_LEVEL * 2)).toBe(3));
  it('level 10 at 9x XP_PER_LEVEL', () => expect(calcLevel(XP_PER_LEVEL * 9)).toBe(10));
  it('never returns level below 1', () => expect(calcLevel(-999)).toBe(1));
  it('handles large XP correctly', () => {
    const level = calcLevel(XP_PER_LEVEL * 99);
    expect(level).toBe(100);
  });
  it('level is always an integer', () => {
    for (let i = 0; i < 20; i++) {
      const xp = Math.floor(Math.random() * 100000);
      expect(Number.isInteger(calcLevel(xp))).toBe(true);
    }
  });
});
