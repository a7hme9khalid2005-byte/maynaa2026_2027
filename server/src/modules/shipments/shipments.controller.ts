import { Response } from 'express'
import { ShipmentsService } from './shipments.service.js'
import { sendSuccess, handleControllerError } from '../../utils/response.util.js'
import { AuthRequest } from '../../middlewares/auth.middleware.js'

export class ShipmentsController {
  static async getShipments(req: AuthRequest, res: Response) {
    try {
      const { status } = req.query as { status?: string }
      const shipments = await ShipmentsService.getShipments(req.user!, { status })
      return sendSuccess(res, shipments, 'تم استرجاع قائمة الشحنات بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب الشحنة', 400)
    }
  }

  static async getShipmentById(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params
      const shipment = await ShipmentsService.getShipmentById(id, req.user!)
      return sendSuccess(res, shipment, 'تم استرجاع تفاصيل الشحنة')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب الشحنة', 400)
    }
  }

  static async updateStatus(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params
      const { status } = req.body
      const shipment = await ShipmentsService.updateStatus(id, status, req.user!)
      return sendSuccess(res, shipment, 'تم تحديث حالة الشحنة بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب الشحنة', 400)
    }
  }

  static async adminUpdateShipment(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params
      const { status, route, originName, destName, assignedCarrier, adminNotes } = req.body || {}
      const updated = await ShipmentsService.adminUpdateShipment(
        id,
        { status, route, originName, destName, assignedCarrier, adminNotes },
        req.user!
      )
      return sendSuccess(res, updated, 'تم حفظ تعديلات الشحنة وسجل التدقيق بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر تحديث بيانات الشحنة', 400)
    }
  }
}
