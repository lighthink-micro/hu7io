import { MatchResult } from '@prisma/client';
import { prisma } from '../../config/database';
import { NotFoundError, BadRequestError } from '../../common/errors/AppError';
import { simulateMatch, type SimCard } from './match.simulator';
import { awardXP } from '../xp/xp.service';
import { advanceQuestProgress } from '../quests/quests.service';
import { checkAndUnlockAchievements } from '../achievements/achievements.service';
import { paginate, paginateMeta } from '../../common/utils/helpers';

export async function simulateAndSaveMatch(userId: string, fantasyTeamId: string) {
  // Load fantasy team with slots and cards
  const team = await prisma.fantasyTeam.findUnique({
    where: { id: fantasyTeamId, userId },
    include: {
      slots: {
        include: {
          userCard: {
            include: { card: true },
          },
        },
      },
    },
  });

  if (!team) throw new NotFoundError('Fantasy team');

  const filledSlots = team.slots.filter((s) => s.userCard !== null);
  if (filledSlots.length < 3) {
    throw new BadRequestError('Need at least 3 cards in your team to simulate a match');
  }

  const simCards: SimCard[] = filledSlots.map((slot) => ({
    userCardId: slot.userCard!.id,
    playerName: slot.userCard!.card.playerName,
    rarity: slot.userCard!.card.rarity,
    slotType: slot.slotType,
    statsJson: slot.userCard!.card.statsJson as Record<string, unknown>,
  }));

  const simResult = simulateMatch(simCards);

  const xpAwarded = simResult.result === 'WIN' ? 120 : 40;
  const diamondsAwarded = simResult.result === 'WIN' ? 100 : 0;

  const match = await prisma.$transaction(async (tx) => {
    const newMatch = await tx.match.create({
      data: {
        userId,
        fantasyTeamId,
        opponentType: 'AI',
        opponentName: 'AI Opponent',
        result: simResult.result as MatchResult,
        scoreFor: simResult.teamScore,
        scoreAgainst: simResult.opponentScore,
        xpAwarded,
        diamondsAwarded,
      },
    });

    await tx.matchReport.create({
      data: {
        matchId: newMatch.id,
        reportJson: simResult.reportJson,
        mvpUserCardId: simResult.mvpUserCardId || null,
      },
    });

    if (diamondsAwarded > 0) {
      await tx.user.update({
        where: { id: userId },
        data: { diamondsBalance: { increment: diamondsAwarded } },
      });
    }

    return newMatch;
  });

  await awardXP(userId, xpAwarded, 'Match simulation');
  advanceQuestProgress(userId, 'PLAY_MATCH', 1).catch(() => {});
  if (simResult.result === 'WIN') {
    advanceQuestProgress(userId, 'WIN_MATCH', 1).catch(() => {});
  }
  checkAndUnlockAchievements(userId).catch(() => {});

  return {
    matchId: match.id,
    result: simResult.result,
    scoreFor: simResult.teamScore,
    scoreAgainst: simResult.opponentScore,
    mvp: simResult.mvpPlayerName,
    xpAwarded,
    diamondsAwarded,
    report: simResult.reportJson,
  };
}

export async function getMatchHistory(userId: string, query: Record<string, string>) {
  const { skip, limit, page } = paginate(query);
  const [matches, total] = await Promise.all([
    prisma.match.findMany({
      where: { userId },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { report: { select: { mvpUserCardId: true } } },
    }),
    prisma.match.count({ where: { userId } }),
  ]);
  return { matches, meta: paginateMeta(total, page, limit) };
}

export async function getMatchById(userId: string, matchId: string) {
  const match = await prisma.match.findUnique({
    where: { id: matchId, userId },
    include: { report: true },
  });
  if (!match) throw new NotFoundError('Match');
  return match;
}
