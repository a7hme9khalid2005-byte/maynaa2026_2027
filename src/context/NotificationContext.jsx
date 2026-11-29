/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import NotificationsModal from '../components/modals/NotificationsModal'
import api from '../services/api'

const NotificationContext = createContext({
  isOpen: false,
  unreadCount: 0,
  openNotifications: () => {},
  closeNotifications: () => {},
  toggleNotifications: () => {},
  refreshNotifications: () => {}
})

export function NotificationProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  const openNotifications = () => setIsOpen(true)
  const closeNotifications = () => setIsOpen(false)
  const toggleNotifications = () => setIsOpen((prev) => !prev)

  const refreshNotifications = useCallback(() => {
    api.get('/notifications')
      .then((res) => {
        if (Array.isArray(res?.data)) {
          const count = res.data.filter((n) => !n.isRead).length
          setUnreadCount(count)
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    refreshNotifications()
    const interval = setInterval(refreshNotifications, 15000)
    return () => clearInterval(interval)
  }, [refreshNotifications])

  return (
    <NotificationContext.Provider
      value={{
        isOpen,
        unreadCount,
        openNotifications,
        closeNotifications,
        toggleNotifications,
        refreshNotifications
      }}
    >
      {children}
      <NotificationsModal isOpen={isOpen} onClose={closeNotifications} onRefresh={refreshNotifications} />
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  return useContext(NotificationContext)
}
