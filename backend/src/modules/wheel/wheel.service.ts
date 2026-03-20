import { RewardType, SpinType } from '@prisma/client';
import { prisma } from '../../config/database';
import { BadRequestError } from '../../common/errors/AppError';
import { env } from '../../config/env';
import { awardXP } from '../xp/xp.service';
import { advanceQuestProgress } from '../quests/quests.service';

interface WheelSegment {
  label: string;
  rewardType: RewardType;
  rewardAmount: number;
  packType?: string;
  weight: number;
}

export const WHEEL_SEGMENTS: WheelSegment[] = [
  { label: '100 💎',        rewardType: RewardType.DIAMONDS, rewardAmount: 100,    weight: 3000 },
  { label: '250 💎',        rewardType: RewardType.DIAMONDS, rewardAmount: 250,    weight: 2400 },
  { label: '500 💎',        rewardType: RewardType.DIAMONDS, rewardAmount: 500,    weight: 1800 },
  { label: 'Pack Starter',  rewardType: RewardType.PACK,     rewardAmount: 1,      packType: 'starter', weight: 1400 },
  { label: '1,000 💎',      rewardType: RewardType.DIAMONDS, rewardAmount: 1000,   weight: 800  },
  { label: 'Pack Pro',      rewardType: RewardType.PACK,     rewardAmount: 1,      packType: 'pro',     weight: 400  },
  { label: '2,500 💎',      rewardType: RewardType.DIAMONDS, rewardAmount: 2500,   weight: 150  },
  { label: 'Pack Elite',    rewardType: RewardType.PACK,     rewardAmount: 1,      packType: 'elite',   weight: 40   },
  { label: '10,000 💎',     rewardType: RewardType.DIAMONDS, rewardAmount: 10000,  weight: 9    },
  { label: '100,000 💎',    rewardType: RewardType.DIAMONDS, rewardAmount: 100000, weight: 1    },
];

export function pickWheelSegment(): WheelSegment {
  const total = WHEEL_SEGMENTS.reduce((s, seg) => s + seg.weight, 0);
  let roll = Math.random() * total;
  for (const seg of WHEEL_SEGMENTS) {
    roll -= seg.weight;
    if (roll <= 0) return seg;
  }
  return WHEEL_SEGMENTS[0];
}

export async function getWheelStatus(userId: string) {
  const lastSpin = await prisma.wheelSpin.findFirst({
    where: { userId, spinType: SpinType.FREE },
    orderBy: { createdAt: 'desc' },
  });

  const cooldownMs = env.WHEEL_FREE_COOLDOWN_HOURS * 60 * 60 * 1000;
  const now = Date.now();
  const nextFreeSpinAt = lastSpin
    ? new Date(lastSpin.createdAt.getTime() + cooldownMs)
    : new Date(0);

  const canFreeSpin = now >= nextFreeSpinAt.getTime();
  const msUntilFree = canFreeSpin ? 0 : nextFreeSpinAt.getTime() - now;

  const history = await prisma.wheelSpin.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: { rewardLabel: true, rewardType: true, rewardAmount: true, spinType: true, createdAt: true },
  });

  return {
    canFreeSpin,
    nextFreeSpinAt: canFreeSpin ? null : nextFreeSpinAt,
    msUntilFree,
    paidSpinCost: env.WHEEL_SPIN_COST_DIAMONDS,
    segments: WHEEL_SEGMENTS.map(({ label, rewardType, rewardAmount }) => ({ label, rewardType, rewardAmount })),
    history,
  };
}

export async function spin(userId: string, spinType: 'free' | 'paid') {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { diamondsBalance: true },
  });

  // Validate free spin cooldown
  if (spinType === 'free') {
    const lastFreeSpin = await prisma.wheelSpin.findFirst({
      where: { userId, spinType: SpinType.FREE },
      orderBy: { createdAt: 'desc' },
    });
    const cooldownMs = env.WHEEL_FREE_COOLDOWN_HOURS * 60 * 60 * 1000;
    if (lastFreeSpin && Date.now() - lastFreeSpin.createdAt.getTime() < cooldownMs) {
      const remaining = Math.ceil(
        (lastFreeSpin.createdAt.getTime() + cooldownMs - Date.now()) / 1000 / 60
      );
      throw new BadRequestError(`Free spin not ready. ${remaining} minutes remaining.`);
    }
  }

  // Validate paid spin
  if (spinType === 'paid') {
    if (user.diamondsBalance < env.WHEEL_SPIN_COST_DIAMONDS) {
      throw new BadRequestError(
        `Insufficient diamonds. Need ${env.WHEEL_SPIN_COST_DIAMONDS} 💎.`
      );
    }
  }

  const segment = pickWheelSegment();

  await prisma.$transaction(async (tx) => {
    // Deduct paid spin cost
    if (spinType === 'paid') {
      await tx.user.update({
        where: { id: userId },
        data: { diamondsBalance: { decrement: env.WHEEL_SPIN_COST_DIAMONDS } },
      });
    }

    // Grant reward
    if (segment.rewardType === RewardType.DIAMONDS) {
      await tx.user.update({
        where: { id: userId },
        data: { diamondsBalance: { increment: segment.rewardAmount } },
      });
    } else if (segment.rewardType === RewardType.PACK && segment.packType) {
      const pack = await tx.pack.findFirst({
        where: { packType: segment.packType, isActive: true },
      });
      if (pack) {
        await tx.userPack.upsert({
          where: { userId_packId: { userId, packId: pack.id } },
          update: { quantity: { increment: segment.rewardAmount } },
          create: { userId, packId: pack.id, quantity: segment.rewardAmount },
        });
      }
    }

    // Log the spin
    await tx.wheelSpin.create({
      data: {
        userId,
        rewardType: segment.rewardType,
        rewardAmount: segment.rewardAmount,
        rewardLabel: segment.label,
        spinType: spinType === 'free' ? SpinType.FREE : SpinType.PAID,
      },
    });
  });

  // Side effects (non-blocking)
  awardXP(userId, 25, 'Wheel spin').catch(() => {});
  advanceQuestProgress(userId, 'WHEEL_SPIN', 1).catch(() => {});

  return {
    reward: {
      label: segment.label,
      type: segment.rewardType,
      amount: segment.rewardAmount,
    },
  };
}
