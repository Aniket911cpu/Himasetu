import bcrypt from 'bcrypt';
import { pool } from '../../config/db.js';
import commonDb from '../../config/commonDb.js';
import { ApiError } from '../../utils/apiError.js';

const SCHEMA = 'himasetuapp';

// PostGIS is installed in the himasetuapp schema, so its functions/types are schema-qualified.
const POINT_SQL = (lngParam, latParam) =>
  `${SCHEMA}.ST_SetSRID(${SCHEMA}.ST_MakePoint(${lngParam}, ${latParam}), 4326)::${SCHEMA}.geography`;

// Columns returned for a seller (users + seller_profiles joined as u / sp)
const SELLER_COLUMNS = `
  u.id, u.role, u.full_name, u.email, u.phone, u.is_active, u.is_verified,
  u.created_at, u.updated_at,
  sp.shop_name, sp.description, sp.license_no, sp.payout_account_ref,
  ${SCHEMA}.ST_Y(sp.location::${SCHEMA}.geometry) AS latitude,
  ${SCHEMA}.ST_X(sp.location::${SCHEMA}.geometry) AS longitude,
  sp.location_updated_at, sp.service_radius_m, sp.is_open,
  sp.avg_rating::float AS avg_rating, sp.rating_count, sp.approval_status`;

const SELLER_FROM = `
  FROM ${SCHEMA}.users u
  JOIN ${SCHEMA}.seller_profiles sp ON sp.user_id = u.id`;

