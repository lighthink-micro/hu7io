import { Router, Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/helpers';
import { ok } from '../../common/utils/response';
import * as leaderboardsService from './leaderboards.service';

const router = Router();

router.get('/:type', asyncHandler(async (req: Request, res: Response) => {
  const limit = Math.min(100, parseInt(req.query.limit as string || '50', 10));
  const data = await leaderboardsService.getLeaderboard(req.params.type.toUpperCase(), limit);
  ok(res, data);
}));

export default router;
