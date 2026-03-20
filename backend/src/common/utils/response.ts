import { Response } from 'express';

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  meta?: Record<string, unknown>;
}

export function ok<T>(res: Response, data: T, message?: string, meta?: Record<string, unknown>): void {
  res.status(200).json({ success: true, data, ...(message && { message }), ...(meta && { meta }) });
}

export function created<T>(res: Response, data: T, message?: string): void {
  res.status(201).json({ success: true, data, ...(message && { message }) });
}

export function noContent(res: Response): void {
  res.status(204).send();
}
