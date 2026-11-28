const express = require('express');
const authController = require('../controllers/authController');
const {
    registerSchema,
    loginSchema,
    requestPasswordResetOtpSchema,
    resetPasswordSchema
} = require('../middlewares/validations/authValidations');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const router = express.Router();

// Mounted in server.js behind vendorDetection + ensureVendorDataCached, so every
// route here works on the vendor of the request's domain.

// One login for everyone (owner, admin users, website visitors).
router.post('/login', validate(loginSchema, 'body'), authController.login);
// Website visitors only - needs isLoginFeatureOn (checked in the service).
router.post('/register', validate(registerSchema, 'body'), authController.register);
// Reads the HttpOnly refresh-token cookie, rotates it.
router.post('/refresh-token', authController.refreshToken);
router.post('/logout', authController.logout);
router.post('/logout-all', authenticate, authController.logoutAll);
router.get('/me', authenticate, authController.getMe);

// Forgot password. TODO(email): the OTP is not emailed yet - see
// services/notificationService.js.
router.post('/forgot-password/request-otp', validate(requestPasswordResetOtpSchema, 'body'), authController.requestPasswordResetOtp);
router.post('/forgot-password/reset', validate(resetPasswordSchema, 'body'), authController.resetPassword);

module.exports = router;
