import { useState, useEffect, useCallback } from 'react'
import ImporterSidebar from '../../../components/dashboard/ImporterSidebar'
import DashboardFooterBar from '../../../components/common/DashboardFooterBar'
import ProtectedImage from '../../../components/common/ProtectedImage'
import { useNotifications } from '../../../context/NotificationContext'
import { useAuth } from '../../../context/AuthContext'
import authService from '../../../services/authService'
import financeService from '../../../services/financeService'
import api from '../../../services/api'
import {
  Wallet,
  Search,
  Bell,
  X,
  Building2,
  Copy,
  Check,
  UploadCloud,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  FileText,
  Printer
} from 'lucide-react'

export default function ImporterPaymentsPage() {
  const { openNotifications, unreadCount } = useNotifications()
  const { user: authUser } = useAuth() || {}
  const currentUser = authUser || authService.getCurrentUser()

  const [searchTerm, setSearchTerm] = useState('')
  const [transactions, setTransactions] = useState([])
  const [selectedTransferModal, setSelectedTransferModal] = useState(null)
  const [showDirectTransferModal, setShowDirectTransferModal] = useState(false)
  const [toastMessage, setToastMessage] = useState(null)
  const [copiedIban, setCopiedIban] = useState(false)
  const [selectedReceiptFile, setSelectedReceiptFile] = useState(null)
  const [submittingTransfer, setSubmittingTransfer] = useState(false)
  const [shipmentsList, setShipmentsList] = useState([])
  const [loadingBankDetails, setLoadingBankDetails] = useState(false)
  const [bankDetailsError, setBankDetailsError] = useState('')
  const [providerBankDetails, setProviderBankDetails] = useState({
    providerName: 'يُحدد حسب الشحنة المختارة',
    bankName: 'يُحدد تلقائياً عند اختيار الشحنة',
    iban: '',
    crNumber: '',
  })

  const fetchProviderBankDetails = useCallback((shipmentRef, notifyOnError = false) => {
    return financeService.getProviderBankDetails(shipmentRef)
      .then((bankRes) => {
        setBankDetailsError('')
        if (bankRes?.data) {
          setProviderBankDetails({
            providerName: bankRes.data.companyName || 'مزود الخدمة المعتمد',
            bankName: bankRes.data.bankName || '-',
            iban: bankRes.data.ibanNumber || '-',
            crNumber: bankRes.data.crNumber || '',
          })
        }
      })
      .catch((err) => {
        const msg =
          err?.data?.message ||
          err?.message ||
          'تعذر جلب بيانات الحساب البنكي لمزود الخدمة لهذه الشحنة'
        setBankDetailsError(msg)
        setProviderBankDetails({
          providerName: '-',
          bankName: '-',
          iban: '',
          crNumber: '',
        })
        if (notifyOnError) {
          setToastMessage(msg)
          setTimeout(() => setToastMessage(null), 5000)
        }
      })
      .finally(() => {
        setLoadingBankDetails(false)
      })
  }, [])

  // حالة الفترة التجريبية (3 أيام مجانية) للمستخدم الحالي
  const [trialInfo, setTrialInfo] = useState({
    isActive: null,
    daysRemaining: 0,
    commissionRate: 0.025,
  })

  // بيانات نموذج التحويل البنكي الخارجي
  const [transferData, setTransferData] = useState(() => ({
    shipmentNumber: '',
    currency: 'USD', // USD, DINAR, EUR
    subtotal: '',
    senderBank: '',
    senderName: currentUser?.fullName || currentUser?.companyName || '',
    referenceNumber: '',
    fileName: '',
  }))

  useEffect(() => {
    // الاتصال بالباك إند للتحقق من حالة الـ 3 أيام المجانية للمستخدم
    financeService.getTrialStatus()
      .then((res) => {
        if (res?.data) {
          setTrialInfo({
            isActive: Boolean(res.data.isTrialActive),
            daysRemaining: res.data.daysRemaining ?? 0,
            commissionRate: res.data.commissionRate ?? 0.025,
          })
        } else {
          setTrialInfo({ isActive: false, daysRemaining: 0, commissionRate: 0.025 })
        }
      })
      .catch(() => {
        setTrialInfo({ isActive: false, daysRemaining: 0, commissionRate: 0.025 })
      })

    financeService.getMyTransfers()
      .then((res) => {
        const list = res?.data || []
        if (Array.isArray(list)) {
          const statusConfig = {
            SUBMITTED_TO_ADMIN: { label: 'في انتظار تدقيق الإدارة', bg: '#FEF3C7', color: '#D97706' },
            APPROVED_BY_ADMIN_PENDING_PROVIDER: { label: 'معتمد إدارياً - بانتظار تأكيد المزود', bg: '#E0F2FE', color: '#0284C7' },
            CONFIRMED_BY_PROVIDER: { label: 'مؤكد من المزود ومفعّل', bg: '#E6F9F0', color: '#009F65' },
            REJECTED_BY_ADMIN: { label: 'مرفوض من الإدارة', bg: '#FEE2E2', color: '#DC2626' },
            REJECTED_BY_PROVIDER: { label: 'مرفوض من المزود', bg: '#FEE2E2', color: '#DC2626' },
          }

          const mapped = list.map((tx) => {
            const conf = statusConfig[tx.status] || { label: tx.status, bg: '#F3F4F6', color: '#4B5563' }
            const symbol = tx.currency === 'DINAR' ? 'د.أ' : tx.currency === 'EUR' ? '€' : '$'
            const formattedAmt = tx.currency === 'USD'
              ? `$${(tx.transferAmount || 0).toLocaleString()}`
              : `${(tx.transferAmount || 0).toLocaleString()} ${symbol}`

            return {
              id: tx.transferRefNumber || `TRX-${tx.id.substring(0, 6)}`,
              date: (tx.transferDate || tx.createdAt || '').split('T')[0],
              description: `سداد شحنة ${tx.invoice?.shipment?.trackingNumber || 'لوجستية'} (تحويل بنكي خارجي)`,
              shipmentNumber: tx.invoice?.shipment?.trackingNumber || '',
              invoiceNumber: tx.invoice?.invoiceNumber || '',
              route: tx.invoice?.shipment
                ? `${tx.invoice.shipment.originName || 'المصدر'} ← ${tx.invoice.shipment.destName || 'الوجهة'}`
                : '',
              senderBank: tx.senderBankName || '-',
              senderAccountName: tx.senderAccountName || '-',
              recipientName: tx.recipientName || '',
              recipientBankName: tx.recipientBankName || '',
              recipientIban: tx.recipientIban || '',
              receiptUrl: tx.receiptFileUrl || '',
              rejectionReason: tx.rejectionReason || '',
              currency: tx.currency || 'USD',
              currencySymbol: symbol,
              subtotal: tx.subtotalAmount || 0,
              commissionRate: tx.commissionRate || 0,
              commissionAmount: tx.commissionAmount || 0,
              isTrial: tx.isTrialPeriod,
              amount: formattedAmt,
              amountNum: tx.transferAmount || 0,
              status: conf.label,
              statusBg: conf.bg,
              statusColor: conf.color,
            }
          })
          setTransactions(mapped)
        }
      })
      .catch(() => {})

    api.get('/shipments')
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : []
        setShipmentsList(list)
        if (list.length > 0) {
          const first = list[0]
          const invoiceBase = Number(first.invoice?.subtotal || first.invoice?.totalAmount || 0)
          setTransferData((prev) => ({
            ...prev,
            shipmentNumber: prev.shipmentNumber || first.trackingNumber || first.id,
            subtotal: prev.subtotal || (invoiceBase > 0 ? String(invoiceBase) : ''),
          }))
          fetchProviderBankDetails(first.id, false)
        } else {
          financeService.getPlatformBankAccounts()
            .then((accRes) => {
              const firstAcc = Array.isArray(accRes?.data) ? accRes.data[0] : null
              if (firstAcc) {
                setBankDetailsError('')
                setProviderBankDetails({
                  providerName: firstAcc.accountName || 'حساب منصة MEYNAA المعتمد',
                  bankName: firstAcc.bankNameAr || firstAcc.bankName || '-',
                  iban: firstAcc.ibanNumber || '-',
                  crNumber: '',
                })
              }
            })
            .catch((err) => {
              setBankDetailsError(
                err?.data?.message ||
                  err?.message ||
                  'تعذر جلب الحسابات البنكية المعتمدة للمنصة'
              )
            })
        }
      })
      .catch(() => {})
  }, [fetchProviderBankDetails])

  const copyIban = () => {
    if (!providerBankDetails.iban || providerBankDetails.iban === '-') return
    navigator.clipboard.writeText(providerBankDetails.iban)
    setCopiedIban(true)
    setTimeout(() => setCopiedIban(false), 2500)
  }

  const handleShipmentChange = (val) => {
    const trimmed = val.trim()
    const matched = shipmentsList.find((s) => s.trackingNumber === trimmed || s.id === trimmed)
    const invoiceBase = matched ? Number(matched.invoice?.subtotal || matched.invoice?.totalAmount || 0) : 0
    setTransferData((prev) => ({
      ...prev,
      shipmentNumber: val,
      subtotal: invoiceBase > 0 ? String(invoiceBase) : '',
    }))
    if (!trimmed) {
      setBankDetailsError('')
      setLoadingBankDetails(false)
      setProviderBankDetails({
        providerName: 'يُحدد حسب الشحنة المختارة',
        bankName: 'يُحدد تلقائياً عند اختيار الشحنة',
        iban: '',
        crNumber: '',
      })
      return
    }
    const targetRef = matched ? matched.id : trimmed
    setBankDetailsError('')
    setLoadingBankDetails(true)
    fetchProviderBankDetails(targetRef, true)
  }

  // حساب العمولة والإجمالي بناء على العملة والفترة التجريبية
  const getCurrencySymbol = (curr) => {
    switch (curr) {
      case 'DINAR': return 'د.أ'
      case 'EUR': return '€'
      case 'USD':
      default: return '$'
    }
  }

  const basePrice = parseFloat(transferData.subtotal) || 0
  const effectiveCommissionRate = trialInfo.isActive ? 0.0 : 0.025
  const commissionAmount = parseFloat((basePrice * effectiveCommissionRate).toFixed(2))
  const totalAmount = parseFloat((basePrice + commissionAmount).toFixed(2))
  const currencySymbol = getCurrencySymbol(transferData.currency)
  const formatAmount = (val, sym) => {
    const num = Number(val || 0)
    const formatted = num.toLocaleString('en-US', {
      minimumFractionDigits: num % 1 !== 0 ? 2 : 0,
      maximumFractionDigits: 2,
    })
    return sym === '$' ? `$${formatted}` : `${formatted} ${sym}`
  }

  const filteredTransactions = transactions.filter((tx) =>
    tx.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    tx.description.includes(searchTerm) ||
    tx.date.includes(searchTerm) ||
    tx.amount.includes(searchTerm)
  )

  const handleSubmitTransferToAdmin = async (e) => {
    e.preventDefault()
    if (submittingTransfer) return
    if (!selectedReceiptFile) {
      setToastMessage('يرجى إرفاق صورة أو ملف إشعار التحويل البنكي أولاً')
      setTimeout(() => setToastMessage(null), 4000)
      return
    }
    setSubmittingTransfer(true)
    const refNum = transferData.referenceNumber
      ? transferData.referenceNumber.trim()
      : `TRX-${Date.now().toString().slice(-6)}`

    try {
      const formData = new FormData()
      if (transferData.shipmentNumber.trim()) {
        formData.append('invoiceId', transferData.shipmentNumber.trim())
      }
      if (selectedReceiptFile) {
        formData.append('receiptFile', selectedReceiptFile)
      }
      formData.append('currency', transferData.currency)
      formData.append('subtotalAmount', basePrice)
      formData.append('transferAmount', totalAmount)
      formData.append('senderBankName', transferData.senderBank)
      formData.append('senderAccountName', transferData.senderName)
      formData.append('transferRefNumber', refNum)
      formData.append('transferDate', new Date().toISOString())

      const res = await financeService.submitTransferToAdmin(formData)

      const newTx = {
        id: refNum,
        date: new Date().toISOString().split('T')[0],
        description: `سداد شحنة ${transferData.shipmentNumber || 'لوجستية'} (تحويل بنكي خارجي)`,
        shipmentNumber: transferData.shipmentNumber || '',
        invoiceNumber: '',
        route: '',
        senderBank: transferData.senderBank || '-',
        senderAccountName: transferData.senderName || '-',
        recipientName: providerBankDetails.providerName || '',
        recipientBankName: providerBankDetails.bankName || '',
        recipientIban: providerBankDetails.iban || '',
        receiptUrl: res?.data?.receiptFileUrl || '',
        rejectionReason: '',
        currency: transferData.currency,
        currencySymbol,
        subtotal: basePrice,
        commissionRate: effectiveCommissionRate,
        commissionAmount,
        isTrial: Boolean(trialInfo.isActive),
        amount: transferData.currency === 'USD' ? `$${totalAmount.toLocaleString()}` : `${totalAmount.toLocaleString()} ${currencySymbol}`,
        amountNum: totalAmount,
        status: 'في انتظار تدقيق الإدارة',
        statusBg: '#FEF3C7',
        statusColor: '#D97706'
      }

      setTransactions((prev) => [newTx, ...prev])
      setShowDirectTransferModal(false)
      setSelectedReceiptFile(null)
      setTransferData((prev) => ({ ...prev, subtotal: '', referenceNumber: '', fileName: '' }))
      setToastMessage('تم إرسال إشعار التحويل البنكي الخارجي إلى إدارة المنصة للتدقيق بنجاح!')
      setTimeout(() => setToastMessage(null), 5500)
    } catch (err) {
      setToastMessage(err?.message || 'تعذر إرسال إشعار التحويل، تأكد من وجود شحنة مرتبطة وحاول مجدداً.')
      setTimeout(() => setToastMessage(null), 5500)
    } finally {
      setSubmittingTransfer(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-[#F0F3F8] relative overflow-hidden font-almarai" dir="rtl">
      {/* Decorative Orange Disc at Top-Left Corner */}
      <div
        className="hidden lg:block absolute -top-14 -left-14 w-32 h-32 rounded-full bg-[#FB8731] pointer-events-none z-20"
        aria-hidden="true"
      ></div>

      {/* Decorative Warm Orange Shape at Bottom-Right Corner */}
      <div
        className="hidden lg:block absolute -bottom-16 right-[300px] w-72 h-44 bg-[#FB8731]/80 rounded-[40px] rotate-12 pointer-events-none z-0 blur-xs"
        aria-hidden="true"
      ></div>

      {/* Importer Sidebar */}
      <ImporterSidebar activePath="/importer/payments" />

      {/* Main Content Area */}
      <main className="flex-1 mr-0 lg:mr-[270px] xl:mr-[320px] p-4 sm:p-8 space-y-6 relative z-10 min-w-0">
        {/* Top Header Bar */}
        <header className="bg-white rounded-2xl pl-6 pr-16 lg:pr-8 lg:pl-8 pt-14 pb-4 lg:pt-8 lg:pb-5 border border-gray-100 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-right">
            <div className="w-10 h-10 rounded-xl border border-[#FB8731]/30 bg-[#FFF7ED] flex items-center justify-center text-[#FB8731]">
              <Wallet className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <h1 className="text-base font-black text-[#011222]">المدفوعات والحسابات</h1>
              <p className="text-[11px] text-gray-400 font-medium">سداد دفعات الشحن عبر التحويل البنكي الخارجي بنسبة 100%</p>
            </div>
          </div>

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

        {/* شريط حالة العمولة والفترة التجريبية */}
        {trialInfo.isActive === true && (
          <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-white border border-emerald-200 rounded-2xl p-4 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="text-right">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-emerald-900">أنت في الفترة التجريبية المجانية (3 أيام)!</span>
                  <span className="bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    متبقي {trialInfo.daysRemaining} يوم
                  </span>
                </div>
                <p className="text-[11px] text-emerald-700 font-medium mt-0.5">
                  عمولة المنصة المطبقة على حسابك حالياً هي <strong className="text-emerald-900">0.0% مجاناً</strong> على كافة التحويلات.
                </p>
              </div>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-white px-3 py-1.5 rounded-xl border border-emerald-200 shadow-2xs">
              <Clock className="w-3.5 h-3.5" />
              <span>عمولة 0.0%</span>
            </span>
          </div>
        )}
        {trialInfo.isActive === false && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="text-right">
                <span className="text-xs font-black text-blue-900">حساب مفعّل - عمولة المنصة القياسية 2.5%</span>
                <p className="text-[11px] text-blue-700 font-medium mt-0.5">
                  يتم احتساب عمولة 2.5% على إجمالي قيمة التحويل البنكي الخارجي للشحنات.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* تنبيه إرشادي بارز حول آلية التحويل الخارجي وتسلسل الاعتماد */}
        <div className="bg-[#FFF8F1] border border-[#FB8731]/40 rounded-2xl p-4 flex items-start gap-3.5 text-right shadow-xs">
          <div className="w-9 h-9 rounded-xl bg-[#FB8731]/15 text-[#FB8731] flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <h2 className="text-xs font-black text-[#011222]">التحويل المالي خارج المنصة 100% (تسلسل الاعتماد: إدارة ثم مزود)</h2>
            <p className="text-[11px] text-gray-600 font-medium leading-relaxed mt-1">
              المنصة لا تخصم أي أموال داخلية. تقوم بالتحويل من تطبيقك البنكي أو الصراف الآلي مباشرة لآيبان مزود الخدمة، ثم ترفع إشعار التحويل هنا. <strong className="text-[#011222]">يصل الإشعار أولاً لإدارة المنصة للتدقيق والتأكد من العمولة، ثم يحال تلقائياً لمزود الخدمة</strong> لمطابقته مع حسابه البنكي وتفعيل الشحنة.
            </p>
          </div>
        </div>

        {/* 3 Metric Cards Row */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-[#F4FDF7] rounded-[24px] p-6 border border-emerald-100/80 shadow-xs text-center flex flex-col items-center justify-center min-h-[160px]">
            <span className="text-xs font-bold text-gray-500 mb-1.5 block">إجمالي الحوالات والمدفوعات</span>
            <span className="text-3xl lg:text-4xl font-black text-[#009F65] leading-none font-sans block">
              ${transactions.reduce((acc, t) => acc + Number(t.amountNum || 0), 0).toLocaleString()}
            </span>
            <span className="text-xs font-bold text-[#009F65] mt-3 block">
              {trialInfo.isActive === true
                ? 'الفترة التجريبية مفعلة (عمولة 0.0%)'
                : trialInfo.isActive === false
                  ? 'العمولة القياسية المطبقة (2.5%)'
                  : 'جاري التحقق من حالة الحساب...'}
            </span>
          </div>

          <div className="bg-white rounded-[24px] p-6 border border-gray-100 shadow-xs text-center flex flex-col items-center justify-center min-h-[160px]">
            <span className="text-xs font-bold text-gray-500 mb-1.5 block">العملات المدعومة</span>
            <div className="flex items-center justify-center gap-2 mt-2">
              <span className="px-3 py-1 bg-gray-100 rounded-lg text-xs font-black text-[#011222]">USD ($)</span>
              <span className="px-3 py-1 bg-gray-100 rounded-lg text-xs font-black text-[#011222]">دينار (د.أ)</span>
              <span className="px-3 py-1 bg-gray-100 rounded-lg text-xs font-black text-[#011222]">EUR (€)</span>
            </div>
            <span className="text-xs font-bold text-[#0284C7] mt-3 block">
              تحويلات بنكية مباشرة
            </span>
          </div>

          {/* كرت التحويل البنكي الخارجي */}
          <div className="bg-white rounded-[24px] p-6 border border-orange-200/80 shadow-xs text-center flex flex-col items-center justify-center min-h-[160px]">
            <span className="text-xs font-bold text-gray-600 mb-1 block">السداد البنكي الخارجي</span>
            <p className="text-[11px] text-[#64748B] font-medium mb-3">
              تحويل مباشر خارج الموقع ورفع الإشعار للإدارة
            </p>
            <button
              onClick={() => setShowDirectTransferModal(true)}
              className="w-full bg-[#FB8731] hover:bg-[#e67520] text-white text-xs font-bold py-2.5 px-4 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              <span>رفع إشعار تحويل بنكي خارجي</span>
            </button>
          </div>
        </section>

        {/* Main Card: سجل المعاملات */}
        <section className="bg-white rounded-[24px] p-6 border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base lg:text-lg font-black text-[#011222]">سجل الحوالات البنكية الخارجية</h2>
              <p className="text-[11px] text-gray-400 mt-0.5">متابعة حالة اعتماد الإشعارات من قِبل الإدارة ثم مزودي الخدمة</p>
            </div>
            <button
              onClick={() => setShowDirectTransferModal(true)}
              className="bg-[#011222] hover:bg-[#021f3d] text-white text-xs font-bold py-2 px-4 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Building2 className="w-3.5 h-3.5 text-[#FB8731]" />
              <span>إرسال إشعار تحويل جديد</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-gray-100 text-[11px] font-bold text-gray-400">
                  <th className="py-3 px-4">رقم العملية</th>
                  <th className="py-3 px-4">التاريخ</th>
                  <th className="py-3 px-4">تفاصيل الشحنة</th>
                  <th className="py-3 px-4 text-center">العملة والعمولة</th>
                  <th className="py-3 px-4">المبلغ الإجمالي المحول</th>
                  <th className="py-3 px-4 text-center">حالة الاعتماد المتسلسل</th>
                  <th className="py-3 px-4 text-center">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-xs">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-[#011222]">{tx.id}</td>
                    <td className="py-3.5 px-4 text-gray-500 font-mono text-[11px]">{tx.date}</td>
                    <td className="py-3.5 px-4 font-bold text-[#011222]">
                      <div>{tx.description}</div>
                      <span className="text-[10px] text-gray-400 font-normal">تحويل بنكي حقيقي لحساب المزود</span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex flex-col items-center">
                        <span className="font-bold text-[#011222] text-[11px]">
                          {tx.currency === 'USD' ? 'دولار ($)' : tx.currency === 'DINAR' ? 'دينار (د.أ)' : 'يورو (€)'}
                        </span>
                        <span className={`text-[10px] font-bold ${tx.isTrial ? 'text-emerald-600' : 'text-blue-600'}`}>
                          {tx.isTrial ? 'فترة تجريبية (0%)' : 'عمولة منصة (2.5%)'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-black font-mono text-[#011222] text-sm">
                      {tx.amount}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className="inline-block px-3 py-1 rounded-full text-[11px] font-bold"
                        style={{ backgroundColor: tx.statusBg, color: tx.statusColor }}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedTransferModal(tx)}
                        className="text-[#FB8731] hover:underline font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>معاينة</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filteredTransactions.length === 0 && (
              <div className="text-center py-12 flex flex-col items-center justify-center">
                <div className="w-12 h-12 rounded-2xl bg-[#FFF7ED] text-[#FB8731] flex items-center justify-center mb-3">
                  <Wallet className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-[#011222]">لا توجد حوالات أو معاملات مسجلة بعد</p>
                <p className="text-xs text-gray-500 mt-1 max-w-sm">
                  ستظهر هنا كافة إيصالات السداد والحوالات البنكية الخارجية المعتمدة لشحناتك مع إمكانية تحميل الفواتير.
                </p>
                <button
                  onClick={() => setShowDirectTransferModal(true)}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-[#FB8731] text-white text-xs font-bold rounded-xl hover:bg-[#e07220] transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>رفع إشعار تحويل بنكي جديد</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Footer Bar */}
        <DashboardFooterBar />
      </main>

      {/* Modal: رفع إشعار تحويل بنكي خارجي لمزود الخدمة (يصل للأدمن أولاً) */}
      {showDirectTransferModal && (
        <div className="fixed inset-0 z-50 bg-[#011222]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full text-right shadow-2xl border border-gray-100 flex flex-col max-h-[90vh] overflow-hidden">
            {/* Fixed Modal Header */}
            <div className="flex items-center justify-between p-5 pb-3 border-b border-gray-100 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#FFF7ED] text-[#FB8731] flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-black text-[#011222]">رفع إشعار تحويل بنكي خارجي</h3>
                  <p className="text-[11px] text-gray-400 font-medium">التحويل يتم خارج المنصة بنكياً ويُدقق من الإدارة أولاً</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDirectTransferModal(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Modal Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* بطاقة الحساب البنكي لمزود الخدمة المستلم */}
              <div className="bg-[#011222] text-white rounded-2xl p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <span className="text-gray-400 shrink-0">المستفيد:</span>
                  <span className="font-bold text-white truncate">
                    {loadingBankDetails ? 'جاري التحميل...' : providerBankDetails.providerName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <span className="text-gray-400 shrink-0">البنك المستلم:</span>
                  <span className="font-bold text-white truncate">
                    {loadingBankDetails ? 'جاري التحميل...' : providerBankDetails.bankName}
                  </span>
                </div>
                <div className="bg-white/10 rounded-xl p-3 border border-white/15 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] text-gray-300 block">رقم الآيبان الرسمي (IBAN):</span>
                    {loadingBankDetails ? (
                      <span className="text-xs font-bold text-white/80 block mt-0.5 tracking-normal">
                        جاري جلب بيانات الحساب...
                      </span>
                    ) : providerBankDetails.iban && providerBankDetails.iban !== '-' ? (
                      <span
                        dir="ltr"
                        className="font-mono text-xs sm:text-sm font-bold text-white tracking-wider block mt-0.5 break-all text-left"
                      >
                        {providerBankDetails.iban}
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-white/90 block mt-0.5 tracking-normal">
                        {bankDetailsError ? 'تعذر استرجاع الآيبان لهذه الشحنة' : 'سيظهر عند اختيار الشحنة'}
                      </span>
                    )}
                  </div>
                  {!loadingBankDetails && providerBankDetails.iban && providerBankDetails.iban !== '-' && (
                    <button
                      type="button"
                      onClick={copyIban}
                      className="bg-[#FB8731] hover:bg-[#e67520] text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                    >
                      {copiedIban ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedIban ? 'تم النسخ' : 'نسخ الآيبان'}</span>
                    </button>
                  )}
                </div>
                {bankDetailsError && (
                  <div className="bg-rose-500/20 border border-rose-400/40 text-rose-100 rounded-xl px-3 py-2 text-[11px] font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
                    <span>{bankDetailsError}</span>
                  </div>
                )}
              </div>

              {shipmentsList.length === 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-[11px] text-blue-900 font-bold leading-relaxed">
                  ملاحظة: لا توجد شحنات مسندة لحسابك حالياً. يلزم وجود شحنة قائمة أو ترسية طلب تسعير (RFQ) لربط التحويل بحساب مزود الخدمة، أو يمكنك مراجعة بيانات حساب المنصة المعتمد أعلاه.
                </div>
              )}

              <form id="direct-transfer-form" onSubmit={handleSubmitTransferToAdmin} className="space-y-3.5 text-xs font-bold">
                {/* اختيار العملة المدعومة */}
                <div>
                  <label className="block text-gray-700 mb-1.5">عملة التحويل المالي</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'USD', name: 'دولار أمريكي', sym: '$' },
                      { id: 'DINAR', name: 'دينار أردني', sym: 'د.أ' },
                      { id: 'EUR', name: 'يورو', sym: '€' },
                    ].map((cur) => (
                      <button
                        key={cur.id}
                        type="button"
                        onClick={() => setTransferData({ ...transferData, currency: cur.id })}
                        className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                          transferData.currency === cur.id
                            ? 'border-[#FB8731] bg-[#FFF8F1] text-[#FB8731] font-black'
                            : 'border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100'
                        }`}
                      >
                        <span className="block text-xs">{cur.name}</span>
                        <span className="font-mono text-[11px]">{cur.sym}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-gray-700 mb-1">رقم الشحنة أو الفاتورة</label>
                    {shipmentsList.length > 0 ? (
                      <select
                        value={transferData.shipmentNumber}
                        onChange={(e) => handleShipmentChange(e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-xs text-right font-mono focus:outline-none focus:border-[#FB8731]"
                      >
                        {shipmentsList.map((s) => (
                          <option key={s.id} value={s.trackingNumber || s.id}>
                            {s.trackingNumber || s.id} ({s.originName || 'المصدر'} ← {s.destName || 'الوجهة'})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        placeholder="مثال: SHN-2026-001"
                        value={transferData.shipmentNumber}
                        onChange={(e) => handleShipmentChange(e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-xs text-right font-mono focus:outline-none focus:border-[#FB8731]"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-gray-700 mb-1">قيمة الشحن الأساسية ({currencySymbol})</label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      dir="ltr"
                      required
                      placeholder="أدخل المبلغ الأساسي"
                      value={transferData.subtotal}
                      onChange={(e) => setTransferData({ ...transferData, subtotal: e.target.value })}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-xs text-left font-mono focus:outline-none focus:border-[#FB8731]"
                    />
                  </div>
                </div>

                {/* حاسبة العمولة والإجمالي الواجب تحويله */}
                <div className="bg-gray-50 rounded-2xl p-3 border border-gray-200 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between text-gray-600">
                    <span>سعر الشحنة الأساسي:</span>
                    <span dir="ltr" className="font-mono font-bold text-[#011222]">
                      {formatAmount(basePrice, currencySymbol)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <span>عمولة المنصة:</span>
                      {trialInfo.isActive ? (
                        <span className="bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded text-[10px] font-bold">
                          (مجاناً - أول 3 أيام 0%)
                        </span>
                      ) : (
                        <span className="text-gray-500 text-[10px]">(2.5%)</span>
                      )}
                    </span>
                    <span dir="ltr" className="font-mono font-bold text-emerald-600">
                      {trialInfo.isActive ? formatAmount(0, currencySymbol) : formatAmount(commissionAmount, currencySymbol)}
                    </span>
                  </div>
                  <div className="border-t border-gray-200 pt-1.5 flex items-center justify-between text-xs font-black text-[#011222]">
                    <span>المبلغ المطلوب تحويله بنكياً:</span>
                    <span dir="ltr" className="font-mono text-[#FB8731] text-sm">
                      {formatAmount(totalAmount, currencySymbol)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-gray-700 mb-1">اسم بنكك الذي حولت منه</label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: مصرف الإنماء"
                      value={transferData.senderBank}
                      onChange={(e) => setTransferData({ ...transferData, senderBank: e.target.value })}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-xs text-right focus:outline-none focus:border-[#FB8731]"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-700 mb-1">رقم الحوالة البنكية (من الإيصال)</label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: TXN-984210"
                      value={transferData.referenceNumber}
                      onChange={(e) => setTransferData({ ...transferData, referenceNumber: e.target.value })}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-xs text-right font-mono focus:outline-none focus:border-[#FB8731]"
                    />
                  </div>
                </div>

                {/* رفع ملف إشعار التحويل الخارجي */}
                <div>
                  <label className="block text-gray-700 mb-1">صورة إشعار أو وصل التحويل البنكي (JPG, PNG, PDF)</label>
                  <div className="border-2 border-dashed border-gray-300 hover:border-[#FB8731] rounded-2xl p-4 text-center cursor-pointer transition-colors bg-gray-50/50">
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      id="receipt-file-input"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) {
                          setSelectedReceiptFile(file)
                          setTransferData({ ...transferData, fileName: file.name })
                        }
                      }}
                    />
                    <label htmlFor="receipt-file-input" className="cursor-pointer block">
                      <UploadCloud className="w-7 h-7 mx-auto text-[#FB8731] mb-1.5" />
                      <span className="text-xs font-bold text-gray-700 block">
                        {transferData.fileName ? transferData.fileName : 'انقر لرفع صورة إشعار الحوالة البنكية'}
                      </span>
                      <span className="text-[10px] text-gray-400 block mt-0.5">الحد الأقصى 10 ميجابايت</span>
                    </label>
                  </div>
                </div>

                {/* تنبيه تسلسل الاعتماد للأدمن أولاً */}
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-[11px] text-amber-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>سيصل إشعار التحويل إلى إدارة المنصة أولاً للتدقيق والاعتماد قبل إحالته للمزود.</span>
                </div>
              </form>
            </div>

            {/* Sticky Bottom Action Footer */}
            <div className="p-5 pt-3 border-t border-gray-100 bg-white shrink-0 flex items-center gap-3 text-xs font-bold">
              <button
                type="submit"
                form="direct-transfer-form"
                disabled={submittingTransfer}
                className="flex-1 bg-[#FB8731] hover:bg-[#e67520] text-white py-3 rounded-xl font-bold transition-colors shadow-xs cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{submittingTransfer ? 'جاري الإرسال...' : 'إرسال الإشعار لتدقيق الإدارة'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowDirectTransferModal(false)}
                className="px-5 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 cursor-pointer shrink-0"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: معاينة الفاتورة وإشعار التحويل البنكي */}
      {selectedTransferModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تفاصيل إشعار التحويل البنكي والفاتورة"
          className="fixed inset-0 z-50 bg-[#011222]/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedTransferModal(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 text-right shadow-2xl border border-gray-100 space-y-5 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] text-[#FB8731] flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#011222]">تفاصيل الفاتورة وإشعار التحويل</h3>
                  <p className="text-[11px] text-gray-500 font-mono">
                    مرجع: {selectedTransferModal.id} • {selectedTransferModal.date}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق النافذة"
                onClick={() => setSelectedTransferModal(null)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#F8FAFC] rounded-2xl p-4 border border-gray-200/70 space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">الحالة الحالية:</span>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                  style={{ backgroundColor: selectedTransferModal.statusBg, color: selectedTransferModal.statusColor }}
                >
                  {selectedTransferModal.status}
                </span>
              </div>
              {selectedTransferModal.shipmentNumber && (
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">رقم الشحنة:</span>
                  <span className="font-mono font-bold text-[#0284C7]">{selectedTransferModal.shipmentNumber}</span>
                </div>
              )}
              {selectedTransferModal.invoiceNumber && (
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">رقم الفاتورة:</span>
                  <span className="font-mono font-bold text-[#011222]">{selectedTransferModal.invoiceNumber}</span>
                </div>
              )}
              {selectedTransferModal.route && (
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">المسار:</span>
                  <span className="font-bold text-[#011222]">{selectedTransferModal.route}</span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">المبلغ الأساسي:</span>
                <span className="font-mono font-bold text-[#011222]" dir="ltr">
                  {formatAmount(selectedTransferModal.subtotal, selectedTransferModal.currencySymbol)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">عمولة المنصة:</span>
                <span className="font-mono font-bold text-emerald-700" dir="ltr">
                  {formatAmount(selectedTransferModal.commissionAmount, selectedTransferModal.currencySymbol)}
                </span>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-gray-200">
                <span className="font-black text-[#011222]">الإجمالي المحول:</span>
                <span className="font-mono font-black text-[#009F65] text-sm" dir="ltr">
                  {selectedTransferModal.amount}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">البنك المحول منه:</span>
                <span className="font-bold text-[#011222]">{selectedTransferModal.senderBank || '-'}</span>
              </div>
              {selectedTransferModal.recipientIban && (
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">آيبان المستفيد:</span>
                  <span className="font-mono font-bold text-[#011222]" dir="ltr">{selectedTransferModal.recipientIban}</span>
                </div>
              )}
              {selectedTransferModal.rejectionReason && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-2.5 text-[11px] font-bold">
                  سبب الرفض: {selectedTransferModal.rejectionReason}
                </div>
              )}
            </div>

            {selectedTransferModal.receiptUrl ? (
              <div className="border-2 border-dashed border-gray-200 rounded-2xl p-3 bg-gray-50/50 text-center">
                <ProtectedImage
                  src={selectedTransferModal.receiptUrl}
                  alt={`إيصال الحوالة ${selectedTransferModal.id}`}
                  className="max-h-56 w-full object-contain rounded-xl mx-auto"
                />
              </div>
            ) : (
              <div className="border border-dashed border-gray-200 rounded-2xl p-4 text-center text-xs text-gray-400">
                لا يوجد مرفق صورة معروض لهذه العملية.
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-[#011222] hover:bg-gray-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>طباعة</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedTransferModal(null)}
                className="px-5 py-2 rounded-xl bg-[#011222] text-white text-xs font-bold hover:bg-[#0E2841] cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
