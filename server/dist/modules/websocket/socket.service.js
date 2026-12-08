"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SocketService = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_js_1 = require("../../config/env.js");
const logger_util_js_1 = require("../../utils/logger.util.js");
class SocketService {
    static io = null;
    static init(io) {
        this.io = io;
        // فرض التحقق من توكن JWT عند فتح اتصال WebSocket
        this.io.use((socket, next) => {
            try {
                const authToken = socket.handshake.auth?.token;
                const headerToken = socket.handshake.headers?.authorization;
                const rawToken = authToken ||
                    (typeof headerToken === 'string' && headerToken.startsWith('Bearer ')
                        ? headerToken.slice(7)
                        : '');
                if (!rawToken) {
                    return next(new Error('غير مصرح: يلزم توكن مصادقة صالح'));
                }
                const decoded = jsonwebtoken_1.default.verify(rawToken, env_js_1.ENV.JWT_ACCESS_SECRET);
                socket.data.user = decoded;
                return next();
            }
            catch {
                return next(new Error('جلسة WebSocket غير صالحة أو منتهية'));
            }
        });
        this.io.on('connection', (socket) => {
            const user = socket.data.user;
            if (user?.id) {
                const role = (user.role || '').toUpperCase();
                socket.join(`user:${user.id}`);
                if (role) {
                    socket.join(`role:${role}`);
                }
            }
            logger_util_js_1.logger.info(`🔌 عميل مصادق متصل بالـ WebSocket: ${socket.id}`);
            socket.on('disconnect', () => {
                logger_util_js_1.logger.info(`🔌 انقطع اتصال العميل: ${socket.id}`);
            });
        });
    }
    // بث إحداثيات الشاحنة لغرف الإدارة والمزود المعني فقط
    static broadcastLocation(data) {
        if (!this.io)
            return;
        const payload = { ...data, timestamp: new Date().toISOString() };
        let target = this.io.to('role:SUPER_ADMIN').to('role:ADMIN');
        if (data.providerId) {
            target = target.to(`user:${data.providerId}`);
        }
        target.emit('truck:location_updated', payload);
    }
    // بث تنبيه طارئ فوري للإدارة والمزود المعني
    static broadcastEmergencyAlert(alert) {
        if (!this.io)
            return;
        const payload = { ...alert, timestamp: new Date().toISOString() };
        let target = this.io.to('role:SUPER_ADMIN').to('role:ADMIN');
        if (alert.providerId) {
            target = target.to(`user:${alert.providerId}`);
        }
        target.emit('alert:emergency', payload);
    }
    // بث إشعار الدفع والحوالات لغرف الإدارة والأطراف المعنية
    static broadcastPaymentApproved(invoiceId, shipmentId, recipientUserIds = []) {
        if (!this.io)
            return;
        const payload = { invoiceId, shipmentId, timestamp: new Date().toISOString() };
        let target = this.io.to('role:SUPER_ADMIN').to('role:ADMIN');
        for (const uid of recipientUserIds) {
            if (uid)
                target = target.to(`user:${uid}`);
        }
        target.emit('payment:approved', payload);
    }
    // بث تحديثات مراحل تدقيق الحوالة البنكية لغرف الإدارة والأطراف المعنية
    static broadcastTransferAuditEvent(transferId, eventType, recipientUserIds = [], meta) {
        if (!this.io)
            return;
        const payload = {
            transferId,
            eventType,
            ...(meta?.invoiceId ? { invoiceId: meta.invoiceId } : {}),
            ...(meta?.shipmentId ? { shipmentId: meta.shipmentId } : {}),
            timestamp: new Date().toISOString(),
        };
        let target = this.io.to('role:SUPER_ADMIN').to('role:ADMIN');
        for (const uid of recipientUserIds) {
            if (uid)
                target = target.to(`user:${uid}`);
        }
        target.emit('transfer:status_updated', payload);
    }
}
exports.SocketService = SocketService;
