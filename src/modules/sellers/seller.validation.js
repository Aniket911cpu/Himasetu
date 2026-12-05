import { z } from 'zod';
import { createUserSchema } from '../users/user.validation.js';

// ─── Reusable field definitions ────────────────────────────────────────────────
const shopName = z
  .string()
  .trim()
  .min(2, 'Shop name must contain at least 2 characters')
  .max(150, 'Shop name cannot exceed 150 characters');

const description = z
  .string()
  .trim()
  .max(2000, 'Description cannot exceed 2000 characters');

const licenseNo = z
  .string()
  .trim()
  .max(80, 'License number cannot exceed 80 characters');

const serviceRadius = z.coerce
  .number()
  .int('Service radius must be a whole number of metres')
  .min(100, 'Service radius must be at least 100 metres')
  .max(100000, 'Service radius cannot exceed 100 km');

const latitude = z.coerce.number().min(-90).max(90);
const longitude = z.coerce.number().min(-180).max(180);

// ─── Register Seller (users + seller_profiles) ─────────────────────────────────
// Reuses the user fields (full_name, phone, email, password) from the user module.
// role is not accepted from the client – it is always 'seller'.
export const registerSellerSchema = createUserSchema
  .extend({
    shop_name: shopName,
    description: description.optional(),
    license_no: licenseNo.optional(),
    service_radius_m: serviceRadius.optional(),
    latitude: latitude.optional(),
    longitude: longitude.optional(),
  })
  .refine(
    (data) => (data.latitude === undefined) === (data.longitude === undefined),
    { message: 'Latitude and longitude must be provided together', path: ['longitude'] }
  );

// ─── Update own shop profile ───────────────────────────────────────────────────
export const updateSellerProfileSchema = z.object({
  shop_name: shopName.optional(),
  description: description.nullable().optional(),
  license_no: licenseNo.nullable().optional(),
  payout_account_ref: z.string().trim().max(255).nullable().optional(),
  service_radius_m: serviceRadius.optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: 'At least one field must be provided for update',
});

// ─── Update shop location ──────────────────────────────────────────────────────
export const updateLocationSchema = z.object({
  latitude,
  longitude,
});

// ─── Open / close shop ─────────────────────────────────────────────────────────
export const setOpenStatusSchema = z.object({
  is_open: z.boolean({ error: 'is_open must be a boolean' }),
});

// ─── Admin: approve / reject ───────────────────────────────────────────────────
export const approvalSchema = z.object({
  approval_status: z.enum(['pending', 'approved', 'rejected']),
});

export const sellerIdParamSchema = z.object({
  id: z.uuid('Seller ID must be a valid UUID'),
});

export const listSellersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  approval_status: z.enum(['pending', 'approved', 'rejected']).optional(),
  is_open: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  is_active: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  search: z.string().trim().max(100).optional(),
});
