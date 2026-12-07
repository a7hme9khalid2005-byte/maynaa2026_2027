import { Response } from 'express'
import { DocumentsService } from './documents.service.js'
import { sendSuccess, sendError } from '../../utils/response.util.js'
import { isAdminRole } from '../../utils/prisma.util.js'
import { AuthRequest } from '../../middlewares/auth.middleware.js'

export class DocumentsController {
  static async uploadDocument(req: AuthRequest, res: Response) {
    try {
      const { shipmentId, docType, status } = req.body
      if (!req.user) return sendError(res, 'يجب تسجيل الدخول', 401)

      let fileUrl = ''
      let fileName = 'مستند_رسمي.pdf'
      let fileSize = 0

      if (req.file) {
        fileUrl = `/api/v1/uploads/${req.file.filename}`
        fileName = req.file.originalname
        fileSize = req.file.size
      } else if (req.body.fileName) {
        fileName = String(req.body.fileName).slice(0, 180)
        const requestedUrl = String(req.body.fileUrl || '')
        fileUrl = requestedUrl.startsWith('/api/v1/uploads/') || requestedUrl.startsWith('/uploads/') ? requestedUrl : ''
      }
      if (!fileUrl) {
        return sendError(res, 'يرجى إرفاق ملف المستند أولاً', 400)
      }

      const safeStatus = isAdminRole(req.user.role) && status ? String(status) : 'PENDING_REVIEW'

      const doc = await DocumentsService.uploadDocument({
        shipmentId: shipmentId || undefined,
        user: req.user,
        docType: docType || 'COMMERCIAL_INVOICE',
        fileName,
        fileUrl,
        fileSize,
        status: safeStatus,
      })

      return sendSuccess(res, doc, 'تم حفظ المستند بنجاح', 201)
    } catch (err: any) {
      return sendError(res, err.message, err.status || 400)
    }
  }

  static async getMyDocuments(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id
      if (!userId) return sendError(res, 'يجب تسجيل الدخول', 401)
      const docs = await DocumentsService.getUserDocuments(userId)
      return sendSuccess(res, docs, 'تم جلب المستندات بنجاح')
    } catch (err: any) {
      return sendError(res, err.message, err.status || 400)
    }
  }

  static async getShipmentDocuments(req: AuthRequest, res: Response) {
    try {
      if (!req.user) return sendError(res, 'يجب تسجيل الدخول', 401)
      const { shipmentId } = req.params
      const docs = await DocumentsService.getShipmentDocuments(shipmentId, req.user)
      return sendSuccess(res, docs, 'تم استرجاع مستندات الشحنة')
    } catch (err: any) {
      return sendError(res, err.message, err.status || 400)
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
      return sendError(res, err.message, err.status || 400)
    }
  }
}
