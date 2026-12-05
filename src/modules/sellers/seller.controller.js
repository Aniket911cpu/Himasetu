import {
  registerSeller,
  getSellers,
  getSellerById,
  updateSellerProfile,
  updateSellerLocation,
  setSellerOpenStatus,
  setSellerApproval,
} from './seller.service.js';

/** POST /api/v1/sellers/register */
export const register = async (req, res, next) => {
  try {
    const seller = await registerSeller(req.valid.body);
    return res.status(201).json({
      success: true,
      message: 'Seller registered successfully. Your shop is pending approval.',
      data: seller,
    });
  } catch (err) {
    next(err);
  }
};

/** GET /api/v1/sellers/me */
export const getMe = async (req, res, next) => {
  try {
    const seller = await getSellerById(req.user.id);
    return res.status(200).json({ success: true, data: seller });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/v1/sellers/me */
export const updateMe = async (req, res, next) => {
  try {
    const seller = await updateSellerProfile(req.user.id, req.valid.body);
    return res.status(200).json({
      success: true,
      message: 'Shop profile updated successfully',
      data: seller,
    });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/v1/sellers/me/location */
export const updateLocation = async (req, res, next) => {
  try {
    const seller = await updateSellerLocation(req.user.id, req.valid.body);
    return res.status(200).json({
      success: true,
      message: 'Shop location updated successfully',
      data: seller,
    });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/v1/sellers/me/open-status */
export const updateOpenStatus = async (req, res, next) => {
  try {
    const { is_open } = req.valid.body;
    const seller = await setSellerOpenStatus(req.user.id, is_open);
    return res.status(200).json({
      success: true,
      message: `Shop ${is_open ? 'opened' : 'closed'} successfully`,
      data: seller,
    });
  } catch (err) {
    next(err);
  }
};

/** GET /api/v1/sellers  (admin only) */
export const listSellers = async (req, res, next) => {
  try {
    const result = await getSellers(req.valid.query);
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

/** GET /api/v1/sellers/:id  (admin only) */
export const getSeller = async (req, res, next) => {
  try {
    const seller = await getSellerById(req.valid.params.id);
    return res.status(200).json({ success: true, data: seller });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/v1/sellers/:id/approval  (admin only) */
export const updateApproval = async (req, res, next) => {
  try {
    const { approval_status } = req.valid.body;
    const seller = await setSellerApproval(req.valid.params.id, approval_status);
    return res.status(200).json({
      success: true,
      message: `Seller ${approval_status} successfully`,
      data: seller,
    });
  } catch (err) {
    next(err);
  }
};
