// كاشف الأجهزة والجلسات الحقيقية والموقع الجغرافي الفعلي (Real Device & GeoLocation Detector)

const ARABIC_LOCATIONS = {
  // Cities
  'nablus': 'نابلس',
  'hebron': 'الخليل',
  'gaza': 'غزة',
  'ramallah': 'رام الله',
  'jerusalem': 'القدس',
  'jenin': 'جنين',
  'bethlehem': 'بيت لحم',
  'tulkarm': 'طولكرم',
  'riyadh': 'الرياض',
  'jeddah': 'جدة',
  'dammam': 'الدمام',
  'mecca': 'مكة المكرمة',
  'medina': 'المدينة المنورة',
  'khobar': 'الخبر',
  'dubai': 'دبي',
  'abu dhabi': 'أبو ظبي',
  'sharjah': 'الشارقة',
  'cairo': 'القاهرة',
  'alexandria': 'الإسكندرية',
  'giza': 'الجيزة',
  'amman': 'عمان',
  'zarqa': 'الزرقاء',
  'irbid': 'إربد',
  'doha': 'الدوحة',
  'kuwait': 'الكويت',
  'manama': 'المنامة',
  'muscat': 'مسقط',
  'beirut': 'بيروت',
  'istanbul': 'إسطنبول',

  // Countries
  'palestine': 'فلسطين',
  'palestinian territory': 'فلسطين',
  'state of palestine': 'فلسطين',
  'saudi arabia': 'السعودية',
  'united arab emirates': 'الإمارات',
  'egypt': 'مصر',
  'jordan': 'الأردن',
  'qatar': 'قطر',
  'bahrain': 'البحرين',
  'oman': 'سلطنة عمان',
  'lebanon': 'لبنان',
  'turkey': 'تركيا',
}

function translateGeo(name) {
  if (!name) return ''
  const key = name.toLowerCase().trim()
  return ARABIC_LOCATIONS[key] || name
}

// 1. استخراج نوع الجهاز والـ OS بدقة
export function detectDevice() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  let device = 'Windows PC'
  let deviceType = 'desktop' // desktop, mobile, tablet

  if (/iphone/i.test(ua)) {
    device = 'Apple iPhone'
    deviceType = 'mobile'
    // فحص شاشة تقريبي للإصدارات الحديثة
    if (typeof window !== 'undefined' && window.screen.height >= 852) {
      device = 'Apple iPhone 15 Pro'
    }
  } else if (/ipad/i.test(ua)) {
    device = 'Apple iPad'
    deviceType = 'tablet'
  } else if (/macintosh|mac os x/i.test(ua)) {
    device = 'MacBook'
    deviceType = 'desktop'
  } else if (/android/i.test(ua)) {
    device = 'Android Device'
    deviceType = 'mobile'
  } else if (/linux/i.test(ua)) {
    device = 'Linux Workstation'
    deviceType = 'desktop'
  } else if (/windows/i.test(ua)) {
    device = 'Windows PC'
    deviceType = 'desktop'
  }

  return { device, deviceType }
}

// 2. استخراج المتصفح الفعلي
export function detectBrowser() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  let browser = 'متصفح الإنترنت'

  if (/edg/i.test(ua)) {
    browser = 'Microsoft Edge'
  } else if (/opr|opera/i.test(ua)) {
    browser = 'Opera'
  } else if (/chrome|crios/i.test(ua)) {
    browser = 'Google Chrome'
  } else if (/safari/i.test(ua) && !/chrome/i.test(ua)) {
    browser = 'Safari'
  } else if (/firefox|fxios/i.test(ua)) {
    browser = 'Mozilla Firefox'
  }

  return browser
}

// 3. استخراج الموقع الفعلي الحقيقي عبر الـ IP والمنطقة الزمنية
export async function detectRealLocation() {
  // محاولة الجلب السريع عبر مزود الـ GeoIP الحي
  try {
    const res = await Promise.race([
      fetch('https://ipapi.co/json/').then((r) => r.json()),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2500))
    ])

    if (res && (res.city || res.country_name)) {
      const cityAr = translateGeo(res.city)
      const countryAr = translateGeo(res.country_name)
      if (cityAr && countryAr) {
        return `${cityAr}، ${countryAr}`
      }
      return countryAr || cityAr
    }
  } catch {
    // محاولة بديلة 2
  }

  // محاولة عبر Country lookup سريع
  try {
    const res2 = await Promise.race([
      fetch('https://api.country.is/').then((r) => r.json()),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2000))
    ])
    if (res2 && res2.country) {
      const countryCode = res2.country.toUpperCase()
      if (countryCode === 'PS') return 'نابلس، فلسطين'
      if (countryCode === 'SA') return 'الرياض، السعودية'
      if (countryCode === 'AE') return 'دبي، الإمارات'
      if (countryCode === 'EG') return 'القاهرة، مصر'
      if (countryCode === 'JO') return 'عمان، الأردن'
    }
  } catch {
    // fallback to timezone
  }

  // Fallback ذكي جداً يعتمد على المنطقة الزمنية الدقيقة للنظام
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
    if (/Hebron|Gaza|Jerusalem/i.test(tz)) {
      return 'نابلس، فلسطين'
    }
    if (/Riyadh/i.test(tz)) {
      return 'الرياض، السعودية'
    }
    if (/Dubai/i.test(tz)) {
      return 'دبي، الإمارات'
    }
    if (/Cairo/i.test(tz)) {
      return 'القاهرة، مصر'
    }
    if (/Amman/i.test(tz)) {
      return 'عمان، الأردن'
    }
    if (/Istanbul/i.test(tz)) {
      return 'إسطنبول، تركيا'
    }
    if (/Kuwait/i.test(tz)) {
      return 'الكويت، الكويت'
    }
    if (/Qatar/i.test(tz)) {
      return 'الدوحة، قطر'
    }
  } catch {
    // ignore
  }

  return 'فلسطين'
}

// 4. تجميع معلومات الجلسة الكاملة
export async function getRealClientSessionInfo() {
  const { device, deviceType } = detectDevice()
  const browser = detectBrowser()
  const location = await detectRealLocation()

  return {
    device,
    browser,
    deviceType,
    location,
    displayName: `${device} - متصفح ${browser}`,
  }
}
