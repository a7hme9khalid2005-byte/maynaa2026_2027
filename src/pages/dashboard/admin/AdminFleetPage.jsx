import { useState, useRef, useEffect, useCallback } from 'react'
import AdminSidebar from '../../../components/dashboard/AdminSidebar'
import AdminHeader from '../../../components/dashboard/AdminHeader'
import RealFleetMap from '../../../components/dashboard/RealFleetMap'
import api from '../../../services/api'
import {
  Truck,
  ShieldCheck,
  Hourglass,
  AlertTriangle,
  Thermometer,
  MapPin,
  ChevronLeft,
  Bell,
  X,
  Search,
  CheckCircle2,
  Phone,
  Check,
  RefreshCw
} from 'lucide-react'

// Extended Fleet Alerts
export default function AdminFleetPage() {
  const [fleetList, setFleetList] = useState([])
  const [selectedTruck, setSelectedTruck] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all') // 'all' | 'متحركة' | 'بانتظار التفتيش الجمركي' | 'استراحة نظامية' | 'معطلة'
  const [searchTerm, setSearchTerm] = useState('')
  const [alerts, setAlerts] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [toastMessage, setToastMessage] = useState('')
  const mapSectionRef = useRef(null)

  const showToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => {
      setToastMessage('')
    }, 3500)
  }

  // قراءة شاحنات الأسطول والتنبيهات الحية من قاعدة بيانات MongoDB الحية
  const fetchFleetData = useCallback(() => {
    return Promise.all([
      api.get('/fleet/trucks'),
      api.get('/fleet/alerts?includeResolved=true')
    ])
      .then(([trucksRes, alertsRes]) => {
        setLoadError('')
        if (Array.isArray(trucksRes?.data)) {
          const mapped = trucksRes.data.map((t) => {
            const statusText =
              t.status === 'ON_DUTY'
                ? 'متحركة'
                : t.status === 'REST'
                  ? 'استراحة نظامية'
                  : t.status === 'MAINTENANCE'
                    ? 'معطلة'
                    : 'بانتظار التفتيش الجمركي'
            const statusBg =
              t.status === 'ON_DUTY'
                ? '#E8FAF0'
                : t.status === 'REST'
                  ? '#E0F2FE'
                  : t.status === 'MAINTENANCE'
                    ? '#FEE2E2'
                    : '#FFF7ED'
            const statusColor =
              t.status === 'ON_DUTY'
                ? '#009F65'
                : t.status === 'REST'
                  ? '#0284C7'
                  : t.status === 'MAINTENANCE'
                    ? '#DC2626'
                    : '#FB8731'
            const numericSpeed = t.lastSpeed ?? 0
            return {
              id: t.fleetCode || t.id,
              truckId: t.fleetCode || 'TRK-100',
              plateNumber: t.plateNumber || 'غير متاح',
              vehicleModel: t.vehicleModel || '',
              driver: t.driver?.fullName || 'سائق معتمد',
              driverPhone: t.driver?.phone || '',
              city: t.currentCity || 'الرياض',
              route: t.currentCity || 'على المسار',
              status: statusText,
              statusBg,
              statusColor,
              lat: t.lastLatitude || 24.7136,
              lng: t.lastLongitude || 46.6753,
              coords: [t.lastLatitude || 24.7136, t.lastLongitude || 46.6753],
              speedValue: numericSpeed,
              speed: `${numericSpeed} كم/س`,
              temp: t.lastTemperature != null ? `${t.lastTemperature}°C` : '4°C',
              time: t.updatedAt
                ? new Date(t.updatedAt).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
                : 'محدّث الآن',
              hasAlert: t.status === 'MAINTENANCE',
              alertText: t.status === 'MAINTENANCE' ? 'صيانة أو تنبيه طارئ' : ''
            }
          })
          setFleetList(mapped)
          setSelectedTruck(mapped.length > 0 ? mapped[0] : null)
        }

        if (Array.isArray(alertsRes?.data)) {
          const severityLabels = {
            CRITICAL: 'حرجة',
            HIGH: 'عالية',
            MEDIUM: 'متوسطة',
            LOW: 'منخفضة'
          }
          const mappedAlerts = alertsRes.data.map((al) => {
            const diffMins = al.createdAt
              ? Math.max(1, Math.round((Date.now() - new Date(al.createdAt).getTime()) / 60000))
              : null
            const formattedTime = !diffMins
              ? 'الآن'
              : diffMins < 60
                ? `منذ ${diffMins} دقيقة`
                : diffMins < 1440
                  ? `منذ ${Math.round(diffMins / 60)} ساعة`
                  : new Date(al.createdAt).toLocaleDateString('ar-SA')
            const normalizedSeverity = String(al.severity || 'HIGH').toUpperCase()
            const translatedSeverity = severityLabels[normalizedSeverity] || 'عالية'
            return {
              id: al.id,
              truckIdRef: al.truck?.fleetCode || '-',
              type: al.alertType?.toLowerCase().includes('temp') ? 'temp' : 'route',
              typeTitle: al.title || 'تنبيه طوارئ',
              shipment: `شاحنة رقم: ${al.truck?.fleetCode || '-'}`,
              truckNumber: al.truck?.fleetCode || '-',
              location: al.truck?.currentCity || 'غير محدد',
              time: formattedTime,
              rawSeverity: normalizedSeverity,
              severity: normalizedSeverity === 'CRITICAL' ? 'critical' : 'warning',
              severityLabel: al.isResolved ? 'تم الحل' : translatedSeverity,
              originalSeverityLabel: translatedSeverity,
              status: al.isResolved ? 'resolved' : 'active',
              bg: al.isResolved ? '#F0FDF4' : '#FFF1F2',
              border: al.isResolved ? '#BBF7D0' : '#FDA4AF',
              textColor: al.isResolved ? '#16A34A' : '#DC2626',
              driver: al.truck?.driver?.fullName || 'غير مسجل',
              driverPhone: al.truck?.driver?.phone || '',
              description: al.description || 'تنبيه طارئ من نظام المراقبة والتتبع'
            }
          })
          setAlerts(mappedAlerts)
        }
      })
      .catch((err) => {
        setLoadError(
          err?.data?.message || err?.message || 'تعذر تحميل بيانات الأسطول والتنبيهات من قاعدة البيانات'
        )
      })
      .finally(() => {
        setIsLoading(false)
      })
  }, [])

  const handleRetryFleet = () => {
    setIsLoading(true)
    setLoadError('')
    fetchFleetData()
  }

  useEffect(() => {
    fetchFleetData()
  }, [fetchFleetData])

  // Emergency Alerts Management State
  const [showAlertsModal, setShowAlertsModal] = useState(false)
  const [alertsFilter, setAlertsFilter] = useState('all') // 'all' | 'active' | 'route' | 'temp' | 'resolved'
  const [alertsSearch, setAlertsSearch] = useState('')

  const activeAlerts = alerts.filter((a) => a.status === 'active')
  const resolvedAlerts = alerts.filter((a) => a.status === 'resolved')

  const toggleResolveAlert = async (id) => {
    const target = alerts.find((a) => a.id === id)
    if (!target) return

    const isCurrentlyResolved = target.status === 'resolved'
    const endpoint = isCurrentlyResolved
      ? `/fleet/alerts/${id}/reopen`
      : `/fleet/alerts/${id}/resolve`

    try {
      await api.patch(endpoint)
    } catch (err) {
      showToast(err?.message || 'تعذر تحديث حالة التنبيه في قاعدة البيانات')
      return
    }

    setAlerts((prev) =>
      prev.map((a) =>
        a.id === id
          ? isCurrentlyResolved
            ? {
                ...a,
                status: 'active',
                severity: a.rawSeverity === 'CRITICAL' ? 'critical' : 'warning',
                severityLabel: a.originalSeverityLabel || 'عالية',
                bg: '#FFF1F2',
                border: '#FDA4AF',
                textColor: '#DC2626'
              }
            : {
                ...a,
                status: 'resolved',
                severity: 'resolved',
                severityLabel: 'تم الحل',
                bg: '#F0FDF4',
                border: '#BBF7D0',
                textColor: '#16A34A'
              }
          : a
      )
    )
    showToast(
      isCurrentlyResolved
        ? 'تمت إعادة فتح التنبيه وتحديث قاعدة البيانات'
        : 'تم حل التنبيه وحفظه في قاعدة البيانات'
    )
  }

  const markAllAlertsResolved = async () => {
    const activeIds = alerts.filter((a) => a.status === 'active').map((a) => a.id)
    if (activeIds.length === 0) return

    const results = await Promise.allSettled(
      activeIds.map((id) => api.patch(`/fleet/alerts/${id}/resolve`).then(() => id))
    )
    const succeededIds = new Set(
      results.filter((r) => r.status === 'fulfilled').map((r) => r.value)
    )

    if (succeededIds.size === 0) {
      showToast('تعذر حل التنبيهات في قاعدة البيانات، يرجى المحاولة لاحقاً')
      return
    }

    setAlerts((prev) =>
      prev.map((a) =>
        succeededIds.has(a.id)
          ? {
              ...a,
              status: 'resolved',
              severity: 'resolved',
              severityLabel: 'تم الحل',
              bg: '#F0FDF4',
              border: '#BBF7D0',
              textColor: '#16A34A'
            }
          : a
      )
    )

    if (succeededIds.size < activeIds.length) {
      showToast(`تم حل ${succeededIds.size} من أصل ${activeIds.length} تنبيهات`)
    } else {
      showToast('تم حل جميع التنبيهات النشطة بنجاح')
    }
  }

  // Scroll to map and trigger focus on target truck
  const handleViewOnMap = (truckOrId) => {
    const target =
      typeof truckOrId === 'string'
        ? fleetList.find((f) => f.id === truckOrId || f.truckId === truckOrId)
        : truckOrId

    if (target) {
      setSelectedTruck(target)
      setShowAlertsModal(false) // Smoothly close modal so map is visible
      if (mapSectionRef.current) {
        mapSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }
  }

  // Filtered alerts for the modal view
  const modalFilteredAlerts = alerts.filter((alert) => {
    if (alertsFilter === 'active' && alert.status !== 'active') return false
    if (alertsFilter === 'resolved' && alert.status !== 'resolved') return false
    if (alertsFilter === 'route' && alert.type !== 'route') return false
    if (alertsFilter === 'temp' && alert.type !== 'temp') return false

    if (alertsSearch.trim()) {
      const q = alertsSearch.toLowerCase()
      const matchShipment = alert.shipment?.toLowerCase().includes(q)
      const matchTruck = alert.truckNumber?.toLowerCase().includes(q)
      const matchLocation = alert.location?.toLowerCase().includes(q)
      const matchDriver = alert.driver?.toLowerCase().includes(q)
      const matchTitle = alert.typeTitle?.toLowerCase().includes(q)
      const matchDesc = alert.description?.toLowerCase().includes(q)
      return matchShipment || matchTruck || matchLocation || matchDriver || matchTitle || matchDesc
    }

    return true
  })

  // Filter trucks on map and in table
  const visibleTrucks = fleetList.filter((t) => {
    const matchStatus = statusFilter === 'all' || t.status === statusFilter
    const matchSearch = searchTerm === '' || t.id.includes(searchTerm) || t.city.includes(searchTerm) || t.driver.includes(searchTerm)
    return matchStatus && matchSearch
  })

  return (
    <div className="flex min-h-screen bg-[#F4F6FA] relative overflow-hidden font-almarai" dir="rtl">
      {toastMessage && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-[#011222] text-white px-6 py-3 rounded-xl shadow-2xl flex items-center gap-3 border border-[#FB8731]/40 animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-[#009F65]" />
          <span className="font-semibold text-sm">{toastMessage}</span>
        </div>
      )}
      {/* Right Fixed Admin Sidebar */}
      <AdminSidebar activePath="/admin/fleet" />

      {/* Main Content Area */}
      <main className="flex-1 mr-0 lg:mr-[280px] flex flex-col min-h-screen select-none overflow-x-hidden min-w-0">
        
        {/* Top Header Bar pinned edge-to-edge */}
        <AdminHeader searchValue={searchTerm} onSearch={setSearchTerm} />

        {/* Inner Content Area */}
        <div className="p-6 lg:p-8 space-y-6">
          
          {/* Subheader: غرفة القيادة والتحكم بأسطول الشاحنات المباشر */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-right">
            <h1 className="text-xl sm:text-2xl font-black text-[#011222] tracking-tight">
              غرفة القيادة والتحكم بأسطول الشاحنات المباشر
            </h1>
            {loadError && (
              <div className="flex items-center gap-3 bg-rose-50 border border-rose-200 text-rose-700 px-4 py-2 rounded-2xl text-xs font-bold">
                <span>{loadError}</span>
                <button
                  type="button"
                  onClick={handleRetryFleet}
                  className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white px-3 py-1 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>إعادة المحاولة</span>
                </button>
              </div>
            )}
          </div>

          {/* 1. TOP 4 METRIC CARDS ROW with Harmonious Translucent Tinted Backgrounds */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            
            {/* Card 1 (Far Right in RTL): متحركة (Translucent Emerald Green Tint) */}
            <div className="bg-[#ECFDF5]/80 backdrop-blur-xs rounded-3xl p-5 border border-[#A7F3D0]/70 hover:border-[#10B981]/50 shadow-[0_2px_12px_rgba(16,185,129,0.04)] hover:shadow-md transition-all flex items-center justify-between text-right">
              <div>
                <span className="text-xs font-bold text-[#065F46] block mb-1">متحركة</span>
                <div className="text-2xl sm:text-3xl font-black text-[#011222] font-mono leading-none">
                  {fleetList.filter((f) => f.status === 'متحركة').length}
                </div>
                <span className="text-xs font-bold text-[#009F65] font-mono block mt-2">
                  {Math.round((fleetList.filter((f) => f.status === 'متحركة').length / (fleetList.length || 1)) * 100)}%
                </span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#A7F3D0] text-[#009F65] flex items-center justify-center shrink-0 shadow-xs">
                <Truck className="w-6 h-6 stroke-[2]" />
              </div>
            </div>

            {/* Card 2 (2nd from Right): بانتظار التفتيش الجمركي (Translucent Meynaa Orange Tint) */}
            <div className="bg-[#FFF7ED]/80 backdrop-blur-xs rounded-3xl p-5 border border-[#FED7AA]/70 hover:border-[#FB8731]/50 shadow-[0_2px_12px_rgba(251,135,49,0.04)] hover:shadow-md transition-all flex items-center justify-between text-right">
              <div>
                <span className="text-xs font-bold text-[#9A3412] block mb-1">بانتظار التفتيش الجمركي</span>
                <div className="text-2xl sm:text-3xl font-black text-[#011222] font-mono leading-none">
                  {fleetList.filter((f) => f.status === 'بانتظار التفتيش الجمركي').length}
                </div>
                <span className="text-xs font-bold text-[#FB8731] font-mono block mt-2">
                  {Math.round((fleetList.filter((f) => f.status === 'بانتظار التفتيش الجمركي').length / (fleetList.length || 1)) * 100)}%
                </span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#FED7AA] text-[#FB8731] flex items-center justify-center shrink-0 shadow-xs">
                <ShieldCheck className="w-6 h-6 stroke-[2]" />
              </div>
            </div>

            {/* Card 3 (3rd from Right): شاحنات في استراحة نظامية (Translucent Sky Blue Tint) */}
            <div className="bg-[#F0F9FF]/80 backdrop-blur-xs rounded-3xl p-5 border border-[#BAE6FD]/70 hover:border-[#0284C7]/50 shadow-[0_2px_12px_rgba(2,132,199,0.04)] hover:shadow-md transition-all flex items-center justify-between text-right">
              <div>
                <span className="text-xs font-bold text-[#0369A1] block mb-1">شاحنات في استراحة نظامية</span>
                <div className="text-2xl sm:text-3xl font-black text-[#011222] font-mono leading-none">
                  {fleetList.filter((f) => f.status === 'استراحة نظامية').length}
                </div>
                <span className="text-xs font-bold text-[#0284C7] font-mono block mt-2">
                  {Math.round((fleetList.filter((f) => f.status === 'استراحة نظامية').length / (fleetList.length || 1)) * 100)}%
                </span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#BAE6FD] text-[#0284C7] flex items-center justify-center shrink-0 shadow-xs">
                <Hourglass className="w-6 h-6 stroke-[2]" />
              </div>
            </div>

            {/* Card 4 (Far Left in RTL): الشاحنات المعطلة (Translucent Rose Red Tint) */}
            <div className="bg-[#FFF1F2]/80 backdrop-blur-xs rounded-3xl p-5 border border-[#FECDD3]/70 hover:border-[#F43F5E]/50 shadow-[0_2px_12px_rgba(244,63,94,0.04)] hover:shadow-md transition-all flex items-center justify-between text-right">
              <div>
                <span className="text-xs font-bold text-[#9F1239] block mb-1">الشاحنات المعطلة</span>
                <div className="text-2xl sm:text-3xl font-black text-[#011222] font-mono leading-none">
                  {fleetList.filter((f) => f.status === 'معطلة').length}
                </div>
                <span className="text-xs font-bold text-[#DC2626] font-mono block mt-2">
                  {Math.round((fleetList.filter((f) => f.status === 'معطلة').length / (fleetList.length || 1)) * 100)}%
                </span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#FECDD3] text-[#DC2626] flex items-center justify-center shrink-0 shadow-xs">
                <Truck className="w-6 h-6 stroke-[2]" />
              </div>
            </div>
          </section>

          {/* 2. MIDDLE ROW: SATELLITE FLEET MAP ON LEFT + EMERGENCY ALERTS ON RIGHT */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            
            {/* RIGHT COLUMN (in RTL): Emergency Alerts Panel matching screenshot */}
            <div className="lg:col-span-4 bg-white rounded-3xl p-5 border border-gray-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-3.5 text-right">
              
              {/* Header: التنبيهات المباشرة للطوارئ */}
              <div
                onClick={() => setShowAlertsModal(true)}
                className="flex items-center justify-between pb-3 border-b border-gray-100 cursor-pointer group"
                title="فتح مركز التنبيهات الشامل"
              >
                <span className="w-5 h-5 rounded-full bg-[#DC2626] text-white text-[10px] font-black flex items-center justify-center font-mono animate-pulse shadow-xs">
                  {activeAlerts.length}
                </span>

                <div className="flex items-center gap-2">
                  <h3 className="text-xs sm:text-sm font-black text-[#DC2626] group-hover:underline">
                    التنبيهات المباشرة للطوارئ
                  </h3>
                  <Bell className="w-4 h-4 text-[#DC2626]" />
                </div>
              </div>

              {/* Alerts List matching screenshot */}
              <div className="space-y-3">
                {activeAlerts.slice(0, 3).map((alert) => (
                  <div
                    key={alert.id}
                    onClick={() => {
                      const match = fleetList.find((f) => f.id === alert.truckIdRef)
                      if (match) handleViewOnMap(match)
                    }}
                    className="p-3.5 rounded-2xl border transition-all text-xs space-y-1.5 text-right cursor-pointer hover:shadow-md hover:scale-[1.01]"
                    style={{ backgroundColor: alert.bg, borderColor: alert.border }}
                    title="انقر لتحديد موقع الشاحنة ومتابعتها على الخريطة"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-gray-400 font-mono font-medium">
                        {alert.time}
                      </span>
                      <div className="flex items-center gap-1.5 font-black" style={{ color: alert.textColor }}>
                        <span>{alert.typeTitle}</span>
                        {alert.type === 'temp' ? (
                          <Thermometer className="w-4 h-4 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                        )}
                      </div>
                    </div>

                    <div className="font-black text-[#011222] font-mono text-xs">
                      {alert.shipment}
                    </div>

                    <div className="text-[11px] text-gray-600 flex items-center justify-start gap-1 font-medium">
                      <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>{alert.location}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Bottom Link: عرض جميع التنبيهات */}
              <div className="pt-2 text-center border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowAlertsModal(true)}
                  className="text-xs font-bold text-[#0284C7] hover:text-[#011222] inline-flex items-center gap-1.5 transition-colors cursor-pointer group py-1 px-3 rounded-lg hover:bg-sky-50"
                  title="عرض كافة تنبيهات الأسطول وحالات الطوارئ"
                >
                  <ChevronLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
                  <span>عرض جميع التنبيهات ({alerts.length})</span>
                </button>
              </div>
            </div>

            {/* LEFT COLUMN (in RTL): Fleet Satellite Real Interactive GPS Map */}
            <div ref={mapSectionRef} className="lg:col-span-8 bg-white rounded-3xl p-4 sm:p-5 border border-gray-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] relative scroll-mt-24">
              <RealFleetMap
                trucks={fleetList}
                selectedTruckId={selectedTruck?.id}
                onSelectTruck={(truckData) => {
                  if (!truckData?.id) {
                    setSelectedTruck(null)
                    return
                  }
                  const match = fleetList.find((f) => f.id === truckData.id)
                  setSelectedTruck(match || null)
                }}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
              />
            </div>
          </section>

          {/* 3. BOTTOM SECTION: LIVE FLEET TABLE (FULL WIDTH) */}
          <section className="bg-white rounded-3xl p-5 border border-gray-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-4 min-w-0 overflow-hidden">
            
            {/* Table Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 text-right">
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 font-medium">
                  إجمالي الشاحنات في الأسطول:{' '}
                  <strong className="text-[#011222] font-black">{visibleTrucks.length}</strong>
                </span>
                {statusFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className="text-[11px] font-bold text-[#FB8731] hover:underline cursor-pointer"
                  >
                    (إلغاء التصفية)
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <h3 className="text-xs sm:text-sm font-black text-[#011222]">
                  قائمة الشاحنات على الخريطة
                </h3>
                <Truck className="w-4 h-4 text-[#011222]" />
              </div>
            </div>

            {/* Table matching screenshot */}
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-gray-100 text-gray-400 font-bold pb-3">
                      <th className="pb-3 pr-2 text-right">رقم الشاحنة</th>
                      <th className="pb-3 text-center">الحالة</th>
                      <th className="pb-3 text-center">الموقع الحالي</th>
                      <th className="pb-3 text-center font-mono">الوقت</th>
                      <th className="pb-3 text-center">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 font-medium">
                    {visibleTrucks.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-gray-400">
                          <Truck className="w-8 h-8 mx-auto mb-2 opacity-40 text-gray-400" />
                          {loadError ? (
                            <div className="space-y-3">
                              <p className="font-bold text-xs text-rose-600">{loadError}</p>
                              <button
                                type="button"
                                onClick={handleRetryFleet}
                                className="inline-flex items-center gap-1.5 bg-[#011222] hover:bg-[#02203d] text-white px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5 text-[#FB8731]" />
                                <span>إعادة المحاولة</span>
                              </button>
                            </div>
                          ) : (
                            <p className="font-bold text-xs">
                              {isLoading ? 'جاري تحميل الشاحنات من قاعدة البيانات...' : 'لا توجد شاحنات مسجلة في الأسطول حالياً'}
                            </p>
                          )}
                        </td>
                      </tr>
                    ) : (
                      visibleTrucks.map((truck) => {
                      const isSelected = selectedTruck?.id === truck.id

                      return (
                        <tr
                          key={truck.id}
                          onClick={() => handleViewOnMap(truck)}
                          className={`hover:bg-gray-50/70 transition-colors cursor-pointer ${
                            isSelected ? 'bg-[#FFF7ED]/70 font-bold' : ''
                          }`}
                        >
                          {/* رقم الشاحنة */}
                          <td className="py-3.5 pr-2">
                            <div className="flex items-center gap-2 text-[#011222] font-black font-mono">
                              <Truck className="w-4 h-4 text-[#011222]" />
                              <span>{truck.id}</span>
                            </div>
                          </td>

                          {/* الحالة */}
                          <td className="py-3.5 text-center">
                            <span
                              className="px-3.5 py-1 rounded-full text-[11px] font-bold inline-block min-w-[80px]"
                              style={{ backgroundColor: truck.statusBg, color: truck.statusColor }}
                            >
                              {truck.status}
                            </span>
                          </td>

                          {/* الموقع الحالي والسرعة */}
                          <td className="py-3.5 text-center">
                            <div className="flex items-center justify-center gap-2 text-gray-600">
                              <span className="font-bold text-[#0284C7]">{truck.city}</span>
                              <span className="font-mono text-xs">{truck.speed}</span>
                            </div>
                          </td>

                          {/* الوقت */}
                          <td className="py-3.5 text-center font-mono text-gray-500">
                            {truck.time}
                          </td>

                          {/* الإجراءات: عرض على الخريطة */}
                          <td className="py-3.5 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleViewOnMap(truck)
                              }}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shadow-xs ${
                                isSelected
                                  ? 'bg-[#FB8731] text-white ring-2 ring-[#FB8731]/40 shadow-sm'
                                  : 'bg-[#011222] hover:bg-[#02182E] text-white'
                              }`}
                            >
                              <MapPin className="w-3.5 h-3.5" />
                              <span>عرض على الخريطة</span>
                            </button>
                          </td>
                        </tr>
                      )
                    }))}
                  </tbody>
                </table>
              </div>
          </section>
        </div>
      </main>

      {/* 4. MODAL: ALL EMERGENCY ALERTS & LIVE FLEET INCIDENTS */}
      {showAlertsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="سجل كافة تنبيهات الأسطول وحالات الطوارئ"
          className="fixed inset-0 z-50 bg-[#011222]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-fade-in"
          dir="rtl"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAlertsModal(false)
          }}
        >
          <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden text-right">
            
            {/* Modal Header */}
            <div className="p-4 sm:p-6 border-b border-gray-100 flex items-center justify-between gap-4 bg-gray-50/50">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-2xl bg-red-100 text-[#DC2626] flex items-center justify-center shadow-xs shrink-0">
                  <Bell className="w-5 h-5 animate-bounce" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-black text-[#011222]">
                      سجل كافة تنبيهات الأسطول وحالات الطوارئ
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-xs font-mono font-black bg-red-500 text-white">
                      {activeAlerts.length} نشطة
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5 font-medium">
                    متابعة فورية للمسارات، درجات حرارة الحاويات، التفتيش الجمركي، وحالات التوقف الطارئة
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="إغلاق النافذة"
                onClick={() => setShowAlertsModal(false)}
                className="w-9 h-9 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                title="إغلاق النافذة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter Pills & Live Search Bar */}
            <div className="p-4 border-b border-gray-100 bg-white space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                
                {/* Search Input */}
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={alertsSearch}
                    onChange={(e) => setAlertsSearch(e.target.value)}
                    placeholder="ابحث برقم الشاحنة، الشحنة، السائق، الموقع أو وصف التنبيه..."
                    className="w-full pl-4 pr-10 py-2 rounded-xl border border-gray-200 text-xs font-medium focus:outline-none focus:border-[#FB8731] focus:ring-2 focus:ring-[#FB8731]/20 transition-all text-right"
                  />
                  <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  {alertsSearch && (
                    <button
                      type="button"
                      onClick={() => setAlertsSearch('')}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Mark All Resolved Quick Button */}
                {activeAlerts.length > 0 && (
                  <button
                    type="button"
                    onClick={markAllAlertsResolved}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>تأكيد معالجة كافة التنبيهات ({activeAlerts.length})</span>
                  </button>
                )}
              </div>

              {/* Category Filter Pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
                {[
                  { key: 'all', label: `كافة التنبيهات (${alerts.length})` },
                  { key: 'active', label: `النشطة والطارئة (${activeAlerts.length})` },
                  { key: 'route', label: 'المسار والملاحة' },
                  { key: 'temp', label: 'الحرارة والتبريد' },
                  { key: 'resolved', label: `تمت المعالجة (${resolvedAlerts.length})` }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setAlertsFilter(tab.key)}
                    className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer ${
                      alertsFilter === tab.key
                        ? 'bg-[#011222] text-white shadow-xs'
                        : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-3.5 max-h-[55vh]">
              {modalFilteredAlerts.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-gray-100 text-gray-400 mx-auto flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                  </div>
                  <h4 className="text-sm font-bold text-gray-700">لا توجد تنبيهات مطابقة لهذا البحث</h4>
                  <p className="text-xs text-gray-400">جميع الشاحنات تسير بانتظام وسلامة وفق الخطط المجدولة</p>
                </div>
              ) : (
                modalFilteredAlerts.map((alert) => {
                  const isResolved = alert.status === 'resolved'

                  return (
                    <div
                      key={alert.id}
                      className={`p-4 rounded-2xl border transition-all text-right space-y-3 ${
                        isResolved
                          ? 'bg-emerald-50/40 border-emerald-200/80'
                          : 'bg-white hover:shadow-md'
                      }`}
                      style={{
                        borderColor: isResolved ? '#BBF7D0' : alert.border,
                        backgroundColor: isResolved ? '#F0FDF4' : alert.bg
                      }}
                    >
                      {/* Top Bar of Alert Card */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100/60 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 font-bold"
                            style={{
                              backgroundColor: isResolved ? '#DCFCE7' : alert.bg,
                              color: isResolved ? '#16A34A' : alert.textColor
                            }}
                          >
                            {isResolved ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            ) : alert.type === 'temp' ? (
                              <Thermometer className="w-4 h-4" />
                            ) : (
                              <AlertTriangle className="w-4 h-4" />
                            )}
                          </span>

                          <div>
                            <h4
                              className="text-xs sm:text-sm font-black"
                              style={{ color: isResolved ? '#16A34A' : alert.textColor }}
                            >
                              {alert.typeTitle}
                            </h4>
                            <span className="text-[11px] font-mono font-black text-[#011222]">
                              {alert.shipment}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              isResolved
                                ? 'bg-emerald-100 text-emerald-800'
                                : alert.severity === 'critical'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isResolved ? '✓ تمت المعالجة' : alert.severityLabel}
                          </span>
                          <span className="text-[11px] text-gray-500 font-mono font-medium">
                            {alert.time}
                          </span>
                        </div>
                      </div>

                      {/* Description & Location */}
                      <div className="space-y-1 text-xs text-gray-700">
                        <p className="font-medium text-gray-800 leading-relaxed">
                          {String(alert.description || '')
                            .split(/([+-]?\d+(?:\.\d+)?\s*°C)/g)
                            .map((part, idx) =>
                              /^[+-]?\d+(?:\.\d+)?\s*°C$/.test(part) ? (
                                <span key={idx} dir="ltr" className="inline-block font-mono font-bold">
                                  {part}
                                </span>
                              ) : (
                                part
                              )
                            )}
                        </p>
                        <div className="flex flex-wrap items-center gap-4 text-[11px] text-gray-500 pt-1">
                          <span className="inline-flex items-center gap-1 font-medium">
                            <MapPin className="w-3.5 h-3.5 text-[#0284C7]" />
                            <strong className="text-gray-700">{alert.location}</strong>
                          </span>
                          {alert.driver && (
                            <span className="inline-flex items-center gap-1 font-medium">
                              <span className="text-gray-400">السائق:</span>
                              <strong className="text-gray-800">{alert.driver}</strong>
                            </span>
                          )}
                          {alert.driverPhone && (
                            <span className="inline-flex items-center gap-1 font-mono text-gray-600">
                              <Phone className="w-3 h-3 text-[#FB8731]" />
                              <span dir="ltr" className="inline-block">{alert.driverPhone}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Card Action Buttons */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100/60">
                        <div className="flex items-center gap-2">
                          {/* View on Map */}
                          <button
                            type="button"
                            onClick={() => handleViewOnMap(alert.truckIdRef)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#011222] hover:bg-[#02182E] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-95"
                          >
                            <MapPin className="w-3.5 h-3.5 text-[#FB8731]" />
                            <span>عرض وتتبع على الخريطة</span>
                          </button>

                          {/* Quick Call */}
                          {alert.driverPhone && (
                            <a
                              href={`tel:${alert.driverPhone.replace(/\s+/g, '')}`}
                              className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                            >
                              <Phone className="w-3.5 h-3.5 text-gray-500" />
                              <span>اتصال بالسائق</span>
                            </a>
                          )}
                        </div>

                        {/* Toggle Resolved */}
                        <button
                          type="button"
                          onClick={() => toggleResolveAlert(alert.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                            isResolved
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                          }`}
                        >
                          {isResolved ? (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                              <span>إعادة فتح التنبيه</span>
                            </>
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>تأكيد المعالجة والحل</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-gray-100 bg-gray-50/70 flex items-center justify-between text-xs text-gray-500 font-medium">
              <span>عرض {modalFilteredAlerts.length} من أصل {alerts.length} تنبيه مسجل</span>
              <button
                type="button"
                onClick={() => setShowAlertsModal(false)}
                className="px-5 py-2 rounded-xl bg-[#011222] hover:bg-[#02182E] text-white font-bold transition-colors cursor-pointer"
              >
                إغلاق النافذة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
