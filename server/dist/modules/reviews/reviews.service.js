"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReviewsService = void 0;
const prisma_js_1 = require("../../config/prisma.js");
const prisma_util_js_1 = require("../../utils/prisma.util.js");
class ReviewsService {
    static async getProviderRatingSummary(providerId) {
        const validProviderId = (0, prisma_util_js_1.assertValidObjectId)(providerId, 'معرّف مزود الخدمة غير صالح');
        const [reviews, deliveredCount, delayedCount, activeCount, totalShipments] = await Promise.all([
            prisma_js_1.prisma.providerReview.findMany({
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
            prisma_js_1.prisma.shipment.count({ where: { providerId: validProviderId, status: 'DELIVERED' } }),
            prisma_js_1.prisma.shipment.count({ where: { providerId: validProviderId, status: 'DELAYED' } }),
            prisma_js_1.prisma.shipment.count({
                where: {
                    providerId: validProviderId,
                    status: { notIn: ['DELIVERED', 'CANCELLED'] },
                },
            }),
            prisma_js_1.prisma.shipment.count({
                where: {
                    providerId: validProviderId,
                    status: { notIn: ['CANCELLED'] },
                },
            }),
        ]);
        const totalReviews = reviews.length;
        const averageRating = totalReviews > 0
            ? parseFloat((reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / totalReviews).toFixed(1))
            : 0;
        const starCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        for (const r of reviews) {
            const clamped = Math.min(5, Math.max(1, Math.round(Number(r.rating || 0))));
            starCounts[clamped] = (starCounts[clamped] || 0) + 1;
        }
        const slaTotal = deliveredCount + delayedCount;
        const onTimeRate = slaTotal > 0
            ? Math.round((deliveredCount / slaTotal) * 100)
            : totalShipments > 0
                ? 100
                : 0;
        const completedRate = totalShipments > 0 ? Math.round((deliveredCount / totalShipments) * 100) : 0;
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
        };
    }
    static async createReview(params) {
        const validShipmentId = (0, prisma_util_js_1.assertValidObjectId)(params.shipmentId, 'معرّف الشحنة غير صالح');
        const numericRating = Math.round(Number(params.rating));
        if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
            const err = new Error('يرجى تحديد تقييم صالح بين 1 و 5 نجوم');
            err.status = 400;
            throw err;
        }
        const shipment = await prisma_js_1.prisma.shipment.findUnique({
            where: { id: validShipmentId },
            include: { review: true },
        });
        if (!shipment) {
            const err = new Error('الشحنة غير موجودة');
            err.status = 404;
            throw err;
        }
        if (params.userRole !== 'SUPER_ADMIN' && shipment.importerId !== params.importerId) {
            const err = new Error('غير مصرح لك بتقييم هذه الشحنة');
            err.status = 403;
            throw err;
        }
        if (shipment.status !== 'DELIVERED') {
            const err = new Error('يمكن تقييم مزود الخدمة بعد تسليم الشحنة واكتمالها فقط');
            err.status = 400;
            throw err;
        }
        if (shipment.review) {
            const err = new Error('تم تقييم هذه الشحنة مسبقاً');
            err.status = 409;
            throw err;
        }
        const trimmedComment = typeof params.comment === 'string' ? params.comment.trim().slice(0, 1000) : '';
        const created = await prisma_js_1.prisma.providerReview.create({
            data: {
                providerId: shipment.providerId,
                importerId: shipment.importerId,
                shipmentId: shipment.id,
                rating: numericRating,
                comment: trimmedComment || null,
            },
        });
        try {
            await prisma_js_1.prisma.notification.create({
                data: {
                    userId: shipment.providerId,
                    targetRole: 'PROVIDER',
                    title: 'تقييم جديد من مستورد',
                    message: `حصلت على تقييم ${numericRating}/5 عن الشحنة ${shipment.trackingNumber}`,
                    type: 'SHIPMENT',
                    link: '/dashboard/reviews',
                },
            });
        }
        catch { }
        return created;
    }
}
exports.ReviewsService = ReviewsService;
