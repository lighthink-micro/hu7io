import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../../common/utils/helpers';
import { ok } from '../../common/utils/response';
import { authenticate } from '../../common/middleware/auth';
import * as wheelService from './wheel.service';

const router = Router();
router.use(authenticate);

router.get('/status', asyncHandler(async (req: Request, res: Response) => {
  const status = await wheelService.getWheelStatus(req.user!.userId);
  ok(res, status);
}));

router.post('/spin', asyncHandler(async (req: Request, res: Response) => {
  const { spinType } = validate(
    z.object({ spinType: z.enum(['free', 'paid']).default('free') }),
    req.body
  );
  const result = await wheelService.spin(req.user!.userId, spinType);
  ok(res, result, `You won: ${result.reward.label}!`);
}));

export default router;
