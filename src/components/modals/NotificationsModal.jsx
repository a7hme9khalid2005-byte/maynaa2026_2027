/* eslint-disable react-refresh/only-export-components */
import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../services/api'
import authService from '../../services/authService'
import { useAuth } from '../../context/AuthContext'
import { useNotifications } from '../../context/NotificationContext'
import {
  Bell,
  X,
  CheckCheck,
  Ship,
  FileText,
  DollarSign,
  AlertTriangle,
  Trash2,
  Settings,
  ChevronLeft,
  UserCheck
} from 'lucide-react'

const TYPE_CONFIGS = {
  REGISTRATION: { category: 'alerts', icon: UserCheck, iconBg: 'bg-[#EBF5FE]', iconColor: 'text-[#0284C7]' },
  SHIPMENT: { category: 'shipments', icon: Ship, iconBg: 'bg-[#E6F9F0]', iconColor: 'text-[#009F65]' },
  RFQ: { category: 'rfq', icon: FileText, iconBg: 'bg-[#FFF3EA]', iconColor: 'text-[#FB8731]' },
  PAYMENT: { category: 'payments', icon: DollarSign, iconBg: 'bg-[#E6F9F0]', iconColor: 'text-[#009F65]' },
  ALERT: { category: 'alerts', icon: AlertTriangle, iconBg: 'bg-[#FEF3C7]', iconColor: 'text-[#D97706]' },
  INFO: { category: 'alerts', icon: Bell, iconBg: 'bg-[#F1F5F9]', iconColor: 'text-[#011222]' },
}

const getSettingsPathByRole = (role) => {
  const normalized = String(role || '').toUpperCase()
  if (normalized === 'SUPER_ADMIN' || normalized === 'ADMIN') return '/admin/settings'
  if (normalized === 'IMPORTER') return '/importer/settings'
  return '/dashboard/settings'
}

