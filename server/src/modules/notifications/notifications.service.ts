import { prisma } from '../../config/prisma.js'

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

  static async markAsRead(id: string) {
    return prisma.notification.update({
      where: { id },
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
