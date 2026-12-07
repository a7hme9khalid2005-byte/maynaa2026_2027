import api from '../services/api'

/**
 * Document Downloader Utility
 * Downloads the real uploaded file when available or falls back to summary TXT.
 */
export async function downloadShippingDocument(doc, { simulateError = false } = {}) {
  if (simulateError) {
    throw new Error('فشل الاتصال بخادم المستندات الجمركية (خطأ في الشبكة)')
  }

  const cleanName = (doc.name || 'document').replace(/[\\/:*?"<>|]/g, '_')

  if (doc.fileUrl && (doc.fileUrl.startsWith('/uploads/') || doc.fileUrl.startsWith('/api/v1/uploads/'))) {
    const blob = await api.fetchProtectedBlob(doc.fileUrl)
    const extMatch = doc.fileUrl.match(/(\.[a-zA-Z0-9]+)$/)
    const ext = extMatch ? extMatch[1] : ''
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = cleanName.endsWith(ext) ? cleanName : `${cleanName}${ext}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return { success: true, fileName: a.download }
  }

  const content = `======================================================================
MEYNAA LOGISTICS - DOCUMENTATION PORTAL
وثيقة شحن وتخليص جمركي معتمدة
======================================================================
اسم المستند: ${doc.name}
معرف الوثيقة: ${doc.id}
الرقم المرجعي: ${doc.refNo || 'غير متوفر'}
رقم الشحنة المرتبطة: ${doc.shipment}
نوع المستند: ${doc.type || doc.typeBadge || 'B/L'}
تاريخ الإصدار والرفع: ${doc.date}
حجم الملف: ${doc.size || '-'}
حالة التدقيق الجمركي: ${doc.status}
======================================================================
تم التحقق والاعتماد الرقمي من خلال منصة ميناء للخدمات اللوجستية 2026.
كافة الحقوق محفوظة © MEYNAA Logistics.
======================================================================
`

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${cleanName}_${doc.id}.txt`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)

  return true
}
