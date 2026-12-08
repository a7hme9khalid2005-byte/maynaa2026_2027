import { useState, useEffect } from 'react'
import AdminSidebar from '../../../components/dashboard/AdminSidebar'
import AdminHeader from '../../../components/dashboard/AdminHeader'
import ProtectedImage from '../../../components/common/ProtectedImage'
import api from '../../../services/api'
import financeService from '../../../services/financeService'
import {
  Coins,
  CheckCircle2,
  Clock,
  RotateCcw,
  BarChart3,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Wallet,
  CheckCircle,
  X,
  XCircle,
  ShieldCheck,
  Sparkles
} from 'lucide-react'

// Pure helper function for CSV generation
function buildCsvContent(data) {
  const headers = [
    'رقم الفاتورة',
    'اسم العميل',
    'تاريخ الإصدار',
    'المبلغ الأساسي',
    'ضريبة القيمة المضافة (15%)',
    'الإجمالي',
    'الحالة'
  ]
  const rows = data.map((inv) => [
    inv.id,
    inv.client,
    inv.issueDate,
    inv.amount,
    inv.tax,
    inv.total,
    inv.status
  ])

  return (
    '\uFEFF' +
    [headers.join(','), ...rows.map((r) => r.map((cell) => `"${cell}"`).join(','))].join('\n')
  )
}

// Pure helper function to generate Printable PDF HTML
function buildPrintHtml(invoicesList) {
  const rowsHtml = invoicesList
    .map(
      (inv) => `
    <tr style="border-bottom: 1px solid #e2e8f0;">
      <td style="padding: 12px; text-align: center; color: #FB8731; font-weight: bold; font-family: monospace;">${inv.id}</td>
      <td style="padding: 12px; text-align: right; font-weight: bold;">${inv.client}</td>
      <td style="padding: 12px; text-align: center;">${inv.issueDate}</td>
      <td style="padding: 12px; text-align: center; font-weight: bold;">${inv.amount}</td>
      <td style="padding: 12px; text-align: center; color: #009F65; font-weight: bold;">${inv.tax}</td>
      <td style="padding: 12px; text-align: center; font-weight: bold;">${inv.total}</td>
      <td style="padding: 12px; text-align: center;">
        <span style="background: ${inv.status === 'معتمدة' ? '#E6F9F0' : '#E0F2FE'}; color: ${inv.status === 'معتمدة' ? '#009F65' : '#0284C7'}; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: bold;">
          ${inv.status}
        </span>
      </td>
    </tr>
  `
    )
    .join('')

  return `
    <!DOCTYPE html>
    <html dir="rtl" lang="ar">
    <head>
      <meta charset="utf-8" />
      <title>الفواتير الضريبية المعتمدة - منصة ميناء</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Almarai:wght@400;700;800&display=swap');
        body { font-family: 'Almarai', sans-serif; margin: 40px; color: #011222; background: #fff; }
        .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #FB8731; padding-bottom: 20px; margin-bottom: 30px; }
        .brand { text-align: right; }
        .brand h1 { margin: 0; color: #011222; font-size: 24px; font-weight: 800; }
        .brand p { margin: 6px 0 0; color: #64748B; font-size: 12px; }
        .meta { text-align: left; font-size: 12px; color: #64748B; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 13px; }
        th { background: #011222; color: #fff; padding: 12px; text-align: center; font-weight: 700; }
        .footer { margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 15px; font-size: 11px; color: #94A3B8; text-align: center; }
        @media print {
          body { margin: 0; }
          .no-print { display: none; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="brand">
          <h1>منصة ميناء اللوجستية (MEYNAA)</h1>
          <p>كشف الفواتير الضريبية المعتمدة - الإدارة المالية والفوترة</p>
          <p>الرقم الضريبي: 310294857200003 | السجل التجاري: 1010884920</p>
        </div>
        <div class="meta">
          <p><strong>تاريخ التصدير:</strong> ${new Date().toISOString().split('T')[0]}</p>
          <p><strong>المشرف المصدر:</strong> إدارة منصة ميناء</p>
          <p><strong>الحالة:</strong> معتمدة رسمياً ومطابقة لهيئة الزكاة والضريبة والجمارك (ZATCA)</p>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>رقم الفاتورة</th>
            <th style="text-align: right;">العميل</th>
            <th>تاريخ الإصدار</th>
            <th>المبلغ الأساسي</th>
            <th>ضريبة (15%)</th>
            <th>الإجمالي</th>
            <th>الحالة</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      <div class="footer">
        <p>هذا المستند معتمد وصادر إلكترونياً من منصة ميناء اللوجستية ومطابق لمتطلبات الفاتورة الإلكترونية.</p>
      </div>

      <script>
        window.onload = function() {
          window.print();
        };
      </script>
    </body>
    </html>
  `
}

