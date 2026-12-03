import { connectToDatabase } from './_db.js'
import { OtpVerification } from './_otpModel.js'
import {
  applyCors,
  checkMongoRateLimit,
  computeOtpCodeHash,
  getClientIp,
  isValidEmail,
  parseAndVerifyChallengeToken,
  timingSafeHexEqual,
} from './_otpSecurity.js'

const MAX_FAILED_ATTEMPTS = 5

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

    await connectToDatabase()

    const clientIp = getClientIp(req)
    const ipAllowed = await checkMongoRateLimit(`rl:verify-otp:ip:${clientIp}`, 15, 15 * 60)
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

    const { valid: tokenValid, jti } = parseAndVerifyChallengeToken(token, targetEmail, expiryMs)
    if (!tokenValid || !jti) {
      return res.status(400).json({
        success: false,
        message: 'جلسة التحقق غير صالحة، يرجى طلب رمز تحقق جديد',
      })
    }

    const now = new Date()
    const record = await OtpVerification.findOne({
      jti,
      email: targetEmail,
      used: false,
      expiresAt: { $gt: now },
    })

    if (!record) {
      return res.status(400).json({
        success: false,
        message: 'تم استخدام رمز التحقق مسبقاً أو انتهت صلاحيته، يرجى طلب رمز جديد',
      })
    }

    if (record.attempts >= MAX_FAILED_ATTEMPTS) {
      await OtpVerification.updateOne({ _id: record._id }, { $set: { used: true } })
      return res.status(429).json({
        success: false,
        message: 'تم قفل الرمز بسبب تكرار المحاولات الخاطئة، يرجى طلب رمز جديد',
      })
    }

    const expectedCodeHash = computeOtpCodeHash(jti, targetEmail, code, record.expiresAt.getTime())
    const isCodeValid = timingSafeHexEqual(expectedCodeHash, record.codeHash)

    if (!isCodeValid) {
      await OtpVerification.findOneAndUpdate(
        { _id: record._id, used: false },
        { $inc: { attempts: 1 } }
      )
      return res.status(400).json({
        success: false,
        message: 'رمز التحقق غير صحيح، يرجى التأكد من الرمز المرسل إلى بريدك',
      })
    }

    // Atomic single-use update prevents concurrent replay attacks under race conditions
    const consumed = await OtpVerification.findOneAndUpdate(
      {
        _id: record._id,
        used: false,
        expiresAt: { $gt: now },
        attempts: { $lt: MAX_FAILED_ATTEMPTS },
      },
      { $set: { used: true } },
      { new: true }
    )

    if (!consumed) {
      return res.status(400).json({
        success: false,
        message: 'تم استخدام رمز التحقق مسبقاً أو انتهت صلاحيته، يرجى طلب رمز جديد',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'تم التحقق من الرمز بنجاح وتفعيل الحساب',
      data: { verified: true },
    })
  } catch (error) {
    console.error('[Vercel Serverless] Error verifying OTP:', error)
    return res.status(500).json({
      success: false,
      message: 'حدث خطأ أثناء التحقق من الرمز، يرجى المحاولة لاحقاً',
    })
  }
}
