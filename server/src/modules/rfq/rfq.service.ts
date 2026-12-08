import crypto from 'crypto'
import { prisma } from '../../config/prisma.js'
import { assertValidObjectId } from '../../utils/prisma.util.js'

const generateUniqueRefCode = (prefix: string) => {
  const year = new Date().getFullYear()
  const ts = Date.now().toString(36).slice(-5).toUpperCase()
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase()
  return `${prefix}-${year}-${ts}${rand}`
}

export class RFQService {
  // 1. إنشاء طلب تسعير جديد من المستورد
  static async createRFQ(params: {
    importerId: string
    sector: string
    originCity: string
    destinationCity: string
    cargoDetails: string
    budgetMax?: number
  }) {
    const rfqNumber = generateUniqueRefCode('RFQ')

    const rfq = await prisma.rFQRequest.create({
      data: {
        rfqNumber,
        importerId: params.importerId,
        sector: params.sector,
        originCity: params.originCity,
        destinationCity: params.destinationCity,
        cargoDetails: params.cargoDetails,
        budgetMax: params.budgetMax,
        status: 'OPEN',
      },
    })

    // إشعار فوري لمزودي الخدمة وإدارة المنصة بطلب التسعير الجديد
    try {
      await prisma.notification.create({
        data: {
          title: 'طلب تسعير جديد متاح',
          message: `طلب تسعير جديد (${rfqNumber}) للشحن من ${params.originCity} إلى ${params.destinationCity}`,
          type: 'RFQ',
          targetRole: 'PROVIDER',
          link: '/dashboard/rfq',
        },
      })
      await prisma.notification.create({
        data: {
          title: 'طلب تسعير جديد في المنصة',
          message: `طلب جديد ${rfqNumber} في مسار ${params.originCity} إلى ${params.destinationCity}`,
          type: 'RFQ',
          targetRole: 'SUPER_ADMIN',
          link: '/admin',
        },
      })
    } catch {}

    return rfq
  }

