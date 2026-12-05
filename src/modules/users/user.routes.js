import { Router } from 'express';

import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authenticate.js';
import {createUserSchema,updateUserSchema,changePasswordSchema,userIdParamSchema,listUsersQuerySchema} from './user.validation.js';
import {registerUser,listUsers,getMe,getUser,updateMe,updateUserById,updatePassword,toggleUserStatus,removeUser} from './user.controller.js';

const router = Router();

// ─── Public ───────────────────────────────────────────────────────────────────
router.post('/register',validate({ body: createUserSchema }),registerUser);

// ─── Authenticated user (self) ────────────────────────────────────────────────
router.get('/me',authenticate,getMe);

// router.patch(
//   '/me',
//   authenticate,
//   validate({ body: updateUserSchema }),
//   updateMe
// );

router.post(
  '/me/change-password',
  authenticate,
  validate({ body: changePasswordSchema }),
  updatePassword
);

// ─── Admin-only ───────────────────────────────────────────────────────────────
router.get(
  '/',
  authenticate,
  authorize('appadmin'),
  validate({ query: listUsersQuerySchema }),
  listUsers
);

router.get(
  '/:id',
  authenticate,
  authorize('appadmin'),
  validate({ params: userIdParamSchema }),
  getUser
);

router.patch('/:id',authenticate,authorize('appadmin'),validate({ params: userIdParamSchema, body: updateUserSchema }),
  updateUserById
);

router.patch('/:id/status',authenticate,authorize('appadmin'),validate({ params: userIdParamSchema }),toggleUserStatus);

router.delete('/:id',authenticate,authorize('appadmin'),validate({ params: userIdParamSchema }),removeUser);

export default router;
