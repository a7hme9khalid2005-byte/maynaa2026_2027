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
                importer: { select: { id: true, fullName: true, phone: true, email: true } },
                provider: { select: { id: true, fullName: true, phone: true, email: true } },
                truck: { select: { id: true, fleetCode: true, plateNumber: true, lastSpeed: true, lastTemperature: true } },
                invoice: { select: { id: true, invoiceNumber: true, totalAmount: true, providerPayoutNet: true, paymentStatus: true, createdAt: true } },
                documents: true,
                review: {
                    select: { id: true, rating: true, comment: true, createdAt: true },
                },
                auditLogs: {
                    orderBy: { createdAt: 'desc' },
                    take: 25,
                },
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
                auditLogs: {
                    orderBy: { createdAt: 'desc' },
                    take: 25,
                },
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
        const allowedStatuses = [
            'PENDING_PAYMENT',
            'READY_FOR_PICKUP',
            'IN_TRANSIT',
            'CUSTOMS_HOLD',
            'DELAYED',
            'DELIVERED',
            'CANCELLED',
        ];
        const normalizedStatus = status.trim().toUpperCase();
        if (!allowedStatuses.includes(normalizedStatus)) {
            const err = new Error('حالة الشحنة المطلوبة غير صالحة');
            err.status = 400;
            throw err;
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
        const updated = await prisma_js_1.prisma.shipment.update({
            where: { id: existing.id },
            data: { status: normalizedStatus },
            include: {
                importer: { select: { id: true, fullName: true, phone: true, email: true } },
                provider: { select: { id: true, fullName: true, phone: true, email: true } },
                truck: { select: { id: true, fleetCode: true, plateNumber: true, lastSpeed: true, lastTemperature: true } },
                invoice: { select: { id: true, invoiceNumber: true, totalAmount: true, providerPayoutNet: true, paymentStatus: true, createdAt: true } },
                documents: true,
                review: { select: { id: true, rating: true, comment: true, createdAt: true } },
                auditLogs: {
                    orderBy: { createdAt: 'desc' },
                    take: 25,
                },
            },
        });
        try {
            await prisma_js_1.prisma.shipmentAuditLog.create({
                data: {
                    shipmentId: existing.id,
                    event: 'تحديث حالة الشحنة',
                    details: `تحديث الحالة من ${existing.status} إلى ${normalizedStatus}`,
                    performedBy: user.fullName || ((0, prisma_util_js_1.isAdminRole)(user.role) ? 'إدارة المنصة' : 'مزود الخدمة'),
                },
            });
        }
        catch { }
        try {
            await prisma_js_1.prisma.notification.create({
                data: {
                    userId: existing.importerId,
                    targetRole: 'IMPORTER',
                    title: 'تحديث حالة الشحنة',
                    message: `تم تحديث حالة شحنتك (${existing.trackingNumber}) إلى ${normalizedStatus}`,
                    type: 'SHIPMENT',
                    link: '/importer/shipments',
                },
            });
        }
        catch { }
        return updated;
    }
    static async adminUpdateShipment(shipmentIdOrTracking, params, user) {
        if (!(0, prisma_util_js_1.isAdminRole)(user.role)) {
            const err = new Error('غير مصرح لك بتعديل الشحنة إدارياً');
            err.status = 403;
            throw err;
        }
        const orConditions = [{ trackingNumber: shipmentIdOrTracking }];
        if ((0, prisma_util_js_1.isValidObjectId)(shipmentIdOrTracking)) {
            orConditions.unshift({ id: shipmentIdOrTracking });
        }
        const existing = await prisma_js_1.prisma.shipment.findFirst({
            where: { OR: orConditions },
        });
        if (!existing) {
            const err = new Error('الشحنة غير موجودة');
            err.status = 404;
            throw err;
        }
        const allowedStatuses = [
            'PENDING_PAYMENT',
            'READY_FOR_PICKUP',
            'IN_TRANSIT',
            'CUSTOMS_HOLD',
            'DELAYED',
            'DELIVERED',
            'CANCELLED',
        ];
        const data = {};
        const changeSummaries = [];
        if (params.status !== undefined) {
            const normalizedStatus = String(params.status).trim().toUpperCase();
            if (!allowedStatuses.includes(normalizedStatus)) {
                const err = new Error('حالة الشحنة المطلوبة غير صالحة');
                err.status = 400;
                throw err;
            }
            data.status = normalizedStatus;
            if (normalizedStatus !== existing.status) {
                changeSummaries.push(`الحالة: ${normalizedStatus}`);
            }
        }
        if (params.route && typeof params.route === 'string' && params.route.includes('-')) {
            const parts = params.route.split('-').map((p) => p.trim()).filter(Boolean);
            if (parts.length >= 2) {
                data.originName = parts[0].slice(0, 120);
                data.destName = parts.slice(1).join(' - ').slice(0, 120);
                changeSummaries.push(`المسار: ${data.originName} - ${data.destName}`);
            }
        }
        else {
            if (typeof params.originName === 'string' && params.originName.trim()) {
                data.originName = params.originName.trim().slice(0, 120);
            }
            if (typeof params.destName === 'string' && params.destName.trim()) {
                data.destName = params.destName.trim().slice(0, 120);
            }
        }
        if (typeof params.assignedCarrier === 'string' && params.assignedCarrier.trim()) {
            const carrier = params.assignedCarrier.trim().slice(0, 120);
            data.assignedCarrier = carrier;
            if (carrier !== existing.assignedCarrier) {
                changeSummaries.push(`الناقل: ${carrier}`);
            }
        }
        if (typeof params.adminNotes === 'string') {
            const note = params.adminNotes.trim().slice(0, 500);
            data.adminNotes = note || null;
            if (note) {
                changeSummaries.push(`ملاحظة: ${note}`);
            }
        }
        const updated = await prisma_js_1.prisma.shipment.update({
            where: { id: existing.id },
            data,
        });
        const auditDetails = changeSummaries.length > 0
            ? `تعديل الشحنة (${existing.trackingNumber}): ${changeSummaries.join(' | ')}`
            : `تحديث إداري للشحنة (${existing.trackingNumber})`;
        await prisma_js_1.prisma.shipmentAuditLog.create({
            data: {
                shipmentId: existing.id,
                event: 'تعديل يدوي إداري',
                details: auditDetails,
                performedBy: user.fullName || 'إدارة المنصة',
            },
        });
        try {
            await prisma_js_1.prisma.activityLog.create({
                data: {
                    userId: user.id,
                    action: 'ADMIN_UPDATE_SHIPMENT',
                    details: auditDetails,
                },
            });
        }
        catch { }
        return prisma_js_1.prisma.shipment.findUnique({
            where: { id: updated.id },
            include: {
                importer: { select: { id: true, fullName: true, phone: true, email: true } },
                provider: { select: { id: true, fullName: true, phone: true, email: true } },
                truck: { select: { id: true, fleetCode: true, plateNumber: true, lastSpeed: true, lastTemperature: true } },
                invoice: { select: { id: true, invoiceNumber: true, totalAmount: true, providerPayoutNet: true, paymentStatus: true, createdAt: true } },
                documents: true,
                auditLogs: {
                    orderBy: { createdAt: 'desc' },
                    take: 25,
                },
            },
        });
    }
}
exports.ShipmentsService = ShipmentsService;
