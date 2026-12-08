"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShipmentsService = void 0;
const prisma_js_1 = require("../../config/prisma.js");
const prisma_util_js_1 = require("../../utils/prisma.util.js");
class ShipmentsService {
    static async getShipments(user, filters) {
        const where = {};
        if (user.role === 'IMPORTER') {
            where.importerId = user.id;
        }
        else if (user.role === 'PROVIDER') {
            where.providerId = user.id;
        }
        else if (user.role === 'DRIVER') {
            where.truck = { driverId: user.id };
        }
        else if (!(0, prisma_util_js_1.isAdminRole)(user.role)) {
            return [];
        }
        if (filters?.status) {
            where.status = filters.status;
        }
        return prisma_js_1.prisma.shipment.findMany({
            where,
            include: {
                importer: { select: { id: true, fullName: true, phone: true } },
                provider: { select: { id: true, fullName: true, phone: true } },
                truck: { select: { id: true, fleetCode: true, plateNumber: true, lastSpeed: true, lastTemperature: true } },
                invoice: { select: { id: true, invoiceNumber: true, totalAmount: true, providerPayoutNet: true, paymentStatus: true, createdAt: true } },
                documents: true,
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    static async getShipmentById(id, user) {
        const validId = (0, prisma_util_js_1.assertValidObjectId)(id, 'معرّف الشحنة غير صالح');
        const shipment = await prisma_js_1.prisma.shipment.findUnique({
            where: { id: validId },
            include: {
                importer: { select: { id: true, fullName: true, phone: true, email: true } },
                provider: { select: { id: true, fullName: true, phone: true, email: true } },
                truck: true,
                invoice: {
                    include: {
                        transfers: {
                            include: { platformBank: true },
                        },
                    },
                },
                documents: true,
            },
        });
        if (!shipment) {
            const err = new Error('الشحنة غير موجودة');
            err.status = 404;
            throw err;
        }
        const isAssignedDriver = user.role === 'DRIVER' && shipment.truck?.driverId === user.id;
        if (!(0, prisma_util_js_1.isAdminRole)(user.role) && shipment.importerId !== user.id && shipment.providerId !== user.id && !isAssignedDriver) {
            const err = new Error('غير مصرح لك بالوصول إلى بيانات هذه الشحنة');
            err.status = 403;
            throw err;
        }
        return shipment;
    }
    static async updateStatus(shipmentIdOrTracking, status, user) {
        if (!status || typeof status !== 'string') {
            throw new Error('يرجى تحديد حالة الشحنة المطلوبة');
        }
        const orConditions = [{ trackingNumber: shipmentIdOrTracking }];
        if ((0, prisma_util_js_1.isValidObjectId)(shipmentIdOrTracking)) {
            orConditions.unshift({ id: shipmentIdOrTracking });
        }
        const existing = await prisma_js_1.prisma.shipment.findFirst({
            where: {
                OR: orConditions,
            },
        });
        if (!existing) {
            const err = new Error('الشحنة غير موجودة');
            err.status = 404;
            throw err;
        }
        if (!(0, prisma_util_js_1.isAdminRole)(user.role) && existing.providerId !== user.id) {
            const err = new Error('غير مصرح لك بتحديث حالة هذه الشحنة');
            err.status = 403;
            throw err;
        }
        return prisma_js_1.prisma.shipment.update({
            where: { id: existing.id },
            data: { status },
        });
    }
}
exports.ShipmentsService = ShipmentsService;
