import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import authService from '../../services/authService.js'
import api from '../../services/api.js'
import {
  ShieldCheck,
  Zap,
  Users,
  Check,
  ArrowRight,
  RefreshCw,
  Mail,
  AlertCircle
} from 'lucide-react'

export default function OtpVerificationPage() {
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [timer, setTimer] = useState(20)
  const [errorMessage, setErrorMessage] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [isSuccess, setIsSuccess] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)

  const canResend = timer === 0
  const inputRefs = useRef([])
  const navigate = useNavigate()
  const location = useLocation()
  const { setUser } = useAuth() || {}

  // Data passed from Register Page
  const accountType = location.state?.accountType || 'importer'
  const userEmail = location.state?.email || ''
  const fullName = location.state?.fullName || 'العميل'

  const [tokenMeta, setTokenMeta] = useState(() => {
    try {
      const saved = sessionStorage.getItem(`meynaa_otp_${userEmail}`)
      return saved ? JSON.parse(saved) : { token: null, expiresAt: null }
    } catch {
      return { token: null, expiresAt: null }
    }
  })

  // إرسال رمز التحقق الفعلي عبر الإيميل فور فتح الصفحة
  useEffect(() => {
    if (userEmail && userEmail.includes('@')) {
      authService.sendOtp(userEmail, fullName)
        .then((res) => {
          if (res?.data?.token) {
            const meta = { token: res.data.token, expiresAt: res.data.expiresAt }
            setTokenMeta(meta)
            sessionStorage.setItem(`meynaa_otp_${userEmail}`, JSON.stringify(meta))
          }
          setStatusMessage(`تم إرسال رمز التحقق بنجاح من بريد المنصة الرسمي إلى بريدك (${userEmail}) - يصلك خلال 20 ثانية`)
        })
        .catch(() => {
          setStatusMessage(`يرجى مراجعة بريدك الإلكتروني والرسائل غير المرغوب فيها (Spam)`)
        })
    }
  }, [userEmail, fullName])

  // Countdown timer
  useEffect(() => {
    if (timer <= 0) return
    const interval = setInterval(() => {
      setTimer((prev) => prev - 1)
    }, 1000)
    return () => clearInterval(interval)
  }, [timer])

  // Handle single digit input
  const handleChange = (index, value) => {
    // Only accept numeric characters
    const numericValue = value.replace(/[^0-9]/g, '')
    if (!numericValue && value !== '') return

    const newOtp = [...otp]
    newOtp[index] = numericValue.slice(-1) // Take the last entered character
    setOtp(newOtp)
    setErrorMessage('')

    // Auto-focus next input
    if (numericValue && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  // Handle backspace key
  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  // Handle paste full 6-digit code
  const handlePaste = (e) => {
    e.preventDefault()
    const pastedData = e.clipboardData.getData('text').replace(/[^0-9]/g, '').slice(0, 6)
    if (pastedData) {
      const newOtp = [...otp]
      for (let i = 0; i < pastedData.length; i++) {
        newOtp[i] = pastedData[i]
      }
      setOtp(newOtp)
      const nextIndex = Math.min(pastedData.length, 5)
      inputRefs.current[nextIndex]?.focus()
    }
  }

  // Handle submit verification
  const handleVerify = async (e) => {
    e.preventDefault()
    const fullCode = otp.join('')

    if (fullCode.length < 6) {
      setErrorMessage('يرجى إدخال رمز التحقق كاملاً المكون من 6 أرقام')
      return
    }

    setIsVerifying(true)
    setErrorMessage('')

    try {
      // 1. التحقق الصارم والنهائي من صحة الرمز الفعلي فقط
      const verifyRes = await authService.verifyOtp(userEmail, fullCode, tokenMeta.token, tokenMeta.expiresAt)
      if (!verifyRes || verifyRes.success !== true) {
        throw new Error(verifyRes?.message || 'رمز التحقق غير صحيح، يرجى إدخال الرمز الصحيح المرسل إلى بريدك')
      }

      // مسح التوكن المؤقت بعد النجاح
      try {
        sessionStorage.removeItem(`meynaa_otp_${userEmail}`)
      } catch {}

      // 2. إنشاء وتخزين الحساب الجديد في قاعدة بيانات MongoDB
      const registrationPayload = {
        fullName: fullName || 'العميل العزيز',
        email: userEmail.toLowerCase().trim(),
        phone: location.state?.phone || '',
        password: location.state?.password || '',
        role: accountType === 'provider' ? 'PROVIDER' : 'IMPORTER',
        companyName: location.state?.companyName || (accountType === 'provider' ? 'شركة شحن ونقل' : 'مؤسسة تجارية'),
        crNumber: location.state?.crNumber || '',
        companyAddress: location.state?.companyAddress || '',
        businessType: location.state?.businessType || 'تجارة واستيراد'
      }

      if (!registrationPayload.password || registrationPayload.password.length < 6) {
        throw new Error('كلمة المرور غير مكتملة، يرجى العودة وإكمال بيانات التسجيل')
      }

      const regRes = await authService.register(registrationPayload)
      const accessToken =
        regRes?.data?.token?.accessToken || regRes?.data?.accessToken || regRes?.token?.accessToken
      const refreshToken =
        regRes?.data?.token?.refreshToken || regRes?.data?.refreshToken || regRes?.token?.refreshToken
      const registeredUser = regRes?.data?.user || regRes?.user

      if (!accessToken || !registeredUser) {
        throw new Error(regRes?.message || 'تعذر إكمال إنشاء الحساب في قاعدة البيانات، يرجى المحاولة مجدداً')
      }

      localStorage.setItem('meynaa_token', accessToken)
      if (refreshToken) localStorage.setItem('meynaa_refresh_token', refreshToken)
      localStorage.setItem('meynaa_user', JSON.stringify(registeredUser))
      if (setUser) setUser(registeredUser)

      // رفع المستند الثبوتي المرفق عند التسجيل (إن وُجد) بعد توثيق الحساب
      const uploadedDoc = location.state?.uploadedFile
      if (uploadedDoc instanceof File) {
        try {
          const docPayload = new FormData()
          docPayload.append('file', uploadedDoc)
          docPayload.append('fileName', uploadedDoc.name)
          docPayload.append('docType', 'COMMERCIAL_LICENSE')
          if (registrationPayload.crNumber) docPayload.append('refNo', registrationPayload.crNumber)
          docPayload.append('notes', 'مستند إثبات النشاط المرفق أثناء التسجيل')
          await api.postFormData('/documents/upload', docPayload)
        } catch {
          // عدم تعطيل تفعيل الحساب إذا تعذر رفع المستند المرفق في تلك اللحظة
        }
      }

      // إشعار التطبيق بتحديث الجلسة
      window.dispatchEvent(new Event('storage'))

      setIsSuccess(true)
      setTimeout(() => {
        if (registeredUser.role === 'PROVIDER' || accountType === 'provider') {
          navigate('/dashboard')
        } else {
          navigate('/importer')
        }
      }, 1200)
    } catch (err) {
      setErrorMessage(err.message || 'رمز التحقق غير صحيح أو انتهت صلاحيته. يرجى التأكد من الرمز المرسل إلى بريدك.')
    } finally {
      setIsVerifying(false)
    }
  }

  // Handle Resend code
  const handleResend = () => {
    if (!canResend) return
    setOtp(['', '', '', '', '', ''])
    setTimer(20)
    setErrorMessage('')
    setStatusMessage('جاري إعادة إرسال رمز جديد إلى بريدك...')
    authService.sendOtp(userEmail, fullName)
      .then((res) => {
        if (res?.data?.token) {
          const meta = { token: res.data.token, expiresAt: res.data.expiresAt }
          setTokenMeta(meta)
          sessionStorage.setItem(`meynaa_otp_${userEmail}`, JSON.stringify(meta))
        }
        setStatusMessage(`تم إرسال رمز تحقق جديد إلى بريدك الإلكتروني (${userEmail})`)
      })
      .catch((err) => {
        setErrorMessage(err.message || 'فشل إرسال رمز التحقق')
      })
    inputRefs.current[0]?.focus()
  }

  return (
    <div
      className="min-h-screen w-full max-w-full font-almarai relative flex items-center justify-center pt-16 pb-10 px-4 md:p-8 bg-[#011222] overflow-x-hidden select-none"
      dir="rtl"
    >
      {/* Top Floating Action: Home Logo */}
      <Link
        to="/"
        className="fixed top-5 left-5 sm:top-8 sm:left-8 z-50 flex items-center gap-2.5 bg-[#011222]/85 hover:bg-[#081a2e] px-3.5 sm:px-4 py-2 rounded-full border border-white/20 backdrop-blur-md transition-all shadow-xl group"
        title="الرئيسية"
      >
        <img src="/images/meynaa-logo.png" alt="MEYNAA" className="h-7 w-auto object-contain" />
        <span className="text-white font-bold text-xs hidden sm:inline group-hover:text-[#FB8731] transition-colors">
          الرئيسية
        </span>
      </Link>

      {/* Full-bleed Background Image: Container Ship at Sunset */}
      <div className="fixed inset-0 z-0">
        <img
          src="/images/auth-ship-bg.png"
          alt="سفينة شحن في الغروب"
          className="w-full h-full object-cover object-center"
        />
        {/* Subtle dark overlay */}
        <div className="absolute inset-0 bg-black/50 pointer-events-none" />
      </div>

      <div className="relative z-10 w-full max-w-[1500px] min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center my-auto">
        {/* OTP Card (ordered first on mobile, last in desktop grid) */}
        <div className="lg:col-span-6 min-w-0 flex justify-center order-first lg:order-last">
          <div className="w-full max-w-[540px] bg-white rounded-3xl p-8 md:p-12 shadow-2xl text-center">
            {/* Top Shield Icon */}
            <div className="w-16 h-16 rounded-2xl bg-[#FFF4EB] border border-[#FB8731]/30 flex items-center justify-center text-[#FB8731] mx-auto mb-4 shadow-sm">
              <ShieldCheck className="w-8 h-8 stroke-[2.2]" />
            </div>

            {/* Header */}
            <div className="text-center mb-6">
              <h1 className="text-2xl md:text-3xl font-black text-[#011222] tracking-tight">
                رمز التحقق
              </h1>
              <p className="text-[#64748B] text-xs md:text-sm mt-2 leading-relaxed max-w-sm mx-auto font-normal">
                {userEmail ? (
                  <>
                    تم إرسال رمز التحقق المكون من <span className="font-bold text-[#011222]">6 أرقام</span> إلى:
                  </>
                ) : (
                  'أدخل رمز التحقق المكون من 6 أرقام المرسل إلى بريدك الإلكتروني'
                )}
              </p>
              {userEmail && (
                <div className="mt-2 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gray-50 border border-gray-200/80 text-xs font-bold text-[#011222] font-sans" dir="ltr">
                  <Mail className="w-3.5 h-3.5 text-[#FB8731]" />
                  <span>{userEmail}</span>
                </div>
              )}
              <p className="text-[11px] text-gray-400 mt-2 font-medium">
                تم الإرسال عبر البريد الرسمي لمنصة ميناء اللوجستية
              </p>
            </div>

            {/* OTP Form */}
            <form onSubmit={handleVerify} className="space-y-6">
              {/* 6 Input Boxes */}
              <div className="flex items-center justify-center gap-2 sm:gap-2.5" dir="ltr">
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => (inputRefs.current[index] = el)}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    onPaste={handlePaste}
                    autoFocus={index === 0}
                    className={`w-11 h-13 sm:w-13 sm:h-15 text-center text-2xl font-black rounded-2xl border-2 transition-all font-sans focus:outline-none ${
                      digit
                        ? 'border-[#FB8731] bg-[#FFF8F3] text-[#011222] shadow-xs'
                        : 'border-gray-200 bg-gray-50/50 text-gray-800 focus:border-[#FB8731] focus:bg-white'
                    }`}
                  />
                ))}
              </div>

              {/* Status Message */}
              {statusMessage && !isSuccess && (
                <div className="p-3 bg-blue-50/80 border border-blue-200/60 text-blue-800 rounded-xl text-xs font-medium flex items-center justify-center gap-2">
                  <Mail className="w-4 h-4 text-[#FB8731] shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {/* Error Message */}
              {errorMessage && (
                <div className="p-3 bg-red-50/80 border border-red-200/60 text-red-600 rounded-xl text-xs font-bold flex items-center justify-center gap-2 animate-shake">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Success Message */}
              {isSuccess && (
                <div className="p-3 bg-[#E6F9F0] border border-emerald-200/60 text-[#009F65] rounded-xl text-xs font-bold flex items-center justify-center gap-2 animate-fade-in">
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>تم التحقق بنجاح! جاري تحويلك إلى لوحة التحكم...</span>
                </div>
              )}

              {/* Timer & Resend Option */}
              <div className="text-center text-xs text-gray-500 pt-1">
                {canResend ? (
                  <button
                    type="button"
                    onClick={handleResend}
                    className="inline-flex items-center gap-1.5 text-[#FB8731] font-bold hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>إعادة إرسال الرمز الآن</span>
                  </button>
                ) : (
                  <span>
                    إعادة إرسال الرمز خلال{' '}
                    <span className="font-bold text-[#011222] font-sans">
                      00:{timer < 10 ? `0${timer}` : timer}
                    </span>{' '}
                    ثانية
                  </span>
                )}
              </div>

              {/* Action Button */}
              <button
                type="submit"
                disabled={isSuccess || isVerifying}
                className="w-full bg-[#FB8731] hover:bg-[#E06F1B] disabled:opacity-60 text-white py-3.5 md:py-4 rounded-xl font-bold text-base md:text-lg shadow-md shadow-orange-500/20 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                {isVerifying ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>جاري التحقق...</span>
                  </>
                ) : (
                  <>
                    <span>تأكيد ومتابعة</span>
                    <Check className="w-5 h-5 stroke-[2.5]" />
                  </>
                )}
              </button>
            </form>

            {/* Back to Register or Change Info */}
            <div className="mt-8 pt-4 border-t border-gray-100 flex items-center justify-center text-xs text-gray-500">
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 text-gray-500 hover:text-[#FB8731] font-bold transition-colors"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة وتعديل بيانات التسجيل</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Brand Text & 3 Pillars on dark overlay card */}
        <div className="lg:col-span-6 min-w-0 flex flex-col justify-center order-last lg:order-first">
          <div className="bg-[#011222]/85 backdrop-blur-md rounded-3xl p-8 md:p-10 border border-white/10 shadow-2xl space-y-6 text-center">
            {/* Brand Slogan */}
            <div className="space-y-2">
              <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight leading-snug">
                بوابتك إلى عالم التجارة والشحن الدولي
              </h2>
              <p className="text-white/80 text-xs md:text-sm leading-relaxed max-w-sm mx-auto font-normal">
                انضم إلى ميناء واحصل على تجربة شحن أسهل وأسرع وأكثر أماناً
              </p>
            </div>

            {/* 3 Pillars in a Row */}
            <div className="pt-4 flex items-center justify-between max-w-md mx-auto w-full px-2 border-t border-white/10">
              {/* Pillar 1: خدمة متميزة */}
              <div className="flex flex-col items-center text-center space-y-2">
                <Users className="w-8 h-8 text-[#FB8731] stroke-[1.8]" />
                <span className="text-xs md:text-sm font-bold text-white">خدمة متميزة</span>
              </div>

              {/* Pillar 2: سرعة في الإنجاز */}
              <div className="flex flex-col items-center text-center space-y-2">
                <Zap className="w-8 h-8 text-[#FB8731] stroke-[1.8]" />
                <span className="text-xs md:text-sm font-bold text-white">سرعة في الإنجاز</span>
              </div>

              {/* Pillar 3: أمان وموثوقية */}
              <div className="flex flex-col items-center text-center space-y-2">
                <ShieldCheck className="w-8 h-8 text-[#FB8731] stroke-[1.8]" />
                <span className="text-xs md:text-sm font-bold text-white">أمان وموثوقية</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
