import { z } from 'zod';

export const createUserSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Full name must contain at least 2 characters')
    .max(120, 'Full name cannot exceed 120 characters'),

  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{8,15}$/, 'Please provide a valid phone number'),

  email: z
    .string()
    .trim()
    .email('Please provide a valid email address')
    .max(255)
    .transform((value) => value.toLowerCase())
    .optional()
    .or(z.literal('')),

  password: z
    .string()
    .min(8, 'Password must contain at least 8 characters')
    .max(72, 'Password cannot exceed 72 characters'),

  // role is intentionally NOT accepted from the client:
  // public registration always creates a 'buyer' (see createUser default).
  // Sellers register via POST /api/v1/sellers/register.
});

export const updateUserSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Full name must contain at least 2 characters')
    .max(120, 'Full name cannot exceed 120 characters')
    .optional(),

  email: z
    .string()
    .trim()
    .email('Please provide a valid email address')
    .max(255)
    .transform((value) => value.toLowerCase())
    .optional()
    .or(z.literal('')),
}).refine((data) => Object.keys(data).length > 0, {
  message: 'At least one field must be provided for update',
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required'),
  new_password: z
    .string()
    .min(8, 'New password must contain at least 8 characters')
    .max(72, 'New password cannot exceed 72 characters'),
}).refine((data) => data.current_password !== data.new_password, {
  message: 'New password must differ from the current password',
  path: ['new_password'],
});

export const userIdParamSchema = z.object({
  id: z.uuid('User ID must be a valid UUID'),
});

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  role: z.enum(['appadmin', 'seller', 'buyer']).optional(),
  is_active: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  search: z.string().trim().max(100).optional(),
});
