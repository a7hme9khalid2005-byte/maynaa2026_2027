import { useState, useEffect, useRef } from 'react'
import AdminSidebar from '../../../components/dashboard/AdminSidebar'
import AdminHeader from '../../../components/dashboard/AdminHeader'
import api from '../../../services/api'
import {
  Search,
  Truck,
  Hourglass,
  CheckCircle2,
  Box,
  RotateCcw,
  Download,
  Eye,
  Edit2,
  MoreVertical,
  ChevronDown,
  Settings,
  Ship,
  Plane,
  Clock,
  FileSpreadsheet,
  FileText,
  FileCode,
  Users,
  CreditCard,
  TrendingUp,
  Coins,
  CheckCircle,
  Copy,
  Printer,
  X
} from 'lucide-react'

const ROUTE_OPTIONS = [
  'رياض - جدة',
  'جدة - الدمام',
  'شنغهاي - ابوظبي',
  'ميلانو - الدمام',
  'الرياض - دبي',
  'جبل علي - الرياض',
  'أبو ظبي - جدة',
  'عمان - دبي'
]

const CARRIER_OPTIONS = [
  'شركة النخبة للنقل',
  'شركة المشرق للنقل',
  'شركة أساطيل الخليج',
  'طيران الخليج للشحن'
]

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function getStatusMeta(apiStatus) {
  const s = String(apiStatus || '').toUpperCase()
  if (s === 'DELIVERED') return { label: 'مكتملة', bg: '#E6F9F0', color: '#009F65' }
  if (s === 'IN_TRANSIT') return { label: 'قيد الشحن', bg: '#E0F2FE', color: '#0284C7' }
  if (s === 'READY_FOR_PICKUP') return { label: 'جاهزة للانطلاق', bg: '#ECFDF5', color: '#047857' }
  if (s === 'CUSTOMS_HOLD') return { label: 'في التخليص الجمركي', bg: '#E0F2FE', color: '#0284C7' }
  if (s === 'DELAYED') return { label: 'متأخرة', bg: '#FEEAEA', color: '#DC2626' }
  return { label: 'تحت المراجعة', bg: '#FFF4E8', color: '#EA580C' }
}

function mapApiShipment(s) {
  const statusMeta = getStatusMeta(s.status)
  const route = `${s.originName || 'المصدر'} - ${s.destName || 'الوجهة'}`
  const carrier =
    s.assignedCarrier ||
    s.provider?.fullName ||
    s.provider?.companyProfile?.companyNameAr ||
    'غير محدد'
  const logs = Array.isArray(s.auditLogs)
    ? s.auditLogs.map((log) => ({
        id: log.id,
        details: log.details,
        performedBy: log.performedBy || 'إدارة المنصة',
        event: log.event || 'تعديل يدوي إداري',
        dateTime: new Date(log.createdAt || Date.now()).toLocaleString('ar-SA'),
        colorDot: 'bg-[#FB8731]'
      }))
    : []

  return {
    id: s.trackingNumber || s.id,
    dbId: s.id,
    clientName: s.importer?.fullName || s.importer?.companyProfile?.companyNameAr || 'مستورد معتمد',
    clientPhone: s.importer?.phone || '',
    clientEmail: s.importer?.email || '',
    transportType: s.sector === 'SEA_FREIGHT' ? 'بحري' : s.sector === 'AIR_FREIGHT' ? 'جوي' : 'بري',
    route,
    status: statusMeta.label,
    statusBg: statusMeta.bg,
    statusColor: statusMeta.color,
    createdAt: new Date(s.createdAt || Date.now()).toLocaleDateString('ar-SA'),
    carrier,
    adminNotes: s.adminNotes || '',
    notes: s.adminNotes || `شحنة مسجلة برقم تتبع ${s.trackingNumber || s.id}`,
    cargoWeight: s.cargoWeight,
    cargoVolume: s.cargoVolume,
    invoice: s.invoice || null,
    auditLogs: logs
  }
}

function buildPrintableShipmentsHtml(items, reportTitle) {
  const rowsHtml = items
    .map(
      (s) => `
      <tr>
        <td style="font-family: monospace; font-weight: 700; color: #0284C7; white-space: nowrap;">${escapeHtml(s.id)}</td>
        <td>${escapeHtml(s.clientName)}</td>
        <td>${escapeHtml(s.transportType)}</td>
        <td>${escapeHtml(s.route)}</td>
        <td>${escapeHtml(s.carrier)}</td>
        <td>${escapeHtml(s.status)}</td>
        <td style="font-family: monospace; white-space: nowrap;">${escapeHtml(s.createdAt)}</td>
        <td>${escapeHtml(s.adminNotes || '-')}</td>
      </tr>`
    )
    .join('')

  return `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
    <head>
      <meta charset="UTF-8" />
      <title>${escapeHtml(reportTitle)} - منصة ميناء</title>
      <style>
        body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; color: #011222; padding: 36px; direction: rtl; background: #fff; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #FB8731; padding-bottom: 16px; margin-bottom: 24px; }
        .brand h1 { margin: 0; font-size: 22px; font-weight: 800; color: #011222; }
        .brand p { margin: 4px 0 0; font-size: 12px; color: #64748B; }
        .meta { text-align: left; font-size: 12px; color: #475569; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
        th { background: #011222; color: #fff; padding: 10px 8px; text-align: center; font-weight: 700; }
        td { border-bottom: 1px solid #E2E8F0; padding: 9px 8px; text-align: center; }
        .footer { margin-top: 32px; border-top: 1px solid #E2E8F0; padding-top: 12px; font-size: 11px; color: #94A3B8; text-align: center; }
        @media print { body { margin: 0; padding: 20px; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="brand">
          <h1>منصة ميناء اللوجستية (MEYNAA)</h1>
          <p>${escapeHtml(reportTitle)}</p>
        </div>
        <div class="meta">
          <p><strong>تاريخ الطباعة:</strong> ${escapeHtml(new Date().toLocaleDateString('ar-SA'))}</p>
          <p><strong>عدد السجلات:</strong> ${items.length}</p>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>رقم الشحنة</th>
            <th>العميل</th>
            <th>نوع النقل</th>
            <th>مسار الرحلة</th>
            <th>الناقل</th>
            <th>الحالة</th>
            <th>تاريخ الإنشاء</th>
            <th>ملاحظات إدارية</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="footer">
        صادر إلكترونياً عن نظام الرقابة اللوجستية - منصة ميناء
      </div>
      <script>
        window.onload = function() { window.print(); };
      </script>
    </body>
    </html>
  `
}

