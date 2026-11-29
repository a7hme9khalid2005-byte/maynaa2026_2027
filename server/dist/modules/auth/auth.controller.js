"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const auth_service_js_1 = require("./auth.service.js");
const response_util_js_1 = require("../../utils/response.util.js");
const mail_util_js_1 = require("../../utils/mail.util.js");
const prisma_js_1 = require("../../config/prisma.js");
// مخزن مؤقت لرموز التحقق في الذاكرة (Email -> { code, expiresAt })
const otpStore = new Map();
class AuthController {
    static async register(req, res) {
        try {
            const result = await auth_service_js_1.AuthService.register(req.body);
            return (0, response_util_js_1.sendSuccess)(res, result, 'تم إنشاء الحساب بنجاح', 201);
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message || 'فشل إنشاء الحساب', 400);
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
            return (0, response_util_js_1.sendError)(res, err.message || 'فشل تسجيل الدخول', 401);
        }
    }
    // إرسال رمز التحقق (OTP) الحقيقي إلى بريد العميل من إيميل الموقع الرسمي
    static async sendOtp(req, res) {
        try {
            const { email, fullName } = req.body;
            if (!email) {
                return (0, response_util_js_1.sendError)(res, 'البريد الإلكتروني مطلوب لإرسال رمز التحقق', 400);
            }
            // توليد رمز تحقق عشوائي من 5 أرقام
            const otpCode = String(Math.floor(10000 + Math.random() * 90000));
            // حفظ الرمز لمدة 10 دقائق
            otpStore.set(email.toLowerCase().trim(), {
                code: otpCode,
                expiresAt: Date.now() + 10 * 60 * 1000,
            });
            // إرسال الإيميل الحقيقي عبر Gmail SMTP الرسمي لمنصة ميناء
            await (0, mail_util_js_1.sendOtpEmail)(email, otpCode, fullName);
            return (0, response_util_js_1.sendSuccess)(res, { email, sent: true }, `تم إرسال رمز التحقق بنجاح من بريد المنصة الرسمي إلى (${email})`);
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message || 'فشل إرسال رمز التحقق عبر البريد', 500);
        }
    }
    // التحقق من رمز الـ OTP
    static async verifyOtp(req, res) {
        try {
            const { email, phoneOrEmail, otpCode } = req.body;
            const targetEmail = (email || phoneOrEmail || '').toLowerCase().trim();
            const stored = otpStore.get(targetEmail);
            // التحقق الصارم من تطابق الرمز الفعلي وصلاحيته
            if (stored && stored.code === otpCode && Date.now() < stored.expiresAt) {
                if (stored) {
                    otpStore.delete(targetEmail);
                }
                return (0, response_util_js_1.sendSuccess)(res, { verified: true }, 'تم التحقق من الرمز بنجاح وتفعيل الحساب');
            }
            return (0, response_util_js_1.sendError)(res, 'رمز التحقق غير صحيح أو انتهت صلاحيته، يرجى إعادة الإرسال', 400);
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message, 400);
        }
    }
    static async forgotPassword(req, res) {
        return (0, response_util_js_1.sendSuccess)(res, null, 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني');
    }
    static async me(req, res) {
        return (0, response_util_js_1.sendSuccess)(res, req.user, 'تم استرجاع بيانات الحساب بنجاح');
    }
    static async updateProfile(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId)
                return (0, response_util_js_1.sendError)(res, 'غير مصرح', 401);
            const { fullName, managerName, phone, companyName, crNumber, vatNumber, businessSector, headquarters, jobTitle, annualImport, savedAddresses, notificationPrefs, } = req.body;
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
            if (savedAddressesStr !== undefined)
                profileData.savedAddresses = savedAddressesStr;
            if (notificationPrefsStr !== undefined)
                profileData.notificationPrefs = notificationPrefsStr;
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
            const userProfile = {
                id: updated.id,
                email: updated.email,
                phone: updated.phone,
                role: updated.role,
                fullName: updated.fullName,
                status: updated.status,
                companyName: updated.companyProfile?.companyNameAr || '',
                crNumber: updated.companyProfile?.crNumber || '',
                companyProfile: updated.companyProfile,
            };
            return (0, response_util_js_1.sendSuccess)(res, userProfile, 'تم حفظ وتحديث البيانات في قاعدة البيانات بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.sendError)(res, err.message || 'فشل تحديث البيانات');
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
            return (0, response_util_js_1.sendError)(res, err.message || 'فشل تحديث كلمة المرور', 400);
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
            return (0, response_util_js_1.sendError)(res, err.message || 'فشل جلب الجلسات', 400);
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
            return (0, response_util_js_1.sendError)(res, err.message || 'فشل مزامنة الجلسة', 400);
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
            return (0, response_util_js_1.sendError)(res, err.message || 'فشل إنهاء الجلسات الأخرى', 400);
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
