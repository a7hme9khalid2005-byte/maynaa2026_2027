import { useState, useEffect } from 'react'
import { FileText } from 'lucide-react'
import api from '../../services/api'

/**
 * Renders either a public image URL directly or fetches a protected /uploads/* file
 * with the authenticated Bearer token as an Object URL.
 */
export default function ProtectedImage({ src, alt, className = '', fallbackText = 'لا تتوفر صورة معاينة لهذا الإيصال' }) {
  const isProtected = typeof src === 'string' && (src.startsWith('/uploads/') || src.startsWith('/api/v1/uploads/'))
  const [objectUrl, setObjectUrl] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!src || !isProtected) return undefined
    let active = true
    let createdUrl = ''

    api.fetchProtectedBlob(src)
      .then((blob) => {
        if (!active) return
        createdUrl = URL.createObjectURL(blob)
        setObjectUrl(createdUrl)
        setFailed(false)
      })
      .catch(() => {
        if (active) setFailed(true)
      })

    return () => {
      active = false
      if (createdUrl) URL.revokeObjectURL(createdUrl)
    }
  }, [src, isProtected])

  const displaySrc = isProtected ? objectUrl : src

  if (!src || failed || (isProtected && !objectUrl)) {
    return (
      <div className={`flex flex-col items-center justify-center bg-gray-100 text-gray-500 p-6 text-center ${className}`}>
        <FileText className="w-8 h-8 mb-2 opacity-40" />
        <span className="text-xs font-bold">{fallbackText}</span>
      </div>
    )
  }

  return (
    <img
      src={displaySrc}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  )
}
