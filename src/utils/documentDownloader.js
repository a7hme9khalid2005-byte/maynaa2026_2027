/**
 * Document Downloader Utility
 * Generates an official shipping document file and triggers browser download
 */
export async function downloadShippingDocument(doc, { simulateError = false } = {}) {
  // Simulate 600ms network delay for realistic experience
  await new Promise((resolve) => setTimeout(resolve, 600))

  if (simulateError) {
    throw new Error('فشل الاتصال بخادم المستندات الجمركية (خطأ في الشبكة)')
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
  const cleanName = (doc.name || 'document').replace(/[\\/:*?"<>|]/g, '_')
  a.href = url
  a.download = `${cleanName}_${doc.id}.txt`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)

  return true
}
