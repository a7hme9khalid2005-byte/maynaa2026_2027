import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Sidebar from '../../../components/dashboard/Sidebar'
import DashboardFooterBar from '../../../components/common/DashboardFooterBar'
import TruckTrackingMap from '../../../components/dashboard/TruckTrackingMap'
import { useNotifications } from '../../../context/NotificationContext'
import api from '../../../services/api'
import { translateSector } from '../../../utils/formatters'
import {
  Ship,
  Search,
  Bell,
  MapPin,
  Truck,
  LayoutGrid,
  ArrowRight,
  Eye,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Package
} from 'lucide-react'

const SHIPMENT_STATUS_OPTIONS = [
  { value: 'PENDING_PAYMENT', label: 'بانتظار الدفع', progress: 15, progressColor: '#F59E0B', statusBg: '#FFF4E8', statusColor: '#EA580C' },
  { value: 'READY_FOR_PICKUP', label: 'جاهزة للانطلاق', progress: 35, progressColor: '#0284C7', statusBg: '#E0F2FE', statusColor: '#0284C7' },
  { value: 'IN_TRANSIT', label: 'قيد الشحن', progress: 60, progressColor: '#FB8731', statusBg: '#FFF3EA', statusColor: '#FB8731' },
  { value: 'CUSTOMS_HOLD', label: 'في الجمارك', progress: 80, progressColor: '#7C3AED', statusBg: '#F3E8FF', statusColor: '#7C3AED' },
  { value: 'DELAYED', label: 'متأخرة', progress: 60, progressColor: '#DC2626', statusBg: '#FEEAEA', statusColor: '#DC2626' },
  { value: 'DELIVERED', label: 'مكتملة', progress: 100, progressColor: '#009F65', statusBg: '#E6F9F0', statusColor: '#009F65' },
  { value: 'CANCELLED', label: 'ملغاة', progress: 0, progressColor: '#64748B', statusBg: '#F1F5F9', statusColor: '#475569' }
]

function getShipmentStatusConfig(apiStatus) {
  const normalized = String(apiStatus || 'IN_TRANSIT').toUpperCase()
  const lookup = normalized === 'CUSTOMS' ? 'CUSTOMS_HOLD' : normalized
  return (
    SHIPMENT_STATUS_OPTIONS.find((opt) => opt.value === lookup) ||
    SHIPMENT_STATUS_OPTIONS[2]
  )
}

function mapProviderShipment(s) {
  const statusConf = getShipmentStatusConfig(s.status)
  return {
    id: s.trackingNumber || s.id,
    dbId: s.id,
    apiStatus: statusConf.value,
    client: s.importer?.fullName || 'مستورد معتمد',
    importerEmail: s.importer?.email || '',
    importerPhone: s.importer?.phone || '',
    origin: s.originName || s.originCity || 'المصدر',
    destination: s.destName || s.destinationCity || 'الوجهة',
    route: `${s.originName || s.originCity || 'المصدر'} ← ${s.destName || s.destinationCity || 'الوجهة'}`,
    value: s.invoice?.totalAmount ? `$${Number(s.invoice.totalAmount).toLocaleString()}` : '$0',
    invoiceNumber: s.invoice?.invoiceNumber || '',
    paymentStatus: s.invoice?.paymentStatus || 'UNPAID',
    cargoWeight: s.cargoWeight,
    cargoVolume: s.cargoVolume,
    assignedCarrier: s.assignedCarrier || '',
    truckCode: s.truck?.fleetCode || '',
    truckPlate: s.truck?.plateNumber || '',
    progress: statusConf.progress,
    progressColor: statusConf.progressColor,
    status: statusConf.label,
    statusBg: statusConf.statusBg,
    statusColor: statusConf.statusColor,
    type: translateSector(s.sector),
    eta: s.updatedAt ? new Date(s.updatedAt).toLocaleDateString('ar-SA') : new Date(s.createdAt || Date.now()).toLocaleDateString('ar-SA')
  }
}