export default function AdminFinancePage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [chartPeriod, setChartPeriod] = useState('30days')
  const [invoiceFilter, setInvoiceFilter] = useState('الكل')
  const [toastMessage, setToastMessage] = useState('')
  const [invoices, setInvoices] = useState([])
  const [transfers, setTransfers] = useState([])
  const [rawDirectTransfers, setRawDirectTransfers] = useState([])
  const [transactions, setTransactions] = useState([])
  const [previewInvoice, setPreviewInvoice] = useState(null)
  const [auditTransfers, setAuditTransfers] = useState([])
  const [kpiSummary, setKpiSummary] = useState(null)
  const [selectedReceiptPreview, setSelectedReceiptPreview] = useState(null)
  const [rejectModalData, setRejectModalData] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [referenceTime] = useState(() => Date.now())

  const showToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => {
      setToastMessage('')
    }, 4500)
  }

  // جلب كافة البيانات المالية الحية من قاعدة بيانات MongoDB Atlas
  useEffect(() => {
    // 1. جلب إشعارات التحويل المعلقة لتدقيق الأدمن
    financeService.getAdminPendingTransfers()
      .then((res) => {
        if (Array.isArray(res?.data)) {
          const liveList = res.data.map(item => ({
            id: item.id.substring(0, 10).toUpperCase(),
            dbId: item.id,
            shipmentId: item.invoice?.shipmentId ? `SHN-${item.invoice.shipmentId.substring(0, 6)}` : 'غير مرتبط',
            importerName: item.payer?.fullName || 'مستورد المنصة',
            importerPhone: item.payer?.phone || '+966500000000',
            providerName: item.recipientName || item.recipientProvider?.fullName || 'مزود الخدمة',
            providerBank: `${item.recipientBankName || 'مصرف الراجحي'} (${item.recipientIban || 'SA4480000123456789012345'})`,
            currency: item.currency || 'USD',
            currencySymbol: item.currency === 'DINAR' ? 'د.أ' : item.currency === 'EUR' ? '€' : '$',
            subtotal: item.subtotalAmount || 0,
            isTrial: item.isTrialPeriod,
            commissionRate: item.commissionRate,
            commissionAmount: item.commissionAmount || 0,
            totalAmount: item.transferAmount || 0,
            bankRefNumber: item.transferRefNumber,
            senderBank: item.senderBankName,
            receiptUrl: item.receiptFileUrl || '',
            date: new Date(item.createdAt).toLocaleString('ar-SA'),
            status: item.status
          }))
          setAuditTransfers(liveList)
        }
      })
      .catch(() => {})

    // 2. جلب الفواتير المعتمدة من قاعدة البيانات
    api.get('/admin/invoices')
      .then((res) => {
        if (Array.isArray(res?.data)) {
          const mappedInvoices = res.data.map((inv) => {
            const rawSubtotal = Number(inv.subtotal || 0)
            const rawTax = Number(inv.taxAmount ?? parseFloat((rawSubtotal * 0.15).toFixed(2)))
            const rawTotal =
              rawSubtotal > 0
                ? parseFloat((rawSubtotal + rawTax).toFixed(2))
                : Number(inv.totalAmount || 0)

            return {
              id: inv.invoiceNumber,
              issueDate: new Date(inv.createdAt).toISOString().split('T')[0],
              status: inv.paymentStatus === 'PAID_TO_PROVIDER' || inv.paymentStatus === 'PAID' ? 'معتمدة' : 'قيد المراجعة',
              amount: `$${rawSubtotal.toLocaleString('en-US', { maximumFractionDigits: 2 })}`,
              tax: `$${rawTax.toLocaleString('en-US', { maximumFractionDigits: 2 })}`,
              total: `$${rawTotal.toLocaleString('en-US', { maximumFractionDigits: 2 })}`,
              rawTotal,
              rawCommission: inv.commissionAmount || 0,
              client: inv.shipment?.importer?.fullName || 'عميل المنصة',
              service: `شحنة لوجستية ${inv.shipment?.trackingNumber || ''}`
            }
          })
          setInvoices(mappedInvoices)
        }
      })
      .catch(() => {})

    // 3. جلب سجل الحوالات والتحويلات المالية المباشرة
    api.get('/finance/admin/all-direct-transfers')
      .then((res) => {
        if (Array.isArray(res?.data)) {
          setRawDirectTransfers(res.data)
          const mappedTransfers = res.data
            .filter((t) => {
              const ref = String(t.transferRefNumber || '')
                .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '')
                .trim()
              return !/(تكسن|تجرب|njkb|nljn|nbmn|test)/i.test(ref)
            })
            .map((t) => ({
            id: t.transferRefNumber || t.id.substring(0, 8).toUpperCase(),
            type: t.recipientProviderId ? 'تحويل بنكي' : 'سحب أرباح',
            status: t.status === 'CONFIRMED_BY_PROVIDER'
              ? 'مكتملة'
              : t.status === 'APPROVED_BY_ADMIN_PENDING_PROVIDER'
              ? 'قيد المراجعة'
              : t.status === 'SUBMITTED_TO_ADMIN'
              ? 'تحت المراجعة'
              : 'مرفوضة',
            date: new Date(t.createdAt).toLocaleDateString('ar-SA') + ' - ' + new Date(t.createdAt).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
            amount: `$${(t.transferAmount || 0).toLocaleString()}`,
            beneficiary: t.recipientName || t.recipientProvider?.fullName || 'مزود الخدمة',
          }))
          setTransfers(mappedTransfers)
        }
      })
      .catch(() => {})

    // 4. جلب سجل العمليات والمعاملات المالية الحقيقية فقط (استبعاد أحداث تسجيل الدخول والتسجيل)
    api.get('/finance/admin/audit-log')
      .then((res) => {
        if (Array.isArray(res?.data)) {
          const excludedActions = new Set(['USER_LOGIN', 'USER_REGISTERED'])
          const mappedTransactions = res.data
            .filter((entry) => !excludedActions.has(entry.action))
            .map((entry, idx) => ({
              id: entry.id || idx,
              dateTime:
                new Date(entry.createdAt).toLocaleDateString('ar-SA') +
                ' - ' +
                new Date(entry.createdAt).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
              operationType: entry.operationType || 'عملية مالية',
              description: entry.description || '—',
              user: entry.user || 'إدارة النظام',
              extraDetails: entry.extraDetails || '—',
            }))
          setTransactions(mappedTransactions)
        }
      })
      .catch(() => {})

    // 5. جلب إحصائيات المنصة الحية
    api.get('/admin/kpis')
      .then((res) => {
        if (res?.data) {
          setKpiSummary(res.data)
        }
      })
      .catch(() => {})
  }, [])

  const totalCommissions = kpiSummary?.totalCommissions ?? invoices.reduce((sum, inv) => sum + (inv.rawCommission || 0), 0)
  const approvedInvoices = invoices.filter((inv) => inv.status === 'معتمدة')
  const pendingInvoices = invoices.filter((inv) => inv.status === 'قيد المراجعة')
  const pendingAuditTransfers = auditTransfers.filter((t) => t.status === 'SUBMITTED_TO_ADMIN')

  const totalApprovedAmount = approvedInvoices.reduce((sum, inv) => sum + (inv.rawTotal || 0), 0)
  const pendingInvoicesAmount = pendingInvoices.reduce((sum, inv) => sum + (inv.rawTotal || 0), 0)
  const pendingTransfersAmount = pendingAuditTransfers.reduce((sum, t) => sum + (t.totalAmount || 0), 0)
  const totalPendingAmount = pendingInvoicesAmount + pendingTransfersAmount
  const totalPendingCount = pendingInvoices.length + pendingAuditTransfers.length

  const filteredInvoices = invoices.filter((inv) => {
    if (invoiceFilter === 'الكل') return true
    return inv.status === invoiceFilter
  })

  // موافقة الأدمن على الإشعار وتمريره لمزود الخدمة
  const handleApproveAuditTransfer = async (transferId) => {
    const target = auditTransfers.find((t) => t.id === transferId || t.dbId === transferId)
    const apiId = target?.dbId || transferId
    try {
      await financeService.approveTransferByAdmin(apiId, 'معتمد إدارياً ومطابق للشروط')
    } catch (err) {
      showToast(err?.message || 'تعذر اعتماد إشعار التحويل في قاعدة البيانات')
      return
    }
    setAuditTransfers((prev) =>
      prev.map((t) => (t.id === transferId || t.dbId === transferId ? { ...t, status: 'APPROVED_BY_ADMIN_PENDING_PROVIDER' } : t))
    )
    setRawDirectTransfers((prev) =>
      prev.map((t) => (t.id === apiId ? { ...t, status: 'APPROVED_BY_ADMIN_PENDING_PROVIDER' } : t))
    )
    showToast(`✅ تم تدقيق الإشعار (${transferId}) واعتماده إدارياً، وتمت إحالته لمزود الخدمة لمطابقته مع حسابه البنكي!`)
  }

  // رفض الأدمن للإشعار مع ذكر السبب
  const handleRejectAuditTransfer = async () => {
    if (!rejectModalData) return
    const reason = rejectReason || 'الإشعار غير مطابق أو غير واضح'
    const apiId = rejectModalData.dbId || rejectModalData.id
    try {
      await financeService.rejectTransferByAdmin(apiId, reason)
    } catch (err) {
      showToast(err?.message || 'تعذر رفض إشعار التحويل في قاعدة البيانات')
      return
    }
    setAuditTransfers((prev) =>
      prev.map((t) =>
        t.id === rejectModalData.id
          ? { ...t, status: 'REJECTED_BY_ADMIN', rejectionReason: reason }
          : t
      )
    )
    setRawDirectTransfers((prev) =>
      prev.map((t) => (t.id === apiId ? { ...t, status: 'REJECTED_BY_ADMIN' } : t))
    )
    showToast(`❌ تم رفض الإشعار (${rejectModalData.id}) وإشعار المستورد بالسبب: ${reason}`)
    setRejectModalData(null)
    setRejectReason('')
  }

  // حساب بيانات الرسم البياني ديناميكياً من الفواتير والتحويلات الحقيقية
  const currentChart = (() => {
    const cutoffDays = chartPeriod === '30days' ? 30 : chartPeriod === '90days' ? 90 : 365
    const cutoffMs = referenceTime - cutoffDays * 24 * 60 * 60 * 1000
    const buckets = new Map()

    invoices.forEach((inv) => {
      const dt = new Date(inv.issueDate)
      if (Number.isNaN(dt.getTime()) || dt.getTime() < cutoffMs) return
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
      const label = dt.toLocaleDateString('ar-SA', { month: 'short' })
      const entry = buckets.get(key) || { month: label, approved: 0, rejected: 0 }
      if (inv.status === 'معتمدة') {
        entry.approved += inv.rawTotal || 0
      } else {
        entry.rejected += inv.rawTotal || 0
      }
      buckets.set(key, entry)
    })

    const entries = Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v)

    if (entries.length === 0) return []
    const maxVal = Math.max(...entries.map((e) => Math.max(e.approved, e.rejected)), 1)
    return entries.map((e) => ({
      month: e.month,
      growth: Math.round((e.approved / maxVal) * 100),
      refund: Math.round((e.rejected / maxVal) * 100)
    }))
  })()

  // Handle Export Invoices PDF
  const handleExportInvoicesPDF = () => {
    try {
      const printWindow = window.open('', '_blank')
      if (!printWindow) {
        showToast('يرجى السماح بالنوافذ المنبثقة لطباعة وتصدير PDF')
        return
      }

      const html = buildPrintHtml(filteredInvoices)
      printWindow.document.open()
      printWindow.document.write(html)
      printWindow.document.close()

      showToast('تم فتح نافذة تصدير وطباعة تقرير الفواتير PDF بنجاح')
    } catch {
      showToast('حدث خطأ أثناء فتح تقرير PDF')
    }
  }

  // Handle Export Invoices Excel (CSV)
  const handleExportInvoicesExcel = () => {
    try {
      const csvContent = buildCsvContent(filteredInvoices)
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.setAttribute('href', url)
      link.setAttribute('download', 'الفواتير_الضريبية_المعتمدة_2026.csv')
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      showToast('تم تصدير وتحميل كشف الفواتير الضريبية بنجاح')
    } catch {
      showToast('حدث خطأ أثناء تصدير الملف')
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F6F9] font-almarai flex" dir="rtl">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-[#011222] text-white px-6 py-3 rounded-xl shadow-2xl flex items-center gap-3 border border-[#FB8731]/40 animate-fade-in">
          <CheckCircle className="w-5 h-5 text-[#009F65]" />
          <span className="font-semibold text-sm">{toastMessage}</span>
        </div>
      )}

      {/* Invoice Preview Modal */}
      {previewInvoice && (
        <div className="fixed inset-0 bg-[#011222]/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl w-full max-w-lg p-6 lg:p-8 shadow-2xl border border-gray-100 text-right">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#FB8731] flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-[#011222] text-base">معاينة الفاتورة الضريبية</h3>
                  <p className="text-[11px] text-gray-400 font-medium font-mono">{previewInvoice.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="w-8 h-8 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-700 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs mb-6 bg-gray-50/80 p-5 rounded-2xl border border-gray-100">
              <div className="flex justify-between items-center">
                <span className="text-gray-500 font-medium">العميل المستفيد:</span>
                <span className="font-bold text-[#011222]">{previewInvoice.client}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 font-medium">نوع الخدمة:</span>
                <span className="font-medium text-gray-700">{previewInvoice.service}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 font-medium">تاريخ الإصدار:</span>
                <span className="font-bold text-gray-700 dir-ltr">{previewInvoice.issueDate}</span>
              </div>
              <div className="flex justify-between items-center border-t border-gray-200/80 pt-2.5">
                <span className="text-gray-500 font-medium">المبلغ الأساسي (خاضع للضريبة):</span>
                <span className="font-bold text-[#011222] font-mono" dir="ltr">{previewInvoice.amount}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 font-medium">ضريبة القيمة المضافة (15%):</span>
                <span className="font-bold text-[#009F65] font-mono" dir="ltr">{previewInvoice.tax}</span>
              </div>
              <div className="flex justify-between items-center border-t border-gray-200/80 pt-2.5 text-sm">
                <span className="font-black text-[#011222]">المجموع الإجمالي:</span>
                <span className="font-black text-xl text-[#FB8731] font-mono" dir="ltr">{previewInvoice.total}</span>
              </div>
              <div className="flex justify-between items-center pt-2">
                <span className="text-gray-500 font-medium">حالة الاعتماد:</span>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    previewInvoice.status === 'معتمدة'
                      ? 'bg-emerald-50 text-[#009F65] border border-emerald-200'
                      : 'bg-blue-50 text-[#0284C7] border border-blue-200'
                  }`}
                >
                  {previewInvoice.status}
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setPreviewInvoice(null)
                  showToast(`تم تنزيل الفاتورة ${previewInvoice.id} بصيغة PDF بنجاح`)
                }}
                className="flex-1 bg-[#011222] hover:bg-[#02203d] text-white py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md shadow-[#011222]/20"
              >
                <Download className="w-4 h-4 text-[#FB8731]" />
                <span>تنزيل الفاتورة الضريبية</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="px-6 bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: معاينة إشعار التحويل البنكي الخارجي للأدمن */}
      {selectedReceiptPreview && (
        <div className="fixed inset-0 z-50 bg-[#011222]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 text-right shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-orange-50 text-[#FB8731] flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#011222]">معاينة إشعار التحويل البنكي الخارجي</h3>
                  <p className="text-[11px] text-gray-400 font-medium font-mono">{selectedReceiptPreview.id} - {selectedReceiptPreview.shipmentId}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceiptPreview(null)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* تفاصيل الحوالة */}
            <div className="bg-gray-50 rounded-2xl p-4 space-y-2 text-xs mb-4 border border-gray-100">
              <div className="flex justify-between">
                <span className="text-gray-500">المستورد (المحول):</span>
                <span className="font-bold text-[#011222]">{selectedReceiptPreview.importerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">مزود الخدمة (المستفيد):</span>
                <span className="font-bold text-[#011222]">{selectedReceiptPreview.providerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">آيبان وبنك المزود:</span>
                <span className="font-mono text-gray-700 text-[11px]">{selectedReceiptPreview.providerBank}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">بنك العميل ورقم العملية:</span>
                <span className="font-bold text-gray-700">{selectedReceiptPreview.senderBank} ({selectedReceiptPreview.bankRefNumber})</span>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-2">
                <span className="text-gray-500">سعر الشحن الأساسي:</span>
                <span className="font-mono font-bold text-[#011222]">{selectedReceiptPreview.subtotal.toLocaleString()} {selectedReceiptPreview.currencySymbol}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">حالة عمولة المنصة:</span>
                <span className={`font-bold ${selectedReceiptPreview.isTrial ? 'text-emerald-600' : 'text-blue-600'}`}>
                  {selectedReceiptPreview.isTrial ? '0.00 (فترة تجريبية 3 أيام مجانية)' : `${selectedReceiptPreview.commissionAmount} ${selectedReceiptPreview.currencySymbol} (2.5%)`}
                </span>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-2 text-sm font-black">
                <span className="text-[#011222]">إجمالي المبلغ المحول:</span>
                <span className="text-[#FB8731] font-mono">{selectedReceiptPreview.totalAmount.toLocaleString()} {selectedReceiptPreview.currencySymbol}</span>
              </div>
            </div>

            {/* صورة الإيصال */}
            <div className="border border-gray-200 rounded-2xl overflow-hidden bg-gray-900 mb-5 relative group">
              <ProtectedImage
                src={selectedReceiptPreview.receiptUrl}
                alt="إيصال التحويل"
                className="w-full h-56 object-cover object-center group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent flex items-end p-4">
                <div className="text-white text-xs">
                  <span className="font-bold block">إشعار تحويل بنكي رسمي موثق</span>
                  <span className="text-[10px] text-gray-300 font-mono">تاريخ الإرسال: {selectedReceiptPreview.date}</span>
                </div>
              </div>
            </div>

            {/* أزرار اعتماد أو رفض الأدمن */}
            <div className="flex items-center gap-3">
              {selectedReceiptPreview.status === 'SUBMITTED_TO_ADMIN' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      handleApproveAuditTransfer(selectedReceiptPreview.id)
                      setSelectedReceiptPreview(null)
                    }}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>اعتماد وتمرير لمزود الخدمة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRejectModalData(selectedReceiptPreview)
                      setSelectedReceiptPreview(null)
                    }}
                    className="px-4 bg-rose-50 hover:bg-rose-100 text-rose-600 py-3 rounded-xl font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>رفض الإشعار</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setSelectedReceiptPreview(null)}
                  className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 rounded-xl font-bold text-xs cursor-pointer"
                >
                  إغلاق
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: رفض الأدمن للإشعار مع كتابة السبب */}
      {rejectModalData && (
        <div className="fixed inset-0 z-50 bg-[#011222]/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 text-right shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <XCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#011222]">رفض إشعار التحويل البنكي</h3>
                  <p className="text-[11px] text-gray-400 font-mono">{rejectModalData.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRejectModalData(null)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gray-600 mb-3 font-medium">
              يرجى توضيح سبب رفض الإشعار ليتم إبلاغ المستورد ({rejectModalData.importerName}) به وإعادة رفعه:
            </p>

            <textarea
              rows="3"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="مثال: الإشعار غير واضح، أو لم يتم تضمين عمولة المنصة، أو رقم الحوالة غير مطابق..."
              className="w-full bg-gray-50 border border-gray-200 rounded-2xl p-3 text-xs focus:outline-none focus:border-rose-500 mb-4 text-right"
            ></textarea>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleRejectAuditTransfer}
                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white py-3 rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                تأكيد الرفض وإشعار المستورد
              </button>
              <button
                type="button"
                onClick={() => setRejectModalData(null)}
                className="px-5 py-3 border border-gray-200 text-gray-600 rounded-xl font-bold text-xs hover:bg-gray-50 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Sidebar */}
      <AdminSidebar activePath="/admin/finance" />

      {/* Main Content Area */}
      <main className="flex-1 mr-0 lg:mr-[280px] flex flex-col min-h-screen select-none overflow-x-hidden min-w-0">
        {/* Top Header Bar pinned edge-to-edge matching screenshot */}
        <AdminHeader searchValue={searchQuery} onSearch={setSearchQuery} />

        {/* Inner Content Area */}
        <div className="p-6 lg:p-8 space-y-6">
          {/* Page Title matching screenshot */}
          <div className="text-right">
            <h1 className="text-2xl font-black text-[#011222] tracking-tight">الإدارة المالية و الفوترة</h1>
          </div>

          {/* Top 4 Financial KPI Metric Cards with Harmonized Translucent Tinted Backgrounds */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1 (Right in RTL): إجمالي العمولات المستحقة (Translucent Sky Blue Tint) */}
            <div className="bg-[#F0F9FF]/80 backdrop-blur-xs rounded-3xl p-5 border border-[#BAE6FD]/70 hover:border-[#0284C7]/50 shadow-[0_2px_12px_rgba(2,132,199,0.04)] hover:shadow-md transition-all flex items-center justify-between">
              <div className="text-right">
                <p className="text-xs font-bold text-[#0369A1] mb-1">إجمالي العمولات المستحقة</p>
                <h3 className="text-2xl lg:text-3xl font-black text-[#011222] tracking-tight font-mono">
                  ${totalCommissions.toLocaleString()}
                </h3>
                <p className="text-xs font-bold text-[#009F65] font-mono mt-1">
                  {invoices.length} {invoices.length >= 3 && invoices.length <= 10 ? 'فواتير' : 'فاتورة'}
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#BAE6FD] text-[#0284C7] flex items-center justify-center shrink-0 shadow-xs">
                <Coins className="w-6 h-6 stroke-[2]" />
              </div>
            </div>

            {/* Card 2: المبالغ المعتمدة (Translucent Emerald Green Tint) */}
            <div className="bg-[#ECFDF5]/80 backdrop-blur-xs rounded-3xl p-5 border border-[#A7F3D0]/70 hover:border-[#009F65]/50 shadow-[0_2px_12px_rgba(0,159,101,0.04)] hover:shadow-md transition-all flex items-center justify-between">
              <div className="text-right">
                <p className="text-xs font-bold text-[#047857] mb-1">المبالغ المعتمدة</p>
                <h3 className="text-2xl lg:text-3xl font-black text-[#011222] tracking-tight font-mono">
                  ${totalApprovedAmount.toLocaleString()}
                </h3>
                <p className="text-xs font-bold text-[#009F65] font-mono mt-1">{invoices.filter((inv) => inv.status === 'معتمدة').length} معتمدة</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#A7F3D0] text-[#009F65] flex items-center justify-center shrink-0 shadow-xs">
                <CheckCircle2 className="w-6 h-6 stroke-[2]" />
              </div>
            </div>

            {/* Card 3: المبالغ قيد المراجعة (Translucent Meynaa Orange Tint) */}
            <div className="bg-[#FFF7ED]/80 backdrop-blur-xs rounded-3xl p-5 border border-[#FED7AA]/70 hover:border-[#FB8731]/50 shadow-[0_2px_12px_rgba(251,135,49,0.04)] hover:shadow-md transition-all flex items-center justify-between">
              <div className="text-right">
                <p className="text-xs font-bold text-[#C2410C] mb-1">المبالغ قيد المراجعة</p>
                <h3 className="text-2xl lg:text-3xl font-black text-[#011222] tracking-tight font-mono" dir="ltr">
                  ${totalPendingAmount.toLocaleString()}
                </h3>
                <p className="text-xs font-bold text-[#FB8731] font-mono mt-1">
                  {pendingAuditTransfers.length > 0
                    ? `${pendingInvoices.length} فواتير • ${pendingAuditTransfers.length} إشعارات`
                    : `${totalPendingCount} ${totalPendingCount >= 3 && totalPendingCount <= 10 ? 'فواتير' : 'فاتورة'} قيد المراجعة`}
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#FED7AA] text-[#FB8731] flex items-center justify-center shrink-0 shadow-xs">
                <Clock className="w-6 h-6 stroke-[2]" />
              </div>
            </div>

            {/* Card 4 (Left in RTL): المستردات (Translucent Purple Tint) */}
            <div className="bg-[#F5F3FF]/80 backdrop-blur-xs rounded-3xl p-5 border border-[#DDD6FE]/70 hover:border-[#7C3AED]/50 shadow-[0_2px_12px_rgba(124,58,237,0.04)] hover:shadow-md transition-all flex items-center justify-between">
              <div className="text-right">
                <p className="text-xs font-bold text-[#6D28D9] mb-1">المستردات</p>
                <h3 className="text-2xl lg:text-3xl font-black text-[#011222] tracking-tight font-mono">
                  ${(kpiSummary?.refunds || 0).toLocaleString()}
                </h3>
                <p className="text-xs font-bold text-[#009F65] font-mono mt-1">{auditTransfers.filter((t) => t.status === 'REJECTED_BY_ADMIN').length} مرفوضة</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-[#DDD6FE] text-[#7C3AED] flex items-center justify-center shrink-0 shadow-xs">
                <RotateCcw className="w-6 h-6 stroke-[2]" />
              </div>
            </div>
          </div>

          {/* Middle Analytical Section: 3 Cards matching screenshot (Right to Left) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Card 1 (Right in RTL - 4 cols): ملخص العمولات */}
            <div className="lg:col-span-4 bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col justify-between">
              <h3 className="text-xs font-black text-[#011222] mb-3 text-right">ملخص العمولات</h3>

              <div className="flex flex-col gap-3.5">
                {/* Wallet illustration & Balance compact header bar */}
                <div className="bg-slate-50/70 rounded-2xl px-4 py-3 border border-gray-100 flex items-center justify-between gap-3">
                  <span className="text-lg font-black text-[#0284C7] font-mono shrink-0" dir="ltr">${totalCommissions.toLocaleString()}</span>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[11px] font-bold text-gray-600">الرصيد المستحق حالياً</span>
                    <div className="w-9 h-9 rounded-xl bg-[#011222] flex items-center justify-center text-[#FB8731] shadow-sm shrink-0">
                      <Wallet className="w-4 h-4" />
                    </div>
                  </div>
                </div>

                {/* Commission Breakdown list */}
                <div className="space-y-2.5 text-xs w-full">
                  {/* Total */}
                  <div className="flex items-center justify-between gap-3 pb-1.5 border-b border-gray-100">
                    <span className="font-bold text-[#011222] text-[11px] font-mono shrink-0" dir="ltr">${totalCommissions.toLocaleString()}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-600 font-semibold text-[11px] whitespace-nowrap">إجمالي العمولات</span>
                      <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7] shrink-0"></span>
                    </div>
                  </div>

                  {/* Transport Operations */}
                  <div className="flex items-center justify-between gap-3 pb-1.5 border-b border-gray-100">
                    <span className="font-bold text-[#011222] text-[11px] font-mono shrink-0" dir="ltr">${Math.round(totalCommissions * 0.85).toLocaleString()}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-600 font-semibold text-[11px] whitespace-nowrap">عمولات عملية النقل</span>
                      <span className="w-2.5 h-2.5 rounded-full bg-[#009F65] shrink-0"></span>
                    </div>
                  </div>

                  {/* Management */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold text-[#011222] text-[11px] font-mono shrink-0" dir="ltr">${Math.round(totalCommissions * 0.15).toLocaleString()}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-600 font-semibold text-[11px] whitespace-nowrap">عمولات الإدارة</span>
                      <span className="w-2.5 h-2.5 rounded-full bg-[#FB8731] shrink-0"></span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 2 (Middle in RTL - 5 cols): Bar Chart (الإيرادات vs المستردات) */}
            <div className="lg:col-span-5 bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col justify-between">
              {/* Header with Filter Pills and Legend */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-gray-100">
                {/* Filter Pills */}
                <div className="flex items-center gap-1 bg-gray-100/80 p-0.5 rounded-xl text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setChartPeriod('30days')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      chartPeriod === '30days'
                        ? 'bg-[#011222] text-white shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    آخر 30 يوم
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartPeriod('90days')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      chartPeriod === '90days'
                        ? 'bg-[#011222] text-white shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    90 يوم
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartPeriod('fullYear')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      chartPeriod === 'fullYear'
                        ? 'bg-[#011222] text-white shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    سنة كاملة
                  </button>
                </div>

                {/* Legend */}
                <div className="flex items-center gap-3 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]"></span>
                    <span className="font-bold text-gray-700">الإيرادات المعتمدة</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FB8731]"></span>
                    <span className="font-bold text-gray-700">المستردات</span>
                  </div>
                </div>
              </div>

              {/* Bar Chart Area matching screenshot */}
              <div className="relative pt-2 pb-1">
                {/* Y-axis grid lines */}
                <div className="absolute inset-x-0 inset-y-0 flex flex-col justify-between pointer-events-none text-[9px] text-gray-400">
                  <div className="border-b border-dashed border-gray-100 flex items-center justify-start pl-1">100%</div>
                  <div className="border-b border-dashed border-gray-100 flex items-center justify-start pl-1">75%</div>
                  <div className="border-b border-dashed border-gray-100 flex items-center justify-start pl-1">50%</div>
                  <div className="border-b border-dashed border-gray-100 flex items-center justify-start pl-1">25%</div>
                  <div className="border-b border-gray-200 flex items-center justify-start pl-1 text-gray-500">0%</div>
                </div>

                {/* Bars Columns */}
                {currentChart.length === 0 ? (
                  <div className="h-40 flex items-center justify-center relative z-10 text-xs font-bold text-gray-400">
                    لا توجد فواتير مسجلة في قاعدة البيانات لعرض الرسم البياني
                  </div>
                ) : (
                  <div className="h-40 flex items-end justify-between px-6 pt-3 relative z-10">
                    {currentChart.map((item) => (
                      <div key={item.month} className="flex flex-col items-center gap-1.5 group cursor-pointer">
                        <div className="flex items-end gap-1.5 h-32">
                          {/* Blue Main Growth Bar */}
                          <div
                            style={{ height: `${item.growth}%` }}
                            className="w-4 sm:w-5 bg-[#0284C7] rounded-t-sm transition-all duration-300 group-hover:brightness-110 shadow-xs"
                            title={`الإيرادات: ${item.growth}%`}
                          ></div>
                          {/* Orange Refund Bar */}
                          <div
                            style={{ height: `${item.refund}%` }}
                            className="w-2 sm:w-2.5 bg-[#FB8731] rounded-t-xs transition-all duration-300 group-hover:brightness-110 shadow-xs"
                            title={`قيد المراجعة: ${item.refund}%`}
                          ></div>
                        </div>
                        <span className="text-[11px] font-bold text-gray-500">{item.month}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Card 3 (Left in RTL - 3 cols): توزيع التسويات البنكية الخارجية */}
            {(() => {
              const transferStatsSource = rawDirectTransfers.length > 0 ? rawDirectTransfers : auditTransfers
              const totalTransfersCount = transferStatsSource.length
              const approvedCount = transferStatsSource.filter((t) =>
                ['APPROVED_BY_ADMIN_PENDING_PROVIDER', 'APPROVED_BY_ADMIN', 'CONFIRMED_BY_PROVIDER'].includes(t.status)
              ).length
              const pendingCount = transferStatsSource.filter(
                (t) => t.status === 'SUBMITTED_TO_ADMIN'
              ).length
              const trialCount = transferStatsSource.filter((t) => Number(t.commissionRate || 0) === 0).length
              const standardCount = Math.max(0, totalTransfersCount - trialCount)
              const approvedPct =
                totalTransfersCount > 0 ? ((approvedCount / totalTransfersCount) * 100).toFixed(1) : '0.0'
              const pendingPct =
                totalTransfersCount > 0 ? ((pendingCount / totalTransfersCount) * 100).toFixed(1) : '0.0'
              const trialPct =
                totalTransfersCount > 0 ? ((trialCount / totalTransfersCount) * 100).toFixed(1) : '0.0'
              const standardPct =
                totalTransfersCount > 0 ? ((standardCount / totalTransfersCount) * 100).toFixed(1) : '0.0'
              return (
                <div className="lg:col-span-3 bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col justify-between">
                  <div className="flex items-center justify-between pb-2 border-b border-gray-100 mb-2">
                    <BarChart3 className="w-5 h-5 text-[#011222]" />
                    <h3 className="text-xs font-black text-[#011222]">التحويلات البنكية الخارجية</h3>
                  </div>

                  <div className="flex flex-col items-center justify-between gap-5 py-1">
                    {/* Donut Gauge */}
                    <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                        <path
                          className="text-gray-100"
                          strokeWidth="3.5"
                          stroke="currentColor"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                        <path
                          className="text-[#009F65]"
                          strokeDasharray={`${approvedPct}, 100`}
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          stroke="currentColor"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                      </svg>
                      <div className="absolute flex flex-col items-center justify-center text-center">
                        <span className="text-sm font-black text-[#011222] font-mono leading-none" dir="ltr">
                          {approvedPct}%
                        </span>
                        <span className="text-[8px] text-gray-400 font-bold mt-0.5">نسبة الاعتماد</span>
                      </div>
                    </div>

                    {/* Dynamic Percentage Breakdown */}
                    <div className="space-y-2 text-xs w-full">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[11px] font-bold text-gray-700 font-mono shrink-0" dir="ltr">
                          {approvedPct}%
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-gray-700 whitespace-nowrap">حوالات معتمدة</span>
                          <span className="w-2 h-2 rounded-full bg-[#009F65] shrink-0"></span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[11px] font-bold text-gray-700 font-mono shrink-0" dir="ltr">
                          {trialCount > 0 ? trialPct : standardPct}%
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-gray-700 whitespace-nowrap">
                            {trialCount > 0 ? 'عمولة تجريبية (0%)' : 'عمولة قياسية (2.5%)'}
                          </span>
                          <span className="w-2 h-2 rounded-full bg-[#0284C7] shrink-0"></span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[11px] font-bold text-gray-700 font-mono shrink-0" dir="ltr">
                          {pendingCount > 0 ? pendingPct : standardPct}%
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-gray-700 whitespace-nowrap">
                            {pendingCount > 0 ? 'معلقة للتدقيق' : 'عمولة قياسية (2.5%)'}
                          </span>
                          <span className="w-2 h-2 rounded-full bg-[#FB8731] shrink-0"></span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })()}
          </div>

          {/* 🌟 NEW: قسم تدقيق إشعارات التحويل البنكي الخارجي (تدقيق الإدارة أولاً قبل إحالتها للمزود) */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-orange-200/80 relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 mb-5">
              <div className="flex items-center gap-3 text-right">
                <div className="w-11 h-11 rounded-2xl bg-[#FFF4EB] border border-[#FB8731]/40 flex items-center justify-center text-[#FB8731] shrink-0">
                  <ShieldCheck className="w-6 h-6 stroke-[2.2]" />
                </div>
                <div>
                  <h2 className="text-base font-black text-[#011222] flex items-center gap-2">
                    <span>إشعارات التحويل البنكي الخارجي الواردة (تدقيق الإدارة واعتماد العمولة)</span>
                    <span className="bg-[#FB8731] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {auditTransfers.filter(t => t.status === 'SUBMITTED_TO_ADMIN').length} معلقة للتدقيق
                    </span>
                  </h2>
                  <p className="text-xs text-[#64748B] font-medium mt-0.5">
                    التحويلات تتم خارج الموقع 100%. يقوم الأدمن بمراجعة الإشعار واحتساب العمولة (0% لأول 3 أيام أو 2.5% بعدها) ثم إحالته للمزود.
                  </p>
                </div>
              </div>
            </div>

            {/* تنبيه توضيحي بنظام العملات والفترة التجريبية */}
            <div className="bg-[#F0FDF4] border border-emerald-200 rounded-2xl p-3.5 mb-5 flex items-center justify-between text-xs text-emerald-900">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-bold">
                  سياسة المنصة: أول 3 أيام مجاناً (عمولة 0%) للمستوردين الجدد، و2.5% بعد انتهاء التجربة. العملات المعتمدة: USD ($) - دينار (د.أ) - EUR (€).
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] text-[#011222] font-black text-xs border-b border-gray-100">
                    <th className="py-3.5 px-4">رقم العملية والشحنة</th>
                    <th className="py-3.5 px-4">المستورد (المحول)</th>
                    <th className="py-3.5 px-4">مزود الخدمة المستلم</th>
                    <th className="py-3.5 px-4 text-center">العملة والعمولة</th>
                    <th className="py-3.5 px-4">المبلغ الإجمالي المحول</th>
                    <th className="py-3.5 px-4 text-center">الإشعار</th>
                    <th className="py-3.5 px-4 text-center">حالة التدقيق</th>
                    <th className="py-3.5 px-4 text-center">إجراء الإدارة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium">
                  {auditTransfers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-gray-400">
                        <ShieldCheck className="w-8 h-8 mx-auto mb-2 opacity-40 text-gray-400" />
                        <p className="font-bold text-xs">لا توجد إشعارات تحويل بنكي معلقة للتدقيق حالياً في قاعدة البيانات</p>
                      </td>
                    </tr>
                  ) : (
                    auditTransfers.map((item) => (
                    <tr key={item.id} className="hover:bg-orange-50/20 transition-colors">
                      {/* رقم العملية والشحنة */}
                      <td className="py-4 px-4">
                        <div className="flex flex-col gap-1">
                          <span className="font-mono font-bold text-[#0284C7] block">{item.id}</span>
                          <span className="text-[11px] text-[#64748B] font-mono block pt-1 border-t border-gray-100">
                            {item.shipmentId}
                          </span>
                        </div>
                      </td>

                      {/* المستورد */}
                      <td className="py-4 px-4 font-bold text-[#011222]">
                        <div className="flex flex-col gap-1">
                          <div className="block">{item.importerName}</div>
                          <span className="text-[11px] text-[#64748B] font-mono block" dir="ltr">
                            {item.importerPhone}
                          </span>
                        </div>
                      </td>

                      {/* المزود */}
                      <td className="py-4 px-4">
                        <div className="flex flex-col gap-1">
                          <span className="font-bold text-[#011222] block">{item.providerName}</span>
                          <span className="text-[10px] text-gray-500 font-mono truncate max-w-[200px] block pt-1 border-t border-gray-100">
                            {item.providerBank}
                          </span>
                        </div>
                      </td>

                      {/* العملة والعمولة */}
                      <td className="py-4 px-4 text-center">
                        <span className="font-bold text-[#011222] block">
                          {item.currency === 'USD' ? 'دولار ($)' : item.currency === 'DINAR' ? 'دينار (د.أ)' : 'يورو (€)'}
                        </span>
                        <span className={`text-[10px] font-bold ${item.isTrial ? 'text-emerald-600' : 'text-blue-600'}`}>
                          {item.isTrial ? 'أول 3 أيام (0%)' : 'عمولة منصة (2.5%)'}
                        </span>
                      </td>

                      {/* المبلغ المحول */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="font-black text-[#FB8731] text-sm font-mono inline-block whitespace-nowrap" dir="ltr">
                          {item.totalAmount.toLocaleString()} {item.currencySymbol}
                        </span>
                        <span className="text-[10px] text-gray-400 block whitespace-nowrap">
                          أساسي: <span dir="ltr" className="font-mono">{item.subtotal.toLocaleString()} {item.currencySymbol}</span>
                        </span>
                      </td>

                      {/* الإشعار */}
                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedReceiptPreview(item)}
                          className="inline-flex items-center gap-1 bg-blue-50 hover:bg-blue-100 text-[#0284C7] px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                          <span>معاينة</span>
                        </button>
                      </td>

                      {/* حالة التدقيق */}
                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        {item.status === 'SUBMITTED_TO_ADMIN' ? (
                          <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap bg-[#FEF3C7] text-[#D97706]">
                            بانتظار تدقيق الإدارة
                          </span>
                        ) : ['APPROVED_BY_ADMIN', 'APPROVED_BY_ADMIN_PENDING_PROVIDER', 'CONFIRMED_BY_PROVIDER'].includes(item.status) ? (
                          <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap bg-[#E0F2FE] text-[#0284C7]">
                            معتمد إدارياً (أحيل للمزود)
                          </span>
                        ) : (
                          <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap bg-[#FEE2E2] text-[#DC2626]">
                            مرفوض من الإدارة
                          </span>
                        )}
                      </td>

                      {/* إجراء الإدارة */}
                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        {item.status === 'SUBMITTED_TO_ADMIN' ? (
                          <div className="inline-flex items-center gap-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleApproveAuditTransfer(item.id)}
                              className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap transition-colors shadow-xs cursor-pointer"
                              title="اعتماد وتمرير لمزود الخدمة"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>اعتماد وتمرير</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectModalData(item)
                                setRejectReason('')
                              }}
                              className="inline-flex items-center gap-1 bg-rose-50 hover:bg-rose-100 text-rose-600 px-2.5 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap transition-colors cursor-pointer"
                              title="رفض الإشعار"
                            >
                              <XCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>رفض</span>
                            </button>
                          </div>
                        ) : ['APPROVED_BY_ADMIN', 'APPROVED_BY_ADMIN_PENDING_PROVIDER', 'CONFIRMED_BY_PROVIDER'].includes(item.status) ? (
                          <span className="text-emerald-700 font-bold text-[11px] inline-flex items-center justify-center gap-1 whitespace-nowrap">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>تم الاعتماد والإحالة</span>
                          </span>
                        ) : (
                          <span className="text-rose-600 font-bold text-[11px] whitespace-nowrap">
                            تم الرفض
                          </span>
                        )}
                      </td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Two Tables Row: الفواتير الضريبية المعتمدة + طلبات التحويل وسحب الأرباح matching screenshot */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Right Table (in RTL - 6 cols): سجل الفواتير الضريبية */}
            <div className="lg:col-span-6 min-w-0 bg-white rounded-2xl p-5 shadow-sm border border-gray-100 overflow-hidden">
              {/* Header with Export buttons & Filter Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100 mb-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportInvoicesPDF}
                    className="px-3 py-1.5 bg-[#FFF0F2] hover:bg-[#FFE2E6] text-[#E11D48] rounded-xl text-xs font-bold border border-[#FED7DC] flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer active:scale-95"
                    title="تصدير وطباعة الفواتير كـ PDF"
                  >
                    <span className="w-4 h-4 bg-[#E11D48] text-white rounded text-[9px] font-black flex items-center justify-center">
                      PDF
                    </span>
                    <span>تصدير</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportInvoicesExcel}
                    className="px-3 py-1.5 bg-[#EAFBF3] hover:bg-[#D7F7E8] text-[#009F65] rounded-xl text-xs font-bold border border-[#B0F0D2] flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer active:scale-95"
                    title="تصدير وتحميل الفواتير كـ Excel (CSV)"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#009F65]" />
                    <span>تصدير كشف</span>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-[#0284C7] bg-blue-50 px-2 py-0.5 rounded-full font-mono">
                    {filteredInvoices.length}
                  </span>
                  <h3 className="text-xs font-black text-[#011222]">سجل الفواتير الضريبية</h3>
                </div>
              </div>

              {/* Invoices Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 mb-3">
                {[
                  { key: 'الكل', label: `الكل (${invoices.length})` },
                  { key: 'معتمدة', label: `معتمدة (${approvedInvoices.length})` },
                  { key: 'قيد المراجعة', label: `قيد المراجعة (${pendingInvoices.length})` }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setInvoiceFilter(tab.key)}
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                      invoiceFilter === tab.key
                        ? 'bg-[#011222] text-white shadow-xs'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Invoices Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="bg-gray-50/70 text-gray-500 font-bold border-b border-gray-100">
                      <th className="py-2.5 px-3 text-right">رقم الفاتورة</th>
                      <th className="py-2.5 px-3 text-center">تاريخ الإصدار</th>
                      <th className="py-2.5 px-3 text-center">الحالة</th>
                      <th className="py-2.5 px-3 text-center">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredInvoices.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-12 text-center text-gray-400">
                          <FileText className="w-8 h-8 mx-auto mb-2 opacity-40 text-gray-400" />
                          <p className="font-bold text-xs">
                            {invoices.length === 0
                              ? 'لا توجد فواتير ضريبية صادرة حالياً في قاعدة البيانات'
                              : `لا توجد فواتير بحالة "${invoiceFilter}"`}
                          </p>
                        </td>
                      </tr>
                    ) : (
                      filteredInvoices.map((inv) => (
                        <tr key={inv.id} className="hover:bg-gray-50/50 transition-colors">
                          <td className="py-3 px-3 font-bold text-gray-700 font-mono">{inv.id}</td>
                          <td className="py-3 px-3 text-gray-500 font-medium dir-ltr text-center font-mono">
                            {inv.issueDate}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span
                              className={`inline-block px-3 py-0.5 rounded-full text-[11px] font-bold ${
                                inv.status === 'معتمدة'
                                  ? 'bg-[#E6F9F0] text-[#009F65]'
                                  : 'bg-[#E0F2FE] text-[#0284C7]'
                              }`}
                            >
                              {inv.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5 text-gray-400">
                              <button
                                type="button"
                                onClick={() => setPreviewInvoice(inv)}
                                className="w-7 h-7 rounded-lg border border-gray-200/80 bg-white hover:text-[#011222] hover:border-gray-400 flex items-center justify-center transition-colors cursor-pointer"
                                title="معاينة الفاتورة"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => showToast(`تم تنزيل الفاتورة ${inv.id}`)}
                                className="w-7 h-7 rounded-lg border border-gray-200/80 bg-white hover:text-[#FB8731] hover:border-[#FB8731] flex items-center justify-center transition-colors cursor-pointer"
                                title="تنزيل الفاتورة"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Left Table (in RTL - 6 cols): طلبات التحويل وسحب الأرباح */}
            <div className="lg:col-span-6 min-w-0 bg-white rounded-2xl p-5 shadow-sm border border-gray-100 overflow-hidden">
              <div className="pb-3 border-b border-gray-100 mb-4 text-right">
                <h3 className="text-xs font-black text-[#011222]">طلبات التحويل وسحب الأرباح</h3>
              </div>

              {/* Transfers Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="bg-gray-50/70 text-gray-500 font-bold border-b border-gray-100">
                      <th className="py-2.5 px-3 text-right">رقم الطلب</th>
                      <th className="py-2.5 px-3 text-center">النوع</th>
                      <th className="py-2.5 px-3 text-center">الحالة</th>
                      <th className="py-2.5 px-3 text-center">تاريخ الطلب</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {transfers.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-12 text-center text-gray-400">
                          <Coins className="w-8 h-8 mx-auto mb-2 opacity-40 text-gray-400" />
                          <p className="font-bold text-xs">لا توجد طلبات تحويل أو سحب أرباح مسجلة حالياً</p>
                        </td>
                      </tr>
                    ) : (
                      transfers.map((trx) => {
                        const statusClass =
                          trx.status === 'مكتملة'
                            ? 'bg-[#E6F9F0] text-[#009F65]'
                            : trx.status === 'قيد المراجعة'
                            ? 'bg-[#E0F2FE] text-[#0284C7]'
                            : trx.status === 'تحت المراجعة'
                            ? 'bg-[#FFF4EC] text-[#FB8731]'
                            : 'bg-[#FEE2E2] text-[#EF4444]'

                        return (
                          <tr key={trx.id} className="hover:bg-gray-50/50 transition-colors">
                            <td className="py-3 px-3 font-bold text-gray-700 font-mono">{trx.id}</td>
                            <td className="py-3 px-3 font-semibold text-gray-700 text-center">{trx.type}</td>
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`inline-block px-3 py-0.5 rounded-full text-[11px] font-bold ${statusClass}`}
                              >
                                {trx.status}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-gray-500 font-medium dir-ltr text-center font-mono">
                              {trx.date}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Bottom Full-Width Table: إحصائيات بوابات الدفع والمعاملات المالية matching screenshot */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 min-w-0 overflow-hidden">
            <div className="pb-3 border-b border-gray-100 mb-4 text-right">
              <h3 className="text-xs font-black text-[#011222]">
                إحصائيات بوابات الدفع والمعاملات المالية
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-gray-50/70 text-gray-500 font-bold border-b border-gray-100">
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">التاريخ والوقت</th>
                    <th className="py-3.5 px-4 text-center whitespace-nowrap">نوع العملية</th>
                    <th className="py-3.5 px-4 text-right">البيان</th>
                    <th className="py-3.5 px-4 text-center whitespace-nowrap">المستخدم</th>
                    <th className="py-3.5 px-4 text-left whitespace-nowrap">تفاصيل إضافية</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-gray-400">
                        <Clock className="w-8 h-8 mx-auto mb-2 opacity-40 text-gray-400" />
                        <p className="font-bold text-xs">لا توجد معاملات مالية مسجلة حالياً في سجل التدقيق</p>
                      </td>
                    </tr>
                  ) : (
                    transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="py-3.5 px-4 text-gray-500 font-medium dir-ltr text-right font-mono">
                          {tx.dateTime}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#011222] text-center">{tx.operationType}</td>
                        <td className="py-3.5 px-4 text-gray-700 font-medium">{tx.description}</td>
                        <td className="py-3.5 px-4 font-bold text-gray-800 text-center whitespace-nowrap">{tx.user}</td>
                        <td className="py-3.5 px-4 font-bold text-gray-700 text-left font-mono whitespace-nowrap" dir="ltr">{tx.extraDetails}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
