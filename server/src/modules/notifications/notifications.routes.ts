import { Router } from 'express'
import { NotificationsController } from './notifications.controller.js'
import { authenticate } from '../../middlewares/auth.middleware.js'

const router = Router()

router.use(authenticate)

router.get('/', NotificationsController.getMyNotifications)
router.patch('/:id/read', NotificationsController.markAsRead)
router.post('/read-all', NotificationsController.markAllAsRead)
router.delete('/:id', NotificationsController.deleteNotification)
router.delete('/', NotificationsController.clearAllNotifications)

export default router
