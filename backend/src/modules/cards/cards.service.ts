import { Rarity } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/database';
import { NotFoundError } from '../../common/errors/AppError';
import { paginate, paginateMeta } from '../../common/utils/helpers';

export const createCardSchema = z.object({
  playerName: z.string().min(1).max(100),
  teamName: z.string().min(1).max(100),
  game: z.string().min(1).max(50),
  role: z.string().min(1).max(50),
  rarity: z.nativeEnum(Rarity),
  season: z.string().min(1).max(20),
  imageUrl: z.string().url().optional(),
  statsJson: z.record(z.unknown()).optional(),
});

export const updateCardSchema = createCardSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export type CreateCardInput = z.infer<typeof createCardSchema>;
export type UpdateCardInput = z.infer<typeof updateCardSchema>;

export async function listCards(query: { page?: string; limit?: string; game?: string; rarity?: string }) {
  const { skip, limit, page } = paginate(query);
  const where = {
    isActive: true,
    ...(query.game && { game: query.game }),
    ...(query.rarity && { rarity: query.rarity as Rarity }),
  };

  const [cards, total] = await Promise.all([
    prisma.card.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
    prisma.card.count({ where }),
  ]);

  return { cards, meta: paginateMeta(total, page, limit) };
}

export async function getCard(id: string) {
  const card = await prisma.card.findUnique({ where: { id } });
  if (!card) throw new NotFoundError('Card');
  return card;
}

export async function createCard(input: CreateCardInput) {
  return prisma.card.create({ data: { ...input, statsJson: input.statsJson ?? {} } });
}

export async function updateCard(id: string, input: UpdateCardInput) {
  await getCard(id);
  return prisma.card.update({ where: { id }, data: input });
}

export async function deleteCard(id: string) {
  await getCard(id);
  return prisma.card.update({ where: { id }, data: { isActive: false } });
}
