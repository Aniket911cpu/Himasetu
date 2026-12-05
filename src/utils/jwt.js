import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env.js';

/** Sign a short-lived JWT access token */
export function signAccessToken(payload) {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_TTL,
    algorithm: 'HS256',
  });
}

/** Verify and decode a JWT access token; throws if invalid/expired */
export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
}

/** Generate a cryptographically secure opaque refresh token */
export function generateRefreshToken() {
  return crypto.randomBytes(64).toString('hex');
}

/** Build the cookie options for the refresh token cookie */
export function refreshCookieOptions() {
  const maxAgeSec = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60;
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: maxAgeSec * 1000,   // ms for Express
    path: '/api/v1/auth',       // restrict cookie to auth routes
  };
}