export default function AdminShipmentsPage() {
  const [shipments, setShipments] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedShipment, setSelectedShipment] = useState(null)
  const [loading, setLoading] = useState(true)
  const [savingModification, setSavingModification] = useState(false)
  const [previewShipmentModal, setPreviewShipmentModal] = useState(null)
  const [openMenuId, setOpenMenuId] = useState(null)
  const manualControlRef = useRef(null)
  const statusSelectRef = useRef(null)
  const toastTimerRef = useRef(null)

  // Manual Control Form State
  const [newStatus, setNewStatus] = useState('تحت المراجعة')
  const [newRoute, setNewRoute] = useState('اختيار مسار جديد')
  const [newCarrier, setNewCarrier] = useState('')
  const [adminNotes, setAdminNotes] = useState('')
  const [toastMessage, setToastMessage] = useState('')

  // Report Export Modal State
  const [showExportModal, setShowExportModal] = useState(false)
  const [reportType, setReportType] = useState('trucks')
  const [reportPeriod, setReportPeriod] = useState('30days')
  const [reportFormat, setReportFormat] = useState('excel')
  const [isExporting, setIsExporting] = useState(false)

  const syncFormToShipment = (shipment) => {
    setSelectedShipment(shipment)
    if (!shipment) return
    setNewStatus(shipment.status || 'تحت المراجعة')
    setNewRoute(ROUTE_OPTIONS.includes(shipment.route) ? shipment.route : 'اختيار مسار جديد')
    setNewCarrier(CARRIER_OPTIONS.includes(shipment.carrier) ? shipment.carrier : '')
    setAdminNotes(shipment.adminNotes || '')
  }

  // قراءة كافة شحنات المنصة وسجل التدقيق من قاعدة البيانات مباشرة
  useEffect(() => {
    api.get('/shipments')
      .then((res) => {
        if (Array.isArray(res?.data)) {
          const mapped = res.data.map(mapApiShipment)
          setShipments(mapped)
          if (mapped.length > 0) {
            const first = mapped[0]
            setSelectedShipment(first)
            setNewStatus(first.status || 'تحت المراجعة')
            setNewRoute(ROUTE_OPTIONS.includes(first.route) ? first.route : 'اختيار مسار جديد')
            setNewCarrier(CARRIER_OPTIONS.includes(first.carrier) ? first.carrier : '')
            setAdminNotes(first.adminNotes || '')
          } else {
            setSelectedShipment(null)
          }
        } else {
          setShipments([])
          setSelectedShipment(null)
        }
      })
      .catch(() => {
        setShipments([])
        setSelectedShipment(null)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    const handleOutsideClick = () => setOpenMenuId(null)
    window.addEventListener('click', handleOutsideClick)
    return () => {
      window.removeEventListener('click', handleOutsideClick)
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const showToast = (msg) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToastMessage(msg)
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('')
    }, 3500)
  }

  const auditTrail = selectedShipment?.auditLogs || []

  // Filter Shipments
  const filteredShipments = shipments.filter((item) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return (
      item.id.toLowerCase().includes(q) ||
      item.clientName.toLowerCase().includes(q) ||
      item.route.toLowerCase().includes(q)
    )
  })

  // Handle Reset Filters
  const handleReset = () => {
    setSearchQuery('')
    showToast('تمت إعادة ضبط التصفية')
  }

  // Apply Manual Control Modifications & Persist to Database
  const handleApplyModification = async (e) => {
    e.preventDefault()
    if (!selectedShipment || savingModification) return

    const dbStatus =
      newStatus === 'مكتملة'
        ? 'DELIVERED'
        : newStatus === 'جاهزة للانطلاق'
          ? 'READY_FOR_PICKUP'
          : newStatus === 'في التخليص الجمركي'
            ? 'CUSTOMS_HOLD'
            : newStatus === 'متأخرة'
              ? 'DELAYED'
              : newStatus === 'قيد الشحن'
                ? 'IN_TRANSIT'
                : 'PENDING_PAYMENT'

    const targetId = selectedShipment.dbId || selectedShipment.id
    const payload = {
      status: dbStatus,
      adminNotes: adminNotes.trim()
    }
    if (newRoute && newRoute !== 'اختيار مسار جديد') {
      payload.route = newRoute
    }
    if (newCarrier) {
      payload.assignedCarrier = newCarrier
    }

    setSavingModification(true)
    try {
      const res = await api.patch(`/shipments/${targetId}/admin-update`, payload)
      const persisted = res?.data ? mapApiShipment(res.data) : null

      if (persisted) {
        setShipments((prev) => prev.map((s) => (s.id === selectedShipment.id || s.dbId === persisted.dbId ? persisted : s)))
        syncFormToShipment(persisted)
      }
      showToast(`تم حفظ التعديلات وسجل التدقيق للشحنة ${selectedShipment.id} في قاعدة البيانات`)
    } catch (err) {
      showToast(err?.data?.message || err?.message || 'تعذر حفظ تعديلات الشحنة في قاعدة البيانات')
    } finally {
      setSavingModification(false)
    }
  }

  const handlePrintPdfReport = (items, title) => {
    const html = buildPrintableShipmentsHtml(items, title)
    const printWin = window.open('', '_blank')
    if (printWin) {
      printWin.document.open()
      printWin.document.write(html)
      printWin.document.close()
      return true
    }
    showToast('يرجى السماح بالنوافذ المنبثقة لطباعة ملف PDF')
    return false
  }

  // Handle Report Download & Modal Close
  const handleExportReport = () => {
    setIsExporting(true)
    const typeNames = {
      trucks: 'تقرير الشحنات',
      clients: 'تقرير العملاء',
      payments: 'تقرير المدفوعات',
      performance: 'تقرير الأداء',
      users: 'تقرير المستخدمين',
      revenue: 'تقرير الإيرادات'
    }
    const reportTitle = typeNames[reportType] || 'تقرير الشحنات'
    const itemsToExport = filteredShipments.length > 0 ? filteredShipments : shipments

    if (reportFormat === 'pdf') {
      const opened = handlePrintPdfReport(itemsToExport, reportTitle)
      setIsExporting(false)
      if (opened) {
        showToast(`تم تجهيز ${reportTitle} بصيغة PDF للطباعة والحفظ`)
        setShowExportModal(false)
      }
      return
    }

    try {
      const csvRows = [
        ['رقم الشحنة', 'اسم العميل', 'نوع النقل', 'مسار الرحلة', 'الناقل', 'الحالة', 'تاريخ الإنشاء', 'ملاحظات إدارية'].join(','),
        ...itemsToExport.map((s) =>
          [
            s.id,
            s.clientName,
            s.transportType,
            s.route,
            s.carrier,
            s.status,
            s.createdAt,
            s.adminNotes || '-'
          ]
            .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
            .join(',')
        )
      ].join('\n')

      const blob = new Blob(['\uFEFF' + csvRows], {
        type: reportFormat === 'excel' ? 'application/vnd.ms-excel;charset=utf-8;' : 'text/csv;charset=utf-8;'
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `تقرير_${reportType}_${reportPeriod}.${reportFormat === 'excel' ? 'xls' : 'csv'}`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      showToast(`تم تصدير ${reportTitle} بصيغة ${reportFormat === 'excel' ? 'Excel' : 'CSV'} بنجاح`)
      setShowExportModal(false)
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-[#F4F6FA] relative overflow-hidden font-almarai" dir="rtl">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-[#011222] text-white px-6 py-3 rounded-xl shadow-2xl flex items-center gap-3 border border-[#FB8731]/40 animate-fade-in">
          <CheckCircle className="w-5 h-5 text-[#009F65]" />
          <span className="font-semibold text-sm">{toastMessage}</span>
        </div>
      )}

      {/* Export Report Modal Dialog matching media_1794242227951_0a1110ab.png & platform brand */}
      {showExportModal && (
        <div className="fixed inset-0 bg-[#011222]/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl w-full max-w-4xl p-8 shadow-2xl border border-gray-100 relative text-right font-almarai">
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setShowExportModal(false)}
              className="absolute left-6 top-6 w-9 h-9 rounded-xl bg-gray-50 border border-gray-100 hover:bg-red-50 hover:text-red-600 hover:border-red-100 flex items-center justify-center text-gray-400 transition-colors cursor-pointer"
              title="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Top Modal Header */}
            <div className="text-right mb-6">
              <div className="flex items-center justify-end gap-3 mb-1">
                <h2 className="text-2xl font-black text-[#011222] tracking-tight">تصدير التقرير</h2>
                <div className="w-11 h-11 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center text-[#FB8731]">
                  <Download className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-gray-500 font-medium">
                قم بتصدير تقارير المنصة بصيغ مختلفة حسب احتياجاتك
              </p>
            </div>

            {/* 1. نوع التقرير */}
            <div className="pt-6 border-t border-gray-100 mb-6">
              <h3 className="text-sm font-bold text-[#011222] mb-4 text-right">نوع التقرير</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {/* Trucks */}
                <button
                  type="button"
                  onClick={() => setReportType('trucks')}
                  className={`p-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-2 cursor-pointer ${
                    reportType === 'trucks'
                      ? 'bg-[#FB8731] text-white border-[#FB8731] shadow-lg shadow-orange-500/25'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-[#FB8731]/50 hover:bg-orange-50/20'
                  }`}
                >
                  <Truck className={`w-6 h-6 ${reportType === 'trucks' ? 'text-white' : 'text-[#FB8731]'}`} />
                  <span className="text-xs font-bold">تقرير الشحنات</span>
                </button>

                {/* Clients */}
                <button
                  type="button"
                  onClick={() => setReportType('clients')}
                  className={`p-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-2 cursor-pointer ${
                    reportType === 'clients'
                      ? 'bg-[#FB8731] text-white border-[#FB8731] shadow-lg shadow-orange-500/25'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-[#FB8731]/50 hover:bg-orange-50/20'
                  }`}
                >
                  <Users className={`w-6 h-6 ${reportType === 'clients' ? 'text-white' : 'text-[#FB8731]'}`} />
                  <span className="text-xs font-bold">تقرير العملاء</span>
                </button>

                {/* Payments */}
                <button
                  type="button"
                  onClick={() => setReportType('payments')}
                  className={`p-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-2 cursor-pointer ${
                    reportType === 'payments'
                      ? 'bg-[#FB8731] text-white border-[#FB8731] shadow-lg shadow-orange-500/25'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-[#FB8731]/50 hover:bg-orange-50/20'
                  }`}
                >
                  <CreditCard className={`w-6 h-6 ${reportType === 'payments' ? 'text-white' : 'text-[#FB8731]'}`} />
                  <span className="text-xs font-bold">تقرير المدفوعات</span>
                </button>

                {/* Performance */}
                <button
                  type="button"
                  onClick={() => setReportType('performance')}
                  className={`p-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-2 cursor-pointer ${
                    reportType === 'performance'
                      ? 'bg-[#FB8731] text-white border-[#FB8731] shadow-lg shadow-orange-500/25'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-[#FB8731]/50 hover:bg-orange-50/20'
                  }`}
                >
                  <TrendingUp className={`w-6 h-6 ${reportType === 'performance' ? 'text-white' : 'text-[#FB8731]'}`} />
                  <span className="text-xs font-bold">تقرير الأداء</span>
                </button>

                {/* Users */}
                <button
                  type="button"
                  onClick={() => setReportType('users')}
                  className={`p-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-2 cursor-pointer ${
                    reportType === 'users'
                      ? 'bg-[#FB8731] text-white border-[#FB8731] shadow-lg shadow-orange-500/25'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-[#FB8731]/50 hover:bg-orange-50/20'
                  }`}
                >
                  <Users className={`w-6 h-6 ${reportType === 'users' ? 'text-white' : 'text-[#FB8731]'}`} />
                  <span className="text-xs font-bold">تقرير المستخدمين</span>
                </button>

                {/* Revenue */}
                <button
                  type="button"
                  onClick={() => setReportType('revenue')}
                  className={`p-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-2 cursor-pointer ${
                    reportType === 'revenue'
                      ? 'bg-[#FB8731] text-white border-[#FB8731] shadow-lg shadow-orange-500/25'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-[#FB8731]/50 hover:bg-orange-50/20'
                  }`}
                >
                  <Coins className={`w-6 h-6 ${reportType === 'revenue' ? 'text-white' : 'text-[#FB8731]'}`} />
                  <span className="text-xs font-bold">تقرير الإيرادات</span>
                </button>
              </div>
            </div>

            {/* 2. فترة التقرير */}
            <div className="pt-6 border-t border-gray-100 mb-6">
              <h3 className="text-sm font-bold text-[#011222] mb-3 text-right">فترة التقرير</h3>
              <div className="flex flex-wrap items-center justify-start gap-3">
                <button
                  type="button"
                  onClick={() => setReportPeriod('7days')}
                  className={`py-2 px-6 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    reportPeriod === '7days'
                      ? 'bg-[#FB8731] text-white border-[#FB8731] shadow-md shadow-orange-500/20'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-[#FB8731] hover:text-[#FB8731]'
                  }`}
                >
                  آخر 7 أيام
                </button>

                <button
                  type="button"
                  onClick={() => setReportPeriod('30days')}
                  className={`py-2 px-6 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    reportPeriod === '30days'
                      ? 'bg-[#FB8731] text-white border-[#FB8731] shadow-md shadow-orange-500/20'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-[#FB8731] hover:text-[#FB8731]'
                  }`}
                >
                  آخر 30 يوم
                </button>

                <button
                  type="button"
                  onClick={() => setReportPeriod('3months')}
                  className={`py-2 px-6 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    reportPeriod === '3months'
                      ? 'bg-[#FB8731] text-white border-[#FB8731] shadow-md shadow-orange-500/20'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-[#FB8731] hover:text-[#FB8731]'
                  }`}
                >
                  آخر 3 أشهر
                </button>

                <button
                  type="button"
                  onClick={() => setReportPeriod('custom')}
                  className={`py-2 px-6 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    reportPeriod === 'custom'
                      ? 'bg-[#FB8731] text-white border-[#FB8731] shadow-md shadow-orange-500/20'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-[#FB8731] hover:text-[#FB8731]'
                  }`}
                >
                  مخصص
                </button>
              </div>
            </div>

            {/* 3. صيغة التقرير */}
            <div className="pt-6 border-t border-gray-100 mb-8">
              <h3 className="text-sm font-bold text-[#011222] mb-4 text-right">صيغة التقرير</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* CSV */}
                <button
                  type="button"
                  onClick={() => setReportFormat('csv')}
                  className={`p-4 rounded-2xl border transition-all flex items-center justify-between text-right cursor-pointer ${
                    reportFormat === 'csv'
                      ? 'bg-[#FB8731] text-white border-[#FB8731] shadow-lg shadow-orange-500/25'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-[#FB8731]/40 hover:bg-orange-50/10'
                  }`}
                >
                  <div>
                    <h4 className="text-xs font-black mb-0.5">ملف CSV</h4>
                    <p className={`text-[11px] font-medium ${reportFormat === 'csv' ? 'text-white/80' : 'text-gray-400'}`}>
                      للاستخدام العام
                    </p>
                  </div>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${reportFormat === 'csv' ? 'bg-white/20 text-white' : 'bg-gray-100 text-[#011222]'}`}>
                    <FileCode className="w-5 h-5" />
                  </div>
                </button>

                {/* Excel */}
                <button
                  type="button"
                  onClick={() => setReportFormat('excel')}
                  className={`p-4 rounded-2xl border transition-all flex items-center justify-between text-right cursor-pointer ${
                    reportFormat === 'excel'
                      ? 'bg-[#FB8731] text-white border-[#FB8731] shadow-lg shadow-orange-500/25'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-emerald-300 hover:bg-emerald-50/20'
                  }`}
                >
                  <div>
                    <h4 className="text-xs font-black mb-0.5">ملف Excel</h4>
                    <p className={`text-[11px] font-medium ${reportFormat === 'excel' ? 'text-white/80' : 'text-gray-400'}`}>
                      للتحليل
                    </p>
                  </div>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${reportFormat === 'excel' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-[#009F65]'}`}>
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                </button>

                {/* PDF */}
                <button
                  type="button"
                  onClick={() => setReportFormat('pdf')}
                  className={`p-4 rounded-2xl border transition-all flex items-center justify-between text-right cursor-pointer ${
                    reportFormat === 'pdf'
                      ? 'bg-[#FB8731] text-white border-[#FB8731] shadow-lg shadow-orange-500/25'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-red-300 hover:bg-red-50/20'
                  }`}
                >
                  <div>
                    <h4 className="text-xs font-black mb-0.5">ملف PDF</h4>
                    <p className={`text-[11px] font-medium ${reportFormat === 'pdf' ? 'text-white/80' : 'text-gray-400'}`}>
                      قابل للطباعة
                    </p>
                  </div>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${reportFormat === 'pdf' ? 'bg-white/20 text-white' : 'bg-red-50 text-red-600'}`}>
                    <FileText className="w-5 h-5" />
                  </div>
                </button>
              </div>
            </div>

            {/* Bottom Export Action Button */}
            <div className="pt-6 border-t border-gray-100 flex justify-start">
              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportReport}
                className="bg-[#011222] hover:bg-[#02203d] text-white px-8 py-3.5 rounded-xl text-xs font-bold flex items-center gap-2.5 shadow-lg shadow-[#011222]/20 hover:shadow-[#011222]/30 active:scale-[0.98] transition-all disabled:opacity-75 cursor-pointer"
              >
                {isExporting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    <span>جاري تصدير التقرير...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 text-[#FB8731]" />
                    <span>تصدير التقرير</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Sidebar */}
      <AdminSidebar activePath="/admin/shipments" />

      {/* Main Content Area */}
      <main className="flex-1 mr-0 lg:mr-[280px] flex flex-col min-h-screen select-none overflow-x-hidden min-w-0">
        {/* Top Header Bar pinned edge-to-edge */}
        <AdminHeader searchValue={searchQuery} onSearch={setSearchQuery} />

        {/* Inner Content Area */}
        <div className="p-6 lg:p-8 space-y-6">
          {/* Page Title: إدارة الرقابة على الشحنات */}
          <div className="text-right">
            <h1 className="text-xl sm:text-2xl font-black text-[#011222] tracking-tight">
              إدارة الرقابة على الشحنات
            </h1>
          </div>

          {/* 1. TOP 4 METRIC CARDS ROW matching screenshot with Harmonized Translucent Tinted Backgrounds */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {/* Card 1 (Far Right in RTL): إجمالي الشحنات (Translucent Purple Tint) */}
            <div className="bg-[#F5F3FF]/80 backdrop-blur-xs rounded-3xl p-5 border border-[#DDD6FE]/70 hover:border-[#7C3AED]/50 shadow-[0_2px_12px_rgba(124,58,237,0.04)] hover:shadow-md transition-all flex items-center justify-between text-right">
              <div>
                <span className="text-xs font-bold text-[#6D28D9] block mb-1">إجمالي الشحنات</span>
                <div className="text-2xl sm:text-3xl font-black text-[#011222] font-mono leading-none">
                  {shipments.length}
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#DDD6FE] text-[#7C3AED] flex items-center justify-center shrink-0 shadow-xs">
                <Box className="w-6 h-6 stroke-[2]" />
              </div>
            </div>

            {/* Card 2 (2nd from Right): شحنة متأخرة (Translucent Sky Blue Tint) */}
            <div className="bg-[#F0F9FF]/80 backdrop-blur-xs rounded-3xl p-5 border border-[#BAE6FD]/70 hover:border-[#0284C7]/50 shadow-[0_2px_12px_rgba(2,132,199,0.04)] hover:shadow-md transition-all flex items-center justify-between text-right">
              <div>
                <span className="text-xs font-bold text-[#0369A1] block mb-1">شحنة متأخرة</span>
                <div className="text-2xl sm:text-3xl font-black text-[#011222] font-mono leading-none">
                  {shipments.filter((s) => s.status === 'متأخرة').length}
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#BAE6FD] text-[#0284C7] flex items-center justify-center shrink-0 shadow-xs">
                <Hourglass className="w-6 h-6 stroke-[2]" />
              </div>
            </div>

            {/* Card 3 (3rd from Right): شحنة مكتملة (Translucent Emerald Green Tint) */}
            <div className="bg-[#ECFDF5]/80 backdrop-blur-xs rounded-3xl p-5 border border-[#A7F3D0]/70 hover:border-[#009F65]/50 shadow-[0_2px_12px_rgba(0,159,101,0.04)] hover:shadow-md transition-all flex items-center justify-between text-right">
              <div>
                <span className="text-xs font-bold text-[#047857] block mb-1">شحنة مكتملة</span>
                <div className="text-2xl sm:text-3xl font-black text-[#011222] font-mono leading-none">
                  {shipments.filter((s) => s.status === 'مكتملة').length}
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#A7F3D0] text-[#009F65] flex items-center justify-center shrink-0 shadow-xs">
                <CheckCircle2 className="w-6 h-6 stroke-[2]" />
              </div>
            </div>

            {/* Card 4 (Far Left in RTL): شحنة قيد المراجعة (Translucent Meynaa Orange Tint) */}
            <div className="bg-[#FFF7ED]/80 backdrop-blur-xs rounded-3xl p-5 border border-[#FED7AA]/70 hover:border-[#FB8731]/50 shadow-[0_2px_12px_rgba(251,135,49,0.04)] hover:shadow-md transition-all flex items-center justify-between text-right">
              <div>
                <span className="text-xs font-bold text-[#C2410C] block mb-1">شحنة قيد التنفيذ</span>
                <div className="text-2xl sm:text-3xl font-black text-[#011222] font-mono leading-none">
                  {shipments.filter((s) => s.status !== 'مكتملة' && s.status !== 'متأخرة').length}
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#FED7AA] text-[#FB8731] flex items-center justify-center shrink-0 shadow-xs">
                <Truck className="w-6 h-6 stroke-[2]" />
              </div>
            </div>
          </section>

          {/* 2. FILTER & ACTION BAR matching screenshot */}
          <section className="flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Right: Search Input */}
            <div className="relative w-full sm:flex-1 max-w-md">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الشحنة ، اسم العميل ، أو المسار"
                className="w-full bg-white border border-gray-200/90 rounded-full py-2.5 px-5 pl-11 text-xs text-right text-[#011222] placeholder-gray-400 focus:outline-none focus:border-[#FB8731] shadow-[0_2px_10px_rgba(0,0,0,0.02)]"
              />
              <Search className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Left: Action Buttons */}
            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              {/* Reset Filter Button */}
              <button
                type="button"
                onClick={handleReset}
                className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-full px-5 py-2.5 text-xs font-bold flex items-center gap-2 transition-all shadow-[0_2px_10px_rgba(0,0,0,0.02)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-gray-500" />
                <span>إعادة تعيين</span>
              </button>

              {/* Export Report Button */}
              <button
                type="button"
                onClick={() => setShowExportModal(true)}
                className="bg-[#011222] hover:bg-[#02203d] text-white px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 shadow-md shadow-[#011222]/15 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#FB8731]" />
                <span>تصدير التقرير</span>
              </button>
            </div>
          </section>

          {/* 3. MIDDLE SECTION: SHIPMENT DETAILS ON RIGHT + SHIPMENTS TABLE ON LEFT */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* RIGHT COLUMN (in RTL): تفاصيل الشحنة والتحكم اليدوي matching screenshot */}
            <div
              ref={manualControlRef}
              className="lg:col-span-4 bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-4 text-right"
            >
              {selectedShipment ? (
                <>
                  {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <span
                  className="px-3 py-1 rounded-full text-[11px] font-bold"
                  style={{ backgroundColor: selectedShipment?.statusBg, color: selectedShipment?.statusColor }}
                >
                  {selectedShipment?.status}
                </span>

                <div className="flex items-center gap-2">
                  <h3 className="text-xs sm:text-sm font-black text-[#011222]">
                    تفاصيل الشحنة
                  </h3>
                  <Truck className="w-4 h-4 text-[#011222]" />
                </div>
              </div>

              {/* Shipment Primary Info */}
              <div className="space-y-1.5 text-right">
                <div className="text-base font-black text-[#0284C7] font-mono">
                  {selectedShipment?.id}
                </div>
                <div className="text-xs text-gray-600 font-bold">
                  اسم العميل: <span className="text-[#011222]">{selectedShipment?.clientName}</span>
                </div>
                <div className="text-xs text-gray-600 font-bold">
                  نوع النقل: <span className="text-[#011222]">{selectedShipment?.transportType}</span>
                </div>
                <div className="text-xs text-gray-600 font-bold">
                  المسار: <span className="text-[#011222]">{selectedShipment?.route}</span>
                </div>
                <div className="text-xs text-gray-600 font-bold">
                  الناقل: <span className="text-[#011222]">{selectedShipment?.carrier}</span>
                </div>
                {selectedShipment?.adminNotes && (
                  <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl px-3 py-1.5 font-bold">
                    ملاحظة إدارية: {selectedShipment.adminNotes}
                  </div>
                )}
                <div className="text-[11px] text-gray-400 font-mono font-medium">
                  تاريخ الإنشاء: {selectedShipment?.createdAt}
                </div>
              </div>

              {/* Sub-card: التحكم اليدوي matching screenshot */}
              <div className="border border-blue-100 rounded-2xl p-4 bg-[#F8FAFC] space-y-3">
                <div className="text-right">
                  <div className="flex items-center justify-end gap-1.5 mb-0.5">
                    <span className="text-xs font-black text-[#011222]">التحكم اليدوي</span>
                    <Settings className="w-4 h-4 text-[#0284C7]" />
                  </div>
                  <p className="text-[10px] text-gray-400 font-bold">
                    تعديل الحالة التشغيلية أو حل النزاعات
                  </p>
                </div>

                <form onSubmit={handleApplyModification} className="space-y-2.5 text-right">
                  {/* Status Selection */}
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      اختر الحالة الجديدة
                    </label>
                    <div className="relative">
                      <select
                        ref={statusSelectRef}
                        value={newStatus}
                        onChange={(e) => setNewStatus(e.target.value)}
                        className="w-full bg-white border border-gray-200/90 rounded-full px-4 py-2 text-xs font-bold text-gray-700 focus:outline-none focus:border-[#FB8731] appearance-none cursor-pointer"
                      >
                        <option value="تحت المراجعة">تحت المراجعة</option>
                        <option value="جاهزة للانطلاق">جاهزة للانطلاق</option>
                        <option value="قيد الشحن">قيد الشحن</option>
                        <option value="في التخليص الجمركي">في التخليص الجمركي</option>
                        <option value="متأخرة">متأخرة</option>
                        <option value="مكتملة">مكتملة</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Route Modification */}
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      تعديل المسار
                    </label>
                    <div className="relative">
                      <select
                        value={newRoute}
                        onChange={(e) => setNewRoute(e.target.value)}
                        className="w-full bg-white border border-gray-200/90 rounded-full px-4 py-2 text-xs font-bold text-gray-700 focus:outline-none focus:border-[#FB8731] appearance-none cursor-pointer"
                      >
                        <option value="اختيار مسار جديد">اختيار مسار جديد</option>
                        <option value="رياض - جدة">رياض - جدة</option>
                        <option value="جدة - الدمام">جدة - الدمام</option>
                        <option value="شنغهاي - ابوظبي">شنغهاي - ابوظبي</option>
                        <option value="ميلانو - الدمام">ميلانو - الدمام</option>
                        <option value="الرياض - دبي">الرياض - دبي</option>
                        <option value="جبل علي - الرياض">جبل علي - الرياض</option>
                        <option value="أبو ظبي - جدة">أبو ظبي - جدة</option>
                        <option value="عمان - دبي">عمان - دبي</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Carrier Assignment */}
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      تعيين شركة نقل جديدة (اختيارية)
                    </label>
                    <div className="relative">
                      <select
                        value={newCarrier}
                        onChange={(e) => setNewCarrier(e.target.value)}
                        className="w-full bg-white border border-gray-200/90 rounded-full px-4 py-2 text-xs font-bold text-gray-700 focus:outline-none focus:border-[#FB8731] appearance-none cursor-pointer"
                      >
                        <option value="">اختر الناقل</option>
                        <option value="شركة النخبة للنقل">شركة النخبة للنقل</option>
                        <option value="شركة المشرق للنقل">شركة المشرق للنقل</option>
                        <option value="شركة أساطيل الخليج">شركة أساطيل الخليج</option>
                        <option value="طيران الخليج للشحن">طيران الخليج للشحن</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Admin Notes */}
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      ملاحظات (اختيارية)
                    </label>
                    <input
                      type="text"
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="أضف ملاحظاتك هنا..."
                      className="w-full bg-white border border-gray-200/90 rounded-2xl py-2 px-3 text-xs text-right text-[#011222] placeholder-gray-400 focus:outline-none focus:border-[#FB8731]"
                    />
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={savingModification}
                    className="w-full bg-[#FB8731] hover:bg-[#e07525] disabled:opacity-60 active:scale-95 text-white py-2.5 rounded-xl text-xs font-black transition-all shadow-md shadow-orange-500/20 mt-3 cursor-pointer"
                  >
                    {savingModification ? 'جاري حفظ التعديل...' : 'تطبيق التعديل'}
                  </button>
                </form>
              </div>
                </>
              ) : loading ? (
                <div className="py-16 text-center text-gray-400 space-y-2">
                  <div className="w-7 h-7 border-2 border-[#FB8731]/30 border-t-[#FB8731] rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-bold text-gray-500">جاري تحميل بيانات الشحنة...</p>
                </div>
              ) : (
                <div className="py-16 text-center text-gray-400 space-y-2">
                  <Truck className="w-8 h-8 mx-auto text-gray-300 stroke-[1.5]" />
                  <p className="text-xs font-bold text-gray-600">لا توجد شحنة محددة</p>
                  <p className="text-[11px] text-gray-400">قاعدة بيانات الشحنات فارغة حالياً</p>
                </div>
              )}
            </div>

            {/* LEFT COLUMN (in RTL): Shipments Table matching screenshot */}
            <div className="lg:col-span-8 min-w-0 bg-white rounded-3xl p-4 sm:p-5 border border-gray-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-gray-100 text-gray-400 font-bold pb-3">
                      <th className="pb-3 px-3 text-center whitespace-nowrap">الإجراءات</th>
                      <th className="pb-3 px-3 text-center whitespace-nowrap">تاريخ الإنشاء</th>
                      <th className="pb-3 px-3 text-center whitespace-nowrap">الحالة</th>
                      <th className="pb-3 px-3 text-center whitespace-nowrap">مسار الرحلة</th>
                      <th className="pb-3 px-3 text-center whitespace-nowrap">نوع النقل</th>
                      <th className="pb-3 px-3 text-right whitespace-nowrap">رقم الشحنة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 font-medium">
                    {loading ? (
                      <tr>
                        <td colSpan={6} className="py-16 text-center text-gray-400">
                          <div className="w-8 h-8 border-2 border-[#FB8731]/30 border-t-[#FB8731] rounded-full animate-spin mx-auto mb-3" />
                          <p className="text-xs font-bold text-gray-500">جاري قراءة الشحنات الحية من قاعدة البيانات...</p>
                        </td>
                      </tr>
                    ) : filteredShipments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-16 text-center text-gray-400">
                          <Box className="w-10 h-10 mx-auto text-gray-300 mb-2 stroke-[1.2]" />
                          <p className="text-xs font-bold text-gray-600">لا توجد أي شحنات مسجلة حالياً في قاعدة البيانات</p>
                          <p className="text-[11px] text-gray-400 mt-1">تم إفراغ جدول الشحنات بنجاح (0 شحنة)</p>
                        </td>
                      </tr>
                    ) : (
                      filteredShipments.map((shipment) => {
                      const isSelected = selectedShipment?.id === shipment.id
                      const isMenuOpen = openMenuId === shipment.id

                      return (
                        <tr
                          key={shipment.id}
                          onClick={() => syncFormToShipment(shipment)}
                          className={`hover:bg-gray-50/70 transition-colors cursor-pointer ${
                            isSelected ? 'bg-[#FFF7ED]/70 font-bold' : ''
                          }`}
                        >
                          {/* الإجراءات: 3 Icons (Eye, Edit, More Menu) */}
                          <td className="py-3.5 px-3 text-center whitespace-nowrap relative" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-center gap-1.5 text-gray-400">
                              <button
                                type="button"
                                onClick={() => {
                                  syncFormToShipment(shipment)
                                  setPreviewShipmentModal(shipment)
                                }}
                                className="w-7 h-7 rounded-lg border border-gray-200/80 bg-white hover:text-[#0284C7] hover:border-[#0284C7] flex items-center justify-center transition-colors cursor-pointer"
                                title="معاينة الشحنة"
                                aria-label={`معاينة الشحنة ${shipment.id}`}
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  syncFormToShipment(shipment)
                                  manualControlRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
                                  setTimeout(() => statusSelectRef.current?.focus(), 120)
                                  showToast(`جاهز لتعديل الشحنة ${shipment.id}`)
                                }}
                                className="w-7 h-7 rounded-lg border border-gray-200/80 bg-white hover:text-[#FB8731] hover:border-[#FB8731] flex items-center justify-center transition-colors cursor-pointer"
                                title="تعديل الشحنة"
                                aria-label={`تعديل الشحنة ${shipment.id}`}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setOpenMenuId(isMenuOpen ? null : shipment.id)
                                  }}
                                  className="w-7 h-7 rounded-lg border border-gray-200/80 bg-white hover:text-[#011222] hover:border-[#011222] flex items-center justify-center transition-colors cursor-pointer"
                                  title="المزيد"
                                  aria-label={`خيارات إضافية للشحنة ${shipment.id}`}
                                  aria-expanded={isMenuOpen}
                                >
                                  <MoreVertical className="w-3.5 h-3.5" />
                                </button>
                                {isMenuOpen && (
                                  <div
                                    className="absolute right-0 top-8 z-30 w-44 bg-white border border-gray-200 rounded-2xl shadow-xl py-1.5 text-right text-xs"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null)
                                        syncFormToShipment(shipment)
                                        setPreviewShipmentModal(shipment)
                                      }}
                                      className="w-full px-3.5 py-2 hover:bg-gray-50 text-[#011222] font-bold flex items-center gap-2 cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5 text-[#0284C7]" />
                                      <span>معاينة التفاصيل</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null)
                                        syncFormToShipment(shipment)
                                        manualControlRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
                                        setTimeout(() => statusSelectRef.current?.focus(), 120)
                                      }}
                                      className="w-full px-3.5 py-2 hover:bg-gray-50 text-[#011222] font-bold flex items-center gap-2 cursor-pointer"
                                    >
                                      <Edit2 className="w-3.5 h-3.5 text-[#FB8731]" />
                                      <span>تعديل يدوي</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null)
                                        if (navigator.clipboard) {
                                          navigator.clipboard.writeText(shipment.id)
                                        }
                                        showToast(`تم نسخ رقم التتبع ${shipment.id}`)
                                      }}
                                      className="w-full px-3.5 py-2 hover:bg-gray-50 text-[#011222] font-bold flex items-center gap-2 cursor-pointer"
                                    >
                                      <Copy className="w-3.5 h-3.5 text-gray-500" />
                                      <span>نسخ رقم التتبع</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null)
                                        handlePrintPdfReport([shipment], `تقرير الشحنة ${shipment.id}`)
                                      }}
                                      className="w-full px-3.5 py-2 hover:bg-gray-50 text-[#011222] font-bold flex items-center gap-2 cursor-pointer"
                                    >
                                      <Printer className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>طباعة ملخص (PDF)</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* تاريخ الإنشاء */}
                          <td className="py-3.5 px-3 text-center font-mono text-gray-500 whitespace-nowrap">
                            {shipment.createdAt}
                          </td>

                          {/* الحالة */}
                          <td className="py-3.5 px-3 text-center whitespace-nowrap">
                            <span
                              className="px-3 py-1 rounded-full text-[11px] font-bold inline-block min-w-[75px] whitespace-nowrap"
                              style={{ backgroundColor: shipment.statusBg, color: shipment.statusColor }}
                            >
                              {shipment.status}
                            </span>
                          </td>

                          {/* مسار الرحلة */}
                          <td className="py-3.5 px-3 text-center text-[#011222] font-bold whitespace-nowrap">
                            {shipment.route}
                          </td>

                          {/* نوع النقل (بحري, بري, جوي with icons) */}
                          <td className="py-3.5 px-3 text-center whitespace-nowrap">
                            <div className="inline-flex items-center justify-center gap-1.5 text-gray-700 font-bold">
                              <span>{shipment.transportType}</span>
                              {shipment.transportType === 'بحري' && <Ship className="w-3.5 h-3.5 text-gray-500" />}
                              {shipment.transportType === 'بري' && <Truck className="w-3.5 h-3.5 text-gray-500" />}
                              {shipment.transportType === 'جوي' && <Plane className="w-3.5 h-3.5 text-gray-500" />}
                            </div>
                          </td>

                          {/* رقم الشاحنة (Blue Link) */}
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span className="font-black text-[#0284C7] font-mono hover:underline whitespace-nowrap">
                              {shipment.id}
                            </span>
                          </td>
                        </tr>
                      )
                    }))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* 4. BOTTOM SECTION: سجل التتبع الخطي */}
          <section className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-3 min-w-0 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-end gap-2 pb-2 border-b border-gray-100 text-right">
              <h3 className="text-xs sm:text-sm font-black text-[#011222]">
                سجل التتبع الخطي
              </h3>
              <Clock className="w-4 h-4 text-[#011222]" />
            </div>

            {/* Audit Trail Table matching screenshot column order */}
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-400 font-bold pb-3">
                    <th className="pb-3 text-right">التفاصيل</th>
                    <th className="pb-3 text-center">من قام بالإجراء</th>
                    <th className="pb-3 text-center">الحدث</th>
                    <th className="pb-3 text-center">التاريخ و الوقت</th>
                    <th className="pb-3 w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 font-medium">
                  {auditTrail.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-gray-400">
                        <Clock className="w-6 h-6 mx-auto mb-1 opacity-40 text-gray-400" />
                        <p className="font-bold text-xs">لا يوجد سجل تدقيق للشحنة المحددة حالياً</p>
                      </td>
                    </tr>
                  ) : (
                    auditTrail.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50/50 transition-colors">
                        {/* التفاصيل */}
                        <td className="py-3.5 text-gray-700 font-medium text-right">
                          {log.details}
                        </td>

                        {/* من قام بالإجراء */}
                        <td className="py-3.5 text-[#011222] font-bold text-center">
                          {log.performedBy}
                        </td>

                        {/* الحدث */}
                        <td className="py-3.5 text-gray-600 font-bold text-center">
                          {log.event}
                        </td>

                        {/* التاريخ و الوقت */}
                        <td className="py-3.5 font-mono text-gray-500 text-center">
                          {log.dateTime}
                        </td>

                        {/* Status Dot */}
                        <td className="py-3.5 text-center">
                          <span className={`w-2.5 h-2.5 rounded-full inline-block ${log.colorDot}`} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Shipment Details Preview Modal */}
        {previewShipmentModal && (
          <div
            className="fixed inset-0 z-50 bg-[#011222]/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
            onClick={() => setPreviewShipmentModal(null)}
          >
            <div
              className="bg-white rounded-3xl w-full max-w-2xl p-6 sm:p-8 shadow-2xl border border-gray-100 text-right space-y-5 max-h-[90vh] overflow-y-auto"
              dir="rtl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0284C7] flex items-center justify-center">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-[#011222]">
                      معاينة تفاصيل الشحنة{' '}
                      <span className="font-mono text-[#0284C7]">{previewShipmentModal.id}</span>
                    </h3>
                    <p className="text-[11px] text-gray-500 font-bold">
                      تاريخ الإنشاء: {previewShipmentModal.createdAt}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewShipmentModal(null)}
                  className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center cursor-pointer"
                  aria-label="إغلاق المعاينة"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F8FAFC] p-4 rounded-2xl border border-gray-100">
                <div>
                  <span className="text-gray-400 font-bold block">العميل / المستورد</span>
                  <span className="font-black text-[#011222]">{previewShipmentModal.clientName}</span>
                </div>
                <div>
                  <span className="text-gray-400 font-bold block">الحالة التشغيلية</span>
                  <span
                    className="inline-block px-3 py-0.5 rounded-full text-[11px] font-bold mt-0.5"
                    style={{ backgroundColor: previewShipmentModal.statusBg, color: previewShipmentModal.statusColor }}
                  >
                    {previewShipmentModal.status}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 font-bold block">نوع النقل</span>
                  <span className="font-bold text-[#011222]">{previewShipmentModal.transportType}</span>
                </div>
                <div>
                  <span className="text-gray-400 font-bold block">مسار الرحلة</span>
                  <span className="font-bold text-[#011222]">{previewShipmentModal.route}</span>
                </div>
                <div>
                  <span className="text-gray-400 font-bold block">الناقل المعين</span>
                  <span className="font-bold text-[#011222]">{previewShipmentModal.carrier}</span>
                </div>
                {previewShipmentModal.invoice && (
                  <div>
                    <span className="text-gray-400 font-bold block">الفاتورة المرتبطة</span>
                    <span className="font-mono font-bold text-[#009F65]" dir="ltr">
                      {previewShipmentModal.invoice.invoiceNumber} (${Number(previewShipmentModal.invoice.totalAmount || 0).toLocaleString()})
                    </span>
                  </div>
                )}
              </div>

              {previewShipmentModal.adminNotes && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5 text-xs">
                  <span className="font-black text-amber-900 block mb-1">الملاحظات الإدارية المسجلة:</span>
                  <p className="text-amber-800 font-medium">{previewShipmentModal.adminNotes}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() =>
                    handlePrintPdfReport([previewShipmentModal], `ملخص الشحنة ${previewShipmentModal.id}`)
                  }
                  className="px-4 py-2 rounded-xl bg-[#011222] hover:bg-[#02203d] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-[#FB8731]" />
                  <span>طباعة / حفظ PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewShipmentModal(null)}
                  className="px-5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
