import { useEffect, useRef, useState } from 'react'
import { Camera, Loader2, Trash2 } from 'lucide-react'
import api from '../../services/api'
import authService from '../../services/authService'
import { useAuth } from '../../context/AuthContext'
import { getInitials } from '../../utils/formatters'
import {
  ALLOWED_AVATAR_TYPES,
  MAX_AVATAR_BYTES,
  getEffectiveAvatarUrl,
} from '../../utils/avatarHelper'

/**
 * يعرض صورة الملف الشخصي للمستخدم مع التراجع التلقائي إلى الأحرف الأولى عند غيابها أو تعذر تحميلها.
 */
export function UserAvatar({
  user,
  src,
  name,
  fallback = 'م',
  sizeClass = 'w-11 h-11',
  roundedClass = 'rounded-2xl',
  bgClass = 'bg-[#FB8731]',
  textClass = 'text-base',
  className = '',
}) {
  const [failedSrc, setFailedSrc] = useState(null)
  const rawSrc = src !== undefined ? src : getEffectiveAvatarUrl(user)
  const resolvedSrc = api.resolveProtectedFileUrl(rawSrc)
  const canShowImage = Boolean(resolvedSrc) && failedSrc !== resolvedSrc

  return (
    <div
      className={`${sizeClass} ${roundedClass} ${bgClass} flex items-center justify-center text-white font-black ${textClass} shrink-0 shadow-md overflow-hidden select-none ${className}`}
    >
      {canShowImage ? (
        <img
          src={resolvedSrc}
          alt={name || 'صورة الملف الشخصي'}
          className="w-full h-full object-cover"
          onError={() => setFailedSrc(resolvedSrc)}
        />
      ) : (
        <span>{getInitials(name, fallback)}</span>
      )}
    </div>
  )
}

/**
 * عنصر تفاعلي لاختيار ومعاينة ورفع وحذف صورة الملف الشخصي في صفحات الإعدادات.
 */
export function EditableUserAvatar({
  user,
  name,
  fallback = 'م',
  sizeClass = 'w-14 h-14',
  roundedClass = 'rounded-2xl',
  onNotify,
}) {
  const { uploadAvatar, deleteAvatar } = useAuth() || {}
  const fileInputRef = useRef(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [isBusy, setIsBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const notify = (msg, isError = false) => {
    if (isError) {
      setErrorMsg(msg)
    } else {
      setErrorMsg(null)
    }
    if (typeof onNotify === 'function') {
      onNotify(msg, isError)
    }
  }

  const handleSelectFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || isBusy) return

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      notify('صيغة الصورة غير مدعومة، يرجى اختيار صورة JPG أو PNG أو WEBP', true)
      return
    }

    if (file.size > MAX_AVATAR_BYTES) {
      notify('حجم الصورة يتجاوز الحد الأقصى المسموح (10 ميجابايت)', true)
      return
    }

    const objectUrl = URL.createObjectURL(file)
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return objectUrl
    })
    setErrorMsg(null)
    setIsBusy(true)

    try {
      const uploader = uploadAvatar || authService.uploadAvatar
      await uploader(file)
      notify('تم حفظ صورة الملف الشخصي بنجاح')
    } catch (err) {
      notify(err?.data?.message || err?.message || 'تعذر رفع صورة الملف الشخصي', true)
    } finally {
      setIsBusy(false)
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
    }
  }

  const currentAvatarUrl = getEffectiveAvatarUrl(user)

  const handleRemoveAvatar = async (e) => {
    e.stopPropagation()
    if (isBusy || !currentAvatarUrl) return

    setErrorMsg(null)
    setIsBusy(true)
    try {
      const remover = deleteAvatar || authService.deleteAvatar
      await remover()
      notify('تمت إزالة صورة الملف الشخصي وإعادتها للافتراضي')
    } catch (err) {
      notify(err?.data?.message || err?.message || 'تعذر إزالة صورة الملف الشخصي', true)
    } finally {
      setIsBusy(false)
    }
  }

  const displaySrc = previewUrl || currentAvatarUrl || null

  return (
    <div className="relative shrink-0 flex flex-col items-center">
      <div className="relative group">
        <button
          type="button"
          onClick={() => !isBusy && fileInputRef.current?.click()}
          disabled={isBusy}
          aria-label="تغيير صورة الملف الشخصي"
          title="اضغط لاختيار صورة للملف الشخصي (JPG, PNG, WEBP)"
          className="relative block rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#FB8731] focus:ring-offset-2 focus:ring-offset-[#011222] cursor-pointer disabled:cursor-wait"
        >
          <UserAvatar
            src={displaySrc}
            name={name}
            fallback={fallback}
            sizeClass={sizeClass}
            roundedClass={roundedClass}
            textClass="text-xl"
            className="ring-2 ring-white/15 group-hover:ring-[#FB8731] transition-all"
          />

          <span
            className={`absolute inset-0 ${roundedClass} bg-[#011222]/55 flex items-center justify-center transition-opacity ${
              isBusy ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            {isBusy ? (
              <Loader2 className="w-5 h-5 text-white animate-spin" />
            ) : (
              <Camera className="w-5 h-5 text-white" />
            )}
          </span>

          <span className="absolute -bottom-1 -left-1 w-6 h-6 rounded-full bg-white text-[#011222] border border-gray-200 shadow-md flex items-center justify-center group-hover:bg-[#FB8731] group-hover:text-white group-hover:border-[#FB8731] transition-colors">
            <Camera className="w-3.5 h-3.5" />
          </span>
        </button>

        {currentAvatarUrl && !isBusy && (
          <button
            type="button"
            onClick={handleRemoveAvatar}
            aria-label="إزالة صورة الملف الشخصي"
            title="إزالة الصورة وإعادتها للافتراضي"
            className="absolute -top-1.5 -left-1.5 w-6 h-6 rounded-full bg-red-500 hover:bg-red-600 text-white border-2 border-[#011222] shadow-md flex items-center justify-center transition-colors cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleSelectFile}
        className="hidden"
      />

      {errorMsg && (
        <p className="mt-1.5 max-w-[180px] text-center text-[10px] font-bold text-red-300 leading-tight">
          {errorMsg}
        </p>
      )}
    </div>
  )
}

export default UserAvatar
