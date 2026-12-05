import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { ApiError } from '../../utils/apiError.js';
import { loginSchema, refreshSchema } from './auth.validation.js';
import { login, refresh, logout, logoutAll } from './auth.controller.js';

const router = Router();

// Strict rate-limit for login to slow brute-force attempts
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 min
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(ApiError.tooMany('LOGIN_RATE_LIMIT', 'Too many login attempts – try again in 15 minutes')),
});

router.post('/login',   loginLimiter, validate({ body: loginSchema }),   login);
router.post('/refresh', validate({ body: refreshSchema }), refresh);
router.post('/logout',  logout);
router.post('/logout-all', authenticate, logoutAll);

export default router;
