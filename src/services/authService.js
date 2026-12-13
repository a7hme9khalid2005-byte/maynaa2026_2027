import api from './api.js'
import { compressAvatarToBlobAndDataUrl, parseNotificationPrefs } from '../utils/avatarHelper.js'

const getActiveAuthStorage = () => {
  if (localStorage.getItem('meynaa_token')) return localStorage
  if (sessionStorage.getItem('meynaa_token')) return sessionStorage
  return localStorage
}

const clearAllAuthStorage = () => {
  localStorage.removeItem('meynaa_token')
  localStorage.removeItem('meynaa_refresh_token')
  localStorage.removeItem('meynaa_user')
  sessionStorage.removeItem('meynaa_token')
  sessionStorage.removeItem('meynaa_refresh_token')
  sessionStorage.removeItem('meynaa_user')
}

const persistMergedUser = (userObj) => {
  if (!userObj) return null
  const current = authService.getCurrentUser() || {}
  const merged = { ...current, ...userObj }
  getActiveAuthStorage().setItem('meynaa_user', JSON.stringify(merged))
  window.dispatchEvent(new Event('storage'))
  return merged
}

export const authService = {
  // تسجيل الدخول مع دعم خيار "تذكرني" (localStorage أو sessionStorage)
  async login(email, password, remember = true) {
    const res = await api.post('/auth/login', { usernameOrEmail: email, email, password })
    const token = res?.data?.accessToken || res?.data?.token?.accessToken
    const refreshToken = res?.data?.refreshToken || res?.data?.token?.refreshToken
    const user = res?.data?.user
    if (token) {
      clearAllAuthStorage()
      const storage = remember ? localStorage : sessionStorage
      storage.setItem('meynaa_token', token)
      if (refreshToken) storage.setItem('meynaa_refresh_token', refreshToken)
      if (user) storage.setItem('meynaa_user', JSON.stringify(user))
    }
    return res
  },

  // إنشاء حساب جديد
  async register(data) {
    const res = await api.post('/auth/register', data)
    const token = res?.data?.accessToken || res?.data?.token?.accessToken
    const refreshToken = res?.data?.refreshToken || res?.data?.token?.refreshToken
    const user = res?.data?.user
    if (token) {
      clearAllAuthStorage()
      localStorage.setItem('meynaa_token', token)
      if (refreshToken) localStorage.setItem('meynaa_refresh_token', refreshToken)
      if (user) localStorage.setItem('meynaa_user', JSON.stringify(user))
    }
    return res
  },

  // جلب الملف الشخصي للمستخدم الحالي من قاعدة البيانات
  async getProfile() {
    return api.get('/auth/profile')
  },

  // تحديث الملف الشخصي للمستخدم في قاعدة البيانات
  async updateProfile(data) {
    let res = null
    try {
      res = await api.put('/auth/profile', data)
    } catch {
      try {
        res = await api.patch('/auth/profile', data)
      } catch {
        res = await api.post('/auth/profile', data)
      }
    }
    const user = res?.data
    if (user) {
      persistMergedUser(user)
    }
    return res
  },

  // رفع وحفظ صورة الملف الشخصي (عبر /auth/avatar أو التحديث المباشر للملف الشخصي كبديل متوافق)
  async uploadAvatar(file) {
    const { blob, dataUrl } = await compressAvatarToBlobAndDataUrl(file)
    const formData = new FormData()
    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg'
    formData.append('avatar', blob, `avatar.${ext}`)

    try {
      const res = await api.postFormData('/auth/avatar', formData)
      if (res?.data) {
        persistMergedUser(res.data)
      }
      return res
    } catch (err) {
      if (err?.status !== 404 && err?.status !== 405) {
        throw err
      }

      // مسار بديل متوافق عندما يعمل الخادم بإصدار أقدم بدون مسار /auth/avatar
      const profileRes = await this.getProfile().catch(() => null)
      const baseUser = profileRes?.data || this.getCurrentUser() || {}
      const existingPrefs = parseNotificationPrefs(baseUser?.companyProfile?.notificationPrefs)
      const nextPrefs = { ...existingPrefs, __avatarUrl: dataUrl }
      const updatedRes = await this.updateProfile({ notificationPrefs: nextPrefs })
      const updatedUser = persistMergedUser({
        ...(updatedRes?.data || baseUser),
        avatarUrl: dataUrl,
      })
      return {
        ...(updatedRes || {}),
        success: true,
        data: updatedUser,
        message: 'تم حفظ صورة الملف الشخصي بنجاح',
      }
    }
  },

  // حذف صورة الملف الشخصي وإعادتها للافتراضي
  async deleteAvatar() {
    try {
      const res = await api.delete('/auth/avatar')
      if (res?.data) {
        persistMergedUser(res.data)
      }
      return res
    } catch (err) {
      if (err?.status !== 404 && err?.status !== 405) {
        throw err
      }

      const profileRes = await this.getProfile().catch(() => null)
      const baseUser = profileRes?.data || this.getCurrentUser() || {}
      const nextPrefs = parseNotificationPrefs(baseUser?.companyProfile?.notificationPrefs)
      delete nextPrefs.__avatarUrl
      const updatedRes = await this.updateProfile({ notificationPrefs: nextPrefs })
      const updatedUser = persistMergedUser({
        ...(updatedRes?.data || baseUser),
        avatarUrl: null,
      })
      return {
        ...(updatedRes || {}),
        success: true,
        data: updatedUser,
        message: 'تمت إزالة صورة الملف الشخصي بنجاح',
      }
    }
  },

  // تسجيل الخروج
  logout() {
    clearAllAuthStorage()
  },

  // المستخدم المخزن محلياً
  getCurrentUser() {
    try {
      const userStr = localStorage.getItem('meynaa_user') || sessionStorage.getItem('meynaa_user')
      return userStr ? JSON.parse(userStr) : null
    } catch {
      return null
    }
  },

  // التحقق من حالة تسجيل الدخول
  isAuthenticated() {
    return !!(localStorage.getItem('meynaa_token') || sessionStorage.getItem('meynaa_token'))
  },

  // إرسال رمز التحقق (OTP) إلى بريد العميل
  async sendOtp(email, fullName) {
    const res = await api.post('/auth/send-otp', { email, fullName })
    if (!res?.success) {
      throw new Error(res?.message || 'فشل إرسال رمز التحقق عبر البريد')
    }
    return res
  },

  // التحقق من رمز الـ OTP
  async verifyOtp(email, otpCode, token, expiresAt) {
    const res = await api.post('/auth/verify-otp', { email, otpCode, token, expiresAt })
    if (!res?.success) {
      throw new Error(res?.message || 'رمز التحقق غير صحيح، يرجى إدخال الرمز الصحيح المرسل إلى بريدك')
    }
    return res
  },

  // تغيير كلمة المرور في قاعدة البيانات
  async changePassword(currentPassword, newPassword) {
    return api.post('/auth/change-password', { currentPassword, newPassword })
  },
}

export default authService
