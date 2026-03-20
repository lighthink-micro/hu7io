import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../../common/utils/helpers';
import { ok } from '../../common/utils/response';
import { authenticate } from '../../common/middleware/auth';
import * as matchesService from './matches.service';

const router = Router();
router.use(authenticate);

router.post('/simulate', asyncHandler(async (req: Request, res: Response) => {
  const { fantasyTeamId } = validate(z.object({ fantasyTeamId: z.string().uuid() }), req.body);
  const result = await matchesService.simulateAndSaveMatch(req.user!.userId, fantasyTeamId);
  ok(res, result, `Match ${result.result}!`);
}));

router.get('/history', asyncHandler(async (req: Request, res: Response) => {
  const result = await matchesService.getMatchHistory(req.user!.userId, req.query as Record<string, string>);
  ok(res, result.matches, undefined, result.meta);
}));

router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const match = await matchesService.getMatchById(req.user!.userId, req.params.id);
  ok(res, match);
}));

export default router;
