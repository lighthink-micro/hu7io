import { describe, it, expect } from 'vitest';
import { REFERRAL_MILESTONES } from '../src/modules/referrals/referrals.service';

describe('Referral Milestones', () => {
  it('milestones are sorted by referrals ascending', () => {
    for (let i = 1; i < REFERRAL_MILESTONES.length; i++) {
      expect(REFERRAL_MILESTONES[i].referrals).toBeGreaterThan(REFERRAL_MILESTONES[i-1].referrals);
    }
  });

  it('all milestones have required fields', () => {
    for (const m of REFERRAL_MILESTONES) {
      expect(m.referrals).toBeGreaterThan(0);
      expect(m.rewardType).toBeDefined();
      expect(m.label).toBeTruthy();
    }
  });

  it('first milestone requires 3 referrals', () => {
    expect(REFERRAL_MILESTONES[0].referrals).toBe(3);
  });

  it('last milestone is the highest reward', () => {
    const last = REFERRAL_MILESTONES[REFERRAL_MILESTONES.length - 1];
    const maxAmount = Math.max(...REFERRAL_MILESTONES.map(m => m.rewardAmount));
    expect(last.rewardAmount).toBe(maxAmount);
  });
});
