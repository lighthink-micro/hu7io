import { UserRole } from '@prisma/client';

export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

export interface PaginationQuery {
  page?: string;
  limit?: string;
}

export type SafeUser = {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  emailVerified: boolean;
  diamondsBalance: number;
  xp: number;
  level: number;
  avatarUrl: string | null;
  bio: string | null;
  createdAt: Date;
};

export const USER_SAFE_SELECT = {
  id: true,
  email: true,
  username: true,
  role: true,
  emailVerified: true,
  diamondsBalance: true,
  xp: true,
  level: true,
  avatarUrl: true,
  bio: true,
  createdAt: true,
} as const;
