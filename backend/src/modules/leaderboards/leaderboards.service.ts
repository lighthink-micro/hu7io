import { LeaderboardType } from '@prisma/client';
import { prisma } from '../../config/database';
import { BadRequestError } from '../../common/errors/AppError';

const VALID_TYPES = Object.values(LeaderboardType);

export async function getLeaderboard(type: string, limit = 50) {
  if (!VALID_TYPES.includes(type as LeaderboardType)) {
    throw new BadRequestError(`Invalid leaderboard type. Valid: ${VALID_TYPES.join(', ')}`);
  }

  switch (type as LeaderboardType) {
    case LeaderboardType.FANTASY_POINTS:
      return getLiveLeaderboard('fantasyPoints', limit);
    case LeaderboardType.PVP_WINS:
      return getPvPLeaderboard(limit);
    case LeaderboardType.COLLECTION_SIZE:
      return getCollectionLeaderboard(limit);
    case LeaderboardType.REFERRALS:
      return getReferralLeaderboard(limit);
    case LeaderboardType.LEVEL:
      return getLiveLeaderboard('level', limit);
    default:
      return [];
  }
}

async function getLiveLeaderboard(field: 'fantasyPoints' | 'level', limit: number) {
  const orderBy: Record<string, 'desc'> = { [field]: 'desc' };
  const users = await prisma.user.findMany({
    take: limit,
    orderBy,
    select: { id: true, username: true, level: true, xp: true, avatarUrl: true },
  });
  return users.map((u, i) => ({ rank: i + 1, ...u }));
}

async function getPvPLeaderboard(limit: number) {
  const stats = await prisma.match.groupBy({
    by: ['userId'],
    where: { result: 'WIN', opponentType: 'PVP' },
    _count: { _all: true },
    orderBy: { _count: { userId: 'desc' } },
    take: limit,
  });

  const users = await prisma.user.findMany({
    where: { id: { in: stats.map((s) => s.userId) } },
    select: { id: true, username: true, level: true, avatarUrl: true },
  });

  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));

  return stats.map((s, i) => ({
    rank: i + 1,
    ...userMap[s.userId],
    pvpWins: s._count._all,
  }));
}

async function getCollectionLeaderboard(limit: number) {
  const counts = await prisma.userCard.groupBy({
    by: ['userId'],
    _count: { _all: true },
    orderBy: { _count: { userId: 'desc' } },
    take: limit,
  });

  const users = await prisma.user.findMany({
    where: { id: { in: counts.map((c) => c.userId) } },
    select: { id: true, username: true, level: true, avatarUrl: true },
  });

  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));
  return counts.map((c, i) => ({
    rank: i + 1,
    ...userMap[c.userId],
    cardsOwned: c._count._all,
  }));
}

async function getReferralLeaderboard(limit: number) {
  const counts = await prisma.referralInvite.groupBy({
    by: ['referrerId'],
    where: { isValid: true },
    _count: { _all: true },
    orderBy: { _count: { referrerId: 'desc' } },
    take: limit,
  });

  const users = await prisma.user.findMany({
    where: { id: { in: counts.map((c) => c.referrerId) } },
    select: { id: true, username: true, level: true, avatarUrl: true },
  });

  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));
  return counts.map((c, i) => ({
    rank: i + 1,
    ...userMap[c.referrerId],
    referrals: c._count._all,
  }));
}
