import { Rarity } from '@prisma/client';

// ─── Scoring constants ────────────────────────────────────────────────
export const SCORING = {
  kill:    1.0,
  assist:  0.5,
  death:  -0.75,
  win:     5.0,
  mvp:     3.0,
  clutch:  2.0,
  firstBlood: 1.5,
};

// ─── Rarity multipliers ───────────────────────────────────────────────
const RARITY_MULTIPLIER: Record<Rarity, number> = {
  COMMON:    1.0,
  RARE:      1.15,
  EPIC:      1.35,
  LEGENDARY: 1.6,
  MYTHIC:    2.0,
};

// ─── Role modifiers ───────────────────────────────────────────────────
const ROLE_MULTIPLIER: Record<string, number> = {
  CAPTAIN:         1.3,
  PLAYER:          1.0,
  COACH:           0.1,  // applies as team bonus
  MANAGER:         0.05,
  CONTENT_CREATOR: 0.02,
};

// ─── Random helpers ───────────────────────────────────────────────────
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randFloat(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

// ─── Types ────────────────────────────────────────────────────────────
export interface SimCard {
  userCardId: string;
  playerName: string;
  rarity: Rarity;
  slotType: string;
  statsJson: Record<string, unknown>;
}

export interface CardMatchPerformance {
  userCardId: string;
  playerName: string;
  slotType: string;
  kills: number;
  assists: number;
  deaths: number;
  isFirstBlood: boolean;
  isClutch: boolean;
  isMvp: boolean;
  rawScore: number;
  finalScore: number;
}

export interface MatchSimulationResult {
  teamScore: number;
  opponentScore: number;
  result: 'WIN' | 'LOSS' | 'DRAW';
  performances: CardMatchPerformance[];
  mvpPlayerName: string;
  mvpUserCardId: string;
  teamBonus: number;
  reportJson: object;
}


// ─── Rarity picker (also used by tests) ──────────────────────────────
const DEFAULT_WEIGHTS: Record<string, number> = {
  COMMON: 550, RARE: 300, EPIC: 100, LEGENDARY: 45, MYTHIC: 5,
};

export function weightedRarityPick(overrides?: Partial<Record<string, number>>): string {
  const weights = { ...DEFAULT_WEIGHTS, ...overrides };
  const total = Object.values(weights).reduce((s, w) => s + w, 0);
  let roll = Math.random() * total;
  for (const [rarity, weight] of Object.entries(weights)) {
    roll -= weight;
    if (roll <= 0) return rarity;
  }
  return 'COMMON';
}

// ─── Core simulator ───────────────────────────────────────────────────
export function simulateMatch(playerCards: SimCard[], opponentStrength?: number): MatchSimulationResult {
  const performances: CardMatchPerformance[] = [];
  let teamBonus = 0;

  // Calculate team bonus from coaches, managers, etc.
  for (const card of playerCards) {
    const modifier = ROLE_MULTIPLIER[card.slotType] ?? 1.0;
    if (card.slotType !== 'PLAYER' && card.slotType !== 'CAPTAIN') {
      teamBonus += modifier;
    }
  }

  // Simulate each player/captain
  let firstBloodAssigned = false;
  let teamRawTotal = 0;

  for (const card of playerCards) {
    if (card.slotType === 'COACH' || card.slotType === 'MANAGER' || card.slotType === 'CONTENT_CREATOR') {
      continue; // these only provide team bonus
    }

    const rarityMult = RARITY_MULTIPLIER[card.rarity] ?? 1.0;
    const roleMult = ROLE_MULTIPLIER[card.slotType] ?? 1.0;

    // Generate per-card stats
    const kills = randInt(0, 25);
    const assists = randInt(0, 15);
    const deaths = randInt(0, 20);
    const isFirstBlood = !firstBloodAssigned && Math.random() < 0.3;
    const isClutch = Math.random() < 0.15;

    if (isFirstBlood) firstBloodAssigned = true;

    // Calculate raw score
    let rawScore =
      kills * SCORING.kill +
      assists * SCORING.assist +
      deaths * SCORING.death +
      (isFirstBlood ? SCORING.firstBlood : 0) +
      (isClutch ? SCORING.clutch : 0);

    // Apply rarity + role multiplier (only positive components)
    const boost = rarityMult * roleMult * (1 + teamBonus);
    const finalScore = rawScore * boost;
    teamRawTotal += finalScore;

    performances.push({
      userCardId: card.userCardId,
      playerName: card.playerName,
      slotType: card.slotType,
      kills,
      assists,
      deaths,
      isFirstBlood,
      isClutch,
      isMvp: false, // assigned below
      rawScore: parseFloat(rawScore.toFixed(2)),
      finalScore: parseFloat(finalScore.toFixed(2)),
    });
  }

  // Assign MVP
  let mvp = performances[0];
  for (const p of performances) {
    if (p.finalScore > (mvp?.finalScore ?? -Infinity)) mvp = p;
  }
  if (mvp) {
    mvp.isMvp = true;
    teamRawTotal += SCORING.mvp;
  }

  // Determine team score
  const teamScore = parseFloat((teamRawTotal + randFloat(-5, 5)).toFixed(2));

  // Opponent strength: default AI based on card rarity distribution
  const autoStrength =
    opponentStrength ??
    randFloat(
      playerCards.length * 5,
      playerCards.length * 18
    );

  const opponentScore = parseFloat(
    (autoStrength * randFloat(0.85, 1.15)).toFixed(2)
  );

  const result: 'WIN' | 'LOSS' | 'DRAW' =
    teamScore > opponentScore ? 'WIN' : teamScore < opponentScore ? 'LOSS' : 'DRAW';

  if (result === 'WIN') {
    for (const p of performances) p.finalScore += SCORING.win;
    teamRawTotal += SCORING.win;
  }

  const reportJson = {
    summary: { teamScore, opponentScore, result, teamBonus: parseFloat(teamBonus.toFixed(3)) },
    mvp: mvp ? { playerName: mvp.playerName, score: mvp.finalScore } : null,
    players: performances,
    generatedAt: new Date().toISOString(),
  };

  return {
    teamScore,
    opponentScore,
    result,
    performances,
    mvpPlayerName: mvp?.playerName ?? '',
    mvpUserCardId: mvp?.userCardId ?? '',
    teamBonus: parseFloat(teamBonus.toFixed(3)),
    reportJson,
  };
}
