import { Router, Request, Response } from 'express';
import { asyncHandler, validate } from '../../common/utils/helpers';
import { ok, created, noContent } from '../../common/utils/response';
import { authenticate, requireAdmin } from '../../common/middleware/auth';
import { createCardSchema, updateCardSchema } from './cards.service';
import * as cardsService from './cards.service';

const router = Router();

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const result = await cardsService.listCards(req.query as Record<string, string>);
  ok(res, result.cards, undefined, result.meta);
}));

router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const card = await cardsService.getCard(req.params.id);
  ok(res, card);
}));

router.post('/', authenticate, requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  const input = validate(createCardSchema, req.body);
  const card = await cardsService.createCard(input);
  created(res, card, 'Card created');
}));

router.patch('/:id', authenticate, requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  const input = validate(updateCardSchema, req.body);
  const card = await cardsService.updateCard(req.params.id, input);
  ok(res, card, 'Card updated');
}));

router.delete('/:id', authenticate, requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  await cardsService.deleteCard(req.params.id);
  noContent(res);
}));

export default router;
