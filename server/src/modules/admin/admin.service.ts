import crypto from 'crypto'
import { prisma } from '../../config/prisma.js'
import { assertValidObjectId } from '../../utils/prisma.util.js'

export class AdminService {
  // 1. إحصائيات لوحة التحكم العامة (KPIs)
  static async getDashboardKPIs() {
    const totalUsers = await prisma.user.count()
    const totalImporters = await prisma.user.count({ where: { role: 'IMPORTER' } })
    const totalProviders = await prisma.user.count({ where: { role: 'PROVIDER' } })
    const activeTrucks = await prisma.truck.count()
    const totalShipments = await prisma.shipment.count()
    const seaShipments = await prisma.shipment.count({ where: { sector: 'SEA_FREIGHT' } })
    const landShipments = await prisma.shipment.count({ where: { sector: 'LAND_TRANSPORT' } })
    const airShipments = await prisma.shipment.count({ where: { sector: 'AIR_FREIGHT' } })
    const customsShipments = await prisma.shipment.count({ where: { sector: 'CUSTOMS_CLEARANCE' } })
    const pendingTransfers = await prisma.bankTransferTransaction.count({ where: { status: 'SUBMITTED_TO_ADMIN' } })
    const activeAlerts = await prisma.fleetAlert.count({ where: { isResolved: false } })
    const [deliveredShipments, delayedShipments] = await Promise.all([
      prisma.shipment.count({ where: { status: 'DELIVERED' } }),
      prisma.shipment.count({ where: { status: 'DELAYED' } }),
    ])
    const slaTotal = deliveredShipments + delayedShipments
    const onTimeRate = slaTotal > 0 ? Math.round((deliveredShipments / slaTotal) * 100) : 0

    const invoices = await prisma.invoice.findMany({
      select: { totalAmount: true, commissionAmount: true, paymentStatus: true },
    })

    const totalRevenue = invoices.reduce((sum, i) => sum + i.totalAmount, 0)
    const totalCommissions = invoices.reduce((sum, i) => sum + i.commissionAmount, 0)
    const totalTradingVolume = totalRevenue

    const recentActivities = await prisma.activityLog.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
    })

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
      onTimeRate,
      totalRevenue,
      totalCommissions,
      totalTradingVolume,
      recentActivities,
    }
  }

  // 2. إعدادات ونسب العمولات للمنصة
  static async getPlatformConfig() {
    let config = await prisma.platformConfig.findFirst()
    if (!config) {
      config = await prisma.platformConfig.create({
        data: {
          commissionSea: 2.5,
          commissionAir: 3.0,
          commissionLand: 1.5,
          commissionCustom: 1.0,
          vatPercentage: 15.0,
        },
      })
    }
    return config
  }

  static async updateCommissions(params: {
    commissionSea: number
    commissionAir: number
    commissionLand: number
    commissionCustom: number
  }) {
    const config = await this.getPlatformConfig()
    return prisma.platformConfig.update({
      where: { id: config.id },
      data: {
        commissionSea: params.commissionSea,
        commissionAir: params.commissionAir,
        commissionLand: params.commissionLand,
        commissionCustom: params.commissionCustom,
      },
    })
  }

  // تحديث سياسات المنصة والشروط وبوابات الربط في قاعدة البيانات
  static async updatePolicy(params: {
    termsText?: string
    privacyText?: string
    faqsText?: string
    faqs?: string
    emailGatewayEnabled?: boolean
    emailGatewayAddress?: string
    smsGatewayEnabled?: boolean
    smsGatewaySender?: string
    webhookEnabled?: boolean
    webhookUrl?: string
  }) {
    const config = await this.getPlatformConfig()
    const data: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        data[key] = value
      }
    }
    return prisma.platformConfig.update({
      where: { id: config.id },
      data,
    })
  }

  // 3. محرك البحث الشامل والسريع في المنصة (Global Platform Search)
  static async globalSearch(term: string) {
    const q = term.trim()
    if (!q) return { shipments: [], trucks: [], users: [] }

    const lower = q.toLowerCase()

    const sectorKeywords: Array<[string[], string]> = [
      [['بحر', 'بحري', 'بحرية', 'sea'], 'SEA_FREIGHT'],
      [['بر', 'بري', 'برية', 'land'], 'LAND_TRANSPORT'],
      [['جو', 'جوي', 'جوية', 'air'], 'AIR_FREIGHT'],
      [['جمرك', 'جمارك', 'تخليص', 'customs'], 'CUSTOMS_CLEARANCE'],
    ]
    const matchedSectors = sectorKeywords
      .filter(([kws]) => kws.some((k) => lower.includes(k)))
      .map(([, val]) => val)

    const statusKeywords: Array<[string[], string]> = [
      [['انتظار', 'دفع', 'معلق', 'pending'], 'PENDING_PAYMENT'],
      [['جاهز', 'استلام', 'تحميل', 'ready'], 'READY_FOR_PICKUP'],
      [['طريق', 'شحن', 'جاري', 'نقل', 'transit'], 'IN_TRANSIT'],
      [['احتجاز', 'جمارك', 'معاين', 'hold'], 'CUSTOMS_HOLD'],
      [['مسلم', 'تسليم', 'مكتمل', 'وصل', 'delivered'], 'DELIVERED'],
      [['متاخر', 'تأخير', 'تاخير', 'مؤجل', 'delayed'], 'DELAYED'],
      [['ملغي', 'ملغاة', 'cancelled'], 'CANCELLED'],
    ]
    const matchedStatuses = statusKeywords
      .filter(([kws]) => kws.some((k) => lower.includes(k)))
      .map(([, val]) => val)

    const roleKeywords: Array<[string[], string[]]> = [
      [['مستورد', 'importer'], ['IMPORTER']],
      [['مزود', 'ناقل', 'provider'], ['PROVIDER']],
      [['سائق', 'driver'], ['DRIVER']],
      [['مدير', 'ادارة', 'إدارة', 'ادمن', 'admin'], ['SUPER_ADMIN', 'ADMIN']],
    ]
    const matchedRoles = roleKeywords
      .filter(([kws]) => kws.some((k) => lower.includes(k)))
      .flatMap(([, roles]) => roles)

    const shipmentOr: any[] = [
      { trackingNumber: { contains: q, mode: 'insensitive' } },
      { originName: { contains: q, mode: 'insensitive' } },
      { destName: { contains: q, mode: 'insensitive' } },
      { importer: { fullName: { contains: q, mode: 'insensitive' } } },
      { importer: { companyProfile: { companyNameAr: { contains: q, mode: 'insensitive' } } } },
      { provider: { fullName: { contains: q, mode: 'insensitive' } } },
      { provider: { companyProfile: { companyNameAr: { contains: q, mode: 'insensitive' } } } },
    ]
    if (matchedSectors.length > 0) {
      shipmentOr.push({ sector: { in: matchedSectors } })
    }
    if (matchedStatuses.length > 0) {
      shipmentOr.push({ status: { in: matchedStatuses } })
    }

    const userOr: any[] = [
      { fullName: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
      { phone: { contains: q, mode: 'insensitive' } },
      { companyProfile: { companyNameAr: { contains: q, mode: 'insensitive' } } },
      { companyProfile: { companyNameEn: { contains: q, mode: 'insensitive' } } },
    ]
    if (matchedRoles.length > 0) {
      userOr.push({ role: { in: matchedRoles } })
    }

    const [shipments, trucks, users] = await Promise.all([
      prisma.shipment.findMany({
        where: { OR: shipmentOr },
        take: 5,
      }),
      prisma.truck.findMany({
        where: {
          OR: [
            { fleetCode: { contains: q, mode: 'insensitive' } },
            { plateNumber: { contains: q, mode: 'insensitive' } },
            { currentCity: { contains: q, mode: 'insensitive' } },
            { driver: { fullName: { contains: q, mode: 'insensitive' } } },
          ],
        },
        take: 5,
      }),
      prisma.user.findMany({
        where: { OR: userOr },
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
    ])

    return { shipments, trucks, users }
  }

  // 4. استرجاع كافة المستخدمين المسجلين في المنصة من قاعدة البيانات (دون كلمة المرور)
  static async getUsers() {
    return prisma.user.findMany({
      select: {
        id: true,
        email: true,
        phone: true,
        fullName: true,
        role: true,
        status: true,
        avatarUrl: true,
        trialEndsAt: true,
        createdAt: true,
        updatedAt: true,
        companyProfile: true,
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  // 5. تعديل حالة المستخدم (ACTIVE, BLOCKED, SUSPENDED)
  static async updateUserStatus(userId: string, status: string) {
    const validId = assertValidObjectId(userId, 'معرّف المستخدم غير صالح')
    return prisma.user.update({
      where: { id: validId },
      data: { status: status as any },
      select: {
        id: true,
        email: true,
        phone: true,
        fullName: true,
        role: true,
        status: true,
        avatarUrl: true,
        trialEndsAt: true,
        createdAt: true,
        updatedAt: true,
        companyProfile: true,
      },
    })
  }

  // 6. حذف مستخدم من قاعدة البيانات
  static async deleteUser(userId: string) {
    const validId = assertValidObjectId(userId, 'معرّف المستخدم غير صالح')
    return prisma.user.delete({
      where: { id: validId },
    })
  }

  // 7. تذاكر الدعم والرسائل الموحدة
  static async getSupportTickets(type?: string) {
    const where: any = {}
    if (type && type !== 'all') {
      where.type = type
    }
    return prisma.supportTicket.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    })
  }

  static async updateSupportTicket(id: string, data: { status?: string; reply?: string; agentName?: string }) {
    const validId = assertValidObjectId(id, 'معرّف التذكرة غير صالح')
    return prisma.supportTicket.update({
      where: { id: validId },
      data,
    })
  }

  static async createSupportTicket(data: {
    ticketNum?: string
    subject: string
    priority?: string
    status?: string
    clientName?: string
    agentName?: string
    content: string
    type?: string
  }) {
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase()
    const ts = Date.now().toString(36).slice(-4).toUpperCase()
    const ticketNum = data.ticketNum || `#TKT-${ts}${suffix}`
    return prisma.supportTicket.create({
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
    })
  }

  // 8. سجل الأنشطة الحية
  static async getActivityLogs(limit = 20) {
    return prisma.activityLog.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { fullName: true, role: true } },
      },
    })
  }

  // 9. الفواتير المعتمدة للإدارة
  static async getInvoices(limit = 20) {
    return prisma.invoice.findMany({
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
    })
  }
}
