import {
  loginUser,
  refreshAccessToken,
  logoutUser,
  logoutAllSessions,
} from './auth.service.js';
import { refreshCookieOptions } from '../../utils/jwt.js';

/** POST /api/v1/auth/login */
export const login = async (req, res, next) => {
  try {
    const { accessToken, refreshToken, user } = await loginUser(req.valid.body);

    res.cookie('refresh_token', refreshToken, refreshCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: { access_token: accessToken, user },
    });
  } catch (err) {
    next(err);
  }
};

/** POST /api/v1/auth/refresh */
export const refresh = async (req, res, next) => {
  try {
    // Accept from httpOnly cookie (preferred) or JSON body (fallback for mobile)
    const rawToken = req.cookies?.refresh_token || req.valid.body?.refresh_token;

    const { accessToken, refreshToken } = await refreshAccessToken(rawToken);

    res.cookie('refresh_token', refreshToken, refreshCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Token refreshed',
      data: { access_token: accessToken },
    });
  } catch (err) {
    next(err);
  }
};

/** POST /api/v1/auth/logout */
export const logout = async (req, res, next) => {
  try {
    const rawToken = req.cookies?.refresh_token || req.body?.refresh_token;
    await logoutUser(rawToken);

    res.clearCookie('refresh_token', refreshCookieOptions());

    return res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
};

/** POST /api/v1/auth/logout-all  (requires auth) */
export const logoutAll = async (req, res, next) => {
  try {
    await logoutAllSessions(req.user.id);

    res.clearCookie('refresh_token', refreshCookieOptions());

    return res.status(200).json({ success: true, message: 'All sessions terminated' });
  } catch (err) {
    next(err);
  }
};
