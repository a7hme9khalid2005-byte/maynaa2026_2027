import { Response } from 'express'
import { DocumentsService } from './documents.service.js'
import { sendSuccess, sendError, handleControllerError } from '../../utils/response.util.js'
import { isAdminRole } from '../../utils/prisma.util.js'
import { AuthRequest } from '../../middlewares/auth.middleware.js'

export class DocumentsController {
  static async uploadDocument(req: AuthRequest, res: Response) {
    try {
      const { shipmentId, docType, status, fileName: rawTitle, refNo, docDate, notes } = req.body
      if (!req.user) return sendError(res, 'يجب تسجيل الدخول', 401)

      if (!req.file) {
        return sendError(res, 'يرجى إرفاق ملف المستند أولاً', 400)
      }

      const fileUrl = `/api/v1/uploads/${req.file.filename}`
      const fileName =
        typeof rawTitle === 'string' && rawTitle.trim().length > 0
          ? rawTitle.trim().slice(0, 180)
          : req.file.originalname
      const fileSize = req.file.size

      const safeStatus = isAdminRole(req.user.role) && status ? String(status) : 'PENDING_REVIEW'

      const doc = await DocumentsService.uploadDocument({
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
      })

      return sendSuccess(res, doc, 'تم حفظ المستند بنجاح', 201)
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر تنفيذ عملية المستند', 400)
    }
  }

  static async getMyDocuments(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id
      if (!userId) return sendError(res, 'يجب تسجيل الدخول', 401)
      const docs = await DocumentsService.getUserDocuments(userId)
      return sendSuccess(res, docs, 'تم جلب المستندات بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر تنفيذ عملية المستند', 400)
    }
  }

  static async getShipmentDocuments(req: AuthRequest, res: Response) {
    try {
      if (!req.user) return sendError(res, 'يجب تسجيل الدخول', 401)
      const { shipmentId } = req.params
      const docs = await DocumentsService.getShipmentDocuments(shipmentId, req.user)
      return sendSuccess(res, docs, 'تم استرجاع مستندات الشحنة')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر تنفيذ عملية المستند', 400)
    }
  }

  static async deleteDocument(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id
      if (!userId) return sendError(res, 'غير مصرح', 401)
      const { id } = req.params
      await DocumentsService.deleteDocument(id, req.user!)
      return sendSuccess(res, null, 'تم حذف المستند بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر تنفيذ عملية المستند', 400)
    }
  }
}
