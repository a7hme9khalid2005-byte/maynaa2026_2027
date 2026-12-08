import { Response } from 'express'
import { FleetService } from './fleet.service.js'
import { sendSuccess, sendError, handleControllerError } from '../../utils/response.util.js'
import { SocketService } from '../websocket/socket.service.js'
import { AuthRequest } from '../../middlewares/auth.middleware.js'

export class FleetController {
  static async getTrucks(req: AuthRequest, res: Response) {
    try {
      const { status, truckType } = req.query as { status?: string; truckType?: string }
      const trucks = await FleetService.getTrucks(req.user!, { status, truckType })
      return sendSuccess(res, trucks, 'تم استرجاع قائمة الشاحنات بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب الأسطول', 400)
    }
  }

  static async updateTelemetry(req: AuthRequest, res: Response) {
    try {
      const { truckId, latitude, longitude, speed, temperature } = req.body
      const lat = parseFloat(latitude)
      const lng = parseFloat(longitude)
      const spd = parseFloat(speed || '0')
      const temp = temperature !== undefined && temperature !== '' ? parseFloat(temperature) : undefined

      if (
        !truckId ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        return sendError(res, 'بيانات إحداثيات التتبع غير صالحة', 400)
      }

      const truck = await FleetService.updateTelemetry(
        {
          truckId,
          latitude: lat,
          longitude: lng,
          speed: Number.isFinite(spd) && spd >= 0 ? spd : 0,
          temperature: temp !== undefined && Number.isFinite(temp) ? temp : undefined,
        },
        req.user!
      )

      // بث التحديث عبر الـ WebSockets لغرف الإدارة والمزود المعني فقط
      SocketService.broadcastLocation({
        truckId: truck.id,
        fleetCode: truck.fleetCode,
        latitude: truck.lastLatitude!,
        longitude: truck.lastLongitude!,
        speed: truck.lastSpeed!,
        temperature: truck.lastTemperature,
        providerId: truck.providerId,
      })

      return sendSuccess(res, truck, 'تم تحديث إحداثيات الشاحنة بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب الأسطول', 400)
    }
  }

  static async getActiveAlerts(req: AuthRequest, res: Response) {
    try {
      const includeResolved = String(req.query.includeResolved || '').toLowerCase() === 'true'
      const alerts = await FleetService.getActiveAlerts(req.user!, includeResolved)
      return sendSuccess(res, alerts, 'تم استرجاع تنبيهات الطوارئ')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب الأسطول', 400)
    }
  }

  static async resolveAlert(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params
      const alert = await FleetService.resolveAlert(id)
      return sendSuccess(res, alert, 'تمت معالجة التنبيه بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب الأسطول', 400)
    }
  }

  static async reopenAlert(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params
      const alert = await FleetService.reopenAlert(id)
      return sendSuccess(res, alert, 'تمت إعادة فتح التنبيه بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر معالجة طلب الأسطول', 400)
    }
  }
}
