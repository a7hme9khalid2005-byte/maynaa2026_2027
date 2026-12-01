import {
  applyCors,
  checkChallengeState,
  checkRateLimit,
  getClientIp,
  isValidEmail,
  markChallengeUsed,
  parseAndVerifyOtpToken,
  recordFailedChallengeAttempt,
} from './_otpSecurity.js'

export default async function handler(req, res) {
  if (!applyCors(req, res)) {
    return res.status(403).json({ success: false, message: 'غير مصرح بالوصول من هذا النطاق' })
  }

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method Not Allowed' })
  }

  try {
    const { email, phoneOrEmail, otpCode, token, expiresAt } = req.body || {}
    const rawEmail = email || phoneOrEmail || ''

    if (!isValidEmail(rawEmail)) {
      return res.status(400).json({ success: false, message: 'البريد الإلكتروني غير صحيح' })
    }

    const targetEmail = rawEmail.toLowerCase().trim()
    const code = String(otpCode || '').trim()

    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({
        success: false,
        message: 'يرجى إدخال رمز تحقق صحيح مكون من 6 أرقام',
      })
    }

    const clientIp = getClientIp(req)
    const ipAllowed = await checkRateLimit(`rl:verify-otp:ip:${clientIp}`, 15, 15 * 60)
    if (!ipAllowed) {
      return res.status(429).json({
        success: false,
        message: 'تم تجاوز الحد المسموح من محاولات التحقق، يرجى الانتظار قليلاً',
      })
    }

    const expiryMs = Number(expiresAt)
    if (!token || !Number.isFinite(expiryMs)) {
      return res.status(400).json({
        success: false,
        message: 'جلسة التحقق غير صالحة، يرجى طلب رمز تحقق جديد',
      })
    }

    if (Date.now() > expiryMs) {
      return res.status(400).json({
        success: false,
        message: 'انتهت صلاحية رمز التحقق، يرجى طلب رمز جديد',
      })
    }

    const { valid, jti } = parseAndVerifyOtpToken(token, targetEmail, code, expiryMs)
    const remainingTtl = Math.max(Math.ceil((expiryMs - Date.now()) / 1000), 60)

    if (jti) {
      const challengeState = await checkChallengeState(jti)
      if (!challengeState.allowed) {
        if (challengeState.reason === 'locked') {
          return res.status(429).json({
            success: false,
            message: 'تم قفل الرمز بسبب تكرار المحاولات الخاطئة، يرجى طلب رمز جديد',
          })
        }
        return res.status(400).json({
          success: false,
          message: 'تم استخدام رمز التحقق مسبقاً أو انتهت صلاحيته، يرجى طلب رمز جديد',
        })
      }
    }

    if (valid && jti) {
      await markChallengeUsed(jti, remainingTtl)
      return res.status(200).json({
        success: true,
        message: 'تم التحقق من الرمز بنجاح وتفعيل الحساب',
        data: { verified: true },
      })
    }

    if (jti) {
      await recordFailedChallengeAttempt(jti, remainingTtl)
    }

    return res.status(400).json({
      success: false,
      message: 'رمز التحقق غير صحيح، يرجى التأكد من الرمز المرسل إلى بريدك',
    })
  } catch (error) {
    console.error('[Vercel Serverless] Error verifying OTP:', error)
    return res.status(500).json({
      success: false,
      message: 'حدث خطأ أثناء التحقق من الرمز، يرجى المحاولة لاحقاً',
    })
  }
}
