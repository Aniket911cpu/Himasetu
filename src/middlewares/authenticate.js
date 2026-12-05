import { verifyAccessToken } from '../utils/jwt.js';
import { ApiError } from '../utils/apiError.js';

/**
 * authenticate – verifies the JWT access token from the Authorization header.
 * Attaches req.user = { id, role, phone } on success.
 *
 * Usage: router.get('/profile', authenticate, controller)
 */
export function authenticate(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(ApiError.unauthorized('TOKEN_MISSING', 'Authorization header with Bearer token required'));
  }

  const token = authHeader.slice(7);
  try {
    const decoded = verifyAccessToken(token);
    req.user = { id: decoded.sub, role: decoded.role, phone: decoded.phone };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(ApiError.unauthorized('TOKEN_EXPIRED', 'Access token has expired'));
    }
    return next(ApiError.unauthorized('TOKEN_INVALID', 'Invalid access token'));
  }
}

/**
 * authorize(...roles) – restricts the route to users with one of the given roles.
 * Must be used after authenticate.
 *
 * Usage: router.delete('/users/:id', authenticate, authorize('appadmin'), controller)
 */
export function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(ApiError.forbidden('INSUFFICIENT_ROLE', 'You do not have permission to perform this action'));
    }
    next();
  };
}
