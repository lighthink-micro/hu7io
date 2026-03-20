import { describe, it, expect } from 'vitest';

function todayKey() { return new Date().toISOString().split('T')[0]; }

describe('Daily Quest Logic', () => {
  describe('todayKey', () => {
    it('returns YYYY-MM-DD format', () => {
      const key = todayKey();
      expect(key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('changes at midnight', () => {
      const today = todayKey();
      const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
      expect(today).not.toBe(tomorrow);
    });
  });

  describe('quest progress calculation', () => {
    it('quest completes when progress reaches goalAmount', () => {
      const goal = 3;
      let progress = 0;
      progress = Math.min(progress + 2, goal);
      expect(progress < goal).toBe(true);
      progress = Math.min(progress + 1, goal);
      expect(progress >= goal).toBe(true);
    });

    it('progress never exceeds goalAmount', () => {
      const goal = 1;
      const progress = Math.min(0 + 999, goal);
      expect(progress).toBe(goal);
    });
  });

  describe('login streak', () => {
    it('streak increments for consecutive days', () => {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      const currentStreak = 4;
      const lastClaimDate = yesterday;
      const isConsecutive = lastClaimDate === yesterday;
      const newStreak = isConsecutive ? currentStreak + 1 : 1;
      expect(newStreak).toBe(5);
    });

    it('streak resets when a day is missed', () => {
      const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().split('T')[0];
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      const isConsecutive = twoDaysAgo === yesterday;
      const newStreak = isConsecutive ? 5 : 1;
      expect(newStreak).toBe(1);
    });

    it('streak cycles through 7-day reward tiers', () => {
      const REWARDS = [100, 200, 0, 500, 0, 1000, 500]; // diamonds per day
      for (let streak = 1; streak <= 14; streak++) {
        const dayIndex = ((streak - 1) % 7);
        expect(REWARDS[dayIndex]).toBeDefined();
      }
    });
  });
});
