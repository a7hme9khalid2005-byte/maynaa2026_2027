import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Bell,
  X,
  Home,
  Users,
  Truck,
  Box,
  Wallet,
  Headphones,
  Settings,
  MapPin,
  Clock,
  Sparkles,
  ArrowLeft,
  CornerDownLeft,
  Loader2
} from 'lucide-react'
import { useNotifications } from '../../context/NotificationContext'
import { useAuth } from '../../context/AuthContext'
import authService from '../../services/authService'
import UserAvatar from '../common/UserAvatar'
import api from '../../services/api'

function normalizeArabicQuery(text) {
  return String(text || '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
    .trim()
}

// Platform navigation routes for Admin Command Palette
const PLATFORM_SEARCH_DATABASE = [
  // 1. Pages & Tools
  {
    category: 'أقسام وصفحات المنصة',
    type: 'page',
    title: 'لوحة التحكم والمؤشرات الرئيسية',
    desc: 'نظرة عامة على الإيرادات، المؤشرات المالية، وحركة البضائع على الخريطة',
    path: '/admin',
    icon: Home,
    iconColor: 'text-[#0284C7] bg-blue-50',
    keywords: ['لوحة', 'رئيسية', 'مؤشرات', 'احصائيات', 'خريطة', 'داشبورد', 'إيرادات', 'admin']
  },
  {
    category: 'أقسام وصفحات المنصة',
    type: 'page',
    title: 'إدارة المستخدمين والشركات',
    desc: 'التحكم بحسابات المستوردين، مزودي الخدمة، الناقلين، والصلاحيات',
    path: '/admin/users',
    icon: Users,
    iconColor: 'text-purple-600 bg-purple-50',
    keywords: ['مستخدمين', 'شركات', 'مستوردين', 'مزودين', 'صلاحيات', 'توثيق', 'users']
  },
  {
    category: 'أقسام وصفحات المنصة',
    type: 'page',
    title: 'غرفة القيادة والتحكم بالأسطول GPS',
    desc: 'التتبع المباشر للشاحنات على الخريطة، مسارات الرحلات، وتنبيهات الطوارئ',
    path: '/admin/fleet',
    icon: Truck,
    iconColor: 'text-[#FB8731] bg-orange-50',
    keywords: ['أسطول', 'شاحنات', 'تتبع', 'ملاحة', 'سائقين', 'طوارئ', 'مسار', 'gps', 'fleet']
  },
  {
    category: 'أقسام وصفحات المنصة',
    type: 'page',
    title: 'إدارة الشحنات والعمليات اللوجستية',
    desc: 'متابعة الشحنات البرية، البحرية، الجوية، وجداول التخليص الجمركي',
    path: '/admin/shipments',
    icon: Box,
    iconColor: 'text-[#009F65] bg-emerald-50',
    keywords: ['شحنات', 'بحرية', 'برية', 'جوية', 'جمارك', 'تخليص', 'بوالص', 'shipments']
  },
  {
    category: 'أقسام وصفحات المنصة',
    type: 'page',
    title: 'الإدارة المالية والفوترة والعمولات',
    desc: 'سجل العمولات المستحقة، المبالغ المعتمدة، الفواتير، والمستردات',
    path: '/admin/finance',
    icon: Wallet,
    iconColor: 'text-[#0284C7] bg-sky-50',
    keywords: ['مالية', 'فوترة', 'عمولات', 'أرباح', 'مدفوعات', 'حسابات', 'مبالغ', 'finance']
  },
  {
    category: 'أقسام وصفحات المنصة',
    type: 'page',
    title: 'مركز خدمة العملاء والدعم الفني',
    desc: 'نظام إدارة التذاكر، البلاغات العاجلة، وقنوات التواصل مع العملاء',
    path: '/admin/support',
    icon: Headphones,
    iconColor: 'text-rose-600 bg-rose-50',
    keywords: ['دعم', 'تذاكر', 'شكاوى', 'مساعدة', 'خدمة عملاء', 'تذكرة', 'support']
  },
  {
    category: 'أقسام وصفحات المنصة',
    type: 'page',
    title: 'إعدادات المنصة وسياسات التشغيل',
    desc: 'نسب العمولات، بوابات الرسائل SMS، Webhooks، والشروط والسياسات',
    path: '/admin/settings',
    icon: Settings,
    iconColor: 'text-slate-700 bg-slate-100',
    keywords: ['إعدادات', 'عمولة', 'رسائل', 'sms', 'سياسات', 'شروط', 'webhooks', 'settings']
  }
]

export default function AdminHeader({
  title,
  searchPlaceholder = 'ابحث في المنصة...',
  onSearch,
  searchValue = '',
  children
}) {
  const navigate = useNavigate()
  const { openNotifications, unreadCount } = useNotifications()
  const { user: authUser } = useAuth() || {}
  const currentUser = authUser || authService.getCurrentUser()
  const adminDisplayName = currentUser?.fullName || 'أحمد المدير العام'
  const adminRoleLabel = currentUser?.companyProfile?.jobTitle || 'مدير المنصة'
  const searchWrapperRef = useRef(null)

  const [isOpen, setIsOpen] = useState(false)
  const [internalQuery, setInternalQuery] = useState('')
  const [liveResults, setLiveResults] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState(null)
  const [completedQuery, setCompletedQuery] = useState('')
  const searchRequestIdRef = useRef(0)

  // Current query is controlled or internal
  const currentQuery = searchValue !== undefined && searchValue !== '' ? searchValue : internalQuery

  const handleInputChange = (val) => {
    setInternalQuery(val)
    if (onSearch) {
      onSearch(val)
    }
    const nextTrimmed = val.trim().toLowerCase()
    searchRequestIdRef.current += 1
    if (!nextTrimmed) {
      setLiveResults([])
      setIsSearching(false)
      setSearchError(null)
      setCompletedQuery('')
    } else {
      setIsSearching(true)
      setSearchError(null)
    }
    setIsOpen(true)
  }

  const handleClear = () => {
    searchRequestIdRef.current += 1
    setInternalQuery('')
    setLiveResults([])
    setIsSearching(false)
    setSearchError(null)
    setCompletedQuery('')
    if (onSearch) {
      onSearch('')
    }
  }

  // Handle outside click & ESC key to close search dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  // Filter items matching query + live backend search (with stale-response & abort protection)
  const trimmedQuery = currentQuery.trim().toLowerCase()
  const normalizedQuery = normalizeArabicQuery(currentQuery)

  useEffect(() => {
    if (!trimmedQuery) return

    const reqId = ++searchRequestIdRef.current
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null

    const timer = setTimeout(() => {
      setIsSearching(true)
      setSearchError(null)
      api
        .request(`/admin/search?q=${encodeURIComponent(trimmedQuery)}`, {
          method: 'GET',
          ...(controller ? { signal: controller.signal } : {})
        })
        .then((res) => {
          if (searchRequestIdRef.current !== reqId) return
          const data = res?.data || {}
          const mapped = []
          if (Array.isArray(data.users)) {
            data.users.forEach((u) =>
              mapped.push({
                category: 'المستخدمون والشركات',
                type: 'user',
                title: u.fullName || u.email,
                desc: u.companyProfile?.companyNameAr || u.role,
                path: '/admin/users',
                icon: Users,
                iconColor: 'text-[#0284C7] bg-blue-50',
                keywords: []
              })
            )
          }
          if (Array.isArray(data.shipments)) {
            data.shipments.forEach((s) =>
              mapped.push({
                category: 'الشحنات المسجلة',
                type: 'shipment',
                title: s.trackingNumber || s.id,
                desc: `${s.originName || ''} ➔ ${s.destName || ''}`,
                path: '/admin/shipments',
                icon: Box,
                iconColor: 'text-emerald-600 bg-emerald-50',
                keywords: []
              })
            )
          }
          if (Array.isArray(data.trucks)) {
            data.trucks.forEach((t) =>
              mapped.push({
                category: 'أسطول الشاحنات',
                type: 'truck',
                title: t.fleetCode || t.plateNumber,
                desc: `${t.plateNumber || ''} - ${t.currentCity || ''}`,
                path: '/admin/fleet',
                icon: Truck,
                iconColor: 'text-[#FB8731] bg-orange-50',
                keywords: []
              })
            )
          }
          setLiveResults(mapped)
          setCompletedQuery(trimmedQuery)
          setSearchError(null)
          setIsSearching(false)
        })
        .catch((err) => {
          if (err?.name === 'AbortError' || searchRequestIdRef.current !== reqId) return
          setLiveResults([])
          setSearchError(err?.message || 'تعذر تنفيذ البحث حالياً، يرجى المحاولة مرة أخرى')
          setCompletedQuery(trimmedQuery)
          setIsSearching(false)
        })
    }, 250)

    return () => {
      clearTimeout(timer)
      if (controller) controller.abort()
    }
  }, [trimmedQuery])

  const filteredNav = PLATFORM_SEARCH_DATABASE.filter((item) => {
    if (!normalizedQuery) return false
    const matchTitle = normalizeArabicQuery(item.title).includes(normalizedQuery)
    const matchDesc = normalizeArabicQuery(item.desc).includes(normalizedQuery)
    const matchCategory = normalizeArabicQuery(item.category).includes(normalizedQuery)
    const matchKeywords = item.keywords.some((kw) => normalizeArabicQuery(kw).includes(normalizedQuery))
    return matchTitle || matchDesc || matchCategory || matchKeywords
  })
  const visibleLiveResults = trimmedQuery && completedQuery === trimmedQuery ? liveResults : []
  const isLoadingResults = Boolean(trimmedQuery) && !searchError && (isSearching || completedQuery !== trimmedQuery)
  const filteredResults = [...filteredNav, ...visibleLiveResults]

  // Group filtered results by category
  const groupedResults = filteredResults.reduce((acc, item) => {
    if (!acc[item.category]) acc[item.category] = []
    acc[item.category].push(item)
    return acc
  }, {})

  const handleSelectResult = (item) => {
    setIsOpen(false)
    navigate(item.path)
  }

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 sm:gap-6 bg-white pr-16 pl-4 pt-14 pb-3.5 lg:px-8 lg:py-3.5 border-b border-gray-100 font-almarai sticky top-0 z-[1100]" dir="rtl">
      
      {/* 1. Right Side in RTL: Interactive Search Bar with Live Command Dropdown */}
      <div ref={searchWrapperRef} className="relative flex-1 min-w-[160px] max-w-md">
        <div className="relative">
          <input
            type="text"
            value={currentQuery}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder={searchPlaceholder}
            className={`w-full bg-[#F4F6F9] border rounded-full py-2.5 pr-11 pl-10 text-sm text-gray-700 placeholder:text-gray-400 focus:outline-none focus:border-[#FB8731] focus:bg-white transition-all text-right tracking-wide shadow-2xs ${
              isOpen ? 'border-[#FB8731] bg-white ring-2 ring-[#FB8731]/15' : 'border-gray-200/80'
            }`}
          />
          
          {/* Search Icon */}
          <Search className="w-4 h-4 text-gray-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />

          {/* Clear Button */}
          {currentQuery ? (
            <button
              type="button"
              onClick={handleClear}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors p-1 rounded-full hover:bg-gray-100 cursor-pointer"
              title="مسح البحث"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span className="hidden sm:inline-block absolute left-3.5 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 font-mono bg-gray-200/60 px-1.5 py-0.5 rounded">
              Ctrl+K
            </span>
          )}
        </div>

        {/* ============================================================== */}
        {/* LIVE SEARCH RESULTS DROPDOWN (COMMAND PALETTE) */}
        {/* ============================================================== */}
        {isOpen && (
          <div className="absolute top-full mt-2 right-0 w-full sm:w-[500px] bg-white rounded-2xl shadow-[0_20px_50px_rgba(1,18,34,0.22)] border border-gray-200 z-[1200] overflow-hidden text-right animate-fade-in divide-y divide-gray-100">
            
            {/* Header / Stats */}
            <div className="p-3 bg-gray-50 flex items-center justify-between text-xs text-gray-500 font-medium">
              <span className="flex items-center gap-1.5 text-[#011222] font-bold">
                {isLoadingResults ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#FB8731] animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#FB8731]" />
                )}
                {!trimmedQuery
                  ? 'الاختصارات والصفحات الشائعة'
                  : isLoadingResults
                    ? `جاري البحث عن "${currentQuery}"...`
                    : `نتائج البحث عن "${currentQuery}" (${filteredResults.length})`}
              </span>
              <span className="text-[10px] text-gray-400 font-mono">اضغط Esc للإغلاق</span>
            </div>

            {/* Results Body */}
            <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
              {/* When no query: Show Popular Shortcuts */}
              {!trimmedQuery && (
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-gray-400 px-3 block mb-1">
                    أقسام المنصة السريعة
                  </span>
                  {PLATFORM_SEARCH_DATABASE.filter((i) => i.type === 'page').map((page) => {
                    const Icon = page.icon
                    return (
                      <button
                        key={page.path}
                        type="button"
                        onClick={() => handleSelectResult(page)}
                        className="w-full p-2.5 rounded-xl hover:bg-gray-50 flex items-center justify-between gap-3 text-right transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${page.iconColor}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-black text-[#011222] group-hover:text-[#FB8731] transition-colors">
                              {page.title}
                            </div>
                            <div className="text-[10px] text-gray-400 line-clamp-1">
                              {page.desc}
                            </div>
                          </div>
                        </div>
                        <CornerDownLeft className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#FB8731] transition-colors shrink-0" />
                      </button>
                    )
                  })}
                </div>
              )}

              {/* When typing & matches found: Grouped results */}
              {trimmedQuery && filteredResults.length > 0 && (
                Object.entries(groupedResults).map(([category, items]) => (
                  <div key={category} className="space-y-1">
                    <span className="text-[10px] font-black text-gray-400 px-3 block mb-1">
                      {category} ({items.length})
                    </span>
                    {items.map((item, idx) => {
                      const Icon = item.icon || MapPin
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectResult(item)}
                          className="w-full p-2.5 rounded-xl hover:bg-orange-50/50 flex items-center justify-between gap-3 text-right transition-all cursor-pointer group border border-transparent hover:border-[#FED7AA]"
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${item.iconColor || 'bg-gray-100 text-gray-600'}`}>
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-black text-[#011222] group-hover:text-[#FB8731] transition-colors truncate">
                                  {item.title}
                                </span>
                                {item.badge && (
                                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${item.badgeColor}`}>
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-gray-500 truncate mt-0.5 font-medium">
                                {item.desc}
                              </div>
                            </div>
                          </div>
                          <ArrowLeft className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#FB8731] group-hover:-translate-x-0.5 transition-all shrink-0" />
                        </button>
                      )
                    })}
                  </div>
                ))
              )}

              {/* When loading initial results for this query */}
              {trimmedQuery && isLoadingResults && filteredResults.length === 0 && (
                <div className="text-center py-8 px-4 space-y-2.5">
                  <div className="w-10 h-10 rounded-full bg-orange-50 text-[#FB8731] mx-auto flex items-center justify-center">
                    <Loader2 className="w-5 h-5 animate-spin" />
                  </div>
                  <h4 className="text-xs font-black text-[#011222]">
                    جاري البحث في بيانات المنصة...
                  </h4>
                  <p className="text-[11px] text-gray-400">
                    يتم البحث في المستخدمين والشحنات والأسطول عن "{currentQuery}"
                  </p>
                </div>
              )}

              {/* When search request failed */}
              {trimmedQuery && searchError && filteredResults.length === 0 && (
                <div className="text-center py-8 px-4 space-y-2">
                  <div className="w-10 h-10 rounded-full bg-red-50 text-red-500 mx-auto flex items-center justify-center">
                    <Search className="w-5 h-5" />
                  </div>
                  <h4 className="text-xs font-black text-red-700">
                    {searchError}
                  </h4>
                  <p className="text-[11px] text-gray-400 max-w-xs mx-auto">
                    تحقق من الاتصال بالخادم أو أعد كتابة عبارة البحث
                  </p>
                </div>
              )}

              {/* When typing & NO matches found after search completes */}
              {trimmedQuery && !isLoadingResults && !searchError && completedQuery === trimmedQuery && filteredResults.length === 0 && (
                <div className="text-center py-8 px-4 space-y-2">
                  <div className="w-10 h-10 rounded-full bg-gray-100 text-gray-400 mx-auto flex items-center justify-center">
                    <Search className="w-5 h-5" />
                  </div>
                  <h4 className="text-xs font-black text-gray-700">
                    لم نجد أي نتائج مطابقة لـ "{currentQuery}"
                  </h4>
                  <p className="text-[11px] text-gray-400 max-w-xs mx-auto">
                    جرّب البحث باسم شاحنة (مثل 884)، اسم عميل، مسار (مثل جدة أو دبي)، أو صفحة معينة
                  </p>
                </div>
              )}

              {/* Subtle status while live backend records are still loading beneath local nav matches */}
              {trimmedQuery && isLoadingResults && filteredResults.length > 0 && (
                <div className="px-3 py-2 flex items-center gap-2 text-[11px] font-medium text-gray-500 bg-gray-50/70 rounded-xl">
                  <Loader2 className="w-3.5 h-3.5 text-[#FB8731] animate-spin shrink-0" />
                  <span>جاري جلب النتائج المباشرة من قاعدة البيانات...</span>
                </div>
              )}
            </div>

            {/* Dropdown Footer Quick Link */}
            <div className="p-2.5 bg-gray-50/80 flex items-center justify-between text-[11px] text-gray-500">
              <span className="flex items-center gap-1 font-medium">
                <Clock className="w-3 h-3 text-gray-400" />
                بحث شامل وفوري في بيانات المنصة
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false)
                  navigate('/admin/shipments')
                }}
                className="text-[#0284C7] hover:text-[#011222] font-bold transition-colors cursor-pointer"
              >
                انتقال إلى إدارة الشحنات ➔
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Title / Custom Actions slot (if any) */}
      {title && (
        <div className="hidden lg:block text-slate-700 font-black text-sm">
          {title}
        </div>
      )}

      {children}

      {/* 2. Left Side in RTL: User Profile & Notifications matching media_1794247160709_c92d6393.png */}
      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        {/* Profile Avatar & Info matching media_1794247160709_c92d6393.png */}
        <div className="flex items-center gap-2.5 text-right min-w-0">
          <div className="hidden sm:block min-w-0">
            <h4 className="text-sm font-black text-[#011222] leading-tight whitespace-nowrap truncate max-w-[160px]">
              {adminDisplayName}
            </h4>
            <p className="text-[11px] text-gray-400 font-bold truncate max-w-[160px]">{adminRoleLabel}</p>
          </div>
          <UserAvatar
            src={currentUser?.avatarUrl}
            name={adminDisplayName}
            fallback="أم"
            sizeClass="w-10 h-10"
            roundedClass="rounded-full"
            textClass="text-xs"
            bgClass="bg-[#011222]"
            className="border-2 border-slate-300 shadow-xs"
          />
        </div>

        {/* Notifications Bell (on the far left) */}
        <button
          type="button"
          onClick={openNotifications}
          className="relative p-2 text-[#011222] hover:text-[#FB8731] transition-colors cursor-pointer"
          title="الإشعارات والتنبيهات"
        >
          <Bell className="w-6 h-6" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center ring-2 ring-white font-mono">
              {unreadCount}
            </span>
          )}
        </button>
      </div>
    </header>
  )
}
