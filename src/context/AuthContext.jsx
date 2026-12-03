/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect } from 'react'
import authService from '../services/authService.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authService.getCurrentUser())
  const [token, setToken] = useState(() => localStorage.getItem('meynaa_token') || null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // التحقق من صحة الجلسة عند بدء التطبيق
    const verifyUser = async () => {
      const storedToken = localStorage.getItem('meynaa_token')
      if (storedToken) {
        try {
          const res = await authService.getProfile()
          if (res?.data) {
            setUser(res.data)
            setToken(storedToken)
            localStorage.setItem('meynaa_user', JSON.stringify(res.data))
          }
        } catch (err) {
          if (err?.status === 401 || err?.status === 403) {
            authService.logout()
            setUser(null)
            setToken(null)
          }
        }
      } else {
        setUser(null)
      }
      setIsLoading(false)
    }

    verifyUser()

    const handleStorageChange = () => {
      setUser(authService.getCurrentUser())
      setToken(localStorage.getItem('meynaa_token') || null)
    }
    window.addEventListener('storage', handleStorageChange)
    return () => window.removeEventListener('storage', handleStorageChange)
  }, [])

  const login = async (email, password) => {
    const res = await authService.login(email, password)
    if (res?.data?.user) {
      const accessToken =
        res.data.accessToken || res.data.token?.accessToken || localStorage.getItem('meynaa_token') || null
      setUser(res.data.user)
      setToken(accessToken)
      return res.data
    }
    return res
  }

  const register = async (userData) => {
    const res = await authService.register(userData)
    if (res?.data?.user) {
      const accessToken =
        res.data.accessToken || res.data.token?.accessToken || localStorage.getItem('meynaa_token') || null
      setUser(res.data.user)
      setToken(accessToken)
      return res.data
    }
    return res
  }

  const logout = () => {
    authService.logout()
    setUser(null)
    setToken(null)
  }

  const value = {
    user,
    role: user?.role || null,
    token,
    isAuthenticated: !!token && !!user,
    isLoading,
    login,
    register,
    logout,
    setUser,
    setToken,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export default AuthContext
