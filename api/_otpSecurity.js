import crypto from 'crypto'

const DEFAULT_ALLOWED_ORIGINS = [
  'https://maynaa-logistics.vercel.app',
  'https://meynaa-logistics.vercel.app',
  'https://meynaa.com',
  'https://www.meynaa.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
]

// Lightweight fallback window ONLY for request rate-limiting when Redis/KV is not configured
const fallbackRateWindow = new Map()

export function getAllowedOrigins() {
  const extra = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  if (process.env.CLIENT_URL) {
    extra.push(process.env.CLIENT_URL.trim())
  }

  if (process.env.VERCEL_URL) {
    extra.push(`https://${process.env.VERCEL_URL.trim()}`)
  }

  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra])
}

/**
 * Enforce strict CORS policy (no wildcard '*').
 * Returns false if a disallowed cross-origin request was blocked.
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

function computeHmacHex(jti, email, code, expiresAt, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(`v2:${jti}:${email}:${code}:${expiresAt}`)
    .digest('hex')
}

export function createSignedOtpToken(email, code, expiresAt) {
  const secret = getHmacSecret()
  const jti = crypto.randomUUID()
  const signature = computeHmacHex(jti, email, code, expiresAt, secret)
  return {
    jti,
    token: `${jti}.${signature}`,
  }
}

export function parseAndVerifyOtpToken(token, email, code, expiresAt) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return { valid: false, jti: null }
  }

  const parts = token.split('.')
  if (parts.length !== 2) {
    return { valid: false, jti: null }
  }

  const [jti, providedHex] = parts
  if (!/^[0-9a-f-]{36}$/i.test(jti) || !/^[0-9a-f]{64}$/i.test(providedHex)) {
    return { valid: false, jti: null }
  }

  const secret = getHmacSecret()
  const expectedHex = computeHmacHex(jti, email, code, expiresAt, secret)

  const expectedBuf = Buffer.from(expectedHex, 'hex')
  const actualBuf = Buffer.from(providedHex, 'hex')
  if (expectedBuf.length !== actualBuf.length) {
    return { valid: false, jti }
  }

  return {
    valid: crypto.timingSafeEqual(expectedBuf, actualBuf),
    jti,
  }
}

function getKvConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  return { url: url.replace(/\/$/, ''), token }
}

async function kvFetch(commandParts) {
  const kv = getKvConfig()
  if (!kv) return null

  const res = await fetch(kv.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${kv.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commandParts),
  })

  if (!res.ok) {
    throw new Error(`KV request failed with status ${res.status}`)
  }

  const payload = await res.json()
  return payload?.result ?? null
}

/**
 * Distributed rate limiter (uses Upstash Redis / Vercel KV when configured,
 * with local sliding-window fallback if KV is not yet provisioned).
 */
export async function checkRateLimit(key, maxRequests, windowSeconds) {
  const kv = getKvConfig()
  if (kv) {
    const count = await kvFetch(['INCR', key])
    if (Number(count) === 1) {
      await kvFetch(['EXPIRE', key, String(windowSeconds)])
    }
    return Number(count) <= maxRequests
  }

  const now = Date.now()
  const windowMs = windowSeconds * 1000
  const entry = fallbackRateWindow.get(key)

  if (!entry || now > entry.resetAt) {
    fallbackRateWindow.set(key, { count: 1, resetAt: now + windowMs })
    if (fallbackRateWindow.size > 5000) {
      for (const [k, v] of fallbackRateWindow.entries()) {
        if (now > v.resetAt) fallbackRateWindow.delete(k)
      }
    }
    return true
  }

  entry.count += 1
  return entry.count <= maxRequests
}

/**
 * Register newly issued OTP challenge ID (jti) in distributed store to block
 * replay attacks and track failed verification attempts.
 */
export async function registerOtpChallenge(jti, ttlSeconds) {
  const kv = getKvConfig()
  if (!kv) return
  await kvFetch(['SET', `otp:jti:${jti}`, JSON.stringify({ used: false, attempts: 0 }), 'EX', String(ttlSeconds)])
}

/**
 * Validate challenge state (replay protection + max 5 failed attempts) in KV if configured.
 * Returns { allowed: boolean, reason?: 'replayed' | 'locked' }
 */
export async function checkChallengeState(jti) {
  const kv = getKvConfig()
  if (!kv) return { allowed: true }

  const raw = await kvFetch(['GET', `otp:jti:${jti}`])
  if (!raw) {
    return { allowed: false, reason: 'replayed' }
  }

  const state = JSON.parse(raw)
  if (state.used) {
    return { allowed: false, reason: 'replayed' }
  }
  if (Number(state.attempts) >= 5) {
    return { allowed: false, reason: 'locked' }
  }

  return { allowed: true, state }
}

export async function recordFailedChallengeAttempt(jti, ttlSeconds) {
  const kv = getKvConfig()
  if (!kv) return
  const raw = await kvFetch(['GET', `otp:jti:${jti}`])
  if (!raw) return
  const state = JSON.parse(raw)
  state.attempts = Number(state.attempts || 0) + 1
  await kvFetch(['SET', `otp:jti:${jti}`, JSON.stringify(state), 'EX', String(Math.max(ttlSeconds, 60))])
}

export async function markChallengeUsed(jti, ttlSeconds) {
  const kv = getKvConfig()
  if (!kv) return
  await kvFetch(['SET', `otp:jti:${jti}`, JSON.stringify({ used: true, attempts: 0 }), 'EX', String(Math.max(ttlSeconds, 60))])
}
