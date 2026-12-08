import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import Sidebar from '../../../components/dashboard/Sidebar'
import DashboardFooterBar from '../../../components/common/DashboardFooterBar'
import ProtectedImage from '../../../components/common/ProtectedImage'
import { useNotifications } from '../../../context/NotificationContext'
import financeService from '../../../services/financeService'
import authService from '../../../services/authService'
import api from '../../../services/api'
import {
  Search,
  Bell,
  TrendingUp,
  Calendar,
  Coins,
  Calculator,
  CheckCircle2,
  XCircle,
  Eye,
  Building2,
  FileText,
  AlertCircle,
  CreditCard,
  ArrowUpLeft,
  X
} from 'lucide-react'

function getInvoiceStatusStyle(paymentStatus) {
  const status = String(paymentStatus || 'UNPAID').toUpperCase()
  if (status === 'PAID_TO_PROVIDER' || status === 'CONFIRMED_BY_PROVIDER' || status === 'ESCROW_HOLD') {
    return { label: 'محصّلة ومؤكدة', statusBg: '#E6F9F0', statusColor: '#009F65' }
  }
  if (status === 'REJECTED_BY_PROVIDER' || status === 'REJECTED_BY_ADMIN' || status === 'REFUNDED') {
    return { label: 'مرفوضة / مستردة', statusBg: '#FEEAEA', statusColor: '#DC2626' }
  }
  if (status === 'APPROVED_BY_ADMIN_PENDING_PROVIDER' || status === 'PAYMENT_UNDER_REVIEW' || status === 'SUBMITTED_TO_ADMIN') {
    return { label: 'قيد المراجعة والتأكيد', statusBg: '#FFF4E8', statusColor: '#EA580C' }
  }
  return { label: 'بانتظار السداد', statusBg: '#F1F5F9', statusColor: '#475569' }
}

function mapTransferRecord(item) {
  const symbol = item.currency === 'DINAR' ? 'د.أ' : item.currency === 'EUR' ? '€' : '$'
  const amountNum = Number(item.transferAmount || 0)
  return {
    id: item.transferRefNumber || item.id.substring(0, 10).toUpperCase(),
    dbId: item.id,
    invoiceId: item.invoiceId || item.invoice?.id || null,
    importerName: item.payer?.fullName || 'مستورد مسجل',
    shipmentNumber: item.invoice?.shipment?.trackingNumber || (item.invoice?.shipmentId ? `SHN-${item.invoice.shipmentId.substring(0, 6)}` : 'غير مرتبط'),
    route: item.invoice?.shipment
      ? `${item.invoice.shipment.originName || 'المصدر'} ⬅️ ${item.invoice.shipment.destName || 'الوجهة'}`
      : 'غير محدد',
    currency: item.currency || 'USD',
    currencySymbol: symbol,
    amount: item.currency === 'USD' ? `$${amountNum.toLocaleString()}` : `${amountNum.toLocaleString()} ${symbol}`,
    amountNum,
    commissionAmount: Number(item.commissionAmount || 0),
    senderBank: item.senderBankName || '-',
    transferDate: new Date(item.createdAt).toLocaleString('ar-SA'),
    createdAt: item.createdAt,
    receiptUrl: item.receiptFileUrl || '',
    adminAudited: true,
    status: item.status || 'APPROVED_BY_ADMIN_PENDING_PROVIDER',
  }
}

