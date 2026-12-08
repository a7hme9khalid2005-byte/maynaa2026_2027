"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RFQController = void 0;
const rfq_service_js_1 = require("./rfq.service.js");
const response_util_js_1 = require("../../utils/response.util.js");
class RFQController {
    static async createRFQ(req, res) {
        try {
            const { sector, originCity, destinationCity, cargoDetails, weightKg, budgetMax, deadlineDate } = req.body;
            const parsedWeight = weightKg !== undefined && weightKg !== '' ? Number(weightKg) : undefined;
            const parsedBudget = budgetMax !== undefined && budgetMax !== '' ? Number(budgetMax) : undefined;
            const rfq = await rfq_service_js_1.RFQService.createRFQ({
                importerId: req.user.id,
                sector,
                originCity,
                destinationCity,
                cargoDetails: typeof cargoDetails === 'object' ? JSON.stringify(cargoDetails) : cargoDetails,
                weightKg: parsedWeight,
                budgetMax: parsedBudget,
                deadlineDate,
            });
            return (0, response_util_js_1.sendSuccess)(res, rfq, 'تم إنشاء طلب التسعير بنجاح', 201);
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب التسعير', 400);
        }
    }
    static async getOpenMarketRFQs(_req, res) {
        try {
            const rfqs = await rfq_service_js_1.RFQService.getOpenMarketRFQs();
            return (0, response_util_js_1.sendSuccess)(res, rfqs, 'تم استرجاع طلبات التسعير المتاحة في السوق');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب التسعير', 400);
        }
    }
    static async getMyRFQs(req, res) {
        try {
            const rfqs = await rfq_service_js_1.RFQService.getMyRFQs(req.user.id);
            return (0, response_util_js_1.sendSuccess)(res, rfqs, 'تم استرجاع طلبات التسعير الخاصة بك بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب التسعير', 400);
        }
    }
    static async getProviderQuotes(req, res) {
        try {
            const quotes = await rfq_service_js_1.RFQService.getProviderQuotes(req.user.id);
            return (0, response_util_js_1.sendSuccess)(res, quotes, 'تم استرجاع عروض الأسعار المقدمة بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب التسعير', 400);
        }
    }
    static async submitQuote(req, res) {
        try {
            const { rfqId, price, transitDays, notes, carrier, pickupDate, validityDays, costBreakdown } = req.body;
            const quote = await rfq_service_js_1.RFQService.submitQuote({
                rfqId,
                providerId: req.user.id,
                price: parseFloat(price),
                transitDays: parseInt(transitDays, 10),
                notes,
                carrier,
                pickupDate,
                validityDays,
                costBreakdown,
            });
            return (0, response_util_js_1.sendSuccess)(res, quote, 'تم تقديم عرض السعر بنجاح', 201);
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب التسعير', 400);
        }
    }
    static async acceptQuote(req, res) {
        try {
            const { id } = req.params;
            const result = await rfq_service_js_1.RFQService.acceptQuote(id, req.user.id);
            return (0, response_util_js_1.sendSuccess)(res, result, 'تم اعتماد العرض وإنشاء الشحنة');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب التسعير', 400);
        }
    }
    static async rejectQuote(req, res) {
        try {
            const { id } = req.params;
            const result = await rfq_service_js_1.RFQService.rejectQuote(id, req.user.id, req.user.role);
            return (0, response_util_js_1.sendSuccess)(res, result, 'تم رفض العرض بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر رفض العرض', 400);
        }
    }
}
exports.RFQController = RFQController;
