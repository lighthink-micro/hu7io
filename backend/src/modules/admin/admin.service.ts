import { Rarity, RewardType, BattlePassTrack } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/database';
import { NotFoundError } from '../../common/errors/AppError';
import { paginate, paginateMeta } from '../../common/utils/helpers';

export async function getDashboard() {
  const [totalUsers, totalCards, totalListings, totalTransactions, recentUsers, diamondStats] =
    await Promise.all([
      prisma.user.count(),
      prisma.userCard.count(),
      prisma.marketplaceListing.count({ where: { status: 'ACTIVE' } }),
      prisma.marketplaceTransaction.count(),
      prisma.user.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, username: true, email: true, level: true, createdAt: true },
      }),
      prisma.user.aggregate({ _sum: { diamondsBalance: true }, _avg: { diamondsBalance: true } }),
    ]);

  return {
    totals: { users: totalUsers, cards: totalCards, activeListings: totalListings, transactions: totalTransactions },
    diamonds: {
      totalInCirculation: diamondStats._sum.diamondsBalance ?? 0,
      avgPerUser: Math.round(diamondStats._avg.diamondsBalance ?? 0),
    },
    recentUsers,
  };
}

export async function adminListUsers(query: Record<string, string>) {
  const { skip, limit, page } = paginate(query);
  const search = query.search;
  const where = search
    ? { OR: [{ username: { contains: search, mode: 'insensitive' as const } }, { email: { contains: search, mode: 'insensitive' as const } }] }
    : {};
  const [users, total] = await Promise.all([
    prisma.user.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' },
      select: { id: true, email: true, username: true, role: true, level: true, xp: true, diamondsBalance: true, createdAt: true } }),
    prisma.user.count({ where }),
  ]);
  return { users, meta: paginateMeta(total, page, limit) };
}

export async function adminGrantDiamonds(userId: string, amount: number) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError('User');
  return prisma.user.update({ where: { id: userId }, data: { diamondsBalance: { increment: amount } },
    select: { id: true, username: true, diamondsBalance: true } });
}

export const createQuestSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  goalAmount: z.number().int().min(1),
  rewardType: z.nativeEnum(RewardType),
  rewardAmount: z.number().int().min(0),
  rewardXp: z.number().int().min(0).default(0),
  progressKey: z.string().min(1),
  sortOrder: z.number().int().default(0),
});

export async function adminListQuests() {
  return prisma.dailyQuest.findMany({ orderBy: { sortOrder: 'asc' } });
}
export async function adminCreateQuest(input: z.infer<typeof createQuestSchema>) {
  return prisma.dailyQuest.create({ data: input });
}
export async function adminUpdateQuest(id: string, input: Partial<z.infer<typeof createQuestSchema>>) {
  return prisma.dailyQuest.update({ where: { id }, data: input });
}
export async function adminToggleQuest(id: string, isActive: boolean) {
  return prisma.dailyQuest.update({ where: { id }, data: { isActive } });
}

export const createAchievementSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  icon: z.string().optional(),
  rewardType: z.nativeEnum(RewardType),
  rewardAmount: z.number().int().min(0),
  rewardXp: z.number().int().min(0).default(0),
  sortOrder: z.number().int().default(0),
});

export async function adminListAchievements() {
  return prisma.achievement.findMany({ orderBy: { sortOrder: 'asc' } });
}
export async function adminCreateAchievement(input: z.infer<typeof createAchievementSchema>) {
  return prisma.achievement.create({ data: input });
}
export async function adminUpdateAchievement(id: string, input: Partial<z.infer<typeof createAchievementSchema>>) {
  return prisma.achievement.update({ where: { id }, data: input });
}

export const createSeasonSchema = z.object({
  name: z.string().min(1),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  isActive: z.boolean().default(false),
});
export const createBPRewardSchema = z.object({
  seasonId: z.string().uuid(),
  level: z.number().int().min(1).max(50),
  trackType: z.nativeEnum(BattlePassTrack),
  rewardType: z.nativeEnum(RewardType),
  rewardAmount: z.number().int().min(0),
  label: z.string().min(1),
  emoji: z.string().optional(),
  cardId: z.string().uuid().optional().nullable(),
});

export async function adminListSeasons() {
  return prisma.battlePassSeason.findMany({ orderBy: { startsAt: 'desc' } });
}
export async function adminCreateSeason(input: z.infer<typeof createSeasonSchema>) {
  if (input.isActive) await prisma.battlePassSeason.updateMany({ data: { isActive: false } });
  return prisma.battlePassSeason.create({ data: { ...input, startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt) } });
}
export async function adminCreateBPReward(input: z.infer<typeof createBPRewardSchema>) {
  return prisma.battlePassReward.create({ data: input });
}
export async function adminDeleteBPReward(id: string) {
  return prisma.battlePassReward.delete({ where: { id } });
}

export async function adminAddCardToPackPool(packId: string, cardId: string, weight = 1) {
  return prisma.packCardPool.upsert({
    where: { packId_cardId: { packId, cardId } },
    update: { weight },
    create: { packId, cardId, weight },
  });
}
export async function adminRemoveCardFromPackPool(packId: string, cardId: string) {
  return prisma.packCardPool.delete({ where: { packId_cardId: { packId, cardId } } });
}
export async function adminGetPackPool(packId: string) {
  return prisma.packCardPool.findMany({ where: { packId }, include: { card: true }, orderBy: { weight: 'desc' } });
}

export async function getSiteSettings() {
  const settings = await prisma.siteSetting.findMany();
  return Object.fromEntries(settings.map((s) => [s.key, s.value]));
}
export async function setSiteSetting(key: string, value: unknown) {
  return prisma.siteSetting.upsert({ where: { key }, update: { value: value as any }, create: { key, value: value as any } });
}
export async function deleteSiteSetting(key: string) {
  return prisma.siteSetting.delete({ where: { key } });
}
