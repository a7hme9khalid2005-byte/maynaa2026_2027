import { Request, Response, NextFunction } from 'express'
import { logger } from '../utils/logger.util.js'
import { sendError, sanitizeControllerError, isInternalDatabaseError } from '../utils/response.util.js'

export function errorHandler(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  logger.error('Unhandled Server Error:', err)

  if (err instanceof Error && err.name === 'MulterError') {
    return sendError(res, `خطأ في رفع الملف: ${err.message}`, 400)
  }

  const isDbErr = isInternalDatabaseError(err)
  const statusCode = isDbErr ? 500 : err.status || err.statusCode || 500
  const isDev = process.env.NODE_ENV === 'development'
  const message =
    statusCode >= 500 && !isDev
      ? 'حدث خطأ داخلي في الخادم، يرجى المحاولة لاحقاً'
      : sanitizeControllerError(err, 'حدث خطأ داخلي في الخادم')

  return sendError(res, message, statusCode, isDev ? err.stack : undefined)
}