export default function PaymentsPage() {
  const { openNotifications, unreadCount } = useNotifications()
  const [searchTerm, setSearchTerm] = useState('')
  const [incomingTransfers, setIncomingTransfers] = useState([])
  const [paymentsSource, setPaymentsSource] = useState([])
  const [providerBank, setProviderBank] = useState({ bankName: '', ibanNumber: '', beneficiary: '', isVerified: false })
  const [selectedReceipt, setSelectedReceipt] = useState(null)
  const [rejectModalData, setRejectModalData] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [toastMessage, setToastMessage] = useState(null)

  const confirmedPayments = paymentsSource.filter((p) => p.isConfirmed)
  const totalCollected = confirmedPayments.reduce((acc, p) => acc + Number(p.amountNum || 0), 0)
  const totalVolume = paymentsSource.reduce((acc, p) => acc + Number(p.amountNum || 0), 0) ||
    incomingTransfers.reduce((acc, t) => acc + Number(t.amountNum || 0), 0)
  const totalPlatformCommission =
    paymentsSource.reduce((acc, p) => acc + Number(p.commissionAmount || 0), 0) ||
    incomingTransfers.reduce((acc, t) => acc + Number(t.commissionAmount || 0), 0)

  const showToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 4000)
  }

  const loadFinanceData = useCallback(async () => {
    const [pendingRes, allTransfersRes, shipmentsRes, profileRes] = await Promise.allSettled([
      financeService.getProviderPendingTransfers(),
      financeService.getProviderTransfers(),
      api.get('/shipments'),
      authService.getProfile(),
    ])

    if (profileRes.status === 'fulfilled' && profileRes.value?.data) {
      const u = profileRes.value.data
      const cp = u.companyProfile || {}
      setProviderBank({
        bankName: cp.bankName || '',
        ibanNumber: cp.ibanNumber || '',
        beneficiary: cp.companyNameAr || u.fullName || '',
        isVerified: Boolean(cp.isVerified),
      })
    }

    const pendingList =
      pendingRes.status === 'fulfilled' && Array.isArray(pendingRes.value?.data)
        ? pendingRes.value.data.map(mapTransferRecord)
        : []
    setIncomingTransfers(pendingList)

    const historyMap = new Map()
    const transfersList =
      allTransfersRes.status === 'fulfilled' && Array.isArray(allTransfersRes.value?.data)
        ? allTransfersRes.value.data
        : []

    transfersList.forEach((tr) => {
      const style = getInvoiceStatusStyle(tr.status)
      const invId = tr.invoiceId || tr.invoice?.id || tr.id
      const num = Number(tr.transferAmount || 0)
      const symbol = tr.currency === 'DINAR' ? 'د.أ' : tr.currency === 'EUR' ? '€' : '$'
      historyMap.set(`inv:${invId}`, {
        id: tr.invoice?.invoiceNumber || tr.transferRefNumber || tr.id.slice(0, 10).toUpperCase(),
        dueDate: new Date(tr.transferDate || tr.createdAt).toLocaleDateString('ar-SA'),
        client: tr.payer?.fullName || 'مستورد مسجل',
        shipmentNumber: tr.invoice?.shipment?.trackingNumber || '',
        amount: tr.currency === 'USD' ? `$${num.toLocaleString()}` : `${num.toLocaleString()} ${symbol}`,
        amountNum: num,
        commissionAmount: Number(tr.commissionAmount || 0),
        isConfirmed: tr.status === 'CONFIRMED_BY_PROVIDER',
        status: style.label,
        statusBg: style.statusBg,
        statusColor: style.statusColor,
      })
    })

    if (shipmentsRes.status === 'fulfilled' && Array.isArray(shipmentsRes.value?.data)) {
      shipmentsRes.value.data.forEach((s) => {
        const inv = s.invoice
        if (!inv) return
        const key = `inv:${inv.id}`
        if (historyMap.has(key)) return
        const style = getInvoiceStatusStyle(inv.paymentStatus)
        const num = Number(inv.providerPayoutNet ?? inv.totalAmount ?? 0)
        historyMap.set(key, {
          id: inv.invoiceNumber || `INV-${inv.id.slice(0, 8).toUpperCase()}`,
          dueDate: new Date(inv.createdAt || s.createdAt).toLocaleDateString('ar-SA'),
          client: s.importer?.fullName || 'مستورد مسجل',
          shipmentNumber: s.trackingNumber || '',
          amount: `$${num.toLocaleString('en-US', { maximumFractionDigits: 2 })}`,
          amountNum: num,
          commissionAmount: Number(inv.commissionAmount || 0),
          isConfirmed: inv.paymentStatus === 'PAID_TO_PROVIDER' || inv.paymentStatus === 'ESCROW_HOLD',
          status: style.label,
          statusBg: style.statusBg,
          statusColor: style.statusColor,
        })
      })
    }

    setPaymentsSource(Array.from(historyMap.values()))
  }, [])

  // جلب الحوالات المعتمدة والفواتير وإعدادات الحساب البنكي لمزود الخدمة
  useEffect(() => {
    const t = setTimeout(() => {
      loadFinanceData()
    }, 0)
    return () => clearTimeout(t)
  }, [loadFinanceData])

  // تأكيد المزود لاستلام الحوالة في حسابه البنكي
  const handleConfirmTransfer = async (transferId) => {
    const target = incomingTransfers.find((t) => t.id === transferId || t.dbId === transferId)
    const apiId = target?.dbId || transferId
    try {
      await financeService.confirmTransferByProvider(apiId)
      setIncomingTransfers((prev) =>
        prev.map((t) => (t.id === transferId || t.dbId === transferId ? { ...t, status: 'CONFIRMED_BY_PROVIDER' } : t))
      )
      loadFinanceData()
      showToast(`تم تأكيد استلام الحوالة (${transferId}) في الحساب البنكي بنجاح وتفعيل الشحنة للتحميل!`)
    } catch (err) {
      showToast(err?.data?.message || err?.message || 'تعذر تأكيد استلام الحوالة في الخادم، يرجى المحاولة لاحقاً.')
    }
  }

  // رفض المزود للحوالة
  const handleRejectTransfer = async () => {
    if (!rejectModalData) return
    const reason = rejectReason || 'الحوالة لم تظهر في حسابنا البنكي'
    const apiId = rejectModalData.dbId || rejectModalData.id
    try {
      await financeService.rejectTransferByProvider(apiId, reason)
      setIncomingTransfers((prev) =>
        prev.map((t) =>
          t.id === rejectModalData.id
            ? { ...t, status: 'REJECTED_BY_PROVIDER', rejectionReason: reason }
            : t
        )
      )
      loadFinanceData()
      showToast(`تم إشعار الإدارة والمستورد بعدم وصول الحوالة: ${reason}`)
      setRejectModalData(null)
      setRejectReason('')
    } catch (err) {
      showToast(err?.data?.message || err?.message || 'تعذر رفض الحوالة في الخادم، يرجى المحاولة لاحقاً.')
    }
  }

  const normalizedQuery = searchTerm.trim().toLowerCase()
  const filteredTransfers = incomingTransfers.filter((t) => {
    if (!normalizedQuery) return true
    return (
      String(t.id || '').toLowerCase().includes(normalizedQuery) ||
      String(t.importerName || '').toLowerCase().includes(normalizedQuery) ||
      String(t.shipmentNumber || '').toLowerCase().includes(normalizedQuery) ||
      String(t.route || '').toLowerCase().includes(normalizedQuery)
    )
  })

  const filtered = paymentsSource.filter((p) => {
    if (!normalizedQuery) return true
    return (
      String(p.id || '').toLowerCase().includes(normalizedQuery) ||
      String(p.client || '').toLowerCase().includes(normalizedQuery) ||
      String(p.shipmentNumber || '').toLowerCase().includes(normalizedQuery) ||
      String(p.status || '').toLowerCase().includes(normalizedQuery)
    )
  })

  return (
    <div className="flex min-h-screen bg-[#F0F3F8] relative overflow-hidden font-almarai" dir="rtl">
      {/* Decorative Orange Disc at Top-Left Corner */}
      <div
        className="hidden lg:block absolute -top-14 -left-14 w-32 h-32 rounded-full bg-[#FB8731] pointer-events-none z-10"
        aria-hidden="true"
      ></div>

      {/* Decorative Orange Blob at Bottom-Right Corner */}
      <div
        className="absolute -bottom-16 right-72 w-56 h-56 rounded-full bg-[#FB8731]/80 pointer-events-none z-0 hidden lg:block"
        aria-hidden="true"
      ></div>

      {/* Sidebar */}
      <Sidebar activePath="/dashboard/payments" />

      {/* Main Content Area */}
      <main className="flex-1 mr-0 lg:mr-[270px] xl:mr-[320px] p-4 sm:p-8 space-y-6 relative z-10 min-w-0">
        {/* Top White Header Bar */}
        <header className="bg-white rounded-2xl pl-6 pr-16 lg:pr-8 lg:pl-8 pt-14 pb-5 lg:pt-8 lg:pb-6 shadow-xs border border-gray-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-right">
            <div className="w-10 h-10 rounded-xl bg-[#FB8731] flex items-center justify-center text-white shrink-0 shadow-md shadow-orange-500/20">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-[#011222] tracking-tight">المالية والحسابات</h1>
              <p className="text-xs text-[#64748B] font-medium mt-0.5">متابعة تحويلات المستوردين المباشرة وأرباحك اللوجستية</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ابحث..."
                className="w-52 pl-4 pr-9 py-2 bg-white border border-[#CBD5E1] rounded-xl text-xs placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#FB8731] text-right"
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

        {/* Toast Alert */}
        {toastMessage && (
          <div className="bg-[#011222] text-white px-5 py-3 rounded-2xl flex items-center justify-between text-xs font-bold shadow-xl border border-[#FB8731]/40 animate-fade-in">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#FB8731]" />
              <span>{toastMessage}</span>
            </div>
            <button onClick={() => setToastMessage(null)} className="text-white/60 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 🌟 3 Stat Cards Row - أول عنصر في الصفحة بحسب التصميم */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1 (Right in RTL): إجمالي التحويلات المحصلة */}
          <div className="bg-white rounded-[25px] p-6 shadow-xs border border-gray-100 flex flex-col justify-between h-[180px] text-right">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-[#E0F2FE] flex items-center justify-center text-[#0284C7]">
                <Calendar className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-[#64748B]">إجمالي التحويلات المحصلة</span>
            </div>
            <div className="pt-2">
              <div className="text-3xl font-black text-[#011222] tracking-tight">
                ${totalCollected.toLocaleString()}
              </div>
              <p className="text-xs font-bold text-[#0284C7] mt-1">
                {totalCollected > 0 ? 'محولة ومؤكدة لحسابكم البنكي' : 'لا توجد تحويلات بعد'}
              </p>
            </div>
          </div>

          {/* Card 2 (Middle in RTL): إجمالي التحويلات قيد التأكيد */}
          <div className="bg-white rounded-[25px] p-6 shadow-xs border border-gray-100 flex flex-col justify-between h-[180px] text-right">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-[#D1FAE5] flex items-center justify-center text-[#059669]">
                <TrendingUp className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-[#64748B]">أرباح وإيرادات الشهر</span>
            </div>
            <div className="pt-2">
              <div className="text-3xl font-black text-[#011222] tracking-tight">
                ${totalVolume.toLocaleString()}
              </div>
              <p className="text-xs font-bold text-[#059669] mt-1">
                {totalVolume > 0 ? 'بناءً على الحوالات الموثقة' : 'جاهز للبدء'}
              </p>
            </div>
          </div>

          {/* Card 3 (Left in RTL): عمولات المنصة المستحقة */}
          <div className="bg-white rounded-[25px] p-6 shadow-xs border border-gray-100 flex flex-col justify-between h-[180px] text-right">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-[#FFEDD5] flex items-center justify-center text-[#EA580C]">
                <Coins className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-[#64748B]">عمولات المنصة المستحقة</span>
            </div>
            <div className="pt-2">
              <div className="text-3xl font-black text-[#EA580C] tracking-tight">
                ${totalPlatformCommission.toLocaleString()}
              </div>
              <p className="text-xs text-[#64748B] mt-1">
                وفق الحالة المعتمدة بالمنصة
              </p>
            </div>
          </div>
        </section>

        {/* 🌟 ملخص الحساب البنكي المعتمد للتحويل والسحب */}
        <section className="bg-white rounded-[25px] p-6 shadow-xs border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 text-right">
            <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] border border-blue-200/70 flex items-center justify-center text-[#0284C7] shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-[#011222] flex items-center gap-2">
                <span>الحساب البنكي المعتمد لاستلام الحوالات والسحب</span>
                {providerBank.ibanNumber ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    مربوط بالإعدادات
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    يحتاج إلى استكمال
                  </span>
                )}
              </h2>
              {providerBank.bankName || providerBank.ibanNumber ? (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mt-1.5 text-xs text-[#475569]">
                  <span>البنك: <strong className="text-[#011222]">{providerBank.bankName || 'غير محدد'}</strong></span>
                  <span>المستفيد: <strong className="text-[#011222]">{providerBank.beneficiary || 'غير محدد'}</strong></span>
                  <span className="inline-flex items-center gap-1">
                    <span>IBAN:</span>
                    <strong className="font-mono text-[#0284C7]" dir="ltr">{providerBank.ibanNumber || '—'}</strong>
                  </span>
                </div>
              ) : (
                <p className="text-xs text-amber-700 mt-1 font-medium">
                  لم يتم تسجيل اسم البنك أو رقم الآيبان في إعداداتك بعد؛ أضف بياناتك البنكية ليتمكن المستوردون من التحويل المباشر لحسابك.
                </p>
              )}
            </div>
          </div>

          <Link
            to="/dashboard/settings"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#011222] hover:bg-[#0E2841] text-white text-xs font-bold transition-colors shrink-0"
          >
            <span>إدارة الحساب البنكي</span>
            <ArrowUpLeft className="w-4 h-4" />
          </Link>
        </section>

        {/* 🌟 NEW: قسم الحوالات البنكية المباشرة من المستوردين (المعتمدة إدارياً بانتظار فحص حساب المزود) */}
        <section className="bg-white rounded-[25px] p-6 shadow-xs border border-orange-200/80 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-gray-100">
            <div className="flex items-center gap-3 text-right">
              <div className="w-10 h-10 rounded-2xl bg-[#FFF4EB] border border-[#FB8731]/40 flex items-center justify-center text-[#FB8731] shrink-0">
                <Building2 className="w-5 h-5 stroke-[2.2]" />
              </div>
              <div>
                <h2 className="text-base font-black text-[#011222] flex items-center gap-2">
                  <span>إشعارات التحويل البنكي المعتمدة إدارياً (بانتظار تأكيدك)</span>
                  <span className="bg-[#FB8731] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {incomingTransfers.filter(t => t.status === 'APPROVED_BY_ADMIN_PENDING_PROVIDER').length} معتمدة إدارياً
                  </span>
                </h2>
                <p className="text-xs text-[#64748B] font-medium mt-0.5">
                  تم تدقيق هذه الإشعارات واعتمادها من إدارة المنصة مسبقاً. يرجى مطابقة وصول المبلغ في حسابك البنكي الفعلي وتأكيد الاستلام لتفعيل الشحنة
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] text-[#011222] font-black text-xs border-b border-gray-100">
                  <th className="py-3.5 px-4">رقم العملية</th>
                  <th className="py-3.5 px-4">المستورد (العميل)</th>
                  <th className="py-3.5 px-4">رقم الشحنة والمسار</th>
                  <th className="py-3.5 px-4">المبلغ والعملة</th>
                  <th className="py-3.5 px-4">بنك العميل والتاريخ</th>
                  <th className="py-3.5 px-4 text-center">تدقيق الإدارة</th>
                  <th className="py-3.5 px-4 text-center">إشعار السداد</th>
                  <th className="py-3.5 px-4 text-center">إجراء التحقق</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium">
                {filteredTransfers.map((item) => (
                  <tr key={item.id} className="hover:bg-orange-50/30 transition-colors">
                    {/* رقم العملية */}
                    <td className="py-4 px-4 font-mono font-bold text-[#0284C7]">
                      {item.id}
                    </td>

                    {/* المستورد */}
                    <td className="py-4 px-4 font-bold text-[#011222]">
                      {item.importerName}
                    </td>

                    {/* الشحنة والمسار */}
                    <td className="py-4 px-4">
                      <span className="font-mono font-bold text-[#011222] block">{item.shipmentNumber}</span>
                      <span className="text-[11px] text-[#64748B]">{item.route}</span>
                    </td>

                    {/* المبلغ والعملة */}
                    <td className="py-4 px-4 font-black text-[#009F65] text-sm font-mono">
                      {item.amount}
                    </td>

                    {/* البنك والتاريخ */}
                    <td className="py-4 px-4">
                      <span className="block text-[#011222] font-bold">{item.senderBank}</span>
                      <span className="text-[11px] text-[#64748B] font-mono">{item.transferDate}</span>
                    </td>

                    {/* تدقيق الإدارة */}
                    <td className="py-4 px-4 text-center">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>معتمد إدارياً</span>
                      </span>
                    </td>

                    {/* زر معاينة الإشعار */}
                    <td className="py-4 px-4 text-center">
                      <button
                        onClick={() => setSelectedReceipt(item)}
                        className="inline-flex items-center gap-1.5 bg-blue-50 hover:bg-blue-100 text-[#0284C7] px-3 py-1.5 rounded-xl font-bold text-xs transition-colors cursor-pointer"
                        title="معاينة إيصال البنك"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>معاينة الإشعار</span>
                      </button>
                    </td>

                    {/* أزرار التحقق */}
                    <td className="py-4 px-4 text-center">
                      {item.status === 'APPROVED_BY_ADMIN_PENDING_PROVIDER' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => handleConfirmTransfer(item.id)}
                            className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl font-bold text-xs transition-colors shadow-xs cursor-pointer"
                            title="تأكيد استلام المبلغ في حسابنا البنكي الفعلي وتفعيل الشحنة"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تأكيد الاستلام بالبنك</span>
                          </button>
                          <button
                            onClick={() => {
                              setRejectModalData(item)
                              setRejectReason('')
                            }}
                            className="inline-flex items-center gap-1 bg-rose-50 hover:bg-rose-100 text-rose-600 px-2.5 py-1.5 rounded-xl font-bold text-xs transition-colors cursor-pointer"
                            title="إبلاغ بعدم وصول الحوالة"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>لم تصل</span>
                          </button>
                        </div>
                      ) : item.status === 'CONFIRMED_BY_PROVIDER' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تم الاستلام وتفعيل الشحنة</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1 rounded-full text-xs font-bold">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>مرفوض (لم تصل للحساب)</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filteredTransfers.length === 0 && (
              <div className="text-center py-8 text-gray-400 text-xs font-bold">
                لا توجد إشعارات تحويل جديدة بانتظار التأكيد حالياً.
              </div>
            )}
          </div>
        </section>

        {/* Payments Table Container */}
        <section className="bg-white rounded-[25px] shadow-xs border border-gray-100 overflow-hidden">
          <div className="p-6 pb-4 border-b border-gray-100 text-center">
            <h3 className="text-lg font-black text-[#011222]">سجل الدفعات والفواتير السابقة</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-[#F0F3F8] text-[#011222] font-black text-xs">
                  <th className="py-4 px-6 text-right">رقم الدفعة</th>
                  <th className="py-4 px-6 text-right">تاريخ الاستحقاق</th>
                  <th className="py-4 px-6 text-right">العميل</th>
                  <th className="py-4 px-6 text-right">المبلغ</th>
                  <th className="py-4 px-6 text-right">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs font-medium">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="py-5 px-6">
                      <span className="font-bold text-[#0284C7] bg-[#DCF0FE] px-4 py-1.5 rounded-lg font-mono inline-block">
                        {item.id}
                      </span>
                    </td>
                    <td className="py-5 px-6 font-mono text-[#64748B]">
                      {item.dueDate}
                    </td>
                    <td className="py-5 px-6 font-bold text-[#011222]">
                      {item.client}
                    </td>
                    <td className="py-5 px-6 font-black text-[#009F65] text-sm font-mono">
                      {item.amount}
                    </td>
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
                  </tr>
                ))}
              </tbody>
            </table>

            {filtered.length === 0 && (
              <div className="text-center py-10 text-gray-400 text-xs font-bold">
                لا توجد دفعات أو فواتير سابقة مسجلة بعد.
              </div>
            )}
          </div>
        </section>

        {/* Floating Moving Footer Bar */}
        <DashboardFooterBar />
      </main>

      {/* 🖼️ Modal: معاينة إيصال السداد البنكي */}
      {selectedReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="معاينة إشعار التحويل البنكي"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
        >
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full text-right shadow-2xl relative animate-scale-up">
            <button
              type="button"
              aria-label="إغلاق النافذة"
              onClick={() => setSelectedReceipt(null)}
              className="absolute left-6 top-6 text-gray-400 hover:text-gray-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0284C7] flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#011222]">معاينة إشعار التحويل البنكي</h3>
                <p className="text-xs text-gray-500 font-mono">عملية رقم: {selectedReceipt.id}</p>
              </div>
            </div>

            <div className="bg-gray-50 rounded-2xl p-4 border border-gray-200/80 mb-5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500">اسم المستورد المحول:</span>
                <span className="font-bold text-[#011222]">{selectedReceipt.importerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">المبلغ المحول:</span>
                <span className="font-bold text-[#009F65] font-mono text-sm">{selectedReceipt.amount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">بنك العميل:</span>
                <span className="font-bold text-[#011222]">{selectedReceipt.senderBank}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">تاريخ ووقت التحويل:</span>
                <span className="font-mono text-gray-700">{selectedReceipt.transferDate}</span>
              </div>
            </div>

            {/* صورة الإيصال المعتمدة */}
            <div className="border-2 border-dashed border-gray-200 rounded-2xl p-4 text-center bg-gray-50/50 mb-6">
              <ProtectedImage
                src={selectedReceipt.receiptUrl}
                alt="إيصال السداد"
                className="max-h-48 w-full object-cover rounded-xl shadow-xs"
              />
              <span className="text-[11px] text-gray-400 mt-2 block font-medium">
                إشعار مصرفي معتمد بصيغة إلكترونية
              </span>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setSelectedReceipt(null)}
                className="px-5 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                إغلاق
              </button>
              {selectedReceipt.status === 'APPROVED_BY_ADMIN_PENDING_PROVIDER' && (
                <button
                  onClick={() => {
                    handleConfirmTransfer(selectedReceipt.id)
                    setSelectedReceipt(null)
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تأكيد استلام الحوالة</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ❌ Modal: رفض الإشعار */}
      {rejectModalData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="رفض إشعار التحويل البنكي"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
        >
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full text-right shadow-2xl relative animate-scale-up">
            <button
              type="button"
              aria-label="إغلاق النافذة"
              onClick={() => setRejectModalData(null)}
              className="absolute left-6 top-6 text-gray-400 hover:text-gray-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
              <XCircle className="w-6 h-6 stroke-[2]" />
            </div>

            <h3 className="text-base font-black text-[#011222] mb-1">رفض إشعار التحويل البنكي</h3>
            <p className="text-xs text-gray-500 mb-4">
              سيتم إشعار المستورد ({rejectModalData.importerName}) بالسبب حتى يقوم بمطابقة المبلغ أو إعادة التحويل
            </p>

            <div className="mb-4">
              <label className="block text-xs font-bold text-gray-700 mb-1.5">سبب الرفض:</label>
              <textarea
                rows="3"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="مثال: لم يظهر المبلغ في كشف حسابنا البنكي حتى الآن، أو رقم الحوالة غير مطابق..."
                className="w-full border border-gray-300 rounded-xl p-3 text-xs focus:outline-none focus:border-rose-500 text-right"
              />
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setRejectModalData(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                onClick={handleRejectTransfer}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                تأكيد الرفض
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
