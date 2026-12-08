"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationsController = void 0;
const notifications_service_js_1 = require("./notifications.service.js");
const response_util_js_1 = require("../../utils/response.util.js");
class NotificationsController {
    static async getMyNotifications(req, res) {
        try {
            if (!req.user?.id) {
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            }
            const notifications = await notifications_service_js_1.NotificationsService.getNotifications(req.user);
            return (0, response_util_js_1.sendSuccess)(res, notifications, 'تم استرجاع الإشعارات بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة الإشعار', 400);
        }
    }
    static async markAsRead(req, res) {
        try {
            if (!req.user?.id) {
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            }
            const { id } = req.params;
            const updated = await notifications_service_js_1.NotificationsService.markAsRead(id, req.user);
            return (0, response_util_js_1.sendSuccess)(res, updated, 'تم تحديث حالة الإشعار');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة الإشعار', 400);
        }
    }
    static async markAllAsRead(req, res) {
        try {
            if (!req.user?.id) {
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            }
            await notifications_service_js_1.NotificationsService.markAllAsRead(req.user.id, req.user.role);
            return (0, response_util_js_1.sendSuccess)(res, null, 'تم تحديد كافة الإشعارات كمقروءة');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة الإشعار', 400);
        }
    }
    static async deleteNotification(req, res) {
        try {
            if (!req.user?.id) {
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            }
            const { id } = req.params;
            const deleted = await notifications_service_js_1.NotificationsService.deleteNotification(id, req.user);
            return (0, response_util_js_1.sendSuccess)(res, deleted, 'تم حذف الإشعار بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة الإشعار', 400);
        }
    }
    static async clearAllNotifications(req, res) {
        try {
            if (!req.user?.id) {
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            }
            const result = await notifications_service_js_1.NotificationsService.clearAllNotifications(req.user);
            return (0, response_util_js_1.sendSuccess)(res, result, 'تم مسح كافة الإشعارات بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة الإشعار', 400);
        }
    }
}
exports.NotificationsController = NotificationsController;
