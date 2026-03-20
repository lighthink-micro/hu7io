import { Request, Response } from 'express';
import { asyncHandler, validate } from '../../common/utils/helpers';
import { ok, created } from '../../common/utils/response';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from './auth.validation';
import * as authService from './auth.service';

export const register = asyncHandler(async (req: Request, res: Response) => {
  const input = validate(registerSchema, req.body);
  const result = await authService.registerUser(input);
  created(res, result, 'Account created successfully');
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const input = validate(loginSchema, req.body);
  const result = await authService.loginUser(input);
  ok(res, result, 'Login successful');
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = validate(forgotPasswordSchema, req.body);
  await authService.forgotPassword(email);
  ok(res, null, 'If that email exists, a reset link has been sent');
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { token, password } = validate(resetPasswordSchema, req.body);
  await authService.resetPassword(token, password);
  ok(res, null, 'Password reset successfully');
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.getMe(req.user!.userId);
  ok(res, user);
});
