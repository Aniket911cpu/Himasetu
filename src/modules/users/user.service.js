import bcrypt from 'bcrypt';
import { pool } from '../../config/db.js';
import commonDb from '../../config/commonDb.js';
import { ApiError } from '../../utils/apiError.js';

const SCHEMA = 'himasetuapp';

// ─── Register / Create User ──────────────────────────────────────────────────────
export const createUser = async (userData) => {
  const { full_name, phone, email, password, role = 'buyer' } = userData;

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
      `SELECT id FROM ${SCHEMA}.users WHERE email = $1`,
      [email]
    );
    if (existingEmail) {
      throw ApiError.conflict('EMAIL_TAKEN', 'Email address is already registered');
    }
  }

  // 3. Hash password
  const passwordHash = await bcrypt.hash(password, 12);

  // 4. Insert user
  const user = await commonDb.insertOne(
    pool,
    `INSERT INTO ${SCHEMA}.users (role, full_name, email, phone, password_hash)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, role, full_name, email, phone, is_active, is_verified, created_at`,
    [role, full_name, email || null, phone, passwordHash]
  );

  return user;
};

// ─── Get All Users (paginated) ───────────────────────────────────────────────────
export const getUsers = async ({ page, limit, role, is_active, search }) => {
  const offset = (page - 1) * limit;
  const values = [];
  const filters = [];

  if (role) {
    values.push(role);
    filters.push(`role = $${values.length}`);
  }
  if (is_active !== undefined) {
    values.push(is_active);
    filters.push(`is_active = $${values.length}`);
  }
  if (search) {
    values.push(`%${search}%`);
    filters.push(`(full_name ILIKE $${values.length} OR phone ILIKE $${values.length} OR email ILIKE $${values.length})`);
  }

  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

  // Count total
  const countResult = await commonDb.findOne(
    pool,
    `SELECT COUNT(*) AS total FROM ${SCHEMA}.users ${where}`,
    values
  );

  values.push(limit, offset);
  const rows = await commonDb.find(
    pool,
    `SELECT id, role, full_name, email, phone, is_active, is_verified, created_at, updated_at
     FROM ${SCHEMA}.users
     ${where}
     ORDER BY created_at DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return {
    users: rows,
    pagination: {
      total: parseInt(countResult.total, 10),
      page,
      limit,
      total_pages: Math.ceil(parseInt(countResult.total, 10) / limit),
    },
  };
};

// ─── Get User By ID ───────────────────────────────────────────────────────────────
export const getUserById = async (id) => {
  const user = await commonDb.findOne(
    pool,
    `SELECT id, role, full_name, email, phone, is_active, is_verified, created_at, updated_at
     FROM ${SCHEMA}.users
     WHERE id = $1`,
    [id]
  );

  if (!user) {
    throw ApiError.notFound('USER_NOT_FOUND', 'User not found');
  }

  return user;
};

// ─── Get Current User Profile ─────────────────────────────────────────────────────
export const getMyProfile = async (userId) => {
  return getUserById(userId);
};

// ─── Update User ──────────────────────────────────────────────────────────────────
export const updateUser = async (id, updateData) => {
  // Build dynamic SET clause
  const fields = [];
  const values = [];

  if (updateData.full_name !== undefined) {
    values.push(updateData.full_name);
    fields.push(`full_name = $${values.length}`);
  }
  if (updateData.email !== undefined) {
    // Check email uniqueness if updating email
    if (updateData.email) {
      const existing = await commonDb.findOne(
        pool,
        `SELECT id FROM ${SCHEMA}.users WHERE email = $1 AND id != $2`,
        [updateData.email, id]
      );
      if (existing) {
        throw ApiError.conflict('EMAIL_TAKEN', 'Email address is already registered');
      }
    }
    values.push(updateData.email || null);
    fields.push(`email = $${values.length}`);
  }

  if (fields.length === 0) {
    throw ApiError.badRequest('NO_UPDATE_DATA', 'No valid fields to update');
  }

  values.push(id);
  const user = await commonDb.findOne(
    pool,
    `UPDATE ${SCHEMA}.users
     SET ${fields.join(', ')}, updated_at = NOW()
     WHERE id = $${values.length}
     RETURNING id, role, full_name, email, phone, is_active, is_verified, updated_at`,
    values
  );

  if (!user) {
    throw ApiError.notFound('USER_NOT_FOUND', 'User not found');
  }

  return user;
};

// ─── Change Password ──────────────────────────────────────────────────────────────
export const changePassword = async (userId, { current_password, new_password }) => {
  // 1. Fetch password hash
  const user = await commonDb.findOne(
    pool,
    `SELECT id, password_hash FROM ${SCHEMA}.users WHERE id = $1`,
    [userId]
  );

  if (!user) {
    throw ApiError.notFound('USER_NOT_FOUND', 'User not found');
  }

  // 2. Verify current password
  const match = await bcrypt.compare(current_password, user.password_hash);
  if (!match) {
    throw ApiError.unauthorized('WRONG_PASSWORD', 'Current password is incorrect');
  }

  // 3. Hash new password
  const newHash = await bcrypt.hash(new_password, 12);

  // 4. Update
  await commonDb.updateOne(
    pool,
    `UPDATE ${SCHEMA}.users SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
    [newHash, userId]
  );
};

// ─── Deactivate / Activate User ───────────────────────────────────────────────────
export const setUserActiveStatus = async (id, isActive) => {
  const user = await commonDb.findOne(
    pool,
    `UPDATE ${SCHEMA}.users
     SET is_active = $1, updated_at = NOW()
     WHERE id = $2
     RETURNING id, role, full_name, phone, is_active`,
    [isActive, id]
  );

  if (!user) {
    throw ApiError.notFound('USER_NOT_FOUND', 'User not found');
  }

  return user;
};

// ─── Delete User (soft-delete via deactivate) ─────────────────────────────────────
export const deleteUser = async (id) => {
  const deleted = await commonDb.updateOne(
    pool,
    `UPDATE ${SCHEMA}.users SET is_active = false, updated_at = NOW() WHERE id = $1`,
    [id]
  );

  if (!deleted) {
    throw ApiError.notFound('USER_NOT_FOUND', 'User not found');
  }
};
