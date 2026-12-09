import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import authService from '../../services/authService'
import { getInitials } from '../../utils/formatters'
import {
  LayoutGrid,
  Zap,
  Ship,
  FileText,
  TrendingUp,
  BarChart3,
  Settings as SettingsIcon,
  LogOut,
  Menu,
  X
} from 'lucide-react'

const navItems = [
  { icon: LayoutGrid, label: 'لوحة القيادة', path: '/dashboard' },
  { icon: Zap, label: 'طلبات الأسعار (RFQ)', path: '/dashboard/rfq' },
  { icon: Ship, label: 'شحناتي', path: '/dashboard/shipments' },
  { icon: FileText, label: 'المستندات', path: '/dashboard/documents' },
  { icon: TrendingUp, label: 'التقييمات والأداء', path: '/dashboard/reviews' },
  { icon: BarChart3, label: 'المالية', path: '/dashboard/payments' },
  { icon: SettingsIcon, label: 'الإعدادات', path: '/dashboard/settings' },
]

export default function Sidebar({ activePath }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user: authUser, logout } = useAuth() || {}
  const currentUser = authUser || authService.getCurrentUser()
  const [openPath, setOpenPath] = useState(null)
  const isOpen = openPath === pathname
  const closeDrawer = () => setOpenPath(null)

  useEffect(() => {
    let lastWidth = window.innerWidth
    const mq = window.matchMedia ? window.matchMedia('(min-width: 1024px)') : null
    const handleResize = () => {
      if (window.innerWidth !== lastWidth) {
        lastWidth = window.innerWidth
        setOpenPath(null)
      }
    }
    const handleMediaChange = () => setOpenPath(null)
    mq?.addEventListener?.('change', handleMediaChange)
    window.addEventListener('resize', handleResize)
    return () => {
      mq?.removeEventListener?.('change', handleMediaChange)
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  const displayName = currentUser?.fullName || currentUser?.name || 'مزود الخدمة'
  const displayCompany = currentUser?.companyName || currentUser?.companyProfile?.companyNameAr || 'شركة خدمات لوجستية معتمدة'
  const displayRole = currentUser?.jobTitle || 'المفوض بالتوقيع'
  const initials = getInitials(displayName, 'مز')

  const handleLogout = () => {
    closeDrawer()
    authService.logout()
    if (logout) {
      logout()
    }
    window.dispatchEvent(new Event('storage'))
    navigate('/login', { replace: true })
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpenPath(pathname)}
        aria-label="فتح القائمة الجانبية"
        className="lg:hidden fixed top-4 right-4 z-40 p-2.5 rounded-xl bg-[#011222] text-white border border-white/20 shadow-lg hover:bg-[#0E2841] transition-colors cursor-pointer"
      >
        <Menu className="w-5 h-5" />
      </button>

      {isOpen && (
        <div
          onClick={closeDrawer}
          className="fixed inset-0 bg-[#011222]/60 backdrop-blur-[2px] z-40 lg:hidden"
        />
      )}

      <aside
        onClick={(e) => {
          if (e.target.closest('a')) closeDrawer()
        }}
        className={`w-[280px] lg:w-[270px] xl:w-[320px] shrink-0 h-screen bg-[#011222] flex flex-col fixed top-0 bottom-0 z-50 lg:z-40 shadow-2xl border-l border-white/5 select-none overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] transition-all duration-300 ${
          isOpen
            ? 'right-0 translate-x-0 visible pointer-events-auto'
            : '-right-full translate-x-full invisible pointer-events-none lg:right-0 lg:translate-x-0 lg:visible lg:pointer-events-auto'
        }`}
      >
      {/* Top Header & Logo matching XD */}
      <div className="pt-6 px-6 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-right">
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="إغلاق القائمة"
              className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <span className="text-white font-black text-2xl tracking-wider block leading-none font-sans">
                MEYNAA
              </span>
              <span className="text-[#FB8731] text-xs font-bold mt-1.5 block">مزود الخدمة</span>
            </div>
          </div>
          <img
            src={typeof window !== 'undefined' ? `${window.location.origin}/images/meynaa-logo.png` : '/images/meynaa-logo.png'}
            alt="MEYNAA ميناء"
            width={48}
            height={48}
            loading="eager"
            decoding="sync"
            className="w-12 h-12 object-contain shrink-0 block"
          />
        </div>
      </div>

      {/* Provider Box - Rectangle 60 (rgb 14,40,65) with dot and trend icon */}
      <div className="px-6 py-2">
        <div className="bg-[#0E2841] border border-blue-900/30 rounded-2xl p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FB8731] shrink-0"></span>
            <span className="text-white text-xs font-bold block truncate max-w-[220px]" title={displayCompany}>
              {displayCompany}
            </span>
          </div>
          <div className="text-[#FB8731] shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Main Navigation Section Header */}
      <div className="px-7 pt-4 pb-1">
        <span className="text-[#777777] text-xs font-bold block">القائمة الرئيسية</span>
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 px-4 py-1 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = activePath === item.path
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center justify-between px-4 py-3 rounded-2xl transition-all duration-200 group relative ${
                isActive
                  ? 'bg-[#0F2D47] text-white font-bold shadow-md'
                  : 'text-[#94A3B8] hover:bg-white/5 hover:text-white font-medium'
              }`}
            >
              {/* Left indicator bar on active item matching XD screenshot */}
              {isActive ? (
                <span className="w-1.5 h-6 bg-[#FB8731] rounded-full shrink-0"></span>
              ) : (
                <span className="w-1.5"></span>
              )}

              <div className="flex items-center gap-3">
                <span className="text-sm">{item.label}</span>
                <Icon
                  className={`w-5 h-5 shrink-0 ${
                    isActive ? 'text-[#FB8731]' : 'text-[#777777] group-hover:text-white'
                  }`}
                />
              </div>
            </Link>
          )
        })}
      </nav>

      {/* Premium Plan Box - Rectangle 65 (rgb 16,38,62) */}
      <div className="px-6 py-3">
        <div className="bg-[#10263E] border border-blue-900/30 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[#FB8731] text-base font-black">
                خطة Premium
              </span>
              <Zap className="w-4 h-4 text-[#FB8731] fill-current" />
            </div>
          </div>
          <p className="text-[#AEAEAE] text-xs leading-relaxed mt-1 text-right">
            تقديم عروض غير محدودة + أولوية في الظهور
          </p>
        </div>
      </div>

      {/* User Profile Box - Rectangle 67 (rgb 15,23,42) */}
      <div className="p-4 mx-6 mb-5 bg-[#0F172A] border border-white/5 rounded-2xl flex items-center justify-between">
        <button
          onClick={handleLogout}
          title="تسجيل الخروج"
          className="p-1.5 rounded-lg text-white/40 hover:text-red-400 hover:bg-white/5 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 text-right overflow-hidden">
          <div className="min-w-0">
            <p className="text-white text-sm font-bold truncate max-w-[150px]" title={displayName}>
              {displayName}
            </p>
            <p className="text-white/60 text-xs mt-0.5 truncate max-w-[150px]">
              {displayRole}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#FB8731] flex items-center justify-center text-white font-black text-base shrink-0 shadow-md">
            {initials}
          </div>
        </div>
      </div>
    </aside>
    </>
  )
}
