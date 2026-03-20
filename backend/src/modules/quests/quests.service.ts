import { RewardType } from '@prisma/client';
import { prisma } from '../../config/database';
import { NotFoundError, BadRequestError, ConflictError } from '../../common/errors/AppError';
import { awardXP } from '../xp/xp.service';

function todayKey(): string {
  return new Date().toISOString().split('T')[0];
}

export async function getDailyQuests(userId: string) {
  const today = todayKey();
  const quests = await prisma.dailyQuest.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: 'asc' },
  });

  // Ensure progress rows exist for today
  const progressRows = await prisma.$transaction(
    quests.map((q) =>
      prisma.userDailyQuestProgress.upsert({
        where: { userId_questId_dateKey: { userId, questId: q.id, dateKey: today } },
        update: {},
        create: { userId, questId: q.id, dateKey: today, progress: 0 },
      })
    )
  );

  const progressByQuestId = Object.fromEntries(
    progressRows.map((p) => [p.questId, p])
  );

  return quests.map((q) => {
    const prog = progressByQuestId[q.id];
    return {
      id: q.id,
      code: q.code,
      name: q.name,
      description: q.description,
      goalAmount: q.goalAmount,
      progressKey: q.progressKey,
      rewardType: q.rewardType,
      rewardAmount: q.rewardAmount,
      rewardXp: q.rewardXp,
      progress: prog?.progress ?? 0,
      completed: prog?.completed ?? false,
      claimed: prog?.claimed ?? false,
    };
  });
}

export async function advanceQuestProgress(userId: string, progressKey: string, amount: number): Promise<void> {
  const today = todayKey();
  const quests = await prisma.dailyQuest.findMany({
    where: { isActive: true, progressKey },
  });
  if (!quests.length) return;

  for (const quest of quests) {
    const row = await prisma.userDailyQuestProgress.upsert({
      where: { userId_questId_dateKey: { userId, questId: quest.id, dateKey: today } },
      update: {},
      create: { userId, questId: quest.id, dateKey: today, progress: 0 },
    });

    if (row.completed) continue;

    const newProgress = Math.min(row.progress + amount, quest.goalAmount);
    const nowComplete = newProgress >= quest.goalAmount;

    await prisma.userDailyQuestProgress.update({
      where: { id: row.id },
      data: { progress: newProgress, completed: nowComplete },
    });
  }
}

export async function claimQuestReward(userId: string, questId: string) {
  const today = todayKey();

  const [quest, progress] = await Promise.all([
    prisma.dailyQuest.findUnique({ where: { id: questId } }),
    prisma.userDailyQuestProgress.findUnique({
      where: { userId_questId_dateKey: { userId, questId, dateKey: today } },
    }),
  ]);

  if (!quest) throw new NotFoundError('Quest');
  if (!progress?.completed) throw new BadRequestError('Quest not completed yet');
  if (progress.claimed) throw new ConflictError('Reward already claimed');

  await prisma.$transaction(async (tx) => {
    await tx.userDailyQuestProgress.update({
      where: { id: progress.id },
      data: { claimed: true },
    });

    if (quest.rewardType === RewardType.DIAMONDS) {
      await tx.user.update({
        where: { id: userId },
        data: { diamondsBalance: { increment: quest.rewardAmount } },
      });
    } else if (quest.rewardType === RewardType.PACK) {
      const pack = await tx.pack.findFirst({ where: { packType: 'starter', isActive: true } });
      if (pack) {
        await tx.userPack.upsert({
          where: { userId_packId: { userId, packId: pack.id } },
          update: { quantity: { increment: quest.rewardAmount } },
          create: { userId, packId: pack.id, quantity: quest.rewardAmount },
        });
      }
    }
  });

  await awardXP(userId, quest.rewardXp, `Quest: ${quest.name}`);

  return {
    questName: quest.name,
    rewardType: quest.rewardType,
    rewardAmount: quest.rewardAmount,
    xpAwarded: quest.rewardXp,
  };
}
