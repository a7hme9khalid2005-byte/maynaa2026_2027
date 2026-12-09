"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const prisma_js_1 = require("../../config/prisma.js");
const prisma_util_js_1 = require("../../utils/prisma.util.js");
const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u0640]/g;
/**
 * تطبيع النص العربي لتوحيد الهمزات والتاء المربوطة والألف المقصورة وحذف التشكيل
 */
function normalizeArabicText(text) {
    return String(text || '')
        .replace(ARABIC_DIACRITICS_REGEX, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .toLowerCase()
        .trim();
}
/**
 * توليد الصيغ العربية البديلة الشائعة (أ/إ/آ/ا، ة/ه، ى/ي) مع حد أقصى لمنع تضخم الاستعلام
 */
function buildArabicSearchTerms(term, maxVariants = 16) {
    const clean = term.trim();
    const normalized = normalizeArabicText(clean);
    const chars = [...clean];
    const optionsPerIndex = chars.map((ch, idx) => {
        const prev = idx > 0 ? chars[idx - 1] : '';
        const isWordStart = idx === 0 || /\s/.test(prev);
        const isAfterAl = idx >= 2 &&
            prev === 'ل' &&
            'اأإآ'.includes(chars[idx - 2]) &&
            (idx === 2 || /\s/.test(chars[idx - 3]));
        if ('أإآٱ'.includes(ch) || (ch === 'ا' && (isWordStart || isAfterAl))) {
            return ['ا', 'أ', 'إ', 'آ'];
        }
        if ('ةه'.includes(ch)) {
            return ['ة', 'ه'];
        }
        if ('ىي'.includes(ch)) {
            return ['ي', 'ى'];
        }
        return [ch];
    });
    let truncated = false;
    let results = [''];
    for (const opts of optionsPerIndex) {
        if (opts.length === 1) {
            results = results.map((prefix) => prefix + opts[0]);
            continue;
        }
        const next = [];
        for (const prefix of results) {
            for (const ch of opts) {
                next.push(prefix + ch);
                if (next.length >= maxVariants) {
                    truncated = true;
                    break;
                }
            }
            if (truncated)
                break;
        }
        results = next;
        if (truncated)
            break;
    }
    const unique = new Set([clean, normalized, ...results.map((r) => r.trim())].filter(Boolean));
    return { terms: Array.from(unique).slice(0, maxVariants), truncated };
}
function matchesNormalizedTokens(fields, tokens) {
    if (tokens.length === 0)
        return false;
    const normalizedHaystack = fields.map((f) => normalizeArabicText(f || '')).join(' ');
    return tokens.every((tok) => normalizedHaystack.includes(tok));
}
const ARABIC_MONTHS = [
    'يناير',
    'فبراير',
    'مارس',
    'أبريل',
    'مايو',
    'يونيو',
    'يوليو',
    'أغسطس',
    'سبتمبر',
    'أكتوبر',
    'نوفمبر',
    'ديسمبر',
];
const ARABIC_WEEKDAYS = [
    'الأحد',
    'الإثنين',
    'الثلاثاء',
    'الأربعاء',
    'الخميس',
    'الجمعة',
    'السبت',
];
const KSA_OFFSET_MS = 3 * 60 * 60 * 1000;
function toKsaDate(input) {
    return new Date(new Date(input).getTime() + KSA_OFFSET_MS);
}
function getInvoiceRevenueAmount(invoice) {
    const sub = Number(invoice.subtotal || 0);
    const tax = Number(invoice.taxAmount || 0);
    return sub > 0 ? parseFloat((sub + tax).toFixed(2)) : Number(invoice.totalAmount || 0);
}
class AdminService {
    // 1. إحصائيات لوحة التحكم العامة (KPIs)
    static async getDashboardKPIs() {
        const totalUsers = await prisma_js_1.prisma.user.count();
        const totalImporters = await prisma_js_1.prisma.user.count({ where: { role: 'IMPORTER' } });
        const totalProviders = await prisma_js_1.prisma.user.count({ where: { role: 'PROVIDER' } });
        const activeTrucks = await prisma_js_1.prisma.truck.count();
        const totalShipments = await prisma_js_1.prisma.shipment.count();
        const seaShipments = await prisma_js_1.prisma.shipment.count({ where: { sector: 'SEA_FREIGHT' } });
        const landShipments = await prisma_js_1.prisma.shipment.count({ where: { sector: 'LAND_TRANSPORT' } });
        const airShipments = await prisma_js_1.prisma.shipment.count({ where: { sector: 'AIR_FREIGHT' } });
        const customsShipments = await prisma_js_1.prisma.shipment.count({ where: { sector: 'CUSTOMS_CLEARANCE' } });
        const pendingTransfers = await prisma_js_1.prisma.bankTransferTransaction.count({ where: { status: 'SUBMITTED_TO_ADMIN' } });
        const activeAlerts = await prisma_js_1.prisma.fleetAlert.count({ where: { isResolved: false } });
        const [deliveredShipments, delayedShipments, activeShipments] = await Promise.all([
            prisma_js_1.prisma.shipment.count({ where: { status: 'DELIVERED' } }),
            prisma_js_1.prisma.shipment.count({ where: { status: 'DELAYED' } }),
            prisma_js_1.prisma.shipment.count({ where: { status: { notIn: ['CANCELLED'] } } }),
        ]);
        const slaTotal = deliveredShipments + delayedShipments;
        const onTimeRate = slaTotal > 0
            ? Math.min(100, Math.max(0, Math.round((deliveredShipments / slaTotal) * 100)))
            : activeShipments > 0
                ? 100
                : 0;
        const invoices = await prisma_js_1.prisma.invoice.findMany({
            select: {
                subtotal: true,
                taxAmount: true,
                totalAmount: true,
                commissionAmount: true,
                paymentStatus: true,
                createdAt: true,
            },
        });
        const totalRevenue = parseFloat(invoices.reduce((sum, i) => sum + getInvoiceRevenueAmount(i), 0).toFixed(2));
        const totalCommissions = parseFloat(invoices.reduce((sum, i) => sum + Number(i.commissionAmount || 0), 0).toFixed(2));
        const totalTradingVolume = totalRevenue;
        const nowKsa = toKsaDate(Date.now());
        const monthlyBuckets = new Map();
        for (let i = 5; i >= 0; i -= 1) {
            const monthDate = new Date(Date.UTC(nowKsa.getUTCFullYear(), nowKsa.getUTCMonth() - i, 1));
            const key = `${monthDate.getUTCFullYear()}-${monthDate.getUTCMonth()}`;
            const monthName = ARABIC_MONTHS[monthDate.getUTCMonth()];
            monthlyBuckets.set(key, {
                label: monthName,
                fullLabel: `${monthName} ${monthDate.getUTCFullYear()}`,
                amount: 0,
                commissions: 0,
                count: 0,
            });
        }
        const weeklyBuckets = new Map();
        for (let i = 6; i >= 0; i -= 1) {
            const dayDate = new Date(Date.UTC(nowKsa.getUTCFullYear(), nowKsa.getUTCMonth(), nowKsa.getUTCDate() - i));
            const key = `${dayDate.getUTCFullYear()}-${dayDate.getUTCMonth()}-${dayDate.getUTCDate()}`;
            const dayName = ARABIC_WEEKDAYS[dayDate.getUTCDay()];
            weeklyBuckets.set(key, {
                label: dayName,
                fullLabel: `${dayName} (${dayDate.getUTCDate()}/${dayDate.getUTCMonth() + 1})`,
                amount: 0,
                commissions: 0,
                count: 0,
            });
        }
        for (const inv of invoices) {
            const rev = getInvoiceRevenueAmount(inv);
            const comm = Number(inv.commissionAmount || 0);
            const invKsa = toKsaDate(inv.createdAt || Date.now());
            const mKey = `${invKsa.getUTCFullYear()}-${invKsa.getUTCMonth()}`;
            const mBucket = monthlyBuckets.get(mKey);
            if (mBucket) {
                mBucket.amount = parseFloat((mBucket.amount + rev).toFixed(2));
                mBucket.commissions = parseFloat((mBucket.commissions + comm).toFixed(2));
                mBucket.count += 1;
            }
            const dKey = `${invKsa.getUTCFullYear()}-${invKsa.getUTCMonth()}-${invKsa.getUTCDate()}`;
            const wBucket = weeklyBuckets.get(dKey);
            if (wBucket) {
                wBucket.amount = parseFloat((wBucket.amount + rev).toFixed(2));
                wBucket.commissions = parseFloat((wBucket.commissions + comm).toFixed(2));
                wBucket.count += 1;
            }
        }
        const formatBucket = (b) => ({
            label: b.label,
            fullLabel: b.fullLabel,
            barVal: b.amount,
            lineVal: b.amount,
            amount: b.amount,
            commissions: b.commissions,
            count: b.count,
        });
        const monthlyRevenueChart = Array.from(monthlyBuckets.values()).map(formatBucket);
        const weeklyRevenueChart = Array.from(weeklyBuckets.values()).map(formatBucket);
        const monthlyRevenueTotal = parseFloat(monthlyRevenueChart.reduce((sum, item) => sum + item.amount, 0).toFixed(2));
        const weeklyRevenueTotal = parseFloat(weeklyRevenueChart.reduce((sum, item) => sum + item.amount, 0).toFixed(2));
        const recentActivities = await prisma_js_1.prisma.activityLog.findMany({
            take: 6,
            orderBy: { createdAt: 'desc' },
        });
        return {
            totalUsers,
            totalImporters,
            totalProviders,
            activeTrucks,
            totalShipments,
            seaShipments,
            landShipments,
            airShipments,
            customsShipments,
            pendingTransfers,
            activeAlerts,
            deliveredShipments,
            delayedShipments,
            activeShipments,
            onTimeRate,
            totalRevenue,
            totalCommissions,
            totalTradingVolume,
            revenueChart: monthlyRevenueChart,
            monthlyRevenueChart,
            weeklyRevenueChart,
            monthlyRevenueTotal,
            weeklyRevenueTotal,
            recentActivities,
        };
    }
    // 2. إعدادات ونسب العمولات للمنصة
    static async getPlatformConfig() {
        let config = await prisma_js_1.prisma.platformConfig.findFirst();
        if (!config) {
            config = await prisma_js_1.prisma.platformConfig.create({
                data: {
                    commissionSea: 2.5,
                    commissionAir: 3.0,
                    commissionLand: 1.5,
                    commissionCustom: 1.0,
                    vatPercentage: 15.0,
                    smsGatewaySender: 'MEYNAA Logistics',
                },
            });
        }
        else if (!config.smsGatewaySender || config.smsGatewaySender === 'شركة الاتصالات الفلسطينية') {
            config = await prisma_js_1.prisma.platformConfig.update({
                where: { id: config.id },
                data: { smsGatewaySender: 'MEYNAA Logistics' },
            });
        }
        return config;
    }
    static async updateCommissions(params) {
        const config = await this.getPlatformConfig();
        return prisma_js_1.prisma.platformConfig.update({
            where: { id: config.id },
            data: {
                commissionSea: params.commissionSea,
                commissionAir: params.commissionAir,
                commissionLand: params.commissionLand,
                commissionCustom: params.commissionCustom,
            },
        });
    }
    // تحديث سياسات المنصة والشروط وبوابات الربط في قاعدة البيانات
    static async updatePolicy(params) {
        const config = await this.getPlatformConfig();
        const data = {};
        for (const [key, value] of Object.entries(params)) {
            if (value !== undefined) {
                data[key] = value;
            }
        }
        return prisma_js_1.prisma.platformConfig.update({
            where: { id: config.id },
            data,
        });
    }
    // 3. محرك البحث الشامل والسريع في المنصة (Global Platform Search)
    static async globalSearch(term) {
        const q = term.trim();
        if (!q)
            return { shipments: [], trucks: [], users: [] };
        const normalizedQ = normalizeArabicText(q);
        const normalizedTokens = normalizedQ.split(/\s+/).filter(Boolean);
        const { terms: searchTerms, truncated } = buildArabicSearchTerms(q);
        const sectorKeywords = [
            [['بحر', 'بحري', 'بحريه', 'sea'], 'SEA_FREIGHT'],
            [['بر', 'بري', 'بريه', 'land'], 'LAND_TRANSPORT'],
            [['جو', 'جوي', 'جويه', 'air'], 'AIR_FREIGHT'],
            [['جمرك', 'جمارك', 'تخليص', 'customs'], 'CUSTOMS_CLEARANCE'],
        ];
        const matchedSectors = sectorKeywords
            .filter(([kws]) => kws.some((k) => normalizedQ.includes(k)))
            .map(([, val]) => val);
        const statusKeywords = [
            [['انتظار', 'دفع', 'معلق', 'pending'], 'PENDING_PAYMENT'],
            [['جاهز', 'استلام', 'تحميل', 'ready'], 'READY_FOR_PICKUP'],
            [['طريق', 'شحن', 'جاري', 'نقل', 'transit'], 'IN_TRANSIT'],
            [['احتجاز', 'جمارك', 'معاين', 'hold'], 'CUSTOMS_HOLD'],
            [['مسلم', 'تسليم', 'مكتمل', 'وصل', 'delivered'], 'DELIVERED'],
            [['متاخر', 'تاخير', 'مؤجل', 'موجه', 'delayed'], 'DELAYED'],
            [['ملغي', 'ملغاه', 'cancelled'], 'CANCELLED'],
        ];
        const matchedStatuses = statusKeywords
            .filter(([kws]) => kws.some((k) => normalizedQ.includes(k)))
            .map(([, val]) => val);
        const roleKeywords = [
            [['مستورد', 'importer'], ['IMPORTER']],
            [['مزود', 'ناقل', 'provider'], ['PROVIDER']],
            [['سائق', 'driver'], ['DRIVER']],
            [['مدير', 'اداره', 'ادمن', 'admin'], ['SUPER_ADMIN', 'ADMIN']],
        ];
        const matchedRoles = roleKeywords
            .filter(([kws]) => kws.some((k) => normalizedQ.includes(k)))
            .flatMap(([, roles]) => roles);
        // استعلامات مسطحة دون شروط علاقات متداخلة لتفادي حد 50 مرحلة في MongoDB Atlas M0
        const flatCompanyOr = searchTerms.flatMap((variant) => [
            { companyNameAr: { contains: variant, mode: 'insensitive' } },
            { companyNameEn: { contains: variant, mode: 'insensitive' } },
        ]);
        const matchedCompanies = await prisma_js_1.prisma.companyProfile.findMany({
            where: { OR: flatCompanyOr },
            select: { userId: true },
            take: 50,
        });
        const companyUserIds = matchedCompanies.map((c) => c.userId);
        const flatUserOr = searchTerms.flatMap((variant) => [
            { fullName: { contains: variant, mode: 'insensitive' } },
            { email: { contains: variant, mode: 'insensitive' } },
            { phone: { contains: variant, mode: 'insensitive' } },
        ]);
        if (matchedRoles.length > 0) {
            flatUserOr.push({ role: { in: matchedRoles } });
        }
        if (companyUserIds.length > 0) {
            flatUserOr.push({ id: { in: companyUserIds } });
        }
        const matchedUserIdRecords = await prisma_js_1.prisma.user.findMany({
            where: { OR: flatUserOr },
            select: { id: true },
            take: 50,
        });
        const relatedUserIds = Array.from(new Set([...companyUserIds, ...matchedUserIdRecords.map((u) => u.id)]));
        const shipmentOr = searchTerms.flatMap((variant) => [
            { trackingNumber: { contains: variant, mode: 'insensitive' } },
            { originName: { contains: variant, mode: 'insensitive' } },
            { destName: { contains: variant, mode: 'insensitive' } },
        ]);
        if (relatedUserIds.length > 0) {
            shipmentOr.push({ importerId: { in: relatedUserIds } });
            shipmentOr.push({ providerId: { in: relatedUserIds } });
        }
        if (matchedSectors.length > 0) {
            shipmentOr.push({ sector: { in: matchedSectors } });
        }
        if (matchedStatuses.length > 0) {
            shipmentOr.push({ status: { in: matchedStatuses } });
        }
        const truckOr = searchTerms.flatMap((variant) => [
            { fleetCode: { contains: variant, mode: 'insensitive' } },
            { plateNumber: { contains: variant, mode: 'insensitive' } },
            { currentCity: { contains: variant, mode: 'insensitive' } },
        ]);
        if (relatedUserIds.length > 0) {
            truckOr.push({ driverId: { in: relatedUserIds } });
        }
        let [shipments, trucks, users] = await Promise.all([
            prisma_js_1.prisma.shipment.findMany({
                where: { OR: shipmentOr },
                take: 5,
            }),
            prisma_js_1.prisma.truck.findMany({
                where: { OR: truckOr },
                take: 5,
            }),
            prisma_js_1.prisma.user.findMany({
                where: { OR: flatUserOr },
                select: {
                    id: true,
                    fullName: true,
                    email: true,
                    phone: true,
                    role: true,
                    companyProfile: { select: { companyNameAr: true } },
                },
                take: 5,
            }),
        ]);
        // ملاذ تطبيع عربي عند البحث متعدد الكلمات أو عند اختصار الصيغ البديلة
        const needsFallback = truncated || normalizedTokens.length > 1;
        if (needsFallback && normalizedTokens.length > 0) {
            const [fallbackShipments, fallbackTrucks, fallbackUsers] = await Promise.all([
                shipments.length < 5
                    ? prisma_js_1.prisma.shipment.findMany({
                        take: 200,
                        orderBy: { createdAt: 'desc' },
                        include: {
                            importer: { select: { fullName: true, companyProfile: { select: { companyNameAr: true, companyNameEn: true } } } },
                            provider: { select: { fullName: true, companyProfile: { select: { companyNameAr: true, companyNameEn: true } } } },
                        },
                    })
                    : Promise.resolve([]),
                trucks.length < 5
                    ? prisma_js_1.prisma.truck.findMany({
                        take: 200,
                        include: { driver: { select: { fullName: true } } },
                    })
                    : Promise.resolve([]),
                users.length < 5
                    ? prisma_js_1.prisma.user.findMany({
                        take: 200,
                        select: {
                            id: true,
                            fullName: true,
                            email: true,
                            phone: true,
                            role: true,
                            companyProfile: { select: { companyNameAr: true, companyNameEn: true } },
                        },
                    })
                    : Promise.resolve([]),
            ]);
            if (fallbackShipments.length > 0) {
                const seen = new Set(shipments.map((s) => s.id));
                for (const s of fallbackShipments) {
                    if (shipments.length >= 5)
                        break;
                    if (seen.has(s.id))
                        continue;
                    if (matchesNormalizedTokens([
                        s.trackingNumber,
                        s.originName,
                        s.destName,
                        s.importer?.fullName,
                        s.importer?.companyProfile?.companyNameAr,
                        s.importer?.companyProfile?.companyNameEn,
                        s.provider?.fullName,
                        s.provider?.companyProfile?.companyNameAr,
                        s.provider?.companyProfile?.companyNameEn,
                    ], normalizedTokens)) {
                        const { importer: _imp, provider: _prov, ...plainShipment } = s;
                        shipments = [...shipments, plainShipment];
                        seen.add(s.id);
                    }
                }
            }
            if (fallbackTrucks.length > 0) {
                const seen = new Set(trucks.map((t) => t.id));
                for (const t of fallbackTrucks) {
                    if (trucks.length >= 5)
                        break;
                    if (seen.has(t.id))
                        continue;
                    if (matchesNormalizedTokens([t.fleetCode, t.plateNumber, t.currentCity, t.driver?.fullName], normalizedTokens)) {
                        const { driver: _drv, ...plainTruck } = t;
                        trucks = [...trucks, plainTruck];
                        seen.add(t.id);
                    }
                }
            }
            if (fallbackUsers.length > 0) {
                const seen = new Set(users.map((u) => u.id));
                for (const u of fallbackUsers) {
                    if (users.length >= 5)
                        break;
                    if (seen.has(u.id))
                        continue;
                    if (matchesNormalizedTokens([u.fullName, u.email, u.phone, u.companyProfile?.companyNameAr, u.companyProfile?.companyNameEn], normalizedTokens)) {
                        users = [...users, { id: u.id, fullName: u.fullName, email: u.email, phone: u.phone, role: u.role, companyProfile: u.companyProfile ? { companyNameAr: u.companyProfile.companyNameAr } : null }];
                        seen.add(u.id);
                    }
                }
            }
        }
        return { shipments, trucks, users };
    }
    // 4. استرجاع كافة المستخدمين المسجلين في المنصة من قاعدة البيانات (دون كلمة المرور)
    static async getUsers() {
        return prisma_js_1.prisma.user.findMany({
            select: {
                id: true,
                email: true,
                phone: true,
                fullName: true,
                role: true,
                status: true,
                permissions: true,
                rejectionReason: true,
                rejectedAt: true,
                avatarUrl: true,
                trialEndsAt: true,
                createdAt: true,
                updatedAt: true,
                companyProfile: true,
                documents: {
                    select: {
                        id: true,
                        docType: true,
                        status: true,
                        fileUrl: true,
                        fileName: true,
                        createdAt: true,
                    },
                    orderBy: { createdAt: 'desc' },
                    take: 20,
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    // 5. تعديل حالة المستخدم (ACTIVE, BLOCKED, SUSPENDED, PENDING_VERIFICATION)
    static async updateUserStatus(userId, status, options) {
        const validId = (0, prisma_util_js_1.assertValidObjectId)(userId, 'معرّف المستخدم غير صالح');
        const allowedStatuses = ['ACTIVE', 'BLOCKED', 'SUSPENDED', 'PENDING_VERIFICATION'];
        const normalizedStatus = String(status || '').toUpperCase().trim();
        if (!allowedStatuses.includes(normalizedStatus)) {
            const err = new Error('حالة المستخدم المطلوبة غير صالحة');
            err.status = 400;
            throw err;
        }
        const reasonText = typeof options?.rejectionReason === 'string' ? options.rejectionReason.trim().slice(0, 500) : '';
        const updateData = { status: normalizedStatus };
        if (normalizedStatus === 'BLOCKED') {
            if (reasonText) {
                updateData.rejectionReason = reasonText;
            }
            updateData.rejectedAt = new Date();
        }
        else if (normalizedStatus === 'ACTIVE') {
            updateData.rejectionReason = null;
            updateData.rejectedAt = null;
        }
        const updated = await prisma_js_1.prisma.user.update({
            where: { id: validId },
            data: updateData,
            select: {
                id: true,
                email: true,
                phone: true,
                fullName: true,
                role: true,
                status: true,
                permissions: true,
                rejectionReason: true,
                rejectedAt: true,
                avatarUrl: true,
                trialEndsAt: true,
                createdAt: true,
                updatedAt: true,
                companyProfile: true,
                documents: {
                    select: {
                        id: true,
                        docType: true,
                        status: true,
                        fileUrl: true,
                        fileName: true,
                        createdAt: true,
                    },
                    orderBy: { createdAt: 'desc' },
                    take: 20,
                },
            },
        });
        if (normalizedStatus === 'BLOCKED' && options?.sendNotification !== false) {
            try {
                await prisma_js_1.prisma.notification.create({
                    data: {
                        userId: updated.id,
                        targetRole: updated.role,
                        title: 'تحديث حالة الحساب',
                        message: reasonText
                            ? `تم رفض أو تعليق تفعيل الحساب للسبب التالي: ${reasonText}`
                            : 'تم رفض طلب تفعيل الحساب من قِبل إدارة المنصة، يرجى مراجعة البيانات والمستندات',
                        type: 'ALERT',
                        link: updated.role === 'IMPORTER' ? '/importer/settings' : '/dashboard/settings',
                    },
                });
            }
            catch { }
        }
        return updated;
    }
    // 5b. تحديث وحفظ صلاحيات المستخدم في قاعدة البيانات
    static async updateUserPermissions(userId, permissions) {
        const validId = (0, prisma_util_js_1.assertValidObjectId)(userId, 'معرّف المستخدم غير صالح');
        if (!Array.isArray(permissions)) {
            const err = new Error('صيغة الصلاحيات غير صالحة');
            err.status = 400;
            throw err;
        }
        const cleanedPermissions = Array.from(new Set(permissions
            .map((p) => String(p || '').trim())
            .filter((p) => p.length > 0 && p.length <= 64))).slice(0, 20);
        return prisma_js_1.prisma.user.update({
            where: { id: validId },
            data: { permissions: cleanedPermissions },
            select: {
                id: true,
                permissions: true,
            },
        });
    }
    // 6. حذف مستخدم من قاعدة البيانات
    static async deleteUser(userId) {
        const validId = (0, prisma_util_js_1.assertValidObjectId)(userId, 'معرّف المستخدم غير صالح');
        return prisma_js_1.prisma.user.delete({
            where: { id: validId },
        });
    }
    // 7. تذاكر الدعم والرسائل الموحدة
    static async getSupportTickets(type) {
        const where = {};
        if (type && type !== 'all') {
            where.type = type;
        }
        return prisma_js_1.prisma.supportTicket.findMany({
            where,
            orderBy: { createdAt: 'desc' },
        });
    }
    static async updateSupportTicket(id, data) {
        const validId = (0, prisma_util_js_1.assertValidObjectId)(id, 'معرّف التذكرة غير صالح');
        return prisma_js_1.prisma.supportTicket.update({
            where: { id: validId },
            data,
        });
    }
    static async createSupportTicket(data) {
        const suffix = crypto_1.default.randomBytes(2).toString('hex').toUpperCase();
        const ts = Date.now().toString(36).slice(-4).toUpperCase();
        const ticketNum = data.ticketNum || `#TKT-${ts}${suffix}`;
        return prisma_js_1.prisma.supportTicket.create({
            data: {
                ticketNum,
                subject: data.subject,
                priority: data.priority || 'NORMAL',
                status: data.status || 'NEW',
                clientName: data.clientName || 'عميل المنصة',
                agentName: data.agentName || 'فريق الدعم',
                content: data.content,
                type: data.type || 'ticket',
            },
        });
    }
    // 8. سجل الأنشطة الحية
    static async getActivityLogs(limit = 20) {
        return prisma_js_1.prisma.activityLog.findMany({
            take: limit,
            orderBy: { createdAt: 'desc' },
            include: {
                user: { select: { fullName: true, role: true } },
            },
        });
    }
    // 9. الفواتير المعتمدة للإدارة
    static async getInvoices(limit = 20) {
        const records = await prisma_js_1.prisma.invoice.findMany({
            take: limit,
            orderBy: { createdAt: 'desc' },
            include: {
                shipment: {
                    include: {
                        importer: { select: { id: true, fullName: true, companyProfile: true } },
                        provider: { select: { id: true, fullName: true, companyProfile: true } },
                    },
                },
                transfers: true,
            },
        });
        return records.map((inv) => {
            const subtotal = Number(inv.subtotal || 0);
            const taxAmount = Number(inv.taxAmount ?? parseFloat((subtotal * 0.15).toFixed(2)));
            const safeTotal = subtotal > 0 ? parseFloat((subtotal + taxAmount).toFixed(2)) : Number(inv.totalAmount || 0);
            return {
                ...inv,
                subtotal,
                taxAmount,
                totalAmount: safeTotal,
            };
        });
    }
    // 10. إدارة الحسابات البنكية / الآيبان المعتمدة للمنصة
    static async getPlatformBankAccounts() {
        return prisma_js_1.prisma.platformBankAccount.findMany({
            orderBy: { createdAt: 'asc' },
        });
    }
    static async createPlatformBankAccount(params) {
        const bankNameAr = String(params.bankNameAr || '').trim();
        const accountName = String(params.accountName || '').trim();
        const ibanNumber = String(params.ibanNumber || '').replace(/\s+/g, '').toUpperCase();
        const accountNum = String(params.accountNum || '').trim();
        if (!bankNameAr || !accountName || ibanNumber.length < 10 || !accountNum) {
            const err = new Error('يرجى إدخال اسم البنك واسم المستفيد ورقم الآيبان ورقم الحساب بشكل صحيح');
            err.status = 400;
            throw err;
        }
        const existing = await prisma_js_1.prisma.platformBankAccount.findUnique({ where: { ibanNumber } });
        if (existing) {
            const err = new Error('رقم الآيبان (IBAN) مسجل مسبقاً');
            err.status = 400;
            throw err;
        }
        return prisma_js_1.prisma.platformBankAccount.create({
            data: {
                bankNameAr: bankNameAr.slice(0, 120),
                bankNameEn: params.bankNameEn ? String(params.bankNameEn).trim().slice(0, 120) : null,
                accountName: accountName.slice(0, 140),
                ibanNumber: ibanNumber.slice(0, 40),
                accountNum: accountNum.slice(0, 50),
                swiftCode: params.swiftCode ? String(params.swiftCode).trim().toUpperCase().slice(0, 20) : null,
                currency: params.currency ? String(params.currency).trim().toUpperCase().slice(0, 10) : 'SAR',
                isActive: typeof params.isActive === 'boolean' ? params.isActive : true,
            },
        });
    }
    static async updatePlatformBankAccount(id, params) {
        const validId = (0, prisma_util_js_1.assertValidObjectId)(id, 'معرّف الحساب البنكي غير صالح');
        const existing = await prisma_js_1.prisma.platformBankAccount.findUnique({ where: { id: validId } });
        if (!existing) {
            const err = new Error('الحساب البنكي غير موجود');
            err.status = 404;
            throw err;
        }
        const data = {};
        if (params.bankNameAr !== undefined) {
            const v = String(params.bankNameAr).trim();
            if (!v)
                throw Object.assign(new Error('اسم البنك مطلوب'), { status: 400 });
            data.bankNameAr = v.slice(0, 120);
        }
        if (params.bankNameEn !== undefined) {
            data.bankNameEn = params.bankNameEn ? String(params.bankNameEn).trim().slice(0, 120) : null;
        }
        if (params.accountName !== undefined) {
            const v = String(params.accountName).trim();
            if (!v)
                throw Object.assign(new Error('اسم المستفيد مطلوب'), { status: 400 });
            data.accountName = v.slice(0, 140);
        }
        if (params.ibanNumber !== undefined) {
            const v = String(params.ibanNumber).replace(/\s+/g, '').toUpperCase();
            if (v.length < 10)
                throw Object.assign(new Error('رقم الآيبان (IBAN) غير صالح'), { status: 400 });
            if (v !== existing.ibanNumber) {
                const dup = await prisma_js_1.prisma.platformBankAccount.findUnique({ where: { ibanNumber: v } });
                if (dup)
                    throw Object.assign(new Error('رقم الآيبان مسجل لحساب آخر'), { status: 400 });
            }
            data.ibanNumber = v.slice(0, 40);
        }
        if (params.accountNum !== undefined) {
            const v = String(params.accountNum).trim();
            if (!v)
                throw Object.assign(new Error('رقم الحساب مطلوب'), { status: 400 });
            data.accountNum = v.slice(0, 50);
        }
        if (params.swiftCode !== undefined) {
            data.swiftCode = params.swiftCode ? String(params.swiftCode).trim().toUpperCase().slice(0, 20) : null;
        }
        if (params.currency !== undefined) {
            data.currency = String(params.currency).trim().toUpperCase().slice(0, 10) || 'SAR';
        }
        if (typeof params.isActive === 'boolean') {
            data.isActive = params.isActive;
        }
        return prisma_js_1.prisma.platformBankAccount.update({
            where: { id: validId },
            data,
        });
    }
    static async deletePlatformBankAccount(id) {
        const validId = (0, prisma_util_js_1.assertValidObjectId)(id, 'معرّف الحساب البنكي غير صالح');
        const existing = await prisma_js_1.prisma.platformBankAccount.findUnique({
            where: { id: validId },
            include: { _count: { select: { transfers: true } } },
        });
        if (!existing) {
            const err = new Error('الحساب البنكي غير موجود');
            err.status = 404;
            throw err;
        }
        if ((existing._count?.transfers || 0) > 0) {
            const account = await prisma_js_1.prisma.platformBankAccount.update({
                where: { id: validId },
                data: { isActive: false },
            });
            return { deleted: false, deactivated: true, account };
        }
        await prisma_js_1.prisma.platformBankAccount.delete({ where: { id: validId } });
        return { deleted: true, deactivated: false, id: validId };
    }
    static async deleteRfq(id) {
        const validId = (0, prisma_util_js_1.assertValidObjectId)(id, 'معرّف طلب التسعير غير صالح');
        const existing = await prisma_js_1.prisma.rFQRequest.findUnique({
            where: { id: validId },
            include: {
                quotes: {
                    include: { _count: { select: { shipments: true } } },
                },
            },
        });
        if (!existing) {
            const err = new Error('طلب التسعير غير موجود');
            err.status = 404;
            throw err;
        }
        const linkedShipments = existing.quotes.reduce((sum, q) => sum + (q._count?.shipments || 0), 0);
        if (linkedShipments > 0) {
            const err = new Error('لا يمكن حذف طلب تسعير مرتبط بشحنات قائمة');
            err.status = 400;
            throw err;
        }
        await prisma_js_1.prisma.rFQRequest.delete({ where: { id: validId } });
        return { deleted: true, id: validId, rfqNumber: existing.rfqNumber };
    }
    static async deleteBankTransfer(id) {
        const validId = (0, prisma_util_js_1.assertValidObjectId)(id, 'معرّف الحوالة غير صالح');
        const existing = await prisma_js_1.prisma.bankTransferTransaction.findUnique({
            where: { id: validId },
            include: { invoice: true },
        });
        if (!existing) {
            const err = new Error('الحوالة غير موجودة');
            err.status = 404;
            throw err;
        }
        await prisma_js_1.prisma.bankTransferTransaction.delete({ where: { id: validId } });
        const remainingTransfers = await prisma_js_1.prisma.bankTransferTransaction.count({
            where: { invoiceId: existing.invoiceId },
        });
        if (remainingTransfers === 0 && existing.invoice && existing.invoice.paymentStatus !== 'UNPAID') {
            await prisma_js_1.prisma.invoice.update({
                where: { id: existing.invoiceId },
                data: { paymentStatus: 'UNPAID' },
            });
        }
        return {
            deleted: true,
            id: validId,
            transferRefNumber: existing.transferRefNumber,
            invoiceResetToUnpaid: remainingTransfers === 0,
        };
    }
}
exports.AdminService = AdminService;
