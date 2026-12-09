import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { AdminController } from './admin.controller.js'
import { authenticate } from '../../middlewares/auth.middleware.js'
import { requireRole } from '../../middlewares/role.middleware.js'

const router = Router()

const publicContactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: 'تم إرسال عدة رسائل مؤخراً، يرجى المحاولة لاحقاً' },
})

router.post('/support/public', publicContactLimiter, AdminController.createPublicContactTicket)

router.get('/kpis', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.getKPIs)
router.get('/users', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.getUsers)
router.patch('/users/:id/status', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.updateUserStatus)
router.patch('/users/:id/permissions', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.updateUserPermissions)
router.delete('/users/:id', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.deleteUser)
router.get('/config', authenticate, AdminController.getConfig)
router.put('/commissions', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.updateCommissions)
router.put('/policy', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.updatePolicy)
router.get('/bank-accounts', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.getPlatformBankAccounts)
router.post('/bank-accounts', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.createPlatformBankAccount)
router.put('/bank-accounts/:id', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.updatePlatformBankAccount)
router.delete('/bank-accounts/:id', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.deletePlatformBankAccount)
router.get('/search', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.search)
router.get('/support/tickets', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.getSupportTickets)
router.patch('/support/tickets/:id', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.updateSupportTicket)
router.post('/support/tickets', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.createSupportTicket)
router.get('/activities', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.getActivityLogs)
router.get('/invoices', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), AdminController.getInvoices)
router.delete('/rfqs/:id', authenticate, requireRole('SUPER_ADMIN'), AdminController.deleteRfq)
router.delete('/transfers/:id', authenticate, requireRole('SUPER_ADMIN'), AdminController.deleteBankTransfer)

export default router
