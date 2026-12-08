"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendSuccess = sendSuccess;
exports.sendError = sendError;
exports.isInternalDatabaseError = isInternalDatabaseError;
exports.sanitizeControllerError = sanitizeControllerError;
exports.handleControllerError = handleControllerError;
function sendSuccess(res, data, message = 'تمت العملية بنجاح', statusCode = 200, meta) {
    return res.status(statusCode).json({
        success: true,
        message,
        data,
        meta,
    });
}
function sendError(res, message = 'حدث خطأ أثناء معالجة الطلب', statusCode = 400, errors) {
    return res.status(statusCode).json({
        success: false,
        message,
        errors,
    });
}
const INTERNAL_DB_ERROR_REGEX = /prisma|raw query failed|server selection|invocation|error validating datasource|code:\s*['"`]?\w+|mongodb|econnrefused|etimedout/i;
/**
 * Checks whether an error object originates from Prisma / internal database internals.
 */
function isInternalDatabaseError(err) {
    const name = String(err?.name || '');
    const code = String(err?.code || '');
    const msg = String(err?.message || '');
    if (name.startsWith('PrismaClient'))
        return true;
    if (/^P\d{4}$/.test(code))
        return true;
    return INTERNAL_DB_ERROR_REGEX.test(msg);
}
/**
 * Sanitizes thrown controller errors so internal Prisma/database details are never exposed to clients.
 */
function sanitizeControllerError(err, fallbackMsg = 'حدث خطأ أثناء معالجة الطلب') {
    if (isInternalDatabaseError(err)) {
        return 'تعذر معالجة الطلب عبر قاعدة البيانات حالياً، يرجى المحاولة لاحقاً';
    }
    const message = typeof err?.message === 'string' ? err.message.trim() : '';
    return message || fallbackMsg;
}
/**
 * Sends a sanitized error JSON response with an appropriate HTTP status code.
 */
function handleControllerError(res, err, fallbackMsg = 'حدث خطأ أثناء معالجة الطلب', defaultStatus = 400) {
    const isDbErr = isInternalDatabaseError(err);
    const rawStatus = Number(err?.status ?? err?.statusCode);
    const statusCode = isDbErr
        ? 500
        : Number.isFinite(rawStatus) && rawStatus >= 400 && rawStatus < 600
            ? rawStatus
            : defaultStatus;
    return sendError(res, sanitizeControllerError(err, fallbackMsg), statusCode);
}
