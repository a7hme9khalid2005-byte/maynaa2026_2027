"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CalculatorService = void 0;
const prisma_js_1 = require("../../config/prisma.js");
const prisma_util_js_1 = require("../../utils/prisma.util.js");
class CalculatorService {
    static async calculate(data, userId) {
        const goodsValue = Number(data.goodsValue) || 0;
        const freightCost = Number(data.freightCost) || 0;
        const insuranceCost = Number(data.insuranceCost) || 0;
        const customsRate = Number(data.customsRate) || 0;
        const portHandlingFee = Number(data.portHandlingFee) || 0;
        const clearanceFee = Number(data.clearanceFee) || 0;
        const vatRate = data.vatRate !== undefined ? Number(data.vatRate) : 15.0;
        const currency = data.currency || 'USD';
        // 1. CIF Value = FOB Goods Value + Freight + Insurance
        const cifValue = Number((goodsValue + freightCost + insuranceCost).toFixed(2));
        // 2. Customs Duty = CIF * Customs Rate (%)
        const customsDuty = Number((cifValue * (customsRate / 100)).toFixed(2));
        // 3. Taxable Base for VAT = CIF + Customs Duty + Port Handling + Customs Clearance
        const taxableBase = cifValue + customsDuty + portHandlingFee + clearanceFee;
        // 4. VAT = Taxable Base * VAT Rate (%)
        const vatAmount = Number((taxableBase * (vatRate / 100)).toFixed(2));
        // 5. Total Landed Cost
        const totalLandedCost = Number((taxableBase + vatAmount).toFixed(2));
        let savedRecord = null;
        if (data.saveToDb || userId) {
            savedRecord = await prisma_js_1.prisma.landedCostCalculation.create({
                data: {
                    userId: userId || null,
                    itemDescription: data.itemDescription || 'شحنة بضائع عامة',
                    goodsValue,
                    freightCost,
                    insuranceCost,
                    cifValue,
                    customsRate,
                    customsDuty,
                    portHandlingFee,
                    clearanceFee,
                    vatRate,
                    vatAmount,
                    totalLandedCost,
                    currency,
                },
            });
        }
        return {
            calculation: {
                goodsValue,
                freightCost,
                insuranceCost,
                cifValue,
                customsRate,
                customsDuty,
                portHandlingFee,
                clearanceFee,
                vatRate,
                vatAmount,
                totalLandedCost,
                currency,
                itemDescription: data.itemDescription || 'شحنة بضائع عامة',
            },
            savedRecord,
        };
    }
    static async getUserCalculations(userId) {
        return prisma_js_1.prisma.landedCostCalculation.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take: 50,
        });
    }
    static async deleteCalculation(id, userId) {
        const validId = (0, prisma_util_js_1.assertValidObjectId)(id, 'معرّف الحسبة غير صالح');
        const whereClause = { id: validId };
        if (userId) {
            whereClause.userId = userId;
        }
        return prisma_js_1.prisma.landedCostCalculation.delete({
            where: whereClause,
        });
    }
    static async getAllCalculations() {
        return prisma_js_1.prisma.landedCostCalculation.findMany({
            include: {
                user: {
                    select: {
                        id: true,
                        fullName: true,
                        email: true,
                        phone: true,
                        companyProfile: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
            take: 100,
        });
    }
}
exports.CalculatorService = CalculatorService;
