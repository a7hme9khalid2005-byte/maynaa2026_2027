import nodemailer from 'nodemailer'
import { connectToDatabase } from './_db.js'
import { OtpVerification } from './_otpModel.js'
import {
  applyCors,
  checkMongoRateLimit,
  createOtpChallenge,
  escapeHtml,
  generateSecureOtpCode,
  getClientIp,
  isValidEmail,
  sanitizeRecipientName,
} from './_otpSecurity.js'

const OTP_TTL_SECONDS = 10 * 60

function createSmtpTransporter() {
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS

  if (!user || !pass) {
    throw new Error('SMTP credentials are not configured')
  }

  const port = parseInt(process.env.SMTP_PORT || '587', 10)

  return {
    user,
    transporter: nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: {
        user,
        pass,
      },
      tls: {
        rejectUnauthorized: true, // Enforce strict TLS certificate verification
      },
      pool: true,
      maxConnections: 3,
      connectionTimeout: 8000,
      greetingTimeout: 5000,
      socketTimeout: 8000,
    }),
  }
}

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
    const { email, fullName } = req.body || {}
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'البريد الإلكتروني غير صحيح' })
    }

    await connectToDatabase()

    const targetEmail = email.toLowerCase().trim()
    const clientIp = getClientIp(req)

    const ipAllowed = await checkMongoRateLimit(`rl:send-otp:ip:${clientIp}`, 5, 15 * 60)
    const emailAllowed = await checkMongoRateLimit(`rl:send-otp:email:${targetEmail}`, 3, 10 * 60)

    if (!ipAllowed || !emailAllowed) {
      return res.status(429).json({
        success: false,
        message: 'تم تجاوز الحد المسموح لطلبات رمز التحقق، يرجى المحاولة بعد عدة دقائق',
      })
    }

    const otpCode = generateSecureOtpCode()
    const safeName = escapeHtml(sanitizeRecipientName(fullName))
    const expiresAtMs = Date.now() + OTP_TTL_SECONDS * 1000
    const { jti, codeHash, token } = createOtpChallenge(targetEmail, otpCode, expiresAtMs)

    // Invalidate previous active OTP records for the same email before storing the new challenge
    await OtpVerification.updateMany(
      { email: targetEmail, used: false },
      { $set: { used: true } }
    )

    await OtpVerification.create({
      email: targetEmail,
      jti,
      codeHash,
      attempts: 0,
      used: false,
      expiresAt: new Date(expiresAtMs),
    })

    const { user: smtpUser, transporter } = createSmtpTransporter()
    const safeSupportEmail = escapeHtml(smtpUser)

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f1f5f9; margin: 0; padding: 20px; direction: rtl; }
          .card { max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 25px rgba(1, 18, 34, 0.08); border: 1px solid #e2e8f0; }
          .header { background: linear-gradient(135deg, #011222 0%, #0d2847 100%); padding: 32px 24px; text-align: center; color: #ffffff; border-bottom: 3px solid #fb8731; }
          .logo-text { font-size: 24px; font-weight: 900; color: #fb8731; letter-spacing: 1px; margin: 0; }
          .platform-sub { font-size: 12px; color: #94a3b8; margin-top: 4px; }
          .content { padding: 32px 28px; text-align: right; color: #1e293b; }
          .greeting { font-size: 16px; font-weight: bold; margin-bottom: 12px; color: #011222; }
          .desc { font-size: 13px; line-height: 1.7; color: #475569; margin-bottom: 24px; }
          .otp-box { background: #fff8f1; border: 2px dashed #fb8731; border-radius: 16px; padding: 18px; text-align: center; margin: 24px 0; }
          .otp-code { font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 900; color: #fb8731; letter-spacing: 10px; margin: 0; }
          .otp-hint { font-size: 11px; color: #9a3412; font-weight: bold; margin-top: 6px; }
          .security-note { background: #f8fafc; border-radius: 12px; padding: 14px; font-size: 11px; color: #64748b; line-height: 1.6; border: 1px solid #e2e8f0; margin-top: 20px; }
          .footer { padding: 20px; text-align: center; font-size: 11px; color: #94a3b8; background: #fafafa; border-top: 1px solid #f1f5f9; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="header">
            <h1 class="logo-text">مــيــنـــاء | MEYNAA</h1>
            <div class="platform-sub">المنصة اللوجستية الرقمية الموحدة</div>
          </div>
          <div class="content">
            <div class="greeting">مرحباً بك، ${safeName}</div>
            <p class="desc">
              شكراً لانضمامك إلى منصة ميناء اللوجستية. لتأكيد وتفعيل حسابك والبدء في إدارة عمليات الشحن والاستيراد، يرجى إدخال رمز التحقق التالي:
            </p>

            <div class="otp-box">
              <div class="otp-code">${otpCode}</div>
              <div class="otp-hint">صالح لمدة 10 دقائق فقط</div>
            </div>

            <div class="security-note">
              <strong>ملاحظة أمنية:</strong> لا تشارك رمز التحقق هذا مع أي شخص إطلاقاً. فريق منصة ميناء لن يطلب منك هذا الرمز أبداً تحت أي ظرف.
            </div>
          </div>
          <div class="footer">
            جميع الحقوق محفوظة © ${new Date().getFullYear()} شركة ميناء للخدمات اللوجستية المحدودة<br>
            البريد الرسمي: ${safeSupportEmail}
          </div>
        </div>
      </body>
      </html>
    `

    const info = await transporter.sendMail({
      from: `"منصة ميناء اللوجستية" <${smtpUser}>`,
      to: targetEmail,
      subject: 'رمز التحقق لتفعيل حسابك في منصة ميناء',
      html: htmlContent,
    })

    console.info(`[Vercel Serverless] OTP dispatched | MessageId: ${info.messageId}`)

    return res.status(200).json({
      success: true,
      message: `تم إرسال رمز التحقق بنجاح إلى (${targetEmail})`,
      data: { email: targetEmail, messageId: info.messageId, token, expiresAt: expiresAtMs },
    })
  } catch (error) {
    console.error('[Vercel Serverless] Error sending OTP:', error)
    return res.status(500).json({
      success: false,
      message: 'حدث خطأ أثناء إرسال رمز التحقق، يرجى المحاولة لاحقاً',
    })
  }
}
