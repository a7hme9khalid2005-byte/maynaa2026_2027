import { Request, Response } from 'express'
import { FinanceService } from './finance.service.js'
import { sendSuccess, sendError, handleControllerError } from '../../utils/response.util.js'
import { AuthRequest } from '../../middlewares/auth.middleware.js'
import { SocketService } from '../websocket/socket.service.js'

export class FinanceController {
  // 1. فحص حالة الفترة التجريبية (3 أيام مجانية) ونسبة العمولة
  static async getUserTrialStatus(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return sendError(res, 'يجب تسجيل الدخول', 401)
      }
      const trial = await FinanceService.getUserTrialStatus(req.user.id)
      return sendSuccess(res, trial, 'تم جلب حالة الفترة التجريبية ونسبة العمولة بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إتمام العملية المالية', 400)
    }
  }

  // استرجاع سجل الحوالات البنكية للمستورد الحالي
  static async getMyTransfers(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return sendError(res, 'يجب تسجيل الدخول', 401)
      }
      const transfers = await FinanceService.getImporterTransfers(req.user.id)
      return sendSuccess(res, transfers, 'تم جلب سجل الحوالات البنكية بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إتمام العملية المالية', 400)
    }
  }

  // 2. استرجاع بيانات الحساب البنكي لمزود الخدمة الخاص بالشحنة
  static async getProviderBankDetails(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return sendError(res, 'يجب تسجيل الدخول', 401)
      }
      const { shipmentId } = req.params
      const details = await FinanceService.getProviderBankDetails(shipmentId, req.user)
      return sendSuccess(res, details, 'تم استرجاع الحساب البنكي لمزود الخدمة بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر استرجاع الحساب البنكي لمزود الخدمة', 400)
    }
  }

  // 3. رفع المستورد للإشعار الموجه لتدقيق الأدمن أولاً
  static async submitTransferToAdmin(req: AuthRequest, res: Response) {
    try {
      const {
        invoiceId,
        currency,
        subtotalAmount,
        senderBankName,
        senderAccountName,
        transferRefNumber,
        transferAmount,
        transferDate,
      } = req.body

      if (!req.file) {
        return sendError(res, 'يرجى إرفاق صورة أو ملف إشعار التحويل البنكي', 400)
      }
      const receiptFileUrl = `/api/v1/uploads/${req.file.filename}`

      if (!req.user) {
        return sendError(res, 'يجب تسجيل الدخول', 401)
      }

      let parsedSubtotal: number | undefined
      if (subtotalAmount !== undefined && subtotalAmount !== null && String(subtotalAmount).trim() !== '') {
        parsedSubtotal = Number(subtotalAmount)
        if (!Number.isFinite(parsedSubtotal) || parsedSubtotal <= 0) {
          return sendError(res, 'قيمة المبلغ الأساسي غير صالحة', 400)
        }
      }

      let parsedTransferAmount: number | undefined
      if (transferAmount !== undefined && transferAmount !== null && String(transferAmount).trim() !== '') {
        parsedTransferAmount = Number(transferAmount)
        if (!Number.isFinite(parsedTransferAmount) || parsedTransferAmount <= 0) {
          return sendError(res, 'قيمة مبلغ الحوالة غير صالحة', 400)
        }
      }

      const parsedTransferDate =
        transferDate !== undefined && transferDate !== null && String(transferDate).trim() !== ''
          ? new Date(String(transferDate))
          : new Date()
      if (Number.isNaN(parsedTransferDate.getTime())) {
        return sendError(res, 'تاريخ التحويل غير صالح', 400)
      }

      const result = await FinanceService.submitTransferToAdmin({
        invoiceId,
        payerId: req.user.id,
        currency: currency || 'USD',
        subtotalAmount: parsedSubtotal,
        senderBankName,
        senderAccountName,
        transferRefNumber,
        transferAmount: parsedTransferAmount,
        transferDate: parsedTransferDate,
        receiptFileUrl,
      })

      // إشعار الأدمن والمستورد عبر Socket.io بوصول إشعار تحويل جديد للتدقيق
      SocketService.broadcastTransferAuditEvent(
        result.transfer.id,
        'NEW_TRANSFER_SUBMITTED_TO_ADMIN',
        [result.transfer.payerId].filter(Boolean),
        {
          invoiceId: result.transfer.invoiceId,
          shipmentId: result.shipmentId,
        }
      )

      return sendSuccess(
        res,
        result,
        'تم إرسال إشعار التحويل البنكي إلى الإدارة بنجاح للتدقيق قبل اعتماده لمزود الخدمة',
        201
      )
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إتمام العملية المالية', 400)
    }
  }

  // 4. استرجاع الحوالات المعلقة لتدقيق الأدمن
  static async getAdminPendingTransfers(_req: AuthRequest, res: Response) {
    try {
      const transfers = await FinanceService.getAdminPendingTransfers()
      return sendSuccess(res, transfers, 'تم استرجاع الحوالات المعلقة لتدقيق الإدارة')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إتمام العملية المالية', 400)
    }
  }

  // 5. موافقة الأدمن على الإشعار وتمريره لمزود الخدمة
  static async approveTransferByAdmin(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params
      const { notes } = req.body
      const adminId = req.user!.id
      const result = await FinanceService.approveTransferByAdmin(id, adminId, notes)

      // إشعار المزود والمستورد عبر Socket.io بوصول إشعار مدقق من الإدارة
      SocketService.broadcastTransferAuditEvent(
        result.transfer.id,
        'TRANSFER_APPROVED_BY_ADMIN',
        [result.transfer.payerId, result.transfer.recipientProviderId].filter(
          (uid): uid is string => Boolean(uid)
        ),
        {
          invoiceId: result.transfer.invoiceId,
          shipmentId: result.shipmentId,
        }
      )

      return sendSuccess(res, result, result.message)
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إتمام العملية المالية', 400)
    }
  }

  // 6. رفض الأدمن للإشعار
  static async rejectTransferByAdmin(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params
      const { reason } = req.body
      const adminId = req.user!.id
      const result = await FinanceService.rejectTransferByAdmin(
        id,
        adminId,
        reason || 'الإشعار غير واضح أو لم يتم تضمين العمولة المطلوبة'
      )
      return sendSuccess(res, result, result.message)
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إتمام العملية المالية', 400)
    }
  }

  // 7. استرجاع الحوالات المعلقة لمزود الخدمة (فقط المعتمدة من الأدمن)
  static async getProviderPendingTransfers(req: AuthRequest, res: Response) {
    try {
      const providerId = req.user!.id
      const transfers = await FinanceService.getProviderPendingTransfers(providerId)
      return sendSuccess(res, transfers, 'تم استرجاع الحوالات المعتمدة إدارياً بانتظار تأكيدك')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إتمام العملية المالية', 400)
    }
  }

  // 7.1 استرجاع كافة الحوالات الواردة لمزود الخدمة (سجل مالي كامل)
  static async getProviderAllTransfers(req: AuthRequest, res: Response) {
    try {
      const providerId = req.user!.id
      const transfers = await FinanceService.getProviderAllTransfers(providerId)
      return sendSuccess(res, transfers, 'تم استرجاع سجل الحوالات البنكية للمزود بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر استرجاع سجل الحوالات', 400)
    }
  }

  // 8. تأكيد واعتماد المزود للحوالة في حسابه البنكي ⬅️ تفعيل الشحنة
  static async confirmTransferByProvider(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params
      const providerId = req.user!.id
      const result = await FinanceService.confirmTransferByProvider(id, providerId)

      // بث إشعار WebSocket باعتماد الدفع وتفعيل الشحنة للأطراف المعنية
      SocketService.broadcastPaymentApproved(
        result.invoiceId,
        result.shipmentId,
        [result.payerId, result.recipientProviderId].filter(
          (uid): uid is string => Boolean(uid)
        )
      )

      return sendSuccess(res, result, 'تم تأكيد استلام الحوالة في الحساب البنكي وتفعيل الشحنة بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إتمام العملية المالية', 400)
    }
  }

  // 9. رفض المزود للإشعار لعدم وصول الحوالة
  static async rejectTransferByProvider(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params
      const { reason } = req.body
      const providerId = req.user!.id
      const result = await FinanceService.rejectTransferByProvider(
        id,
        providerId,
        reason || 'الحوالة لم تظهر في حسابنا البنكي الفعلي'
      )
      return sendSuccess(res, result, 'تم تسجيل الرفض وإشعار الإدارة والمستورد')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إتمام العملية المالية', 400)
    }
  }

  // 10. استرجاع الحسابات البنكية للمنصة
  static async getPlatformBankAccounts(_req: Request, res: Response) {
    try {
      const accounts = await FinanceService.getPlatformBankAccounts()
      return sendSuccess(res, accounts, 'تم استرجاع الحسابات البنكية المعتمدة')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إتمام العملية المالية', 400)
    }
  }

  // 11. استرجاع كافة الحوالات للأدمن
  static async getAllDirectTransfers(_req: AuthRequest, res: Response) {
    try {
      const transfers = await FinanceService.getAllDirectTransfers()
      return sendSuccess(res, transfers, 'تم استرجاع كافة الحوالات')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إتمام العملية المالية', 400)
    }
  }

  // 12. استرجاع سجل التدقيق والمعاملات المالية الحقيقية للأدمن
  static async getFinancialAuditLog(req: AuthRequest, res: Response) {
    try {
      const limitParam = Number.parseInt(String(req.query.limit ?? ''), 10)
      const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 100) : 30
      const auditLog = await FinanceService.getFinancialAuditLog(limit)
      return sendSuccess(res, auditLog, 'تم استرجاع سجل المعاملات المالية بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إتمام العملية المالية', 400)
    }
  }
}
