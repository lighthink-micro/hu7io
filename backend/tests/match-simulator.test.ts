import { describe, it, expect } from 'vitest';
import { simulateMatch, weightedRarityPick } from '../src/modules/matches/match.simulator';
import { Rarity } from '@prisma/client';

const makeCard = (rarity: Rarity = Rarity.COMMON, slotType = 'PLAYER') => ({
  userCardId: `uc-${Math.random()}`, playerName: `Player`, rarity, slotType, statsJson: {},
});

describe('simulateMatch', () => {
  it('returns required fields', () => {
    const r = simulateMatch([makeCard(), makeCard(), makeCard()]);
    expect(r).toHaveProperty('teamScore');
    expect(r).toHaveProperty('opponentScore');
    expect(r).toHaveProperty('result');
    expect(r).toHaveProperty('performances');
    expect(r).toHaveProperty('reportJson');
  });

  it('result is WIN, LOSS, or DRAW', () => {
    expect(['WIN','LOSS','DRAW']).toContain(simulateMatch([makeCard(),makeCard(),makeCard()]).result);
  });

  it('assigns MVP to highest scorer', () => {
    const result = simulateMatch([makeCard(Rarity.LEGENDARY,'CAPTAIN'), makeCard(), makeCard()]);
    const mvp = result.performances.find(p => p.isMvp);
    expect(mvp).toBeDefined();
    expect(mvp!.finalScore).toBe(Math.max(...result.performances.map(p => p.finalScore)));
  });

  it('CAPTAIN outperforms same-rarity PLAYER on average', () => {
    let captainWins = 0;
    for (let i = 0; i < 100; i++) {
      const cap = makeCard(Rarity.RARE, 'CAPTAIN');
      const play = makeCard(Rarity.RARE, 'PLAYER');
      const r = simulateMatch([cap, play, makeCard()]);
      const cf = r.performances.find(p => p.userCardId === cap.userCardId)?.finalScore ?? 0;
      const pf = r.performances.find(p => p.userCardId === play.userCardId)?.finalScore ?? 0;
      if (cf > pf) captainWins++;
    }
    expect(captainWins).toBeGreaterThan(55);
  });

  it('LEGENDARY cards score higher than COMMON on average', () => {
    let leg = 0, com = 0;
    for (let i = 0; i < 200; i++) {
      leg += simulateMatch([makeCard(Rarity.LEGENDARY), makeCard(), makeCard()]).performances[0]?.finalScore ?? 0;
      com += simulateMatch([makeCard(Rarity.COMMON),    makeCard(), makeCard()]).performances[0]?.finalScore ?? 0;
    }
    expect(leg / 200).toBeGreaterThan(com / 200);
  });

  it('skips COACH/MANAGER/CONTENT_CREATOR from performances', () => {
    const cards = [makeCard(Rarity.COMMON,'CAPTAIN'), makeCard(Rarity.COMMON,'PLAYER'), makeCard(Rarity.COMMON,'PLAYER'), makeCard(Rarity.COMMON,'COACH')];
    const r = simulateMatch(cards);
    expect(r.performances.filter(p => p.slotType === 'COACH')).toHaveLength(0);
  });

  it('reportJson has summary and players', () => {
    const r = simulateMatch([makeCard(),makeCard(),makeCard()]) as any;
    expect(r.reportJson.summary).toHaveProperty('result');
    expect(r.reportJson.summary).toHaveProperty('teamScore');
    expect(Array.isArray(r.reportJson.players)).toBe(true);
  });
});

describe('weightedRarityPick', () => {
  it('returns valid rarity', () => {
    for (let i = 0; i < 50; i++) expect(Object.values(Rarity)).toContain(weightedRarityPick());
  });

  it('100% LEGENDARY override works', () => {
    const results = new Set(Array.from({length:50}, () => weightedRarityPick({ LEGENDARY:1000, COMMON:0, RARE:0, EPIC:0, MYTHIC:0 })));
    expect([...results]).toEqual(['LEGENDARY']);
  });

  it('COMMON appears most often with defaults', () => {
    const counts: Record<string,number> = {};
    for (let i = 0; i < 1000; i++) { const r = weightedRarityPick(); counts[r] = (counts[r]??0)+1; }
    expect(counts['COMMON']).toBeGreaterThan(counts['MYTHIC']??0);
    expect(counts['COMMON']).toBeGreaterThan(counts['LEGENDARY']??0);
  });
});
