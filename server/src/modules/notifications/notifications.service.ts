import { prisma } from '../../config/prisma.js'
import { assertValidObjectId } from '../../utils/prisma.util.js'

export class NotificationsService {
  static async getNotifications(user: { id: string; role: string }) {
    const whereClause: any = {
      OR: [
        { userId: user.id },
        { targetRole: user.role },
      ],
    }

    if (user.role === 'SUPER_ADMIN') {
      whereClause.OR.push({ userId: null })
      whereClause.OR.push({ targetRole: null })
    }

    return prisma.notification.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: 50,
    })
  }

  private static async assertNotificationAccess(
    id: string,
    user: { id: string; role: string },
    unauthorizedMsg: string
  ) {
    const validId = assertValidObjectId(id, 'معرّف الإشعار غير صالح')
    const notification = await prisma.notification.findUnique({ where: { id: validId } })
    if (!notification) {
      const err: any = new Error('الإشعار غير موجود')
      err.status = 404
      throw err
    }

    const role = (user.role || '').toUpperCase()
    const isAdmin = role === 'SUPER_ADMIN' || role === 'ADMIN'
    const ownsNotification =
      isAdmin ||
      notification.userId === user.id ||
      (notification.userId === null && notification.targetRole === role)

    if (!ownsNotification) {
      const err: any = new Error(unauthorizedMsg)
      err.status = 403
      throw err
    }

    return validId
  }

  static async markAsRead(id: string, user: { id: string; role: string }) {
    const validId = await this.assertNotificationAccess(id, user, 'غير مصرح لك بتعديل هذا الإشعار')

    return prisma.notification.update({
      where: { id: validId },
      data: { isRead: true },
    })
  }

  static async markAllAsRead(userId: string, role: string) {
    return prisma.notification.updateMany({
      where: {
        OR: [
          { userId },
          { targetRole: role },
        ],
      },
      data: { isRead: true },
    })
  }

  static async deleteNotification(id: string, user: { id: string; role: string }) {
    const validId = await this.assertNotificationAccess(id, user, 'غير مصرح لك بحذف هذا الإشعار')

    return prisma.notification.delete({
      where: { id: validId },
    })
  }

  static async clearAllNotifications(user: { id: string; role: string }) {
    const role = (user.role || '').toUpperCase()
    const orConditions: any[] = [{ userId: user.id }]
    if (role) {
      orConditions.push({ userId: null, targetRole: role })
    }
    if (role === 'SUPER_ADMIN') {
      orConditions.push({ userId: null, targetRole: null })
    }

    return prisma.notification.deleteMany({
      where: { OR: orConditions },
    })
  }

  static async createNotification(data: {
    title: string
    message: string
    type?: string
    targetRole?: string
    userId?: string
    link?: string
  }) {
    return prisma.notification.create({
      data: {
        title: data.title,
        message: data.message,
        type: data.type || 'INFO',
        targetRole: data.targetRole || null,
        userId: data.userId || null,
        link: data.link || null,
      },
    })
  }
}
