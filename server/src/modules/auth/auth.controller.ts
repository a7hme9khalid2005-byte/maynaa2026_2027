import { Request, Response } from 'express'
import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { AuthService } from './auth.service.js'
import { sendSuccess, sendError, handleControllerError } from '../../utils/response.util.js'
import { AuthRequest, buildSafeAuthUser } from '../../middlewares/auth.middleware.js'
import { removeAvatarFileSafely } from '../../middlewares/upload.middleware.js'
import { sendOtpEmail, sendPasswordResetOtpEmail } from '../../utils/mail.util.js'
import { prisma } from '../../config/prisma.js'
import { ReviewsService } from '../reviews/reviews.service.js'

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/

async function issueOtpRecord(normalizedEmail: string) {
  const recentCount = await prisma.otpCode.count({
    where: {
      email: normalizedEmail,
      createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) },
    },
  })
  if (recentCount >= 3) {
    return { rateLimited: true as const }
  }

  const otpCode = String(crypto.randomInt(100000, 1000000))
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000)

  await prisma.otpCode.updateMany({
    where: { email: normalizedEmail, used: false },
    data: { used: true },
  })

  await prisma.otpCode.create({
    data: {
      email: normalizedEmail,
      code: otpCode,
      expiresAt,
    },
  })

  return { rateLimited: false as const, otpCode, expiresAt }
}

async function verifyAndConsumeOtpRecord(targetEmail: string, code: string) {
  const record = await prisma.otpCode.findFirst({
    where: {
      email: targetEmail,
      used: false,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  })

  if (!record) {
    return { ok: false as const, status: 400, message: 'رمز التحقق غير صحيح أو انتهت صلاحيته، يرجى إعادة الإرسال' }
  }

  if (record.attempts >= 5) {
    await prisma.otpCode.update({
      where: { id: record.id },
      data: { used: true },
    })
    return { ok: false as const, status: 429, message: 'تم تجاوز الحد الأقصى للمحاولات الخاطئة، يرجى طلب رمز جديد' }
  }

  const expectedBuf = Buffer.from(record.code, 'utf8')
  const actualBuf = Buffer.from(code, 'utf8')
  const isMatch = expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf)

  if (!isMatch) {
    await prisma.otpCode.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    })
    return { ok: false as const, status: 400, message: 'رمز التحقق غير صحيح، يرجى التأكد من الرمز المرسل إلى بريدك' }
  }

  const consumed = await prisma.otpCode.updateMany({
    where: { id: record.id, used: false },
    data: { used: true },
  })

  if (consumed.count !== 1) {
    return { ok: false as const, status: 400, message: 'تم استخدام رمز التحقق مسبقاً، يرجى طلب رمز جديد' }
  }

  return { ok: true as const }
}

export class AuthController {
  static async register(req: Request, res: Response) {
    try {
      const result = await AuthService.register(req.body)
      return sendSuccess(res, result, 'تم إنشاء الحساب بنجاح', 201)
    } catch (err: any) {
      return handleControllerError(res, err, 'فشل إنشاء الحساب', 400)
    }
  }

