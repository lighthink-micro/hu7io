import { Router, Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/helpers';
import { ok } from '../../common/utils/response';
import { authenticate } from '../../common/middleware/auth';
import * as achievementsService from './achievements.service';

const router = Router();

router.get('/', asyncHandler(async (_req: Request, res: Response) => {
  const achievements = await achievementsService.getAchievements();
  ok(res, achievements);
}));

router.get('/me', authenticate, asyncHandler(async (req: Request, res: Response) => {
  const achievements = await achievementsService.getUserAchievements(req.user!.userId);
  ok(res, achievements);
}));

export default router;
