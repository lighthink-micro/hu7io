import { RewardType } from '@prisma/client';
import { prisma } from '../../config/database';
import { awardXP } from '../xp/xp.service';

interface AchievementCheck {
  code: string;
  check: (stats: UserStats) => boolean;
}

interface UserStats {
  packsOpened: number;
  pvpWins: number;
  pvpLosses: number;
  matchesPlayed: number;
  cardsOwned: number;
  referrals: number;
  level: number;
  loginStreak: number;
  questsCompleted: number;
  wheelSpins: number;
}

// These must match seeds in prisma/seed.ts
const ACHIEVEMENT_CHECKS: AchievementCheck[] = [
  { code: 'FIRST_PACK',      check: (s) => s.packsOpened >= 1 },
  { code: 'PACK_5',          check: (s) => s.packsOpened >= 5 },
  { code: 'PACK_20',         check: (s) => s.packsOpened >= 20 },
  { code: 'FIRST_MATCH',     check: (s) => s.matchesPlayed >= 1 },
  { code: 'PVP_WIN_5',       check: (s) => s.pvpWins >= 5 },
  { code: 'PVP_WIN_20',      check: (s) => s.pvpWins >= 20 },
  { code: 'REFERRAL_1',      check: (s) => s.referrals >= 1 },
  { code: 'REFERRAL_5',      check: (s) => s.referrals >= 5 },
  { code: 'LEVEL_5',         check: (s) => s.level >= 5 },
  { code: 'LEVEL_10',        check: (s) => s.level >= 10 },
  { code: 'STREAK_7',        check: (s) => s.loginStreak >= 7 },
  { code: 'CARDS_20',        check: (s) => s.cardsOwned >= 20 },
  { code: 'WHEEL_FIRST',     check: (s) => s.wheelSpins >= 1 },
  { code: 'QUESTS_50',       check: (s) => s.questsCompleted >= 50 },
];

async function getUserStats(userId: string): Promise<UserStats> {
  const [user, pvpStats, matchCount, cardCount, referralCount, questCount, wheelCount, loginStreak] =
    await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { level: true } }),
      prisma.match.groupBy({ by: ['result'], where: { userId }, _count: true }),
      prisma.match.count({ where: { userId } }),
      prisma.userCard.count({ where: { userId } }),
      prisma.referralInvite.count({ where: { referrerId: userId, isValid: true } }),
      prisma.userDailyQuestProgress.count({ where: { userId, completed: true } }),
      prisma.wheelSpin.count({ where: { userId } }),
      prisma.loginStreak.findUnique({ where: { userId }, select: { currentStreak: true } }),
    ]);

  const packCount = await prisma.packOpening.count({ where: { userId } });
  const pvpWins = pvpStats.find((s) => s.result === 'WIN')?._count ?? 0;
  const pvpLosses = pvpStats.find((s) => s.result === 'LOSS')?._count ?? 0;

  return {
    packsOpened: packCount,
    pvpWins,
    pvpLosses,
    matchesPlayed: matchCount,
    cardsOwned: cardCount,
    referrals: referralCount,
    level: user.level,
    loginStreak: loginStreak?.currentStreak ?? 0,
    questsCompleted: questCount,
    wheelSpins: wheelCount,
  };
}

export async function checkAndUnlockAchievements(userId: string): Promise<string[]> {
  const [stats, allAchievements, userAchievements] = await Promise.all([
    getUserStats(userId),
    prisma.achievement.findMany({ where: { isActive: true } }),
    prisma.userAchievement.findMany({ where: { userId }, select: { achievementId: true } }),
  ]);

  const unlockedIds = new Set(userAchievements.map((ua) => ua.achievementId));
  const newlyUnlocked: string[] = [];

  for (const achievement of allAchievements) {
    if (unlockedIds.has(achievement.id)) continue;

    const checkDef = ACHIEVEMENT_CHECKS.find((c) => c.code === achievement.code);
    if (!checkDef || !checkDef.check(stats)) continue;

    // Unlock!
    await prisma.$transaction(async (tx) => {
      await tx.userAchievement.create({
        data: { userId, achievementId: achievement.id },
      });

      if (achievement.rewardType === RewardType.DIAMONDS && achievement.rewardAmount > 0) {
        await tx.user.update({
          where: { id: userId },
          data: { diamondsBalance: { increment: achievement.rewardAmount } },
        });
      }
    });

    if (achievement.rewardXp > 0) {
      await awardXP(userId, achievement.rewardXp, `Achievement: ${achievement.name}`);
    }

    newlyUnlocked.push(achievement.code);
  }

  return newlyUnlocked;
}

export async function getAchievements() {
  return prisma.achievement.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } });
}

export async function getUserAchievements(userId: string) {
  return prisma.userAchievement.findMany({
    where: { userId },
    include: { achievement: true },
    orderBy: { unlockedAt: 'desc' },
  });
}
