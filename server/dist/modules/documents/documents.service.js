"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DocumentsService = void 0;
const prisma_js_1 = require("../../config/prisma.js");
function isAdminRole(role) {
    const normalized = (role || '').toUpperCase();
    return normalized === 'SUPER_ADMIN' || normalized === 'ADMIN';
}
class DocumentsService {
    static async uploadDocument(params) {
        if (params.shipmentId) {
            const shipment = await prisma_js_1.prisma.shipment.findUnique({ where: { id: params.shipmentId } });
            if (!shipment) {
                const err = new Error('الشحنة غير موجودة');
                err.status = 404;
                throw err;
            }
            if (!isAdminRole(params.user.role) &&
                shipment.importerId !== params.user.id &&
                shipment.providerId !== params.user.id) {
                const err = new Error('غير مصرح لك بإرفاق مستندات لهذه الشحنة');
                err.status = 403;
                throw err;
            }
        }
        return prisma_js_1.prisma.document.create({
            data: {
                shipmentId: params.shipmentId || null,
                userId: params.user.id,
                docType: params.docType || 'COMMERCIAL_INVOICE',
                fileName: params.fileName,
                fileUrl: params.fileUrl,
                fileSize: params.fileSize,
                status: params.status || 'APPROVED',
            },
        });
    }
    static async getUserDocuments(userId) {
        return prisma_js_1.prisma.document.findMany({
            where: {
                OR: [
                    { userId },
                    { shipment: { importerId: userId } },
                    { shipment: { providerId: userId } },
                ],
            },
            include: {
                shipment: {
                    select: {
                        id: true,
                        trackingNumber: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    static async getShipmentDocuments(shipmentId, user) {
        const shipment = await prisma_js_1.prisma.shipment.findUnique({ where: { id: shipmentId } });
        if (!shipment) {
            const err = new Error('الشحنة غير موجودة');
            err.status = 404;
            throw err;
        }
        if (!isAdminRole(user.role) && shipment.importerId !== user.id && shipment.providerId !== user.id) {
            const err = new Error('غير مصرح لك بعرض مستندات هذه الشحنة');
            err.status = 403;
            throw err;
        }
        return prisma_js_1.prisma.document.findMany({
            where: { shipmentId },
            orderBy: { createdAt: 'desc' },
        });
    }
    static async deleteDocument(docId, user) {
        const doc = await prisma_js_1.prisma.document.findUnique({
            where: { id: docId },
            include: { shipment: true },
        });
        if (!doc) {
            const err = new Error('المستند غير موجود');
            err.status = 404;
            throw err;
        }
        const ownsDoc = isAdminRole(user.role) ||
            doc.userId === user.id ||
            doc.shipment?.importerId === user.id ||
            doc.shipment?.providerId === user.id;
        if (!ownsDoc) {
            const err = new Error('ليس لديك صلاحية لحذف هذا المستند');
            err.status = 403;
            throw err;
        }
        return prisma_js_1.prisma.document.delete({ where: { id: docId } });
    }
}
exports.DocumentsService = DocumentsService;
