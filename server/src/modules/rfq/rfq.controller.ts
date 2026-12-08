import { Response } from 'express'
import { RFQService } from './rfq.service.js'
import { sendSuccess, handleControllerError } from '../../utils/response.util.js'
import { AuthRequest } from '../../middlewares/auth.middleware.js'

export class RFQController {
  static async createRFQ(req: AuthRequest, res: Response) {
    try {
      const { sector, originCity, destinationCity, cargoDetails, weightKg, budgetMax, deadlineDate } = req.body
      const parsedWeight = weightKg !== undefined && weightKg !== '' ? Number(weightKg) : undefined
      const parsedBudget = budgetMax !== undefined && budgetMax !== '' ? Number(budgetMax) : undefined
      const rfq = await RFQService.createRFQ({
        importerId: req.user!.id,
        sector,
        originCity,
        destinationCity,
        cargoDetails: typeof cargoDetails === 'object' ? JSON.stringify(cargoDetails) : cargoDetails,
        weightKg: parsedWeight,
        budgetMax: parsedBudget,
        deadlineDate,
      })
      return sendSuccess(res, rfq, 'تم إنشاء طلب التسعير بنجاح', 201)
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب التسعير', 400)
    }
  }

  static async getOpenMarketRFQs(_req: AuthRequest, res: Response) {
    try {
      const rfqs = await RFQService.getOpenMarketRFQs()
      return sendSuccess(res, rfqs, 'تم استرجاع طلبات التسعير المتاحة في السوق')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب التسعير', 400)
    }
  }

  static async getMyRFQs(req: AuthRequest, res: Response) {
    try {
      const rfqs = await RFQService.getMyRFQs(req.user!.id)
      return sendSuccess(res, rfqs, 'تم استرجاع طلبات التسعير الخاصة بك بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب التسعير', 400)
    }
  }

  static async getProviderQuotes(req: AuthRequest, res: Response) {
    try {
      const quotes = await RFQService.getProviderQuotes(req.user!.id)
      return sendSuccess(res, quotes, 'تم استرجاع عروض الأسعار المقدمة بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب التسعير', 400)
    }
  }

  static async submitQuote(req: AuthRequest, res: Response) {
    try {
      const { rfqId, price, transitDays, notes, carrier, pickupDate, validityDays, costBreakdown } = req.body
      const quote = await RFQService.submitQuote({
        rfqId,
        providerId: req.user!.id,
        price: parseFloat(price),
        transitDays: parseInt(transitDays, 10),
        notes,
        carrier,
        pickupDate,
        validityDays,
        costBreakdown,
      })
      return sendSuccess(res, quote, 'تم تقديم عرض السعر بنجاح', 201)
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب التسعير', 400)
    }
  }

  static async acceptQuote(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params
      const result = await RFQService.acceptQuote(id, req.user!.id)
      return sendSuccess(res, result, 'تم اعتماد العرض وإنشاء الشحنة')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب التسعير', 400)
    }
  }

  static async rejectQuote(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params
      const result = await RFQService.rejectQuote(id, req.user!.id, req.user!.role)
      return sendSuccess(res, result, 'تم رفض العرض بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر رفض العرض', 400)
    }
  }
}
