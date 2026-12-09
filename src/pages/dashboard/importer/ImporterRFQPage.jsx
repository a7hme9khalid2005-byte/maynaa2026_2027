import { useState, useEffect } from 'react'
import ImporterSidebar from '../../../components/dashboard/ImporterSidebar'
import DashboardFooterBar from '../../../components/common/DashboardFooterBar'
import { useNotifications } from '../../../context/NotificationContext'
import api from '../../../services/api'
import { translateSector, formatArabicCount } from '../../../utils/formatters'
import {
  FileText,
  Search,
  Bell,
  Star,
  Clock,
  Plus,
  Check,
  X
} from 'lucide-react'

export default function ImporterRFQPage() {
  const { openNotifications } = useNotifications()

  const [activeTab, setActiveTab] = useState('الكل')
  const [rfqList, setRfqList] = useState([])
  const [selectedRfqId, setSelectedRfqId] = useState(null)

  // قراءة طلبات عروض الأسعار الحية من قاعدة البيانات
  useEffect(() => {
    const fetchRfqs = async () => {
      try {
        const res = await api.get('/rfq/my').catch(() => null)
        if (Array.isArray(res?.data) && res.data.length > 0) {
          const mapped = res.data.map((r) => ({
            id: r.rfqNumber || `RFQ-${r.id.slice(0, 8)}`,
            dbId: r.id,
            title: r.cargoDetails || `طلب شحن ${translateSector(r.sector)}`,
            type: translateSector(r.sector),
            bidsCount: formatArabicCount((r.quotes || []).length || r._count?.quotes || 0, {
              zero: '0 عروض',
              one: 'عرض واحد',
              two: 'عرضان',
              few: 'عروض',
              many: 'عرضاً',
            }),
            route: `${r.originCity || 'المصدر'} ← ${r.destinationCity || 'الوجهة'}`,
            origin: r.originCity || 'غير محدد',
            destination: r.destinationCity || 'غير محدد',
            weight: r.weightKg ? `${Number(r.weightKg).toLocaleString()} كغ` : 'غير محدد',
            budget: r.budgetMax ? `$${Number(r.budgetMax).toLocaleString()}` : 'غير محددة',
            deadline: r.deadlineDate ? new Date(r.deadlineDate).toISOString().slice(0, 10) : 'غير محدد',
            date: new Date(r.createdAt || Date.now()).toLocaleDateString('ar-SA'),
            status: r.status === 'OPEN' ? 'مفتوح' : r.status === 'AWARDED' ? 'مكتمل' : 'قيد المراجعة',
            statusType: r.status === 'OPEN' ? 'open' : r.status === 'AWARDED' ? 'completed' : 'pending',
            statusBg: r.status === 'OPEN' ? '#EBF5FE' : '#E8FAF0',
            statusColor: r.status === 'OPEN' ? '#0284C7' : '#009F65',
            bids: (r.quotes || []).map((q) => {
              const reviewCount = Number(q.provider?.reviewCount || 0)
              const hasRealRating = reviewCount > 0 && q.provider?.rating !== null && q.provider?.rating !== undefined
              const numericRating = hasRealRating ? Number(q.provider.rating) : 0
              return {
                id: q.id,
                quoteId: q.id,
                provider: q.provider?.fullName || q.provider?.companyProfile?.companyNameAr || 'مزود خدمة معتمد',
                providerInitials: (q.provider?.fullName || 'م').slice(0, 1),
                providerCode: 'PRV',
                hasRating: hasRealRating,
                reviewCount,
                rating: hasRealRating ? numericRating.toFixed(1) : null,
                stars: hasRealRating ? Math.min(5, Math.max(1, Math.round(numericRating))) : 0,
                price: `$${Number(q.price || 0).toLocaleString()}`,
                days: `${q.transitDays} يوم`,
                status: q.isAccepted ? 'مقبول' : q.isRejected ? 'مرفوض' : 'قيد الانتظار',
                note: q.notes || 'عرض سعر مقدم من مزود الخدمة'
              }
            })
          }))
          setRfqList(mapped)
          setSelectedRfqId((prev) => prev || mapped[0].id)
        } else {
          setRfqList([])
          setSelectedRfqId(null)
        }
      } catch (err) {
        console.warn('Fetch RFQ error:', err.message)
        setRfqList([])
        setSelectedRfqId(null)
      }
    }

    fetchRfqs()
  }, [])
  const [searchTerm, setSearchTerm] = useState('')
  const [actionNotice, setActionNotice] = useState(null)
  const [showNewModal, setShowNewModal] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newSector, setNewSector] = useState('SEA_FREIGHT')
  const [newOrigin, setNewOrigin] = useState('')
  const [newDest, setNewDest] = useState('')
  const [newWeight, setNewWeight] = useState('')
  const [newBudget, setNewBudget] = useState('')
  const [newDeadline, setNewDeadline] = useState('')

  // Filter list
  const filteredRfqs = rfqList.filter((item) => {
    const matchesSearch =
      item.title.includes(searchTerm) ||
      item.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.route.includes(searchTerm)

    if (!matchesSearch) return false

    if (activeTab === 'الكل') return true
    if (activeTab === 'مفتوح') return item.status === 'مفتوح'
    if (activeTab === 'قيد المراجعة') return item.status === 'قيد المراجعة'
    if (activeTab === 'مكتمل') return item.status === 'مكتمل'
    return true
  })

  const selectedRfq = rfqList.find((r) => r.id === selectedRfqId) || rfqList[0] || null

  const handleAcceptBid = async (bid) => {
    try {
      if (bid.id) {
        await api.post(`/rfq/quote/${bid.id}/accept`)
      }

      setRfqList((prevRfqs) =>
        prevRfqs.map((rfq) => {
          if (rfq.id === selectedRfq.id) {
            return {
              ...rfq,
              status: 'مكتمل',
              statusBg: '#E6F9F0',
              statusColor: '#009F65',
              bids: rfq.bids ? rfq.bids.map((b) =>
                b.provider === bid.provider ? { ...b, status: 'مقبول' } : b
              ) : []
            }
          }
          return rfq
        })
      )

      setActionNotice({
        type: 'accepted',
        title: `تم قبول عرض "${bid.provider}" بنجاح!`,
        subtitle: `لطلب: "${selectedRfq.title}" (${selectedRfq.id}) • بقيمة ${bid.price} وتم تحويله لشحنة فعلية!`,
        rfqTitle: selectedRfq.title
      })
    } catch (err) {
      setActionNotice({
        type: 'rejected',
        title: 'تعذر اعتماد العرض',
        subtitle: err?.message || 'حدث خطأ أثناء اعتماد العرض على الخادم، يرجى المحاولة لاحقاً.',
        rfqTitle: selectedRfq?.title || ''
      })
    }
    setTimeout(() => setActionNotice(null), 5000)
  }

  const handleRejectBid = async (bid) => {
    const targetBidId = bid.quoteId || bid.id
    if (!targetBidId) return

    try {
      await api.post(`/rfq/quote/${targetBidId}/reject`)

      setRfqList((prevRfqs) =>
        prevRfqs.map((rfq) => {
          if (rfq.id === selectedRfq.id) {
            return {
              ...rfq,
              bids: rfq.bids
                ? rfq.bids.map((b) =>
                    b.id === bid.id || b.quoteId === targetBidId ? { ...b, status: 'مرفوض' } : b
                  )
                : []
            }
          }
          return rfq
        })
      )

      setActionNotice({
        type: 'rejected',
        title: `تم رفض عرض "${bid.provider}"`,
        subtitle: `لطلب: "${selectedRfq.title}" (${selectedRfq.id})`,
        rfqTitle: selectedRfq.title
      })
    } catch (err) {
      setActionNotice({
        type: 'rejected',
        title: 'تعذر رفض العرض',
        subtitle: err?.data?.message || err?.message || 'حدث خطأ أثناء رفض العرض على الخادم، يرجى المحاولة لاحقاً.',
        rfqTitle: selectedRfq?.title || ''
      })
    }
    setTimeout(() => setActionNotice(null), 5000)
  }

  const handleCreateRfq = async (e) => {
    e.preventDefault()
    if (!newTitle.trim() || !newOrigin.trim() || !newDest.trim()) return

    const parsedWeight = newWeight !== '' ? Number(newWeight) : undefined
    const parsedBudget = newBudget !== '' ? Number(newBudget) : undefined

    try {
      const res = await api.post('/rfq', {
        sector: newSector,
        originCity: newOrigin.trim(),
        destinationCity: newDest.trim(),
        cargoDetails: newTitle.trim(),
        weightKg: Number.isFinite(parsedWeight) && parsedWeight > 0 ? parsedWeight : undefined,
        budgetMax: Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : undefined,
        deadlineDate: newDeadline || undefined
      })

      const created = res?.data || {}
      const createdId = created.rfqNumber || `RFQ-2026-${Date.now().toString().slice(-4)}`
      const dbId = created.id || null

      const newRfq = {
        id: createdId,
        dbId,
        title: newTitle.trim(),
        type: translateSector(newSector),
        bidsCount: '0 عروض',
        route: `${newOrigin.trim()} ← ${newDest.trim()}`,
        origin: newOrigin.trim(),
        destination: newDest.trim(),
        weight: Number.isFinite(parsedWeight) && parsedWeight > 0 ? `${parsedWeight.toLocaleString()} كغ` : 'غير محدد',
        budget: Number.isFinite(parsedBudget) && parsedBudget > 0 ? `$${parsedBudget.toLocaleString()}` : 'غير محددة',
        deadline: newDeadline || 'غير محدد',
        date: new Date().toLocaleDateString('ar-SA'),
        status: 'مفتوح',
        statusType: 'open',
        statusBg: '#EBF5FE',
        statusColor: '#0284C7',
        bids: []
      }
      const updatedList = [newRfq, ...rfqList]
      setRfqList(updatedList)
      setSelectedRfqId(newRfq.id)
      setShowNewModal(false)
      setNewTitle('')
      setNewSector('SEA_FREIGHT')
      setNewOrigin('')
      setNewDest('')
      setNewWeight('')
      setNewBudget('')
      setNewDeadline('')
      setActionNotice({
        type: 'accepted',
        title: 'تم نشر طلب عرض السعر بنجاح في قاعدة البيانات!',
        subtitle: `طلبك "${newRfq.title}" مسجل ومتاح الآن لمزودي الخدمة لتقديم عروضهم.`
      })
    } catch (err) {
      setActionNotice({
        type: 'rejected',
        title: 'تعذر نشر طلب التسعير',
        subtitle: err?.data?.message || err?.message || 'حدث خطأ أثناء إرسال الطلب للخادم، يرجى المحاولة مرة أخرى.'
      })
    }
    setTimeout(() => setActionNotice(null), 5000)
  }

  return (
    <div className="flex min-h-screen bg-[#F0F3F8] relative overflow-hidden font-almarai" dir="rtl">
      {/* Decorative Orange Disc at Top-Left Corner (Matching XD) */}
      <div
        className="hidden lg:block absolute -top-14 -left-14 w-32 h-32 rounded-full bg-[#FB8731] pointer-events-none z-20"
        aria-hidden="true"
      ></div>

      {/* Importer Sidebar matching XD */}
      <ImporterSidebar activePath="/importer/rfq" />

      {/* Main Content Area */}
      <main className="flex-1 mr-0 lg:mr-[270px] xl:mr-[320px] p-4 sm:p-8 space-y-6 relative z-10 min-w-0">
        {/* Top Header Bar: Title on Right, Search & Bell on Left */}
        <header className="bg-white rounded-2xl pl-6 pr-16 lg:pr-8 lg:pl-8 pt-14 pb-4 lg:pt-8 lg:pb-5 border border-gray-100 shadow-xs flex flex-wrap items-center justify-between gap-4">
          {/* Right: Title & Subtitle + Orange Document Icon */}
          <div className="flex items-center gap-3 text-right">
            <div className="w-10 h-10 rounded-xl border border-[#FB8731]/30 bg-[#FFF7ED] flex items-center justify-center text-[#FB8731]">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-black text-[#011222]">طلبات عروض الأسعار (RFQ)</h1>
              <p className="text-[11px] text-gray-400 font-medium">أرسل طلباتك واستقبل عروض مزودي الخدمة</p>
            </div>
          </div>

          {/* Left: Search input & Notifications bell */}
          <div className="flex items-center gap-3">
            <div className="relative">
              <input
                type="text"
                placeholder="...ابحث"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-56 bg-white border border-gray-200 rounded-xl px-4 py-2 text-xs text-right pr-9 focus:outline-none focus:border-[#FB8731]"
              />
              <Search className="w-4 h-4 text-gray-400 absolute right-3 top-2.5" />
            </div>

            <button
              onClick={openNotifications}
              title="الإشعارات"
              className="w-10 h-10 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200/60 flex items-center justify-center text-gray-500 relative transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span className="w-2 h-2 rounded-full bg-[#FB8731] absolute top-2.5 right-2.5 ring-2 ring-white"></span>
            </button>
          </div>
        </header>

        {/* Action Notice Toast */}
        {actionNotice && (
          <div
            className={`rounded-2xl p-4 sm:p-5 flex items-center justify-between text-white shadow-xl border animate-fade-in transition-all ${
              actionNotice.type === 'accepted'
                ? 'bg-[#011222] border-[#009F65]/50 shadow-green-950/20'
                : 'bg-[#011222] border-[#FB8731]/50 shadow-orange-950/20'
            }`}
          >
            <div className="flex items-center gap-3.5 text-right">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-md ${
                  actionNotice.type === 'accepted'
                    ? 'bg-[#009F65] text-white shadow-green-500/25'
                    : 'bg-[#FB8731] text-white shadow-orange-500/25'
                }`}
              >
                {actionNotice.type === 'accepted' ? (
                  <Check className="w-6 h-6 stroke-[3]" />
                ) : (
                  <X className="w-6 h-6 stroke-[3]" />
                )}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                      actionNotice.type === 'accepted'
                        ? 'bg-[#009F65]/20 text-[#009F65] border border-[#009F65]/40'
                        : 'bg-[#FB8731]/20 text-[#FB8731] border border-[#FB8731]/40'
                    }`}
                  >
                    {actionNotice.type === 'accepted' ? 'إشعار قبول العرض' : 'إشعار رفض العرض'}
                  </span>
                  <h4 className="text-sm font-black text-white">{actionNotice.title}</h4>
                </div>
                <p className="text-xs text-white/80 font-medium mt-1">
                  {actionNotice.subtitle}
                </p>
              </div>
            </div>

            <button
              onClick={() => setActionNotice(null)}
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition-colors cursor-pointer mr-3 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Sub-header / Filters & Add Button Row: Title on Right, Tabs Center, Button on Left */}
        <section className="flex flex-col md:flex-row items-center justify-between gap-4 pt-1">
          {/* Right: Section Title & Active RFQ Count */}
          <div className="text-right">
            <h2 className="text-xl lg:text-2xl font-black text-[#011222]">طلبات عروض الأسعار (RFQ)</h2>
            <span className="text-xs text-gray-400 font-bold block mt-0.5">
              {formatArabicCount(filteredRfqs.filter((r) => r.status !== 'مكتمل').length, {
                zero: '0 طلبات نشطة',
                one: '1 طلب نشط',
                two: 'طلبان نشطان',
                few: 'طلبات نشطة',
                many: 'طلباً نشطاً',
              })}
            </span>
          </div>

          {/* Center: Filter Tabs Pill */}
          <div className="bg-white border border-gray-200/80 rounded-full p-1 flex items-center shadow-xs">
            {['الكل', 'مفتوح', 'قيد المراجعة', 'مكتمل'].map((tab) => {
              const isActive = activeTab === tab
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-5 py-1.5 rounded-full text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-[#FB8731] text-white shadow-xs'
                      : 'text-gray-500 hover:text-[#011222]'
                  }`}
                >
                  {tab}
                </button>
              )
            })}
          </div>

          {/* Left: + طلب جديد Button */}
          <button
            onClick={() => setShowNewModal(true)}
            className="w-full md:w-auto bg-[#FB8731] hover:bg-[#E06F1B] text-white font-bold text-sm px-7 py-2.5 rounded-2xl shadow-sm transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>طلب جديد</span>
            <Plus className="w-4 h-4 stroke-[3]" />
          </button>
        </section>

        {/* Content: Empty State when no RFQs exist, or 2-column view when RFQs exist */}
        {filteredRfqs.length === 0 ? (
          <div className="bg-white rounded-[24px] p-12 text-center border border-gray-100 shadow-xs flex flex-col items-center justify-center my-6">
            <div className="w-16 h-16 rounded-2xl bg-[#FFF4EB] flex items-center justify-center text-[#FB8731] mb-4 shadow-sm">
              <FileText className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-black text-[#011222]">لا توجد طلبات عروض أسعار حتى الآن</h3>
            <p className="text-xs text-gray-500 mt-1 max-w-md leading-relaxed">
              ابدأ بإنشاء أول طلب تسعير لبضاعتك أو شحنتك، وستصلك عروض أسعار تفصيلية من أفضل شركات ومزودي خدمات الشحن المعتمدين في المنصة.
            </p>
            <button
              onClick={() => setShowNewModal(true)}
              className="mt-5 inline-flex items-center gap-2 bg-[#FB8731] hover:bg-[#e07220] text-white text-xs font-bold px-6 py-2.5 rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>إنشاء طلب تسعير (RFQ) الآن</span>
            </button>
          </div>
        ) : (
          /* Two Columns Grid matching screenshot */
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (Col 1-7): Selected RFQ Specs & Incoming Offers */}
          <div className="lg:col-span-7 space-y-6">
            {selectedRfq && (
              <>
                {/* Top Box: Selected RFQ Specs (شحن معدات بناء ثقيلة) */}
                <div className="bg-white rounded-[24px] p-6 border border-gray-100 shadow-xs text-right">
                  <h3 className="text-base lg:text-lg font-black text-[#011222] mb-5">
                    {selectedRfq.title}
                  </h3>

                  {/* 6 Spec Tiles (3 columns x 2 rows) matching screenshot */}
                  <div className="grid grid-cols-3 gap-3.5">
                    {/* Row 1, Right: المنشأ */}
                    <div className="bg-[#F8FAFC] rounded-2xl p-4 text-center flex flex-col justify-center items-center min-h-[90px]">
                      <span className="text-[11px] text-gray-400 font-bold block mb-1">المنشأ</span>
                      <span className="text-xs font-bold text-[#011222] block">{selectedRfq.origin}</span>
                    </div>

                    {/* Row 1, Middle: الوجهة */}
                    <div className="bg-[#F8FAFC] rounded-2xl p-4 text-center flex flex-col justify-center items-center min-h-[90px]">
                      <span className="text-[11px] text-gray-400 font-bold block mb-1">الوجهة</span>
                      <span className="text-xs font-bold text-[#011222] block">{selectedRfq.destination}</span>
                    </div>

                    {/* Row 1, Left: النوع */}
                    <div className="bg-[#F8FAFC] rounded-2xl p-4 text-center flex flex-col justify-center items-center min-h-[90px]">
                      <span className="text-[11px] text-gray-400 font-bold block mb-1">النوع</span>
                      <span className="text-xs font-bold text-[#011222] block">{selectedRfq.type}</span>
                    </div>

                    {/* Row 2, Right: الوزن */}
                    <div className="bg-[#F8FAFC] rounded-2xl p-4 text-center flex flex-col justify-center items-center min-h-[90px]">
                      <span className="text-[11px] text-gray-400 font-bold block mb-1">الوزن</span>
                      <span className="text-xs font-bold text-[#011222] block">{selectedRfq.weight}</span>
                    </div>

                    {/* Row 2, Middle: الميزانية */}
                    <div className="bg-[#F8FAFC] rounded-2xl p-4 text-center flex flex-col justify-center items-center min-h-[90px]">
                      <span className="text-[11px] text-gray-400 font-bold block mb-1">الميزانية</span>
                      <span className="text-xs font-bold text-[#011222] block font-sans">{selectedRfq.budget}</span>
                    </div>

                    {/* Row 2, Left: الموعد */}
                    <div className="bg-[#F8FAFC] rounded-2xl p-4 text-center flex flex-col justify-center items-center min-h-[90px]">
                      <span className="text-[11px] text-gray-400 font-bold block mb-1">الموعد</span>
                      <span className="text-xs font-bold text-[#011222] block font-sans whitespace-nowrap">{selectedRfq.deadline}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom Box: العروض الواردة (Incoming Offers) matching screenshot */}
                <div className="bg-white rounded-[24px] p-6 border border-gray-100 shadow-xs text-right">
                  <h3 className="text-base lg:text-lg font-black text-[#011222] mb-4">
                    العروض الواردة
                  </h3>

                  {selectedRfq.bids && selectedRfq.bids.length > 0 ? (
                    selectedRfq.bids.map((bid, index) => (
                      <div key={index} className="space-y-4">
                        {/* Offer Header Row: Price/Badge on Left, Provider/Rating/Avatar on Right */}
                        <div className="flex items-center justify-between">
                          {/* Left: Price and Waiting Badge */}
                          <div className="text-left">
                            <span className="text-2xl font-black text-[#011222] block leading-tight font-sans">
                              {bid.price}
                            </span>
                            <span
                              className={`px-3 py-0.5 rounded-full text-[11px] font-bold inline-block mt-1 whitespace-nowrap ${
                                bid.status === 'مقبول'
                                  ? 'bg-[#E6F9F0] text-[#009F65]'
                                  : bid.status === 'مرفوض'
                                  ? 'bg-[#FEECEC] text-[#EF4444]'
                                  : 'bg-[#FFF3EA] text-[#FB8731]'
                              }`}
                            >
                              {bid.status}
                            </span>
                          </div>

                          {/* Right: Provider details & Avatar */}
                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <span className="text-xs font-black text-[#011222] block">
                                {bid.provider}
                              </span>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-[11px] text-gray-400 flex items-center gap-1 font-sans">
                                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                                  <span>{bid.days}</span>
                                </span>
                                {bid.hasRating ? (
                                  <div className="flex items-center gap-1">
                                    <span className="text-[11px] font-black text-gray-700">{bid.rating}</span>
                                    <div className="flex text-[#FBBF24]">
                                      {[...Array(bid.stars)].map((_, s) => (
                                        <Star key={s} className="w-3 h-3 fill-current" />
                                      ))}
                                    </div>
                                    <span className="text-[10px] text-gray-400">({bid.reviewCount})</span>
                                  </div>
                                ) : (
                                  <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                                    بدون تقييمات بعد
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Avatar Letter Box */}
                            <div className="w-11 h-11 rounded-2xl bg-gray-100 border border-gray-200/70 flex items-center justify-center text-gray-700 font-black text-sm shrink-0">
                              {bid.providerInitials}
                            </div>
                          </div>
                        </div>

                        {/* Note Strip matching screenshot */}
                        <div className="bg-[#F0F7FD] text-gray-500 text-xs py-2 px-4 rounded-xl text-right">
                          {bid.note}
                        </div>

                        {/* Action Buttons: قبول & رفض العرض matching screenshot */}
                        <div className="flex items-center gap-4 pt-2">
                          {bid.status === 'مقبول' ? (
                            <div className="w-full bg-[#E6F9F0] text-[#009F65] border border-[#009F65]/30 rounded-2xl py-3 px-4 flex items-center justify-center gap-2 font-bold text-xs">
                              <Check className="w-4 h-4 stroke-[3]" />
                              <span>تم اعتماد وقبول هذا العرض رسمياً وجاري التنسيق مع المزود</span>
                            </div>
                          ) : bid.status === 'مرفوض' ? (
                            <div className="w-full bg-gray-100 text-gray-500 rounded-2xl py-3 px-4 flex items-center justify-center gap-2 font-bold text-xs">
                              <X className="w-4 h-4" />
                              <span>تم استبعاد ورفض هذا العرض</span>
                            </div>
                          ) : (
                            <>
                              {/* Right Button: قبول (Green) */}
                              <button
                                onClick={() => handleAcceptBid(bid)}
                                className="flex-1 bg-[#009F65] hover:bg-[#008755] text-white font-bold text-sm py-3 px-6 rounded-2xl text-center transition-colors shadow-xs cursor-pointer active:scale-95"
                              >
                                قبول
                              </button>

                              {/* Left Button: رفض العرض (Orange/Red Border) */}
                              <button
                                onClick={() => handleRejectBid(bid)}
                                className="flex-1 bg-white hover:bg-orange-50 border border-[#FB8731]/60 text-[#FB8731] font-bold text-sm py-3 px-6 rounded-2xl text-center transition-colors cursor-pointer active:scale-95"
                              >
                                رفض العرض
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-gray-400 text-xs">
                      لا توجد عروض واردة جديدة لهذا الطلب حالياً.
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right Column (Col 8-12): RFQ Cards List matching screenshot */}
          <div className="lg:col-span-5 space-y-4">
            {filteredRfqs.map((rfq) => {
              const isSelected = rfq.id === selectedRfqId
              return (
                <div
                  key={rfq.id}
                  onClick={() => setSelectedRfqId(rfq.id)}
                  className={`bg-white rounded-[24px] p-5 border transition-all duration-200 cursor-pointer text-right shadow-xs ${
                    isSelected
                      ? 'border-[#FB8731] ring-2 ring-[#FB8731]/20 shadow-md'
                      : 'border-gray-100 hover:border-gray-200'
                  }`}
                >
                  {/* Top Row: Title on Right, Status Badge on Left */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    {/* Left: Status Pill */}
                    <span
                      className="px-3.5 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0"
                      style={{ backgroundColor: rfq.statusBg, color: rfq.statusColor }}
                    >
                      {rfq.status}
                    </span>

                    {/* Right: RFQ Title */}
                    <h4 className="text-sm font-black text-[#011222] truncate max-w-[220px]">
                      {rfq.title}
                    </h4>
                  </div>

                  {/* Middle Row: RFQ Code (Blue), Type, Bids count (Green) */}
                  <div className="flex items-center justify-end gap-3 text-xs mb-3 font-medium">
                    <span className="text-[#009F65] font-bold">{rfq.bidsCount}</span>
                    <span className="text-gray-500">{rfq.type}</span>
                    <span className="text-[#0284C7] font-bold font-sans">{rfq.id}</span>
                  </div>

                  {/* Bottom Row: Date on Left, Route on Right */}
                  <div className="flex items-center justify-between text-xs text-gray-400 pt-2 border-t border-gray-100/70 font-sans">
                    <span>{rfq.date}</span>
                    <span className="text-gray-500 font-almarai">{rfq.route}</span>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
        )}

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

      {/* Modal: طلب عرض سعر جديد */}
      {showNewModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="إنشاء طلب عرض سعر جديد"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
        >
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full text-right shadow-2xl relative animate-scale-up max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              aria-label="إغلاق النافذة"
              onClick={() => setShowNewModal(false)}
              className="absolute left-6 top-6 text-gray-400 hover:text-gray-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-black text-[#011222] mb-1 pl-10">إنشاء طلب عرض سعر جديد (RFQ)</h3>
            <p className="text-xs text-gray-400 mb-6">أدخل تفاصيل شحنتك ليصلك عروض أسعار تنافسية من المزودين</p>

            <form onSubmit={handleCreateRfq} className="space-y-4 text-xs font-bold">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-600 mb-1">عنوان الطلب / نوع البضاعة *</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: شحن معدات هندسية"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#FB8731]"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 mb-1">نوع الشحن (القطاع) *</label>
                  <select
                    value={newSector}
                    onChange={(e) => setNewSector(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#FB8731]"
                  >
                    <option value="SEA_FREIGHT">شحن بحري</option>
                    <option value="LAND_TRANSPORT">نقل بري</option>
                    <option value="AIR_FREIGHT">شحن جوي</option>
                    <option value="CUSTOMS_CLEARANCE">تخليص جمركي</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-600 mb-1">المنشأ (مدينة / ميناء) *</label>
                  <input
                    type="text"
                    required
                    placeholder="هامبورغ - ألمانيا"
                    value={newOrigin}
                    onChange={(e) => setNewOrigin(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#FB8731]"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 mb-1">الوجهة (مدينة / ميناء) *</label>
                  <input
                    type="text"
                    required
                    placeholder="ميناء جبل علي - دبي"
                    value={newDest}
                    onChange={(e) => setNewDest(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#FB8731]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-gray-600 mb-1">الوزن التقديري (كغ)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.1"
                    placeholder="مثال: 15000"
                    value={newWeight}
                    onChange={(e) => setNewWeight(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#FB8731] font-mono text-left"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 mb-1">الميزانية المستهدفة ($ USD)</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    placeholder="مثال: 12000"
                    value={newBudget}
                    onChange={(e) => setNewBudget(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#FB8731] font-mono text-left"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 mb-1">تاريخ التسليم المستهدف</label>
                  <input
                    type="date"
                    value={newDeadline}
                    onChange={(e) => setNewDeadline(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#FB8731] font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-[#FB8731] hover:bg-[#E06F1B] text-white py-3 rounded-xl font-bold transition-colors"
                >
                  نشر الطلب واستقبال العروض
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-5 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
