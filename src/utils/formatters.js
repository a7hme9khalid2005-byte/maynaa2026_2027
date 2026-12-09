/**
 * Cleanly extract up to 2 initials from a display name, ignoring parenthesized labels and digits.
 */
export function getInitials(name, fallback = 'م') {
  if (!name || typeof name !== 'string') return fallback
  const cleaned = name
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[0-9()[\]{}<>@._-]+/g, ' ')
    .trim()

  const parts = cleaned.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return fallback
}

const SECTOR_MAP = {
  SEA: 'شحن بحري',
  SEA_FREIGHT: 'شحن بحري',
  AIR: 'شحن جوي',
  AIR_FREIGHT: 'شحن جوي',
  LAND: 'نقل بري',
  LAND_TRANSPORT: 'نقل بري',
  CUSTOMS: 'تخليص جمركي',
  CUSTOMS_CLEARANCE: 'تخليص جمركي',
}

export function translateSector(sector) {
  if (!sector) return 'شحن بحري'
  const key = String(sector).toUpperCase().trim()
  return SECTOR_MAP[key] || sector
}

const DOC_TYPE_MAP = {
  COMMERCIAL_INVOICE: 'فاتورة تجارية',
  BILL_OF_LADING: 'بوليصة شحن',
  CERTIFICATE_OF_ORIGIN: 'شهادة منشأ',
  PACKING_LIST: 'قائمة التعبئة',
  CUSTOMS_DECLARATION: 'بيان جمركي',
  INSURANCE_POLICY: 'بوليصة تأمين',
}

export function translateDocType(docType) {
  if (!docType) return 'مستند رسمي'
  const key = String(docType).toUpperCase().trim()
  return DOC_TYPE_MAP[key] || docType
}

/**
 * Format Arabic count using exact singular, dual, few (3-10), and 11+ forms.
 */
export function formatArabicCount(count, forms) {
  const n = Math.max(0, Number(count) || 0)
  if (n === 0) return forms.zero ?? `0 ${forms.few}`
  if (n === 1) return forms.one
  if (n === 2) return forms.two
  if (n >= 3 && n <= 10) return `${n} ${forms.few}`
  return `${n} ${forms.many ?? forms.few}`
}

/**
 * Format Arabic relative timestamp from elapsed minutes.
 */
export function formatArabicRelativeTime(diffMinutes) {
  const mins = Math.max(0, Math.round(Number(diffMinutes) || 0))
  if (mins < 1) return 'الآن'
  if (mins < 60) {
    if (mins === 1) return 'منذ دقيقة واحدة'
    if (mins === 2) return 'منذ دقيقتين'
    if (mins <= 10) return `منذ ${mins} دقائق`
    return `منذ ${mins} دقيقة`
  }
  const hours = Math.round(mins / 60)
  if (hours < 24) {
    if (hours === 1) return 'منذ ساعة'
    if (hours === 2) return 'منذ ساعتين'
    if (hours <= 10) return `منذ ${hours} ساعات`
    return `منذ ${hours} ساعة`
  }
  const days = Math.round(hours / 24)
  if (days === 1) return 'منذ يوم واحد'
  if (days === 2) return 'منذ يومين'
  if (days <= 10) return `منذ ${days} أيام`
  return `منذ ${days} يوماً`
}
