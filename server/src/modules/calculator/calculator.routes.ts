import { Router } from 'express'
import { CalculatorController } from './calculator.controller.js'
import { authenticate, optionalAuthenticate } from '../../middlewares/auth.middleware.js'
import { requireRole } from '../../middlewares/role.middleware.js'

const router = Router()

// Public or optional auth for calculating
router.post('/calculate', optionalAuthenticate, CalculatorController.calculate)

// Authenticated user history
router.get('/history', authenticate, CalculatorController.getHistory)

// Delete calculation
router.delete('/:id', authenticate, CalculatorController.deleteCalculation)

// Admin route
router.get('/admin/all', authenticate, requireRole('SUPER_ADMIN', 'ADMIN'), CalculatorController.getAllCalculations)

export default router
