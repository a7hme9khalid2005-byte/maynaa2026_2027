import { Router } from 'express'
import { FleetController } from './fleet.controller.js'
import { authenticate } from '../../middlewares/auth.middleware.js'
import { requireRole } from '../../middlewares/role.middleware.js'

const router = Router()

// استرجاع الشاحنات للخريطة (لمزود الخدمة والسائق والمستورد لشحناته والإدارة)
router.get(
  '/trucks',
  authenticate,
  requireRole('PROVIDER', 'DRIVER', 'IMPORTER', 'SUPER_ADMIN', 'ADMIN'),
  FleetController.getTrucks
)

// إرسال الإحداثيات اللحظية (مزود الخدمة أو السائق أو الإدارة مع التحقق من الملكية)
router.post(
  '/telemetry',
  authenticate,
  requireRole('PROVIDER', 'DRIVER', 'SUPER_ADMIN', 'ADMIN'),
  FleetController.updateTelemetry
)

// التنبيهات وإغلاقها
router.get(
  '/alerts',
  authenticate,
  requireRole('PROVIDER', 'DRIVER', 'SUPER_ADMIN', 'ADMIN'),
  FleetController.getActiveAlerts
)
router.patch(
  '/alerts/:id/resolve',
  authenticate,
  requireRole('SUPER_ADMIN', 'ADMIN'),
  FleetController.resolveAlert
)
router.patch(
  '/alerts/:id/reopen',
  authenticate,
  requireRole('SUPER_ADMIN', 'ADMIN'),
  FleetController.reopenAlert
)

export default router
