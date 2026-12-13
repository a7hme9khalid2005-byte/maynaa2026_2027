"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const crypto_1 = __importDefault(require("crypto"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const auth_service_js_1 = require("./auth.service.js");
const response_util_js_1 = require("../../utils/response.util.js");
const auth_middleware_js_1 = require("../../middlewares/auth.middleware.js");
const upload_middleware_js_1 = require("../../middlewares/upload.middleware.js");
const mail_util_js_1 = require("../../utils/mail.util.js");
const prisma_js_1 = require("../../config/prisma.js");
const reviews_service_js_1 = require("../reviews/reviews.service.js");
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
async function issueOtpRecord(normalizedEmail) {
    const recentCount = await prisma_js_1.prisma.otpCode.count({
        where: {
            email: normalizedEmail,
            createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) },
        },
    });
    if (recentCount >= 3) {
        return { rateLimited: true };
    }
    const otpCode = String(crypto_1.default.randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await prisma_js_1.prisma.otpCode.updateMany({
        where: { email: normalizedEmail, used: false },
        data: { used: true },
    });
    await prisma_js_1.prisma.otpCode.create({
        data: {
            email: normalizedEmail,
            code: otpCode,
            expiresAt,
        },
    });
    return { rateLimited: false, otpCode, expiresAt };
}
async function verifyAndConsumeOtpRecord(targetEmail, code) {
    const record = await prisma_js_1.prisma.otpCode.findFirst({
        where: {
            email: targetEmail,
            used: false,
            expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: 'desc' },
    });
    if (!record) {
        return { ok: false, status: 400, message: 'رمز التحقق غير صحيح أو انتهت صلاحيته، يرجى إعادة الإرسال' };
    }
    if (record.attempts >= 5) {
        await prisma_js_1.prisma.otpCode.update({
            where: { id: record.id },
            data: { used: true },
        });
        return { ok: false, status: 429, message: 'تم تجاوز الحد الأقصى للمحاولات الخاطئة، يرجى طلب رمز جديد' };
    }
    const expectedBuf = Buffer.from(record.code, 'utf8');
    const actualBuf = Buffer.from(code, 'utf8');
    const isMatch = expectedBuf.length === actualBuf.length && crypto_1.default.timingSafeEqual(expectedBuf, actualBuf);
    if (!isMatch) {
        await prisma_js_1.prisma.otpCode.update({
            where: { id: record.id },
            data: { attempts: { increment: 1 } },
        });
        return { ok: false, status: 400, message: 'رمز التحقق غير صحيح، يرجى التأكد من الرمز المرسل إلى بريدك' };
    }
    const consumed = await prisma_js_1.prisma.otpCode.updateMany({
        where: { id: record.id, used: false },
        data: { used: true },
    });
    if (consumed.count !== 1) {
        return { ok: false, status: 400, message: 'تم استخدام رمز التحقق مسبقاً، يرجى طلب رمز جديد' };
    }
    return { ok: true };
}
class AuthController {
    static async register(req, res) {
        try {
            const result = await auth_service_js_1.AuthService.register(req.body);
            return (0, response_util_js_1.sendSuccess)(res, result, 'تم إنشاء الحساب بنجاح', 201);
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'فشل إنشاء الحساب', 400);
        }
    }
    static async login(req, res) {
        try {
            const { usernameOrEmail, email, password } = req.body;
            const targetUser = (usernameOrEmail || email || '').trim();
            const result = await auth_service_js_1.AuthService.login(targetUser, password);
            return (0, response_util_js_1.sendSuccess)(res, result, 'تم تسجيل الدخول بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'فشل تسجيل الدخول', 401);
        }
    }
    // إرسال رمز التحقق (OTP) الحقيقي إلى بريد العميل وحفظه في MongoDB
    static async sendOtp(req, res) {
        try {
            const { email, fullName } = req.body;
            const normalizedEmail = typeof email === 'string' ? email.toLowerCase().trim() : '';
            if (!normalizedEmail || normalizedEmail.length > 254 || !EMAIL_REGEX.test(normalizedEmail)) {
                return (0, response_util_js_1.sendError)(res, 'البريد الإلكتروني غير صحيح', 400);
            }
            const issued = await issueOtpRecord(normalizedEmail);
            if (issued.rateLimited) {
                return (0, response_util_js_1.sendError)(res, 'تم تجاوز الحد المسموح لطلبات رمز التحقق، يرجى الانتظار قليلاً', 429);
            }
            await (0, mail_util_js_1.sendOtpEmail)(normalizedEmail, issued.otpCode, fullName);
            return (0, response_util_js_1.sendSuccess)(res, { email: normalizedEmail, sent: true, expiresAt: issued.expiresAt.getTime() }, `تم إرسال رمز التحقق بنجاح إلى (${normalizedEmail})`);
        }
        catch {
            return (0, response_util_js_1.sendError)(res, 'حدث خطأ أثناء إرسال رمز التحقق عبر البريد', 500);
        }
    }
    // التحقق من رمز الـ OTP عبر MongoDB مع حماية التوقيت وتحديد المحاولات
    static async verifyOtp(req, res) {
        try {
            const { email, phoneOrEmail, otpCode } = req.body;
            const targetEmail = String(email || phoneOrEmail || '').toLowerCase().trim();
            const code = String(otpCode || '').trim();
            if (!EMAIL_REGEX.test(targetEmail) || !/^\d{6}$/.test(code)) {
                return (0, response_util_js_1.sendError)(res, 'بيانات التحقق غير صالحة', 400);
            }
            const verification = await verifyAndConsumeOtpRecord(targetEmail, code);
            if (!verification.ok) {
                return (0, response_util_js_1.sendError)(res, verification.message, verification.status);
            }
            return (0, response_util_js_1.sendSuccess)(res, { verified: true }, 'تم التحقق من الرمز بنجاح وتفعيل الحساب');
        }
        catch {
            return (0, response_util_js_1.sendError)(res, 'حدث خطأ أثناء التحقق من الرمز', 500);
        }
    }
    static async forgotPassword(req, res) {
        try {
            const normalizedEmail = String(req.body?.email || '').toLowerCase().trim();
            if (!EMAIL_REGEX.test(normalizedEmail)) {
                return (0, response_util_js_1.sendError)(res, 'يرجى إدخال بريد إلكتروني صالح', 400);
            }
            const user = await prisma_js_1.prisma.user.findUnique({ where: { email: normalizedEmail } });
            if (user && user.status !== 'BLOCKED' && user.status !== 'SUSPENDED') {
                const issued = await issueOtpRecord(normalizedEmail);
                if (issued.rateLimited) {
                    return (0, response_util_js_1.sendError)(res, 'تم تجاوز الحد المسموح لطلبات استعادة كلمة المرور، يرجى الانتظار قليلاً', 429);
                }
                await (0, mail_util_js_1.sendPasswordResetOtpEmail)(normalizedEmail, issued.otpCode, user.fullName);
            }
            return (0, response_util_js_1.sendSuccess)(res, { email: normalizedEmail }, 'إذا كان البريد الإلكتروني مسجلاً لدينا، فسيصلك رمز استعادة كلمة المرور خلال لحظات');
        }
        catch {
            return (0, response_util_js_1.sendError)(res, 'حدث خطأ أثناء معالجة طلب استعادة كلمة المرور', 500);
        }
    }
    static async resetPassword(req, res) {
        try {
            const normalizedEmail = String(req.body?.email || '').toLowerCase().trim();
            const code = String(req.body?.otpCode || '').trim();
            const newPassword = String(req.body?.newPassword || '');
            if (!EMAIL_REGEX.test(normalizedEmail) || !/^\d{6}$/.test(code) || newPassword.length < 6) {
                return (0, response_util_js_1.sendError)(res, 'بيانات إعادة تعيين كلمة المرور غير صالحة', 400);
            }
            const verification = await verifyAndConsumeOtpRecord(normalizedEmail, code);
            if (!verification.ok) {
                return (0, response_util_js_1.sendError)(res, verification.message, verification.status);
            }
            const user = await prisma_js_1.prisma.user.findUnique({ where: { email: normalizedEmail } });
            if (!user) {
                return (0, response_util_js_1.sendError)(res, 'بيانات الحساب غير متاحة', 404);
            }
            const salt = await bcryptjs_1.default.genSalt(10);
            const passwordHash = await bcryptjs_1.default.hash(newPassword, salt);
            await prisma_js_1.prisma.user.update({
                where: { id: user.id },
                data: { passwordHash },
            });
            // إنهاء الجلسات الأخرى وإثبات العملية في سجل التدقيق
            await prisma_js_1.prisma.userSession.deleteMany({ where: { userId: user.id } }).catch(() => { });
            await prisma_js_1.prisma.activityLog
                .create({
                data: {
                    userId: user.id,
                    action: 'PASSWORD_RESET',
                    details: `تمت إعادة تعيين كلمة المرور عبر رمز التحقق للبريد: ${normalizedEmail}`,
                },
            })
                .catch(() => { });
            return (0, response_util_js_1.sendSuccess)(res, { reset: true }, 'تم تحديث كلمة المرور بنجاح، يمكنك الآن تسجيل الدخول');
        }
        catch {
            return (0, response_util_js_1.sendError)(res, 'حدث خطأ أثناء إعادة تعيين كلمة المرور', 500);
        }
    }
    static async me(req, res) {
        try {
            const baseUser = req.user;
            if (!baseUser?.id) {
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            }
            if (baseUser.role === 'PROVIDER') {
                const summary = await reviews_service_js_1.ReviewsService.getProviderRatingSummary(baseUser.id).catch(() => null);
                return (0, response_util_js_1.sendSuccess)(res, {
                    ...baseUser,
                    rating: summary ? summary.averageRating : 0,
                    reviewCount: summary ? summary.totalReviews : 0,
                    performanceSummary: summary ? summary.performanceSummary : null,
                }, 'تم استرجاع بيانات الحساب بنجاح');
            }
            return (0, response_util_js_1.sendSuccess)(res, baseUser, 'تم استرجاع بيانات الحساب بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر استرجاع بيانات الحساب', 400);
        }
    }
    static async updateProfile(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId)
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            const { fullName, managerName, phone, companyName, crNumber, vatNumber, businessSector, headquarters, jobTitle, annualImport, bankName, ibanNumber, savedAddresses, notificationPrefs, offeredServices, coverageRegions, establishedYear, twoFactorEnabled, } = req.body;
            const nameToUpdate = managerName || fullName;
            const savedAddressesStr = savedAddresses !== undefined
                ? typeof savedAddresses === 'string'
                    ? savedAddresses
                    : JSON.stringify(savedAddresses)
                : undefined;
            const notificationPrefsStr = notificationPrefs !== undefined
                ? typeof notificationPrefs === 'string'
                    ? notificationPrefs
                    : JSON.stringify(notificationPrefs)
                : undefined;
            const offeredServicesStr = offeredServices !== undefined
                ? typeof offeredServices === 'string'
                    ? offeredServices
                    : JSON.stringify(offeredServices)
                : undefined;
            const coverageRegionsStr = coverageRegions !== undefined
                ? typeof coverageRegions === 'string'
                    ? coverageRegions
                    : JSON.stringify(coverageRegions)
                : undefined;
            const profileData = {};
            if (companyName)
                profileData.companyNameAr = companyName;
            if (crNumber)
                profileData.crNumber = crNumber;
            if (vatNumber !== undefined)
                profileData.vatNumber = vatNumber;
            if (businessSector !== undefined)
                profileData.businessSector = businessSector;
            if (headquarters !== undefined)
                profileData.headquarters = headquarters;
            if (jobTitle !== undefined)
                profileData.jobTitle = jobTitle;
            if (annualImport !== undefined)
                profileData.annualImport = annualImport;
            if (bankName !== undefined)
                profileData.bankName = bankName;
            if (ibanNumber !== undefined)
                profileData.ibanNumber = ibanNumber;
            if (savedAddressesStr !== undefined)
                profileData.savedAddresses = savedAddressesStr;
            if (notificationPrefsStr !== undefined)
                profileData.notificationPrefs = notificationPrefsStr;
            if (offeredServicesStr !== undefined)
                profileData.offeredServices = offeredServicesStr;
            if (coverageRegionsStr !== undefined)
                profileData.coverageRegions = coverageRegionsStr;
            if (establishedYear !== undefined) {
                profileData.establishedYear = String(establishedYear).trim().slice(0, 20);
            }
            if (typeof twoFactorEnabled === 'boolean') {
                profileData.twoFactorEnabled = twoFactorEnabled;
            }
            const hasProfileUpdates = Object.keys(profileData).length > 0;
            const updated = await prisma_js_1.prisma.user.update({
                where: { id: userId },
                data: {
                    fullName: nameToUpdate || undefined,
                    phone: phone || undefined,
                    companyProfile: hasProfileUpdates
                        ? {
                            upsert: {
                                create: {
                                    companyNameAr: companyName || 'مؤسسة تجارية',
                                    crNumber: crNumber || '1010000000',
                                    ...profileData,
                                },
                                update: profileData,
                            },
                        }
                        : undefined,
                },
                include: { companyProfile: true },
            });
            const userProfile = (0, auth_middleware_js_1.buildSafeAuthUser)(updated);
            return (0, response_util_js_1.sendSuccess)(res, userProfile, 'تم حفظ وتحديث البيانات في قاعدة البيانات بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'فشل تحديث البيانات', 400);
        }
    }
    static async uploadAvatar(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId)
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            let nextAvatarUrl = '';
            if (req.file?.buffer) {
                nextAvatarUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
            }
            else if (typeof req.body?.avatarDataUrl === 'string') {
                const candidate = req.body.avatarDataUrl.trim();
                if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(candidate)) {
                    return (0, response_util_js_1.sendError)(res, 'صيغة الصورة غير مدعومة! الصيغ المسموحة: JPG, PNG, WEBP فقط.', 400);
                }
                if (candidate.length > 2 * 1024 * 1024) {
                    return (0, response_util_js_1.sendError)(res, 'حجم الصورة يتجاوز الحد المسموح للحفظ المباشر', 400);
                }
                nextAvatarUrl = candidate;
            }
            else {
                return (0, response_util_js_1.sendError)(res, 'يرجى اختيار صورة للملف الشخصي بصيغة JPG أو PNG أو WEBP', 400);
            }
            const previousAvatarUrl = req.user?.avatarUrl;
            const updated = await prisma_js_1.prisma.user.update({
                where: { id: userId },
                data: { avatarUrl: nextAvatarUrl },
                include: { companyProfile: true },
            });
            await (0, upload_middleware_js_1.removeAvatarFileSafely)(previousAvatarUrl);
            return (0, response_util_js_1.sendSuccess)(res, (0, auth_middleware_js_1.buildSafeAuthUser)(updated), 'تم حفظ صورة الملف الشخصي بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر حفظ صورة الملف الشخصي', 400);
        }
    }
    static async deleteAvatar(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId)
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            const previousAvatarUrl = req.user?.avatarUrl;
            let nextNotificationPrefs;
            const rawPrefs = req.user?.companyProfile?.notificationPrefs;
            if (rawPrefs) {
                try {
                    const parsed = typeof rawPrefs === 'string' ? JSON.parse(rawPrefs) : { ...rawPrefs };
                    if (parsed && typeof parsed === 'object' && '__avatarUrl' in parsed) {
                        delete parsed.__avatarUrl;
                        nextNotificationPrefs = JSON.stringify(parsed);
                    }
                }
                catch {
                    // ignore parse error
                }
            }
            const updated = await prisma_js_1.prisma.user.update({
                where: { id: userId },
                data: {
                    avatarUrl: null,
                    ...(nextNotificationPrefs !== undefined
                        ? {
                            companyProfile: {
                                update: {
                                    notificationPrefs: nextNotificationPrefs,
                                },
                            },
                        }
                        : {}),
                },
                include: { companyProfile: true },
            });
            await (0, upload_middleware_js_1.removeAvatarFileSafely)(previousAvatarUrl);
            return (0, response_util_js_1.sendSuccess)(res, (0, auth_middleware_js_1.buildSafeAuthUser)(updated), 'تمت إزالة صورة الملف الشخصي بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر إزالة صورة الملف الشخصي', 400);
        }
    }
    static async changePassword(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId)
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            const { currentPassword, newPassword } = req.body;
            await auth_service_js_1.AuthService.changePassword(userId, currentPassword, newPassword);
            return (0, response_util_js_1.sendSuccess)(res, null, 'تم تحديث كلمة المرور بنجاح في قاعدة البيانات');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'فشل تحديث كلمة المرور', 400);
        }
    }
    static async getSessions(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId)
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            let sessions = await prisma_js_1.prisma.userSession.findMany({
                where: { userId },
                orderBy: [{ isCurrent: 'desc' }, { lastActive: 'desc' }],
            });
            if (sessions.length === 0) {
                const ua = req.headers['user-agent'];
                const parsed = parseClientDeviceInfo(ua);
                const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || '';
                const city = req.headers['x-vercel-ip-city'] || '';
                const country = req.headers['x-vercel-ip-country'] || '';
                const location = city && country ? `${city}، ${country}` : 'فلسطين';
                const newSession = await prisma_js_1.prisma.userSession.create({
                    data: {
                        userId,
                        device: parsed.device,
                        browser: parsed.browser,
                        deviceType: parsed.deviceType,
                        location,
                        ip,
                        isCurrent: true,
                    },
                });
                sessions = [newSession];
            }
            return (0, response_util_js_1.sendSuccess)(res, sessions, 'تم جلب الجلسات النشطة بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'فشل جلب الجلسات', 400);
        }
    }
    static async syncSession(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId)
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            const { device, browser, deviceType, location, ip } = req.body;
            const ua = req.headers['user-agent'];
            const parsed = parseClientDeviceInfo(ua);
            const finalDevice = device || parsed.device;
            const finalBrowser = browser || parsed.browser;
            const finalDeviceType = deviceType || parsed.deviceType;
            const finalLocation = location || 'فلسطين';
            const finalIp = ip || req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || '';
            // إبقاء الجلسة الحالية نشطة وإلغاء حالة الحالية عن باقي الجلسات
            await prisma_js_1.prisma.userSession.updateMany({
                where: { userId },
                data: { isCurrent: false },
            });
            const existing = await prisma_js_1.prisma.userSession.findFirst({
                where: { userId, device: finalDevice, browser: finalBrowser },
            });
            if (existing) {
                await prisma_js_1.prisma.userSession.update({
                    where: { id: existing.id },
                    data: {
                        location: finalLocation,
                        ip: finalIp,
                        isCurrent: true,
                        lastActive: new Date(),
                    },
                });
            }
            else {
                await prisma_js_1.prisma.userSession.create({
                    data: {
                        userId,
                        device: finalDevice,
                        browser: finalBrowser,
                        deviceType: finalDeviceType,
                        location: finalLocation,
                        ip: finalIp,
                        isCurrent: true,
                    },
                });
            }
            const sessions = await prisma_js_1.prisma.userSession.findMany({
                where: { userId },
                orderBy: [{ isCurrent: 'desc' }, { lastActive: 'desc' }],
            });
            return (0, response_util_js_1.sendSuccess)(res, sessions, 'تمت مزامنة الجلسة الحقيقية بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'فشل مزامنة الجلسة', 400);
        }
    }
    static async logoutOtherSessions(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId)
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            await prisma_js_1.prisma.userSession.deleteMany({
                where: {
                    userId,
                    isCurrent: false,
                },
            });
            const remaining = await prisma_js_1.prisma.userSession.findMany({
                where: { userId },
            });
            return (0, response_util_js_1.sendSuccess)(res, remaining, 'تم تسجيل الخروج من كافة الأجهزة الأخرى بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'فشل إنهاء الجلسات الأخرى', 400);
        }
    }
}
exports.AuthController = AuthController;
function parseClientDeviceInfo(ua) {
    if (!ua) {
        return { device: 'Windows PC', browser: 'Google Chrome', deviceType: 'desktop' };
    }
    let device = 'كمبيوتر شخصي';
    let deviceType = 'desktop';
    let browser = 'متصفح الإنترنت';
    if (/windows/i.test(ua)) {
        device = 'Windows PC';
        deviceType = 'desktop';
    }
    else if (/iphone/i.test(ua)) {
        device = 'Apple iPhone';
        deviceType = 'mobile';
    }
    else if (/ipad/i.test(ua)) {
        device = 'Apple iPad';
        deviceType = 'tablet';
    }
    else if (/macintosh|mac os/i.test(ua)) {
        device = 'MacBook';
        deviceType = 'desktop';
    }
    else if (/android/i.test(ua)) {
        device = 'Android Device';
        deviceType = 'mobile';
    }
    else if (/linux/i.test(ua)) {
        device = 'Linux Workstation';
        deviceType = 'desktop';
    }
    if (/edg/i.test(ua)) {
        browser = 'Microsoft Edge';
    }
    else if (/chrome|crios/i.test(ua) && !/opr|opera/i.test(ua)) {
        browser = 'Google Chrome';
    }
    else if (/safari/i.test(ua) && !/chrome/i.test(ua)) {
        browser = 'Safari';
    }
    else if (/firefox|fxios/i.test(ua)) {
        browser = 'Firefox';
    }
    else if (/opr|opera/i.test(ua)) {
        browser = 'Opera';
    }
    return { device, browser, deviceType };
}
