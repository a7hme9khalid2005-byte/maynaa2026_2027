import { Router } from 'express'
import { RFQController } from './rfq.controller.js'
import { authenticate } from '../../middlewares/auth.middleware.js'
import { requireRole } from '../../middlewares/role.middleware.js'

const router = Router()

// إنشاء طلب تسعير (خاص بالمستورد)
router.post('/', authenticate, requireRole('IMPORTER', 'SUPER_ADMIN'), RFQController.createRFQ)

// استعراض طلبات التسعير الخاصة بالمستورد الحالي
router.get('/my', authenticate, RFQController.getMyRFQs)
router.get('/', authenticate, RFQController.getMyRFQs)

// استعراض طلبات السوق (لمزودي الخدمة والإدارة فقط)
router.get('/market', authenticate, requireRole('PROVIDER', 'SUPER_ADMIN', 'ADMIN'), RFQController.getOpenMarketRFQs)

// استعراض عروض الأسعار المقدمة من مزود الخدمة الحالي
router.get('/provider/my-quotes', authenticate, requireRole('PROVIDER', 'SUPER_ADMIN', 'ADMIN'), RFQController.getProviderQuotes)

// تقديم عرض سعر (لمزود الخدمة)
router.post('/quote', authenticate, requireRole('PROVIDER', 'SUPER_ADMIN'), RFQController.submitQuote)

// قبول العرض (خاص بالمستورد)
router.post('/quote/:id/accept', authenticate, requireRole('IMPORTER', 'SUPER_ADMIN'), RFQController.acceptQuote)

// رفض العرض (خاص بالمستورد)
router.post('/quote/:id/reject', authenticate, requireRole('IMPORTER', 'SUPER_ADMIN'), RFQController.rejectQuote)

export default router
