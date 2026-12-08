import { useState, useEffect } from 'react'
import Sidebar from '../../../components/dashboard/Sidebar'
import DashboardFooterBar from '../../../components/common/DashboardFooterBar'
import { useNotifications } from '../../../context/NotificationContext'
import api from '../../../services/api'
import authService from '../../../services/authService'
import {
  Star,
  Search,
  Bell,
  PackageCheck,
  Clock,
  CheckCircle2,
  Truck
} from 'lucide-react'

export default function ReviewsPage() {
  const { openNotifications, unreadCount } = useNotifications()
  const [searchTerm, setSearchTerm] = useState('')
  const [activeReviews, setActiveReviews] = useState([])
  const [profileRating, setProfileRating] = useState(null)
  const [performanceSummary, setPerformanceSummary] = useState({
    deliveredCount: 0,
    activeCount: 0,
    onTimeRate: 0,
    completedRate: 0,
    totalShipments: 0,
  })

  useEffect(() => {
    Promise.allSettled([api.get('/reviews/provider'), authService.getProfile()])
      .then(([reviewsRes, profileRes]) => {
        if (reviewsRes.status === 'fulfilled' && reviewsRes.value?.data) {
          const d = reviewsRes.value.data
          if (Array.isArray(d.reviews)) {
            setActiveReviews(
              d.reviews.map((r) => ({
                id: r.id,
                author: r.importerName || 'مستورد معتمد',
                initial: (r.importerName || 'م').slice(0, 1),
                rating: Number(r.rating || 0),
                comment: r.comment || 'تم تنفيذ الشحنة بنجاح دون ملاحظات إضافية.',
                shipment: r.shipmentNumber || '—',
                route: r.route || '',
                date: r.createdAt ? new Date(r.createdAt).toLocaleDateString('ar-SA') : '',
              }))
            )
          }
          if (d.performanceSummary) {
            setPerformanceSummary(d.performanceSummary)
          }
          if (typeof d.averageRating === 'number') {
            setProfileRating(d.averageRating)
          }
        }

        if (profileRes.status === 'fulfilled' && profileRes.value?.data) {
          const p = profileRes.value.data
          if (p.performanceSummary && reviewsRes.status !== 'fulfilled') {
            setPerformanceSummary(p.performanceSummary)
          }
          if (typeof p.rating === 'number' && reviewsRes.status !== 'fulfilled') {
            setProfileRating(p.rating)
          }
        }
      })
      .catch(() => {})
  }, [])

  const totalCount = activeReviews.length
  const avgRating =
    totalCount > 0
      ? (activeReviews.reduce((acc, r) => acc + Number(r.rating || 0), 0) / totalCount).toFixed(1)
      : Number(profileRating || 0).toFixed(1)

  const starBreakdown = [5, 4, 3, 2, 1].map((star) => {
    const count = activeReviews.filter((r) => Number(r.rating) === star).length
    const percentage = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0
    return {
      star,
      percentage,
      barColor: star >= 4 ? '#FB8731' : '#95A1B8',
      width: `${percentage}%`
    }
  })

  const queryLower = searchTerm.trim().toLowerCase()
  const filtered = activeReviews.filter((r) => {
    if (!queryLower) return true
    return (
      String(r.author || '').toLowerCase().includes(queryLower) ||
      String(r.comment || '').toLowerCase().includes(queryLower) ||
      String(r.shipment || '').toLowerCase().includes(queryLower)
    )
  })

  return (
    <div className="flex min-h-screen bg-[#F0F3F8] relative overflow-hidden" dir="rtl">
      {/* Decorative Orange Disc at Top-Left Corner (Rectangle 70 in XD) */}
      <div
        className="hidden lg:block absolute -top-14 -left-14 w-32 h-32 rounded-full bg-[#FB8731] pointer-events-none z-10"
        aria-hidden="true"
      ></div>

      {/* Decorative Orange Blob at Bottom-Right Corner (Rectangle 69 in XD) */}
      <div
        className="absolute -bottom-16 right-72 w-56 h-56 rounded-full bg-[#FB8731]/80 pointer-events-none z-0 hidden lg:block"
        aria-hidden="true"
      ></div>

      {/* Sidebar matching XD */}
      <Sidebar activePath="/dashboard/reviews" />

      {/* Main Content Area */}
      <main className="flex-1 mr-0 lg:mr-[270px] xl:mr-[320px] p-4 sm:p-8 space-y-6 relative z-10 min-w-0">
        {/* Top White Header Bar - Rectangle 176 in XD */}
        <header className="bg-white rounded-2xl pl-6 pr-16 lg:pr-8 lg:pl-8 pt-14 pb-5 lg:pt-8 lg:pb-6 shadow-xs border border-gray-100 flex flex-wrap items-center justify-between gap-4">
          {/* Right: Title & Subtitle + Orange Star Icon Box */}
          <div className="flex items-center gap-4 text-right">
            <div className="w-10 h-10 rounded-xl bg-[#FB8731] flex items-center justify-center text-white shrink-0 shadow-md shadow-orange-500/20">
              <Star className="w-5 h-5 fill-current" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-[#011222] tracking-tight">التقييمات</h1>
              <p className="text-xs text-[#64748B] font-medium mt-0.5">آراء العملاء ومستوى رضاهم</p>
            </div>
          </div>

          {/* Left: Search input + Notification bell */}
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ابحث..."
                className="w-full sm:w-52 pl-4 pr-9 py-2 bg-white border border-[#CBD5E1] rounded-xl text-xs placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#FB8731] text-right"
              />
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2" />
            </div>

            <button
              onClick={openNotifications}
              title="الإشعارات"
              className="w-9 h-9 rounded-xl border border-gray-200 bg-white flex items-center justify-center text-[#64748B] hover:text-[#011222] hover:bg-gray-50 transition-colors cursor-pointer relative"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#FB8731] text-white text-[9px] font-black flex items-center justify-center absolute -top-1 -right-1 ring-2 ring-white font-mono">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Performance Summary Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs flex items-center justify-between text-right">
            <div className="w-10 h-10 rounded-xl bg-[#E6F9F0] text-[#009F65] flex items-center justify-center shrink-0">
              <PackageCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-black text-[#011222] font-mono">{performanceSummary.deliveredCount}</div>
              <div className="text-xs font-bold text-[#64748B]">شحنات مكتملة ومسلمة</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs flex items-center justify-between text-right">
            <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-black text-[#011222] font-mono">{performanceSummary.activeCount}</div>
              <div className="text-xs font-bold text-[#64748B]">شحنات قيد التنفيذ</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs flex items-center justify-between text-right">
            <div className="w-10 h-10 rounded-xl bg-[#FFF3EA] text-[#FB8731] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-black text-[#011222] font-mono">{performanceSummary.onTimeRate}%</div>
              <div className="text-xs font-bold text-[#64748B]">نسبة الالتزام بالمواعيد</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs flex items-center justify-between text-right">
            <div className="w-10 h-10 rounded-xl bg-[#F3E8FF] text-[#7C3AED] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-black text-[#011222] font-mono">{performanceSummary.completedRate}%</div>
              <div className="text-xs font-bold text-[#64748B]">معدل إنجاز الشحنات</div>
            </div>
          </div>
        </section>

        {/* Top Rating Breakdown Section (Two Cards: Rectangle 159 & Rectangle 158) */}
        <section className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Left Large Card: Star Breakdown Bars (Rectangle 159 in XD - Span 3) */}
          <div className="lg:col-span-3 bg-white rounded-[25px] p-8 shadow-xs border border-gray-100 flex flex-col justify-center">
            <div className="space-y-4">
              {starBreakdown.map((item) => (
                <div key={item.star} className="flex items-center justify-between gap-4 text-xs font-bold">
                  {/* Left: Percentage */}
                  <span className="w-10 text-right text-[#64748B] font-mono text-xs">
                    {item.percentage}%
                  </span>

                  {/* Center: Progress Bar Track with colored bar starting from Right */}
                  <div className="flex-1 h-3.5 bg-[#E1E8F0] rounded-full overflow-hidden flex justify-start">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: item.width,
                        backgroundColor: item.barColor,
                      }}
                    ></div>
                  </div>

                  {/* Right: Star Number + Star Icon */}
                  <div className="flex items-center gap-1.5 w-10 justify-end text-[#011222]">
                    <span className="text-sm font-bold">{item.star}</span>
                    <Star className="w-3.5 h-3.5 fill-current text-[#FB8731]" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Small Card: 4.9 Score Card (Rectangle 158 in XD - Span 1) */}
          <div className="bg-white rounded-[25px] p-8 shadow-xs border border-gray-100 flex flex-col items-center justify-center text-center relative overflow-hidden">
            {/* Top-left decorative orange corner */}
            <div
              className="absolute -top-6 -left-6 w-14 h-14 bg-[#FB8731] rotate-45 pointer-events-none"
              aria-hidden="true"
            ></div>

            {/* Bottom-right decorative orange corner */}
            <div
              className="absolute -bottom-6 -right-6 w-14 h-14 bg-[#FB8731] rotate-45 pointer-events-none"
              aria-hidden="true"
            ></div>

            {/* Score Content */}
            <span className="text-6xl font-black text-[#011222] tracking-tight leading-none mb-3">
              {avgRating}
            </span>

            {/* 5 Orange Stars */}
            <div className="flex items-center gap-1 my-2 text-[#FB8731]">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className={`w-5 h-5 ${totalCount > 0 ? 'fill-current' : 'text-gray-300'}`}
                />
              ))}
            </div>

            <span className="text-xs font-bold text-[#777777] mt-1">
              {totalCount > 0 ? `من أصل ${totalCount} تقييم` : 'لا توجد تقييمات بعد'}
            </span>
          </div>
        </section>

        {/* Bottom All Reviews Container (Rectangle 160 in XD) */}
        <section className="bg-white rounded-[25px] shadow-xs border border-gray-100 p-8 space-y-8">
          {/* Section Header */}
          <div className="border-b border-gray-100 pb-4 text-right">
            <h2 className="text-lg font-black text-[#011222]">جميع التقييمات</h2>
          </div>

          {/* Reviews List */}
          <div className="space-y-8">
            {filtered.map((item) => (
              <div key={item.id} className="space-y-3 text-right">
                {/* Author Info Row */}
                <div className="flex items-center justify-between">
                  {/* Left: Date */}
                  <span className="text-xs font-mono text-[#777777]">
                    {item.date}
                  </span>

                  {/* Right: Avatar + Author + Shipment & Rating */}
                  <div className="flex items-center gap-3">
                    <div className="space-y-0.5 text-right">
                      <h3 className="text-sm font-black text-[#011222]">
                        {item.author}
                      </h3>
                      <div className="flex items-center justify-end gap-2 text-xs text-[#777777]">
                        <div className="flex items-center gap-1 text-[#FB8731]">
                          <span className="font-bold">{item.rating}</span>
                          <div className="flex items-center">
                            {[...Array(item.rating)].map((_, idx) => (
                              <Star key={idx} className="w-3 h-3 fill-current" />
                            ))}
                          </div>
                        </div>
                        <span className="font-mono text-[#64748B]">شحنة: {item.shipment}</span>
                      </div>
                    </div>

                    {/* Circular Avatar */}
                    <div className="w-10 h-10 rounded-full bg-[#E2E8F0] flex items-center justify-center text-[#011222] font-black text-sm shrink-0">
                      {item.initial}
                    </div>
                  </div>
                </div>

                {/* Quote Box - Rectangle 172 & 173 in XD (#E1E8F0) */}
                <div className="p-4 rounded-xl bg-[#E1E8F0] text-[#011222] text-xs font-medium leading-relaxed text-right">
                  "{item.comment}"
                </div>
              </div>
            ))}

            {filtered.length === 0 && (
              <div className="text-center py-10 flex flex-col items-center justify-center">
                <div className="w-12 h-12 rounded-2xl bg-[#FFF7ED] text-[#FB8731] flex items-center justify-center mb-3">
                  <Star className="w-6 h-6 fill-current" />
                </div>
                <p className="text-sm font-bold text-[#011222]">لا توجد تقييمات مسجلة بعد</p>
                <p className="text-xs text-gray-500 mt-1 max-w-sm">
                  ستظهر هنا آراء وتقييمات المستوردين فور إتمام أول شحنة وتسليمها بنجاح.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Floating Moving Footer Bar */}
        <DashboardFooterBar />

        {/* Bottom 4 Orange Dots on Left */}
        <div className="w-full pt-3 clearfix" style={{ direction: 'ltr', textAlign: 'left' }} aria-hidden="true">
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
