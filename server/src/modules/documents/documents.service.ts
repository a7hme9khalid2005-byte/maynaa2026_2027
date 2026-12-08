import { prisma } from '../../config/prisma.js'
import { isAdminRole, isValidObjectId, assertValidObjectId } from '../../utils/prisma.util.js'

export class DocumentsService {
  static async uploadDocument(params: {
    shipmentId?: string
    user: { id: string; role: string }
    docType: string
    fileName: string
    fileUrl: string
    fileSize?: number
    status?: string
    refNo?: string
    docDate?: string
    notes?: string
  }) {
    let resolvedShipmentId: string | null = null
    if (params.shipmentId) {
      const shipment = await prisma.shipment.findFirst({
        where: isValidObjectId(params.shipmentId)
          ? { id: params.shipmentId }
          : { trackingNumber: params.shipmentId },
      })
      if (!shipment) {
        const err: any = new Error('الشحنة غير موجودة')
        err.status = 404
        throw err
      }
      if (
        !isAdminRole(params.user.role) &&
        shipment.importerId !== params.user.id &&
        shipment.providerId !== params.user.id
      ) {
        const err: any = new Error('غير مصرح لك بإرفاق مستندات لهذه الشحنة')
        err.status = 403
        throw err
      }
      resolvedShipmentId = shipment.id
    }

    return prisma.document.create({
      data: {
        shipmentId: resolvedShipmentId,
        userId: params.user.id,
        docType: params.docType || 'COMMERCIAL_INVOICE',
        fileName: params.fileName,
        fileUrl: params.fileUrl,
        fileSize: params.fileSize,
        status: params.status || 'PENDING_REVIEW',
        refNo: params.refNo ? params.refNo.trim().slice(0, 120) : null,
        docDate: params.docDate ? params.docDate.trim().slice(0, 40) : null,
        notes: params.notes ? params.notes.trim().slice(0, 1000) : null,
      },
      include: {
        shipment: {
          select: {
            id: true,
            trackingNumber: true,
            originName: true,
            destName: true,
            cargoWeight: true,
            importer: { select: { fullName: true, companyProfile: { select: { companyNameAr: true } } } },
            provider: { select: { fullName: true, companyProfile: { select: { companyNameAr: true } } } },
          },
        },
        user: {
          select: {
            fullName: true,
            companyProfile: { select: { companyNameAr: true } },
          },
        },
      },
    })
  }

  static async getUserDocuments(userId: string) {
    return prisma.document.findMany({
      where: {
        OR: [
          { userId },
          { shipment: { importerId: userId } },
          { shipment: { providerId: userId } },
        ],
      },
      include: {
        shipment: {
          select: {
            id: true,
            trackingNumber: true,
            originName: true,
            destName: true,
            cargoWeight: true,
            importer: { select: { fullName: true, companyProfile: { select: { companyNameAr: true } } } },
            provider: { select: { fullName: true, companyProfile: { select: { companyNameAr: true } } } },
          },
        },
        user: {
          select: {
            fullName: true,
            companyProfile: { select: { companyNameAr: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  static async getShipmentDocuments(shipmentId: string, user: { id: string; role: string }) {
    const shipment = await prisma.shipment.findFirst({
      where: isValidObjectId(shipmentId) ? { id: shipmentId } : { trackingNumber: shipmentId },
    })
    if (!shipment) {
      const err: any = new Error('الشحنة غير موجودة')
      err.status = 404
      throw err
    }

    if (!isAdminRole(user.role) && shipment.importerId !== user.id && shipment.providerId !== user.id) {
      const err: any = new Error('غير مصرح لك بعرض مستندات هذه الشحنة')
      err.status = 403
      throw err
    }

    return prisma.document.findMany({
      where: { shipmentId: shipment.id },
      orderBy: { createdAt: 'desc' },
    })
  }

  static async deleteDocument(docId: string, user: { id: string; role: string }) {
    const validDocId = assertValidObjectId(docId, 'معرّف المستند غير صالح')
    const doc = await prisma.document.findUnique({
      where: { id: validDocId },
      include: { shipment: true },
    })

    if (!doc) {
      const err: any = new Error('المستند غير موجود')
      err.status = 404
      throw err
    }

    const ownsDoc =
      isAdminRole(user.role) ||
      doc.userId === user.id ||
      doc.shipment?.importerId === user.id ||
      doc.shipment?.providerId === user.id

    if (!ownsDoc) {
      const err: any = new Error('ليس لديك صلاحية لحذف هذا المستند')
      err.status = 403
      throw err
    }

    return prisma.document.delete({ where: { id: validDocId } })
  }
}
