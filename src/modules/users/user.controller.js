import {
  createUser,
  getUsers,
  getUserById,
  getMyProfile,
  updateUser,
  changePassword,
  setUserActiveStatus,
  deleteUser,
} from './user.service.js';

/** POST /api/v1/users/register */
export const registerUser = async (req, res, next) => {
  try {
    const user = await createUser(req.valid.body);
    return res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: user,
    });
  } catch (err) {
    next(err);
  }
};

/** GET /api/v1/users  (admin only) */
export const listUsers = async (req, res, next) => {
  try {
    const result = await getUsers(req.valid.query);
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

/** GET /api/v1/users/me */
export const getMe = async (req, res, next) => {
  try {
    const user = await getMyProfile(req.user.id);
    return res.status(200).json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
};

/** GET /api/v1/users/:id  (admin only) */
export const getUser = async (req, res, next) => {
  try {
    const user = await getUserById(req.valid.params.id);
    return res.status(200).json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/v1/users/me */
export const updateMe = async (req, res, next) => {
  try {
    const user = await updateUser(req.user.id, req.valid.body);
    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: user,
    });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/v1/users/:id  (admin only) */
export const updateUserById = async (req, res, next) => {
  try {
    const user = await updateUser(req.valid.params.id, req.valid.body);
    return res.status(200).json({
      success: true,
      message: 'User updated successfully',
      data: user,
    });
  } catch (err) {
    next(err);
  }
};

/** POST /api/v1/users/me/change-password */
export const updatePassword = async (req, res, next) => {
  try {
    await changePassword(req.user.id, req.valid.body);
    return res.status(200).json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/v1/users/:id/status  (admin only) */
export const toggleUserStatus = async (req, res, next) => {
  try {
    const { is_active } = req.body;
    if (typeof is_active !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'is_active must be a boolean' },
      });
    }
    const user = await setUserActiveStatus(req.valid.params.id, is_active);
    return res.status(200).json({
      success: true,
      message: `User ${is_active ? 'activated' : 'deactivated'} successfully`,
      data: user,
    });
  } catch (err) {
    next(err);
  }
};

/** DELETE /api/v1/users/:id  (admin only) */
export const removeUser = async (req, res, next) => {
  try {
    await deleteUser(req.valid.params.id);
    return res.status(200).json({
      success: true,
      message: 'User deactivated successfully',
    });
  } catch (err) {
    next(err);
  }
};
