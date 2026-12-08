"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationsService = void 0;
const prisma_js_1 = require("../../config/prisma.js");
const prisma_util_js_1 = require("../../utils/prisma.util.js");
class NotificationsService {
    static async getNotifications(user) {
        const whereClause = {
            OR: [
                { userId: user.id },
                { targetRole: user.role },
            ],
        };
        if (user.role === 'SUPER_ADMIN') {
            whereClause.OR.push({ userId: null });
            whereClause.OR.push({ targetRole: null });
        }
        return prisma_js_1.prisma.notification.findMany({
            where: whereClause,
            orderBy: { createdAt: 'desc' },
            take: 50,
        });
    }
    static async assertNotificationAccess(id, user, unauthorizedMsg) {
        const validId = (0, prisma_util_js_1.assertValidObjectId)(id, 'معرّف الإشعار غير صالح');
        const notification = await prisma_js_1.prisma.notification.findUnique({ where: { id: validId } });
        if (!notification) {
            const err = new Error('الإشعار غير موجود');
            err.status = 404;
            throw err;
        }
        const role = (user.role || '').toUpperCase();
        const isAdmin = role === 'SUPER_ADMIN' || role === 'ADMIN';
        const ownsNotification = isAdmin ||
            notification.userId === user.id ||
            (notification.userId === null && notification.targetRole === role);
        if (!ownsNotification) {
            const err = new Error(unauthorizedMsg);
            err.status = 403;
            throw err;
        }
        return validId;
    }
    static async markAsRead(id, user) {
        const validId = await this.assertNotificationAccess(id, user, 'غير مصرح لك بتعديل هذا الإشعار');
        return prisma_js_1.prisma.notification.update({
            where: { id: validId },
            data: { isRead: true },
        });
    }
    static async markAllAsRead(userId, role) {
        return prisma_js_1.prisma.notification.updateMany({
            where: {
                OR: [
                    { userId },
                    { targetRole: role },
                ],
            },
            data: { isRead: true },
        });
    }
    static async deleteNotification(id, user) {
        const validId = await this.assertNotificationAccess(id, user, 'غير مصرح لك بحذف هذا الإشعار');
        return prisma_js_1.prisma.notification.delete({
            where: { id: validId },
        });
    }
    static async clearAllNotifications(user) {
        const role = (user.role || '').toUpperCase();
        const orConditions = [{ userId: user.id }];
        if (role) {
            orConditions.push({ userId: null, targetRole: role });
        }
        if (role === 'SUPER_ADMIN') {
            orConditions.push({ userId: null, targetRole: null });
        }
        return prisma_js_1.prisma.notification.deleteMany({
            where: { OR: orConditions },
        });
    }
    static async createNotification(data) {
        return prisma_js_1.prisma.notification.create({
            data: {
                title: data.title,
                message: data.message,
                type: data.type || 'INFO',
                targetRole: data.targetRole || null,
                userId: data.userId || null,
                link: data.link || null,
            },
        });
    }
}
exports.NotificationsService = NotificationsService;
