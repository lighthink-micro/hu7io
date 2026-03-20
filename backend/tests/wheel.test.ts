import { describe, it, expect, vi, beforeEach } from 'vitest';
import { pickWheelSegment, WHEEL_SEGMENTS } from '../src/modules/wheel/wheel.service';

describe('Lucky Wheel', () => {
  describe('pickWheelSegment', () => {
    it('always returns a segment from WHEEL_SEGMENTS', () => {
      for (let i = 0; i < 200; i++) {
        const seg = pickWheelSegment();
        expect(WHEEL_SEGMENTS).toContain(seg);
      }
    });

    it('100k jackpot is extremely rare (< 5 in 10000)', () => {
      let jackpots = 0;
      for (let i = 0; i < 10000; i++) {
        if (pickWheelSegment().rewardAmount === 100000) jackpots++;
      }
      expect(jackpots).toBeLessThan(5);
    });

    it('100 diamonds wins more often than 100k wins', () => {
      let small = 0, jackpot = 0;
      for (let i = 0; i < 5000; i++) {
        const seg = pickWheelSegment();
        if (seg.rewardAmount === 100)    small++;
        if (seg.rewardAmount === 100000) jackpot++;
      }
      expect(small).toBeGreaterThan(jackpot * 100);
    });

    it('all segments have positive weight', () => {
      for (const seg of WHEEL_SEGMENTS) expect(seg.weight).toBeGreaterThan(0);
    });

    it('total probability sums are positive', () => {
      const total = WHEEL_SEGMENTS.reduce((s, seg) => s + seg.weight, 0);
      expect(total).toBeGreaterThan(0);
    });
  });
});
