import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

function getHomePathForRole(role) {
  const normalized = String(role || '').toUpperCase()
  if (normalized === 'SUPER_ADMIN' || normalized === 'ADMIN') return '/admin'
  if (normalized === 'PROVIDER') return '/dashboard'
  return '/importer'
}

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, token, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#011222] flex items-center justify-center font-almarai" dir="rtl">
        <div className="flex flex-col items-center gap-3 text-white">
          <div className="w-10 h-10 rounded-full border-4 border-[#FB8731] border-t-transparent animate-spin" />
          <p className="text-sm font-bold text-white/80">جاري التحقق من الجلسة...</p>
        </div>
      </div>
    )
  }

  if (!user || !token) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const userRole = String(user.role || '').toUpperCase()
    const normalizedAllowed = allowedRoles.map((r) => r.toUpperCase())
    if (!normalizedAllowed.includes(userRole)) {
      return <Navigate to={getHomePathForRole(userRole)} replace />
    }
  }

  return children
}
