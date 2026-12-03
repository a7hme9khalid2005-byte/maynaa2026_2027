import crypto from 'crypto'
import { RateLimitBucket } from './_otpModel.js'

const DEFAULT_ALLOWED_ORIGINS = [
  'https://maynaa-logistics.vercel.app',
  'https://meynaa-logistics.vercel.app',
  'https://meynaa.com',
  'https://www.meynaa.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
]

export function getAllowedOrigins() {
  const configured = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)

  const extra = []
  if (process.env.CLIENT_URL) {
    extra.push(process.env.CLIENT_URL.trim().replace(/\/+$/, ''))
  }
  if (process.env.VERCEL_URL) {
    extra.push(`https://${process.env.VERCEL_URL.trim().replace(/\/+$/, '')}`)
  }

  const base = configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS
  return new Set([...base, ...extra])
}

/**
 * Enforce strict CORS policy (never wildcard '*').
 */
export function applyCors(req, res) {
  const allowedOrigins = getAllowedOrigins()
  const requestOrigin = req.headers?.origin

  res.setHeader('Vary', 'Origin')
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization')

  if (requestOrigin) {
    if (!allowedOrigins.has(requestOrigin)) {
      return false
    }
    res.setHeader('Access-Control-Allow-Origin', requestOrigin)
    res.setHeader('Access-Control-Allow-Credentials', 'true')
  }

  return true
}

export function getClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim()
  }
  return req.headers?.['x-real-ip'] || req.socket?.remoteAddress || 'unknown'
}

function hasControlChars(str) {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i)
    if (code < 32 || code === 127) return true
  }
  return false
}

function stripControlChars(str) {
  let out = ''
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i)
    out += code < 32 || code === 127 ? ' ' : str[i]
  }
  return out
}

export function isValidEmail(email) {
  if (typeof email !== 'string') return false
  const trimmed = email.trim()
  if (trimmed.length < 5 || trimmed.length > 254) return false
  if (hasControlChars(trimmed)) return false
  return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(trimmed)
}

export function sanitizeRecipientName(name) {
  if (typeof name !== 'string') return 'عميلنا العزيز'
  const cleaned = stripControlChars(name).trim().slice(0, 80)
  return cleaned || 'عميلنا العزيز'
}

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function generateSecureOtpCode() {
  return String(crypto.randomInt(100000, 1000000))
}

function getHmacSecret() {
  const secret = process.env.OTP_HMAC_SECRET
  if (!secret || secret.length < 16) {
    throw new Error('OTP_HMAC_SECRET is not configured')
  }
  return secret
}

export function computeChallengeSignature(jti, email, expiresAtMs) {
  const secret = getHmacSecret()
  return crypto
    .createHmac('sha256', secret)
    .update(`challenge:${jti}:${email}:${expiresAtMs}`)
    .digest('hex')
}

export function computeOtpCodeHash(jti, email, code, expiresAtMs) {
  const secret = getHmacSecret()
  return crypto
    .createHmac('sha256', secret)
    .update(`otp:${jti}:${email}:${code}:${expiresAtMs}`)
    .digest('hex')
}

export function timingSafeHexEqual(expectedHex, providedHex) {
  if (
    typeof expectedHex !== 'string' ||
    typeof providedHex !== 'string' ||
    !/^[0-9a-f]{64}$/i.test(expectedHex) ||
    !/^[0-9a-f]{64}$/i.test(providedHex)
  ) {
    return false
  }

  const expectedBuf = Buffer.from(expectedHex, 'hex')
  const actualBuf = Buffer.from(providedHex, 'hex')
  if (expectedBuf.length !== actualBuf.length) {
    return false
  }

  return crypto.timingSafeEqual(expectedBuf, actualBuf)
}

export function createOtpChallenge(email, code, expiresAtMs) {
  const jti = crypto.randomUUID()
  const codeHash = computeOtpCodeHash(jti, email, code, expiresAtMs)
  const signature = computeChallengeSignature(jti, email, expiresAtMs)
  return {
    jti,
    codeHash,
    token: `${jti}.${signature}`,
  }
}

export function parseAndVerifyChallengeToken(token, email, expiresAtMs) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return { valid: false, jti: null }
  }

  const parts = token.split('.')
  if (parts.length !== 2) {
    return { valid: false, jti: null }
  }

  const [jti, providedSig] = parts
  if (!/^[0-9a-f-]{36}$/i.test(jti)) {
    return { valid: false, jti: null }
  }

  const expectedSig = computeChallengeSignature(jti, email, expiresAtMs)
  return {
    valid: timingSafeHexEqual(expectedSig, providedSig),
    jti,
  }
}

/**
 * Atomic MongoDB-backed sliding rate limiter using otp_rate_limits collection.
 */
export async function checkMongoRateLimit(key, maxRequests, windowSeconds) {
  const now = new Date()
  const resetAt = new Date(now.getTime() + windowSeconds * 1000)

  const active = await RateLimitBucket.findOneAndUpdate(
    { key, expiresAt: { $gt: now } },
    { $inc: { count: 1 } },
    { new: true }
  )

  if (active) {
    return active.count <= maxRequests
  }

  try {
    const fresh = await RateLimitBucket.findOneAndUpdate(
      { key },
      { $set: { count: 1, expiresAt: resetAt } },
      { upsert: true, new: true }
    )
    return fresh.count <= maxRequests
  } catch (err) {
    if (err?.code === 11000) {
      const retry = await RateLimitBucket.findOneAndUpdate(
        { key },
        { $inc: { count: 1 } },
        { new: true }
      )
      return retry ? retry.count <= maxRequests : false
    }
    throw err
  }
}
