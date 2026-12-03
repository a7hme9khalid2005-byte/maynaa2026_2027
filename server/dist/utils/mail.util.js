"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendOtpEmail = sendOtpEmail;
exports.sendPasswordResetOtpEmail = sendPasswordResetOtpEmail;
const nodemailer_1 = __importDefault(require("nodemailer"));
const env_js_1 = require("../config/env.js");
const logger_util_js_1 = require("./logger.util.js");
function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
function sanitizeText(value, maxLength = 80) {
    const input = String(value || '');
    let cleaned = '';
    for (let i = 0; i < input.length; i += 1) {
        const code = input.charCodeAt(i);
        cleaned += code < 32 || code === 127 ? ' ' : input[i];
    }
    return cleaned.trim().slice(0, maxLength);
}
function createTransporter() {
    if (!env_js_1.ENV.SMTP_USER || !env_js_1.ENV.SMTP_PASS) {
        return null;
    }
    return nodemailer_1.default.createTransport({
        host: env_js_1.ENV.SMTP_HOST,
        port: env_js_1.ENV.SMTP_PORT,
        secure: env_js_1.ENV.SMTP_PORT === 465, // TLS on 465, STARTTLS on 587
        auth: {
            user: env_js_1.ENV.SMTP_USER,
            pass: env_js_1.ENV.SMTP_PASS,
        },
        tls: {
            rejectUnauthorized: true,
        },
        connectionTimeout: 8000,
        greetingTimeout: 5000,
        socketTimeout: 8000,
    });
}
async function sendStyledOtpEmail({ toEmail, otpCode, fullName, subject, description, }) {
    const safeName = escapeHtml(sanitizeText(fullName || 'عميلنا العزيز', 80) || 'عميلنا العزيز');
    const safeOtp = escapeHtml(sanitizeText(otpCode, 10));
    const safeDesc = escapeHtml(description);
    const supportEmail = escapeHtml(env_js_1.ENV.SMTP_USER || 'support@meynaa.com');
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
          <p class="desc">${safeDesc}</p>

          <div class="otp-box">
            <div class="otp-code">${safeOtp}</div>
            <div class="otp-hint">صالح لمدة 10 دقائق فقط</div>
          </div>

          <div class="security-note">
            <strong>ملاحظة أمنية:</strong> لا تشارك رمز التحقق هذا مع أي شخص إطلاقاً. فريق منصة ميناء لن يطلب منك هذا الرمز أبداً تحت أي ظرف.
          </div>
        </div>
        <div class="footer">
          جميع الحقوق محفوظة © ${new Date().getFullYear()} شركة ميناء للخدمات اللوجستية المحدودة<br>
          البريد الرسمي: ${supportEmail}
        </div>
      </div>
    </body>
    </html>
  `;
    // 1. تجربة الإرسال عبر SMTP الرسمي مع التحقق الكامل من شهادات TLS
    const transporter = createTransporter();
    if (transporter) {
        try {
            const info = await transporter.sendMail({
                from: `"منصة ميناء اللوجستية" <${env_js_1.ENV.SMTP_USER}>`,
                to: toEmail,
                subject,
                html: htmlContent,
            });
            logger_util_js_1.logger.info(`OTP Email sent via SMTP to ${toEmail} | MessageId: ${info.messageId}`);
            return { success: true, messageId: info.messageId, provider: 'smtp' };
        }
        catch (smtpError) {
            logger_util_js_1.logger.warn(`SMTP send failed: ${smtpError.message}`);
        }
    }
    // 2. الإرسال عبر Resend HTTPS API عند توفر المفتاح
    if (env_js_1.ENV.RESEND_API_KEY) {
        try {
            const res = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${env_js_1.ENV.RESEND_API_KEY}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    from: 'Meynaa Logistics <onboarding@resend.dev>',
                    to: [toEmail],
                    subject,
                    html: htmlContent,
                }),
            });
            const data = await res.json();
            if (res.ok) {
                logger_util_js_1.logger.info(`OTP Email sent via Resend API to ${toEmail} | Id: ${data.id}`);
                return { success: true, messageId: data.id, provider: 'resend' };
            }
            logger_util_js_1.logger.warn(`Resend API error status: ${res.status}`);
        }
        catch (resendError) {
            logger_util_js_1.logger.error(`Resend API request failed: ${resendError.message}`);
        }
    }
    throw new Error('تعذر إرسال البريد الإلكتروني، يرجى التحقق من إعدادات مزود البريد');
}
async function sendOtpEmail(toEmail, otpCode, fullName) {
    return sendStyledOtpEmail({
        toEmail,
        otpCode,
        fullName,
        subject: 'رمز التحقق لتفعيل حسابك في منصة ميناء',
        description: 'شكراً لانضمامك إلى منصة ميناء اللوجستية. لتأكيد وتفعيل حسابك والبدء في إدارة عمليات الشحن والاستيراد، يرجى إدخال رمز التحقق التالي:',
    });
}
async function sendPasswordResetOtpEmail(toEmail, otpCode, fullName) {
    return sendStyledOtpEmail({
        toEmail,
        otpCode,
        fullName,
        subject: 'رمز استعادة كلمة المرور — منصة ميناء اللوجستية',
        description: 'تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك في منصة ميناء اللوجستية. إذا كنت أنت صاحب الطلب، يرجى إدخال رمز التحقق التالي لإتمام تعيين كلمة المرور الجديدة:',
    });
}
