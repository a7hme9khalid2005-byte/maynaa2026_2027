/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import NotificationsModal from '../components/modals/NotificationsModal'
import api from '../services/api'
import { useAuth } from './AuthContext'

const NotificationContext = createContext({
  isOpen: false,
  notifications: [],
  unreadCount: 0,
  openNotifications: () => {},
  closeNotifications: () => {},
  toggleNotifications: () => {},
  refreshNotifications: async () => [],
  setNotifications: () => {}
})

export function NotificationProvider({ children }) {
  const { isAuthenticated, token } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])

  const hasStoredToken = useCallback(() => {
    if (typeof window === 'undefined') return false
    if (window.location.pathname === '/login') return false
    return Boolean(localStorage.getItem('meynaa_token') || sessionStorage.getItem('meynaa_token'))
  }, [])

  const openNotifications = () => setIsOpen(true)
  const closeNotifications = () => setIsOpen(false)
  const toggleNotifications = () => setIsOpen((prev) => !prev)

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated || !token || !hasStoredToken()) {
      setNotifications([])
      return []
    }
    try {
      const res = await api.get('/notifications')
      if (Array.isArray(res?.data)) {
        setNotifications(res.data)
        return res.data
      }
      return []
    } catch {
      return []
    }
  }, [isAuthenticated, token, hasStoredToken])

  useEffect(() => {
    if (!isAuthenticated || !token || !hasStoredToken()) return undefined
    const kickoff = setTimeout(() => {
      if (hasStoredToken()) refreshNotifications()
    }, 0)
    const interval = setInterval(() => {
      if (hasStoredToken()) refreshNotifications()
    }, 15000)
    return () => {
      clearTimeout(kickoff)
      clearInterval(interval)
    }
  }, [refreshNotifications, isAuthenticated, token, hasStoredToken])

  const activeNotifications = useMemo(
    () => (isAuthenticated && token ? notifications : []),
    [isAuthenticated, token, notifications]
  )
  const effectiveOpen = isOpen && Boolean(isAuthenticated && token)

  const unreadCount = useMemo(
    () => activeNotifications.filter((n) => !n?.isRead).length,
    [activeNotifications]
  )

  return (
    <NotificationContext.Provider
      value={{
        isOpen: effectiveOpen,
        notifications: activeNotifications,
        unreadCount,
        openNotifications,
        closeNotifications,
        toggleNotifications,
        refreshNotifications,
        setNotifications
      }}
    >
      {children}
      <NotificationsModal
        isOpen={effectiveOpen}
        onClose={closeNotifications}
        onRefresh={refreshNotifications}
      />
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  return useContext(NotificationContext)
}
