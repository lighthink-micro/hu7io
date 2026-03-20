import { nanoid } from 'nanoid';
import { RewardType } from '@prisma/client';
import { prisma } from '../../config/database';
import {
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
} from '../../common/errors/AppError';
import { awardXP } from '../xp/xp.service';

interface Milestone {
  referrals: number;
  rewardType: RewardType;
  rewardAmount: number;
  label: string;
}

export const REFERRAL_MILESTONES: Milestone[] = [
  { referrals: 3,    rewardType: RewardType.PACK,     rewardAmount: 3,     label: '3 Starter Packs' },
  { referrals: 5,    rewardType: RewardType.PACK,     rewardAmount: 10,    label: '10 Starter Packs' },
  { referrals: 10,   rewardType: RewardType.DIAMONDS, rewardAmount: 1000,  label: '1,000 💎' },
  { referrals: 25,   rewardType: RewardType.DIAMONDS, rewardAmount: 3000,  label: '3,000 💎' },
  { referrals: 50,   rewardType: RewardType.DIAMONDS, rewardAmount: 10000, label: '10,000 💎' },
  { referrals: 100,  rewardType: RewardType.DIAMONDS, rewardAmount: 5000,  label: 'Collector Pack + 5,000 💎' },
  { referrals: 1000, rewardType: RewardType.DIAMONDS, rewardAmount: 50000, label: 'VIP Affiliate Status' },
];

export async function getMyReferralInfo(userId: string) {
  const [refCode, inviteCount, claims] = await Promise.all([
    prisma.referralCode.findUnique({ where: { userId } }),
    prisma.referralInvite.count({ where: { referrerId: userId, isValid: true } }),
    prisma.referralRewardClaim.findMany({ where: { userId }, orderBy: { milestone: 'asc' } }),
  ]);

  const milestones = REFERRAL_MILESTONES.map((m) => ({
    ...m,
    reached: inviteCount >= m.referrals,
    claimed: claims.some((c) => c.milestone === m.referrals),
  }));

  return {
    code: refCode?.code ?? null,
    totalReferrals: inviteCount,
    milestones,
    inviteUrl: refCode ? `https://esportcards.gg/join?ref=${refCode.code}` : null,
  };
}

export async function generateCode(userId: string) {
  const existing = await prisma.referralCode.findUnique({ where: { userId } });
  if (existing) return existing;

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { username: true } });
  const code = `${user.username.toUpperCase().slice(0, 4)}-${nanoid(6).toUpperCase()}`;

  return prisma.referralCode.create({ data: { userId, code } });
}

export async function applyCode(invitedUserId: string, code: string) {
  const refCode = await prisma.referralCode.findUnique({ where: { code } });
  if (!refCode) throw new NotFoundError('Referral code');

  if (refCode.userId === invitedUserId) {
    throw new ForbiddenError('Cannot use your own referral code');
  }

  const alreadyInvited = await prisma.referralInvite.findUnique({
    where: { invitedUserId },
  });
  if (alreadyInvited) {
    throw new ConflictError('You have already used a referral code');
  }

  await prisma.$transaction([
    prisma.referralInvite.create({
      data: { referrerId: refCode.userId, invitedUserId, referralCodeId: refCode.id },
    }),
    prisma.user.update({
      where: { id: refCode.userId },
      data: { diamondsBalance: { increment: 100 }, xp: { increment: 50 } },
    }),
  ]);

  return { message: 'Referral code applied' };
}

export async function claimMilestone(userId: string, milestoneReferrals: number) {
  const milestone = REFERRAL_MILESTONES.find((m) => m.referrals === milestoneReferrals);
  if (!milestone) throw new BadRequestError('Invalid milestone');

  // Idempotency check
  const alreadyClaimed = await prisma.referralRewardClaim.findUnique({
    where: { userId_milestone: { userId, milestone: milestoneReferrals } },
  });
  if (alreadyClaimed) throw new ConflictError('Milestone already claimed');

  // Verify user has enough referrals
  const referralCount = await prisma.referralInvite.count({
    where: { referrerId: userId, isValid: true },
  });
  if (referralCount < milestoneReferrals) {
    throw new BadRequestError(`Need ${milestoneReferrals} referrals (you have ${referralCount})`);
  }

  await prisma.$transaction(async (tx) => {
    await tx.referralRewardClaim.create({
      data: {
        userId,
        milestone: milestoneReferrals,
        rewardType: milestone.rewardType,
        rewardAmount: milestone.rewardAmount,
      },
    });

    if (milestone.rewardType === RewardType.DIAMONDS) {
      await tx.user.update({
        where: { id: userId },
        data: { diamondsBalance: { increment: milestone.rewardAmount } },
      });
    } else if (milestone.rewardType === RewardType.PACK) {
      const starterPack = await tx.pack.findFirst({ where: { packType: 'starter', isActive: true } });
      if (starterPack) {
        await tx.userPack.upsert({
          where: { userId_packId: { userId, packId: starterPack.id } },
          update: { quantity: { increment: milestone.rewardAmount } },
          create: { userId, packId: starterPack.id, quantity: milestone.rewardAmount },
        });
      }
    }
  });

  await awardXP(userId, 200, 'Referral milestone');

  return { milestone: milestoneReferrals, reward: milestone.label };
}
