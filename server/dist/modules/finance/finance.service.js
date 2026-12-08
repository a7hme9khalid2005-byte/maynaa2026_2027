"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FinanceService = void 0;
const prisma_js_1 = require("../../config/prisma.js");
const zatca_util_js_1 = require("../../utils/zatca.util.js");
const prisma_util_js_1 = require("../../utils/prisma.util.js");
const env_js_1 = require("../../config/env.js");
const GARBLED_TEST_PATTERN = /(تكسن|تجرب|njkb|nljn|nbmn|test)/i;
const BIDI_MARKS_REGEX = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
function isGarbledFinancialText(value) {
    const clean = String(value || '').replace(BIDI_MARKS_REGEX, '').trim();
    if (!clean)
        return false;
    return GARBLED_TEST_PATTERN.test(clean);
}
class FinanceService {
    // 1. فحص حالة الفترة التجريبية (3 أيام مجانية) ونسبة العمولة للمستخدم
    static async getUserTrialStatus(userId) {
        const user = await prisma_js_1.prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, createdAt: true, trialEndsAt: true, role: true },
        });
        if (!user) {
            throw new Error('المستخدم غير موجود');
        }
        let trialEnd = user.trialEndsAt;
        if (!trialEnd) {
            // إذا لم يكن محدداً مسبقاً، تحسب 3 أيام من تاريخ إنشاء الحساب
            trialEnd = new Date(user.createdAt.getTime() + 3 * 24 * 60 * 60 * 1000);
            await prisma_js_1.prisma.user.update({
                where: { id: userId },
                data: { trialEndsAt: trialEnd },
            });
        }
        const now = new Date();
        const isTrialActive = now < trialEnd;
        const remainingMs = trialEnd.getTime() - now.getTime();
        const daysRemaining = isTrialActive ? Math.ceil(remainingMs / (1000 * 60 * 60 * 24)) : 0;
        const hoursRemaining = isTrialActive ? Math.ceil(remainingMs / (1000 * 60 * 60)) : 0;
        // العمولة 0% خلال فترة الـ 3 أيام المجانية، و2.5% بعد انتهائها
        const commissionRate = isTrialActive ? 0.0 : 0.025;
        return {
            isTrialActive,
            daysRemaining,
            hoursRemaining,
            trialEndsAt: trialEnd,
            commissionRate,
            commissionPercentage: isTrialActive ? 0.0 : 2.5,
        };
    }
    // 2. استرجاع بيانات الحساب البنكي لمزود الخدمة الخاص بالشحنة (التحويل البنكي الخارجي)
    static async getProviderBankDetails(shipmentId, user) {
        const trimmed = (shipmentId || '').trim();
        const shipment = await prisma_js_1.prisma.shipment.findFirst({
            where: (0, prisma_util_js_1.isValidObjectId)(trimmed) ? { id: trimmed } : { trackingNumber: trimmed },
            include: {
                provider: {
                    select: {
                        id: true,
                        fullName: true,
                        phone: true,
                        companyProfile: true,
                    },
                },
            },
        });
        if (!shipment) {
            const err = new Error('الشحنة غير موجودة');
            err.status = 404;
            throw err;
        }
        const role = (user.role || '').toUpperCase();
        const isAdmin = role === 'SUPER_ADMIN' || role === 'ADMIN';
        if (!isAdmin && shipment.importerId !== user.id && shipment.providerId !== user.id) {
            const err = new Error('غير مصرح لك بالوصول إلى بيانات البنك لهذه الشحنة');
            err.status = 403;
            throw err;
        }
        const profile = shipment.provider.companyProfile;
        return {
            providerId: shipment.provider.id,
            companyName: profile?.companyNameAr || shipment.provider.fullName,
            bankName: profile?.bankName || 'مصرف الراجحي',
            ibanNumber: profile?.ibanNumber || 'SA4480000123456789012345',
            crNumber: profile?.crNumber || '1010000000',
        };
    }
    // استرجاع سجل الحوالات البنكية الخاصة بالمستورد الحالي
    static async getImporterTransfers(importerId) {
        return prisma_js_1.prisma.bankTransferTransaction.findMany({
            where: { payerId: importerId },
            include: {
                invoice: {
                    include: {
                        shipment: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    // 3. رفع المستورد لإشعار التحويل البنكي الخارجي وإرساله لتدقيق الأدمن أولاً
    static async submitTransferToAdmin(params) {
        let invoice = null;
        if (params.invoiceId && params.invoiceId.trim()) {
            const ref = params.invoiceId.trim();
            const orConditions = [
                { invoiceNumber: ref },
                { shipment: { trackingNumber: ref } },
            ];
            if ((0, prisma_util_js_1.isValidObjectId)(ref)) {
                orConditions.unshift({ id: ref }, { shipmentId: ref });
            }
            invoice = await prisma_js_1.prisma.invoice.findFirst({
                where: {
                    OR: orConditions,
                },
                include: {
                    shipment: {
                        include: {
                            provider: {
                                include: { companyProfile: true },
                            },
                        },
                    },
                },
            });
        }
        if (invoice && invoice.shipment && invoice.shipment.importerId !== params.payerId) {
            throw new Error('غير مصرح لك بإرسال حوالة لفاتورة مستخدم آخر');
        }
        // إذا لم تكن الفاتورة محددة، نربطها بأحدث شحنة مملوكة للمستورد نفسه
        if (!invoice) {
            const shipment = await prisma_js_1.prisma.shipment.findFirst({
                where: { importerId: params.payerId },
                include: {
                    invoice: true,
                    provider: { include: { companyProfile: true } },
                },
                orderBy: { createdAt: 'desc' },
            });
            if (!shipment) {
                throw new Error('لا توجد شحنة أو فاتورة مرتبطة بحسابك، يرجى إنشاء طلب شحن أولاً');
            }
            if (shipment.invoice) {
                invoice = await prisma_js_1.prisma.invoice.findUnique({
                    where: { id: shipment.invoice.id },
                    include: {
                        shipment: {
                            include: {
                                provider: { include: { companyProfile: true } },
                            },
                        },
                    },
                });
            }
            else {
                const invSubtotal = params.subtotalAmount || 1000.0;
                const invTax = parseFloat((invSubtotal * 0.15).toFixed(2));
                const invTotal = parseFloat((invSubtotal + invTax).toFixed(2));
                invoice = await prisma_js_1.prisma.invoice.create({
                    data: {
                        invoiceNumber: `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`,
                        shipmentId: shipment.id,
                        subtotal: invSubtotal,
                        taxAmount: invTax,
                        totalAmount: invTotal,
                        currency: params.currency || 'USD',
                        commissionRate: 0.025,
                        commissionAmount: parseFloat((invSubtotal * 0.025).toFixed(2)),
                        providerPayoutNet: invSubtotal,
                        paymentStatus: 'UNPAID',
                    },
                    include: {
                        shipment: {
                            include: {
                                provider: { include: { companyProfile: true } },
                            },
                        },
                    },
                });
            }
        }
        if (!invoice) {
            throw new Error('تعذر إيجاد أو إنشاء فاتورة للحوالة');
        }
        if (invoice.paymentStatus === 'PAID_TO_PROVIDER' ||
            invoice.paymentStatus === 'ESCROW_HOLD') {
            throw new Error('تم سداد هذه الفاتورة وتأكيدها مسبقاً');
        }
        // فحص الفترة التجريبية للعميل
        const trialStatus = await this.getUserTrialStatus(params.payerId);
        const currency = params.currency || invoice.currency || 'USD';
        const invoiceSubtotal = Number(invoice.subtotal || params.subtotalAmount || 1000.0);
        const invoiceTax = Number(invoice.taxAmount ?? parseFloat((invoiceSubtotal * 0.15).toFixed(2)));
        const invoiceTotal = parseFloat((invoiceSubtotal + invoiceTax).toFixed(2));
        const subtotal = params.subtotalAmount || invoiceSubtotal;
        const commissionRate = trialStatus.commissionRate; // 0.0 أو 0.025
        const commissionAmount = parseFloat((subtotal * commissionRate).toFixed(2));
        const totalAmount = params.transferAmount || parseFloat((subtotal + commissionAmount).toFixed(2));
        const provider = invoice.shipment.provider;
        const profile = provider.companyProfile;
        // إنشاء سجل الحوالة البنكية الموجهة لتدقيق الأدمن أولاً
        const transfer = await prisma_js_1.prisma.bankTransferTransaction.create({
            data: {
                invoiceId: invoice.id,
                payerId: params.payerId,
                recipientProviderId: provider.id,
                recipientBankName: profile?.bankName || 'مصرف الراجحي',
                recipientIban: profile?.ibanNumber || 'SA4480000123456789012345',
                recipientName: profile?.companyNameAr || provider.fullName,
                senderBankName: params.senderBankName,
                senderAccountName: params.senderAccountName,
                transferRefNumber: params.transferRefNumber,
                currency,
                subtotalAmount: subtotal,
                isTrialPeriod: trialStatus.isTrialActive,
                commissionRate,
                commissionAmount,
                transferAmount: totalAmount,
                transferDate: params.transferDate,
                receiptFileUrl: params.receiptFileUrl,
                status: 'SUBMITTED_TO_ADMIN', // في انتظار تدقيق الأدمن أولاً
            },
        });
        // تحديث حالة الفاتورة مع الحفاظ على دقة الإجمالي الضريبي (الأساسي + الضريبة)
        await prisma_js_1.prisma.invoice.update({
            where: { id: invoice.id },
            data: {
                currency,
                subtotal: invoiceSubtotal,
                taxAmount: invoiceTax,
                totalAmount: invoiceTotal,
                isTrialPeriod: trialStatus.isTrialActive,
                commissionRate,
                commissionAmount,
                paymentStatus: 'SUBMITTED_TO_ADMIN',
            },
        });
        // تسجيل إشعار فوري لمدير المنصة بتسلم إشعار تحويل جديد
        try {
            await prisma_js_1.prisma.notification.create({
                data: {
                    title: 'طلب تحويل بنكي جديد قيد التدقيق',
                    message: `تم رفع إشعار تحويل برقم مرجعي: ${params.transferRefNumber} بمبلغ ${totalAmount} ${currency}`,
                    type: 'PAYMENT',
                    targetRole: 'SUPER_ADMIN',
                    link: '/admin/finance',
                },
            });
        }
        catch { }
        return {
            transfer,
            shipmentId: invoice.shipmentId,
            trialStatus,
            message: 'تم إرسال إشعار التحويل بنجاح إلى الإدارة للتدقيق قبل إحالته لمزود الخدمة',
        };
    }
    // 4. استرجاع الحوالات المعلقة لتدقيق الأدمن
    static async getAdminPendingTransfers() {
        return prisma_js_1.prisma.bankTransferTransaction.findMany({
            where: {
                status: 'SUBMITTED_TO_ADMIN',
            },
            include: {
                invoice: {
                    include: { shipment: true },
                },
                payer: {
                    select: { id: true, fullName: true, email: true, phone: true, trialEndsAt: true },
                },
                recipientProvider: {
                    select: { id: true, fullName: true, phone: true },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    // 5. تدقيق وموافقة الأدمن على الإشعار وتمريره لمزود الخدمة
    static async approveTransferByAdmin(transferId, adminId, notes) {
        const validTransferId = (0, prisma_util_js_1.assertValidObjectId)(transferId, 'معاملة التحويل غير صالحة');
        const transfer = await prisma_js_1.prisma.bankTransferTransaction.findUnique({
            where: { id: validTransferId },
            include: { invoice: true },
        });
        if (!transfer) {
            throw new Error('معاملة التحويل غير موجودة');
        }
        if (transfer.status !== 'SUBMITTED_TO_ADMIN') {
            throw new Error('هذه الحوالة ليست في حالة انتظار تدقيق الإدارة');
        }
        // تحديث حالة الحوالة إلى معتمدة من الإدارة وبانتظار تأكيد المزود
        const updatedTransfer = await prisma_js_1.prisma.bankTransferTransaction.update({
            where: { id: validTransferId },
            data: {
                status: 'APPROVED_BY_ADMIN_PENDING_PROVIDER',
                adminApprovedAt: new Date(),
                adminReviewedByUserId: adminId,
                adminNotes: notes || 'تم التحقق من صحة الإشعار واحتساب العمولة بنجاح',
            },
        });
        await prisma_js_1.prisma.invoice.update({
            where: { id: transfer.invoiceId },
            data: {
                paymentStatus: 'APPROVED_BY_ADMIN_PENDING_PROVIDER',
            },
        });
        // إرسال إشعار فوري لمزود الخدمة والمستورد
        try {
            if (transfer.recipientProviderId) {
                await prisma_js_1.prisma.notification.create({
                    data: {
                        userId: transfer.recipientProviderId,
                        targetRole: 'PROVIDER',
                        title: 'إشعار تحويل بنكي معتمد من الإدارة',
                        message: `اعتمدت الإدارة إشعار الحوالة للعملية (${transfer.transferRefNumber})، يرجى مطابقتها بحسابك البنكي`,
                        type: 'PAYMENT',
                        link: '/dashboard/payments',
                    },
                });
            }
            await prisma_js_1.prisma.notification.create({
                data: {
                    userId: transfer.payerId,
                    targetRole: 'IMPORTER',
                    title: 'تم تدقيق التحويل البنكي بنجاح',
                    message: `تم تدقيق واعتماد إشعار التحويل (${transfer.transferRefNumber}) من قِبل الإدارة`,
                    type: 'PAYMENT',
                    link: '/importer/payments',
                },
            });
        }
        catch { }
        return {
            message: 'تم تدقيق الإشعار واعتماده بنجاح وتمريره لمزود الخدمة للتحقق من حسابه البنكي',
            transfer: updatedTransfer,
            shipmentId: transfer.invoice.shipmentId,
        };
    }
    // 6. رفض الأدمن للإشعار مع كتابة السبب
    static async rejectTransferByAdmin(transferId, adminId, reason) {
        const validTransferId = (0, prisma_util_js_1.assertValidObjectId)(transferId, 'معاملة التحويل غير صالحة');
        const transfer = await prisma_js_1.prisma.bankTransferTransaction.findUnique({
            where: { id: validTransferId },
        });
        if (!transfer) {
            throw new Error('معاملة التحويل غير موجودة');
        }
        const updatedTransfer = await prisma_js_1.prisma.bankTransferTransaction.update({
            where: { id: validTransferId },
            data: {
                status: 'REJECTED_BY_ADMIN',
                rejectionReason: reason,
                adminReviewedByUserId: adminId,
                reviewedAt: new Date(),
            },
        });
        await prisma_js_1.prisma.invoice.update({
            where: { id: transfer.invoiceId },
            data: {
                paymentStatus: 'UNPAID',
            },
        });
        return {
            message: 'تم رفض الإشعار من قِبل الإدارة وإشعار المستورد بالسبب',
            transfer: updatedTransfer,
        };
    }
    // 7. استرجاع الحوالات المعلقة لمزود الخدمة (فقط المعتمدة مسبقاً من الأدمن)
    static async getProviderPendingTransfers(providerId) {
        return prisma_js_1.prisma.bankTransferTransaction.findMany({
            where: {
                recipientProviderId: providerId,
                status: 'APPROVED_BY_ADMIN_PENDING_PROVIDER',
            },
            include: {
                invoice: {
                    include: { shipment: true },
                },
                payer: {
                    select: { id: true, fullName: true, email: true, phone: true },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    // 7.1 استرجاع كافة الحوالات البنكية الواردة لمزود الخدمة (معلقة، مؤكدة، ومرفوضة)
    static async getProviderAllTransfers(providerId) {
        return prisma_js_1.prisma.bankTransferTransaction.findMany({
            where: {
                recipientProviderId: providerId,
            },
            include: {
                invoice: {
                    include: { shipment: true },
                },
                payer: {
                    select: { id: true, fullName: true, email: true, phone: true },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    // 8. تأكيد واعتماد مزود الخدمة لوصول الحوالة إلى حسابه البنكي الفعلي ⬅️ تفعيل الشحنة
    static async confirmTransferByProvider(transferId, providerId) {
        const validTransferId = (0, prisma_util_js_1.assertValidObjectId)(transferId, 'معاملة التحويل غير صالحة');
        const transfer = await prisma_js_1.prisma.bankTransferTransaction.findUnique({
            where: { id: validTransferId },
            include: {
                invoice: {
                    include: {
                        shipment: {
                            include: { provider: { include: { companyProfile: true } } },
                        },
                    },
                },
            },
        });
        if (!transfer) {
            throw new Error('معاملة التحويل غير موجودة');
        }
        if (transfer.recipientProviderId !== providerId) {
            throw new Error('غير مصرح لك باعتماد هذه الحوالة');
        }
        if (transfer.status === 'CONFIRMED_BY_PROVIDER') {
            throw new Error('تم تأكيد هذه الحوالة مسبقاً');
        }
        const providerProfile = transfer.invoice.shipment.provider.companyProfile;
        // توليد ZATCA QR Code
        const zatcaQr = (0, zatca_util_js_1.generateZatcaQR)({
            sellerName: providerProfile?.companyNameAr || env_js_1.ENV.PLATFORM_COMPANY_NAME,
            vatNumber: providerProfile?.vatNumber || env_js_1.ENV.PLATFORM_VAT_NUMBER,
            timestamp: new Date().toISOString(),
            totalWithVat: transfer.invoice.totalAmount.toFixed(2),
            vatAmount: transfer.invoice.taxAmount.toFixed(2),
        });
        // تحديث الحوالة كمؤكدة من المزود
        await prisma_js_1.prisma.bankTransferTransaction.update({
            where: { id: validTransferId },
            data: {
                status: 'CONFIRMED_BY_PROVIDER',
                providerConfirmedAt: new Date(),
                reviewedByUserId: providerId,
                reviewedAt: new Date(),
            },
        });
        // تحديث الفاتورة كمدفوعة بالكامل لمزود الخدمة
        await prisma_js_1.prisma.invoice.update({
            where: { id: transfer.invoiceId },
            data: {
                paymentStatus: 'PAID_TO_PROVIDER',
                zatcaQrCode: zatcaQr,
            },
        });
        // تحديث الشحنة لتصبح جاهزة للانطلاق والتحميل (READY_FOR_PICKUP)
        await prisma_js_1.prisma.shipment.update({
            where: { id: transfer.invoice.shipmentId },
            data: {
                status: 'READY_FOR_PICKUP',
            },
        });
        // إشعار فوري للمستورد والإدارة العامة بتأكيد التحويل وجاهزية الشحنة
        try {
            await prisma_js_1.prisma.notification.create({
                data: {
                    userId: transfer.payerId,
                    targetRole: 'IMPORTER',
                    title: 'تم تأكيد وصول الدفعة وانطلاق الشحنة',
                    message: `أكد مزود الخدمة استلام الحوالة (${transfer.transferRefNumber}) والشحنة جاهزة للتحميل`,
                    type: 'SHIPMENT',
                    link: '/importer/shipments',
                },
            });
            await prisma_js_1.prisma.notification.create({
                data: {
                    targetRole: 'SUPER_ADMIN',
                    title: 'تم تأكيد تحويل بنكي وإطلاق شحنة',
                    message: `أكد المزود استلام مستحقات العملية ${transfer.transferRefNumber}`,
                    type: 'PAYMENT',
                    link: '/admin/finance',
                },
            });
        }
        catch { }
        return {
            message: 'تم تأكيد استلام الحوالة في الحساب البنكي وتفعيل الشحنة للانطلاق بنجاح',
            zatcaQrCode: zatcaQr,
            transferId: transfer.id,
            invoiceId: transfer.invoiceId,
            shipmentId: transfer.invoice.shipmentId,
            payerId: transfer.payerId,
            recipientProviderId: transfer.recipientProviderId,
        };
    }
    // 9. رفض مزود الخدمة للإشعار لعدم وصول الحوالة لحسابه
    static async rejectTransferByProvider(transferId, providerId, reason) {
        const validTransferId = (0, prisma_util_js_1.assertValidObjectId)(transferId, 'معاملة التحويل غير صالحة');
        const transfer = await prisma_js_1.prisma.bankTransferTransaction.findUnique({
            where: { id: validTransferId },
        });
        if (!transfer) {
            throw new Error('معاملة التحويل غير موجودة');
        }
        if (transfer.recipientProviderId !== providerId) {
            throw new Error('غير مصرح لك برفض هذه الحوالة');
        }
        await prisma_js_1.prisma.bankTransferTransaction.update({
            where: { id: validTransferId },
            data: {
                status: 'REJECTED_BY_PROVIDER',
                rejectionReason: reason,
                reviewedByUserId: providerId,
                reviewedAt: new Date(),
            },
        });
        await prisma_js_1.prisma.invoice.update({
            where: { id: transfer.invoiceId },
            data: {
                paymentStatus: 'UNPAID',
            },
        });
        return { message: 'تم إبلاغ الإدارة والمستورد بعدم وصول الحوالة للحساب البنكي' };
    }
    // 10. استرجاع الحسابات البنكية للمنصة
    static async getPlatformBankAccounts() {
        return prisma_js_1.prisma.platformBankAccount.findMany({
            where: { isActive: true },
            orderBy: { createdAt: 'asc' },
        });
    }
    // 11. رقابة وتدقيق الأدمن على كافة الحوالات
    static async getAllDirectTransfers() {
        return prisma_js_1.prisma.bankTransferTransaction.findMany({
            include: {
                invoice: { include: { shipment: true } },
                payer: { select: { id: true, fullName: true, phone: true } },
                recipientProvider: { select: { id: true, fullName: true, phone: true } },
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    // 12. سجل التدقيق والعمليات المالية الحقيقية فقط (دون أحداث تسجيل الدخول/التسجيل)
    static async getFinancialAuditLog(limit = 30) {
        const safeLimit = Math.min(Math.max(1, Number(limit) || 30), 100);
        const financialActions = [
            'APPROVE_BANK_TRANSFER',
            'REJECT_BANK_TRANSFER',
            'CONFIRM_TRANSFER',
            'SUBMIT_TRANSFER_TO_ADMIN',
            'CREATE_SHIPMENT',
            'CREATE_INVOICE',
            'PAYMENT_CONFIRMED',
        ];
        const [activities, directTransfers, invoices] = await Promise.all([
            prisma_js_1.prisma.activityLog.findMany({
                where: { action: { in: financialActions } },
                take: safeLimit,
                orderBy: { createdAt: 'desc' },
                include: {
                    user: { select: { fullName: true, role: true } },
                },
            }),
            prisma_js_1.prisma.bankTransferTransaction.findMany({
                take: safeLimit,
                orderBy: { createdAt: 'desc' },
                include: {
                    invoice: { include: { shipment: true } },
                    payer: { select: { fullName: true } },
                    recipientProvider: { select: { fullName: true } },
                },
            }),
            prisma_js_1.prisma.invoice.findMany({
                take: 20,
                orderBy: { createdAt: 'desc' },
                include: {
                    shipment: {
                        include: {
                            importer: { select: { fullName: true } },
                        },
                    },
                },
            }),
        ]);
        const entries = [];
        for (const t of directTransfers) {
            if (isGarbledFinancialText(t.transferRefNumber) || isGarbledFinancialText(t.senderAccountName))
                continue;
            const ratePct = Math.round(Number(t.commissionRate || 0) * 1000) / 10;
            const operationType = t.status === 'CONFIRMED_BY_PROVIDER'
                ? 'تحويل بنكي مؤكد'
                : t.status === 'APPROVED_BY_ADMIN_PENDING_PROVIDER'
                    ? 'تحويل معتمد إدارياً'
                    : t.status === 'REJECTED_BY_ADMIN' || t.status === 'REJECTED_BY_PROVIDER'
                        ? 'إشعار تحويل مرفوض'
                        : 'إشعار تحويل بنكي خارجي';
            entries.push({
                id: `trx-${t.id}`,
                action: t.status,
                createdAt: t.createdAt,
                operationType,
                description: `حوالة مرجعية ${t.transferRefNumber} (${t.senderBankName || t.recipientBankName || 'تحويل بنكي'})${t.invoice?.invoiceNumber ? ` — فاتورة ${t.invoice.invoiceNumber}` : ''}`,
                user: t.payer?.fullName || t.recipientName || 'عميل المنصة',
                extraDetails: `$${Number(t.transferAmount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} • عمولة ${ratePct}%`,
            });
        }
        for (const inv of invoices) {
            if (isGarbledFinancialText(inv.shipment?.trackingNumber))
                continue;
            const subtotal = Number(inv.subtotal || 0);
            const tax = Number(inv.taxAmount || 0);
            const safeTotal = subtotal > 0 ? parseFloat((subtotal + tax).toFixed(2)) : Number(inv.totalAmount || 0);
            const isPaid = inv.paymentStatus === 'PAID_TO_PROVIDER' || inv.paymentStatus === 'PAID';
            entries.push({
                id: `inv-${inv.id}`,
                action: 'INVOICE',
                createdAt: inv.createdAt,
                operationType: isPaid ? 'فاتورة ضريبية معتمدة' : 'فاتورة ضريبية صادرة',
                description: `فاتورة ${inv.invoiceNumber}${inv.shipment?.trackingNumber ? ` للشحنة ${inv.shipment.trackingNumber}` : ''}`,
                user: inv.shipment?.importer?.fullName || 'عميل المنصة',
                extraDetails: `$${safeTotal.toLocaleString('en-US', { maximumFractionDigits: 2 })}`,
            });
        }
        for (const act of activities) {
            if (isGarbledFinancialText(act.details))
                continue;
            const amountMatch = act.details?.match(/\$[\d,]+(?:\.\d+)?/)?.[0];
            const operationType = act.action === 'APPROVE_BANK_TRANSFER'
                ? 'اعتماد تحويل بنكي'
                : act.action === 'REJECT_BANK_TRANSFER'
                    ? 'رفض إشعار تحويل'
                    : act.action === 'CONFIRM_TRANSFER'
                        ? 'تأكيد استلام الحوالة'
                        : act.action === 'SUBMIT_TRANSFER_TO_ADMIN'
                            ? 'إرسال إشعار تحويل'
                            : act.action === 'CREATE_SHIPMENT'
                                ? 'إصدار شحنة وفاتورة'
                                : 'عملية مالية';
            entries.push({
                id: `act-${act.id}`,
                action: act.action,
                createdAt: act.createdAt,
                operationType,
                description: act.details || act.action,
                user: act.user?.fullName || 'إدارة النظام',
                extraDetails: amountMatch || 'سجل تدقيق مالي',
            });
        }
        entries.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        return entries.slice(0, safeLimit);
    }
}
exports.FinanceService = FinanceService;
