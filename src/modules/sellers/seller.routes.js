import { Router } from 'express';

import { validate } from '../../middlewares/validate.js';
import { authenticate, authorize } from '../../middlewares/authenticate.js';
import {
  registerSellerSchema,
  updateSellerProfileSchema,
  updateLocationSchema,
  setOpenStatusSchema,
  approvalSchema,
  sellerIdParamSchema,
  listSellersQuerySchema,
} from './seller.validation.js';
import {
  register,
  getMe,
  updateMe,
  updateLocation,
  updateOpenStatus,
  listSellers,
  getSeller,
  updateApproval,
} from './seller.controller.js';

const router = Router();

// ─── Public ───────────────────────────────────────────────────────────────────
router.post('/register', validate({ body: registerSellerSchema }), register);

// ─── Authenticated seller (self) ──────────────────────────────────────────────
router.get('/me', authenticate, authorize('seller'), getMe);

router.patch('/me', authenticate, authorize('seller'), validate({ body: updateSellerProfileSchema }), updateMe);

router.patch('/me/location', authenticate, authorize('seller'), validate({ body: updateLocationSchema }), updateLocation);

router.patch('/me/open-status', authenticate, authorize('seller'), validate({ body: setOpenStatusSchema }), updateOpenStatus);

// ─── Admin-only ───────────────────────────────────────────────────────────────
router.get('/', authenticate, authorize('appadmin'), validate({ query: listSellersQuerySchema }), listSellers);

router.get('/:id', authenticate, authorize('appadmin'), validate({ params: sellerIdParamSchema }), getSeller);

router.patch('/:id/approval', authenticate, authorize('appadmin'), validate({ params: sellerIdParamSchema, body: approvalSchema }), updateApproval);

export default router;
