import { Request, Response } from 'express'
import { AdminService } from './admin.service.js'
import { sendSuccess, sendError, handleControllerError } from '../../utils/response.util.js'

function parseBoundedLimit(raw: unknown, fallback: number, min = 1, max = 100): number {
  const parsed = Number.parseInt(String(raw ?? ''), 10)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(Math.max(parsed, min), max)
}

export class AdminController {
  static async getKPIs(_req: Request, res: Response) {
    try {
      const kpis = await AdminService.getDashboardKPIs()
      return sendSuccess(res, kpis, 'تم استرجاع إحصائيات لوحة التحكم')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر استرجاع إحصائيات لوحة التحكم', 400)
    }
  }

  static async getConfig(_req: Request, res: Response) {
    try {
      const config = await AdminService.getPlatformConfig()
      return sendSuccess(res, config, 'تم استرجاع إعدادات المنصة')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر استرجاع إعدادات المنصة', 400)
    }
  }

  static async updateCommissions(req: Request, res: Response) {
    try {
      const sea = Number(req.body?.commissionSea)
      const air = Number(req.body?.commissionAir)
      const land = Number(req.body?.commissionLand)
      const custom = Number(req.body?.commissionCustom)
      if (![sea, air, land, custom].every((v) => Number.isFinite(v) && v >= 0 && v <= 100)) {
        return sendError(res, 'يرجى إدخال نسب عمولة صالحة بين 0 و 100', 400)
      }
      const updated = await AdminService.updateCommissions({
        commissionSea: sea,
        commissionAir: air,
        commissionLand: land,
        commissionCustom: custom,
      })
      return sendSuccess(res, updated, 'تم تحديث نسب العمولات بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر تحديث نسب العمولات', 400)
    }
  }

  static async updatePolicy(req: Request, res: Response) {
    try {
      const {
        termsText,
        privacyText,
        faqsText,
        faqs,
        emailGatewayEnabled,
        emailGatewayAddress,
        smsGatewayEnabled,
        smsGatewaySender,
        webhookEnabled,
        webhookUrl,
      } = req.body

      let normalizedFaqs: string | undefined
      if (faqs !== undefined) {
        if (Array.isArray(faqs)) {
          normalizedFaqs = JSON.stringify(faqs)
        } else if (typeof faqs === 'string') {
          try {
            const parsed = JSON.parse(faqs)
            if (!Array.isArray(parsed)) {
              return sendError(res, 'صيغة الأسئلة الشائعة غير صالحة', 400)
            }
            normalizedFaqs = JSON.stringify(parsed)
          } catch {
            return sendError(res, 'صيغة JSON للأسئلة الشائعة غير صالحة', 400)
          }
        } else {
          return sendError(res, 'صيغة الأسئلة الشائعة غير مدعومة', 400)
        }
      }

      const trimmedEmail = typeof emailGatewayAddress === 'string' ? emailGatewayAddress.trim() : undefined
      if (trimmedEmail !== undefined && trimmedEmail.length > 0 && !trimmedEmail.includes('@')) {
        return sendError(res, 'البريد الإلكتروني المعتمد للبوابة غير صالح', 400)
      }

      const trimmedSms = typeof smsGatewaySender === 'string' ? smsGatewaySender.trim() : undefined
      const trimmedWebhook = typeof webhookUrl === 'string' ? webhookUrl.trim() : undefined
      if (trimmedWebhook !== undefined && trimmedWebhook.length > 0 && !/^https?:\/\//i.test(trimmedWebhook)) {
        return sendError(res, 'رابط Webhooks غير صالح، يجب أن يبدأ بـ http:// أو https://', 400)
      }

      const updated = await AdminService.updatePolicy({
        termsText,
        privacyText,
        faqsText,
        faqs: normalizedFaqs,
        emailGatewayEnabled: typeof emailGatewayEnabled === 'boolean' ? emailGatewayEnabled : undefined,
        emailGatewayAddress: trimmedEmail,
        smsGatewayEnabled: typeof smsGatewayEnabled === 'boolean' ? smsGatewayEnabled : undefined,
        smsGatewaySender: trimmedSms,
        webhookEnabled: typeof webhookEnabled === 'boolean' ? webhookEnabled : undefined,
        webhookUrl: trimmedWebhook,
      })
      return sendSuccess(res, updated, 'تم تحديث نصوص السياسات والشروط وبوابات الربط بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر تحديث نسب العمولات', 400)
    }
  }

  static async search(req: Request, res: Response) {
    try {
      const { q } = req.query as { q?: string }
      const results = await AdminService.globalSearch(q || '')
      return sendSuccess(res, results, 'نتائج البحث السريع')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب الإدارة', 400)
    }
  }

  static async getUsers(_req: Request, res: Response) {
    try {
      const users = await AdminService.getUsers()
      return sendSuccess(res, users, 'تم استرجاع قائمة المستخدمين من قاعدة البيانات')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب الإدارة', 400)
    }
  }

  static async updateUserStatus(req: Request, res: Response) {
    try {
      const { id } = req.params
      const { status, rejectionReason, sendNotification } = req.body
      const updated = await AdminService.updateUserStatus(id, status, {
        rejectionReason,
        sendNotification,
      })
      return sendSuccess(res, updated, 'تم تحديث حالة المستخدم بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر تحديث حالة المستخدم', 400)
    }
  }

