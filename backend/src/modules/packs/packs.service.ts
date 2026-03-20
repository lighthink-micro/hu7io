import { Rarity } from '@prisma/client';
import { nanoid } from 'nanoid';
import { prisma } from '../../config/database';
import { NotFoundError, BadRequestError, ForbiddenError } from '../../common/errors/AppError';
import { awardXP } from '../xp/xp.service';
import { checkAndUnlockAchievements } from '../achievements/achievements.service';

// ─── Rarity weights (base) ───────────────────────────────────────────
const RARITY_WEIGHTS: Record<Rarity, number> = {
  COMMON: 550,
  RARE: 300,
  EPIC: 100,
  LEGENDARY: 45,
  MYTHIC: 5,
};

export function weightedRarityPick(overrides?: Partial<Record<Rarity, number>>): Rarity {
  const weights = { ...RARITY_WEIGHTS, ...overrides };
  const total = Object.values(weights).reduce((s, w) => s + w, 0);
  let roll = Math.random() * total;
  for (const [rarity, weight] of Object.entries(weights)) {
    roll -= weight;
    if (roll <= 0) return rarity as Rarity;
  }
  return Rarity.COMMON;
}

async function drawCard(packId: string, rarity: Rarity) {
  const pool = await prisma.packCardPool.findMany({
    where: { packId, card: { rarity, isActive: true } },
    include: { card: true },
  });
  if (!pool.length) {
    // Fallback to common if no card of target rarity exists in pool
    const fallback = await prisma.packCardPool.findMany({
      where: { packId, card: { rarity: Rarity.COMMON, isActive: true } },
      include: { card: true },
    });
    if (!fallback.length) throw new BadRequestError('Pack card pool is empty');
    const pick = fallback[Math.floor(Math.random() * fallback.length)];
    return pick.card;
  }

  // Weighted pick within pool
  const totalWeight = pool.reduce((s, p) => s + p.weight, 0);
  let roll = Math.random() * totalWeight;
  for (const entry of pool) {
    roll -= entry.weight;
    if (roll <= 0) return entry.card;
  }
  return pool[0].card;
}

export async function openPack(userId: string, packId: string) {
  const pack = await prisma.pack.findUnique({
    where: { id: packId, isActive: true },
  });
  if (!pack) throw new NotFoundError('Pack');

  // Check user owns a pack
  const userPack = await prisma.userPack.findUnique({
    where: { userId_packId: { userId, packId } },
  });
  if (!userPack || userPack.quantity < 1) {
    throw new BadRequestError("You don't own this pack");
  }

  // Parse rarity distribution overrides from pack config
  const distribution = pack.rarityDistributionJson as Partial<Record<Rarity, number>>;

  // Draw cards
  const drawnCards = [];
  for (let i = 0; i < pack.cardCount; i++) {
    const rarity = weightedRarityPick(distribution);
    const card = await drawCard(packId, rarity);
    drawnCards.push(card);
  }

  // Persist everything in a transaction
  const result = await prisma.$transaction(async (tx) => {
    // Decrement user pack inventory
    if (userPack.quantity === 1) {
      await tx.userPack.delete({ where: { userId_packId: { userId, packId } } });
    } else {
      await tx.userPack.update({
        where: { userId_packId: { userId, packId } },
        data: { quantity: { decrement: 1 } },
      });
    }

    // Create UserCard entries
    const newUserCards = await Promise.all(
      drawnCards.map((card) =>
        tx.userCard.create({
          data: {
            userId,
            cardId: card.id,
            serialNumber: `#${nanoid(8).toUpperCase()}`,
            sourceType: 'PACK',
          },
          include: { card: true },
        })
      )
    );

    // Record the opening
    const opening = await tx.packOpening.create({
      data: {
        userId,
        packId,
        cardsJson: newUserCards.map((uc) => ({ userCardId: uc.id, cardId: uc.cardId, rarity: uc.card.rarity })),
      },
    });

    // Increment packsOpened on user (tracked in stats, not schema directly — we use inventory count)
    // Update user XP
    await tx.user.update({
      where: { id: userId },
      data: { xp: { increment: 50 } },
    });

    return { opening, newUserCards };
  });

  // Check achievements async (fire and forget)
  checkAndUnlockAchievements(userId).catch(() => {});

  return {
    packId,
    packName: pack.name,
    cards: result.newUserCards.map((uc) => ({
      userCardId: uc.id,
      cardId: uc.cardId,
      serialNumber: uc.serialNumber,
      playerName: uc.card.playerName,
      teamName: uc.card.teamName,
      rarity: uc.card.rarity,
      imageUrl: uc.card.imageUrl,
    })),
  };
}

export async function listPacks() {
  return prisma.pack.findMany({
    where: { isActive: true },
    orderBy: { priceDiamonds: 'asc' },
  });
}

export async function buyPack(userId: string, packId: string) {
  const pack = await prisma.pack.findUnique({ where: { id: packId, isActive: true } });
  if (!pack) throw new NotFoundError('Pack');

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.diamondsBalance < pack.priceDiamonds) {
    throw new BadRequestError('Insufficient diamonds');
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { diamondsBalance: { decrement: pack.priceDiamonds } },
    }),
    prisma.userPack.upsert({
      where: { userId_packId: { userId, packId } },
      update: { quantity: { increment: 1 } },
      create: { userId, packId, quantity: 1 },
    }),
  ]);

  return { packId, packName: pack.name, pricePaid: pack.priceDiamonds };
}

export async function adminCreatePack(input: {
  name: string;
  packType: string;
  priceDiamonds: number;
  cardCount: number;
  description?: string;
  imageUrl?: string;
  rarityDistributionJson?: object;
}) {
  return prisma.pack.create({ data: { ...input, rarityDistributionJson: input.rarityDistributionJson ?? {} } });
}
