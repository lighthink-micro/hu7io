import { Router, Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/helpers';
import { ok } from '../../common/utils/response';
import { authenticate } from '../../common/middleware/auth';
import { getProgression } from './xp.service';

const router = Router();
router.use(authenticate);

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const progression = await getProgression(req.user!.userId);
  ok(res, progression);
}));

export default router;
