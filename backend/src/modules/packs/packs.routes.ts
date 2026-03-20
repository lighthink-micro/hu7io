import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../../common/utils/helpers';
import { ok, created } from '../../common/utils/response';
import { authenticate, requireAdmin } from '../../common/middleware/auth';
import * as packsService from './packs.service';

const router = Router();

router.get('/', asyncHandler(async (_req: Request, res: Response) => {
  const packs = await packsService.listPacks();
  ok(res, packs);
}));

router.post('/:id/buy', authenticate, asyncHandler(async (req: Request, res: Response) => {
  const result = await packsService.buyPack(req.user!.userId, req.params.id);
  ok(res, result, 'Pack purchased');
}));

router.post('/:id/open', authenticate, asyncHandler(async (req: Request, res: Response) => {
  const result = await packsService.openPack(req.user!.userId, req.params.id);
  ok(res, result, 'Pack opened!');
}));

const createPackSchema = z.object({
  name: z.string().min(1),
  packType: z.string().min(1),
  priceDiamonds: z.number().int().min(0),
  cardCount: z.number().int().min(1).max(20).default(5),
  description: z.string().optional(),
  imageUrl: z.string().url().optional(),
  rarityDistributionJson: z.record(z.number()).optional(),
});

router.post('/', authenticate, requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  const input = validate(createPackSchema, req.body);
  const pack = await packsService.adminCreatePack(input);
  created(res, pack, 'Pack created');
}));

router.patch('/:id', authenticate, requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  const pack = await import('../../config/database').then(({ prisma }) =>
    prisma.pack.update({ where: { id: req.params.id }, data: req.body })
  );
  ok(res, pack, 'Pack updated');
}));

export default router;
