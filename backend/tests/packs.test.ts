import { describe, it, expect } from 'vitest';
import { weightedRarityPick } from '../src/modules/matches/match.simulator';
import { Rarity } from '@prisma/client';

// Test the weighted rarity distribution for pack opening
describe('Pack Rarity Distribution', () => {
  it('starter pack distribution — COMMON dominates', () => {
    const STARTER = { COMMON: 650, RARE: 300, EPIC: 48, LEGENDARY: 2, MYTHIC: 0 };
    const counts: Record<string, number> = {};
    for (let i = 0; i < 2000; i++) {
      const r = weightedRarityPick(STARTER as any);
      counts[r] = (counts[r] ?? 0) + 1;
    }
    expect(counts['COMMON']).toBeGreaterThan(counts['EPIC'] ?? 0);
    expect(counts['LEGENDARY'] ?? 0).toBeLessThan(counts['COMMON'] ?? 0);
  });

  it('elite pack — EPIC and LEGENDARY appear meaningfully', () => {
    const ELITE = { COMMON: 250, RARE: 300, EPIC: 250, LEGENDARY: 160, MYTHIC: 40 };
    const counts: Record<string, number> = {};
    for (let i = 0; i < 2000; i++) {
      const r = weightedRarityPick(ELITE as any);
      counts[r] = (counts[r] ?? 0) + 1;
    }
    expect(counts['EPIC'] ?? 0).toBeGreaterThan(50);
    expect(counts['LEGENDARY'] ?? 0).toBeGreaterThan(20);
  });

  it('all rarities from Rarity enum are valid picks', () => {
    // Each rarity should be pickable when weight is set
    for (const rarity of Object.values(Rarity)) {
      const overrides = Object.fromEntries(Object.values(Rarity).map(r => [r, r === rarity ? 1000 : 0]));
      const result = weightedRarityPick(overrides as any);
      expect(result).toBe(rarity);
    }
  });
});
