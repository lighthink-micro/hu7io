import { prisma } from '../../config/database';
import { NotFoundError } from '../../common/errors/AppError';
import { USER_SAFE_SELECT } from '../../common/types';
import { z } from 'zod';

export const updateProfileSchema = z.object({
  username: z.string().min(3).max(24).regex(/^[a-zA-Z0-9_-]+$/).optional(),
  bio: z.string().max(200).optional(),
  avatarUrl: z.string().url().optional().nullable(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      ...USER_SAFE_SELECT,
      referralCode: { select: { code: true } },
      loginStreak: { select: { currentStreak: true, longestStreak: true, lastClaimDate: true } },
      _count: {
        select: {
          userCards: true,
          matchesAsPlayer: true,
          userAchievements: true,
        },
      },
    },
  });
  if (!user) throw new NotFoundError('User');
  return user;
}

export async function updateProfile(userId: string, input: UpdateProfileInput) {
  if (input.username) {
    const existing = await prisma.user.findFirst({
      where: { username: input.username, NOT: { id: userId } },
    });
    if (existing) {
      const { ConflictError } = await import('../../common/errors/AppError');
      throw new ConflictError('Username already taken');
    }
  }

  return prisma.user.update({
    where: { id: userId },
    data: input,
    select: USER_SAFE_SELECT,
  });
}

export async function getUserStats(userId: string) {
  const [user, pvpStats, questStats] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        xp: true,
        level: true,
        diamondsBalance: true,
        _count: { select: { userCards: true, matchesAsPlayer: true } },
      },
    }),
    prisma.match.groupBy({
      by: ['result'],
      where: { userId },
      _count: true,
    }),
    prisma.userDailyQuestProgress.count({
      where: { userId, completed: true },
    }),
  ]);

  const wins = pvpStats.find((s) => s.result === 'WIN')?._count ?? 0;
  const losses = pvpStats.find((s) => s.result === 'LOSS')?._count ?? 0;
  const total = wins + losses;

  return {
    xp: user.xp,
    level: user.level,
    diamondsBalance: user.diamondsBalance,
    cardsOwned: user._count.userCards,
    matchesPlayed: total,
    pvpWins: wins,
    pvpLosses: losses,
    winRate: total > 0 ? Math.round((wins / total) * 100) : 0,
    questsCompleted: questStats,
  };
}
