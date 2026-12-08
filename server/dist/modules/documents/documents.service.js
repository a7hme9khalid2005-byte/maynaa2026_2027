"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DocumentsService = void 0;
const prisma_js_1 = require("../../config/prisma.js");
const prisma_util_js_1 = require("../../utils/prisma.util.js");
class DocumentsService {
    static async uploadDocument(params) {
        let resolvedShipmentId = null;
        if (params.shipmentId) {
            const shipment = await prisma_js_1.prisma.shipment.findFirst({
                where: (0, prisma_util_js_1.isValidObjectId)(params.shipmentId)
                    ? { id: params.shipmentId }
                    : { trackingNumber: params.shipmentId },
            });
            if (!shipment) {
                const err = new Error('الشحنة غير موجودة');
                err.status = 404;
                throw err;
            }
            if (!(0, prisma_util_js_1.isAdminRole)(params.user.role) &&
                shipment.importerId !== params.user.id &&
                shipment.providerId !== params.user.id) {
                const err = new Error('غير مصرح لك بإرفاق مستندات لهذه الشحنة');
                err.status = 403;
                throw err;
            }
            resolvedShipmentId = shipment.id;
        }
        return prisma_js_1.prisma.document.create({
            data: {
                shipmentId: resolvedShipmentId,
                userId: params.user.id,
                docType: params.docType || 'COMMERCIAL_INVOICE',
                fileName: params.fileName,
                fileUrl: params.fileUrl,
                fileSize: params.fileSize,
                status: params.status || 'PENDING_REVIEW',
                refNo: params.refNo ? params.refNo.trim().slice(0, 120) : null,
                docDate: params.docDate ? params.docDate.trim().slice(0, 40) : null,
                notes: params.notes ? params.notes.trim().slice(0, 1000) : null,
            },
            include: {
                shipment: {
                    select: {
                        id: true,
                        trackingNumber: true,
                        originName: true,
                        destName: true,
                        cargoWeight: true,
                        importer: { select: { fullName: true, companyProfile: { select: { companyNameAr: true } } } },
                        provider: { select: { fullName: true, companyProfile: { select: { companyNameAr: true } } } },
                    },
                },
                user: {
                    select: {
                        fullName: true,
                        companyProfile: { select: { companyNameAr: true } },
                    },
                },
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
                        originName: true,
                        destName: true,
                        cargoWeight: true,
                        importer: { select: { fullName: true, companyProfile: { select: { companyNameAr: true } } } },
                        provider: { select: { fullName: true, companyProfile: { select: { companyNameAr: true } } } },
                    },
                },
                user: {
                    select: {
                        fullName: true,
                        companyProfile: { select: { companyNameAr: true } },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    static async getShipmentDocuments(shipmentId, user) {
        const shipment = await prisma_js_1.prisma.shipment.findFirst({
            where: (0, prisma_util_js_1.isValidObjectId)(shipmentId) ? { id: shipmentId } : { trackingNumber: shipmentId },
        });
        if (!shipment) {
            const err = new Error('الشحنة غير موجودة');
            err.status = 404;
            throw err;
        }
        if (!(0, prisma_util_js_1.isAdminRole)(user.role) && shipment.importerId !== user.id && shipment.providerId !== user.id) {
            const err = new Error('غير مصرح لك بعرض مستندات هذه الشحنة');
            err.status = 403;
            throw err;
        }
        return prisma_js_1.prisma.document.findMany({
            where: { shipmentId: shipment.id },
            orderBy: { createdAt: 'desc' },
        });
    }
    static async deleteDocument(docId, user) {
        const validDocId = (0, prisma_util_js_1.assertValidObjectId)(docId, 'معرّف المستند غير صالح');
        const doc = await prisma_js_1.prisma.document.findUnique({
            where: { id: validDocId },
            include: { shipment: true },
        });
        if (!doc) {
            const err = new Error('المستند غير موجود');
            err.status = 404;
            throw err;
        }
        const ownsDoc = (0, prisma_util_js_1.isAdminRole)(user.role) ||
            doc.userId === user.id ||
            doc.shipment?.importerId === user.id ||
            doc.shipment?.providerId === user.id;
        if (!ownsDoc) {
            const err = new Error('ليس لديك صلاحية لحذف هذا المستند');
            err.status = 403;
            throw err;
        }
        return prisma_js_1.prisma.document.delete({ where: { id: validDocId } });
    }
}
exports.DocumentsService = DocumentsService;
