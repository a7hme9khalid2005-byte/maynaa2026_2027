import { prisma } from '../../config/prisma.js'
import { assertValidObjectId, isAdminRole, isValidObjectId } from '../../utils/prisma.util.js'

export class ShipmentsService {
  static async getShipments(user: { id: string; role: string }, filters?: { status?: string }) {
    const where: any = {}

    if (user.role === 'IMPORTER') {
      where.importerId = user.id
    } else if (user.role === 'PROVIDER') {
      where.providerId = user.id
    } else if (user.role === 'DRIVER') {
      where.truck = { driverId: user.id }
    } else if (!isAdminRole(user.role)) {
      return []
    }

    if (filters?.status) {
      where.status = filters.status
    }

    return prisma.shipment.findMany({
      where,
      include: {
        importer: { select: { id: true, fullName: true, phone: true } },
        provider: { select: { id: true, fullName: true, phone: true } },
        truck: { select: { id: true, fleetCode: true, plateNumber: true, lastSpeed: true, lastTemperature: true } },
        invoice: { select: { id: true, invoiceNumber: true, totalAmount: true, providerPayoutNet: true, paymentStatus: true, createdAt: true } },
        documents: true,
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  static async getShipmentById(id: string, user: { id: string; role: string }) {
    const validId = assertValidObjectId(id, 'معرّف الشحنة غير صالح')
    const shipment = await prisma.shipment.findUnique({
      where: { id: validId },
      include: {
        importer: { select: { id: true, fullName: true, phone: true, email: true } },
        provider: { select: { id: true, fullName: true, phone: true, email: true } },
        truck: true,
        invoice: {
          include: {
            transfers: {
              include: { platformBank: true },
            },
          },
        },
        documents: true,
      },
    })

    if (!shipment) {
      const err: any = new Error('الشحنة غير موجودة')
      err.status = 404
      throw err
    }

    const isAssignedDriver = user.role === 'DRIVER' && shipment.truck?.driverId === user.id
    if (!isAdminRole(user.role) && shipment.importerId !== user.id && shipment.providerId !== user.id && !isAssignedDriver) {
      const err: any = new Error('غير مصرح لك بالوصول إلى بيانات هذه الشحنة')
      err.status = 403
      throw err
    }

    return shipment
  }

  static async updateStatus(
    shipmentIdOrTracking: string,
    status: string,
    user: { id: string; role: string }
  ) {
    if (!status || typeof status !== 'string') {
      throw new Error('يرجى تحديد حالة الشحنة المطلوبة')
    }

    const orConditions: any[] = [{ trackingNumber: shipmentIdOrTracking }]
    if (isValidObjectId(shipmentIdOrTracking)) {
      orConditions.unshift({ id: shipmentIdOrTracking })
    }

    const existing = await prisma.shipment.findFirst({
      where: {
        OR: orConditions,
      },
    })

    if (!existing) {
      const err: any = new Error('الشحنة غير موجودة')
      err.status = 404
      throw err
    }

    if (!isAdminRole(user.role) && existing.providerId !== user.id) {
      const err: any = new Error('غير مصرح لك بتحديث حالة هذه الشحنة')
      err.status = 403
      throw err
    }

    return prisma.shipment.update({
      where: { id: existing.id },
      data: { status },
    })
  }
}
