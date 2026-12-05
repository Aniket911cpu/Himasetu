import bcrypt from 'bcrypt';
import { pool } from '../../config/db.js';
import commonDb from '../../config/commonDb.js';
import { ApiError } from '../../utils/apiError.js';
import {signAccessToken,generateRefreshToken} from '../../utils/jwt.js';
import { env } from '../../config/env.js';

const SCHEMA = 'himasetuapp';

// ─── Login ─────────────────────────────────────────────────────────────────────
export async function loginUser({ phone, password }) {
  // 1. Fetch user by phone
  const user = await commonDb.findOne(
    pool,
    `SELECT id, role, full_name, phone, email, password_hash, is_active, is_verified
     FROM ${SCHEMA}.users
     WHERE phone = $1`,
    [phone]
  );

  if (!user) {
    throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Phone number or password is incorrect');
  }

  if (!user.is_active) {
    throw ApiError.forbidden('ACCOUNT_DISABLED', 'Your account has been disabled');
  }

  // 2. Verify password
  const passwordMatch = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatch) {
    throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Phone number or password is incorrect');
  }

  // 3. Issue tokens
  const accessToken = signAccessToken({
    sub: user.id,
    role: user.role,
    phone: user.phone,
  });

  const refreshToken = generateRefreshToken();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + env.REFRESH_TOKEN_TTL_DAYS);

  // 4. Persist refresh token
  await commonDb.insertOne(
    pool,
    `INSERT INTO ${SCHEMA}.refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [user.id, refreshToken, expiresAt]
  );

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      role: user.role,
      full_name: user.full_name,
      phone: user.phone,
      email: user.email,
      is_verified: user.is_verified,
    },
  };
}

// ─── Refresh Access Token ───────────────────────────────────────────────────────
export async function refreshAccessToken(rawRefreshToken) {
  if (!rawRefreshToken) {
    throw ApiError.unauthorized('REFRESH_TOKEN_MISSING', 'Refresh token is required');
  }

  // 1. Look up the token
  const stored = await commonDb.findOne(
    pool,
    `SELECT rt.id, rt.user_id, rt.expires_at, rt.revoked_at,
            u.role, u.phone, u.is_active
     FROM ${SCHEMA}.refresh_tokens rt
     JOIN ${SCHEMA}.users u ON u.id = rt.user_id
     WHERE rt.token_hash = $1`,
    [rawRefreshToken]
  );

  if (!stored) {
    throw ApiError.unauthorized('REFRESH_TOKEN_INVALID', 'Refresh token not found or already used');
  }

  if (stored.revoked_at) {
    throw ApiError.unauthorized('REFRESH_TOKEN_REVOKED', 'Refresh token has been revoked');
  }

  if (new Date(stored.expires_at) < new Date()) {
    throw ApiError.unauthorized('REFRESH_TOKEN_EXPIRED', 'Refresh token has expired');
  }

  if (!stored.is_active) {
    throw ApiError.forbidden('ACCOUNT_DISABLED', 'Your account has been disabled');
  }

  // 2. Rotate: revoke old token and issue a new one
  await commonDb.updateOne(
    pool,
    `UPDATE ${SCHEMA}.refresh_tokens SET revoked_at = NOW() WHERE id = $1`,
    [stored.id]
  );

  const newAccessToken = signAccessToken({
    sub: stored.user_id,
    role: stored.role,
    phone: stored.phone,
  });

  const newRefreshToken = generateRefreshToken();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + env.REFRESH_TOKEN_TTL_DAYS);

  await commonDb.insertOne(
    pool,
    `INSERT INTO ${SCHEMA}.refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [stored.user_id, newRefreshToken, expiresAt]
  );

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
}

// ─── Logout ─────────────────────────────────────────────────────────────────────
export async function logoutUser(rawRefreshToken) {
  if (!rawRefreshToken) return; // nothing to revoke

  await commonDb.updateOne(
    pool,
    `UPDATE ${SCHEMA}.refresh_tokens
     SET revoked_at = NOW()
     WHERE token_hash = $1 AND revoked_at IS NULL`,
    [rawRefreshToken]
  );
}

// ─── Logout all sessions ─────────────────────────────────────────────────────────
export async function logoutAllSessions(userId) {
  await commonDb.updateOne(
    pool,
    `UPDATE ${SCHEMA}.refresh_tokens
     SET revoked_at = NOW()
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId]
  );
}
