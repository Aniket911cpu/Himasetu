import { Router } from 'express';

import userRoutes from './modules/users/user.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import sellerRoutes from './modules/sellers/seller.routes.js';

const router = Router();

router.use('/auth',    authRoutes);
router.use('/users',   userRoutes);
router.use('/sellers', sellerRoutes);

// Add other modules later
// router.use('/products', productRoutes);
// router.use('/orders', orderRoutes);

export default router;