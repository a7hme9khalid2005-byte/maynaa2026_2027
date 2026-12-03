"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const calculator_controller_js_1 = require("./calculator.controller.js");
const auth_middleware_js_1 = require("../../middlewares/auth.middleware.js");
const role_middleware_js_1 = require("../../middlewares/role.middleware.js");
const router = (0, express_1.Router)();
// Public or optional auth for calculating
router.post('/calculate', auth_middleware_js_1.optionalAuthenticate, calculator_controller_js_1.CalculatorController.calculate);
// Authenticated user history
router.get('/history', auth_middleware_js_1.authenticate, calculator_controller_js_1.CalculatorController.getHistory);
// Delete calculation
router.delete('/:id', auth_middleware_js_1.authenticate, calculator_controller_js_1.CalculatorController.deleteCalculation);
// Admin route
router.get('/admin/all', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), calculator_controller_js_1.CalculatorController.getAllCalculations);
exports.default = router;
