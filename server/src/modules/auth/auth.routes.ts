import { Router, Request, Response, NextFunction } from 'express'
import rateLimit from 'express-rate-limit'
import multer from 'multer'
import { AuthController } from './auth.controller.js'
import { validate } from '../../middlewares/validation.middleware.js'
import {
  RegisterSchema,
  LoginSchema,
  VerifyOtpSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
} from './auth.validation.js'
import { authenticate } from '../../middlewares/auth.middleware.js'
import { uploadAvatar } from '../../middlewares/upload.middleware.js'
import { ENV } from '../../config/env.js'
import { sendError } from '../../utils/response.util.js'

const router = Router()

// محدد معدل طلبات صارم لنقاط المصادقة الحساسة (حماية من التخمين والهجمات المتكررة)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'تم تجاوز الحد المسموح من محاولات المصادقة، يرجى المحاولة بعد 15 دقيقة',
  },
})

router.post('/register', authLimiter, validate(RegisterSchema), AuthController.register)
router.post('/login', authLimiter, validate(LoginSchema), AuthController.login)
router.post('/send-otp', authLimiter, AuthController.sendOtp)
router.post('/verify-otp', authLimiter, validate(VerifyOtpSchema), AuthController.verifyOtp)
router.post('/forgot-password', authLimiter, validate(ForgotPasswordSchema), AuthController.forgotPassword)
router.post('/reset-password', authLimiter, validate(ResetPasswordSchema), AuthController.resetPassword)
router.get('/me', authenticate, AuthController.me)
router.get('/profile', authenticate, AuthController.me)
router.put('/profile', authenticate, AuthController.updateProfile)
router.patch('/profile', authenticate, AuthController.updateProfile)
router.post('/profile', authenticate, AuthController.updateProfile)
router.put('/me', authenticate, AuthController.updateProfile)
router.patch('/me', authenticate, AuthController.updateProfile)
router.post('/me', authenticate, AuthController.updateProfile)
const handleAvatarUpload = (req: Request, res: Response, next: NextFunction) => {
  const contentType = String(req.headers['content-type'] || '')
  if (contentType.includes('application/json')) {
    return next()
  }
  uploadAvatar.single('avatar')(req, res, (err: any) => {
    if (!err) return next()
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, `حجم الصورة يتجاوز الحد الأقصى المسموح (${ENV.MAX_FILE_SIZE_MB} ميجابايت)`, 400)
    }
    return sendError(res, err?.message || 'تعذر رفع صورة الملف الشخصي', 400)
  })
}

router.post('/avatar', authenticate, handleAvatarUpload, AuthController.uploadAvatar)
router.put('/avatar', authenticate, handleAvatarUpload, AuthController.uploadAvatar)
router.delete('/avatar', authenticate, AuthController.deleteAvatar)
router.post('/change-password', authenticate, AuthController.changePassword)
router.put('/change-password', authenticate, AuthController.changePassword)
router.get('/sessions', authenticate, AuthController.getSessions)
router.post('/sessions/sync', authenticate, AuthController.syncSession)
router.post('/sessions/logout-others', authenticate, AuthController.logoutOtherSessions)

export default router
