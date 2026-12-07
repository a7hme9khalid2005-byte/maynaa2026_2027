"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidObjectId = isValidObjectId;
exports.assertValidObjectId = assertValidObjectId;
exports.isAdminRole = isAdminRole;
const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
/**
 * Returns true if the given string is a valid 24-character MongoDB ObjectId.
 */
function isValidObjectId(value) {
    return typeof value === 'string' && OBJECT_ID_REGEX.test(value.trim());
}
/**
 * Validates that a value is a 24-character MongoDB ObjectId or throws a 400 error.
 */
function assertValidObjectId(value, message = 'المعرّف المرسل غير صالح') {
    if (!isValidObjectId(value)) {
        const err = new Error(message);
        err.status = 400;
        throw err;
    }
    return value.trim();
}
/**
 * Returns true if the user role has platform-wide administrative privileges.
 */
function isAdminRole(role) {
    const normalized = (role || '').toUpperCase();
    return normalized === 'SUPER_ADMIN' || normalized === 'ADMIN';
}