  // 2. استعراض الطلبات المفتوحة لمزودي الخدمة
  static async getOpenMarketRFQs() {
    return prisma.rFQRequest.findMany({
      where: { status: 'OPEN' },
      include: {
        importer: {
          select: { id: true, fullName: true, companyProfile: true },
        },
        _count: {
          select: { quotes: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  // 2.1 استعراض طلبات التسعير الخاصة بالمستورد المسجل
  static async getMyRFQs(importerId: string) {
    return prisma.rFQRequest.findMany({
      where: { importerId },
      include: {
        quotes: {
          include: {
            provider: {
              select: { id: true, fullName: true, companyProfile: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  // 2.2 استعراض عروض الأسعار المقدمة من مزود الخدمة الحالي
  static async getProviderQuotes(providerId: string) {
    return prisma.quote.findMany({
      where: { providerId },
      include: {
        rfq: {
          select: {
            id: true,
            rfqNumber: true,
            sector: true,
            originCity: true,
            destinationCity: true,
            status: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  // 3. تقديم مزود الخدمة لعرض سعر منافس
  static async submitQuote(params: {
    rfqId: string
    providerId: string
    price: number
    transitDays: number
    notes?: string
  }) {
    const validRfqId = assertValidObjectId(params.rfqId, 'معرّف طلب التسعير غير صالح')
    if (!Number.isFinite(params.price) || params.price <= 0) {
      throw new Error('يرجى إدخال سعر عرض صالح أكبر من الصفر')
    }
    if (!Number.isInteger(params.transitDays) || params.transitDays <= 0) {
      throw new Error('يرجى إدخال مدة توصيل صالحة بالأيام')
    }

    const rfq = await prisma.rFQRequest.findUnique({ where: { id: validRfqId } })
    if (!rfq) {
      const err: any = new Error('طلب التسعير غير موجود')
      err.status = 404
      throw err
    }
    if (rfq.status !== 'OPEN') {
      throw new Error('عذراً، هذا الطلب مغلق ولا يقبل عروضاً جديدة')
    }

    const taxAmount = parseFloat((params.price * 0.15).toFixed(2))
    const totalAmount = parseFloat((params.price + taxAmount).toFixed(2))

    const quote = await prisma.quote.create({
      data: {
        rfqId: validRfqId,
        providerId: params.providerId,
        price: params.price,
        taxAmount,
        totalAmount,
        transitDays: params.transitDays,
        notes: params.notes,
      },
      include: {
        rfq: true,
      },
    })

    // إشعار فوري للمستورد بتقديم عرض سعر جديد
    try {
      await prisma.notification.create({
        data: {
          userId: quote.rfq.importerId,
          targetRole: 'IMPORTER',
          title: 'عرض سعر جديد لطلبك',
          message: `قدم مزود خدمة عرض سعر بقيمة $${totalAmount.toLocaleString()} لطلبك (${quote.rfq.rfqNumber})`,
          type: 'RFQ',
          link: '/dashboard/rfq',
        },
      })
    } catch {}

    return quote
  }

  // 4. قبول العرض من قبل المستورد -> تحويله لشحنة وتوليد الفاتورة بشكل ذري يمنع التكرار
  static async acceptQuote(quoteId: string, importerId: string) {
    const validQuoteId = assertValidObjectId(quoteId, 'معرّف العرض غير صالح')
    const quote = await prisma.quote.findUnique({
      where: { id: validQuoteId },
      include: { rfq: true, provider: true },
    })

    if (!quote) {
      const err: any = new Error('العرض غير موجود')
      err.status = 404
      throw err
    }
    if (quote.rfq.importerId !== importerId) {
      const err: any = new Error('غير مصرح لك بقبول هذا العرض')
      err.status = 403
      throw err
    }
    if (quote.isAccepted || quote.rfq.status !== 'OPEN') {
      throw new Error('تم قبول عرض لهذا الطلب مسبقاً ولا يمكن تكرار القبول')
    }

    // 1. تحديث ذري للطلب لمنع قبول أكثر من عرض عند التزامن
    const closedRfq = await prisma.rFQRequest.updateMany({
      where: { id: quote.rfqId, status: 'OPEN' },
      data: { status: 'AWARDED' },
    })
    if (closedRfq.count !== 1) {
      throw new Error('تم قبول عرض لهذا الطلب مسبقاً')
    }

    // 2. تحديد العرض كمقبول
    const acceptedQuote = await prisma.quote.updateMany({
      where: { id: validQuoteId, isAccepted: false },
      data: { isAccepted: true },
    })
    if (acceptedQuote.count !== 1) {
      throw new Error('تم اعتماد هذا العرض مسبقاً')
    }

    // 3. جلب نسبة عمولة المنصة حسب قطاع الشحن
    const config = (await prisma.platformConfig.findFirst()) || {
      commissionSea: 2.5,
      commissionAir: 3.0,
      commissionLand: 1.5,
      commissionCustom: 1.0,
    }

    let rate = 2.0
    const sector = (quote.rfq.sector || '').toUpperCase()
    if (sector === 'SEA' || sector === 'SEA_FREIGHT') rate = config.commissionSea
    else if (sector === 'AIR' || sector === 'AIR_FREIGHT') rate = config.commissionAir
    else if (sector === 'LAND' || sector === 'LAND_TRANSPORT') rate = config.commissionLand
    else if (sector === 'CUSTOMS' || sector === 'CUSTOMS_CLEARANCE') rate = config.commissionCustom

    const commissionAmount = (quote.price * rate) / 100
    const providerPayoutNet = quote.totalAmount - commissionAmount

    // 4. توليد رقم شحنة ورقم فاتورة فريدين غير قابلين للتصادم
    const trackingNumber = generateUniqueRefCode('SHN')
    const invoiceNumber = generateUniqueRefCode('INV')

    // 5. إنشاء الشحنة
    const shipment = await prisma.shipment.create({
      data: {
        trackingNumber,
        quoteId: quote.id,
        importerId,
        providerId: quote.providerId,
        sector: quote.rfq.sector,
        originName: quote.rfq.originCity,
        destName: quote.rfq.destinationCity,
        status: 'PENDING_PAYMENT',
      },
    })

    // 6. إنشاء الفاتورة بانتظار التحويل البنكي الخارجي
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber,
        shipmentId: shipment.id,
        subtotal: quote.price,
        taxAmount: quote.taxAmount,
        totalAmount: quote.totalAmount,
        commissionRate: rate,
        commissionAmount,
        providerPayoutNet,
        paymentStatus: 'UNPAID',
      },
    })

    // إشعار فوري لمزود الخدمة والإدارة بقبول العرض
    try {
      await prisma.notification.create({
        data: {
          userId: quote.providerId,
          targetRole: 'PROVIDER',
          title: 'تهانينا! تم قبول عرض سعرك',
          message: `وافق المستورد على عرض سعرك لطلب (${quote.rfq.rfqNumber}) وتم إنشاء الشحنة (${trackingNumber})`,
          type: 'SHIPMENT',
          link: '/dashboard/shipments',
        },
      })
      await prisma.notification.create({
        data: {
          targetRole: 'SUPER_ADMIN',
          title: 'شحنة جديدة قيد انتظار الدفع',
          message: `تم إنشاء الشحنة (${trackingNumber}) بمبلغ $${quote.totalAmount.toLocaleString()}`,
          type: 'SHIPMENT',
          link: '/admin/shipments',
        },
      })
    } catch {}

    return {
      message: 'تم قبول العرض وإنشاء الشحنة وتوليد الفاتورة بنجاح',
      shipment,
      invoice,
    }
  }
}
