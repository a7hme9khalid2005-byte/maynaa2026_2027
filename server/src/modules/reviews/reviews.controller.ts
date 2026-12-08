import { Response } from 'express'
import { ReviewsService } from './reviews.service.js'
import { sendSuccess, sendError, handleControllerError } from '../../utils/response.util.js'
import { AuthRequest } from '../../middlewares/auth.middleware.js'
import { isAdminRole } from '../../utils/prisma.util.js'

export class ReviewsController {
  static async getProviderReviews(req: AuthRequest, res: Response) {
    try {
      if (!req.user?.id) {
        return sendError(res, 'غير مصرح', 401)
      }
      const queryProviderId = typeof req.query?.providerId === 'string' ? req.query.providerId.trim() : ''
      const targetProviderId =
        queryProviderId && isAdminRole(req.user.role) ? queryProviderId : req.user.id

      const summary = await ReviewsService.getProviderRatingSummary(targetProviderId)
      return sendSuccess(res, summary, 'تم استرجاع تقييمات وملخص أداء مزود الخدمة بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر استرجاع التقييمات', 400)
    }
  }

  static async createReview(req: AuthRequest, res: Response) {
    try {
      if (!req.user?.id) {
        return sendError(res, 'غير مصرح', 401)
      }
      const { shipmentId, rating, comment } = req.body || {}
      const review = await ReviewsService.createReview({
        shipmentId,
        importerId: req.user.id,
        rating: Number(rating),
        comment,
        userRole: req.user.role,
      })
      return sendSuccess(res, review, 'تم حفظ تقييمك لمزود الخدمة بنجاح', 201)
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر حفظ التقييم', 400)
    }
  }
}