export default function NotificationsModal({ isOpen, onClose, onRefresh }) {
  const navigate = useNavigate()
  const { user } = useAuth() || {}
  const {
    notifications: rawNotifications,
    unreadCount,
    refreshNotifications,
    setNotifications: setSharedNotifications
  } = useNotifications()
  const [activeFilter, setActiveFilter] = useState('all')
  const [errorMessage, setErrorMessage] = useState('')
  const [deletingId, setDeletingId] = useState(null)
  const [isClearingAll, setIsClearingAll] = useState(false)
  const [referenceNow, setReferenceNow] = useState(() => Date.now())

  useEffect(() => {
    if (!isOpen) return
    const syncFn = onRefresh || refreshNotifications
    Promise.resolve(syncFn?.())
      .then(() => {
        setErrorMessage('')
        setReferenceNow(Date.now())
      })
      .catch(() => {})
  }, [isOpen, onRefresh, refreshNotifications])

  const notifications = useMemo(() => {
    const list = Array.isArray(rawNotifications) ? rawNotifications : []
    return list.map((n) => {
      const conf = TYPE_CONFIGS[n.type] || TYPE_CONFIGS.INFO
      const createdTime = new Date(n.createdAt).getTime()
      const diffMin = Number.isFinite(createdTime)
        ? Math.max(0, Math.round((referenceNow - createdTime) / 60000))
        : 0
      const timeStr =
        diffMin < 1 ? 'الآن' : diffMin < 60 ? `منذ ${diffMin} دقيقة` : `منذ ${Math.round(diffMin / 60)} ساعة`

      return {
        id: n.id,
        category: conf.category,
        title: n.title,
        message: n.message,
        time: timeStr,
        date: n.createdAt ? new Date(n.createdAt).toLocaleDateString('ar-SA') : '',
        unread: !n.isRead,
        icon: conf.icon,
        iconBg: conf.iconBg,
        iconColor: conf.iconColor,
        link: n.link || null,
      }
    })
  }, [rawNotifications, referenceNow])

  if (!isOpen) return null

  const syncAfterAction = () => (onRefresh || refreshNotifications)?.()

  const markAllAsRead = () => {
    setSharedNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
    api.post('/notifications/read-all')
      .then(() => syncAfterAction())
      .catch(() => syncAfterAction())
  }

  const markAsRead = (id) => {
    setSharedNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    )
    api.patch(`/notifications/${id}/read`)
      .then(() => syncAfterAction())
      .catch(() => syncAfterAction())
  }

  const deleteNotification = async (e, id) => {
    e.stopPropagation()
    if (deletingId || isClearingAll) return
    setErrorMessage('')
    setDeletingId(id)
    try {
      await api.delete(`/notifications/${id}`)
      setSharedNotifications((prev) => prev.filter((n) => n.id !== id))
      syncAfterAction()
    } catch (err) {
      setErrorMessage(err?.data?.message || err?.message || 'تعذر حذف الإشعار، يرجى المحاولة مرة أخرى')
    } finally {
      setDeletingId(null)
    }
  }

  const clearAllNotifications = async () => {
    if (isClearingAll || deletingId) return
    setErrorMessage('')
    setIsClearingAll(true)
    try {
      await api.delete('/notifications')
      setSharedNotifications([])
      syncAfterAction()
    } catch (err) {
      setErrorMessage(err?.data?.message || err?.message || 'تعذر مسح الإشعارات، يرجى المحاولة مرة أخرى')
    } finally {
      setIsClearingAll(false)
    }
  }

  const handleNotificationClick = (notif) => {
    markAsRead(notif.id)
    onClose()
    if (notif.link) {
      navigate(notif.link)
    }
  }

  const filteredNotifications = notifications.filter((n) => {
    if (activeFilter === 'unread') return n.unread
    if (activeFilter === 'shipments') return n.category === 'shipments'
    if (activeFilter === 'rfq') return n.category === 'rfq'
    if (activeFilter === 'payments') return n.category === 'payments'
    return true
  })

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="مركز الإشعارات"
      className="fixed inset-0 z-[1300] flex items-start justify-center sm:justify-start sm:pr-80 pt-16 sm:pt-20 px-4 bg-[#011222]/50 backdrop-blur-xs transition-opacity animate-fade-in font-almarai"
      dir="rtl"
      onClick={onClose}
    >
      {/* Modal / Card Container */}
      <div
        className="bg-white rounded-[24px] shadow-2xl border border-gray-100 w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh] animate-scale-in relative z-10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="bg-[#011222] text-white p-5 px-6 flex items-center justify-between relative overflow-hidden">
          {/* Subtle Orange Accent Arc */}
          <div
            className="absolute -top-10 -left-10 w-28 h-28 rounded-full bg-[#FB8731]/30 blur-xl pointer-events-none"
            aria-hidden="true"
          />

          {/* Left Actions: Close Button & Mark All */}
          <div className="flex items-center gap-2 relative z-10">
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق مركز الإشعارات"
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              title="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>

            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FB8731]/20 hover:bg-[#FB8731]/30 text-[#FB8731] text-xs font-bold transition-colors cursor-pointer"
                title="تحديد الكل كمقروء"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">تحديد كمقروء</span>
              </button>
            )}
          </div>

          {/* Right: Title & Unread Counter */}
          <div className="flex items-center gap-3 relative z-10 text-right">
            <div>
              <div className="flex items-center gap-2 justify-end">
                {unreadCount > 0 && (
                  <span className="bg-[#FB8731] text-white text-[11px] font-black px-2 py-0.5 rounded-full shadow-xs">
                    {unreadCount} جديد
                  </span>
                )}
                <h2 className="text-base font-black text-white">مركز الإشعارات</h2>
              </div>
              <p className="text-[11px] text-white/70 font-medium mt-0.5">
                متابعة فورية لعمليات الشحن والمناقصات والتخليص
              </p>
            </div>

            <div className="w-10 h-10 rounded-xl bg-[#FB8731] flex items-center justify-center text-white shadow-md shadow-orange-500/20 shrink-0">
              <Bell className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="bg-[#F8FAFC] border-b border-gray-100 p-2.5 px-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'الكل', count: notifications.length },
            { id: 'unread', label: 'غير مقروءة', count: unreadCount },
            { id: 'shipments', label: 'الشحنات' },
            { id: 'rfq', label: 'عروض الأسعار' },
            { id: 'payments', label: 'المالية' }
          ].map((tab) => {
            const isActive = activeFilter === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#011222] text-white shadow-xs'
                    : 'text-[#64748B] hover:bg-gray-200/70'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`mr-1.5 px-1.5 py-0.2 rounded-full text-[10px] ${
                      isActive ? 'bg-[#FB8731] text-white' : 'bg-gray-200 text-gray-700'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Error Feedback */}
        {errorMessage && (
          <div className="mx-4 mt-3 px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center justify-between gap-2">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage('')}
              className="text-red-500 hover:text-red-700 cursor-pointer"
              aria-label="إغلاق التنبيه"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto divide-y divide-gray-100 p-2 space-y-1">
          {filteredNotifications.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto">
                <Bell className="w-6 h-6 stroke-[1.5]" />
              </div>
              <p className="text-sm font-bold text-[#011222]">لا توجد إشعارات حالياً</p>
              <p className="text-xs text-[#94A3B8]">ستظهر هنا كافة تحديثات الشحن والجمارك فور حدوثها</p>
            </div>
          ) : (
            filteredNotifications.map((notif) => {
              const IconComp = notif.icon
              return (
                <div
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`p-3.5 rounded-2xl transition-all cursor-pointer flex items-start gap-3.5 group relative text-right ${
                    notif.unread
                      ? 'bg-[#FFF8F3] hover:bg-[#FFF0E5] border border-[#FB8731]/20'
                      : 'hover:bg-gray-50 border border-transparent'
                  }`}
                >
                  {/* Delete Button */}
                  <button
                    onClick={(e) => deleteNotification(e, notif.id)}
                    disabled={deletingId === notif.id || isClearingAll}
                    className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 shrink-0 disabled:opacity-40 cursor-pointer"
                    title="حذف الإشعار"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>

                  {/* Notification Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] text-[#94A3B8] font-medium font-mono shrink-0">
                        {notif.time}
                      </span>
                      <div className="flex items-center gap-1.5 min-w-0">
                        {notif.unread && (
                          <span className="w-2 h-2 rounded-full bg-[#FB8731] shrink-0" />
                        )}
                        <h4 className="text-xs font-black text-[#011222] truncate">
                          {notif.title}
                        </h4>
                      </div>
                    </div>

                    <p className="text-xs text-[#475569] font-medium mt-1 leading-relaxed line-clamp-2">
                      {notif.message}
                    </p>

                    <div className="flex items-center justify-between mt-2 pt-1">
                      <div className="flex items-center gap-1 text-[10px] font-bold text-[#FB8731] group-hover:underline">
                        <span>عرض التفاصيل</span>
                        <ChevronLeft className="w-3 h-3" />
                      </div>
                      <span className="text-[10px] text-gray-400 font-sans">{notif.date}</span>
                    </div>
                  </div>

                  {/* Icon Box */}
                  <div
                    className={`w-10 h-10 rounded-xl ${notif.iconBg} ${notif.iconColor} flex items-center justify-center shrink-0 shadow-xs`}
                  >
                    <IconComp className="w-5 h-5" />
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Footer Actions */}
        <div className="bg-[#F8FAFC] border-t border-gray-100 p-3 px-5 flex items-center justify-between text-xs font-bold text-[#64748B]">
          <button
            onClick={() => {
              const role = user?.role || authService.getCurrentUser()?.role
              onClose()
              navigate(getSettingsPathByRole(role))
            }}
            className="flex items-center gap-1.5 text-xs text-[#64748B] hover:text-[#011222] transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>تفضيلات الإشعارات</span>
          </button>

          {notifications.length > 0 && (
            <button
              onClick={clearAllNotifications}
              disabled={isClearingAll}
              className="text-xs text-red-500 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isClearingAll ? 'جاري المسح...' : 'مسح الكل'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
