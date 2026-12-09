import { useState, useRef, useEffect } from 'react'
import ImporterSidebar from '../../../components/dashboard/ImporterSidebar'
import DashboardFooterBar from '../../../components/common/DashboardFooterBar'
import DocumentPreviewModal from '../../../components/modals/DocumentPreviewModal'
import { downloadShippingDocument } from '../../../utils/documentDownloader'
import { useNotifications } from '../../../context/NotificationContext'
import { translateDocType } from '../../../utils/formatters'
import api from '../../../services/api'
import {
  FileText,
  Search,
  Bell,
  Upload,
  CheckSquare,
  Hourglass,
  FileEdit,
  Eye,
  Download,
  X,
  AlertCircle,
  CheckCircle2,
  Plus
} from 'lucide-react'

export default function ImporterDocumentsPage() {
  const { openNotifications, unreadCount } = useNotifications()

  const [searchTerm, setSearchTerm] = useState('')
  const fileInputRef = useRef(null)
  const [activeTab, setActiveTab] = useState('الكل')
  const [docsList, setDocsList] = useState([])
  const [shipmentsList, setShipmentsList] = useState([])
  const [selectedFile, setSelectedFile] = useState(null)
  const [uploading, setUploading] = useState(false)

  // جلب المستندات والشحنات الحقيقية من قاعدة بيانات MongoDB
  useEffect(() => {
    Promise.all([
      api.get('/documents').catch(() => ({ data: [] })),
      api.get('/shipments').catch(() => ({ data: [] }))
    ]).then(([docsRes, shipmentsRes]) => {
      if (Array.isArray(docsRes?.data)) {
        const mapped = docsRes.data.map((d) => {
          const isApproved = d.status === 'APPROVED'
          const isReview = d.status === 'UNDER_REVIEW' || d.status === 'PENDING_REVIEW'
          return {
            id: d.id,
            name: d.fileName || translateDocType(d.docType) || 'مستند شحن رسمي',
            icon: FileText,
            iconColor: isApproved ? 'text-[#009F65]' : 'text-[#FB8731]',
            iconBg: isApproved ? 'bg-[#E6F9F0] border-[#009F65]/30' : 'bg-[#FFF7ED] border-[#FB8731]/30',
            typeBadge: translateDocType(d.docType) || 'مستند',
            refNo: d.refNo || d.id?.slice(-6)?.toUpperCase() || '',
            docDate: d.docDate || (d.createdAt ? d.createdAt.split('T')[0] : ''),
            notes: d.notes || '',
            shipment: d.shipment?.trackingNumber || 'عام',
            originName: d.shipment?.originName || '',
            destName: d.shipment?.destName || '',
            cargoWeight: d.shipment?.cargoWeight ?? null,
            importerName: d.shipment?.importer?.companyProfile?.companyNameAr || d.shipment?.importer?.fullName || '',
            providerName: d.shipment?.provider?.companyProfile?.companyNameAr || d.shipment?.provider?.fullName || '',
            uploadedBy: d.user?.companyProfile?.companyNameAr || d.user?.fullName || '',
            date: d.docDate || (d.createdAt ? d.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
            size: d.fileSize ? `${(d.fileSize / (1024 * 1024)).toFixed(1)} MB` : '—',
            status: isApproved ? 'مُعتمد' : isReview ? 'قيد المراجعة' : 'تتطلب تعديل',
            statusType: isApproved ? 'approved' : isReview ? 'review' : 'edit',
            statusBg: isApproved ? '#E6F9F0' : isReview ? '#FFF3EA' : '#FEECEC',
            statusColor: isApproved ? '#009F65' : isReview ? '#FB8731' : '#EF4444',
            hasActions: true,
            fileUrl: d.fileUrl,
          }
        })
        setDocsList(mapped)
      }
      if (Array.isArray(shipmentsRes?.data)) {
        setShipmentsList(shipmentsRes.data)
      }
    })
  }, [])

  const [showUploadModal, setShowUploadModal] = useState(false)
  const [newDocName, setNewDocName] = useState('')
  const [newDocShipment, setNewDocShipment] = useState('')
  const [newDocType, setNewDocType] = useState('BILL_OF_LADING')
  const [newDocRef, setNewDocRef] = useState('')
  const [newDocDate, setNewDocDate] = useState(() => new Date().toISOString().split('T')[0])
  const [newDocNotes, setNewDocNotes] = useState('')
  const [uploadedFileName, setUploadedFileName] = useState('')
  const [uploadedFileSize, setUploadedFileSize] = useState('')
  const [toastMessage, setToastMessage] = useState(null)

  // Preview & Download States
  const [previewDoc, setPreviewDoc] = useState(null)
  const [downloadAlert, setDownloadAlert] = useState(null)
  const [downloadingId, setDownloadingId] = useState(null)

  const handlePreviewDoc = (doc) => {
    setPreviewDoc(doc)
  }

  const handleDownloadDoc = async (doc, simulateError = false) => {
    setDownloadingId(doc.id)
    try {
      await downloadShippingDocument(doc, { simulateError })
      setDownloadAlert({
        type: 'success',
        title: 'تم تحميل المستند بنجاح!',
        message: `تم حفظ مستند "${doc.name}" (${doc.size}) بنجاح على جهازك.`
      })
    } catch {
      setDownloadAlert({
        type: 'error',
        title: 'فشل تحميل المستند!',
        message: `تعذر إكمال تحميل "${doc.name}". يرجى التحقق من اتصال الشبكة والمحاولة مجدداً.`
      })
    } finally {
      setDownloadingId(null)
      setTimeout(() => setDownloadAlert(null), 5000)
    }
  }

  const approvedCount = docsList.filter((d) => d.statusType === 'approved').length
  const reviewCount = docsList.filter((d) => d.statusType === 'review').length
  const editCount = docsList.filter((d) => d.statusType === 'edit').length

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      setToastMessage('الحد الأقصى لحجم الملف المسموح به هو 10 ميجابايت')
      setTimeout(() => setToastMessage(null), 4500)
      return
    }
    setSelectedFile(file)
    const sizeStr = (file.size / (1024 * 1024)).toFixed(1) + ' MB'
    setUploadedFileName(file.name)
    setUploadedFileSize(sizeStr)
    if (!newDocName) {
      setNewDocName(file.name.replace(/\.[^/.]+$/, ''))
    }
  }

  const filteredDocs = docsList.filter((doc) => {
    const matchesSearch =
      doc.name.includes(searchTerm) ||
      doc.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.shipment.toLowerCase().includes(searchTerm.toLowerCase())

    if (!matchesSearch) return false

    if (activeTab === 'الكل') return true
    if (activeTab === 'معتمدة') return doc.statusType === 'approved'
    if (activeTab === 'قيد المراجعة') return doc.statusType === 'review'
    if (activeTab === 'تتطلب تعديل') return doc.statusType === 'edit'
    return true
  })

  const handleUploadSubmit = async (e) => {
    e.preventDefault()
    if (!newDocName || uploading) return
    if (!selectedFile) {
      setToastMessage('يرجى إرفاق ملف المستند أولاً (PDF أو صورة بحد أقصى 10 ميجابايت)')
      setTimeout(() => setToastMessage(null), 4000)
      return
    }
    setUploading(true)
    try {
      const payload = new FormData()
      payload.append('file', selectedFile)
      payload.append('fileName', newDocName.trim())
      payload.append('docType', newDocType || 'BILL_OF_LADING')
      if (newDocShipment) {
        payload.append('shipmentId', newDocShipment)
      }
      if (newDocRef.trim()) {
        payload.append('refNo', newDocRef.trim())
      }
      if (newDocDate) {
        payload.append('docDate', newDocDate)
      }
      if (newDocNotes.trim()) {
        payload.append('notes', newDocNotes.trim())
      }

      const res = await api.postFormData('/documents/upload', payload)
      const savedDoc = res?.data
      const matchedShipment = shipmentsList.find((s) => s.id === newDocShipment)

      const newDoc = {
        id: savedDoc?.id || `DOC-${Date.now()}`,
        name: savedDoc?.fileName || newDocName,
        icon: FileText,
        iconColor: 'text-[#0284C7]',
        iconBg: 'bg-[#EBF5FE] border-[#0284C7]/30',
        typeBadge: translateDocType(savedDoc?.docType || newDocType),
        refNo: savedDoc?.refNo || newDocRef.trim() || '',
        docDate: savedDoc?.docDate || newDocDate,
        notes: savedDoc?.notes || newDocNotes.trim(),
        shipment: savedDoc?.shipment?.trackingNumber || matchedShipment?.trackingNumber || newDocShipment || 'عام',
        originName: savedDoc?.shipment?.originName || matchedShipment?.originName || '',
        destName: savedDoc?.shipment?.destName || matchedShipment?.destName || '',
        cargoWeight: savedDoc?.shipment?.cargoWeight ?? matchedShipment?.cargoWeight ?? null,
        importerName: savedDoc?.shipment?.importer?.companyProfile?.companyNameAr || savedDoc?.shipment?.importer?.fullName || '',
        providerName: savedDoc?.shipment?.provider?.companyProfile?.companyNameAr || savedDoc?.shipment?.provider?.fullName || '',
        uploadedBy: savedDoc?.user?.companyProfile?.companyNameAr || savedDoc?.user?.fullName || '',
        date: savedDoc?.docDate || (savedDoc?.createdAt ? savedDoc.createdAt.split('T')[0] : newDocDate),
        size: uploadedFileSize || '—',
        status: 'قيد المراجعة',
        statusType: 'review',
        statusBg: '#FFF3EA',
        statusColor: '#FB8731',
        hasActions: true,
        fileUrl: savedDoc?.fileUrl
      }

      setDocsList((prev) => [newDoc, ...prev])
      setShowUploadModal(false)
      setSelectedFile(null)
      setNewDocName('')
      setNewDocShipment('')
      setNewDocRef('')
      setNewDocNotes('')
      setUploadedFileName('')
      setUploadedFileSize('')
      setToastMessage(`تم حفظ مستند "${newDoc.name}" في قاعدة البيانات بنجاح وهو الآن قيد التدقيق الجمركي!`)
      setTimeout(() => setToastMessage(null), 4000)
    } catch (err) {
      setToastMessage(err?.data?.message || err?.message || 'تعذر رفع المستند حالياً، يرجى التأكد من البيانات والمحاولة مرة أخرى.')
      setTimeout(() => setToastMessage(null), 4500)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-[#F0F3F8] relative overflow-hidden font-almarai" dir="rtl">
      {/* Decorative Orange Disc at Top-Left Corner (Rectangle 23 in XD) */}
      <div
        className="hidden lg:block absolute -top-14 -left-14 w-32 h-32 rounded-full bg-[#FB8731] pointer-events-none z-20"
        aria-hidden="true"
      ></div>

      {/* Decorative Warm Orange Shape at Bottom-Right Corner matching XD */}
      <div
        className="hidden lg:block absolute -bottom-16 right-[300px] w-72 h-44 bg-[#FB8731]/80 rounded-[40px] rotate-12 pointer-events-none z-0 blur-xs"
        aria-hidden="true"
      ></div>

      {/* Importer Sidebar matching XD */}
      <ImporterSidebar activePath="/importer/documents" />

      {/* Main Content Area */}
      <main className="flex-1 mr-0 lg:mr-[270px] xl:mr-[320px] p-4 sm:p-8 space-y-6 relative z-10 min-w-0">
        {/* Top Header Bar: Title on Right, Search & Bell on Left */}
        <header className="bg-white rounded-2xl pl-6 pr-16 lg:pr-8 lg:pl-8 pt-14 pb-4 lg:pt-8 lg:pb-5 border border-gray-100 shadow-xs flex flex-wrap items-center justify-between gap-4">
          {/* Right: Title & Subtitle + Orange Document Icon */}
          <div className="flex items-center gap-3 text-right">
            <div className="w-10 h-10 rounded-xl border border-[#FB8731]/30 bg-[#FFF7ED] flex items-center justify-center text-[#FB8731]">
              <FileText className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <h1 className="text-base font-black text-[#011222]">مستنداتي</h1>
              <p className="text-[11px] text-gray-400 font-medium">وثائق الشحن والجمارك والتأمين</p>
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
          <div className="bg-[#011222] text-white px-5 py-3 rounded-2xl flex items-center justify-between text-xs font-bold shadow-lg border border-white/10 animate-fade-in">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#009F65]"></span>
              <span>{toastMessage}</span>
            </div>
            <button onClick={() => setToastMessage(null)} className="text-white/60 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Download Status Toast (Success / Failure) */}
        {downloadAlert && (
          <div
            className={`rounded-2xl p-4 sm:p-5 flex items-center justify-between text-white shadow-xl border animate-fade-in transition-all ${
              downloadAlert.type === 'success'
                ? 'bg-[#011222] border-[#009F65]/50 shadow-green-950/20'
                : 'bg-[#011222] border-red-500/50 shadow-red-950/20'
            }`}
          >
            <div className="flex items-center gap-3.5 text-right">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-md ${
                  downloadAlert.type === 'success'
                    ? 'bg-[#009F65] text-white shadow-green-500/25'
                    : 'bg-red-500 text-white shadow-red-500/25'
                }`}
              >
                {downloadAlert.type === 'success' ? (
                  <CheckCircle2 className="w-6 h-6 stroke-[2.5]" />
                ) : (
                  <AlertCircle className="w-6 h-6 stroke-[2.5]" />
                )}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                      downloadAlert.type === 'success'
                        ? 'bg-[#009F65]/20 text-[#009F65] border border-[#009F65]/40'
                        : 'bg-red-500/20 text-red-400 border border-red-500/40'
                    }`}
                  >
                    {downloadAlert.type === 'success' ? 'تم التحميل بنجاح' : 'فشل التحميل'}
                  </span>
                  <h4 className="text-sm font-black text-white">{downloadAlert.title}</h4>
                </div>
                <p className="text-xs text-white/80 font-medium mt-1">
                  {downloadAlert.message}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setDownloadAlert(null)}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition-colors cursor-pointer mr-3 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* 3 Stat Summary Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Card 3 (Right in RTL): تتطلب تعديل */}
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#EBF5FE] border border-[#0284C7]/20 flex items-center justify-center text-[#0284C7]">
              <FileEdit className="w-5 h-5" />
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-[#011222] block leading-none font-sans">
                {editCount}
              </span>
              <span className="text-xs font-bold text-gray-500 mt-1 block">تتطلب تعديل</span>
            </div>
          </div>

          {/* Card 2 (Middle): قيد المراجعة */}
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#FFF4EB] border border-[#FB8731]/20 flex items-center justify-center text-[#FB8731]">
              <Hourglass className="w-5 h-5" />
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-[#011222] block leading-none font-sans">
                {reviewCount}
              </span>
              <span className="text-xs font-bold text-gray-500 mt-1 block">قيد المراجعة</span>
            </div>
          </div>

          {/* Card 1 (Left in RTL): مستندات معتمدة */}
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#E6F9F0] border border-[#009F65]/20 flex items-center justify-center text-[#009F65]">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-[#011222] block leading-none font-sans">
                {approvedCount}
              </span>
              <span className="text-xs font-bold text-gray-500 mt-1 block">مستندات معتمدة</span>
            </div>
          </div>
        </section>

        {/* Filter Tabs (Right) & Upload Button (Left, below 'مستندات معتمدة') */}
        <section className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 min-w-0">
          {/* Right: Filter Tabs Pill */}
          <div className="bg-white border border-gray-200/80 rounded-2xl p-1 flex flex-wrap items-center gap-1 shadow-xs">
            {['الكل', 'معتمدة', 'قيد المراجعة', 'تتطلب تعديل'].map((tab) => {
              const isActive = activeTab === tab
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 sm:px-5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-[#0284C7] text-white shadow-xs'
                      : 'text-gray-500 hover:text-[#011222]'
                  }`}
                >
                  {tab}
                </button>
              )
            })}
          </div>

          {/* Left: Upload Button - positioned directly below 'مستندات معتمدة' */}
          <button
            onClick={() => setShowUploadModal(true)}
            className="w-full sm:w-auto bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-xs py-3 px-7 rounded-2xl shadow-xs flex items-center justify-center gap-2 transition-colors shrink-0"
          >
            <span>رفع مستند جديد</span>
            <Upload className="w-4 h-4 stroke-[2.5]" />
          </button>
        </section>

        {/* Main Documents Table Card matching screenshot */}
        <section className="bg-white rounded-[24px] p-4 sm:p-6 border border-gray-100 shadow-xs min-w-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-right text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-gray-400 font-bold">
                  <th className="pb-4 px-3 text-right whitespace-nowrap">المستند</th>
                  <th className="pb-4 px-3 text-center whitespace-nowrap">النوع</th>
                  <th className="pb-4 px-3 text-right whitespace-nowrap">الشحنة</th>
                  <th className="pb-4 px-3 text-right whitespace-nowrap">تاريخ الرفع</th>
                  <th className="pb-4 px-3 text-right whitespace-nowrap">الحجم</th>
                  <th className="pb-4 px-3 text-center whitespace-nowrap">الحالة</th>
                  <th className="pb-4 px-3 text-left whitespace-nowrap">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50/80 font-medium">
                {filteredDocs.map((item) => {
                  const Icon = item.icon
                  return (
                    <tr key={item.id} className="hover:bg-gray-50/70 transition-colors">
                      {/* المستند: Icon + Name + Sub-code */}
                      <td className="py-4 pr-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${item.iconBg} ${item.iconColor}`}
                          >
                            <Icon className="w-4 h-4 stroke-[2]" />
                          </div>
                          <div>
                            <span className="font-black text-[#011222] block text-xs">
                              {item.name}
                            </span>
                            <span className="text-[10px] text-gray-400 font-mono font-bold block mt-0.5">
                              {item.id}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* النوع: Tag badge */}
                      <td className="py-4 text-center">
                        <span className="inline-block bg-gray-100 text-gray-600 font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg">
                          {item.typeBadge}
                        </span>
                      </td>

                      {/* الشحنة: Blue Code */}
                      <td className="py-4 text-right font-sans font-bold text-[#0284C7]">
                        {item.shipment}
                      </td>

                      {/* تاريخ الرفع */}
                      <td className="py-4 text-right font-sans text-gray-500 font-medium whitespace-nowrap">
                        {item.date}
                      </td>

                      {/* الحجم */}
                      <td className="py-4 text-right font-sans text-gray-500 font-bold whitespace-nowrap">
                        {item.size}
                      </td>

                      {/* الحالة */}
                      <td className="py-4 text-center">
                        <span
                          className="px-3.5 py-1 rounded-full text-xs font-bold inline-block min-w-[85px] whitespace-nowrap"
                          style={{ backgroundColor: item.statusBg, color: item.statusColor }}
                        >
                          {item.status}
                        </span>
                      </td>

                      {/* إجراءات: Eye & Download buttons on left */}
                      <td className="py-4 text-left pl-3">
                        <div className="flex items-center gap-2 justify-start">
                          <button
                            title="معاينة المستند"
                            onClick={() => handlePreviewDoc(item)}
                            className="w-8 h-8 rounded-lg bg-gray-50 hover:bg-gray-100 border border-gray-200/60 flex items-center justify-center text-gray-500 hover:text-gray-800 transition-colors cursor-pointer active:scale-95 shadow-2xs"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            title="تحميل المستند"
                            disabled={downloadingId === item.id}
                            onClick={() => handleDownloadDoc(item)}
                            className="w-8 h-8 rounded-lg bg-gray-50 hover:bg-gray-100 border border-gray-200/60 flex items-center justify-center text-gray-500 hover:text-[#0284C7] transition-colors cursor-pointer active:scale-95 shadow-2xs disabled:opacity-50"
                          >
                            {downloadingId === item.id ? (
                              <span className="w-3.5 h-3.5 border-2 border-[#0284C7] border-t-transparent rounded-full animate-spin"></span>
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            {filteredDocs.length === 0 && (
              <div className="text-center py-12 flex flex-col items-center justify-center">
                <div className="w-12 h-12 rounded-2xl bg-[#EBF5FE] text-[#0284C7] flex items-center justify-center mb-3">
                  <FileText className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-[#011222]">لا توجد مستندات مسجلة بعد</p>
                <p className="text-xs text-gray-500 mt-1 max-w-sm">
                  يمكنك رفع وثائق السجل التجاري، بوالص الشحن، أو الفواتير التجارية لحفظها ومشاركتها مع المخلصين الجمركيين.
                </p>
                <button
                  onClick={() => setShowUploadModal(true)}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-[#0284C7] text-white text-xs font-bold rounded-xl hover:bg-[#0369A1] transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>رفع أول مستند الآن</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Footer Bar inside Main Area matching screenshot */}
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

      {/* Modal: رفع مستند جديد */}
      {showUploadModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="رفع مستند شحن جديد"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#011222]/60 backdrop-blur-xs p-4 overflow-y-auto animate-fade-in font-almarai"
          dir="rtl"
          onClick={() => setShowUploadModal(false)}
        >
          <div
            className="bg-white rounded-[26px] p-6 sm:p-8 max-w-lg w-full text-right shadow-2xl relative animate-scale-in my-8 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <button
                type="button"
                aria-label="إغلاق النافذة"
                onClick={() => setShowUploadModal(false)}
                className="w-9 h-9 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3">
                <div>
                  <h3 className="text-lg font-black text-[#011222]">رفع مستند شحن جديد</h3>
                  <p className="text-xs text-[#64748B] font-medium mt-0.5">
                    إرفاق بوالص الشحن والفواتير وشهادات المنشأ المعتمدة
                  </p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-[#0284C7] flex items-center justify-center text-white shrink-0 shadow-md shadow-blue-500/20">
                  <Upload className="w-5 h-5" />
                </div>
              </div>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4 pt-2">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#011222]">اسم المستند *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: بوليصة شحن بحري B/L - خط ميرسك"
                  value={newDocName}
                  onChange={(e) => setNewDocName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-xs font-bold text-[#011222] focus:outline-none focus:ring-2 focus:ring-[#0284C7] text-right"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#011222]">نوع المستند *</label>
                  <select
                    value={newDocType}
                    onChange={(e) => setNewDocType(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-xs font-bold text-[#011222] focus:outline-none focus:ring-2 focus:ring-[#0284C7] text-right cursor-pointer"
                  >
                    <option value="BILL_OF_LADING">بوليصة شحن (B\L)</option>
                    <option value="CERTIFICATE_OF_ORIGIN">شهادة منشأ (COO)</option>
                    <option value="COMMERCIAL_INVOICE">فاتورة تجارية (Invoice)</option>
                    <option value="PACKING_LIST">قائمة تعبئة (Packing List)</option>
                    <option value="CUSTOMS_DECLARATION">بيان جمركي (Bayan)</option>
                    <option value="INSURANCE_POLICY">بوليصة تأمين (Insurance)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#011222]">الشحنة المرتبطة (اختياري)</label>
                  <select
                    value={newDocShipment}
                    onChange={(e) => setNewDocShipment(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-xs font-bold text-[#011222] focus:outline-none focus:ring-2 focus:ring-[#0284C7] text-right font-mono cursor-pointer"
                  >
                    <option value="">مستند عام (غير مرتبط بشحنة)</option>
                    {shipmentsList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.trackingNumber || s.id} ({s.originName || ''} - {s.destName || ''})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#011222]">رقم المرجع / البوليصة</label>
                  <input
                    type="text"
                    placeholder="مثال: MSK-994182"
                    value={newDocRef}
                    onChange={(e) => setNewDocRef(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-xs font-mono font-bold text-[#011222] focus:outline-none focus:ring-2 focus:ring-[#0284C7] text-right"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#011222]">تاريخ الإصدار</label>
                  <input
                    type="date"
                    value={newDocDate}
                    onChange={(e) => setNewDocDate(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-xs font-bold text-[#011222] focus:outline-none focus:ring-2 focus:ring-[#0284C7] text-right"
                  />
                </div>
              </div>

              {/* Drag and Drop File Box */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#011222]">ملف المستند (PDF أو صورة) *</label>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  accept=".pdf,.png,.jpg,.jpeg"
                  className="hidden"
                />

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-[#0284C7]/40 hover:border-[#0284C7] bg-[#F4F9FD] hover:bg-[#EBF5FE] rounded-2xl p-6 text-center transition-all cursor-pointer group"
                >
                  <div className="w-12 h-12 rounded-2xl bg-white border border-[#0284C7]/20 flex items-center justify-center text-[#0284C7] mx-auto mb-2 shadow-xs group-hover:scale-105 transition-transform">
                    <Upload className="w-6 h-6 stroke-[2]" />
                  </div>

                  {uploadedFileName ? (
                    <div className="text-center">
                      <span className="text-xs font-black text-[#011222] block truncate">
                        {uploadedFileName}
                      </span>
                      <span className="text-[11px] font-bold text-[#009F65] block mt-0.5">
                        جاهز للرفع ({uploadedFileSize}) ✓
                      </span>
                    </div>
                  ) : (
                    <div>
                      <span className="text-xs font-black text-[#011222] block">
                        اسحب وأفلت الملف هنا أو انقر للاختيار من جهازك
                      </span>
                      <span className="text-[10px] text-[#64748B] block mt-1 font-sans">
                        الملفات المدعومة: PDF, JPG, PNG (الحد الأقصى 10 ميجابايت)
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#011222]">ملاحظات وتفاصيل إضافية</label>
                <textarea
                  rows="2"
                  placeholder="أي ملاحظات جمركية أو شروط خاصة بالمستند..."
                  value={newDocNotes}
                  onChange={(e) => setNewDocNotes(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-xs font-medium text-right focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                ></textarea>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="sm:flex-1 px-4 py-3 rounded-xl border border-gray-200 text-gray-600 text-xs font-bold hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="sm:flex-[2] px-6 py-3 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl text-xs font-black shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-98 whitespace-nowrap"
                >
                  <Upload className="w-4 h-4 stroke-[2.5] shrink-0" />
                  <span>رفع واعتماد المستند</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Shipping Document Preview Modal */}
      <DocumentPreviewModal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        document={previewDoc}
        onDownload={(doc) => handleDownloadDoc(doc)}
      />
    </div>
  )
}
