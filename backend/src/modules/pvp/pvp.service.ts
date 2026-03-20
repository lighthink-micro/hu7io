import { MatchResult } from '@prisma/client';
import { prisma } from '../../config/database';
import { NotFoundError, BadRequestError, ForbiddenError } from '../../common/errors/AppError';
import { simulateMatch, type SimCard } from '../matches/match.simulator';
import { awardXP } from '../xp/xp.service';
import { advanceQuestProgress } from '../quests/quests.service';
import { checkAndUnlockAchievements } from '../achievements/achievements.service';
import { paginate, paginateMeta } from '../../common/utils/helpers';

export async function challengeOpponent(challengerId: string, opponentId: string, challengerTeamId: string) {
  if (challengerId === opponentId) throw new ForbiddenError('Cannot challenge yourself');

  const [challenger, opponent, challengerTeam] = await Promise.all([
    prisma.user.findUnique({ where: { id: challengerId }, select: { username: true } }),
    prisma.user.findUnique({ where: { id: opponentId }, select: { id: true, username: true } }),
    prisma.fantasyTeam.findUnique({
      where: { id: challengerTeamId, userId: challengerId },
      include: {
        slots: {
          where: { userCardId: { not: null } },
          include: { userCard: { include: { card: true } } },
        },
      },
    }),
  ]);

  if (!opponent) throw new NotFoundError('Opponent');
  if (!challengerTeam) throw new NotFoundError('Fantasy team');
  if (challengerTeam.slots.length < 3) throw new BadRequestError('Need at least 3 cards in team');

  // For MVP: simulate immediately using opponent's best team (if any)
  const opponentTeam = await prisma.fantasyTeam.findFirst({
    where: { userId: opponentId },
    include: {
      slots: {
        where: { userCardId: { not: null } },
        include: { userCard: { include: { card: true } } },
      },
    },
    orderBy: { totalScore: 'desc' },
  });

  const challengerCards: SimCard[] = challengerTeam.slots
    .filter((s) => s.userCard !== null)
    .map((s) => ({
      userCardId: s.userCard!.id,
      playerName: s.userCard!.card.playerName,
      rarity: s.userCard!.card.rarity,
      slotType: s.slotType,
      statsJson: s.userCard!.card.statsJson as Record<string, unknown>,
    }));

  const opponentCards: SimCard[] = opponentTeam
    ? opponentTeam.slots
        .filter((s) => s.userCard !== null)
        .map((s) => ({
          userCardId: s.userCard!.id,
          playerName: s.userCard!.card.playerName,
          rarity: s.userCard!.card.rarity,
          slotType: s.slotType,
          statsJson: s.userCard!.card.statsJson as Record<string, unknown>,
        }))
    : [];

  // Simulate both sides
  const challengerSim = simulateMatch(challengerCards);
  const opponentSim = opponentCards.length >= 3
    ? simulateMatch(opponentCards)
    : { teamScore: Math.random() * 80 + 20, opponentScore: 0, result: 'LOSS' as const, performances: [], mvpPlayerName: '', mvpUserCardId: '', teamBonus: 0, reportJson: {} };

  const challengerWins = challengerSim.teamScore > opponentSim.teamScore;
  const isDraw = challengerSim.teamScore === opponentSim.teamScore;

  const challengerResult: MatchResult = challengerWins ? 'WIN' : isDraw ? 'DRAW' : 'LOSS';
  const opponentResult: MatchResult = challengerWins ? 'LOSS' : isDraw ? 'DRAW' : 'WIN';

  const xpChallenger = challengerWins ? 120 : 40;
  const xpOpponent = !challengerWins ? 120 : 40;
  const diamondsChallenger = challengerWins ? 100 : 0;
  const diamondsOpponent = !challengerWins ? 100 : 0;

  const [challengerMatch] = await prisma.$transaction(async (tx) => {
    const cm = await tx.match.create({
      data: {
        userId: challengerId,
        fantasyTeamId: challengerTeamId,
        opponentType: 'PVP',
        opponentUserId: opponentId,
        opponentName: opponent.username,
        result: challengerResult,
        scoreFor: challengerSim.teamScore,
        scoreAgainst: opponentSim.teamScore,
        xpAwarded: xpChallenger,
        diamondsAwarded: diamondsChallenger,
      },
    });

    await tx.matchReport.create({
      data: { matchId: cm.id, reportJson: challengerSim.reportJson, mvpUserCardId: challengerSim.mvpUserCardId || null },
    });

    const om = await tx.match.create({
      data: {
        userId: opponentId,
        fantasyTeamId: opponentTeam?.id ?? null,
        opponentType: 'PVP',
        opponentUserId: challengerId,
        opponentName: challenger?.username ?? 'Unknown',
        result: opponentResult,
        scoreFor: opponentSim.teamScore,
        scoreAgainst: challengerSim.teamScore,
        xpAwarded: xpOpponent,
        diamondsAwarded: diamondsOpponent,
      },
    });

    if (diamondsChallenger > 0) {
      await tx.user.update({ where: { id: challengerId }, data: { diamondsBalance: { increment: diamondsChallenger } } });
    }
    if (diamondsOpponent > 0) {
      await tx.user.update({ where: { id: opponentId }, data: { diamondsBalance: { increment: diamondsOpponent } } });
    }

    return [cm, om];
  });

  await Promise.all([
    awardXP(challengerId, xpChallenger, 'PvP match'),
    awardXP(opponentId, xpOpponent, 'PvP match'),
    advanceQuestProgress(challengerId, 'PLAY_MATCH', 1),
    advanceQuestProgress(challengerId, 'PLAY_PVP', 1),
    challengerWins ? advanceQuestProgress(challengerId, 'WIN_MATCH', 1) : Promise.resolve(),
    checkAndUnlockAchievements(challengerId),
  ]);

  return {
    matchId: challengerMatch.id,
    result: challengerResult,
    yourScore: challengerSim.teamScore,
    opponentScore: opponentSim.teamScore,
    opponentUsername: opponent.username,
    xpAwarded: xpChallenger,
    diamondsAwarded: diamondsChallenger,
    report: challengerSim.reportJson,
  };
}

export async function getPvPHistory(userId: string, query: Record<string, string>) {
  const { skip, limit, page } = paginate(query);
  const [matches, total] = await Promise.all([
    prisma.match.findMany({
      where: { userId, opponentType: 'PVP' },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.match.count({ where: { userId, opponentType: 'PVP' } }),
  ]);
  return { matches, meta: paginateMeta(total, page, limit) };
}
