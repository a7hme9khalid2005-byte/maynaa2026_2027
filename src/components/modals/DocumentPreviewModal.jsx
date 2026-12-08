import { useEffect, useState } from 'react'
import {
  X,
  Download,
  Printer,
  FileText,
  Ship,
  ShieldCheck,
  Loader2,
  Clock,
  AlertCircle
} from 'lucide-react'
import api from '../../services/api'

export default function DocumentPreviewModal({
  isOpen,
  onClose,
  document: doc,
  onDownload
}) {
  const fileUrl = doc?.fileUrl || ''
  const isProtected =
    typeof fileUrl === 'string' &&
    (fileUrl.startsWith('/uploads/') || fileUrl.startsWith('/api/v1/uploads/'))
  const fileExtLooksPdf =
    /\.pdf(\?|$)/i.test(fileUrl) || /\.pdf$/i.test(doc?.name || '')

  const [blobPreview, setBlobPreview] = useState({ src: '', isPdf: false, loading: false, error: false })

  useEffect(() => {
    if (!isOpen || !fileUrl || !isProtected) return undefined

    let active = true
    let createdUrl = ''
    const kickoff = setTimeout(() => {
      if (active) {
        setBlobPreview({ src: '', isPdf: fileExtLooksPdf, loading: true, error: false })
      }
    }, 0)

    api
      .fetchProtectedBlob(fileUrl)
      .then((blob) => {
        if (!active) return
        createdUrl = URL.createObjectURL(blob)
        const isPdf = blob?.type === 'application/pdf' || fileExtLooksPdf
        setBlobPreview({ src: createdUrl, isPdf, loading: false, error: false })
      })
      .catch(() => {
        if (!active) return
        setBlobPreview({ src: '', isPdf: false, loading: false, error: true })
      })

    return () => {
      clearTimeout(kickoff)
      active = false
      if (createdUrl) URL.revokeObjectURL(createdUrl)
    }
  }, [isOpen, fileUrl, isProtected, fileExtLooksPdf])

  if (!isOpen || !doc) return null

  const handlePrint = () => {
    window.print()
  }

  const docTypeLabel = doc.type || doc.typeBadge || 'وثيقة شحن رسمية'
  const docRef = doc.refNo || doc.id || '—'
  const docDate = doc.docDate || doc.date || '—'
  const docShipment = doc.shipment || 'غير مرتبط بشحنة'
  const previewSrc = isProtected ? blobPreview.src : fileUrl
  const previewIsPdf = isProtected ? blobPreview.isPdf : fileExtLooksPdf
  const isApproved = doc.status === 'مُعتمد'
  const isReview = doc.status === 'قيد المراجعة'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={doc.name ? `معاينة المستند ${doc.name}` : 'معاينة المستند'}
      className="fixed inset-0 z-50 bg-[#011222]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fade-in font-almarai"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[26px] max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-8 animate-scale-in text-right relative max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          {/* Actions: Close, Download, Print */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق النافذة"
              className="w-9 h-9 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center transition-colors cursor-pointer"
              title="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="w-9 h-9 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-600 flex items-center justify-center transition-colors cursor-pointer"
              title="طباعة المستند"
              aria-label="طباعة المستند"
            >
              <Printer className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onDownload?.(doc)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#018FF8] hover:bg-[#007EE0] text-white text-xs font-bold transition-all shadow-sm shadow-blue-500/20 cursor-pointer"
              title="تحميل المستند"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تحميل المستند</span>
            </button>
          </div>

          {/* Title & Badge */}
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="flex items-center gap-2 justify-end flex-wrap">
                <span className="bg-[#EBF5FE] text-[#0284C7] font-bold text-[10px] px-2.5 py-0.5 rounded-full font-mono">
                  {docTypeLabel}
                </span>
                <h3 className="text-base font-black text-[#011222]">{doc.name}</h3>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5 font-mono">
                المرجع: {docRef} • الشحنة: {docShipment}
              </p>
            </div>

            <div className="w-11 h-11 rounded-2xl bg-[#FFF3EA] text-[#FB8731] flex items-center justify-center shrink-0 shadow-sm">
              <FileText className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Real File Preview Box (Image / PDF) */}
        <div className="bg-[#F8FAFC] border border-gray-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between text-xs border-b border-gray-200/80 pb-3">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold text-[11px] ${
                isApproved
                  ? 'bg-[#E6F9F0] text-[#009F65]'
                  : isReview
                    ? 'bg-[#FFF3EA] text-[#FB8731]'
                    : 'bg-[#FEEAEA] text-[#DC2626]'
              }`}
            >
              {isApproved ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : isReview ? (
                <Clock className="w-3.5 h-3.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5" />
              )}
              <span>{doc.status || 'قيد المراجعة'}</span>
            </span>

            <div className="flex items-center gap-2 text-[#011222] font-bold">
              <Ship className="w-4 h-4 text-[#FB8731]" />
              <span>معاينة الملف المرفق</span>
            </div>
          </div>

          {!fileUrl ? (
            <div className="py-10 text-center text-xs text-gray-500 bg-white rounded-xl border border-dashed border-gray-200">
              <FileText className="w-8 h-8 mx-auto mb-2 text-gray-300" />
              <p className="font-bold text-[#011222]">لا يوجد رابط ملف مرفق لهذه الوثيقة</p>
              <p className="text-[11px] text-gray-400 mt-1">يمكنك استخدام زر التحميل لتوليد ملخص الوثيقة.</p>
            </div>
          ) : isProtected && blobPreview.loading ? (
            <div className="py-12 text-center text-xs text-gray-500 bg-white rounded-xl border border-gray-200 flex flex-col items-center justify-center gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-[#018FF8]" />
              <span className="font-bold">جاري تحميل معاينة الملف...</span>
            </div>
          ) : isProtected && (blobPreview.error || !previewSrc) ? (
            <div className="py-10 text-center text-xs text-gray-500 bg-white rounded-xl border border-dashed border-gray-200">
              <AlertCircle className="w-8 h-8 mx-auto mb-2 text-amber-400" />
              <p className="font-bold text-[#011222]">تعذر عرض المعاينة المباشرة لهذا الملف</p>
              <p className="text-[11px] text-gray-400 mt-1">يمكنك النقر على زر التحميل لعرض الملف على جهازك.</p>
            </div>
          ) : previewIsPdf ? (
            <iframe
              src={previewSrc}
              title={doc.name || 'معاينة PDF'}
              className="w-full h-80 rounded-xl border border-gray-200 bg-white"
            />
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 p-2 text-center">
              <img
                src={previewSrc}
                alt={doc.name || 'صورة المستند'}
                className="max-h-80 w-full object-contain rounded-lg mx-auto"
              />
            </div>
          )}
        </div>

        {/* Real Document Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="bg-[#FAFAFA] p-3.5 rounded-xl border border-gray-200/70 space-y-1">
            <span className="text-[10px] font-bold text-gray-400 block">اسم المستند</span>
            <p className="font-bold text-[#011222]">{doc.name}</p>
          </div>

          <div className="bg-[#FAFAFA] p-3.5 rounded-xl border border-gray-200/70 space-y-1">
            <span className="text-[10px] font-bold text-gray-400 block">نوع الوثيقة</span>
            <p className="font-bold text-[#011222]">{docTypeLabel}</p>
          </div>

          <div className="bg-[#FAFAFA] p-3.5 rounded-xl border border-gray-200/70 space-y-1">
            <span className="text-[10px] font-bold text-gray-400 block">الرقم المرجعي</span>
            <p className="font-bold font-mono text-[#011222]">{docRef}</p>
          </div>

          <div className="bg-[#FAFAFA] p-3.5 rounded-xl border border-gray-200/70 space-y-1">
            <span className="text-[10px] font-bold text-gray-400 block">التاريخ والحجم</span>
            <p className="font-bold font-mono text-[#011222]">
              {docDate} • {doc.size || '—'}
            </p>
          </div>

          <div className="bg-[#FAFAFA] p-3.5 rounded-xl border border-gray-200/70 space-y-1">
            <span className="text-[10px] font-bold text-gray-400 block">الشحنة المرتبطة</span>
            <p className="font-bold font-mono text-[#0284C7]">{docShipment}</p>
            {(doc.originName || doc.destName) && (
              <span className="text-[11px] text-gray-500 block">
                {doc.originName || 'المصدر'} ← {doc.destName || 'الوجهة'}
              </span>
            )}
          </div>

          <div className="bg-[#FAFAFA] p-3.5 rounded-xl border border-gray-200/70 space-y-1">
            <span className="text-[10px] font-bold text-gray-400 block">بيانات الأطراف والحمولة</span>
            <p className="font-bold text-[#011222]">
              {doc.importerName || doc.providerName || doc.uploadedBy || 'وثيقة شحن مسجلة'}
            </p>
            {doc.cargoWeight && (
              <span className="text-[11px] text-gray-500 font-mono block">
                الوزن: {Number(doc.cargoWeight).toLocaleString()} كغ
              </span>
            )}
          </div>
        </div>

        {doc.notes && (
          <div className="bg-[#FFF7ED]/70 border border-[#FB8731]/20 rounded-xl p-3.5 text-xs text-[#011222]">
            <span className="text-[10px] font-bold text-[#EA580C] block mb-1">ملاحظات المستند</span>
            <p className="leading-relaxed">{doc.notes}</p>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            إغلاق المعاينة
          </button>

          <button
            type="button"
            onClick={() => onDownload?.(doc)}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#018FF8] hover:bg-[#007EE0] text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>تحميل هذا المستند الآن</span>
          </button>
        </div>
      </div>
    </div>
  )
}
