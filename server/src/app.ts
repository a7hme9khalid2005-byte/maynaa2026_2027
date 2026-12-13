import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import path from 'path'
import { ENV } from './config/env.js'
import { errorHandler } from './middlewares/error.middleware.js'
import { authenticate } from './middlewares/auth.middleware.js'

// استيراد الـ Routes
import authRoutes from './modules/auth/auth.routes.js'
import financeRoutes from './modules/finance/finance.routes.js'
import fleetRoutes from './modules/fleet/fleet.routes.js'
import rfqRoutes from './modules/rfq/rfq.routes.js'
import shipmentRoutes from './modules/shipments/shipments.routes.js'
import documentRoutes from './modules/documents/documents.routes.js'
import adminRoutes from './modules/admin/admin.routes.js'
import calculatorRoutes from './modules/calculator/calculator.routes.js'
import notificationRoutes from './modules/notifications/notifications.routes.js'
import reviewRoutes from './modules/reviews/reviews.routes.js'

const app = express()

// 1. حماية وتأمين الرؤوس (Security Headers)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
)

// 2. ضبط الـ CORS مع النطاقات المعتمدة لمنصة ميناء فقط
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ENV.ALLOWED_ORIGINS.includes(origin)) {
        return callback(null, true)
      }
      return callback(new Error('Not allowed by CORS'))
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
)

// 3. محدد معدل الطلبات (Rate Limiting) لمنع الهجمات
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  message: { success: false, message: 'تجاوزت الحد المسموح من الطلبات، يرجى المحاولة لاحقاً' },
})
app.use(limiter)

// 4. معالجة الـ JSON والـ URL-Encoded
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

// 5. الصور الشخصية متاحة للعرض، بينما باقي المرفقات والمستندات محمية بالمصادقة
const uploadsPath = path.resolve(process.cwd(), ENV.UPLOAD_DIR)
const avatarsUploadsPath = path.resolve(uploadsPath, 'avatars')
app.use('/uploads/avatars', express.static(avatarsUploadsPath))
app.use('/api/v1/uploads/avatars', express.static(avatarsUploadsPath))
app.use('/uploads', authenticate, express.static(uploadsPath))
app.use('/api/v1/uploads', authenticate, express.static(uploadsPath))

// 6. فحص صحة الخادم (Health Check)
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'online',
    platform: 'Meynaa Smart Logistics API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  })
})

// 7. تسجيل المسارات (API Routes v1)
app.use('/api/v1/auth', authRoutes)
app.use('/api/v1/finance', financeRoutes)
app.use('/api/v1/fleet', fleetRoutes)
app.use('/api/v1/rfq', rfqRoutes)
app.use('/api/v1/shipments', shipmentRoutes)
app.use('/api/v1/documents', documentRoutes)
app.use('/api/v1/admin', adminRoutes)
app.use('/api/v1/calculator', calculatorRoutes)
app.use('/api/v1/notifications', notificationRoutes)
app.use('/api/v1/reviews', reviewRoutes)

// 8. معالج الأخطاء المركزي
app.use(errorHandler)

export default app
