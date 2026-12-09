"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const admin_controller_js_1 = require("./admin.controller.js");
const auth_middleware_js_1 = require("../../middlewares/auth.middleware.js");
const role_middleware_js_1 = require("../../middlewares/role.middleware.js");
const router = (0, express_1.Router)();
const publicContactLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { success: false, message: 'تم إرسال عدة رسائل مؤخراً، يرجى المحاولة لاحقاً' },
});
router.post('/support/public', publicContactLimiter, admin_controller_js_1.AdminController.createPublicContactTicket);
router.get('/kpis', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.getKPIs);
router.get('/users', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.getUsers);
router.patch('/users/:id/status', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.updateUserStatus);
router.patch('/users/:id/permissions', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.updateUserPermissions);
router.delete('/users/:id', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.deleteUser);
router.get('/config', auth_middleware_js_1.authenticate, admin_controller_js_1.AdminController.getConfig);
router.put('/commissions', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.updateCommissions);
router.put('/policy', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.updatePolicy);
router.get('/bank-accounts', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.getPlatformBankAccounts);
router.post('/bank-accounts', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.createPlatformBankAccount);
router.put('/bank-accounts/:id', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.updatePlatformBankAccount);
router.delete('/bank-accounts/:id', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.deletePlatformBankAccount);
router.get('/search', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.search);
router.get('/support/tickets', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.getSupportTickets);
router.patch('/support/tickets/:id', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.updateSupportTicket);
router.post('/support/tickets', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.createSupportTicket);
router.get('/activities', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.getActivityLogs);
router.get('/invoices', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN', 'ADMIN'), admin_controller_js_1.AdminController.getInvoices);
router.delete('/rfqs/:id', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN'), admin_controller_js_1.AdminController.deleteRfq);
router.delete('/transfers/:id', auth_middleware_js_1.authenticate, (0, role_middleware_js_1.requireRole)('SUPER_ADMIN'), admin_controller_js_1.AdminController.deleteBankTransfer);
exports.default = router;
