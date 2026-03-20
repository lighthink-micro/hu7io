import { Router, Request, Response } from 'express';
import { prisma } from '../../config/database';
import { asyncHandler } from '../../common/utils/helpers';
import { ok } from '../../common/utils/response';
import { authenticate } from '../../common/middleware/auth';
import { paginate, paginateMeta } from '../../common/utils/helpers';

// ─── Service ──────────────────────────────────────────────────────────
export async function getInventoryCards(userId: string, query: Record<string, string>) {
  const { skip, limit, page } = paginate(query);
  const [cards, total] = await Promise.all([
    prisma.userCard.findMany({
      where: { userId },
      include: { card: true },
      skip,
      take: limit,
      orderBy: { obtainedAt: 'desc' },
    }),
    prisma.userCard.count({ where: { userId } }),
  ]);
  return { cards, meta: paginateMeta(total, page, limit) };
}

export async function getInventoryPacks(userId: string) {
  return prisma.userPack.findMany({
    where: { userId, quantity: { gt: 0 } },
    include: { pack: true },
  });
}

export async function getFullInventory(userId: string) {
  const [cards, packs, items] = await Promise.all([
    prisma.userCard.count({ where: { userId } }),
    prisma.userPack.aggregate({ where: { userId }, _sum: { quantity: true } }),
    prisma.inventoryItem.findMany({ where: { userId } }),
  ]);
  return {
    cardCount: cards,
    packCount: packs._sum.quantity ?? 0,
    items,
  };
}

// ─── Routes ───────────────────────────────────────────────────────────
const router = Router();
router.use(authenticate);

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const data = await getFullInventory(req.user!.userId);
  ok(res, data);
}));

router.get('/cards', asyncHandler(async (req: Request, res: Response) => {
  const result = await getInventoryCards(req.user!.userId, req.query as Record<string, string>);
  ok(res, result.cards, undefined, result.meta);
}));

router.get('/packs', asyncHandler(async (req: Request, res: Response) => {
  const packs = await getInventoryPacks(req.user!.userId);
  ok(res, packs);
}));

export default router;
