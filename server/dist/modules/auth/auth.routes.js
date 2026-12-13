"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const multer_1 = __importDefault(require("multer"));
const auth_controller_js_1 = require("./auth.controller.js");
const validation_middleware_js_1 = require("../../middlewares/validation.middleware.js");
const auth_validation_js_1 = require("./auth.validation.js");
const auth_middleware_js_1 = require("../../middlewares/auth.middleware.js");
const upload_middleware_js_1 = require("../../middlewares/upload.middleware.js");
const env_js_1 = require("../../config/env.js");
const response_util_js_1 = require("../../utils/response.util.js");
const router = (0, express_1.Router)();
// محدد معدل طلبات صارم لنقاط المصادقة الحساسة (حماية من التخمين والهجمات المتكررة)
const authLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: 'تم تجاوز الحد المسموح من محاولات المصادقة، يرجى المحاولة بعد 15 دقيقة',
    },
});
router.post('/register', authLimiter, (0, validation_middleware_js_1.validate)(auth_validation_js_1.RegisterSchema), auth_controller_js_1.AuthController.register);
router.post('/login', authLimiter, (0, validation_middleware_js_1.validate)(auth_validation_js_1.LoginSchema), auth_controller_js_1.AuthController.login);
router.post('/send-otp', authLimiter, auth_controller_js_1.AuthController.sendOtp);
router.post('/verify-otp', authLimiter, (0, validation_middleware_js_1.validate)(auth_validation_js_1.VerifyOtpSchema), auth_controller_js_1.AuthController.verifyOtp);
router.post('/forgot-password', authLimiter, (0, validation_middleware_js_1.validate)(auth_validation_js_1.ForgotPasswordSchema), auth_controller_js_1.AuthController.forgotPassword);
router.post('/reset-password', authLimiter, (0, validation_middleware_js_1.validate)(auth_validation_js_1.ResetPasswordSchema), auth_controller_js_1.AuthController.resetPassword);
router.get('/me', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.me);
router.get('/profile', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.me);
router.put('/profile', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.updateProfile);
router.patch('/profile', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.updateProfile);
router.post('/profile', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.updateProfile);
router.put('/me', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.updateProfile);
router.patch('/me', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.updateProfile);
router.post('/me', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.updateProfile);
const handleAvatarUpload = (req, res, next) => {
    const contentType = String(req.headers['content-type'] || '');
    if (contentType.includes('application/json')) {
        return next();
    }
    upload_middleware_js_1.uploadAvatar.single('avatar')(req, res, (err) => {
        if (!err)
            return next();
        if (err instanceof multer_1.default.MulterError && err.code === 'LIMIT_FILE_SIZE') {
            return (0, response_util_js_1.sendError)(res, `حجم الصورة يتجاوز الحد الأقصى المسموح (${env_js_1.ENV.MAX_FILE_SIZE_MB} ميجابايت)`, 400);
        }
        return (0, response_util_js_1.sendError)(res, err?.message || 'تعذر رفع صورة الملف الشخصي', 400);
    });
};
router.post('/avatar', auth_middleware_js_1.authenticate, handleAvatarUpload, auth_controller_js_1.AuthController.uploadAvatar);
router.put('/avatar', auth_middleware_js_1.authenticate, handleAvatarUpload, auth_controller_js_1.AuthController.uploadAvatar);
router.delete('/avatar', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.deleteAvatar);
router.post('/change-password', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.changePassword);
router.put('/change-password', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.changePassword);
router.get('/sessions', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.getSessions);
router.post('/sessions/sync', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.syncSession);
router.post('/sessions/logout-others', auth_middleware_js_1.authenticate, auth_controller_js_1.AuthController.logoutOtherSessions);
exports.default = router;
