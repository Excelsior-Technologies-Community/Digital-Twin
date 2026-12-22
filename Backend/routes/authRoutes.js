const express = require('express');
const router = express.Router();
const {
  authOtpLimiter,
  authVerifyLimiter,
  authLoginLimiter,
  standardReadLimiter,
  updateTwinLimiter,
} = require('../middlewares/rateLimiters');
const { requireAuthUser } = require('../middlewares/authUser');
const { handleAvatarUpload } = require('../middlewares/avatarUpload');
const {
  validateRegister,
  validateVerifySignupOtp,
  validateResendOtp,
  validateLogin,
  validateGoogleAuth,
  validateForgotPassword,
  validateResetPassword,
} = require('../middlewares/validateRequest');
const {
  register,
  verifySignupOtp,
  resendOtp,
  login,
  googleLogin,
  forgotPassword,
  resetPassword,
  logout,
  logoutAll,
  getMe,
  uploadAvatar,
  removeAvatar,
} = require('../controllers/authController');

router.post('/register', authOtpLimiter, validateRegister, register);
router.post('/verify-signup-otp', authVerifyLimiter, validateVerifySignupOtp, verifySignupOtp);
router.post('/resend-otp', authOtpLimiter, validateResendOtp, resendOtp);
router.post('/login', authLoginLimiter, validateLogin, login);
router.post('/google', authLoginLimiter, validateGoogleAuth, googleLogin);
router.post('/forgot-password', authOtpLimiter, validateForgotPassword, forgotPassword);
router.post('/reset-password', authVerifyLimiter, validateResetPassword, resetPassword);
router.post('/logout', standardReadLimiter, logout);
router.post('/logout-all', standardReadLimiter, requireAuthUser, logoutAll);
router.get('/me', standardReadLimiter, requireAuthUser, getMe);
router.post('/avatar', updateTwinLimiter, requireAuthUser, handleAvatarUpload, uploadAvatar);
router.delete('/avatar', updateTwinLimiter, requireAuthUser, removeAvatar);

module.exports = router;
