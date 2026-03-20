import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../../common/utils/helpers';
import { ok } from '../../common/utils/response';
import { authenticate } from '../../common/middleware/auth';
import * as battlepassService from './battlepass.service';

const router = Router();
router.use(authenticate);

router.get('/current', asyncHandler(async (req: Request, res: Response) => {
  const data = await battlepassService.getCurrentSeason(req.user!.userId);
  ok(res, data);
}));

router.post('/claim/:rewardId', asyncHandler(async (req: Request, res: Response) => {
  const result = await battlepassService.claimReward(req.user!.userId, req.params.rewardId);
  ok(res, result, `Claimed: ${result.label}`);
}));

router.post('/upgrade', asyncHandler(async (req: Request, res: Response) => {
  const { seasonId } = validate(z.object({ seasonId: z.string().uuid() }), req.body);
  const result = await battlepassService.upgradePremium(req.user!.userId, seasonId);
  ok(res, result, 'Upgraded to Premium Battle Pass!');
}));

export default router;
