import { FantasySlotType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/database';
import { NotFoundError, BadRequestError, ForbiddenError } from '../../common/errors/AppError';

export const createTeamSchema = z.object({
  name: z.string().min(1).max(50),
  presetIndex: z.number().int().min(0).max(2),
});

export const saveSlotSchema = z.object({
  slots: z.array(z.object({
    slotIndex: z.number().int().min(0).max(6),
    slotType: z.nativeEnum(FantasySlotType),
    userCardId: z.string().uuid().nullable(),
  })).min(1).max(7),
});

export type CreateTeamInput = z.infer<typeof createTeamSchema>;
export type SaveSlotInput = z.infer<typeof saveSlotSchema>;

const MAX_TEAMS = 3;

export async function getTeams(userId: string) {
  return prisma.fantasyTeam.findMany({
    where: { userId },
    include: {
      slots: {
        include: { userCard: { include: { card: true } } },
        orderBy: { slotIndex: 'asc' },
      },
    },
    orderBy: { presetIndex: 'asc' },
  });
}

export async function getTeam(userId: string, teamId: string) {
  const team = await prisma.fantasyTeam.findUnique({
    where: { id: teamId, userId },
    include: {
      slots: {
        include: { userCard: { include: { card: true } } },
        orderBy: { slotIndex: 'asc' },
      },
    },
  });
  if (!team) throw new NotFoundError('Fantasy team');
  return team;
}

export async function createTeam(userId: string, input: CreateTeamInput) {
  const existing = await prisma.fantasyTeam.count({ where: { userId } });
  if (existing >= MAX_TEAMS) {
    throw new BadRequestError(`Maximum of ${MAX_TEAMS} fantasy teams allowed`);
  }

  const presetInUse = await prisma.fantasyTeam.findUnique({
    where: { userId_presetIndex: { userId, presetIndex: input.presetIndex } },
  });
  if (presetInUse) {
    throw new BadRequestError(`Preset slot ${input.presetIndex} is already in use`);
  }

  return prisma.fantasyTeam.create({
    data: {
      userId,
      name: input.name,
      presetIndex: input.presetIndex,
    },
  });
}

export async function updateTeam(userId: string, teamId: string, input: Partial<CreateTeamInput>) {
  const team = await prisma.fantasyTeam.findUnique({ where: { id: teamId, userId } });
  if (!team) throw new NotFoundError('Fantasy team');
  return prisma.fantasyTeam.update({ where: { id: teamId }, data: input });
}

export async function saveSlots(userId: string, teamId: string, input: SaveSlotInput) {
  const team = await prisma.fantasyTeam.findUnique({ where: { id: teamId, userId } });
  if (!team) throw new NotFoundError('Fantasy team');

  // Validate user owns all provided cards
  const cardIds = input.slots.filter((s) => s.userCardId !== null).map((s) => s.userCardId!);
  if (cardIds.length > 0) {
    const ownedCount = await prisma.userCard.count({
      where: { id: { in: cardIds }, userId },
    });
    if (ownedCount !== cardIds.length) {
      throw new ForbiddenError('One or more cards do not belong to you');
    }
  }

  // Check for duplicate cards in the same team
  if (new Set(cardIds).size !== cardIds.length) {
    throw new BadRequestError('Cannot place the same card in multiple slots');
  }

  // Upsert each slot
  await prisma.$transaction(
    input.slots.map((slot) =>
      prisma.fantasyTeamSlot.upsert({
        where: { fantasyTeamId_slotIndex: { fantasyTeamId: teamId, slotIndex: slot.slotIndex } },
        update: { userCardId: slot.userCardId, slotType: slot.slotType },
        create: {
          fantasyTeamId: teamId,
          slotIndex: slot.slotIndex,
          slotType: slot.slotType,
          userCardId: slot.userCardId,
        },
      })
    )
  );

  // Recompute total score
  const updatedTeam = await prisma.fantasyTeam.findUnique({
    where: { id: teamId },
    include: { slots: { include: { userCard: { include: { card: true } } } } },
  });

  return updatedTeam;
}