// ─── Register Seller (users + seller_profiles in one transaction) ────────────────
export const registerSeller = async (data) => {
  const {
    full_name, phone, email, password,
    shop_name, description, license_no, service_radius_m,
    latitude, longitude,
  } = data;

  // 1. Check duplicate phone
  const existingPhone = await commonDb.findOne(
    pool,
    `SELECT id FROM ${SCHEMA}.users WHERE phone = $1`,
    [phone]
  );
  if (existingPhone) {
    throw ApiError.conflict('PHONE_TAKEN', 'Phone number is already registered');
  }

  // 2. Check duplicate email (if provided)
  if (email) {
    const existingEmail = await commonDb.findOne(
      pool,
      `SELECT id FROM ${SCHEMA}.users WHERE lower(email) = $1`,
      [email]
    );
    if (existingEmail) {
      throw ApiError.conflict('EMAIL_TAKEN', 'Email address is already registered');
    }
  }

  // 3. Hash password (outside the transaction – it is slow)
  const passwordHash = await bcrypt.hash(password, 12);

  // 4. Insert both rows atomically
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const user = await commonDb.insertOne(
      client,
      `INSERT INTO ${SCHEMA}.users (role, full_name, email, phone, password_hash)
       VALUES ('seller', $1, $2, $3, $4)
       RETURNING id`,
      [full_name, email || null, phone, passwordHash]
    );

    const hasLocation = latitude !== undefined && longitude !== undefined;

    await commonDb.insertOne(
      client,
      `INSERT INTO ${SCHEMA}.seller_profiles
         (user_id, shop_name, description, license_no, service_radius_m, location, location_updated_at)
       VALUES ($1, $2, $3, $4, COALESCE($5, 5000),
               CASE WHEN $6::boolean THEN ${POINT_SQL('$7::float8', '$8::float8')} END,
               CASE WHEN $6::boolean THEN NOW() END)
       RETURNING user_id`,
      [
        user.id,
        shop_name,
        description || null,
        license_no || null,
        service_radius_m ?? null,
        hasLocation,
        hasLocation ? longitude : null,
        hasLocation ? latitude : null,
      ]
    );

    await client.query('COMMIT');

    return getSellerById(user.id);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

// ─── Get All Sellers (paginated, admin) ──────────────────────────────────────────
export const getSellers = async ({ page, limit, approval_status, is_open, is_active, search }) => {
  const offset = (page - 1) * limit;
  const values = [];
  const filters = [];

  if (approval_status) {
    values.push(approval_status);
    filters.push(`sp.approval_status = $${values.length}`);
  }
  if (is_open !== undefined) {
    values.push(is_open);
    filters.push(`sp.is_open = $${values.length}`);
  }
  if (is_active !== undefined) {
    values.push(is_active);
    filters.push(`u.is_active = $${values.length}`);
  }
  if (search) {
    values.push(`%${search}%`);
    filters.push(`(sp.shop_name ILIKE $${values.length} OR u.full_name ILIKE $${values.length} OR u.phone ILIKE $${values.length} OR u.email ILIKE $${values.length})`);
  }

  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

  const countResult = await commonDb.findOne(
    pool,
    `SELECT COUNT(*) AS total ${SELLER_FROM} ${where}`,
    values
  );

  values.push(limit, offset);
  const rows = await commonDb.find(
    pool,
    `SELECT ${SELLER_COLUMNS}
     ${SELLER_FROM}
     ${where}
     ORDER BY u.created_at DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  const total = parseInt(countResult.total, 10);
  return {
    sellers: rows,
    pagination: {
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit),
    },
  };
};

// ─── Get Seller By ID ────────────────────────────────────────────────────────────
export const getSellerById = async (id) => {
  const seller = await commonDb.findOne(
    pool,
    `SELECT ${SELLER_COLUMNS} ${SELLER_FROM} WHERE u.id = $1`,
    [id]
  );

  if (!seller) {
    throw ApiError.notFound('SELLER_NOT_FOUND', 'Seller not found');
  }

  return seller;
};

// ─── Update Own Shop Profile ─────────────────────────────────────────────────────
export const updateSellerProfile = async (userId, updateData) => {
  const fields = [];
  const values = [];

  for (const key of ['shop_name', 'description', 'license_no', 'payout_account_ref', 'service_radius_m']) {
    if (updateData[key] !== undefined) {
      values.push(updateData[key] === '' ? null : updateData[key]);
      fields.push(`${key} = $${values.length}`);
    }
  }

  if (fields.length === 0) {
    throw ApiError.badRequest('NO_UPDATE_DATA', 'No valid fields to update');
  }

  values.push(userId);
  const updated = await commonDb.updateOne(
    pool,
    `UPDATE ${SCHEMA}.seller_profiles
     SET ${fields.join(', ')}
     WHERE user_id = $${values.length}`,
    values
  );

  if (!updated) {
    throw ApiError.notFound('SELLER_NOT_FOUND', 'Seller profile not found');
  }

  return getSellerById(userId);
};

// ─── Update Shop Location ────────────────────────────────────────────────────────
export const updateSellerLocation = async (userId, { latitude, longitude }) => {
  const updated = await commonDb.updateOne(
    pool,
    `UPDATE ${SCHEMA}.seller_profiles
     SET location = ${POINT_SQL('$1::float8', '$2::float8')},
         location_updated_at = NOW()
     WHERE user_id = $3`,
    [longitude, latitude, userId]
  );

  if (!updated) {
    throw ApiError.notFound('SELLER_NOT_FOUND', 'Seller profile not found');
  }

  return getSellerById(userId);
};

// ─── Open / Close Shop ───────────────────────────────────────────────────────────
export const setSellerOpenStatus = async (userId, isOpen) => {
  const profile = await commonDb.findOne(
    pool,
    `SELECT approval_status FROM ${SCHEMA}.seller_profiles WHERE user_id = $1`,
    [userId]
  );

  if (!profile) {
    throw ApiError.notFound('SELLER_NOT_FOUND', 'Seller profile not found');
  }

  if (isOpen && profile.approval_status !== 'approved') {
    throw ApiError.forbidden('SELLER_NOT_APPROVED', 'Your shop must be approved before it can be opened');
  }

  await commonDb.updateOne(
    pool,
    `UPDATE ${SCHEMA}.seller_profiles SET is_open = $1 WHERE user_id = $2`,
    [isOpen, userId]
  );

  return getSellerById(userId);
};

// ─── Approve / Reject Seller (admin) ─────────────────────────────────────────────
export const setSellerApproval = async (id, approvalStatus) => {
  // A seller that is no longer approved is also closed
  const updated = await commonDb.updateOne(
    pool,
    `UPDATE ${SCHEMA}.seller_profiles
     SET approval_status = $1::varchar,
         is_open = CASE WHEN $1::varchar = 'approved' THEN is_open ELSE false END
     WHERE user_id = $2`,
    [approvalStatus, id]
  );

  if (!updated) {
    throw ApiError.notFound('SELLER_NOT_FOUND', 'Seller not found');
  }

  return getSellerById(id);
};
