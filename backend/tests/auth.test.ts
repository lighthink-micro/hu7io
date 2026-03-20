import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock bcrypt
vi.mock('bcrypt', () => ({
  default: { hash: vi.fn().mockResolvedValue('$hashed'), compare: vi.fn().mockResolvedValue(true) },
  hash: vi.fn().mockResolvedValue('$hashed'),
  compare: vi.fn().mockResolvedValue(true),
}));

// Mock nanoid
vi.mock('nanoid', () => ({ nanoid: () => 'TESTCODE' }));

// Mock prisma
const mockUser = { id: 'user-1', email: 'test@test.com', username: 'TestUser', passwordHash: '$hashed',
  role: 'USER', emailVerified: false, diamondsBalance: 1250, xp: 0, level: 1, avatarUrl: null, bio: null, createdAt: new Date() };

vi.mock('../src/config/database', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn().mockResolvedValue(mockUser),
      update: vi.fn().mockResolvedValue(mockUser),
    },
    pack: { findFirst: vi.fn().mockResolvedValue(null) },
    userPack: { upsert: vi.fn() },
    referralCode: { findUnique: vi.fn().mockResolvedValue(null) },
    referralInvite: { create: vi.fn() },
    loginStreak: { findUnique: vi.fn().mockResolvedValue({ currentStreak: 0, longestStreak: 0, lastClaimDate: null }),
      update: vi.fn() },
    passwordResetToken: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    $transaction: vi.fn().mockImplementation(async (fn: any) => typeof fn === 'function' ? fn({
      user: { create: vi.fn().mockResolvedValue(mockUser), update: vi.fn() },
      pack: { findFirst: vi.fn().mockResolvedValue(null) },
      userPack: { upsert: vi.fn() },
      referralCode: { findUnique: vi.fn().mockResolvedValue(null) },
      referralInvite: { create: vi.fn() },
    }) : fn),
  },
}));

vi.mock('../src/modules/xp/xp.service', () => ({ awardXP: vi.fn() }));
vi.mock('../src/modules/achievements/achievements.service', () => ({ checkAndUnlockAchievements: vi.fn() }));

import * as authService from '../src/modules/auth/auth.service';
import { ConflictError, UnauthorizedError, BadRequestError } from '../src/common/errors/AppError';

describe('Auth Service', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('registerUser', () => {
    it('returns token and user on success', async () => {
      const { prisma } = await import('../src/config/database');
      (prisma.user.findUnique as any).mockResolvedValue(null);
      (prisma.user.findFirst as any).mockResolvedValue(null);

      const result = await authService.registerUser({ email: 'new@test.com', username: 'NewUser', password: 'password123' });
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('user');
    });

    it('throws ConflictError if email already used', async () => {
      const { prisma } = await import('../src/config/database');
      (prisma.user.findUnique as any).mockResolvedValueOnce(mockUser).mockResolvedValue(null);

      await expect(authService.registerUser({ email: 'test@test.com', username: 'NewUser', password: 'password123' }))
        .rejects.toThrow(ConflictError);
    });

    it('throws ConflictError if username already taken', async () => {
      const { prisma } = await import('../src/config/database');
      (prisma.user.findUnique as any).mockResolvedValueOnce(null).mockResolvedValueOnce(mockUser);

      await expect(authService.registerUser({ email: 'new@test.com', username: 'TestUser', password: 'password123' }))
        .rejects.toThrow(ConflictError);
    });
  });

  describe('loginUser', () => {
    it('throws UnauthorizedError for unknown email', async () => {
      const { prisma } = await import('../src/config/database');
      (prisma.user.findUnique as any).mockResolvedValue(null);

      await expect(authService.loginUser({ email: 'unknown@test.com', password: 'pass' }))
        .rejects.toThrow(UnauthorizedError);
    });

    it('throws UnauthorizedError for wrong password', async () => {
      const { prisma } = await import('../src/config/database');
      (prisma.user.findUnique as any).mockResolvedValue(mockUser);
      const bcrypt = await import('bcrypt');
      (bcrypt.compare as any).mockResolvedValueOnce(false);

      await expect(authService.loginUser({ email: 'test@test.com', password: 'wrongpass' }))
        .rejects.toThrow(UnauthorizedError);
    });
  });

  describe('resetPassword', () => {
    it('throws BadRequestError for invalid/expired token', async () => {
      const { prisma } = await import('../src/config/database');
      (prisma.passwordResetToken.findUnique as any).mockResolvedValue(null);

      await expect(authService.resetPassword('invalid-token', 'newpass123'))
        .rejects.toThrow(BadRequestError);
    });

    it('throws BadRequestError for used token', async () => {
      const { prisma } = await import('../src/config/database');
      (prisma.passwordResetToken.findUnique as any).mockResolvedValue({
        id: 't1', userId: 'user-1', token: 'tok', used: true,
        expiresAt: new Date(Date.now() + 60000), user: mockUser,
      });

      await expect(authService.resetPassword('tok', 'newpass123'))
        .rejects.toThrow(BadRequestError);
    });

    it('throws BadRequestError for expired token', async () => {
      const { prisma } = await import('../src/config/database');
      (prisma.passwordResetToken.findUnique as any).mockResolvedValue({
        id: 't1', userId: 'user-1', token: 'tok', used: false,
        expiresAt: new Date(Date.now() - 60000), user: mockUser,
      });

      await expect(authService.resetPassword('tok', 'newpass123'))
        .rejects.toThrow(BadRequestError);
    });
  });
});
