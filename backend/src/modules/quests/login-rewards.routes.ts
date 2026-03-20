import { Router, Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/helpers';
import { ok } from '../../common/utils/response';
import { authenticate } from '../../common/middleware/auth';
import { prisma } from '../../config/database';

const STREAK_REWARDS = [
  { day: 1, label: '100 💎',       diamonds: 100,  xp: 50  },
  { day: 2, label: '200 💎',       diamonds: 200,  xp: 80  },
  { day: 3, label: 'Pack Starter', diamonds: 0,    xp: 100, pack: 'starter' },
  { day: 4, label: '500 💎',       diamonds: 500,  xp: 120 },
  { day: 5, label: '2× Pack Pro',  diamonds: 0,    xp: 150, pack: 'pro' },
  { day: 6, label: '1,000 💎',     diamonds: 1000, xp: 200 },
  { day: 7, label: 'Pack Élite!',  diamonds: 500,  xp: 300, pack: 'elite' },
];

const router = Router();
router.use(authenticate);

router.get('/login-status', asyncHandler(async (req: Request, res: Response) => {
  const today = new Date().toISOString().split('T')[0];
  const streak = await prisma.loginStreak.findUnique({ where: { userId: req.user!.userId } });

  const currentStreak = streak?.currentStreak ?? 0;
  const alreadyClaimedToday = streak?.lastClaimDate === today;
  const dayIndex = ((currentStreak - 1) % 7);
  const nextReward = STREAK_REWARDS[alreadyClaimedToday ? (dayIndex + 1) % 7 : dayIndex];

  ok(res, {
    currentStreak,
    longestStreak: streak?.longestStreak ?? 0,
    lastClaimDate: streak?.lastClaimDate ?? null,
    alreadyClaimedToday,
    nextReward,
    schedule: STREAK_REWARDS,
  });
}));

export default router;
