import { z } from 'zod';

// ─── Auth ──────────────────────────────────────────────────────────────────────

export const loginSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{8,15}$/, 'Please provide a valid phone number'),

  password: z
    .string()
    .min(1, 'Password is required'),
});

export const refreshSchema = z.object({
  // The refresh token may arrive via cookie (preferred) or body
  refresh_token: z.string().optional(),
});
