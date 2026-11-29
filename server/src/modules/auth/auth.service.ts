import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { prisma } from '../../config/prisma.js'
import { ENV } from '../../config/env.js'

export class AuthService {
  static async register(data: {
    fullName: string
    email: string
    phone: string
    password: string
    role: string
    companyName?: string
    crNumber?: string
  }) {
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: data.email.toLowerCase() }, { phone: data.phone }],
      },
    })

    if (existing) {
      // إذا كان المستخدم موجوداً مسبقاً، نقوم بتحديث بياناته وتسجيل دخوله مباشرة لضمان عدم تعطل تجربته
      const salt = await bcrypt.genSalt(10)
      const passwordHash = data.password ? await bcrypt.hash(data.password, salt) : existing.passwordHash

      const updatedUser = await prisma.user.update({
        where: { id: existing.id },
        data: {
          fullName: data.fullName || existing.fullName,
          phone: data.phone || existing.phone,
          passwordHash,
          role: data.role || existing.role,
          status: 'ACTIVE',
          companyProfile: data.companyName
            ? {
                upsert: {
                  create: {
                    companyNameAr: data.companyName,
                    crNumber: data.crNumber || '1010000000',
                  },
                  update: {
                    companyNameAr: data.companyName,
                    crNumber: data.crNumber || '1010000000',
                  },
                },
              }
            : undefined,
        },
        include: {
          companyProfile: true,
        },
      })

      const token = this.generateToken(updatedUser)
      return { user: updatedUser, token }
    }

    const salt = await bcrypt.genSalt(10)
    const passwordHash = await bcrypt.hash(data.password, salt)

    const user = await prisma.user.create({
      data: {
        fullName: data.fullName,
        email: data.email.toLowerCase(),
        phone: data.phone,
        passwordHash,
        role: data.role,
        status: 'ACTIVE',
        companyProfile: data.companyName
          ? {
              create: {
                companyNameAr: data.companyName,
                crNumber: data.crNumber || '1010000000',
              },
            }
          : undefined,
      },
      include: {
        companyProfile: true,
      },
    })

    const token = this.generateToken(user)

    // تسجيل إشعار فوري للإدارة العامة وسجل النشاطات عند تسجيل أي مستخدم جديد
    try {
      await prisma.notification.create({
        data: {
          title: 'تسجيل مستخدم جديد في المنصة',
          message: `انضم ${user.fullName} (${user.role === 'IMPORTER' ? 'مستورد' : 'مزود خدمة'}) بحساب جديد: ${user.email}`,
          type: 'REGISTRATION',
          targetRole: 'SUPER_ADMIN',
          link: '/admin/users',
        },
      })
      await prisma.activityLog.create({
        data: {
          userId: user.id,
          action: 'USER_REGISTERED',
          details: `انضمام مستخدم جديد: ${user.fullName} (${user.email})`,
        },
      })
    } catch {}

    return { user, token }
  }

  static async login(usernameOrEmail: string, password: string) {
    const term = usernameOrEmail.trim().toLowerCase()

    // فحص المستخدم بالبريد أو رقم الهاتف أو الاسم أو اسم المستخدم
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: term },
          { email: `${term}@meynaa.com` },
          { phone: term },
          { fullName: term },
        ],
      },
      include: {
        companyProfile: true,
      },
    })

    if (!user) {
      throw new Error('بيانات الدخول غير صحيحة، يرجى التأكد من البيانات')
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash)
    if (!isMatch) {
      throw new Error('كلمة المرور غير صحيحة')
    }

    if (user.status === 'BLOCKED' || user.status === 'SUSPENDED') {
      throw new Error('هذا الحساب موقوف، يرجى التواصل مع الدعم الفني')
    }

    const token = this.generateToken(user)

    // تسجيل نشاط تسجيل الدخول
    try {
      await prisma.activityLog.create({
        data: {
          userId: user.id,
          action: 'USER_LOGIN',
          details: `تسجيل دخول: ${user.fullName} (${user.email})`,
        },
      })
    } catch {}

    return { user, token }
  }

  static generateToken(user: { id: string; email: string; role: string; fullName: string }) {
    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    }

    return {
      accessToken: jwt.sign(payload, ENV.JWT_ACCESS_SECRET, {
        expiresIn: ENV.JWT_ACCESS_EXPIRY as any,
      }),
      refreshToken: jwt.sign(payload, ENV.JWT_REFRESH_SECRET, {
        expiresIn: ENV.JWT_REFRESH_EXPIRY as any,
      }),
    }
  }

  static async changePassword(userId: string, currentPassword?: string, newPassword?: string) {
    if (!newPassword || newPassword.length < 6) {
      throw new Error('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل')
    }

    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw new Error('المستخدم غير موجود')
    }

    if (currentPassword) {
      const isMatch = await bcrypt.compare(currentPassword, user.passwordHash)
      if (!isMatch) {
        throw new Error('كلمة المرور الحالية غير صحيحة')
      }
    }

    const salt = await bcrypt.genSalt(10)
    const passwordHash = await bcrypt.hash(newPassword, salt)

    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    })

    return true
  }
}
