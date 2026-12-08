import { Response } from 'express'

export interface ApiResponse<T = any> {
  success: boolean
  message?: string
  data?: T
  errors?: any
  meta?: Record<string, any>
}

export function sendSuccess<T>(
  res: Response,
  data?: T,
  message = 'تمت العملية بنجاح',
  statusCode = 200,
  meta?: Record<string, any>
) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    meta,
  })
}

export function sendError(
  res: Response,
  message = 'حدث خطأ أثناء معالجة الطلب',
  statusCode = 400,
  errors?: any
) {
  return res.status(statusCode).json({
    success: false,
    message,
    errors,
  })
}

const INTERNAL_DB_ERROR_REGEX =
  /prisma|raw query failed|server selection|invocation|error validating datasource|code:\s*['"`]?\w+|mongodb|econnrefused|etimedout/i

/**
 * Checks whether an error object originates from Prisma / internal database internals.
 */
export function isInternalDatabaseError(err: any): boolean {
  const name = String(err?.name || '')
  const code = String(err?.code || '')
  const msg = String(err?.message || '')

  if (name.startsWith('PrismaClient')) return true
  if (/^P\d{4}$/.test(code)) return true
  return INTERNAL_DB_ERROR_REGEX.test(msg)
}

/**
 * Sanitizes thrown controller errors so internal Prisma/database details are never exposed to clients.
 */
export function sanitizeControllerError(
  err: any,
  fallbackMsg = 'حدث خطأ أثناء معالجة الطلب'
): string {
  if (isInternalDatabaseError(err)) {
    return 'تعذر معالجة الطلب عبر قاعدة البيانات حالياً، يرجى المحاولة لاحقاً'
  }
  const message = typeof err?.message === 'string' ? err.message.trim() : ''
  return message || fallbackMsg
}

/**
 * Sends a sanitized error JSON response with an appropriate HTTP status code.
 */
export function handleControllerError(
  res: Response,
  err: any,
  fallbackMsg = 'حدث خطأ أثناء معالجة الطلب',
  defaultStatus = 400
) {
  const isDbErr = isInternalDatabaseError(err)
  const rawStatus = Number(err?.status ?? err?.statusCode)
  const statusCode = isDbErr
    ? 500
    : Number.isFinite(rawStatus) && rawStatus >= 400 && rawStatus < 600
      ? rawStatus
      : defaultStatus

  return sendError(res, sanitizeControllerError(err, fallbackMsg), statusCode)
}
