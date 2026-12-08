import { Response } from 'express'
import { CalculatorService } from './calculator.service.js'
import { sendSuccess, sendError, handleControllerError } from '../../utils/response.util.js'
import { isAdminRole } from '../../utils/prisma.util.js'
import { AuthRequest } from '../../middlewares/auth.middleware.js'

export class CalculatorController {
  static async calculate(req: AuthRequest, res: Response) {
    try {
      const {
        goodsValue,
        freightCost,
        insuranceCost,
        customsRate,
        portHandlingFee,
        clearanceFee,
        vatRate,
        currency,
        itemDescription,
        saveToDb,
      } = req.body

      if (goodsValue === undefined || freightCost === undefined || customsRate === undefined) {
        return sendError(res, 'يرجى تقديم قيمة البضاعة وتكلفة الشحن ونسبة الجمارك', 400)
      }

      const userId = req.user?.id
      const result = await CalculatorService.calculate(
        {
          goodsValue,
          freightCost,
          insuranceCost,
          customsRate,
          portHandlingFee,
          clearanceFee,
          vatRate,
          currency,
          itemDescription,
          saveToDb,
        },
        userId
      )

      return sendSuccess(res, result, 'تم حساب تكلفة الاستيراد الواصلة بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إتمام حساب التكلفة', 400)
    }
  }

  static async getHistory(req: AuthRequest, res: Response) {
    try {
      if (!req.user?.id) {
        return sendError(res, 'غير مصرح', 401)
      }
      const history = await CalculatorService.getUserCalculations(req.user.id)
      return sendSuccess(res, history, 'تم جلب سجل الحسابات بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر جلب سجل الحسابات', 400)
    }
  }

  static async deleteCalculation(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params
      const userId = req.user?.id
      await CalculatorService.deleteCalculation(id, isAdminRole(req.user?.role) ? undefined : userId)
      return sendSuccess(res, null, 'تم حذف الحسبة بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر حذف الحسبة', 400)
    }
  }

  static async getAllCalculations(req: AuthRequest, res: Response) {
    try {
      if (!isAdminRole(req.user?.role)) {
        return sendError(res, 'غير مصرح لك بالوصول', 403)
      }
      const calculations = await CalculatorService.getAllCalculations()
      return sendSuccess(res, calculations, 'تم جلب جميع العمليات بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر جلب العمليات', 400)
    }
  }
}
