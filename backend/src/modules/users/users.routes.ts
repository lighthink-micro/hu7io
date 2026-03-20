import { Request, Response } from 'express';
import { asyncHandler, validate } from '../../common/utils/helpers';
import { ok } from '../../common/utils/response';
import * as usersService from './users.service';
import { updateProfileSchema } from './users.service';
import { Router } from 'express';
import { authenticate } from '../../common/middleware/auth';

// ─── Controller ───────────────────────────────────────────────────────
export const getProfile = asyncHandler(async (req: Request, res: Response) => {
  const profile = await usersService.getProfile(req.user!.userId);
  ok(res, profile);
});

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  const input = validate(updateProfileSchema, req.body);
  const user = await usersService.updateProfile(req.user!.userId, input);
  ok(res, user, 'Profile updated');
});

export const getStats = asyncHandler(async (req: Request, res: Response) => {
  const stats = await usersService.getUserStats(req.user!.userId);
  ok(res, stats);
});

// ─── Router ───────────────────────────────────────────────────────────
const router = Router();
router.use(authenticate);
router.get('/profile', getProfile);
router.patch('/profile', updateProfile);
router.get('/stats', getStats);

export default router;
