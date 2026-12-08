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

  const openNotifications = () => setIsOpen(true)
  const closeNotifications = () => setIsOpen(false)
  const toggleNotifications = () => setIsOpen((prev) => !prev)

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated || !token) {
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
  }, [isAuthenticated, token])

  useEffect(() => {
    if (!isAuthenticated || !token) return undefined
    const kickoff = setTimeout(() => {
      refreshNotifications()
    }, 0)
    const interval = setInterval(refreshNotifications, 15000)
    return () => {
      clearTimeout(kickoff)
      clearInterval(interval)
    }
  }, [refreshNotifications, isAuthenticated, token])

  const activeNotifications = useMemo(
    () => (isAuthenticated && token ? notifications : []),
    [isAuthenticated, token, notifications]
  )

  const unreadCount = useMemo(
    () => activeNotifications.filter((n) => !n?.isRead).length,
    [activeNotifications]
  )

  return (
    <NotificationContext.Provider
      value={{
        isOpen,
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
        isOpen={isOpen}
        onClose={closeNotifications}
        onRefresh={refreshNotifications}
      />
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  return useContext(NotificationContext)
}
