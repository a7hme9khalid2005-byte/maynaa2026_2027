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
