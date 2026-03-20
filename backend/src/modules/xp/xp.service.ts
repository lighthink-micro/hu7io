import { prisma } from '../../config/database';

export const XP_PER_LEVEL = 500;
export function calcLevel(xp: number): number {
  return Math.max(1, Math.floor(xp / XP_PER_LEVEL) + 1);
}

export async function awardXP(userId: string, amount: number, _reason?: string): Promise<{ xp: number; level: number; leveledUp: boolean }> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { xp: true, level: true } });
  const newXp = user.xp + amount;
  const newLevel = calcLevel(newXp);
  const leveledUp = newLevel > user.level;

  let diamondBonus = 0;
  if (leveledUp) {
    diamondBonus = 100; // level-up bonus
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      xp: newXp,
      level: newLevel,
      ...(diamondBonus > 0 && { diamondsBalance: { increment: diamondBonus } }),
    },
  });

  return { xp: newXp, level: newLevel, leveledUp };
}

export async function getProgression(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { xp: true, level: true, diamondsBalance: true },
  });
  const currentLevelXp = (user.level - 1) * XP_PER_LEVEL;
  const nextLevelXp = user.level * XP_PER_LEVEL;
  const progress = user.xp - currentLevelXp;
  const progressPct = Math.round((progress / XP_PER_LEVEL) * 100);

  const [battlePassProgress] = await Promise.all([
    prisma.userBattlePassProgress.findFirst({
      where: { userId, season: { isActive: true } },
      include: { season: { select: { name: true, endsAt: true } } },
    }),
  ]);

  return {
    xp: user.xp,
    level: user.level,
    xpInCurrentLevel: progress,
    xpForNextLevel: XP_PER_LEVEL,
    progressPercent: progressPct,
    diamondsBalance: user.diamondsBalance,
    battlePass: battlePassProgress
      ? {
          level: battlePassProgress.level,
          isPremium: battlePassProgress.isPremium,
          seasonName: battlePassProgress.season.name,
          seasonEndsAt: battlePassProgress.season.endsAt,
        }
      : null,
  };
}