  static async login(req: Request, res: Response) {
    try {
      const { usernameOrEmail, email, password } = req.body
      const targetUser = (usernameOrEmail || email || '').trim()
      const result = await AuthService.login(targetUser, password)
      return sendSuccess(res, result, 'تم تسجيل الدخول بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'فشل تسجيل الدخول', 401)
    }
  }

  // إرسال رمز التحقق (OTP) الحقيقي إلى بريد العميل وحفظه في MongoDB
  static async sendOtp(req: Request, res: Response) {
    try {
      const { email, fullName } = req.body
      const normalizedEmail = typeof email === 'string' ? email.toLowerCase().trim() : ''
      if (!normalizedEmail || normalizedEmail.length > 254 || !EMAIL_REGEX.test(normalizedEmail)) {
        return sendError(res, 'البريد الإلكتروني غير صحيح', 400)
      }

      const issued = await issueOtpRecord(normalizedEmail)
      if (issued.rateLimited) {
        return sendError(res, 'تم تجاوز الحد المسموح لطلبات رمز التحقق، يرجى الانتظار قليلاً', 429)
      }

      await sendOtpEmail(normalizedEmail, issued.otpCode, fullName)

      return sendSuccess(
        res,
        { email: normalizedEmail, sent: true, expiresAt: issued.expiresAt.getTime() },
        `تم إرسال رمز التحقق بنجاح إلى (${normalizedEmail})`
      )
    } catch {
      return sendError(res, 'حدث خطأ أثناء إرسال رمز التحقق عبر البريد', 500)
    }
  }

  // التحقق من رمز الـ OTP عبر MongoDB مع حماية التوقيت وتحديد المحاولات
  static async verifyOtp(req: Request, res: Response) {
    try {
      const { email, phoneOrEmail, otpCode } = req.body
      const targetEmail = String(email || phoneOrEmail || '').toLowerCase().trim()
      const code = String(otpCode || '').trim()

      if (!EMAIL_REGEX.test(targetEmail) || !/^\d{6}$/.test(code)) {
        return sendError(res, 'بيانات التحقق غير صالحة', 400)
      }

      const verification = await verifyAndConsumeOtpRecord(targetEmail, code)
      if (!verification.ok) {
        return sendError(res, verification.message, verification.status)
      }

      return sendSuccess(res, { verified: true }, 'تم التحقق من الرمز بنجاح وتفعيل الحساب')
    } catch {
      return sendError(res, 'حدث خطأ أثناء التحقق من الرمز', 500)
    }
  }

  static async forgotPassword(req: Request, res: Response) {
    try {
      const normalizedEmail = String(req.body?.email || '').toLowerCase().trim()
      if (!EMAIL_REGEX.test(normalizedEmail)) {
        return sendError(res, 'يرجى إدخال بريد إلكتروني صالح', 400)
      }

      const user = await prisma.user.findUnique({ where: { email: normalizedEmail } })
      if (user && user.status !== 'BLOCKED' && user.status !== 'SUSPENDED') {
        const issued = await issueOtpRecord(normalizedEmail)
        if (issued.rateLimited) {
          return sendError(res, 'تم تجاوز الحد المسموح لطلبات استعادة كلمة المرور، يرجى الانتظار قليلاً', 429)
        }
        await sendPasswordResetOtpEmail(normalizedEmail, issued.otpCode, user.fullName)
      }

      return sendSuccess(
        res,
        { email: normalizedEmail },
        'إذا كان البريد الإلكتروني مسجلاً لدينا، فسيصلك رمز استعادة كلمة المرور خلال لحظات'
      )
    } catch {
      return sendError(res, 'حدث خطأ أثناء معالجة طلب استعادة كلمة المرور', 500)
    }
  }

  static async resetPassword(req: Request, res: Response) {
    try {
      const normalizedEmail = String(req.body?.email || '').toLowerCase().trim()
      const code = String(req.body?.otpCode || '').trim()
      const newPassword = String(req.body?.newPassword || '')

      if (!EMAIL_REGEX.test(normalizedEmail) || !/^\d{6}$/.test(code) || newPassword.length < 6) {
        return sendError(res, 'بيانات إعادة تعيين كلمة المرور غير صالحة', 400)
      }

      const verification = await verifyAndConsumeOtpRecord(normalizedEmail, code)
      if (!verification.ok) {
        return sendError(res, verification.message, verification.status)
      }

      const user = await prisma.user.findUnique({ where: { email: normalizedEmail } })
      if (!user) {
        return sendError(res, 'بيانات الحساب غير متاحة', 404)
      }

      const salt = await bcrypt.genSalt(10)
      const passwordHash = await bcrypt.hash(newPassword, salt)

      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      })

      // إنهاء الجلسات الأخرى وإثبات العملية في سجل التدقيق
      await prisma.userSession.deleteMany({ where: { userId: user.id } }).catch(() => {})
      await prisma.activityLog
        .create({
          data: {
            userId: user.id,
            action: 'PASSWORD_RESET',
            details: `تمت إعادة تعيين كلمة المرور عبر رمز التحقق للبريد: ${normalizedEmail}`,
          },
        })
        .catch(() => {})

      return sendSuccess(res, { reset: true }, 'تم تحديث كلمة المرور بنجاح، يمكنك الآن تسجيل الدخول')
    } catch {
      return sendError(res, 'حدث خطأ أثناء إعادة تعيين كلمة المرور', 500)
    }
  }

  static async me(req: AuthRequest, res: Response) {
    try {
      const baseUser = req.user
      if (!baseUser?.id) {
        return sendError(res, 'غير مصرح', 401)
      }

      if (baseUser.role === 'PROVIDER') {
        const summary = await ReviewsService.getProviderRatingSummary(baseUser.id).catch(() => null)
        return sendSuccess(
          res,
          {
            ...baseUser,
            rating: summary ? summary.averageRating : 0,
            reviewCount: summary ? summary.totalReviews : 0,
            performanceSummary: summary ? summary.performanceSummary : null,
          },
          'تم استرجاع بيانات الحساب بنجاح'
        )
      }

      return sendSuccess(res, baseUser, 'تم استرجاع بيانات الحساب بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر استرجاع بيانات الحساب', 400)
    }
  }

  static async updateProfile(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id
      if (!userId) return sendError(res, 'غير مصرح', 401)

      const {
        fullName,
        managerName,
        phone,
        companyName,
        crNumber,
        vatNumber,
        businessSector,
        headquarters,
        jobTitle,
        annualImport,
        bankName,
        ibanNumber,
        savedAddresses,
        notificationPrefs,
        offeredServices,
        coverageRegions,
        establishedYear,
        twoFactorEnabled,
      } = req.body

      const nameToUpdate = managerName || fullName

      const savedAddressesStr =
        savedAddresses !== undefined
          ? typeof savedAddresses === 'string'
            ? savedAddresses
            : JSON.stringify(savedAddresses)
          : undefined

      const notificationPrefsStr =
        notificationPrefs !== undefined
          ? typeof notificationPrefs === 'string'
            ? notificationPrefs
            : JSON.stringify(notificationPrefs)
          : undefined

      const offeredServicesStr =
        offeredServices !== undefined
          ? typeof offeredServices === 'string'
            ? offeredServices
            : JSON.stringify(offeredServices)
          : undefined

      const coverageRegionsStr =
        coverageRegions !== undefined
          ? typeof coverageRegions === 'string'
            ? coverageRegions
            : JSON.stringify(coverageRegions)
          : undefined

      const profileData: any = {}
      if (companyName) profileData.companyNameAr = companyName
      if (crNumber) profileData.crNumber = crNumber
      if (vatNumber !== undefined) profileData.vatNumber = vatNumber
      if (businessSector !== undefined) profileData.businessSector = businessSector
      if (headquarters !== undefined) profileData.headquarters = headquarters
      if (jobTitle !== undefined) profileData.jobTitle = jobTitle
      if (annualImport !== undefined) profileData.annualImport = annualImport
      if (bankName !== undefined) profileData.bankName = bankName
      if (ibanNumber !== undefined) profileData.ibanNumber = ibanNumber
      if (savedAddressesStr !== undefined) profileData.savedAddresses = savedAddressesStr
      if (notificationPrefsStr !== undefined) profileData.notificationPrefs = notificationPrefsStr
      if (offeredServicesStr !== undefined) profileData.offeredServices = offeredServicesStr
      if (coverageRegionsStr !== undefined) profileData.coverageRegions = coverageRegionsStr
      if (establishedYear !== undefined) {
        profileData.establishedYear = String(establishedYear).trim().slice(0, 20)
      }
      if (typeof twoFactorEnabled === 'boolean') {
        profileData.twoFactorEnabled = twoFactorEnabled
      }

      const hasProfileUpdates = Object.keys(profileData).length > 0

      const updated = await prisma.user.update({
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
      })

      const userProfile = buildSafeAuthUser(updated)

      return sendSuccess(res, userProfile, 'تم حفظ وتحديث البيانات في قاعدة البيانات بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'فشل تحديث البيانات', 400)
    }
  }

  static async uploadAvatar(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id
      if (!userId) return sendError(res, 'غير مصرح', 401)

      let nextAvatarUrl = ''
      if (req.file?.buffer) {
        nextAvatarUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`
      } else if (typeof req.body?.avatarDataUrl === 'string') {
        const candidate = req.body.avatarDataUrl.trim()
        if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(candidate)) {
          return sendError(res, 'صيغة الصورة غير مدعومة! الصيغ المسموحة: JPG, PNG, WEBP فقط.', 400)
        }
        if (candidate.length > 2 * 1024 * 1024) {
          return sendError(res, 'حجم الصورة يتجاوز الحد المسموح للحفظ المباشر', 400)
        }
        nextAvatarUrl = candidate
      } else {
        return sendError(res, 'يرجى اختيار صورة للملف الشخصي بصيغة JPG أو PNG أو WEBP', 400)
      }

      const previousAvatarUrl = req.user?.avatarUrl
      const updated = await prisma.user.update({
        where: { id: userId },
        data: { avatarUrl: nextAvatarUrl },
        include: { companyProfile: true },
      })

      await removeAvatarFileSafely(previousAvatarUrl)

      return sendSuccess(res, buildSafeAuthUser(updated), 'تم حفظ صورة الملف الشخصي بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر حفظ صورة الملف الشخصي', 400)
    }
  }

  static async deleteAvatar(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id
      if (!userId) return sendError(res, 'غير مصرح', 401)

      const previousAvatarUrl = req.user?.avatarUrl
      let nextNotificationPrefs: string | undefined
      const rawPrefs = req.user?.companyProfile?.notificationPrefs
      if (rawPrefs) {
        try {
          const parsed = typeof rawPrefs === 'string' ? JSON.parse(rawPrefs) : { ...rawPrefs }
          if (parsed && typeof parsed === 'object' && '__avatarUrl' in parsed) {
            delete parsed.__avatarUrl
            nextNotificationPrefs = JSON.stringify(parsed)
          }
        } catch {
          // ignore parse error
        }
      }

      const updated = await prisma.user.update({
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
      })

      await removeAvatarFileSafely(previousAvatarUrl)

      return sendSuccess(res, buildSafeAuthUser(updated), 'تمت إزالة صورة الملف الشخصي بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'تعذر إزالة صورة الملف الشخصي', 400)
    }
  }

  static async changePassword(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id
      if (!userId) return sendError(res, 'غير مصرح', 401)
      const { currentPassword, newPassword } = req.body

      await AuthService.changePassword(userId, currentPassword, newPassword)
      return sendSuccess(res, null, 'تم تحديث كلمة المرور بنجاح في قاعدة البيانات')
    } catch (err: any) {
      return handleControllerError(res, err, 'فشل تحديث كلمة المرور', 400)
    }
  }

  static async getSessions(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id
      if (!userId) return sendError(res, 'غير مصرح', 401)

      let sessions = await prisma.userSession.findMany({
        where: { userId },
        orderBy: [{ isCurrent: 'desc' }, { lastActive: 'desc' }],
      })

      if (sessions.length === 0) {
        const ua = req.headers['user-agent'] as string | undefined
        const parsed = parseClientDeviceInfo(ua)
        const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || ''
        const city = (req.headers['x-vercel-ip-city'] as string) || ''
        const country = (req.headers['x-vercel-ip-country'] as string) || ''
        const location = city && country ? `${city}، ${country}` : 'فلسطين'

        const newSession = await prisma.userSession.create({
          data: {
            userId,
            device: parsed.device,
            browser: parsed.browser,
            deviceType: parsed.deviceType,
            location,
            ip,
            isCurrent: true,
          },
        })
        sessions = [newSession]
      }

      return sendSuccess(res, sessions, 'تم جلب الجلسات النشطة بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'فشل جلب الجلسات', 400)
    }
  }

  static async syncSession(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id
      if (!userId) return sendError(res, 'غير مصرح', 401)

      const { device, browser, deviceType, location, ip } = req.body
      const ua = req.headers['user-agent'] as string | undefined
      const parsed = parseClientDeviceInfo(ua)

      const finalDevice = device || parsed.device
      const finalBrowser = browser || parsed.browser
      const finalDeviceType = deviceType || parsed.deviceType
      const finalLocation = location || 'فلسطين'
      const finalIp = ip || (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || ''

      // إبقاء الجلسة الحالية نشطة وإلغاء حالة الحالية عن باقي الجلسات
      await prisma.userSession.updateMany({
        where: { userId },
        data: { isCurrent: false },
      })

      const existing = await prisma.userSession.findFirst({
        where: { userId, device: finalDevice, browser: finalBrowser },
      })

      if (existing) {
        await prisma.userSession.update({
          where: { id: existing.id },
          data: {
            location: finalLocation,
            ip: finalIp,
            isCurrent: true,
            lastActive: new Date(),
          },
        })
      } else {
        await prisma.userSession.create({
          data: {
            userId,
            device: finalDevice,
            browser: finalBrowser,
            deviceType: finalDeviceType,
            location: finalLocation,
            ip: finalIp,
            isCurrent: true,
          },
        })
      }

      const sessions = await prisma.userSession.findMany({
        where: { userId },
        orderBy: [{ isCurrent: 'desc' }, { lastActive: 'desc' }],
      })

      return sendSuccess(res, sessions, 'تمت مزامنة الجلسة الحقيقية بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'فشل مزامنة الجلسة', 400)
    }
  }

  static async logoutOtherSessions(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id
      if (!userId) return sendError(res, 'غير مصرح', 401)

      await prisma.userSession.deleteMany({
        where: {
          userId,
          isCurrent: false,
        },
      })

      const remaining = await prisma.userSession.findMany({
        where: { userId },
      })

      return sendSuccess(res, remaining, 'تم تسجيل الخروج من كافة الأجهزة الأخرى بنجاح')
    } catch (err: any) {
      return handleControllerError(res, err, 'فشل إنهاء الجلسات الأخرى', 400)
    }
  }
}

function parseClientDeviceInfo(ua?: string) {
  if (!ua) {
    return { device: 'Windows PC', browser: 'Google Chrome', deviceType: 'desktop' }
  }
  let device = 'كمبيوتر شخصي'
  let deviceType = 'desktop'
  let browser = 'متصفح الإنترنت'

  if (/windows/i.test(ua)) {
    device = 'Windows PC'
    deviceType = 'desktop'
  } else if (/iphone/i.test(ua)) {
    device = 'Apple iPhone'
    deviceType = 'mobile'
  } else if (/ipad/i.test(ua)) {
    device = 'Apple iPad'
    deviceType = 'tablet'
  } else if (/macintosh|mac os/i.test(ua)) {
    device = 'MacBook'
    deviceType = 'desktop'
  } else if (/android/i.test(ua)) {
    device = 'Android Device'
    deviceType = 'mobile'
  } else if (/linux/i.test(ua)) {
    device = 'Linux Workstation'
    deviceType = 'desktop'
  }

  if (/edg/i.test(ua)) {
    browser = 'Microsoft Edge'
  } else if (/chrome|crios/i.test(ua) && !/opr|opera/i.test(ua)) {
    browser = 'Google Chrome'
  } else if (/safari/i.test(ua) && !/chrome/i.test(ua)) {
    browser = 'Safari'
  } else if (/firefox|fxios/i.test(ua)) {
    browser = 'Firefox'
  } else if (/opr|opera/i.test(ua)) {
    browser = 'Opera'
  }

  return { device, browser, deviceType }
}
