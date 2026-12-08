import { Router } from 'express'
import { ReviewsController } from './reviews.controller.js'
import { authenticate } from '../../middlewares/auth.middleware.js'
import { requireRole } from '../../middlewares/role.middleware.js'

const router = Router()

router.get(
  '/provider',
  authenticate,
  requireRole('PROVIDER', 'SUPER_ADMIN', 'ADMIN'),
  ReviewsController.getProviderReviews
)

router.post(
  '/',
  authenticate,
  requireRole('IMPORTER', 'SUPER_ADMIN'),
  ReviewsController.createReview
)

export default router
