import { Response } from 'express'
import { NotificationsService } from './notifications.service.js'
import { sendSuccess, sendError, handleControllerError } from '../../utils/response.util.js'
import { AuthRequest } from '../../middlewares/auth.middleware.js'

export class NotificationsController {
  static async getMyNotifications(req: AuthRequest, res: Response) {
    try {
      if (!req.user?.id) {
        return sendError(res, 'غير مصرح', 401)
      }
      const notifications = await NotificationsService.getNotifications(req.user)
      return sendSuccess(res, notifications, 'تم استرجاع الإشعارات بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة الإشعار', 400)
    }
  }

  static async markAsRead(req: AuthRequest, res: Response) {
    try {
      if (!req.user?.id) {
        return sendError(res, 'غير مصرح', 401)
      }
      const { id } = req.params
      const updated = await NotificationsService.markAsRead(id, req.user)
      return sendSuccess(res, updated, 'تم تحديث حالة الإشعار')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة الإشعار', 400)
    }
  }

  static async markAllAsRead(req: AuthRequest, res: Response) {
    try {
      if (!req.user?.id) {
        return sendError(res, 'غير مصرح', 401)
      }
      await NotificationsService.markAllAsRead(req.user.id, req.user.role)
      return sendSuccess(res, null, 'تم تحديد كافة الإشعارات كمقروءة')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة الإشعار', 400)
    }
  }

  static async deleteNotification(req: AuthRequest, res: Response) {
    try {
      if (!req.user?.id) {
        return sendError(res, 'غير مصرح', 401)
      }
      const { id } = req.params
      const deleted = await NotificationsService.deleteNotification(id, req.user)
      return sendSuccess(res, deleted, 'تم حذف الإشعار بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة الإشعار', 400)
    }
  }

  static async clearAllNotifications(req: AuthRequest, res: Response) {
    try {
      if (!req.user?.id) {
        return sendError(res, 'غير مصرح', 401)
      }
      const result = await NotificationsService.clearAllNotifications(req.user)
      return sendSuccess(res, result, 'تم مسح كافة الإشعارات بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة الإشعار', 400)
    }
  }
}