export default function ShipmentsPage() {
  const { openNotifications, unreadCount } = useNotifications()
  const [searchTerm, setSearchTerm] = useState('')
  const [viewMode, setViewMode] = useState('table') // 'table' | 'map'
  const [selectedShipmentTruck, setSelectedShipmentTruck] = useState('')
  const [dbShipments, setDbShipments] = useState([])
  const [selectedShipment, setSelectedShipment] = useState(null)
  const [nextStatus, setNextStatus] = useState('IN_TRANSIT')
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [toastMessage, setToastMessage] = useState(null)

  const showToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 4000)
  }

  // قراءة الشحنات الحية الخاصة بمزود الخدمة من قاعدة البيانات
  useEffect(() => {
    api.get('/shipments')
      .then((res) => {
        if (Array.isArray(res?.data) && res.data.length > 0) {
          setDbShipments(res.data.map(mapProviderShipment))
        } else {
          setDbShipments([])
        }
      })
      .catch(() => {})
  }, [])

  const handleOpenDetails = (item) => {
    setSelectedShipment(item)
    setNextStatus(item.apiStatus || 'IN_TRANSIT')
  }

  const handleUpdateShipmentStatus = async (e) => {
    e.preventDefault()
    if (!selectedShipment || updatingStatus) return

    const targetId = selectedShipment.dbId || selectedShipment.id
    setUpdatingStatus(true)
    try {
      const res = await api.patch(`/shipments/${encodeURIComponent(targetId)}/status`, {
        status: nextStatus
      })
      const updatedObj = res?.data ? mapProviderShipment(res.data) : (() => {
        const conf = getShipmentStatusConfig(nextStatus)
        return {
          ...selectedShipment,
          apiStatus: conf.value,
          progress: conf.progress,
          progressColor: conf.progressColor,
          status: conf.label,
          statusBg: conf.statusBg,
          statusColor: conf.statusColor,
        }
      })()

      setDbShipments((prev) =>
        prev.map((item) =>
          item.dbId === updatedObj.dbId || item.id === updatedObj.id ? updatedObj : item
        )
      )
      setSelectedShipment(updatedObj)
      showToast(`تم تحديث حالة الشحنة ${updatedObj.id} إلى "${updatedObj.status}" بنجاح`)
    } catch (err) {
      showToast(err?.data?.message || err?.message || 'تعذر تحديث حالة الشحنة، يرجى المحاولة لاحقاً')
    } finally {
      setUpdatingStatus(false)
    }
  }

  const activeShipments = dbShipments
  const inProgressCount = activeShipments.filter((s) => s.status !== 'مكتملة' && s.status !== 'مُسلمة').length

  const filtered = activeShipments.filter((item) =>
    item.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.client.includes(searchTerm) ||
    item.route.includes(searchTerm)
  )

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
      <Sidebar activePath="/dashboard/shipments" />

      {/* Main Content Area */}
      <main className="flex-1 mr-0 lg:mr-[270px] xl:mr-[320px] p-4 sm:p-8 space-y-6 relative z-10 min-w-0">
        {/* Top White Header Bar - Rectangle 174 in XD */}
        <header className="bg-white rounded-2xl pl-6 pr-16 lg:pr-8 lg:pl-8 pt-14 pb-5 lg:pt-8 lg:pb-6 shadow-xs border border-gray-100 flex flex-wrap items-center justify-between gap-4">
          {/* Right: Title & Subtitle + Orange Ship Icon */}
          <div className="flex items-center gap-4 text-right">
            <div className="w-10 h-10 rounded-xl bg-[#FB8731]/15 border border-[#FB8731]/30 flex items-center justify-center text-[#FB8731] shrink-0">
              <Ship className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-[#011222] tracking-tight">شحناتي</h1>
              <p className="text-xs text-[#64748B] font-medium mt-0.5">تتبع وإدارة جميع الشحنات الحالية</p>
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

        {toastMessage && (
          <div className="bg-[#011222] text-white px-5 py-3 rounded-2xl flex items-center justify-between text-xs font-bold shadow-xl border border-[#FB8731]/40 animate-fade-in">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#FB8731]" />
              <span>{toastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="إغلاق التنبيه"
              className="text-white/60 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Big White Container - Rectangle 72 in XD */}
        <section className="bg-white rounded-[25px] shadow-xs border border-gray-100 p-8 space-y-6">
          {/* Subheader: شحناتي النشطة + View Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-100">
            <div className="flex items-center gap-3 text-right">
              <div className="w-10 h-10 rounded-xl bg-[#FB8731]/15 border border-[#FB8731]/30 flex items-center justify-center text-[#FB8731] shrink-0">
                {viewMode === 'map' ? <Truck className="w-5 h-5" /> : <Ship className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="text-xl font-black text-[#011222]">
                  {viewMode === 'map' ? 'خريطة التتبع الميداني لأسطول الشاحنات (GPS)' : 'شحناتي النشطة'}
                </h2>
                <p className="text-xs text-[#64748B] font-medium mt-0.5">
                  {viewMode === 'map'
                    ? 'مراقبة حركة الشاحنات، السرعة، حرارة المقطورات وخطوط السير مباشرة'
                    : `${activeShipments.length} شحنات - ${inProgressCount} قيد التنفيذ`}
                </p>
              </div>
            </div>

            {/* View Mode Switcher */}
            <div className="bg-[#F0F3F8] p-1.5 rounded-2xl flex items-center gap-1.5 self-start sm:self-auto border border-gray-200/60 shadow-xs">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-[#011222] shadow-xs'
                    : 'text-[#64748B] hover:text-[#011222]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>عرض الجدول</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer ${
                  viewMode === 'map'
                    ? 'bg-[#FB8731] text-white shadow-md'
                    : 'text-[#64748B] hover:text-[#011222]'
                }`}
              >
                <Truck className="w-4 h-4" />
                <span>خريطة تتبع الشاحنات</span>
                <span className="w-2 h-2 rounded-full bg-[#00E591] animate-pulse" />
              </button>
            </div>
          </div>

          {/* Conditional View: Empty state when no shipments, or Map / Table */}
          {activeShipments.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 shadow-xs flex flex-col items-center justify-center my-4">
              <div className="w-16 h-16 rounded-2xl bg-[#FFF4EB] flex items-center justify-center text-[#FB8731] mb-4 shadow-sm">
                <Ship className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-black text-[#011222]">لا توجد شحنات مسندة حتى الآن</h3>
              <p className="text-xs text-gray-500 mt-1 max-w-md leading-relaxed">
                ابدأ باستعراض طلبات عروض الأسعار (RFQ) المتاحة من المستوردين، وقدم عروضك التنافسية لتبدأ بتنفيذ شحنات جديدة.
              </p>
              <Link
                to="/dashboard/rfq"
                className="mt-5 inline-flex items-center gap-2 bg-[#FB8731] hover:bg-[#e07220] text-white text-xs font-bold px-6 py-2.5 rounded-xl shadow-sm transition-all"
              >
                <span>استعراض طلبات الأسعار (RFQ) المتاحة</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : viewMode === 'map' ? (
            <div className="pt-2">
              <TruckTrackingMap initialSelectedId={selectedShipmentTruck} />
            </div>
          ) : (
            /* Table Container - Rectangle 76 in XD */
            <div className="rounded-2xl border border-gray-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="bg-[#F0F3F8] text-[#011222] font-black text-xs">
                      <th className="py-4 px-6 text-right">رقم الشحنة</th>
                      <th className="py-4 px-6 text-right">المصدر (المستورد)</th>
                      <th className="py-4 px-6 text-right">المسار</th>
                      <th className="py-4 px-6 text-right">القيمة</th>
                      <th className="py-4 px-6 text-right">التقدم</th>
                      <th className="py-4 px-6 text-right">الحالة</th>
                      <th className="py-4 px-6 text-right">ETA</th>
                      <th className="py-4 px-6 text-center">التتبع الميداني</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs font-medium">
                    {filtered.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50/80 transition-colors">
                        {/* رقم الشحنة */}
                        <td className="py-5 px-6">
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(item)}
                            className="font-bold text-[#0284C7] bg-[#E2F3FD] hover:bg-[#BAE6FD] px-3.5 py-1.5 rounded-lg font-mono inline-block transition-colors cursor-pointer"
                            title="عرض تفاصيل الشحنة وتحديث الحالة"
                          >
                            {item.id}
                          </button>
                        </td>

                        {/* المصدر (المستورد) */}
                        <td className="py-5 px-6 font-bold text-[#011222]">
                          {item.client}
                        </td>

                        {/* المسار */}
                        <td className="py-5 px-6 text-[#64748B]">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#94A3B8]" />
                            <span>{item.route}</span>
                          </div>
                        </td>

                        {/* القيمة (Green) */}
                        <td className="py-5 px-6 font-black text-[#009F65] text-sm font-mono">
                          {item.value}
                        </td>

                        {/* التقدم (Bar with percentage) */}
                        <td className="py-5 px-6 min-w-[140px]">
                          <div className="space-y-1.5">
                            <div className="w-28 h-2 bg-[#DFE8F3] rounded-full overflow-hidden flex justify-start">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${item.progress}%`,
                                  backgroundColor: item.progressColor,
                                }}
                              ></div>
                            </div>
                            <span className="text-[11px] font-bold text-[#64748B] block font-mono">
                              {item.progress}%
                            </span>
                          </div>
                        </td>

                        {/* الحالة */}
                        <td className="py-5 px-6">
                          <span
                            className="inline-flex items-center px-4 py-1.5 rounded-lg text-xs font-bold"
                            style={{
                              backgroundColor: item.statusBg,
                              color: item.statusColor,
                            }}
                          >
                            {item.status}
                          </span>
                        </td>

                        {/* ETA */}
                        <td className="py-5 px-6 font-mono text-[#64748B]">
                          {item.eta}
                        </td>

                        {/* Action: Shipment Details & GPS Truck Tracking */}
                        <td className="py-5 px-6 text-center">
                          <div className="inline-flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenDetails(item)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#0284C7] text-[#0284C7] hover:text-white border border-[#0284C7]/30 font-bold text-xs transition-all cursor-pointer shadow-2xs"
                              title="عرض تفاصيل الشحنة وتحديث حالتها"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>التفاصيل</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedShipmentTruck(item.id)
                                setViewMode('map')
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF7ED] hover:bg-[#FB8731] text-[#FB8731] hover:text-white border border-[#FB8731]/30 font-bold text-xs transition-all cursor-pointer shadow-2xs hover:shadow-sm active:scale-95"
                              title="عرض تتبع شاحنة هذه الشحنة على خريطة الـ GPS المباشرة"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              <span>تتبع الشاحنة</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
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

      {/* Shipment Details & Status Update Modal */}
      {selectedShipment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تفاصيل الشحنة وتحديث الحالة"
          className="fixed inset-0 z-50 bg-[#011222]/60 backdrop-blur-xs flex items-center justify-center p-4 font-almarai animate-fade-in"
          dir="rtl"
          onClick={() => setSelectedShipment(null)}
        >
          <div
            className="bg-white rounded-[26px] max-w-xl w-full p-6 sm:p-7 shadow-2xl space-y-5 text-right relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#0284C7] flex items-center justify-center">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#011222]">تفاصيل الشحنة {selectedShipment.id}</h3>
                  <p className="text-xs text-[#64748B] font-medium">{selectedShipment.type} • {selectedShipment.route}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedShipment(null)}
                aria-label="إغلاق النافذة"
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F8FAFC] p-4 rounded-2xl border border-gray-100">
              <div>
                <span className="text-[#64748B] block">المستورد / العميل</span>
                <span className="font-bold text-[#011222]">{selectedShipment.client}</span>
              </div>
              <div>
                <span className="text-[#64748B] block">القيمة الإجمالية</span>
                <span className="font-black text-[#009F65] font-mono">{selectedShipment.value}</span>
              </div>
              <div>
                <span className="text-[#64748B] block">رقم الفاتورة</span>
                <span className="font-bold text-[#011222] font-mono">{selectedShipment.invoiceNumber || 'غير صادرة'}</span>
              </div>
              <div>
                <span className="text-[#64748B] block">الشاحنة / الناقل</span>
                <span className="font-bold text-[#011222]">
                  {selectedShipment.truckCode
                    ? `${selectedShipment.truckCode}${selectedShipment.truckPlate ? ` (${selectedShipment.truckPlate})` : ''}`
                    : selectedShipment.assignedCarrier || 'غير محدد'}
                </span>
              </div>
              {selectedShipment.cargoWeight && (
                <div>
                  <span className="text-[#64748B] block">الوزن</span>
                  <span className="font-bold text-[#011222] font-mono">{selectedShipment.cargoWeight} كغ</span>
                </div>
              )}
              <div>
                <span className="text-[#64748B] block">الحالة الحالية</span>
                <span
                  className="inline-flex items-center px-3 py-1 rounded-lg text-[11px] font-bold mt-1"
                  style={{ backgroundColor: selectedShipment.statusBg, color: selectedShipment.statusColor }}
                >
                  {selectedShipment.status} ({selectedShipment.progress}%)
                </span>
              </div>
            </div>

            <form onSubmit={handleUpdateShipmentStatus} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#011222] mb-1.5">
                  تحديث حالة التنفيذ والتوصيل
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-xs font-bold text-[#011222] focus:outline-none focus:ring-2 focus:ring-[#FB8731]"
                >
                  {SHIPMENT_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setSelectedShipment(null)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  إغلاق
                </button>
                <button
                  type="submit"
                  disabled={updatingStatus}
                  className="px-5 py-2.5 rounded-xl bg-[#009F65] hover:bg-[#008755] text-white text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {updatingStatus ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>{updatingStatus ? 'جاري التحديث...' : 'حفظ وتحديث الحالة'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
