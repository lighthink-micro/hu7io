import { Router, Request, Response } from 'express';
import { asyncHandler, validate } from '../../common/utils/helpers';
import { ok, created } from '../../common/utils/response';
import { authenticate } from '../../common/middleware/auth';
import { createListingSchema } from './marketplace.service';
import * as marketplaceService from './marketplace.service';

const router = Router();

router.get('/listings', asyncHandler(async (req: Request, res: Response) => {
  const result = await marketplaceService.getListings(req.query as Record<string, string>);
  ok(res, result.listings, undefined, result.meta);
}));

router.post('/listings', authenticate, asyncHandler(async (req: Request, res: Response) => {
  const input = validate(createListingSchema, req.body);
  const listing = await marketplaceService.createListing(req.user!.userId, input);
  created(res, listing, 'Card listed on marketplace');
}));

router.post('/listings/:id/buy', authenticate, asyncHandler(async (req: Request, res: Response) => {
  const result = await marketplaceService.buyListing(req.user!.userId, req.params.id);
  ok(res, result, `Card purchased: ${result.cardName}`);
}));

router.patch('/listings/:id/cancel', authenticate, asyncHandler(async (req: Request, res: Response) => {
  const result = await marketplaceService.cancelListing(req.user!.userId, req.params.id);
  ok(res, result, 'Listing cancelled');
}));

export default router;
