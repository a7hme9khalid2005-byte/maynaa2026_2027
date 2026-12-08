import { Router } from 'express'
import { ShipmentsController } from './shipments.controller.js'
import { authenticate } from '../../middlewares/auth.middleware.js'
import { requireRole } from '../../middlewares/role.middleware.js'

const router = Router()

router.get('/', authenticate, ShipmentsController.getShipments)
router.get('/:id', authenticate, ShipmentsController.getShipmentById)
router.patch(
  '/:id/status',
  authenticate,
  requireRole('PROVIDER', 'SUPER_ADMIN', 'ADMIN'),
  ShipmentsController.updateStatus
)
router.patch(
  '/:id/admin-update',
  authenticate,
  requireRole('SUPER_ADMIN', 'ADMIN'),
  ShipmentsController.adminUpdateShipment
)
router.patch(
  '/:id',
  authenticate,
  requireRole('SUPER_ADMIN', 'ADMIN'),
  ShipmentsController.adminUpdateShipment
)

export default router
