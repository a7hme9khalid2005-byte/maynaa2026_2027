import { prisma } from '../../config/prisma.js'
import { assertValidObjectId } from '../../utils/prisma.util.js'

export class ReviewsService {
  static async getProviderRatingSummary(providerId: string) {
    const validProviderId = assertValidObjectId(providerId, 'معرّف مزود الخدمة غير صالح')

    const [reviews, deliveredCount, delayedCount, activeCount, totalShipments] = await Promise.all([
      prisma.providerReview.findMany({
        where: { providerId: validProviderId },
        include: {
          importer: {
            select: {
              id: true,
              fullName: true,
              companyProfile: { select: { companyNameAr: true } },
            },
          },
          shipment: {
            select: { id: true, trackingNumber: true, originName: true, destName: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.shipment.count({ where: { providerId: validProviderId, status: 'DELIVERED' } }),
      prisma.shipment.count({ where: { providerId: validProviderId, status: 'DELAYED' } }),
      prisma.shipment.count({
        where: {
          providerId: validProviderId,
          status: { notIn: ['DELIVERED', 'CANCELLED'] },
        },
      }),
      prisma.shipment.count({
        where: {
          providerId: validProviderId,
          status: { notIn: ['CANCELLED'] },
        },
      }),
    ])

    const totalReviews = reviews.length
    const averageRating =
      totalReviews > 0
        ? parseFloat((reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / totalReviews).toFixed(1))
        : 0

    const starCounts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
    for (const r of reviews) {
      const clamped = Math.min(5, Math.max(1, Math.round(Number(r.rating || 0))))
      starCounts[clamped] = (starCounts[clamped] || 0) + 1
    }

    const slaTotal = deliveredCount + delayedCount
    const onTimeRate =
      slaTotal > 0
        ? Math.round((deliveredCount / slaTotal) * 100)
        : totalShipments > 0
          ? 100
          : 0
    const completedRate = totalShipments > 0 ? Math.round((deliveredCount / totalShipments) * 100) : 0

    return {
      averageRating,
      totalReviews,
      starCounts,
      reviews: reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment || '',
        createdAt: r.createdAt,
        importerName: r.importer?.companyProfile?.companyNameAr || r.importer?.fullName || 'مستورد معتمد',
        shipmentNumber: r.shipment?.trackingNumber || '',
        route: r.shipment ? `${r.shipment.originName} ← ${r.shipment.destName}` : '',
      })),
      performanceSummary: {
        deliveredCount,
        delayedCount,
        activeCount,
        totalShipments,
        onTimeRate,
        completedRate,
      },
    }
  }

  static async createReview(params: {
    shipmentId: string
    importerId: string
    rating: number
    comment?: string
    userRole?: string
  }) {
    const validShipmentId = assertValidObjectId(params.shipmentId, 'معرّف الشحنة غير صالح')
    const numericRating = Math.round(Number(params.rating))
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      const err: any = new Error('يرجى تحديد تقييم صالح بين 1 و 5 نجوم')
      err.status = 400
      throw err
    }

    const shipment = await prisma.shipment.findUnique({
      where: { id: validShipmentId },
      include: { review: true },
    })

    if (!shipment) {
      const err: any = new Error('الشحنة غير موجودة')
      err.status = 404
      throw err
    }

    if (params.userRole !== 'SUPER_ADMIN' && shipment.importerId !== params.importerId) {
      const err: any = new Error('غير مصرح لك بتقييم هذه الشحنة')
      err.status = 403
      throw err
    }

    if (shipment.status !== 'DELIVERED') {
      const err: any = new Error('يمكن تقييم مزود الخدمة بعد تسليم الشحنة واكتمالها فقط')
      err.status = 400
      throw err
    }

    if (shipment.review) {
      const err: any = new Error('تم تقييم هذه الشحنة مسبقاً')
      err.status = 409
      throw err
    }

    const trimmedComment = typeof params.comment === 'string' ? params.comment.trim().slice(0, 1000) : ''

    const created = await prisma.providerReview.create({
      data: {
        providerId: shipment.providerId,
        importerId: shipment.importerId,
        shipmentId: shipment.id,
        rating: numericRating,
        comment: trimmedComment || null,
      },
    })

    try {
      await prisma.notification.create({
        data: {
          userId: shipment.providerId,
          targetRole: 'PROVIDER',
          title: 'تقييم جديد من مستورد',
          message: `حصلت على تقييم ${numericRating}/5 عن الشحنة ${shipment.trackingNumber}`,
          type: 'SHIPMENT',
          link: '/dashboard/reviews',
        },
      })
    } catch {}

    return created
  }
}
