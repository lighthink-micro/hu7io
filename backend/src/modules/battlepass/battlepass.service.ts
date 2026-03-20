import { BattlePassTrack, RewardType } from '@prisma/client';
import { prisma } from '../../config/database';
import { NotFoundError, BadRequestError, ConflictError } from '../../common/errors/AppError';

export const BP_XP_PER_LEVEL = 1000;
export const BP_PREMIUM_COST = 2500;

export function calcBPLevel(xp: number): number {
  return Math.max(1, Math.floor(xp / BP_XP_PER_LEVEL) + 1);
}

export async function getCurrentSeason(userId: string) {
  const season = await prisma.battlePassSeason.findFirst({
    where: { isActive: true },
    include: {
      rewards: { orderBy: [{ level: 'asc' }, { trackType: 'asc' }] },
    },
  });

  if (!season) return null;

  const progress = await prisma.userBattlePassProgress.upsert({
    where: { userId_seasonId: { userId, seasonId: season.id } },
    update: {},
    create: { userId, seasonId: season.id, xp: 0, level: 1, isPremium: false },
    include: { claims: { select: { rewardId: true } } },
  });

  const claimedIds = new Set(progress.claims.map((c) => c.rewardId));

  return {
    season: { id: season.id, name: season.name, startsAt: season.startsAt, endsAt: season.endsAt },
    progress: {
      xp: progress.xp,
      level: progress.level,
      isPremium: progress.isPremium,
      xpInCurrentLevel: progress.xp % BP_XP_PER_LEVEL,
      xpForNextLevel: BP_XP_PER_LEVEL,
    },
    rewards: season.rewards.map((r) => ({
      id: r.id,
      level: r.level,
      track: r.trackType,
      rewardType: r.rewardType,
      rewardAmount: r.rewardAmount,
      label: r.label,
      emoji: r.emoji,
      claimable: progress.level >= r.level && (r.trackType === BattlePassTrack.FREE || progress.isPremium),
      claimed: claimedIds.has(r.id),
    })),
  };
}

export async function claimReward(userId: string, rewardId: string) {
  const reward = await prisma.battlePassReward.findUnique({
    where: { id: rewardId },
    include: { season: true },
  });
  if (!reward) throw new NotFoundError('Battle pass reward');
  if (!reward.season.isActive) throw new BadRequestError('Season is not active');

  const progress = await prisma.userBattlePassProgress.findUnique({
    where: { userId_seasonId: { userId, seasonId: reward.seasonId } },
    include: { claims: { where: { rewardId } } },
  });

  if (!progress) throw new BadRequestError('No battle pass progress found');
  if (progress.claims.length > 0) throw new ConflictError('Reward already claimed');
  if (progress.level < reward.level) {
    throw new BadRequestError(`Need level ${reward.level} (you are level ${progress.level})`);
  }
  if (reward.trackType === BattlePassTrack.PREMIUM && !progress.isPremium) {
    throw new BadRequestError('Premium battle pass required for this reward');
  }

  await prisma.$transaction(async (tx) => {
    await tx.userBattlePassClaim.create({
      data: { progressId: progress.id, rewardId },
    });

    if (reward.rewardType === RewardType.DIAMONDS) {
      await tx.user.update({
        where: { id: userId },
        data: { diamondsBalance: { increment: reward.rewardAmount } },
      });
    } else if (reward.rewardType === RewardType.PACK) {
      const pack = await tx.pack.findFirst({ where: { isActive: true, packType: 'starter' } });
      if (pack) {
        await tx.userPack.upsert({
          where: { userId_packId: { userId, packId: pack.id } },
          update: { quantity: { increment: reward.rewardAmount } },
          create: { userId, packId: pack.id, quantity: reward.rewardAmount },
        });
      }
    } else if (reward.rewardType === RewardType.XP) {
      await tx.user.update({
        where: { id: userId },
        data: { xp: { increment: reward.rewardAmount } },
      });
    }
  });

  return { rewardId, label: reward.label, rewardType: reward.rewardType, rewardAmount: reward.rewardAmount };
}

export async function upgradePremium(userId: string, seasonId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { diamondsBalance: true },
  });
  if (user.diamondsBalance < BP_PREMIUM_COST) {
    throw new BadRequestError(`Need ${BP_PREMIUM_COST} 💎 to upgrade`);
  }

  const progress = await prisma.userBattlePassProgress.findFirst({
    where: { userId, seasonId },
  });
  if (!progress) throw new BadRequestError('Join the season first');
  if (progress.isPremium) throw new ConflictError('Already premium');

  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { diamondsBalance: { decrement: BP_PREMIUM_COST } } }),
    prisma.userBattlePassProgress.update({ where: { id: progress.id }, data: { isPremium: true } }),
  ]);

  return { isPremium: true };
}

export async function awardBattlePassXP(userId: string, xpAmount: number): Promise<void> {
  const season = await prisma.battlePassSeason.findFirst({ where: { isActive: true } });
  if (!season) return;

  const progress = await prisma.userBattlePassProgress.upsert({
    where: { userId_seasonId: { userId, seasonId: season.id } },
    update: { xp: { increment: xpAmount } },
    create: { userId, seasonId: season.id, xp: xpAmount, level: 1, isPremium: false },
  });

  const newLevel = calcBPLevel(progress.xp + xpAmount);
  if (newLevel > progress.level) {
    await prisma.userBattlePassProgress.update({
      where: { id: progress.id },
      data: { level: newLevel },
    });
  }
}
