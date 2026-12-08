"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FleetService = void 0;
const prisma_js_1 = require("../../config/prisma.js");
const prisma_util_js_1 = require("../../utils/prisma.util.js");
const socket_service_js_1 = require("../websocket/socket.service.js");
class FleetService {
    // 1. استرجاع قائمة الشاحنات مع الإحداثيات المباشرة للخريطة
    static async getTrucks(user, filters) {
        const where = {
            status: filters?.status ? filters.status : undefined,
            truckType: filters?.truckType ? filters.truckType : undefined,
        };
        const role = (user.role || '').toUpperCase();
        if (!(0, prisma_util_js_1.isAdminRole)(role)) {
            if (role === 'DRIVER') {
                where.driverId = user.id;
            }
            else if (role === 'IMPORTER') {
                where.shipments = { some: { importerId: user.id } };
            }
            else {
                where.providerId = user.id;
            }
        }
        return prisma_js_1.prisma.truck.findMany({
            where,
            include: {
                driver: {
                    select: { id: true, fullName: true, phone: true },
                },
                provider: {
                    select: { id: true, fullName: true },
                },
                shipments: {
                    where: role === 'IMPORTER' ? { importerId: user.id } : undefined,
                    select: { id: true, trackingNumber: true },
                    take: 3,
                },
                alerts: {
                    where: { isResolved: false },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    // 2. تحديث الإحداثيات اللحظية للشاحنة بعد التحقق من الملكية
    static async updateTelemetry(params, user) {
        const validTruckId = (0, prisma_util_js_1.assertValidObjectId)(params.truckId, 'معرّف الشاحنة غير صالح');
        const existing = await prisma_js_1.prisma.truck.findUnique({ where: { id: validTruckId } });
        if (!existing) {
            const err = new Error('الشاحنة غير موجودة');
            err.status = 404;
            throw err;
        }
        if (!(0, prisma_util_js_1.isAdminRole)(user.role) && existing.providerId !== user.id && existing.driverId !== user.id) {
            const err = new Error('غير مصرح لك بتحديث بيانات هذه الشاحنة');
            err.status = 403;
            throw err;
        }
        const truck = await prisma_js_1.prisma.truck.update({
            where: { id: validTruckId },
            data: {
                lastLatitude: params.latitude,
                lastLongitude: params.longitude,
                lastSpeed: params.speed,
                lastTemperature: params.temperature,
                lastTelemetryAt: new Date(),
            },
        });
        // فحص الحرارة التلقائي (إذا كانت مبردة وتجاوزت 4 درجات مئوية مثلاً)
        if (params.temperature !== undefined && params.temperature > 4.0) {
            const alert = await prisma_js_1.prisma.fleetAlert.create({
                data: {
                    truckId: validTruckId,
                    alertType: 'HIGH_TEMP',
                    severity: 'HIGH',
                    title: 'ارتفاع حرارة الشاحنة المبردة',
                    description: `تجاوزت درجة الحرارة الحد المسموح: ${params.temperature}°C`,
                    latitude: params.latitude,
                    longitude: params.longitude,
                },
            });
            socket_service_js_1.SocketService.broadcastEmergencyAlert({
                alertId: alert.id,
                truckId: alert.truckId,
                alertType: alert.alertType,
                severity: alert.severity,
                title: alert.title,
                description: alert.description,
                latitude: alert.latitude,
                longitude: alert.longitude,
                providerId: truck.providerId,
            });
        }
        return truck;
    }
    // 3. استرجاع تنبيهات الطوارئ (النشطة أو الكاملة) حسب الصلاحية
    static async getActiveAlerts(user, includeResolved = false) {
        const where = includeResolved ? {} : { isResolved: false };
        if (!(0, prisma_util_js_1.isAdminRole)(user.role)) {
            where.truck = user.role === 'DRIVER' ? { driverId: user.id } : { providerId: user.id };
        }
        return prisma_js_1.prisma.fleetAlert.findMany({
            where,
            include: {
                truck: {
                    select: {
                        id: true,
                        fleetCode: true,
                        plateNumber: true,
                        currentCity: true,
                        lastLatitude: true,
                        lastLongitude: true,
                        driver: {
                            select: {
                                fullName: true,
                                phone: true,
                            },
                        },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    // 4. إغلاق أو معالجة التنبيه
    static async resolveAlert(alertId) {
        const validAlertId = (0, prisma_util_js_1.assertValidObjectId)(alertId, 'معرّف التنبيه غير صالح');
        return prisma_js_1.prisma.fleetAlert.update({
            where: { id: validAlertId },
            data: {
                isResolved: true,
                resolvedAt: new Date(),
            },
        });
    }
    // 5. إعادة فتح التنبيه بعد حله
    static async reopenAlert(alertId) {
        const validAlertId = (0, prisma_util_js_1.assertValidObjectId)(alertId, 'معرّف التنبيه غير صالح');
        return prisma_js_1.prisma.fleetAlert.update({
            where: { id: validAlertId },
            data: {
                isResolved: false,
                resolvedAt: null,
            },
        });
    }
}
exports.FleetService = FleetService;
