export const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_AVATAR_BYTES = 10 * 1024 * 1024
const AVATAR_MAX_DIMENSION = 256

export function parseNotificationPrefs(raw) {
  if (!raw) return {}
  if (typeof raw === 'object' && !Array.isArray(raw)) return { ...raw }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed
      }
    } catch {
      return {}
    }
  }
  return {}
}

/**
 * يستخرج رابط الصورة الفعلي سواء من حقل avatarUrl المباشر أو من التفضيلات المحفوظة في MongoDB.
 */
export function getEffectiveAvatarUrl(user) {
  if (!user || typeof user !== 'object') return null
  if (typeof user.avatarUrl === 'string' && user.avatarUrl.trim().length > 0) {
    return user.avatarUrl.trim()
  }
  const prefs = parseNotificationPrefs(user?.companyProfile?.notificationPrefs)
  if (typeof prefs.__avatarUrl === 'string' && prefs.__avatarUrl.trim().length > 0) {
    return prefs.__avatarUrl.trim()
  }
  return null
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('تعذر قراءة ملف الصورة المختار'))
    }
    img.src = objectUrl
  })
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality)
  })
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('تعذر تحويل الصورة للحفظ'))
      }
    }
    reader.onerror = () => reject(new Error('تعذر قراءة بيانات الصورة'))
    reader.readAsDataURL(blob)
  })
}

/**
 * يتحقق من صلاحية الصورة ويضغطها بأبعاد متناسقة (حتى 256px) لحفظ دائم وسريع في قاعدة البيانات.
 */
export async function compressAvatarToBlobAndDataUrl(file) {
  if (!file || !ALLOWED_AVATAR_TYPES.includes(file.type)) {
    throw new Error('صيغة الصورة غير مدعومة، يرجى اختيار صورة JPG أو PNG أو WEBP')
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('حجم الصورة يتجاوز الحد الأقصى المسموح (10 ميجابايت)')
  }

  const img = await loadImageFromFile(file)
  const srcW = img.naturalWidth || img.width || AVATAR_MAX_DIMENSION
  const srcH = img.naturalHeight || img.height || AVATAR_MAX_DIMENSION
  const scale = Math.min(1, AVATAR_MAX_DIMENSION / Math.max(srcW, srcH))
  const targetW = Math.max(1, Math.round(srcW * scale))
  const targetH = Math.max(1, Math.round(srcH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = targetW
  canvas.height = targetH
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('تعذر معالجة الصورة في المتصفح')
  }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, targetW, targetH)

  let blob = await canvasToBlob(canvas, 'image/webp', 0.85)
  if (!blob || blob.type !== 'image/webp') {
    blob = await canvasToBlob(canvas, 'image/jpeg', 0.85)
  }
  if (!blob) {
    throw new Error('تعذر ضغط الصورة المختارة')
  }

  const dataUrl = await blobToDataUrl(blob)
  return { blob, dataUrl }
}
