import { Server as SocketIOServer } from 'socket.io'
import jwt from 'jsonwebtoken'
import { ENV } from '../../config/env.js'
import { logger } from '../../utils/logger.util.js'

interface SocketUserPayload {
  id: string
  email: string
  role: string
  fullName: string
}

export class SocketService {
  private static io: SocketIOServer | null = null

  static init(io: SocketIOServer) {
    this.io = io

    // فرض التحقق من توكن JWT عند فتح اتصال WebSocket
    this.io.use((socket, next) => {
      try {
        const authToken = socket.handshake.auth?.token as string | undefined
        const headerToken = socket.handshake.headers?.authorization
        const rawToken =
          authToken ||
          (typeof headerToken === 'string' && headerToken.startsWith('Bearer ')
            ? headerToken.slice(7)
            : '')

        if (!rawToken) {
          return next(new Error('غير مصرح: يلزم توكن مصادقة صالح'))
        }

        const decoded = jwt.verify(rawToken, ENV.JWT_ACCESS_SECRET) as SocketUserPayload
        socket.data.user = decoded
        return next()
      } catch {
        return next(new Error('جلسة WebSocket غير صالحة أو منتهية'))
      }
    })

    this.io.on('connection', (socket) => {
      const user = socket.data.user as SocketUserPayload | undefined
      if (user?.id) {
        const role = (user.role || '').toUpperCase()
        socket.join(`user:${user.id}`)
        if (role) {
          socket.join(`role:${role}`)
        }
      }

      logger.info(`🔌 عميل مصادق متصل بالـ WebSocket: ${socket.id}`)

      socket.on('disconnect', () => {
        logger.info(`🔌 انقطع اتصال العميل: ${socket.id}`)
      })
    })
  }

  // بث إحداثيات الشاحنة لغرف الإدارة والمزود المعني فقط
  static broadcastLocation(data: {
    truckId: string
    fleetCode: string
    latitude: number
    longitude: number
    speed: number
    temperature?: number | null
    providerId?: string
  }) {
    if (!this.io) return
    const payload = { ...data, timestamp: new Date().toISOString() }
    let target = this.io.to('role:SUPER_ADMIN').to('role:ADMIN')
    if (data.providerId) {
      target = target.to(`user:${data.providerId}`)
    }
    target.emit('truck:location_updated', payload)
  }

  // بث تنبيه طارئ فوري للإدارة والمزود المعني
  static broadcastEmergencyAlert(alert: {
    alertId: string
    truckId: string
    alertType: string
    severity: string
    title: string
    description: string
    latitude?: number | null
    longitude?: number | null
    providerId?: string
  }) {
    if (!this.io) return
    const payload = { ...alert, timestamp: new Date().toISOString() }
    let target = this.io.to('role:SUPER_ADMIN').to('role:ADMIN')
    if (alert.providerId) {
      target = target.to(`user:${alert.providerId}`)
    }
    target.emit('alert:emergency', payload)
  }

  // بث إشعار الدفع والحوالات لغرف الإدارة والأطراف المعنية
  static broadcastPaymentApproved(
    invoiceId: string,
    shipmentId: string,
    recipientUserIds: string[] = []
  ) {
    if (!this.io) return
    const payload = { invoiceId, shipmentId, timestamp: new Date().toISOString() }
    let target = this.io.to('role:SUPER_ADMIN').to('role:ADMIN')
    for (const uid of recipientUserIds) {
      if (uid) target = target.to(`user:${uid}`)
    }
    target.emit('payment:approved', payload)
  }

  // بث تحديثات مراحل تدقيق الحوالة البنكية لغرف الإدارة والأطراف المعنية
  static broadcastTransferAuditEvent(
    transferId: string,
    eventType:
      | 'NEW_TRANSFER_SUBMITTED_TO_ADMIN'
      | 'TRANSFER_APPROVED_BY_ADMIN'
      | 'TRANSFER_REJECTED'
      | 'SHIPMENT_ACTIVATED_READY_FOR_PICKUP',
    recipientUserIds: string[] = [],
    meta?: { invoiceId?: string; shipmentId?: string }
  ) {
    if (!this.io) return
    const payload = {
      transferId,
      eventType,
      ...(meta?.invoiceId ? { invoiceId: meta.invoiceId } : {}),
      ...(meta?.shipmentId ? { shipmentId: meta.shipmentId } : {}),
      timestamp: new Date().toISOString(),
    }
    let target = this.io.to('role:SUPER_ADMIN').to('role:ADMIN')
    for (const uid of recipientUserIds) {
      if (uid) target = target.to(`user:${uid}`)
    }
    target.emit('transfer:status_updated', payload)
  }
}
