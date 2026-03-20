import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../../common/utils/helpers';
import { ok } from '../../common/utils/response';
import { authenticate } from '../../common/middleware/auth';
import * as referralsService from './referrals.service';

const router = Router();
router.use(authenticate);

router.get('/me', asyncHandler(async (req: Request, res: Response) => {
  const info = await referralsService.getMyReferralInfo(req.user!.userId);
  ok(res, info);
}));

router.post('/generate', asyncHandler(async (req: Request, res: Response) => {
  const code = await referralsService.generateCode(req.user!.userId);
  ok(res, code);
}));

router.post('/apply-code', asyncHandler(async (req: Request, res: Response) => {
  const { code } = validate(z.object({ code: z.string().min(1) }), req.body);
  const result = await referralsService.applyCode(req.user!.userId, code);
  ok(res, result);
}));

router.post('/claim-milestone', asyncHandler(async (req: Request, res: Response) => {
  const { milestone } = validate(z.object({ milestone: z.number().int().positive() }), req.body);
  const result = await referralsService.claimMilestone(req.user!.userId, milestone);
  ok(res, result, `Milestone reward claimed: ${result.reward}`);
}));

export default router;
