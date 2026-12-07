const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i

/**
 * Returns true if the given string is a valid 24-character MongoDB ObjectId.
 */
export function isValidObjectId(value: unknown): value is string {
  return typeof value === 'string' && OBJECT_ID_REGEX.test(value.trim())
}

/**
 * Validates that a value is a 24-character MongoDB ObjectId or throws a 400 error.
 */
export function assertValidObjectId(value: unknown, message = 'المعرّف المرسل غير صالح'): string {
  if (!isValidObjectId(value)) {
    const err: any = new Error(message)
    err.status = 400
    throw err
  }
  return value.trim()
}

/**
 * Returns true if the user role has platform-wide administrative privileges.
 */
export function isAdminRole(role?: string | null): boolean {
  const normalized = (role || '').toUpperCase()
  return normalized === 'SUPER_ADMIN' || normalized === 'ADMIN'
}