  static async updateUserPermissions(req: Request, res: Response) {
    try {
      const { id } = req.params
      const { permissions } = req.body
      const updated = await AdminService.updateUserPermissions(id, permissions)
      return sendSuccess(res, updated, 'تم حفظ صلاحيات المستخدم بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر حفظ صلاحيات المستخدم', 400)
    }
  }

  static async deleteUser(req: Request, res: Response) {
    try {
      const { id } = req.params
      await AdminService.deleteUser(id)
      return sendSuccess(res, null, 'تم حذف المستخدم من قاعدة البيانات بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر حذف المستخدم', 400)
    }
  }

  static async getSupportTickets(req: Request, res: Response) {
    try {
      const { type } = req.query as { type?: string }
      const tickets = await AdminService.getSupportTickets(type)
      return sendSuccess(res, tickets, 'تم استرجاع تذاكر الدعم والرسائل الموحدة')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب الإدارة', 400)
    }
  }

  static async updateSupportTicket(req: Request, res: Response) {
    try {
      const { id } = req.params
      const { status, reply, agentName } = req.body
      const updated = await AdminService.updateSupportTicket(id, { status, reply, agentName })
      return sendSuccess(res, updated, 'تم تحديث تذكرة الدعم الفني بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر تحديث نسب العمولات', 400)
    }
  }

  static async createSupportTicket(req: Request, res: Response) {
    try {
      const created = await AdminService.createSupportTicket(req.body)
      return sendSuccess(res, created, 'تم إنشاء تذكرة دعم أو رسالة جديدة بنجاح', 201)
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر تحديث نسب العمولات', 400)
    }
  }

  static async createPublicContactTicket(req: Request, res: Response) {
    try {
      const fullName = String(req.body?.fullName || req.body?.clientName || '').trim()
      const email = String(req.body?.email || '').trim()
      const subject = String(req.body?.subject || 'استفسار عبر نموذج اتصل بنا').trim()
      const message = String(req.body?.message || req.body?.content || '').trim()

      if (fullName.length < 2 || !email.includes('@') || message.length < 3) {
        return sendError(res, 'يرجى تعبئة الاسم والبريد الإلكتروني ونص الرسالة بشكل صحيح', 400)
      }

      const created = await AdminService.createSupportTicket({
        subject: subject.slice(0, 140),
        clientName: `${fullName.slice(0, 80)} (${email.slice(0, 120)})`,
        content: message.slice(0, 2000),
        type: 'chat',
        priority: 'NORMAL',
        status: 'NEW',
      })
      return sendSuccess(res, created, 'تم استلام رسالتك بنجاح وسيتواصل معك فريقنا قريباً', 201)
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إرسال الرسالة حالياً', 400)
    }
  }

  static async getActivityLogs(req: Request, res: Response) {
    try {
      const limit = parseBoundedLimit(req.query.limit, 10, 1, 100)
      const logs = await AdminService.getActivityLogs(limit)
      return sendSuccess(res, logs, 'تم استرجاع سجل الأنشطة الحية')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر استرجاع سجل الأنشطة', 400)
    }
  }

  static async getInvoices(req: Request, res: Response) {
    try {
      const limit = parseBoundedLimit(req.query.limit, 20, 1, 100)
      const invoices = await AdminService.getInvoices(limit)
      return sendSuccess(res, invoices, 'تم استرجاع الفواتير المعتمدة')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر استرجاع الفواتير', 400)
    }
  }

  static async getPlatformBankAccounts(_req: Request, res: Response) {
    try {
      const accounts = await AdminService.getPlatformBankAccounts()
      return sendSuccess(res, accounts, 'تم استرجاع الحسابات البنكية للمنصة')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر استرجاع الحسابات البنكية', 400)
    }
  }

  static async createPlatformBankAccount(req: Request, res: Response) {
    try {
      const created = await AdminService.createPlatformBankAccount(req.body || {})
      return sendSuccess(res, created, 'تمت إضافة الحساب البنكي للمنصة بنجاح', 201)
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إضافة الحساب البنكي', 400)
    }
  }

  static async updatePlatformBankAccount(req: Request, res: Response) {
    try {
      const { id } = req.params
      const updated = await AdminService.updatePlatformBankAccount(id, req.body || {})
      return sendSuccess(res, updated, 'تم تحديث الحساب البنكي للمنصة بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر تحديث الحساب البنكي', 400)
    }
  }

  static async deletePlatformBankAccount(req: Request, res: Response) {
    try {
      const { id } = req.params
      const result = await AdminService.deletePlatformBankAccount(id)
      const msg = result.deactivated
        ? 'تم تعطيل الحساب البنكي لوجود حوالات مرتبطة به'
        : 'تم حذف الحساب البنكي بنجاح'
      return sendSuccess(res, result, msg)
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر حذف الحساب البنكي', 400)
    }
  }

  static async deleteRfq(req: Request, res: Response) {
    try {
      const { id } = req.params
      const result = await AdminService.deleteRfq(id)
      return sendSuccess(res, result, 'تم حذف طلب التسعير بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر حذف طلب التسعير', 400)
    }
  }

  static async deleteBankTransfer(req: Request, res: Response) {
    try {
      const { id } = req.params
      const result = await AdminService.deleteBankTransfer(id)
      return sendSuccess(res, result, 'تم حذف الحوالة البنكية بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر حذف الحوالة البنكية', 400)
    }
  }
}
