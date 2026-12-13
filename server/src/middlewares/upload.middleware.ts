import multer from 'multer'
import path from 'path'
import fs from 'fs'
import { ENV } from '../config/env.js'

// ضمان وجود مجلد الرفع الأساسي ومجلد الصور الشخصية
const uploadDir = path.resolve(process.cwd(), ENV.UPLOAD_DIR)
export const avatarsUploadDir = path.resolve(uploadDir, 'avatars')

for (const dir of [uploadDir, avatarsUploadDir]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

const createDiskStorage = (targetDir: string) =>
  multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, targetDir)
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase()
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`
      cb(null, `${uniqueSuffix}${ext}`)
    },
  })

const receiptAllowedMimes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]

const avatarAllowedMimes = [
  'image/jpeg',
  'image/png',
  'image/webp',
]

const createMimeFilter =
  (allowedMimes: string[], errorMessage: string): multer.Options['fileFilter'] =>
  (_req, file, cb) => {
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error(errorMessage))
    }
  }

export const uploadReceipt = multer({
  storage: createDiskStorage(uploadDir),
  limits: {
    fileSize: ENV.MAX_FILE_SIZE_MB * 1024 * 1024,
  },
  fileFilter: createMimeFilter(
    receiptAllowedMimes,
    'الملف غير مدعوم! الصيغ المسموحة: JPG, PNG, WEBP, PDF فقط.'
  ),
})

export const uploadAvatar = multer({
  storage: createDiskStorage(avatarsUploadDir),
  limits: {
    fileSize: ENV.MAX_FILE_SIZE_MB * 1024 * 1024,
  },
  fileFilter: createMimeFilter(
    avatarAllowedMimes,
    'صيغة الصورة غير مدعومة! الصيغ المسموحة: JPG, PNG, WEBP فقط.'
  ),
})

/**
 * حذف ملف الصورة الشخصية القديم بأمان من مجلد avatars فقط.
 */
export async function removeAvatarFileSafely(avatarUrl?: string | null) {
  if (!avatarUrl || typeof avatarUrl !== 'string') return
  const match = avatarUrl.match(/\/uploads\/avatars\/([^/?#]+)$/)
  if (!match) return

  const fileName = path.basename(match[1])
  if (!fileName || fileName === '.' || fileName === '..') return

  const resolvedPath = path.resolve(avatarsUploadDir, fileName)
  if (!resolvedPath.startsWith(`${avatarsUploadDir}${path.sep}`)) return

  try {
    await fs.promises.unlink(resolvedPath)
  } catch {
    // تجاهل الخطأ إذا لم يكن الملف موجوداً بالفعل على القرص
  }
}
