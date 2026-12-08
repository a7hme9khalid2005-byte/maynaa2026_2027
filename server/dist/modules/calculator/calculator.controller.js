"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CalculatorController = void 0;
const calculator_service_js_1 = require("./calculator.service.js");
const response_util_js_1 = require("../../utils/response.util.js");
const prisma_util_js_1 = require("../../utils/prisma.util.js");
class CalculatorController {
    static async calculate(req, res) {
        try {
            const { goodsValue, freightCost, insuranceCost, customsRate, portHandlingFee, clearanceFee, vatRate, currency, itemDescription, saveToDb, } = req.body;
            if (goodsValue === undefined || freightCost === undefined || customsRate === undefined) {
                return (0, response_util_js_1.sendError)(res, 'يرجى تقديم قيمة البضاعة وتكلفة الشحن ونسبة الجمارك', 400);
            }
            const userId = req.user?.id;
            const result = await calculator_service_js_1.CalculatorService.calculate({
                goodsValue,
                freightCost,
                insuranceCost,
                customsRate,
                portHandlingFee,
                clearanceFee,
                vatRate,
                currency,
                itemDescription,
                saveToDb,
            }, userId);
            return (0, response_util_js_1.sendSuccess)(res, result, 'تم حساب تكلفة الاستيراد الواصلة بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر إتمام حساب التكلفة', 400);
        }
    }
    static async getHistory(req, res) {
        try {
            if (!req.user?.id) {
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            }
            const history = await calculator_service_js_1.CalculatorService.getUserCalculations(req.user.id);
            return (0, response_util_js_1.sendSuccess)(res, history, 'تم جلب سجل الحسابات بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر جلب سجل الحسابات', 400);
        }
    }
    static async deleteCalculation(req, res) {
        try {
            const { id } = req.params;
            const userId = req.user?.id;
            await calculator_service_js_1.CalculatorService.deleteCalculation(id, (0, prisma_util_js_1.isAdminRole)(req.user?.role) ? undefined : userId);
            return (0, response_util_js_1.sendSuccess)(res, null, 'تم حذف الحسبة بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر حذف الحسبة', 400);
        }
    }
    static async getAllCalculations(req, res) {
        try {
            if (!(0, prisma_util_js_1.isAdminRole)(req.user?.role)) {
                return (0, response_util_js_1.sendError)(res, 'غير مصرح لك بالوصول', 403);
            }
            const calculations = await calculator_service_js_1.CalculatorService.getAllCalculations();
            return (0, response_util_js_1.sendSuccess)(res, calculations, 'تم جلب جميع العمليات بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر جلب العمليات', 400);
        }
    }
}
exports.CalculatorController = CalculatorController;
