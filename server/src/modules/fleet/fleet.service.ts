import { prisma } from '../../config/prisma.js'
import { isAdminRole, assertValidObjectId } from '../../utils/prisma.util.js'
import { SocketService } from '../websocket/socket.service.js'

export class FleetService {
  // 1. استرجاع قائمة الشاحنات مع الإحداثيات المباشرة للخريطة
  static async getTrucks(
    user: { id: string; role: string },
    filters?: { status?: string; truckType?: string }
  ) {
    const where: any = {
      status: filters?.status ? filters.status : undefined,
      truckType: filters?.truckType ? filters.truckType : undefined,
    }

    const role = (user.role || '').toUpperCase()
    if (!isAdminRole(role)) {
      if (role === 'DRIVER') {
        where.driverId = user.id
      } else if (role === 'IMPORTER') {
        where.shipments = { some: { importerId: user.id } }
      } else {
        where.providerId = user.id
      }
    }

    return prisma.truck.findMany({
      where,
      include: {
        driver: {
          select: { id: true, fullName: true, phone: true },
        },
        provider: {
          select: { id: true, fullName: true },
        },
        shipments: {
          where: role === 'IMPORTER' ? { importerId: user.id } : undefined,
          select: { id: true, trackingNumber: true },
          take: 3,
        },
        alerts: {
          where: { isResolved: false },
        },
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  // 2. تحديث الإحداثيات اللحظية للشاحنة بعد التحقق من الملكية
  static async updateTelemetry(
    params: {
      truckId: string
      latitude: number
      longitude: number
      speed: number
      temperature?: number
    },
    user: { id: string; role: string }
  ) {
    const validTruckId = assertValidObjectId(params.truckId, 'معرّف الشاحنة غير صالح')
    const existing = await prisma.truck.findUnique({ where: { id: validTruckId } })
    if (!existing) {
      const err: any = new Error('الشاحنة غير موجودة')
      err.status = 404
      throw err
    }

    if (!isAdminRole(user.role) && existing.providerId !== user.id && existing.driverId !== user.id) {
      const err: any = new Error('غير مصرح لك بتحديث بيانات هذه الشاحنة')
      err.status = 403
      throw err
    }

    const truck = await prisma.truck.update({
      where: { id: validTruckId },
      data: {
        lastLatitude: params.latitude,
        lastLongitude: params.longitude,
        lastSpeed: params.speed,
        lastTemperature: params.temperature,
        lastTelemetryAt: new Date(),
      },
    })

    // فحص الحرارة التلقائي (إذا كانت مبردة وتجاوزت 4 درجات مئوية مثلاً)
    if (params.temperature !== undefined && params.temperature > 4.0) {
      const alert = await prisma.fleetAlert.create({
        data: {
          truckId: validTruckId,
          alertType: 'HIGH_TEMP',
          severity: 'HIGH',
          title: 'ارتفاع حرارة الشاحنة المبردة',
          description: `تجاوزت درجة الحرارة الحد المسموح: ${params.temperature}°C`,
          latitude: params.latitude,
          longitude: params.longitude,
        },
      })

      SocketService.broadcastEmergencyAlert({
        alertId: alert.id,
        truckId: alert.truckId,
        alertType: alert.alertType,
        severity: alert.severity,
        title: alert.title,
        description: alert.description,
        latitude: alert.latitude,
        longitude: alert.longitude,
        providerId: truck.providerId,
      })
    }

    return truck
  }

  // 3. استرجاع تنبيهات الطوارئ (النشطة أو الكاملة) حسب الصلاحية
  static async getActiveAlerts(user: { id: string; role: string }, includeResolved = false) {
    const where: any = includeResolved ? {} : { isResolved: false }

    if (!isAdminRole(user.role)) {
      where.truck = user.role === 'DRIVER' ? { driverId: user.id } : { providerId: user.id }
    }

    return prisma.fleetAlert.findMany({
      where,
      include: {
        truck: {
          select: {
            id: true,
            fleetCode: true,
            plateNumber: true,
            currentCity: true,
            lastLatitude: true,
            lastLongitude: true,
            driver: {
              select: {
                fullName: true,
                phone: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  // 4. إغلاق أو معالجة التنبيه
  static async resolveAlert(alertId: string) {
    const validAlertId = assertValidObjectId(alertId, 'معرّف التنبيه غير صالح')
    return prisma.fleetAlert.update({
      where: { id: validAlertId },
      data: {
        isResolved: true,
        resolvedAt: new Date(),
      },
    })
  }

  // 5. إعادة فتح التنبيه بعد حله
  static async reopenAlert(alertId: string) {
    const validAlertId = assertValidObjectId(alertId, 'معرّف التنبيه غير صالح')
    return prisma.fleetAlert.update({
      where: { id: validAlertId },
      data: {
        isResolved: false,
        resolvedAt: null,
      },
    })
  }
}
