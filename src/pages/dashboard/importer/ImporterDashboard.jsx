import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import ImporterSidebar from '../../../components/dashboard/ImporterSidebar'
import DashboardFooterBar from '../../../components/common/DashboardFooterBar'
import { useNotifications } from '../../../context/NotificationContext'
import { useAuth } from '../../../context/AuthContext'
import authService from '../../../services/authService'
import api from '../../../services/api'
import { formatArabicCount } from '../../../utils/formatters'
import {
  DollarSign,
  Clock,
  Package,
  Users,
  TrendingUp,
  Bell,
  PlusCircle,
  Sparkles
} from 'lucide-react'

export default function ImporterDashboard() {
  const { openNotifications } = useNotifications()
  const { user: authUser, setUser } = useAuth() || {}
  const [dbUser, setDbUser] = useState(null)
  const [liveShipmentsCount, setLiveShipmentsCount] = useState(null)
  const [liveRfqCount, setLiveRfqCount] = useState(null)
  const [shipmentsList, setShipmentsList] = useState([])
  const [transfersList, setTransfersList] = useState([])
  const [currentPeriod] = useState(() => {
    const d = new Date()
    return { month: d.getMonth(), year: d.getFullYear() }
  })

  useEffect(() => {
    // 1. قراءة بيانات المستخدم الحية من قاعدة البيانات
    authService.getProfile()
      .then((res) => {
        if (res?.data) {
          setDbUser(res.data)
          if (setUser) setUser(res.data)
        }
      })
      .catch(() => {})

    // 2. قراءة الشحنات من قاعدة البيانات
    api.get('/shipments')
      .then((res) => {
        if (Array.isArray(res?.data)) {
          setShipmentsList(res.data)
          setLiveShipmentsCount(
            res.data.filter((s) => s.status !== 'DELIVERED' && s.status !== 'CANCELLED').length
          )
        }
      })
      .catch(() => {})

    // 3. قراءة طلبات عروض الأسعار الخاصة بالمستورد من قاعدة البيانات
    api.get('/rfq/my')
      .then((res) => {
        if (Array.isArray(res?.data)) {
          setLiveRfqCount(res.data.length)
        }
      })
      .catch(() => {})

    // 4. قراءة التحويلات والفواتير لحساب إجمالي الإنفاق والواردات السابقة ديناميكياً
    api.get('/finance/my-transfers')
      .then((res) => {
        if (Array.isArray(res?.data)) {
          setTransfersList(res.data)
        }
      })
      .catch(() => {})
  }, [setUser])

  const confirmedTransfers = transfersList.filter(
    (t) => t.status === 'CONFIRMED_BY_PROVIDER' || t.status === 'APPROVED_BY_ADMIN_PENDING_PROVIDER'
  )
  const transferredInvoiceIds = new Set(
    confirmedTransfers.map((t) => t.invoiceId || t.invoice?.id).filter(Boolean)
  )
  const transferSpend = confirmedTransfers.reduce(
    (sum, t) => sum + (Number(t.transferAmount) || 0),
    0
  )
  const additionalPaidInvoiceSpend = shipmentsList.reduce((sum, s) => {
    const inv = s.invoice
    if (!inv || transferredInvoiceIds.has(inv.id)) return sum
    if (inv.paymentStatus === 'PAID_TO_PROVIDER' || inv.paymentStatus === 'ESCROW_HOLD') {
      return sum + (Number(inv.totalAmount) || 0)
    }
    return sum
  }, 0)
  const totalSpending = transferSpend + additionalPaidInvoiceSpend

  const monthlySpending =
    confirmedTransfers
      .filter((t) => {
        const dt = new Date(t.transferDate || t.createdAt)
        return dt.getMonth() === currentPeriod.month && dt.getFullYear() === currentPeriod.year
      })
      .reduce((sum, t) => sum + (Number(t.transferAmount) || 0), 0) +
    shipmentsList
      .filter((s) => {
        const inv = s.invoice
        if (!inv || transferredInvoiceIds.has(inv.id)) return false
        if (inv.paymentStatus !== 'PAID_TO_PROVIDER' && inv.paymentStatus !== 'ESCROW_HOLD') return false
        const dt = new Date(inv.createdAt || s.createdAt)
        return dt.getMonth() === currentPeriod.month && dt.getFullYear() === currentPeriod.year
      })
      .reduce((sum, s) => sum + (Number(s.invoice?.totalAmount) || 0), 0)

  const deliveredShipments = shipmentsList.filter((s) => s.status === 'DELIVERED')
  const pastImportsAmount = deliveredShipments.reduce((sum, s) => {
    const invAmount = Number(s.invoice?.totalAmount ?? 0)
    if (invAmount > 0) return sum + invAmount
    const matchingTransfer = confirmedTransfers.find((t) => t.invoice?.shipmentId === s.id)
    return sum + (Number(matchingTransfer?.transferAmount) || 0)
  }, 0)

  const avgDeliveryDays =
    deliveredShipments.length > 0
      ? Math.max(
          1,
          Math.round(
            deliveredShipments.reduce((sum, s) => {
              const start = new Date(s.createdAt).getTime()
              const end = new Date(s.updatedAt || s.createdAt).getTime()
              return sum + Math.max(1, (end - start) / (1000 * 60 * 60 * 24))
            }, 0) / deliveredShipments.length
          )
        )
      : null

  const currentUser = dbUser || authUser || authService.getCurrentUser()
  const displayName = currentUser?.fullName || currentUser?.name || 'المستورد'
  const displayCompany = currentUser?.companyName || currentUser?.companyProfile?.companyNameAr || 'منشأة تجارية معتمدة'

  return (
    <div className="flex min-h-screen bg-[#F0F3F8] relative overflow-hidden font-almarai" dir="rtl">
      {/* Decorative Orange Disc at Top-Left Corner (Rectangle 23 in XD) */}
      <div
        className="hidden lg:block absolute -top-14 -left-14 w-32 h-32 rounded-full bg-[#FB8731] pointer-events-none z-0"
        aria-hidden="true"
      ></div>

      {/* Importer Sidebar matching XD */}
      <ImporterSidebar activePath="/importer" />

      {/* Main Content Area */}
      <main className="flex-1 mr-0 lg:mr-[270px] xl:mr-[320px] p-4 sm:p-8 space-y-6 relative z-10 min-w-0">
        {/* Top Dark Hero Banner */}
        <section className="relative w-full min-h-[220px] lg:min-h-[240px] rounded-[28px] bg-gradient-to-l from-[#1C4065] via-[#0B2540] to-[#011222] drop-shadow-xl text-white select-none">
          {/* Background SVG carrying exact Union 1 and Path 2 curves (clipped cleanly to card radius) */}
          <div className="absolute inset-0 rounded-[28px] overflow-hidden pointer-events-none z-0" aria-hidden="true">
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 1520 246"
              preserveAspectRatio="none"
              fill="none"
            >
              <defs>
                <linearGradient id="union1GradientImporter" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#011222" />
                  <stop offset="100%" stopColor="#1C4065" />
                </linearGradient>
              </defs>

              {/* Union 1: Banner body with the wavy top-right crest */}
              <path
                d="M 35.0 245.2 C 15.7 245.2 0.0 229.5 0.0 210.2 L 0.0 73.2 C 0.0 53.9 15.7 38.2 35.0 38.2 L 911.3 38.2 C 943.8 37.5 993.9 35.9 1053.2 32.2 C 1158.6 25.8 1260.1 17.7 1260.1 17.7 L 1484.4 4.3 C 1484.4 4.3 1520.1 0.0 1519.0 35.1 C 1518.7 42.6 1518.6 54.1 1518.5 67.4 C 1518.8 69.3 1519.0 71.2 1519.0 73.2 L 1519.0 210.2 C 1519.0 229.5 1503.3 245.2 1484.0 245.2 L 35.0 245.2 Z"
                fill="url(#union1GradientImporter)"
              />

              {/* Path 2: Orange arch hidden on <lg so stacked welcome text and link stay high-contrast */}
              <path
                className="hidden lg:block"
                d="M 137.0 38.2 C 137.0 38.2 236.1 177.2 333.0 177.2 C 429.8 177.2 531.5 38.2 531.5 38.2 Z"
                fill="#FB8731"
              />
            </svg>

            {/* Subtle top accent glow on mobile/tablet where orange arch is hidden */}
            <div className="lg:hidden absolute -top-12 -left-12 w-48 h-48 rounded-full bg-[#FB8731]/15 blur-2xl pointer-events-none" />
          </div>

          {/* Banner Inner Content */}
          <div className="relative z-10 w-full h-full p-6 sm:p-8 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-6 pt-14 lg:pt-8 pr-16 lg:pr-8 pl-6">
            {/* Right Side: Title, Welcome & Notice Info */}
            <div className="flex-1 w-full min-w-0 text-right space-y-2">
              <div>
                <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">لوحة القيادة</h1>
                <p className="text-xs text-white/75 font-medium mt-0.5">نظرة شاملة على شحناتك وإنفاقك</p>
              </div>

              <div className="pt-1 space-y-1">
                <span className="text-xs font-bold text-[#FB8731] block">مرحباً بك</span>
                <div className="text-white font-bold text-base lg:text-lg">
                  {displayName} - {displayCompany}
                </div>
                <p className="text-xs text-white/85 flex items-center gap-x-1.5 gap-y-1 flex-wrap leading-relaxed">
                  <span>أهلاً بك في منصة ميناء! حسابك مفعّل وجاهز لبدء عمليات الاستيراد والشحن الدولي.</span>
                  <Link to="/importer/rfq" className="font-bold text-[#FB8731] hover:underline inline-flex items-center gap-1 whitespace-nowrap">
                    <span>ابدأ بإنشاء أول طلب تسعير (RFQ) الآن</span>
                    <span>←</span>
                  </Link>
                </p>
              </div>
            </div>

            {/* Left Side: Notification Bell & Savings Sub-Card */}
            <div className="flex items-center gap-4">
              <button
                onClick={openNotifications}
                className="w-12 h-12 rounded-2xl bg-[#05111D] border border-white/10 hover:border-[#FB8731]/40 flex items-center justify-center text-white transition-all cursor-pointer relative shadow-xl hover:bg-white/5"
                title="الإشعارات"
              >
                <Bell className="w-5 h-5 text-white" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#FB8731] absolute top-2.5 right-2.5 ring-2 ring-[#05111D]"></span>
              </button>

              <div className="bg-[#05111D] border border-white/10 rounded-[28px] px-8 py-6 text-white flex flex-col items-center justify-center shrink-0 shadow-2xl min-w-[220px]">
                <span className="text-white/70 text-xs font-bold">الإنفاق المعتمد</span>
                <span className="text-3xl font-black text-white my-1 font-mono" dir="ltr">
                  {`$${totalSpending.toLocaleString('en-US', { maximumFractionDigits: 2 })}`}
                </span>
                <span className="text-white/60 text-xs font-medium">
                  {confirmedTransfers.length > 0
                    ? `${confirmedTransfers.length} حوالات معتمدة`
                    : 'جاهز للبدء مع ميناء'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Stat Cards Row matching Importer XD */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Card 1 (Right): إجمالي الإنفاق */}
          <div className="bg-white rounded-[22px] p-6 shadow-xs border border-gray-100/90 flex flex-col justify-between h-[190px] relative overflow-hidden text-right">
            <div className="flex items-center justify-end">
              <div className="w-10 h-10 rounded-xl bg-[#E6F9F0] flex items-center justify-center text-[#009F65]">
                <DollarSign className="w-5 h-5 stroke-[2.5]" />
              </div>
            </div>

            <div className="relative z-10">
              <div className="text-3xl font-black text-[#011222] tracking-tight font-mono" dir="ltr">
                {`$${totalSpending.toLocaleString('en-US', { maximumFractionDigits: 2 })}`}
              </div>
              <div className="text-sm font-bold text-[#475569] mt-1">إجمالي الإنفاق</div>
              <div className="text-xs font-semibold text-[#94A3B8] mt-0.5">
                {totalSpending > 0
                  ? `من واقع ${confirmedTransfers.length || shipmentsList.length} عمليات معتمدة`
                  : 'لا يوجد إنفاق مسجل بعد'}
              </div>
            </div>

            <svg
              className="absolute bottom-0 left-0 w-32 h-24 pointer-events-none"
              viewBox="0 0 140 80"
              fill="none"
            >
              <path d="M 0 0 C 25 0 40 40 75 50 C 105 60 125 70 140 80 L 0 80 Z" fill="#E8FAF0" />
              <path d="M 0 0 C 20 0 35 30 60 38 C 85 46 110 58 120 68 L 0 80 Z" fill="#D1F5E0" opacity="0.6" />
            </svg>
          </div>

          {/* Card 2: متوسط التسليم */}
          <div className="bg-white rounded-[22px] p-6 shadow-xs border border-gray-100/90 flex flex-col justify-between h-[190px] relative overflow-hidden text-right">
            <div className="flex items-center justify-end">
              <div className="w-10 h-10 rounded-xl bg-[#EBF5FE] flex items-center justify-center text-[#0284C7]">
                <Clock className="w-5 h-5 stroke-[2.5]" />
              </div>
            </div>

            <div className="relative z-10">
              <div className="text-3xl font-black text-[#011222] tracking-tight">
                {avgDeliveryDays !== null ? `${avgDeliveryDays} يوم` : '-'}
              </div>
              <div className="text-sm font-bold text-[#475569] mt-1">متوسط التسليم</div>
              <div className="text-xs font-semibold text-[#94A3B8] mt-0.5">
                {deliveredShipments.length > 0
                  ? `بناءً على ${deliveredShipments.length} شحنات مسلمة`
                  : 'عند بدء أول شحنة'}
              </div>
            </div>

            <svg
              className="absolute bottom-0 left-0 w-32 h-24 pointer-events-none"
              viewBox="0 0 140 80"
              fill="none"
            >
              <path d="M 0 0 C 25 0 40 40 75 50 C 105 60 125 70 140 80 L 0 80 Z" fill="#E8F4FD" />
              <path d="M 0 0 C 20 0 35 30 60 38 C 85 46 110 58 120 68 L 0 80 Z" fill="#D0E9FC" opacity="0.6" />
            </svg>
          </div>

          {/* Card 3: شحنات نشطة */}
          <div className="bg-white rounded-[22px] p-6 shadow-xs border border-gray-100/90 flex flex-col justify-between h-[190px] relative overflow-hidden text-right">
            <div className="flex items-center justify-end">
              <div className="w-10 h-10 rounded-xl bg-[#FFF4EB] flex items-center justify-center text-[#FB8731]">
                <Package className="w-5 h-5 stroke-[2.5]" />
              </div>
            </div>

            <div className="relative z-10">
              <div className="text-3xl font-black text-[#011222] tracking-tight">
                {liveShipmentsCount !== null ? liveShipmentsCount : '0'}
              </div>
              <div className="text-sm font-bold text-[#475569] mt-1">شحنات نشطة</div>
              <div className="text-xs font-semibold text-[#94A3B8] mt-0.5">
                {liveShipmentsCount > 0 ? 'قيد المتابعة الحالية' : 'ابدأ أول شحنة الآن'}
              </div>
            </div>

            <svg
              className="absolute bottom-0 left-0 w-32 h-24 pointer-events-none"
              viewBox="0 0 140 80"
              fill="none"
            >
              <path d="M 0 0 C 25 0 40 40 75 50 C 105 60 125 70 140 80 L 0 80 Z" fill="#FFF2E5" />
              <path d="M 0 0 C 20 0 35 30 60 38 C 85 46 110 58 120 68 L 0 80 Z" fill="#FFE4CC" opacity="0.6" />
            </svg>
          </div>

          {/* Card 4: شركاء موثوقون */}
          <div className="bg-white rounded-[22px] p-6 shadow-xs border border-gray-100/90 flex flex-col justify-between h-[190px] relative overflow-hidden text-right">
            <div className="flex items-center justify-end">
              <div className="w-10 h-10 rounded-xl bg-[#F6EEFD] flex items-center justify-center text-[#8B5CF6]">
                <Users className="w-5 h-5 stroke-[2.5]" />
              </div>
            </div>

            <div className="relative z-10">
              <div className="text-3xl font-black text-[#011222] tracking-tight">معتمدون</div>
              <div className="text-sm font-bold text-[#475569] mt-1">شركاء النقل</div>
              <div className="text-xs font-semibold text-[#94A3B8] mt-0.5">مزودو خدمة جاهزون لخدمتك</div>
            </div>

            <svg
              className="absolute bottom-0 left-0 w-32 h-24 pointer-events-none"
              viewBox="0 0 140 80"
              fill="none"
            >
              <path d="M 0 0 C 25 0 40 40 75 50 C 105 60 125 70 140 80 L 0 80 Z" fill="#F5ECFD" />
              <path d="M 0 0 C 20 0 35 30 60 38 C 85 46 110 58 120 68 L 0 80 Z" fill="#EADAFA" opacity="0.6" />
            </svg>
          </div>
        </section>

        {/* Bottom Section: Monthly Spending & Shipment Summary */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Right Card: الإنفاق الشهري */}
          <div className="bg-white rounded-[24px] p-6 shadow-xs border border-gray-100 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="px-3 py-1 rounded-md text-xs font-bold bg-[#FFF7ED] text-[#FB8731]">
                بيانات حية
              </span>

              <div className="flex items-center gap-2">
                <h3 className="text-base lg:text-lg font-bold text-[#011222]">الإنفاق الشهري</h3>
                <div className="w-7 h-7 rounded-lg border border-[#FB8731]/40 bg-[#FFF7ED] flex items-center justify-center text-[#FB8731]">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
            </div>

            {totalSpending > 0 ? (
              <div className="h-[240px] flex flex-col justify-between p-6 bg-sky-50/40 rounded-2xl border border-sky-200/70 text-right">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0284C7] bg-white px-3 py-1 rounded-full border border-sky-200">
                    إنفاق الشهر الحالي
                  </span>
                  <span className="text-2xl font-black text-[#011222] font-mono" dir="ltr">
                    {`$${monthlySpending.toLocaleString('en-US', { maximumFractionDigits: 2 })}`}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 my-auto">
                  <div className="bg-white rounded-xl p-4 border border-emerald-100 text-center">
                    <div className="text-xl font-black text-[#009F65] font-mono" dir="ltr">
                      {`$${totalSpending.toLocaleString('en-US', { maximumFractionDigits: 2 })}`}
                    </div>
                    <div className="text-xs font-bold text-gray-500 mt-1">إجمالي الإنفاق المعتمد</div>
                  </div>
                  <div className="bg-white rounded-xl p-4 border border-orange-100 text-center">
                    <div className="text-xl font-black text-[#FB8731] font-mono">
                      {transfersList.length}
                    </div>
                    <div className="text-xs font-bold text-gray-500 mt-1">إجمالي إشعارات التحويل</div>
                  </div>
                </div>
                <Link
                  to="/importer/payments"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#011222] text-white text-xs font-bold rounded-xl hover:bg-[#02203d] transition-colors"
                >
                  <span>مراجعة الفواتير والتحويلات</span>
                </Link>
              </div>
            ) : (
              <div className="h-[240px] flex flex-col items-center justify-center text-center p-6 bg-gray-50/70 rounded-2xl border border-dashed border-gray-200">
                <div className="w-12 h-12 rounded-2xl bg-[#FFF4EB] flex items-center justify-center text-[#FB8731] mb-3">
                  <Sparkles className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-[#011222]">لا توجد حركات إنفاق مسجلة حتى الآن</p>
                <p className="text-xs text-gray-500 mt-1 max-w-sm">ستظهر إحصائياتك ومخطط الإنفاق الشهري فور ترسية أول طلب تسعير وتأكيد الشحنة.</p>
                <Link
                  to="/importer/rfq"
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-[#FB8731] text-white text-xs font-bold rounded-xl hover:bg-[#e07220] transition-colors shadow-sm"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>طلب تسعير جديد</span>
                </Link>
              </div>
            )}
          </div>

          {/* Left Card: ملخص الشحنات */}
          <div className="bg-white rounded-[24px] p-6 shadow-xs border border-gray-100 flex flex-col justify-between">
            <div className="flex items-center justify-end mb-4">
              <h3 className="text-base lg:text-lg font-bold text-[#011222]">ملخص الشحنات</h3>
            </div>

            <div className="grid grid-cols-2 gap-4 flex-1">
              <div className="bg-[#FFF3EA] rounded-2xl p-6 flex flex-col items-center justify-center text-center">
                <span className="text-3xl lg:text-4xl font-black text-[#FB8731] leading-tight font-mono">
                  {liveShipmentsCount !== null ? liveShipmentsCount : '0'}
                </span>
                <span className="text-sm font-bold text-[#475569] mt-1">في الطريق</span>
              </div>

              <div className="bg-[#EBF5FE] rounded-2xl p-6 flex flex-col items-center justify-center text-center">
                <span className="text-3xl lg:text-4xl font-black text-[#0284C7] leading-tight font-mono">
                  {liveRfqCount !== null ? liveRfqCount : '0'}
                </span>
                <span className="text-sm font-bold text-[#475569] mt-1">
                  {formatArabicCount(liveRfqCount ?? 0, {
                    zero: 'طلبات مفتوحة',
                    one: '1 طلب مفتوح',
                    two: 'طلبان مفتوحان',
                    few: 'طلبات مفتوحة',
                    many: 'طلبات مفتوحة',
                  })}
                </span>
              </div>

              <div className="bg-[#F3ECFD] rounded-2xl p-6 flex flex-col items-center justify-center text-center">
                <span className="text-3xl lg:text-4xl font-black text-[#8B5CF6] leading-tight">100%</span>
                <span className="text-sm font-bold text-[#475569] mt-1">جاهزية الحساب</span>
              </div>

              <div className="bg-[#E6F9F0] rounded-2xl p-6 flex flex-col items-center justify-center text-center">
                <span className="text-3xl lg:text-4xl font-black text-[#009F65] leading-tight font-mono" dir="ltr">
                  {`$${pastImportsAmount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`}
                </span>
                <span className="text-sm font-bold text-[#475569] mt-1">
                  واردات سابقة ({deliveredShipments.length})
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Floating Moving Footer Bar */}
        <DashboardFooterBar />

        {/* Bottom 4 Orange Dots on Left */}
        <div className="w-full pt-3 clearfix" style={{ direction: 'ltr', textAlign: 'left' }}>
          <div className="flex items-center gap-2" style={{ float: 'left', direction: 'ltr' }}>
            <span className="w-2.5 h-2.5 rounded-full bg-[#FB8731]"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#FB8731]"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#FB8731]"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#FB8731]"></span>
          </div>
        </div>
      </main>
    </div>
  )
}
