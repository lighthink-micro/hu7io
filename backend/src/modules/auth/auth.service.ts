import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { nanoid } from 'nanoid';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import {
  ConflictError,
  UnauthorizedError,
  NotFoundError,
  BadRequestError,
} from '../../common/errors/AppError';
import type { RegisterInput, LoginInput } from './auth.validation';
import { USER_SAFE_SELECT, type SafeUser } from '../../common/types';

export interface AuthTokens {
  accessToken: string;
  expiresIn: string;
  user: SafeUser;
}

function signToken(userId: string, email: string, role: string): string {
  return jwt.sign({ userId, email, role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export async function registerUser(input: RegisterInput): Promise<AuthTokens> {
  const { email, username, password, referralCode } = input;

  const [emailExists, usernameExists] = await Promise.all([
    prisma.user.findUnique({ where: { email } }),
    prisma.user.findUnique({ where: { username } }),
  ]);

  if (emailExists) throw new ConflictError('Email already in use');
  if (usernameExists) throw new ConflictError('Username already taken');

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);

  // Generate unique referral code for the new user
  const newUserRefCode = `${username.toUpperCase().slice(0, 4)}-${nanoid(6).toUpperCase()}`;

  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        email,
        username,
        passwordHash,
        diamondsBalance: 1250, // welcome bonus
        referralCode: {
          create: { code: newUserRefCode },
        },
        loginStreak: {
          create: { currentStreak: 0, longestStreak: 0 },
        },
      },
      select: USER_SAFE_SELECT,
    });

    // Grant starter pack to new user
    const starterPack = await tx.pack.findFirst({ where: { packType: 'starter', isActive: true } });
    if (starterPack) {
      await tx.userPack.upsert({
        where: { userId_packId: { userId: newUser.id, packId: starterPack.id } },
        update: { quantity: { increment: 1 } },
        create: { userId: newUser.id, packId: starterPack.id, quantity: 1 },
      });
    }

    // Handle referral code application
    if (referralCode) {
      const refCodeRecord = await tx.referralCode.findUnique({
        where: { code: referralCode },
        include: { user: true },
      });

      if (refCodeRecord && refCodeRecord.userId !== newUser.id) {
        await tx.referralInvite.create({
          data: {
            referrerId: refCodeRecord.userId,
            invitedUserId: newUser.id,
            referralCodeId: refCodeRecord.id,
          },
        });

        // Award referrer 100 diamonds
        await tx.user.update({
          where: { id: refCodeRecord.userId },
          data: { diamondsBalance: { increment: 100 }, xp: { increment: 50 } },
        });
      }
    }

    return newUser;
  });

  const accessToken = signToken(user.id, user.email, user.role);
  return { accessToken, expiresIn: env.JWT_EXPIRES_IN, user };
}

export async function loginUser(input: LoginInput): Promise<AuthTokens> {
  const { email, password } = input;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new UnauthorizedError('Invalid credentials');

  const passwordMatch = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatch) throw new UnauthorizedError('Invalid credentials');

  // Handle login streak
  await handleLoginStreak(user.id);

  const safeUser = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: USER_SAFE_SELECT,
  });

  const accessToken = signToken(user.id, user.email, user.role);
  return { accessToken, expiresIn: env.JWT_EXPIRES_IN, user: safeUser };
}

async function handleLoginStreak(userId: string): Promise<void> {
  const today = new Date().toISOString().split('T')[0];

  const streak = await prisma.loginStreak.findUnique({ where: { userId } });
  if (!streak) return;

  if (streak.lastClaimDate === today) return; // already logged in today

  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  const isConsecutive = streak.lastClaimDate === yesterday;
  const newStreak = isConsecutive ? streak.currentStreak + 1 : 1;

  const STREAK_REWARDS: Record<number, { diamonds: number; xp: number }> = {
    1: { diamonds: 100, xp: 50 },
    2: { diamonds: 200, xp: 80 },
    3: { diamonds: 0, xp: 100 },   // pack reward handled separately
    4: { diamonds: 500, xp: 120 },
    5: { diamonds: 0, xp: 150 },
    6: { diamonds: 1000, xp: 200 },
    7: { diamonds: 500, xp: 300 },
  };

  const dayIndex = ((newStreak - 1) % 7) + 1;
  const reward = STREAK_REWARDS[dayIndex] ?? { diamonds: 50, xp: 30 };

  await prisma.$transaction([
    prisma.loginStreak.update({
      where: { userId },
      data: {
        currentStreak: newStreak,
        longestStreak: Math.max(streak.longestStreak, newStreak),
        lastClaimDate: today,
      },
    }),
    prisma.user.update({
      where: { id: userId },
      data: {
        diamondsBalance: { increment: reward.diamonds },
        xp: { increment: reward.xp },
      },
    }),
  ]);

  logger.debug(`Login streak for user ${userId}: day ${dayIndex}, +${reward.diamonds}💎 +${reward.xp}XP`);
}

export async function forgotPassword(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return; // don't reveal if email exists

  const token = nanoid(48);
  const expiresAt = new Date(Date.now() + env.FORGOT_PASSWORD_EXPIRY_MINUTES * 60 * 1000);

  await prisma.passwordResetToken.create({
    data: { userId: user.id, token, expiresAt },
  });

  // In production, send email here. For now, log the token.
  logger.info(`Password reset token for ${email}: ${token}`);
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const resetToken = await prisma.passwordResetToken.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!resetToken || resetToken.used || resetToken.expiresAt < new Date()) {
    throw new BadRequestError('Invalid or expired reset token');
  }

  const passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_SALT_ROUNDS);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: resetToken.userId },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.update({
      where: { id: resetToken.id },
      data: { used: true },
    }),
  ]);
}

export async function getMe(userId: string): Promise<SafeUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_SAFE_SELECT,
  });
  if (!user) throw new NotFoundError('User');
  return user;
}
