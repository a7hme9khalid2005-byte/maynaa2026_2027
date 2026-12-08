"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReviewsController = void 0;
const reviews_service_js_1 = require("./reviews.service.js");
const response_util_js_1 = require("../../utils/response.util.js");
const prisma_util_js_1 = require("../../utils/prisma.util.js");
class ReviewsController {
    static async getProviderReviews(req, res) {
        try {
            if (!req.user?.id) {
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            }
            const queryProviderId = typeof req.query?.providerId === 'string' ? req.query.providerId.trim() : '';
            const targetProviderId = queryProviderId && (0, prisma_util_js_1.isAdminRole)(req.user.role) ? queryProviderId : req.user.id;
            const summary = await reviews_service_js_1.ReviewsService.getProviderRatingSummary(targetProviderId);
            return (0, response_util_js_1.sendSuccess)(res, summary, 'تم استرجاع تقييمات وملخص أداء مزود الخدمة بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر استرجاع التقييمات', 400);
        }
    }
    static async createReview(req, res) {
        try {
            if (!req.user?.id) {
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            }
            const { shipmentId, rating, comment } = req.body || {};
            const review = await reviews_service_js_1.ReviewsService.createReview({
                shipmentId,
                importerId: req.user.id,
                rating: Number(rating),
                comment,
                userRole: req.user.role,
            });
            return (0, response_util_js_1.sendSuccess)(res, review, 'تم حفظ تقييمك لمزود الخدمة بنجاح', 201);
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر حفظ التقييم', 400);
        }
    }
}
exports.ReviewsController = ReviewsController;
