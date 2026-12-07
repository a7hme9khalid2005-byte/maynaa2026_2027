const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i

/**
 * Returns true if the given string is a valid 24-character MongoDB ObjectId.
 */
export function isValidObjectId(value: unknown): value is string {
  return typeof value === 'string' && OBJECT_ID_REGEX.test(value.trim())
}

/**
 * Returns true if the user role has platform-wide administrative privileges.
 */
export function isAdminRole(role?: string | null): boolean {
  const normalized = (role || '').toUpperCase()
  return normalized === 'SUPER_ADMIN' || normalized === 'ADMIN'
}
