"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminController = void 0;
const admin_service_js_1 = require("./admin.service.js");
const response_util_js_1 = require("../../utils/response.util.js");
class AdminController {
    static async getKPIs(_req, res) {
        try {
            const kpis = await admin_service_js_1.AdminService.getDashboardKPIs();
            return (0, response_util_js_1.sendSuccess)(res, kpis, 'تم استرجاع إحصائيات لوحة التحكم');
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message);
        }
    }
    static async getConfig(_req, res) {
        try {
            const config = await admin_service_js_1.AdminService.getPlatformConfig();
            return (0, response_util_js_1.sendSuccess)(res, config, 'تم استرجاع إعدادات المنصة');
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message);
        }
    }
    static async updateCommissions(req, res) {
        try {
            const { commissionSea, commissionAir, commissionLand, commissionCustom } = req.body;
            const updated = await admin_service_js_1.AdminService.updateCommissions({
                commissionSea: parseFloat(commissionSea),
                commissionAir: parseFloat(commissionAir),
                commissionLand: parseFloat(commissionLand),
                commissionCustom: parseFloat(commissionCustom),
            });
            return (0, response_util_js_1.sendSuccess)(res, updated, 'تم تحديث نسب العمولات بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message);
        }
    }
    static async updatePolicy(req, res) {
        try {
            const { termsText, privacyText, emailGatewayEnabled, emailGatewayAddress, smsGatewayEnabled, smsGatewaySender, webhookEnabled, webhookUrl, } = req.body;
            const updated = await admin_service_js_1.AdminService.updatePolicy({
                termsText,
                privacyText,
                emailGatewayEnabled,
                emailGatewayAddress,
                smsGatewayEnabled,
                smsGatewaySender,
                webhookEnabled,
                webhookUrl,
            });
            return (0, response_util_js_1.sendSuccess)(res, updated, 'تم تحديث نصوص السياسات والشروط وبوابات الربط بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message);
        }
    }
    static async search(req, res) {
        try {
            const { q } = req.query;
            const results = await admin_service_js_1.AdminService.globalSearch(q || '');
            return (0, response_util_js_1.sendSuccess)(res, results, 'نتائج البحث السريع');
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message);
        }
    }
    static async getUsers(_req, res) {
        try {
            const users = await admin_service_js_1.AdminService.getUsers();
            return (0, response_util_js_1.sendSuccess)(res, users, 'تم استرجاع قائمة المستخدمين من قاعدة البيانات');
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message);
        }
    }
    static async updateUserStatus(req, res) {
        try {
            const { id } = req.params;
            const { status } = req.body;
            const updated = await admin_service_js_1.AdminService.updateUserStatus(id, status);
            return (0, response_util_js_1.sendSuccess)(res, updated, 'تم تحديث حالة المستخدم بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message, err.status || 400);
        }
    }
    static async deleteUser(req, res) {
        try {
            const { id } = req.params;
            await admin_service_js_1.AdminService.deleteUser(id);
            return (0, response_util_js_1.sendSuccess)(res, null, 'تم حذف المستخدم من قاعدة البيانات بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message, err.status || 400);
        }
    }
    static async getSupportTickets(req, res) {
        try {
            const { type } = req.query;
            const tickets = await admin_service_js_1.AdminService.getSupportTickets(type);
            return (0, response_util_js_1.sendSuccess)(res, tickets, 'تم استرجاع تذاكر الدعم والرسائل الموحدة');
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message);
        }
    }
    static async updateSupportTicket(req, res) {
        try {
            const { id } = req.params;
            const { status, reply, agentName } = req.body;
            const updated = await admin_service_js_1.AdminService.updateSupportTicket(id, { status, reply, agentName });
            return (0, response_util_js_1.sendSuccess)(res, updated, 'تم تحديث تذكرة الدعم الفني بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message, err.status || 400);
        }
    }
    static async createSupportTicket(req, res) {
        try {
            const created = await admin_service_js_1.AdminService.createSupportTicket(req.body);
            return (0, response_util_js_1.sendSuccess)(res, created, 'تم إنشاء تذكرة دعم أو رسالة جديدة بنجاح', 201);
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message, err.status || 400);
        }
    }
    static async createPublicContactTicket(req, res) {
        try {
            const fullName = String(req.body?.fullName || req.body?.clientName || '').trim();
            const email = String(req.body?.email || '').trim();
            const subject = String(req.body?.subject || 'استفسار عبر نموذج اتصل بنا').trim();
            const message = String(req.body?.message || req.body?.content || '').trim();
            if (fullName.length < 2 || !email.includes('@') || message.length < 3) {
                return (0, response_util_js_1.sendError)(res, 'يرجى تعبئة الاسم والبريد الإلكتروني ونص الرسالة بشكل صحيح', 400);
            }
            const created = await admin_service_js_1.AdminService.createSupportTicket({
                subject: subject.slice(0, 140),
                clientName: `${fullName.slice(0, 80)} (${email.slice(0, 120)})`,
                content: message.slice(0, 2000),
                type: 'chat',
                priority: 'NORMAL',
                status: 'NEW',
            });
            return (0, response_util_js_1.sendSuccess)(res, created, 'تم استلام رسالتك بنجاح وسيتواصل معك فريقنا قريباً', 201);
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message || 'تعذر إرسال الرسالة حالياً', err.status || 400);
        }
    }
    static async getActivityLogs(req, res) {
        try {
            const limit = req.query.limit ? parseInt(req.query.limit) : 10;
            const logs = await admin_service_js_1.AdminService.getActivityLogs(limit);
            return (0, response_util_js_1.sendSuccess)(res, logs, 'تم استرجاع سجل الأنشطة الحية');
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message);
        }
    }
    static async getInvoices(req, res) {
        try {
            const limit = req.query.limit ? parseInt(req.query.limit) : 20;
            const invoices = await admin_service_js_1.AdminService.getInvoices(limit);
            return (0, response_util_js_1.sendSuccess)(res, invoices, 'تم استرجاع الفواتير المعتمدة');
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message);
        }
    }
}
exports.AdminController = AdminController;
