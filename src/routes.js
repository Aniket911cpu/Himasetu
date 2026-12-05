import { Router } from 'express';

import userRoutes from './modules/users/user.routes.js';
import authRoutes from './modules/auth/auth.routes.js';

const router = Router();

router.use('/auth',  authRoutes);
router.use('/users', userRoutes);

// Add other modules later
// router.use('/products', productRoutes);
// router.use('/orders', orderRoutes);
// router.use('/sellers', sellerRoutes);

export default router;