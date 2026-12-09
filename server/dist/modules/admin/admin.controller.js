"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminController = void 0;
const admin_service_js_1 = require("./admin.service.js");
const response_util_js_1 = require("../../utils/response.util.js");
function parseBoundedLimit(raw, fallback, min = 1, max = 100) {
    const parsed = Number.parseInt(String(raw ?? ''), 10);
    if (!Number.isFinite(parsed))
        return fallback;
    return Math.min(Math.max(parsed, min), max);
}
class AdminController {
    static async getKPIs(_req, res) {
        try {
            const kpis = await admin_service_js_1.AdminService.getDashboardKPIs();
            return (0, response_util_js_1.sendSuccess)(res, kpis, 'تم استرجاع إحصائيات لوحة التحكم');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر استرجاع إحصائيات لوحة التحكم', 400);
        }
    }
    static async getConfig(_req, res) {
        try {
            const config = await admin_service_js_1.AdminService.getPlatformConfig();
            return (0, response_util_js_1.sendSuccess)(res, config, 'تم استرجاع إعدادات المنصة');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر استرجاع إعدادات المنصة', 400);
        }
    }
    static async updateCommissions(req, res) {
        try {
            const sea = Number(req.body?.commissionSea);
            const air = Number(req.body?.commissionAir);
            const land = Number(req.body?.commissionLand);
            const custom = Number(req.body?.commissionCustom);
            if (![sea, air, land, custom].every((v) => Number.isFinite(v) && v >= 0 && v <= 100)) {
                return (0, response_util_js_1.sendError)(res, 'يرجى إدخال نسب عمولة صالحة بين 0 و 100', 400);
            }
            const updated = await admin_service_js_1.AdminService.updateCommissions({
                commissionSea: sea,
                commissionAir: air,
                commissionLand: land,
                commissionCustom: custom,
            });
            return (0, response_util_js_1.sendSuccess)(res, updated, 'تم تحديث نسب العمولات بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر تحديث نسب العمولات', 400);
        }
    }
    static async updatePolicy(req, res) {
        try {
            const { termsText, privacyText, faqsText, faqs, emailGatewayEnabled, emailGatewayAddress, smsGatewayEnabled, smsGatewaySender, webhookEnabled, webhookUrl, } = req.body;
            let normalizedFaqs;
            if (faqs !== undefined) {
                if (Array.isArray(faqs)) {
                    normalizedFaqs = JSON.stringify(faqs);
                }
                else if (typeof faqs === 'string') {
                    try {
                        const parsed = JSON.parse(faqs);
                        if (!Array.isArray(parsed)) {
                            return (0, response_util_js_1.sendError)(res, 'صيغة الأسئلة الشائعة غير صالحة', 400);
                        }
                        normalizedFaqs = JSON.stringify(parsed);
                    }
                    catch {
                        return (0, response_util_js_1.sendError)(res, 'صيغة JSON للأسئلة الشائعة غير صالحة', 400);
                    }
                }
                else {
                    return (0, response_util_js_1.sendError)(res, 'صيغة الأسئلة الشائعة غير مدعومة', 400);
                }
            }
            const trimmedEmail = typeof emailGatewayAddress === 'string' ? emailGatewayAddress.trim() : undefined;
            if (trimmedEmail !== undefined && trimmedEmail.length > 0 && !trimmedEmail.includes('@')) {
                return (0, response_util_js_1.sendError)(res, 'البريد الإلكتروني المعتمد للبوابة غير صالح', 400);
            }
            const trimmedSms = typeof smsGatewaySender === 'string' ? smsGatewaySender.trim() : undefined;
            const trimmedWebhook = typeof webhookUrl === 'string' ? webhookUrl.trim() : undefined;
            if (trimmedWebhook !== undefined && trimmedWebhook.length > 0 && !/^https?:\/\//i.test(trimmedWebhook)) {
                return (0, response_util_js_1.sendError)(res, 'رابط Webhooks غير صالح، يجب أن يبدأ بـ http:// أو https://', 400);
            }
            const updated = await admin_service_js_1.AdminService.updatePolicy({
                termsText,
                privacyText,
                faqsText,
                faqs: normalizedFaqs,
                emailGatewayEnabled: typeof emailGatewayEnabled === 'boolean' ? emailGatewayEnabled : undefined,
                emailGatewayAddress: trimmedEmail,
                smsGatewayEnabled: typeof smsGatewayEnabled === 'boolean' ? smsGatewayEnabled : undefined,
                smsGatewaySender: trimmedSms,
                webhookEnabled: typeof webhookEnabled === 'boolean' ? webhookEnabled : undefined,
                webhookUrl: trimmedWebhook,
            });
            return (0, response_util_js_1.sendSuccess)(res, updated, 'تم تحديث نصوص السياسات والشروط وبوابات الربط بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر تحديث نسب العمولات', 400);
        }
    }
    static async search(req, res) {
        try {
            const { q } = req.query;
            const results = await admin_service_js_1.AdminService.globalSearch(q || '');
            return (0, response_util_js_1.sendSuccess)(res, results, 'نتائج البحث السريع');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب الإدارة', 400);
        }
    }
    static async getUsers(_req, res) {
        try {
            const users = await admin_service_js_1.AdminService.getUsers();
            return (0, response_util_js_1.sendSuccess)(res, users, 'تم استرجاع قائمة المستخدمين من قاعدة البيانات');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب الإدارة', 400);
        }
    }
    static async updateUserStatus(req, res) {
        try {
            const { id } = req.params;
            const { status, rejectionReason, sendNotification } = req.body;
            const updated = await admin_service_js_1.AdminService.updateUserStatus(id, status, {
                rejectionReason,
                sendNotification,
            });
            return (0, response_util_js_1.sendSuccess)(res, updated, 'تم تحديث حالة المستخدم بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر تحديث حالة المستخدم', 400);
        }
    }
    static async updateUserPermissions(req, res) {
        try {
            const { id } = req.params;
            const { permissions } = req.body;
            const updated = await admin_service_js_1.AdminService.updateUserPermissions(id, permissions);
            return (0, response_util_js_1.sendSuccess)(res, updated, 'تم حفظ صلاحيات المستخدم بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر حفظ صلاحيات المستخدم', 400);
        }
    }
    static async deleteUser(req, res) {
        try {
            const { id } = req.params;
            await admin_service_js_1.AdminService.deleteUser(id);
            return (0, response_util_js_1.sendSuccess)(res, null, 'تم حذف المستخدم من قاعدة البيانات بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر حذف المستخدم', 400);
        }
    }
    static async getSupportTickets(req, res) {
        try {
            const { type } = req.query;
            const tickets = await admin_service_js_1.AdminService.getSupportTickets(type);
            return (0, response_util_js_1.sendSuccess)(res, tickets, 'تم استرجاع تذاكر الدعم والرسائل الموحدة');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب الإدارة', 400);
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
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر تحديث نسب العمولات', 400);
        }
    }
    static async createSupportTicket(req, res) {
        try {
            const created = await admin_service_js_1.AdminService.createSupportTicket(req.body);
            return (0, response_util_js_1.sendSuccess)(res, created, 'تم إنشاء تذكرة دعم أو رسالة جديدة بنجاح', 201);
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر تحديث نسب العمولات', 400);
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
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر إرسال الرسالة حالياً', 400);
        }
    }
    static async getActivityLogs(req, res) {
        try {
            const limit = parseBoundedLimit(req.query.limit, 10, 1, 100);
            const logs = await admin_service_js_1.AdminService.getActivityLogs(limit);
            return (0, response_util_js_1.sendSuccess)(res, logs, 'تم استرجاع سجل الأنشطة الحية');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر استرجاع سجل الأنشطة', 400);
        }
    }
    static async getInvoices(req, res) {
        try {
            const limit = parseBoundedLimit(req.query.limit, 20, 1, 100);
            const invoices = await admin_service_js_1.AdminService.getInvoices(limit);
            return (0, response_util_js_1.sendSuccess)(res, invoices, 'تم استرجاع الفواتير المعتمدة');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر استرجاع الفواتير', 400);
        }
    }
    static async getPlatformBankAccounts(_req, res) {
        try {
            const accounts = await admin_service_js_1.AdminService.getPlatformBankAccounts();
            return (0, response_util_js_1.sendSuccess)(res, accounts, 'تم استرجاع الحسابات البنكية للمنصة');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر استرجاع الحسابات البنكية', 400);
        }
    }
    static async createPlatformBankAccount(req, res) {
        try {
            const created = await admin_service_js_1.AdminService.createPlatformBankAccount(req.body || {});
            return (0, response_util_js_1.sendSuccess)(res, created, 'تمت إضافة الحساب البنكي للمنصة بنجاح', 201);
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر إضافة الحساب البنكي', 400);
        }
    }
    static async updatePlatformBankAccount(req, res) {
        try {
            const { id } = req.params;
            const updated = await admin_service_js_1.AdminService.updatePlatformBankAccount(id, req.body || {});
            return (0, response_util_js_1.sendSuccess)(res, updated, 'تم تحديث الحساب البنكي للمنصة بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر تحديث الحساب البنكي', 400);
        }
    }
    static async deletePlatformBankAccount(req, res) {
        try {
            const { id } = req.params;
            const result = await admin_service_js_1.AdminService.deletePlatformBankAccount(id);
            const msg = result.deactivated
                ? 'تم تعطيل الحساب البنكي لوجود حوالات مرتبطة به'
                : 'تم حذف الحساب البنكي بنجاح';
            return (0, response_util_js_1.sendSuccess)(res, result, msg);
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر حذف الحساب البنكي', 400);
        }
    }
    static async deleteRfq(req, res) {
        try {
            const { id } = req.params;
            const result = await admin_service_js_1.AdminService.deleteRfq(id);
            return (0, response_util_js_1.sendSuccess)(res, result, 'تم حذف طلب التسعير بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر حذف طلب التسعير', 400);
        }
    }
    static async deleteBankTransfer(req, res) {
        try {
            const { id } = req.params;
            const result = await admin_service_js_1.AdminService.deleteBankTransfer(id);
            return (0, response_util_js_1.sendSuccess)(res, result, 'تم حذف الحوالة البنكية بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر حذف الحوالة البنكية', 400);
        }
    }
}
exports.AdminController = AdminController;
