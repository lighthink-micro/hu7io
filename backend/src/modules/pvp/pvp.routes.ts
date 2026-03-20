import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../../common/utils/helpers';
import { ok } from '../../common/utils/response';
import { authenticate } from '../../common/middleware/auth';
import * as pvpService from './pvp.service';

const router = Router();
router.use(authenticate);

router.post('/challenge', asyncHandler(async (req: Request, res: Response) => {
  const { opponentId, fantasyTeamId } = validate(
    z.object({ opponentId: z.string().uuid(), fantasyTeamId: z.string().uuid() }),
    req.body
  );
  const result = await pvpService.challengeOpponent(req.user!.userId, opponentId, fantasyTeamId);
  ok(res, result, `PvP ${result.result}!`);
}));

router.get('/history', asyncHandler(async (req: Request, res: Response) => {
  const result = await pvpService.getPvPHistory(req.user!.userId, req.query as Record<string, string>);
  ok(res, result.matches, undefined, result.meta);
}));

export default router;
