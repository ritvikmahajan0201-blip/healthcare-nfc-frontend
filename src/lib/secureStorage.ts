/**
 * Secure Storage Utilities
 *
 * Session tokens: access token in memory, refresh token in an HttpOnly cookie set by the API.
 * Tokens are never written to web storage.
 */

// Legacy keys from earlier versions that persisted tokens/PII in localStorage; wiped on load and logout
const LEGACY_KEYS = [
  'healthnfc_auth_token',
  'healthnfc_refresh_token',
  'healthnfc_user',
  'healthcare-nfc-auth',
  'remember_user',
]

/**
 * Access token is held in module memory only - never in localStorage/sessionStorage, never on window.
 * The refresh token is an HttpOnly, SameSite=Strict cookie set by the API, so JavaScript cannot read it.
 * After a reload the session is restored by POST /auth/refresh (the browser sends the cookie).
 */
let accessToken: string | null = null

export const secureStorage = {
  getToken(): string | null {
    return accessToken
  },

  setToken(token: string): void {
    accessToken = token
  },

  removeToken(): void {
    accessToken = null
  },

  clearAll(): void {
    accessToken = null
    clearLegacyStorage()
  },

  isSecureContext(): boolean {
    return typeof window !== 'undefined' && window.isSecureContext
  },
}

export function clearLegacyStorage(): void {
  try {
    for (const key of LEGACY_KEYS) localStorage.removeItem(key)
  } catch {
    // storage unavailable (private mode / blocked) - nothing to clear
  }
}

/**
 * Rate limiting helpers
 */
export const rateLimiter = {
  attempts: new Map<string, { count: number; resetTime: number }>(),

  checkLimit(key: string, maxAttempts: number = 5, windowMs: number = 15 * 60 * 1000): boolean {
    const now = Date.now()
    const record = this.attempts.get(key)

    if (!record || now > record.resetTime) {
      this.attempts.set(key, { count: 1, resetTime: now + windowMs })
      return true
    }

    if (record.count >= maxAttempts) {
      return false
    }

    record.count++
    return true
  },

  getRemainingAttempts(key: string, maxAttempts: number = 5): number {
    const record = this.attempts.get(key)
    if (!record) return maxAttempts
    return Math.max(0, maxAttempts - record.count)
  },

  getResetTime(key: string): number | null {
    const record = this.attempts.get(key)
    return record?.resetTime || null
  },

  reset(key: string): void {
    this.attempts.delete(key)
  }
}

/**
 * Sanitize user input to prevent XSS
 */
export function sanitizeInput(input: string): string {
  return input
    .replace(/[<>]/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim()
}

/**
 * Sanitize object recursively
 */
export function sanitizeObject<T extends Record<string, unknown>>(obj: T): T {
  const sanitized: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      sanitized[key] = sanitizeInput(value)
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeObject(value as Record<string, unknown>)
    } else {
      sanitized[key] = value
    }
  }
  return sanitized as T
}

/**
 * Generate secure random string
 */
export function generateSecureRandom(length: number = 32): string {
  const array = new Uint8Array(length)
  crypto.getRandomValues(array)
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * Content Security Policy nonce generator
 */
export function generateCSPNonce(): string {
  return generateSecureRandom(16)
}