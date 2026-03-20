import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../../common/utils/helpers';
import { ok, created, noContent } from '../../common/utils/response';
import { authenticate, requireAdmin } from '../../common/middleware/auth';
import * as adminService from './admin.service';
import { createQuestSchema, createAchievementSchema, createSeasonSchema, createBPRewardSchema } from './admin.service';

const router = Router();
router.use(authenticate, requireAdmin);

router.get('/dashboard', asyncHandler(async (_req: Request, res: Response) => {
  ok(res, await adminService.getDashboard());
}));

router.get('/users', asyncHandler(async (req: Request, res: Response) => {
  const result = await adminService.adminListUsers(req.query as Record<string, string>);
  ok(res, result.users, undefined, result.meta);
}));

router.post('/users/:id/grant-diamonds', asyncHandler(async (req: Request, res: Response) => {
  const { amount } = validate(z.object({ amount: z.number().int().min(1) }), req.body);
  const result = await adminService.adminGrantDiamonds(req.params.id, amount);
  ok(res, result, `Granted ${amount} diamonds`);
}));

router.get('/quests', asyncHandler(async (_req: Request, res: Response) => { ok(res, await adminService.adminListQuests()); }));
router.post('/quests', asyncHandler(async (req: Request, res: Response) => {
  const quest = await adminService.adminCreateQuest(validate(createQuestSchema, req.body));
  created(res, quest);
}));
router.patch('/quests/:id', asyncHandler(async (req: Request, res: Response) => {
  ok(res, await adminService.adminUpdateQuest(req.params.id, validate(createQuestSchema.partial(), req.body)));
}));
router.patch('/quests/:id/toggle', asyncHandler(async (req: Request, res: Response) => {
  const { isActive } = validate(z.object({ isActive: z.boolean() }), req.body);
  ok(res, await adminService.adminToggleQuest(req.params.id, isActive));
}));

router.get('/achievements', asyncHandler(async (_req: Request, res: Response) => { ok(res, await adminService.adminListAchievements()); }));
router.post('/achievements', asyncHandler(async (req: Request, res: Response) => {
  created(res, await adminService.adminCreateAchievement(validate(createAchievementSchema, req.body)));
}));
router.patch('/achievements/:id', asyncHandler(async (req: Request, res: Response) => {
  ok(res, await adminService.adminUpdateAchievement(req.params.id, validate(createAchievementSchema.partial(), req.body)));
}));

router.get('/battlepass/seasons', asyncHandler(async (_req: Request, res: Response) => { ok(res, await adminService.adminListSeasons()); }));
router.post('/battlepass/seasons', asyncHandler(async (req: Request, res: Response) => {
  created(res, await adminService.adminCreateSeason(validate(createSeasonSchema, req.body)));
}));
router.post('/battlepass/rewards', asyncHandler(async (req: Request, res: Response) => {
  created(res, await adminService.adminCreateBPReward(validate(createBPRewardSchema, req.body)));
}));
router.delete('/battlepass/rewards/:id', asyncHandler(async (req: Request, res: Response) => {
  await adminService.adminDeleteBPReward(req.params.id);
  noContent(res);
}));

router.get('/packs/:packId/pool', asyncHandler(async (req: Request, res: Response) => {
  ok(res, await adminService.adminGetPackPool(req.params.packId));
}));
router.post('/packs/:packId/pool', asyncHandler(async (req: Request, res: Response) => {
  const { cardId, weight } = validate(z.object({ cardId: z.string().uuid(), weight: z.number().int().min(1).default(1) }), req.body);
  created(res, await adminService.adminAddCardToPackPool(req.params.packId, cardId, weight));
}));
router.delete('/packs/:packId/pool/:cardId', asyncHandler(async (req: Request, res: Response) => {
  await adminService.adminRemoveCardFromPackPool(req.params.packId, req.params.cardId);
  noContent(res);
}));

router.get('/settings', asyncHandler(async (_req: Request, res: Response) => { ok(res, await adminService.getSiteSettings()); }));
router.put('/settings/:key', asyncHandler(async (req: Request, res: Response) => {
  const { value } = validate(z.object({ value: z.unknown() }), req.body);
  ok(res, await adminService.setSiteSetting(req.params.key, value));
}));
router.delete('/settings/:key', asyncHandler(async (req: Request, res: Response) => {
  await adminService.deleteSiteSetting(req.params.key);
  noContent(res);
}));

export default router;
