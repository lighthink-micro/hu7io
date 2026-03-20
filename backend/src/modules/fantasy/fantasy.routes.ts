import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../../common/utils/helpers';
import { ok, created } from '../../common/utils/response';
import { authenticate } from '../../common/middleware/auth';
import * as fantasyService from './fantasy.service';
import { createTeamSchema, saveSlotSchema } from './fantasy.service';

const router = Router();
router.use(authenticate);

router.get('/teams', asyncHandler(async (req: Request, res: Response) => {
  const teams = await fantasyService.getTeams(req.user!.userId);
  ok(res, teams);
}));

router.post('/teams', asyncHandler(async (req: Request, res: Response) => {
  const input = validate(createTeamSchema, req.body);
  const team = await fantasyService.createTeam(req.user!.userId, input);
  created(res, team, 'Fantasy team created');
}));

router.get('/teams/:id', asyncHandler(async (req: Request, res: Response) => {
  const team = await fantasyService.getTeam(req.user!.userId, req.params.id);
  ok(res, team);
}));

router.patch('/teams/:id', asyncHandler(async (req: Request, res: Response) => {
  const input = validate(createTeamSchema.partial(), req.body);
  const team = await fantasyService.updateTeam(req.user!.userId, req.params.id, input);
  ok(res, team, 'Team updated');
}));

router.post('/teams/:id/save-slots', asyncHandler(async (req: Request, res: Response) => {
  const input = validate(saveSlotSchema, req.body);
  const team = await fantasyService.saveSlots(req.user!.userId, req.params.id, input);
  ok(res, team, 'Slots saved');
}));

export default router;
