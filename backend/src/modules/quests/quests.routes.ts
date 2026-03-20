import { Router, Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/helpers';
import { ok } from '../../common/utils/response';
import { authenticate } from '../../common/middleware/auth';
import * as questsService from './quests.service';

const router = Router();
router.use(authenticate);

router.get('/daily', asyncHandler(async (req: Request, res: Response) => {
  const quests = await questsService.getDailyQuests(req.user!.userId);
  ok(res, quests);
}));

router.post('/:id/claim', asyncHandler(async (req: Request, res: Response) => {
  const result = await questsService.claimQuestReward(req.user!.userId, req.params.id);
  ok(res, result, `Reward claimed for quest: ${result.questName}`);
}));

export default router;
