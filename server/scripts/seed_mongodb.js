import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '../.env') })

const prisma = new PrismaClient()

async function main() {
  console.log('🚀 Starting MongoDB Atlas Complete Seeding...')

  const salt = await bcrypt.genSalt(10)
  const passwordHash = await bcrypt.hash('123456', salt)

  // 1. Platform Settings & Commission Policies
  const existingConfig = await prisma.platformConfig.findFirst()
  if (!existingConfig) {
    await prisma.platformConfig.create({
      data: {
        commissionSea: 2.5,
        commissionAir: 3.0,
        commissionLand: 1.5,
        commissionCustom: 1.0,
        vatPercentage: 15.0,
        termsText: 'مرحباً بك في منصة Meynaa.\nباستخدامك للمنصة فإنك توافق على الشروط والأحكام المعتمدة والضامنة لكافة الحقوق.',
        privacyText: 'سياسة الخصوصية\nنحن نحمي خصوصية وسرية بيانات كافة الشحنات والعمليات اللوجستية وفق أعلى معايير التشفير.',
        emailGatewayEnabled: true,
        emailGatewayAddress: 'noreply@meynaa.com',
        smsGatewayEnabled: true,
        smsGatewaySender: 'شركة الاتصالات الفلسطينية',
        webhookEnabled: true,
        webhookUrl: 'https://api.meynaa.com/webhook',
      },
    })
    console.log('✓ Seeded Platform Config')
  }

  // 2. Platform Bank Accounts (Official)
  const bankAccounts = [
    {
      bankNameAr: 'مصرف الراجحي',
      bankNameEn: 'Al Rajhi Bank',
      accountName: 'شركة ميناء للخدمات اللوجستية المحدودة',
      ibanNumber: 'SA4480000123456789012345',
      accountNum: '800001234567890',
      swiftCode: 'RJHISARI',
      currency: 'SAR',
      isActive: true,
    },
    {
      bankNameAr: 'مصرف الإنماء',
      bankNameEn: 'Alinma Bank',
      accountName: 'شركة ميناء اللوجستية',
      ibanNumber: 'SA2210000987654321098765',
      accountNum: '100009876543210',
      swiftCode: 'INMASARI',
      currency: 'SAR',
      isActive: true,
    },
  ]

  for (const b of bankAccounts) {
    const exists = await prisma.platformBankAccount.findUnique({ where: { ibanNumber: b.ibanNumber } })
    if (!exists) {
      await prisma.platformBankAccount.create({ data: b })
    }
  }
  console.log('✓ Seeded Platform Bank Accounts')

  // 3. Official Demo and Real Users
  const usersToSeed = [
    {
      email: 'a7hme9khalid2005@gmail.com',
      phone: '+970599123456',
      fullName: 'ahmed khalid khudir',
      role: 'IMPORTER',
      status: 'ACTIVE',
      company: {
        companyNameAr: 'خضير للتجارة العامة',
        crNumber: 'CR-10293847',
        vatNumber: '310998877665544',
        businessSector: 'تجارة عامة واستيراد وتصدير',
        headquarters: 'نابلس - فلسطين',
        jobTitle: 'صاحب المنشأة',
        isVerified: true,
      },
    },
    {
      email: 'ahmed@meynaa.com',
      phone: '+966500000000',
      fullName: 'ahmed (المدير العام)',
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      company: {
        companyNameAr: 'إدارة منصة ميناء اللوجستية',
        crNumber: '1010000000',
        vatNumber: '310245678900000',
        businessSector: 'إدارة المنصات اللوجستية وتكنولوجيا سلاسل الإمداد',
        headquarters: 'الرياض - المملكة العربية السعودية',
        jobTitle: 'المدير العام التنفيذي',
        isVerified: true,
      },
    },
    {
      email: 'ahmed1@meynaa.com',
      phone: '+966500000002',
      fullName: 'ahmed1 (مزود الخدمة)',
      role: 'PROVIDER',
      status: 'ACTIVE',
      company: {
        companyNameAr: 'مؤسسة أحمد الأولى للخدمات اللوجستية والنقل',
        crNumber: '1010678999',
        vatNumber: '310678912999903',
        bankName: 'مصرف الراجحي',
        ibanNumber: 'SA4480000123456789012345',
        businessSector: 'النقل والشحن البري والبحري والتخليص الجمركي',
        headquarters: 'جدة - المنطقة اللوجستية الحديثة',
        jobTitle: 'مدير العمليات والشحن',
        isVerified: true,
      },
    },
    {
      email: 'ahmed2@meynaa.com',
      phone: '+966500000003',
      fullName: 'ahmed2 (المستورد)',
      role: 'IMPORTER',
      status: 'ACTIVE',
      company: {
        companyNameAr: 'شركة أحمد للاستيراد والتوزيع التجاري',
        crNumber: '1010894888',
        vatNumber: '310894521888803',
        bankName: 'البنك الأهلي السعودي',
        ibanNumber: 'SA1210000554433221100998',
        businessSector: 'استيراد المواد الصناعية وقطع الغيار والتجهيزات',
        headquarters: 'الرياض - حي الملز التجاري',
        jobTitle: 'مدير المشتريات واللوجستيات',
        annualImport: '5.5M$',
        isVerified: true,
      },
    },
    {
      email: 'admin@meynaa.com',
      phone: '+966500000001',
      fullName: 'أحمد المدير العام',
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      company: {
        companyNameAr: 'إدارة منصة ميناء اللوجستية',
        crNumber: '1010000001',
        vatNumber: '310245678900003',
        businessSector: 'إدارة المنصات اللوجستية',
        headquarters: 'الرياض - المملكة العربية السعودية',
        jobTitle: 'المدير العام للمنصة',
        isVerified: true,
      },
    },
    {
      email: 'importer@meynaa.com',
      phone: '+966554318820',
      fullName: 'سارة المستوردة',
      role: 'IMPORTER',
      status: 'ACTIVE',
      company: {
        companyNameAr: 'مؤسسة الأفق للتجارة والاستيراد',
        crNumber: '1010894521',
        vatNumber: '310894521000003',
        bankName: 'مصرف الراجحي',
        ibanNumber: 'SA4480000123456789012345',
        businessSector: 'مواد بناء ومقاولات وتوريدات',
        headquarters: 'الرياض - حي الملز',
        jobTitle: 'مديرة سلسلة التوريد والمشتريات',
        annualImport: '4.2M$',
        isVerified: true,
      },
    },
    {
      email: 'provider@meynaa.com',
      phone: '+966509988776',
      fullName: 'أحمد خالد خضير',
      role: 'PROVIDER',
      status: 'ACTIVE',
      company: {
        companyNameAr: 'شركة خضير للتجارة والخدمات اللوجستية',
        crNumber: '1010678912',
        vatNumber: '310678912000003',
        bankName: 'البنك الأهلي السعودي',
        ibanNumber: 'SA1210000554433221100998',
        businessSector: 'خدمات الشحن والنقل البري والبحري',
        headquarters: 'جدة - المنطقة اللوجستية',
        jobTitle: 'الرئيس التنفيذي والمفوض بالتوقيع',
        isVerified: true,
      },
    },
    {
      email: 'driver@meynaa.com',
      phone: '+966504433221',
      fullName: 'محمد وليد',
      role: 'DRIVER',
      status: 'ACTIVE',
      company: null,
    },
    {
      email: 'nour.import@meynaa-demo.com',
      phone: '+966501112233',
      fullName: 'شركة النور للاستيراد',
      role: 'IMPORTER',
      status: 'ACTIVE',
      company: {
        companyNameAr: 'شركة النور للاستيراد',
        crNumber: '1010884920',
        vatNumber: '310294857200003',
        businessSector: 'أجهزة ومعدات إلكترونية',
        headquarters: 'الدمام - المنطقة الصناعية',
        isVerified: true,
      },
    },
    {
      email: 'gulf.logistics@meynaa-demo.com',
      phone: '+966502223344',
      fullName: 'مؤسسة الخليج اللوجستية',
      role: 'PROVIDER',
      status: 'PENDING_VERIFICATION',
      company: {
        companyNameAr: 'مؤسسة الخليج اللوجستية',
        crNumber: '1010492811',
        vatNumber: '310992817200001',
        businessSector: 'النقل الثقيل والمستودعات',
        headquarters: 'الجبيل - المنطقة المساندة',
        isVerified: false,
      },
    },
    {
      email: 'global.express@meynaa-demo.com',
      phone: '+966503334455',
      fullName: 'شركة العالمية السريعة',
      role: 'IMPORTER',
      status: 'BLOCKED',
      company: {
        companyNameAr: 'شركة العالمية السريعة',
        crNumber: '1010773910',
        vatNumber: '310882716200004',
        businessSector: 'قطع غيار ومركبات',
        isVerified: false,
      },
    },
    {
      email: 'bahar.shipping@meynaa-demo.com',
      phone: '+966505556677',
      fullName: 'شركة البحار للشحن والتفريغ',
      role: 'PROVIDER',
      status: 'SUSPENDED',
      company: {
        companyNameAr: 'شركة البحار للشحن',
        crNumber: '1010992341',
        vatNumber: '310552431000002',
        businessSector: 'شحن بحري وتخليص جمركي',
        isVerified: true,
      },
    },
  ]

  const usersMap = {}
  for (const u of usersToSeed) {
    let user = await prisma.user.findFirst({ where: { email: u.email } })
    if (!user) {
      user = await prisma.user.create({
        data: {
          email: u.email,
          phone: u.phone,
          fullName: u.fullName,
          passwordHash,
          role: u.role,
          status: u.status,
          companyProfile: u.company
            ? {
                create: u.company,
              }
            : undefined,
        },
      })
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          fullName: u.fullName,
          role: u.role,
          status: 'ACTIVE',
        },
      })
      if (u.company) {
        await prisma.companyProfile.upsert({
          where: { userId: user.id },
          create: { ...u.company, userId: user.id },
          update: u.company,
        })
      }
    }
    usersMap[u.email] = user
  }
  console.log(`✓ Seeded ${Object.keys(usersMap).length} Users with Company Profiles`)

  const importerUser = usersMap['importer@meynaa.com']
  const providerUser = usersMap['provider@meynaa.com']
  const driverUser = usersMap['driver@meynaa.com']

  // 4. Trucks and GPS Live Telemetry
  const trucksToSeed = [
    { fleetCode: 'TRK-104', plateNumber: '1041 ك ب ل', truckType: 'REEFER', status: 'ON_DUTY', currentCity: 'جدة', lastSpeed: 85, lastLat: 21.5433, lastLng: 39.1728, lastTemp: -18 },
    { fleetCode: 'TRK-315', plateNumber: '3152 س ع د', truckType: 'FLATBED', status: 'INSPECTION', currentCity: 'دبي', lastSpeed: 0, lastLat: 24.1302, lastLng: 51.5891, lastTemp: 4 },
    { fleetCode: 'TRK-208', plateNumber: '2083 ر ح م', truckType: 'CONTAINER_CARRIER', status: 'REST', currentCity: 'مكة المكرمة', lastSpeed: 0, lastLat: 21.4225, lastLng: 39.8262, lastTemp: -20 },
    { fleetCode: 'TRK-519', plateNumber: '5194 د و س', truckType: 'HEAVY_TRUCK', status: 'MAINTENANCE', currentCity: 'الرياض', lastSpeed: 0, lastLat: 24.7136, lastLng: 46.6753, lastTemp: 22 },
    { fleetCode: 'TRK-220', plateNumber: '2205 ق ط ن', truckType: 'REEFER', status: 'REST', currentCity: 'الدمام', lastSpeed: 0, lastLat: 26.4207, lastLng: 50.0888, lastTemp: 5 },
    { fleetCode: 'TRK-902', plateNumber: '9026 م ن ر', truckType: 'CONTAINER_CARRIER', status: 'ON_DUTY', currentCity: 'الرياض - جدة', lastSpeed: 90, lastLat: 24.5, lastLng: 44.5, lastTemp: 76 },
    { fleetCode: 'TRK-198', plateNumber: '1987 ش ه ب', truckType: 'FLATBED', status: 'ON_DUTY', currentCity: 'الجبيل', lastSpeed: 78, lastLat: 27.0046, lastLng: 49.6601, lastTemp: -15 },
    { fleetCode: 'TRK-614', plateNumber: '6148 ف ه د', truckType: 'HEAVY_TRUCK', status: 'REST', currentCity: 'الغويفات', lastSpeed: 0, lastLat: 24.11, lastLng: 51.6, lastTemp: 3 },
    { fleetCode: 'TRK-702', plateNumber: '7029 ش م ر', truckType: 'REEFER', status: 'ON_DUTY', currentCity: 'البطحاء', lastSpeed: 82, lastLat: 24.15, lastLng: 51.55, lastTemp: -22 },
  ]

  const trucksMap = {}
  for (const t of trucksToSeed) {
    let truck = await prisma.truck.findUnique({ where: { fleetCode: t.fleetCode } })
    if (!truck && providerUser) {
      truck = await prisma.truck.create({
        data: {
          fleetCode: t.fleetCode,
          plateNumber: t.plateNumber,
          truckType: t.truckType,
          status: t.status,
          currentCity: t.currentCity,
          lastSpeed: t.lastSpeed,
          lastLatitude: t.lastLat,
          lastLongitude: t.lastLng,
          lastTemperature: t.lastTemp,
          providerId: providerUser.id,
          driverId: driverUser ? driverUser.id : undefined,
        },
      })
    }
    trucksMap[t.fleetCode] = truck
  }
  console.log(`✓ Seeded ${Object.keys(trucksMap).length} Fleet Trucks`)

  // 5. Fleet Emergency Alerts
  const alertsToSeed = [
    {
      truckCode: 'TRK-902',
      alertType: 'ROUTE_DEVIATION',
      severity: 'HIGH',
      title: 'تنبيه خروج عن المسار المخصص',
      description: 'انحرفت الشاحنة عن المسار المعتمد على طريق الرياض - جدة بمقدار 14 كم دون إشعار مسبق.',
    },
    {
      truckCode: 'TRK-104',
      alertType: 'TEMPERATURE_HIGH',
      severity: 'CRITICAL',
      title: 'ارتفاع حرارة الشاحنة',
      description: 'درجة الحرارة 76°C (تجاوز الحد المسموح للشحنات المبردة الحساسة).',
    },
    {
      truckCode: 'TRK-519',
      alertType: 'BREAKDOWN',
      severity: 'HIGH',
      title: 'عطل ميكانيكي مفاجئ',
      description: 'عطل ميكانيكي في المحرك - توقف كامل على طريق وادي الدواسر.',
    },
  ]

  for (const a of alertsToSeed) {
    const truck = trucksMap[a.truckCode]
    if (truck) {
      await prisma.fleetAlert.create({
        data: {
          truckId: truck.id,
          alertType: a.alertType,
          severity: a.severity,
          title: a.title,
          description: a.description,
          isResolved: false,
        },
      })
    }
  }
  console.log('✓ Seeded Fleet Alerts')

  // 6. RFQ Requests & Quotations
  const rfqsToSeed = [
    {
      rfqNumber: 'RFQ-2026-441',
      sector: 'SEA_FREIGHT',
      originCity: 'هامبورغ - ألمانيا',
      destinationCity: 'ميناء جبل علي - دبي',
      cargoDetails: 'شحن معدات بناء ثقيلة ورافعات شوكية',
      budgetMax: 100000,
      status: 'AWARDED',
      quotes: [
        {
          price: 87500,
          taxAmount: 13125,
          totalAmount: 100625,
          transitDays: 18,
          notes: 'خط بحري مباشر أسبوعي مع تخليص جمركي شامل',
          isAccepted: true,
        },
      ],
    },
    {
      rfqNumber: 'RFQ-2026-445',
      sector: 'AIR_FREIGHT',
      originCity: 'فرانكفورت - ألمانيا',
      destinationCity: 'مطار الملك خالد الدولي - الرياض',
      cargoDetails: 'شحن جوي عاجل - قطع غيار آليات',
      budgetMax: 16000,
      status: 'OPEN',
      quotes: [
        {
          price: 14200,
          taxAmount: 2130,
          totalAmount: 16330,
          transitDays: 3,
          notes: 'شحن جوي سريع فوري مع تسليم المستودع',
          isAccepted: false,
        },
      ],
    },
    {
      rfqNumber: 'RFQ-2026-425',
      sector: 'SEA_FREIGHT',
      originCity: 'كاريرا - إيطاليا',
      destinationCity: 'ميناء جبل علي - دبي',
      cargoDetails: 'مواد تشطيب - ألواح رخام إيطالي فاخر',
      budgetMax: 38000,
      status: 'OPEN',
      quotes: [
        {
          price: 33800,
          taxAmount: 5070,
          totalAmount: 38870,
          transitDays: 14,
          notes: 'حاويات خاصة مبطنة ومؤمنة ضد الكسر',
          isAccepted: false,
        },
      ],
    },
  ]

  for (const r of rfqsToSeed) {
    let rfq = await prisma.rFQRequest.findUnique({ where: { rfqNumber: r.rfqNumber } })
    if (!rfq && importerUser) {
      rfq = await prisma.rFQRequest.create({
        data: {
          rfqNumber: r.rfqNumber,
          sector: r.sector,
          originCity: r.originCity,
          destinationCity: r.destinationCity,
          cargoDetails: r.cargoDetails,
          budgetMax: r.budgetMax,
          status: r.status,
          importerId: importerUser.id,
        },
      })

      if (providerUser && r.quotes) {
        for (const q of r.quotes) {
          await prisma.quote.create({
            data: {
              rfqId: rfq.id,
              providerId: providerUser.id,
              price: q.price,
              taxAmount: q.taxAmount,
              totalAmount: q.totalAmount,
              transitDays: q.transitDays,
              notes: q.notes,
              isAccepted: q.isAccepted,
            },
          })
        }
      }
    }
  }
  console.log('✓ Seeded RFQs and Quotations')

  // 7. Real Shipments & Invoices
  const shipmentsToSeed = [
    { trackingNumber: 'SHN-2026-884', sector: 'SEA_FREIGHT', originName: 'هامبورغ _ جبل علي', destName: 'ميناء جبل علي', status: 'IN_TRANSIT', cargoWeight: 45.0, value: 87500 },
    { trackingNumber: 'SHN-2026-756', sector: 'LAND_TRANSPORT', originName: 'مومباي _ الدمام', destName: 'ميناء الملك عبد العزيز', status: 'DELIVERED', cargoWeight: 18.0, value: 8200 },
    { trackingNumber: 'SHN-2026-901', sector: 'SEA_FREIGHT', originName: 'شنغهاي _ أبوظبي', destName: 'ميناء خليفة', status: 'CUSTOMS_HOLD', cargoWeight: 12.4, value: 12400 },
    { trackingNumber: 'SHN-2026-867', sector: 'SEA_FREIGHT', originName: 'إسطنبول _ الشارقة', destName: 'ميناء خالد', status: 'IN_TRANSIT', cargoWeight: 19.0, value: 19000 },
    { trackingNumber: 'SHN-2026-923', sector: 'LAND_TRANSPORT', originName: 'عمان _ دبي', destName: 'مستودعات دبي', status: 'CANCELLED', cargoWeight: 67.5, value: 67500 },
  ]

  for (let i = 0; i < shipmentsToSeed.length; i++) {
    const s = shipmentsToSeed[i]
    let sh = await prisma.shipment.findUnique({ where: { trackingNumber: s.trackingNumber } })
    if (!sh && importerUser && providerUser) {
      sh = await prisma.shipment.create({
        data: {
          trackingNumber: s.trackingNumber,
          sector: s.sector,
          originName: s.originName,
          destName: s.destName,
          status: s.status,
          cargoWeight: s.cargoWeight,
          importerId: importerUser.id,
          providerId: providerUser.id,
        },
      })

      // Create linked invoice
      const subtotal = s.value
      const tax = parseFloat((subtotal * 0.15).toFixed(2))
      const comm = parseFloat((subtotal * 0.025).toFixed(2))
      await prisma.invoice.create({
        data: {
          invoiceNumber: `INV-2026-00${i + 40}`,
          shipmentId: sh.id,
          subtotal,
          taxAmount: tax,
          totalAmount: subtotal + tax,
          currency: 'USD',
          commissionRate: 0.025,
          commissionAmount: comm,
          providerPayoutNet: subtotal - comm,
          paymentStatus: s.status === 'DELIVERED' ? 'PAID_TO_PROVIDER' : 'UNPAID',
        },
      })
    }
  }
  console.log('✓ Seeded Shipments and Invoices')

  // 8. Bank Transfer Transactions (Matching Importer Payments Screen)
  const transfersToSeed = [
    {
      transferRefNumber: 'TRX-984210',
      currency: 'USD',
      subtotalAmount: 13800,
      commissionAmount: 0.0,
      commissionRate: 0.0,
      transferAmount: 13800,
      isTrialPeriod: true,
      senderBankName: 'مصرف الإنماء',
      senderAccountName: 'سارة المستوردة / مؤسسة الأفق',
      recipientName: 'شركة خضير للخدمات اللوجستية',
      recipientBankName: 'مصرف الراجحي',
      recipientIban: 'SA4480000123456789012345',
      status: 'SUBMITTED_TO_ADMIN',
    },
    {
      transferRefNumber: 'TRX-98122',
      currency: 'DINAR',
      subtotalAmount: 1200,
      commissionAmount: 30,
      commissionRate: 0.025,
      transferAmount: 1230,
      isTrialPeriod: false,
      senderBankName: 'بنك الاتحاد',
      senderAccountName: 'سارة المستوردة',
      recipientName: 'التحالف اللوجستي السريع',
      recipientBankName: 'البنك الأهلي السعودي',
      recipientIban: 'SA1210000554433221100998',
      status: 'CONFIRMED_BY_PROVIDER',
    },
    {
      transferRefNumber: 'TRX-98222',
      currency: 'EUR',
      subtotalAmount: 2400,
      commissionAmount: 60,
      commissionRate: 0.025,
      transferAmount: 2460,
      isTrialPeriod: false,
      senderBankName: 'Deutsche Bank',
      senderAccountName: 'مؤسسة الأفق للتجارة',
      recipientName: 'مؤسسة اليمامة للتخليص',
      recipientBankName: 'مصرف الراجحي',
      recipientIban: 'SA4480000123456789012345',
      status: 'CONFIRMED_BY_PROVIDER',
    },
    {
      transferRefNumber: 'TRX-98322',
      currency: 'USD',
      subtotalAmount: 3600,
      commissionAmount: 0.0,
      commissionRate: 0.0,
      transferAmount: 3600,
      isTrialPeriod: true,
      senderBankName: 'مصرف الراجحي',
      senderAccountName: 'سارة المستوردة',
      recipientName: 'خليج الشرق للاستيراد',
      recipientBankName: 'بنك الرياض',
      recipientIban: 'SA9920000456123789045612',
      status: 'APPROVED_BY_ADMIN_PENDING_PROVIDER',
    },
  ]

  const firstInvoice = await prisma.invoice.findFirst()
  if (firstInvoice && importerUser) {
    for (const t of transfersToSeed) {
      const exists = await prisma.bankTransferTransaction.findFirst({
        where: { transferRefNumber: t.transferRefNumber },
      })
      if (!exists) {
        await prisma.bankTransferTransaction.create({
          data: {
            invoiceId: firstInvoice.id,
            payerId: importerUser.id,
            recipientProviderId: providerUser ? providerUser.id : undefined,
            recipientBankName: t.recipientBankName,
            recipientIban: t.recipientIban,
            recipientName: t.recipientName,
            senderBankName: t.senderBankName,
            senderAccountName: t.senderAccountName,
            transferRefNumber: t.transferRefNumber,
            currency: t.currency,
            subtotalAmount: t.subtotalAmount,
            isTrialPeriod: t.isTrialPeriod,
            commissionRate: t.commissionRate,
            commissionAmount: t.commissionAmount,
            transferAmount: t.transferAmount,
            transferDate: new Date(),
            receiptFileUrl: '/uploads/sample-receipt.png',
            status: t.status,
          },
        })
      }
    }
    console.log('✓ Seeded Bank Transfer Transactions')
  }

  // 9. Documents
  const firstShipment = await prisma.shipment.findFirst()
  const documentsToSeed = [
    { docType: 'BILL_OF_LADING', fileName: 'بوليصة الشحن SHN-2026-884.pdf', status: 'APPROVED', fileSize: 1200000 },
    { docType: 'ORIGIN_CERTIFICATE', fileName: 'شهادة المنشأ - هامبورغ.pdf', status: 'APPROVED', fileSize: 800000 },
    { docType: 'COMMERCIAL_INVOICE', fileName: 'فاتورة التصدير التجارية.pdf', status: 'UNDER_REVIEW', fileSize: 2100000 },
    { docType: 'PACKING_LIST', fileName: 'قائمة التعبئة والتغليف.pdf', status: 'APPROVED', fileSize: 500000 },
    { docType: 'CUSTOMS_BAYAN', fileName: 'شهادة التفتيش الجمركي.pdf', status: 'NEEDS_UPDATE', fileSize: 3400000 },
  ]

  if (firstShipment && importerUser) {
    for (const d of documentsToSeed) {
      await prisma.document.create({
        data: {
          shipmentId: firstShipment.id,
          userId: importerUser.id,
          docType: d.docType,
          status: d.status,
          fileName: d.fileName,
          fileUrl: '/uploads/sample-doc.pdf',
          fileSize: d.fileSize,
        },
      })
    }
    console.log('✓ Seeded Documents')
  }

  // 10. Support Tickets & Unified Inbox
  const ticketsToSeed = [
    { ticketNum: '#1001', subject: 'مشكلة في الدفع', priority: 'CRITICAL', status: 'NEW', clientName: 'شركة النور للاستيراد', agentName: 'سارة علي', content: 'واجهنا استفساراً أثناء التحويل البنكي الخارجي للطلب رقم ORD-884.', type: 'ticket' },
    { ticketNum: '#1002', subject: 'استفسار عن عمولة', priority: 'MEDIUM', status: 'RESOLVED', clientName: 'مؤسسة الخليج اللوجستية', agentName: 'محمد أحمد', content: 'استفسار حول نسبة عمولة المنصة بعد انتهاء الفترة التجريبية 3 أيام.', type: 'ticket' },
    { ticketNum: '#1003', subject: 'طلب سحب أرباح', priority: 'NORMAL', status: 'IN_PROGRESS', clientName: 'شركة خضير للتجارة', agentName: 'دينا محمود', content: 'طلب تحويل مستحقات الشحنات المكتملة للحساب البنكي المعتمد.', type: 'ticket' },
    { ticketNum: '#1004', subject: 'مشكلة في الشحنات', priority: 'MEDIUM', status: 'WAITING_CLIENT', clientName: 'أساطيل الخليج اللوجستية', agentName: 'عمر خالد', content: 'متابعة التفتيش الجمركي في المنفذ الحدودي للشاحنة رقم TRK-315.', type: 'ticket' },
    { ticketNum: '#MSG-1', subject: 'استفسار رسوم الشحن', priority: 'CRITICAL', status: 'NEW', clientName: 'حسن أحمد', agentName: 'فريق الدعم الفوري', content: 'أريد الاستفسار عن رسوم الشحن للبضائع الغذائية بين جدة والرياض.', type: 'chat' },
    { ticketNum: '#MSG-2', subject: 'تتبع شاحنة ميداني', priority: 'MEDIUM', status: 'READ', clientName: 'شركة المقاولات المتحدة', agentName: 'مركز المتابعة', content: 'هل يمكن تتبع الشاحنة رقم TRK-104 على الخريطة مباشرة الآن؟', type: 'call' },
  ]

  for (const t of ticketsToSeed) {
    const exists = await prisma.supportTicket.findUnique({ where: { ticketNum: t.ticketNum } })
    if (!exists) {
      await prisma.supportTicket.create({ data: t })
    }
  }
  console.log('✓ Seeded Support Tickets and Unified Inbox')

  // 11. Activity Logs
  const activityLogsToSeed = [
    { action: 'CREATE_SHIPMENT', details: 'طلب شحنة جديدة من العميل أحمد محمد' },
    { action: 'VERIFY_PROVIDER', details: 'تم اعتماد شركة خضير للخدمات اللوجستية' },
    { action: 'UPDATE_STATUS', details: 'تم تحديث حالة الشحنة SHN-2026-884 إلى قيد الشحن' },
    { action: 'NEW_MESSAGE', details: 'رسالة جديدة من أحد المستخدمين عبر مركز الدعم' },
    { action: 'APPROVE_BANK_TRANSFER', details: 'تم إتمام وتدقيق عملية دفع بنجاح لحساب مزود الخدمة' },
  ]

  for (const al of activityLogsToSeed) {
    await prisma.activityLog.create({ data: al })
  }
  console.log('✓ Seeded Activity Logs')

  // 12. Live Notifications
  const notificationsToSeed = [
    {
      title: 'تسجيل مستخدم جديد في المنصة',
      message: 'انضم أحمد خالد (مستورد) بحساب تجاري جديد: ahmed2@meynaa.com',
      type: 'REGISTRATION',
      targetRole: 'SUPER_ADMIN',
      link: '/admin/users',
      isRead: false,
    },
    {
      title: 'طلب تحويل بنكي جديد قيد المراجعة',
      message: 'تم استلام إشعار تحويل بنكي بقيمة $13,800 للعملية TRX-984210',
      type: 'PAYMENT',
      targetRole: 'SUPER_ADMIN',
      link: '/admin/finance',
      isRead: false,
    },
    {
      title: 'تنبيه أسطول: خروج شاحنة عن المسار',
      message: 'الشاحنة TRK-902 انحرفت بمقدار 14 كم عن مسار طريق الرياض - جدة',
      type: 'ALERT',
      targetRole: 'SUPER_ADMIN',
      link: '/admin/fleet',
      isRead: false,
    },
    {
      title: 'عرض سعر جديد متاح',
      message: 'قدمت شركة خضير اللوجستية عرض سعر جديد لطلبك RFQ-2026-441 بقيمة $100,625',
      type: 'RFQ',
      targetRole: 'IMPORTER',
      link: '/dashboard/rfq',
      isRead: false,
    },
    {
      title: 'تحديث حالة الشحنة',
      message: 'شحنتك رقم SHN-2026-884 وصلت إلى ميناء جبل علي وهي قيد الإجراءات الجمركية',
      type: 'SHIPMENT',
      targetRole: 'IMPORTER',
      link: '/dashboard/shipments',
      isRead: true,
    },
    {
      title: 'طلب تسعير جديد مناسب لأسطولك',
      message: 'طلب تسعير جديد لشحن جوي عاجل من فرانكفورت إلى الرياض (RFQ-2026-445)',
      type: 'RFQ',
      targetRole: 'PROVIDER',
      link: '/dashboard/rfq',
      isRead: false,
    },
    {
      title: 'تم اعتماد الحوالة البنكية',
      message: 'تم تأكيد وصول مستحقات الشحنة SHN-2026-756 وتحويلها إلى حسابك البنكي المعتمد',
      type: 'PAYMENT',
      targetRole: 'PROVIDER',
      link: '/dashboard/payments',
      isRead: true,
    },
  ]

  for (const n of notificationsToSeed) {
    await prisma.notification.create({ data: n })
  }
  console.log('✓ Seeded Live Notifications')

  // 13. Landed Cost Calculations
  const calculationsToSeed = [
    {
      itemDescription: 'حاوية قطع غيار سيارات ومحركات كهربائية',
      goodsValue: 45000,
      freightCost: 4500,
      insuranceCost: 500,
      cifValue: 50000,
      customsRate: 5.0,
      customsDuty: 2500,
      portHandlingFee: 1200,
      clearanceFee: 800,
      vatRate: 15.0,
      vatAmount: 8175,
      totalLandedCost: 62675,
      currency: 'USD',
    },
    {
      itemDescription: 'معدات اتصالات وأجهزة راوتر شبكات',
      goodsValue: 28000,
      freightCost: 2800,
      insuranceCost: 350,
      cifValue: 31150,
      customsRate: 5.0,
      customsDuty: 1557.5,
      portHandlingFee: 950,
      clearanceFee: 650,
      vatRate: 15.0,
      vatAmount: 5146.12,
      totalLandedCost: 39453.62,
      currency: 'USD',
    },
  ]

  for (const c of calculationsToSeed) {
    await prisma.landedCostCalculation.create({ data: c })
  }
  console.log('✓ Seeded Landed Cost Calculations')

  console.log('🎉 MongoDB Atlas Complete Seeding Finished Successfully!')
}

main()
  .catch((e) => {
    console.error('Seeding failed:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
