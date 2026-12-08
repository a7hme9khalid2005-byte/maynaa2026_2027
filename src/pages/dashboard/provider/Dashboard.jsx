import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import Sidebar from '../../../components/dashboard/Sidebar'
import DashboardFooterBar from '../../../components/common/DashboardFooterBar'
import { useNotifications } from '../../../context/NotificationContext'
import { useAuth } from '../../../context/AuthContext'
import authService from '../../../services/authService'
import api from '../../../services/api'
import {
  DollarSign,
  FileText,
  Package,
  Award,
  Star,
  Calendar,
  Activity,
  Bell,
  Sparkles,
  ArrowRight,
  AlertCircle,
  RefreshCw
} from 'lucide-react'

export default function Dashboard() {
  const { openNotifications, unreadCount } = useNotifications()
  const { user: authUser, setUser } = useAuth() || {}
  const [dbUser, setDbUser] = useState(null)
  const [liveShipmentsCount, setLiveShipmentsCount] = useState(null)
  const [liveRfqCount, setLiveRfqCount] = useState(null)
  const [monthlyRevenue, setMonthlyRevenue] = useState(0)
  const [paidShipmentsThisMonth, setPaidShipmentsThisMonth] = useState(0)
  const [totalPaidRevenue, setTotalPaidRevenue] = useState(0)
  const [quoteStats, setQuoteStats] = useState({ submitted: 0, accepted: 0, rejected: 0, avgResponseHours: null })
  const [revenueError, setRevenueError] = useState(null)
  const [quotesError, setQuotesError] = useState(null)

  const loadDashboardData = useCallback((isActive = () => true) => {
    // 1. قراءة بيانات مزود الخدمة من قاعدة البيانات
    authService.getProfile()
      .then((res) => {
        if (!isActive() || !res?.data) return
        setDbUser(res.data)
        if (setUser) setUser(res.data)
      })
      .catch(() => {})

    // 2. قراءة شحنات المزود وإيراداته الشهرية من قاعدة البيانات
    api.get('/shipments')
      .then((res) => {
        if (!isActive()) return
        setRevenueError(null)
        if (Array.isArray(res?.data)) {
          const shipments = res.data
          setLiveShipmentsCount(
            shipments.filter((s) => s.status !== 'DELIVERED' && s.status !== 'CANCELLED').length
          )
          const now = new Date()
          const curMonth = now.getMonth()
          const curYear = now.getFullYear()
          let monthSum = 0
          let monthCount = 0
          let allPaidSum = 0

          shipments.forEach((s) => {
            const inv = s.invoice
            if (!inv) return
            const isConfirmed =
              inv.paymentStatus === 'PAID_TO_PROVIDER' || inv.paymentStatus === 'ESCROW_HOLD'
            if (!isConfirmed) return
            const amount = Number(inv.providerPayoutNet ?? inv.totalAmount ?? 0)
            if (!Number.isFinite(amount)) return
            allPaidSum += amount
            const dt = new Date(inv.updatedAt || inv.createdAt || s.createdAt)
            if (!Number.isNaN(dt.getTime()) && dt.getMonth() === curMonth && dt.getFullYear() === curYear) {
              monthSum += amount
              monthCount += 1
            }
          })

          setMonthlyRevenue(monthSum)
          setPaidShipmentsThisMonth(monthCount)
          setTotalPaidRevenue(allPaidSum)
        }
      })
      .catch((err) => {
        if (!isActive()) return
        setRevenueError(err?.message || 'تعذر تحميل بيانات الشحنات والإيرادات حالياً')
      })

    // 3. قراءة عروض الأسعار المتاحة في السوق
    api.get('/rfq/market')
      .then((res) => {
        if (!isActive()) return
        if (Array.isArray(res?.data)) {
          setLiveRfqCount(res.data.length)
        }
      })
      .catch(() => {})

    // 4. قراءة إحصائيات العروض المقدمة من المزود
    api.get('/rfq/provider/my-quotes')
      .then((res) => {
        if (!isActive()) return
        setQuotesError(null)
        if (Array.isArray(res?.data)) {
          const quotes = res.data
          const submitted = quotes.length
          const accepted = quotes.filter((q) => Boolean(q?.isAccepted)).length
          const rejected = quotes.filter(
            (q) => !q?.isAccepted && q?.rfq?.status && q.rfq.status !== 'OPEN'
          ).length
          const responseDurationsMs = quotes
            .map((q) => {
              const qTime = q?.createdAt ? new Date(q.createdAt).getTime() : NaN
              const rTime = q?.rfq?.createdAt ? new Date(q.rfq.createdAt).getTime() : NaN
              if (!Number.isFinite(qTime) || !Number.isFinite(rTime) || qTime < rTime) return null
              return qTime - rTime
            })
            .filter((ms) => ms !== null)
          const avgResponseHours =
            responseDurationsMs.length > 0
              ? responseDurationsMs.reduce((s, v) => s + v, 0) / responseDurationsMs.length / 3600000
              : null
          setQuoteStats({ submitted, accepted, rejected, avgResponseHours })
        }
      })
      .catch((err) => {
        if (!isActive()) return
        setQuotesError(
          err?.status === 404
            ? 'خدمة إحصائيات العروض غير متاحة مؤقتاً على الخادم'
            : err?.message || 'تعذر تحميل إحصائيات العروض حالياً'
        )
      })
  }, [setUser])

  useEffect(() => {
    let mounted = true
    loadDashboardData(() => mounted)
    return () => {
      mounted = false
    }
  }, [loadDashboardData])

  const handleRetryStats = () => {
    setRevenueError(null)
    setQuotesError(null)
    loadDashboardData(() => true)
  }

  const currentUser = dbUser || authUser || authService.getCurrentUser()
  const displayName = currentUser?.fullName || currentUser?.name || 'مزود الخدمة'
  const displayCompany = currentUser?.companyName || currentUser?.companyProfile?.companyNameAr || 'شركة خدمات لوجستية معتمدة'
  const numericRating = Number(currentUser?.rating ?? 0)
  const reviewCount = Number(currentUser?.reviewCount ?? 0)
  const ratingPercent = Math.min(100, Math.max(0, Math.round((numericRating / 5) * 100)))
  const acceptanceRate =
    quoteStats.submitted > 0 ? Math.round((quoteStats.accepted / quoteStats.submitted) * 100) : 0
  const avgResponseLabel =
    quoteStats.submitted === 0 || quoteStats.avgResponseHours === null
      ? '—'
      : quoteStats.avgResponseHours < 1
        ? `${Math.max(1, Math.round(quoteStats.avgResponseHours * 60))} دقيقة`
        : quoteStats.avgResponseHours < 24
          ? `${quoteStats.avgResponseHours.toFixed(1)} ساعة`
          : `${(quoteStats.avgResponseHours / 24).toFixed(1)} يوم`
  const cp = currentUser?.companyProfile || {}
  const readinessChecks = [
    currentUser?.status === 'ACTIVE',
    Boolean(cp.companyNameAr || currentUser?.companyName),
    Boolean(cp.crNumber),
    Boolean(cp.ibanNumber)
  ]
  const readinessPercent = Math.round((readinessChecks.filter(Boolean).length / readinessChecks.length) * 100)

  return (
    <div className="flex min-h-screen bg-[#F0F3F8] relative overflow-hidden font-almarai" dir="rtl">
      {/* Decorative Orange Disc at Top-Left Corner (Rectangle 23 in XD) */}
      <div
        className="hidden sm:block absolute -top-14 -left-14 w-32 h-32 rounded-full bg-[#FB8731] pointer-events-none z-0"
        aria-hidden="true"
      ></div>

      {/* Sidebar matching XD */}
      <Sidebar activePath="/dashboard" />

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
                <linearGradient id="union1Gradient" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#011222" />
                  <stop offset="100%" stopColor="#1C4065" />
                </linearGradient>
              </defs>

              {/* Union 1: Banner body with the wavy top-right crest */}
              <path
                d="M 35.0 245.2 C 15.7 245.2 0.0 229.5 0.0 210.2 L 0.0 73.2 C 0.0 53.9 15.7 38.2 35.0 38.2 L 911.3 38.2 C 943.8 37.5 993.9 35.9 1053.2 32.2 C 1158.6 25.8 1260.1 17.7 1260.1 17.7 L 1484.4 4.3 C 1484.4 4.3 1520.1 0.0 1519.0 35.1 C 1518.7 42.6 1518.6 54.1 1518.5 67.4 C 1518.8 69.3 1519.0 71.2 1519.0 73.2 L 1519.0 210.2 C 1519.0 229.5 1503.3 245.2 1484.0 245.2 L 35.0 245.2 Z"
                fill="url(#union1Gradient)"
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
          <div className="relative z-10 w-full h-full p-6 sm:p-8 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-6 pt-16 sm:pt-12 pr-12 sm:pr-8 pl-6">
            {/* Right Side: Title & Notice Info (RTL start) */}
            <div className="flex-1 w-full min-w-0 text-right space-y-3.5">
              <div>
                <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">لوحة القيادة</h1>
                <p className="text-xs text-white/75 font-medium mt-0.5">نظرة شاملة على أداء خدماتك</p>
              </div>

              <div className="pt-1 space-y-1.5">
                <div className="flex items-center justify-start gap-2 text-white font-bold text-base lg:text-lg flex-wrap">
                  <span>{displayName} - {displayCompany}</span>
                  <span className="text-xl">🚢</span>
                </div>
                <p className="text-xs text-white/85 flex items-center gap-x-1.5 gap-y-1 flex-wrap leading-relaxed">
                  <span>أهلاً بك في منصة ميناء كمزود خدمة معتمد! حسابك مفعل ومؤهل لتقديم عروض الأسعار.</span>
                  <Link to="/dashboard/rfq" className="font-bold text-[#FB8731] hover:underline inline-flex items-center gap-1 whitespace-nowrap">
                    <span>تصفح طلبات التسعير المتاحة</span>
                    <span>←</span>
                  </Link>
                </p>
              </div>
            </div>

            {/* Left Side: Notification Bell & Rating Sub-Card */}
            <div className="flex items-center gap-4">
              <button
                onClick={openNotifications}
                className="w-12 h-12 rounded-2xl bg-[#05111D] border border-white/10 hover:border-[#FB8731]/40 flex items-center justify-center text-white transition-all cursor-pointer relative shadow-xl hover:bg-white/5"
                title="الإشعارات"
              >
                <Bell className="w-5 h-5 text-white" />
                {unreadCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#FB8731] text-white text-[10px] font-black flex items-center justify-center absolute -top-1 -right-1 ring-2 ring-[#05111D] font-mono">
                    {unreadCount}
                  </span>
                )}
              </button>

              <div className="bg-[#05111D] border border-white/10 rounded-[28px] px-7 py-6 text-white flex flex-col items-center justify-center shrink-0 shadow-2xl min-w-[220px]">
                <div className="flex items-center gap-1.5">
                  <span className="text-3xl font-black text-white">{numericRating.toFixed(1)}</span>
                  <Star className="w-6 h-6 fill-[#FBBF24] text-[#FBBF24]" />
                </div>
                <span className="text-white/70 text-xs font-bold mt-1.5">
                  {reviewCount > 0 ? `من أصل ${reviewCount} تقييم` : 'حساب موثق وجاهز'}
                </span>

                <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-center gap-1.5 text-white/60 text-xs">
                  <Calendar className="w-3.5 h-3.5 text-[#FB8731]" />
                  <span>جاهز للعمليات اللوجستية</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Stat Cards Row */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Card 1 (Right): إيرادات الشهر */}
          <div className="bg-white rounded-[22px] p-6 shadow-xs border border-gray-100/90 flex flex-col justify-between h-[190px] relative overflow-hidden text-right">
            <div className="flex items-center justify-end">
              <div className="w-10 h-10 rounded-xl bg-[#E6F9F0] flex items-center justify-center text-[#009F65]">
                <DollarSign className="w-5 h-5 stroke-[2.5]" />
              </div>
            </div>

            <div className="relative z-10">
              <div className="text-3xl font-black text-[#011222] tracking-tight font-mono" dir="ltr">
                {`$${monthlyRevenue.toLocaleString('en-US', { maximumFractionDigits: 2 })}`}
              </div>
              <div className="text-sm font-bold text-[#475569] mt-1">إيرادات الشهر</div>
              <div className="text-xs font-semibold text-[#94A3B8] mt-0.5">
                {revenueError ? (
                  <span className="text-red-500">{revenueError}</span>
                ) : paidShipmentsThisMonth > 0 ? (
                  `من ${paidShipmentsThisMonth} شحنات مؤكدة هذا الشهر`
                ) : totalPaidRevenue > 0 ? (
                  `إجمالي المؤكد: $${totalPaidRevenue.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
                ) : (
                  'لا توجد إيرادات مسجلة لهذا الشهر بعد'
                )}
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

          {/* Card 2: عروض وطلبات متاحة */}
          <div className="bg-white rounded-[22px] p-6 shadow-xs border border-gray-100/90 flex flex-col justify-between h-[190px] relative overflow-hidden text-right">
            <div className="flex items-center justify-end">
              <div className="w-10 h-10 rounded-xl bg-[#EBF5FE] flex items-center justify-center text-[#0284C7]">
                <FileText className="w-5 h-5 stroke-[2.5]" />
              </div>
            </div>

            <div className="relative z-10">
              <div className="text-3xl font-black text-[#011222] tracking-tight">
                {liveRfqCount !== null ? liveRfqCount : '0'}
              </div>
              <div className="text-sm font-bold text-[#475569] mt-1">عروض وطلبات متاحة</div>
              <div className="text-xs font-semibold text-[#64748B] mt-0.5">جاهز لتقديم عروض الأسعار</div>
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
                {liveShipmentsCount > 0 ? 'شحنات مسندة قيد المتابعة' : 'لا توجد شحنات جارية'}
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

          {/* Card 4: جاهزية الحساب */}
          <div className="bg-white rounded-[22px] p-6 shadow-xs border border-gray-100/90 flex flex-col justify-between h-[190px] relative overflow-hidden text-right">
            <div className="flex items-center justify-end">
              <div className="w-10 h-10 rounded-xl bg-[#F6EEFD] flex items-center justify-center text-[#8B5CF6]">
                <Award className="w-5 h-5 stroke-[2.5]" />
              </div>
            </div>

            <div className="relative z-10">
              <div className="text-3xl font-black text-[#011222] tracking-tight font-mono">{readinessPercent}%</div>
              <div className="text-sm font-bold text-[#475569] mt-1">جاهزية الحساب</div>
              <div className="text-xs font-semibold text-[#94A3B8] mt-0.5">
                {readinessPercent === 100 ? 'مكتمل ومؤهل للمنافسة' : 'استكمل البيانات البنكية والتجارية'}
              </div>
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

        {/* Bottom Section */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Right Card: المبيعات الشهرية */}
          <div className="bg-white rounded-[24px] p-6 shadow-xs border border-gray-100 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 bg-[#FFF7ED] text-[#FB8731]">
                <span>بيانات حية</span>
              </span>

              <div className="flex items-center gap-2">
                <h3 className="text-base lg:text-lg font-bold text-[#011222]">المبيعات الشهرية (2026)</h3>
                <div className="w-7 h-7 rounded-lg border border-[#FB8731]/40 bg-[#FFF7ED] flex items-center justify-center text-[#FB8731]">
                  <Activity className="w-4 h-4" />
                </div>
              </div>
            </div>

            {totalPaidRevenue > 0 ? (
              <div className="h-[240px] flex flex-col justify-between p-6 bg-emerald-50/40 rounded-2xl border border-emerald-200/70 text-right">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#009F65] bg-white px-3 py-1 rounded-full border border-emerald-200">
                    إجمالي الإيرادات المؤكدة
                  </span>
                  <span className="text-2xl font-black text-[#011222] font-mono" dir="ltr">
                    {`$${totalPaidRevenue.toLocaleString('en-US', { maximumFractionDigits: 2 })}`}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 my-auto">
                  <div className="bg-white rounded-xl p-4 border border-emerald-100 text-center">
                    <div className="text-xl font-black text-[#009F65] font-mono" dir="ltr">
                      {`$${monthlyRevenue.toLocaleString('en-US', { maximumFractionDigits: 2 })}`}
                    </div>
                    <div className="text-xs font-bold text-gray-500 mt-1">إيرادات الشهر الحالي</div>
                  </div>
                  <div className="bg-white rounded-xl p-4 border border-sky-100 text-center">
                    <div className="text-xl font-black text-[#0284C7] font-mono">
                      {paidShipmentsThisMonth}
                    </div>
                    <div className="text-xs font-bold text-gray-500 mt-1">شحنات مدفوعة هذا الشهر</div>
                  </div>
                </div>
                <Link
                  to="/dashboard/payments"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#011222] text-white text-xs font-bold rounded-xl hover:bg-[#02203d] transition-colors"
                >
                  <span>عرض تفاصيل الفواتير والحوالات</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              <div className="h-[240px] flex flex-col items-center justify-center text-center p-6 bg-gray-50/70 rounded-2xl border border-dashed border-gray-200">
                <div className="w-12 h-12 rounded-2xl bg-[#FFF4EB] flex items-center justify-center text-[#FB8731] mb-3">
                  <Sparkles className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-[#011222]">لا توجد مبيعات مسجلة بعد</p>
                <p className="text-xs text-gray-500 mt-1 max-w-sm">ستظهر إحصائيات المبيعات والأرباح الشهرية هنا فور اعتماد عروضك من قِبل المستوردين وبدء تنفيذ الشحنات.</p>
                <Link
                  to="/dashboard/rfq"
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-[#FB8731] text-white text-xs font-bold rounded-xl hover:bg-[#e07220] transition-colors shadow-sm"
                >
                  <span>استعراض طلبات RFQ وتقديم عرض</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </div>

          {/* Left Card: أداء العروض */}
          <div className="bg-white rounded-[24px] p-6 shadow-xs border border-gray-100 flex flex-col justify-between">
            <div className="flex items-center justify-end gap-2 mb-4">
              <h3 className="text-base lg:text-lg font-bold text-[#011222]">أداء العروض</h3>
              <div className="w-7 h-7 rounded-lg border border-[#FB8731]/40 bg-[#FFF7ED] flex items-center justify-center text-[#FB8731]">
                <Activity className="w-4 h-4" />
              </div>
            </div>

            {quotesError && (
              <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                <div className="flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>{quotesError}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRetryStats}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>إعادة المحاولة</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3.5 my-2">
              <div className="bg-[#E8F4FD] rounded-xl p-3 text-center">
                <div className="text-2xl font-black text-[#0284C7] leading-none font-mono">{quoteStats.submitted}</div>
                <div className="text-xs font-bold text-[#0284C7] mt-1.5">مقدّمة</div>
              </div>

              <div className="bg-[#E8FAF0] rounded-xl p-3 text-center">
                <div className="text-2xl font-black text-[#009F65] leading-none font-mono">{quoteStats.accepted}</div>
                <div className="text-xs font-bold text-[#009F65] mt-1.5">مقبولة</div>
              </div>

              <div className="bg-[#FEECEC] rounded-xl p-3 text-center">
                <div className="text-2xl font-black text-[#EF4444] leading-none font-mono">{quoteStats.rejected}</div>
                <div className="text-xs font-bold text-[#EF4444] mt-1.5">مرفوضة</div>
              </div>
            </div>

            <div className="space-y-4 mt-4">
              <div>
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span className="text-[#009F65] font-mono">
                    {quoteStats.submitted > 0 ? `${acceptanceRate}%` : '—'}
                  </span>
                  <span className="text-[#64748B]">معدل قبول العروض</span>
                </div>
                <div className="w-full h-2.5 bg-[#E5E7EB] rounded-full overflow-hidden flex justify-end">
                  <div className="h-full rounded-full bg-[#009F65] transition-all duration-500" style={{ width: `${acceptanceRate}%` }}></div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#F8FAFC] border border-gray-100 px-3.5 py-2.5 text-xs font-bold">
                <span className="text-[#0284C7] font-mono">{avgResponseLabel}</span>
                <span className="text-[#64748B]">متوسط وقت الرد</span>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span className="text-[#8B5CF6] font-mono">{numericRating.toFixed(1)}/5</span>
                  <span className="text-[#64748B]">تقييم المنصة</span>
                </div>
                <div className="w-full h-2.5 bg-[#E5E7EB] rounded-full overflow-hidden flex justify-end">
                  <div className="h-full rounded-full bg-[#8B5CF6] transition-all duration-500" style={{ width: `${ratingPercent}%` }}></div>
                </div>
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
