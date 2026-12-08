"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DocumentsController = void 0;
const documents_service_js_1 = require("./documents.service.js");
const response_util_js_1 = require("../../utils/response.util.js");
const prisma_util_js_1 = require("../../utils/prisma.util.js");
class DocumentsController {
    static async uploadDocument(req, res) {
        try {
            const { shipmentId, docType, status, fileName: rawTitle, refNo, docDate, notes } = req.body;
            if (!req.user)
                return (0, response_util_js_1.sendError)(res, 'يجب تسجيل الدخول', 401);
            if (!req.file) {
                return (0, response_util_js_1.sendError)(res, 'يرجى إرفاق ملف المستند أولاً', 400);
            }
            const fileUrl = `/api/v1/uploads/${req.file.filename}`;
            const fileName = typeof rawTitle === 'string' && rawTitle.trim().length > 0
                ? rawTitle.trim().slice(0, 180)
                : req.file.originalname;
            const fileSize = req.file.size;
            const safeStatus = (0, prisma_util_js_1.isAdminRole)(req.user.role) && status ? String(status) : 'PENDING_REVIEW';
            const doc = await documents_service_js_1.DocumentsService.uploadDocument({
                shipmentId: shipmentId || undefined,
                user: req.user,
                docType: docType || 'COMMERCIAL_INVOICE',
                fileName,
                fileUrl,
                fileSize,
                status: safeStatus,
                refNo: typeof refNo === 'string' ? refNo : undefined,
                docDate: typeof docDate === 'string' ? docDate : undefined,
                notes: typeof notes === 'string' ? notes : undefined,
            });
            return (0, response_util_js_1.sendSuccess)(res, doc, 'تم حفظ المستند بنجاح', 201);
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر تنفيذ عملية المستند', 400);
        }
    }
    static async getMyDocuments(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId)
                return (0, response_util_js_1.sendError)(res, 'يجب تسجيل الدخول', 401);
            const docs = await documents_service_js_1.DocumentsService.getUserDocuments(userId);
            return (0, response_util_js_1.sendSuccess)(res, docs, 'تم جلب المستندات بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر تنفيذ عملية المستند', 400);
        }
    }
    static async getShipmentDocuments(req, res) {
        try {
            if (!req.user)
                return (0, response_util_js_1.sendError)(res, 'يجب تسجيل الدخول', 401);
            const { shipmentId } = req.params;
            const docs = await documents_service_js_1.DocumentsService.getShipmentDocuments(shipmentId, req.user);
            return (0, response_util_js_1.sendSuccess)(res, docs, 'تم استرجاع مستندات الشحنة');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر تنفيذ عملية المستند', 400);
        }
    }
    static async deleteDocument(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId)
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            const { id } = req.params;
            await documents_service_js_1.DocumentsService.deleteDocument(id, req.user);
            return (0, response_util_js_1.sendSuccess)(res, null, 'تم حذف المستند بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر تنفيذ عملية المستند', 400);
        }
    }
}
exports.DocumentsController = DocumentsController;
