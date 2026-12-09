import type {
  ProfileUpdate,
  AccessLogEntry,
  User,
  MedicalFile,
  AccessRequest,
  AccessPurpose,
  NFCScanEvent,
  NFCCardInfo,
  ApiResponse,
  PaginatedResponse,
  BodyPart,
  EmergencyReason,
  ScreeningRequest,
  SystemStats,
  AuditLogEntry,
  CaptchaChallenge,
  LoginResult,
  MfaSetup,
  MfaStatus,
  ScopedReport,
  ReportAnalysis,
  VitalReading,
  ExtractedVital,
} from '../types'

import { secureStorage, rateLimiter, sanitizeObject } from './secureStorage'

// Without a .env file (a fresh clone), development talks to the bundled mock API
export type SocialProvider = 'google'

// In development the API runs on the same host the page was opened from (localhost or this computer's Wi-Fi address)
const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? `${window.location.protocol}//${window.location.hostname}:${import.meta.env.VITE_API_PORT || '3001'}` : '/api')

class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data?: unknown,
    public isRetryable: boolean = false
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

// Generic error messages to prevent information disclosure
const GENERIC_ERRORS: Record<number, string> = {
  400: 'Invalid request. Please check your input.',
  401: 'Authentication required. Please log in again.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource was not found.',
  409: 'A conflict occurred. The resource may have been modified.',
  422: 'Validation failed. Please check your input.',
  429: 'Too many requests. Please wait before trying again.',
  500: 'An unexpected error occurred. Please try again later.',
  502: 'Service temporarily unavailable. Please try again later.',
  503: 'Service temporarily unavailable. Please try again later.',
  504: 'Request timed out. Please try again.',
}

function getGenericError(status: number): string {
  return GENERIC_ERRORS[status] || 'An unexpected error occurred. Please try again.'
}

async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {},
  requireAuth: boolean = true,
  asBlob: boolean = false
): Promise<T> {
  const token = secureStorage.getToken()

  // Multipart bodies need the browser to set Content-Type (with its boundary)
  const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData
  const headers: Record<string, string> = {
    ...(isForm ? {} : { 'Content-Type': 'application/json' }),
    ...(requireAuth && token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string>),
  }

  // Add request ID for tracing
  const requestId = newRequestId()
  headers['X-Request-ID'] = requestId

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: headers as HeadersInit,
    credentials: 'include', // Include cookies for HTTP-only auth
  })

  // Handle rate limiting
  if (response.status === 429) {
    const retryAfter = response.headers.get('Retry-After')
    const waitTime = retryAfter ? parseInt(retryAfter, 10) * 1000 : 60000
    throw new ApiError(
      `Rate limited. Please wait ${Math.ceil(waitTime / 1000)} seconds.`,
      429,
      { retryAfter: waitTime },
      true
    )
  }

  if (!response.ok) {
    let errorData: unknown
    try {
      errorData = await response.json()
    } catch {
      errorData = {}
    }

    // Log details in development only; production users see a generic message
    if (import.meta.env.DEV) console.error(`API Error [${requestId}]:`, {
      endpoint,
      status: response.status,
      errorData,
    })

    // Use generic error message to prevent information disclosure
    const message = getGenericError(response.status)

    // Only include specific error details for client errors (4xx)
    const isClientError = response.status >= 400 && response.status < 500
    const body = errorData && typeof errorData === 'object' ? (errorData as Record<string, unknown>) : {}
    const serverText = typeof body.error === 'string' ? body.error : typeof body.message === 'string' ? body.message : null
    // 4xx messages are written for end users by the API; 5xx bodies are never shown
    const userMessage = isClientError && serverText ? serverText.slice(0, 200) : message

    throw new ApiError(
      userMessage,
      response.status,
      errorData,
      response.status >= 500 // Retryable for server errors
    )
  }

  if (response.status === 204) {
    return undefined as T
  }

  if (asBlob) {
    return (await response.blob()) as T
  }

  return response.json()
}

// Token refresh handling

// Exchanges the HttpOnly refresh cookie for a new access token (and the current user).
// Concurrent callers share one in-flight request so the single-use refresh token is not raced.
export async function refreshSession(): Promise<{ token: string; user: User }> {
  const response = await fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
  })
  if (!response.ok) {
    throw new ApiError('Session expired', response.status)
  }
  const data = await response.json()
  if (!data.data?.token || !data.data?.user) {
    throw new ApiError('Invalid refresh response', 500)
  }
  secureStorage.setToken(data.data.token)
  return data.data
}

let sessionPromise: Promise<{ token: string; user: User }> | null = null
export function refreshSessionOnce(): Promise<{ token: string; user: User }> {
  if (!sessionPromise) {
    sessionPromise = refreshSession().finally(() => {
      sessionPromise = null
    })
  }
  return sessionPromise
}

async function refreshAccessToken(): Promise<string> {
  const { token } = await refreshSessionOnce()
  return token
}

// crypto.randomUUID only exists in secure contexts (HTTPS or localhost); a phone opening the
// dev server over plain http on the LAN lacks it, which broke every request. getRandomValues works everywhere.
function newRequestId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

// Wrapper with automatic token refresh
async function fetchApiWithRetry<T>(
  endpoint: string,
  options: RequestInit = {},
  requireAuth: boolean = true,
  retryCount: number = 0,
  asBlob: boolean = false
): Promise<T> {
  const maxRetries = 1 // Only retry once for token refresh

  try {
    return await fetchApi<T>(endpoint, options, requireAuth, asBlob)
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      requireAuth &&
      retryCount < maxRetries &&
      !endpoint.includes('/auth/')
    ) {
      // Try to refresh token
      try {
        await refreshAccessToken()
        // Retry with new token
        return fetchApiWithRetry<T>(endpoint, options, requireAuth, retryCount + 1, asBlob)
      } catch {
        // Refresh failed, logout user
        secureStorage.clearAll()
        if (typeof window !== 'undefined') {
          window.location.href = '/login'
        }
        throw new ApiError('Session expired. Please log in again.', 401)
      }
    }
    throw error
  }
}

// Auth API
type LoginRole = 'patient' | 'doctor' | 'admin'

export const authApi = {
  /** May complete the login, or return an MFA challenge (doctors/admins always get one) */
  login: (email: string, password: string, role: LoginRole, remember = false) => {
    const rateKey = `login:${email}`
    if (!rateLimiter.checkLimit(rateKey, 5, 15 * 60 * 1000)) {
      const resetTime = rateLimiter.getResetTime(rateKey)
      const waitMinutes = resetTime ? Math.ceil((resetTime - Date.now()) / 60000) : 15
      throw new ApiError(`Too many login attempts. Please wait ${waitMinutes} minutes.`, 429)
    }
    return fetchApiWithRetry<ApiResponse<LoginResult>>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password, role, remember }) },
      false
    )
  },

  /** Doctor sign-up. Patients register through /screening. The account waits for admin verification. */
  register: (data: { email: string; password: string; name: string; role: 'doctor'; phone?: string; licenseNumber: string; hospital: string; specialization?: string }) =>
    fetchApiWithRetry<ApiResponse<{ pendingVerification: true }>>(
      '/auth/register',
      // The password is sent exactly as typed: sanitising it would store a different password than the user knows
      { method: 'POST', body: JSON.stringify({ ...sanitizeObject({ ...data, password: '' }), password: data.password }) },
      false
    ),

  getMe: () => fetchApiWithRetry<ApiResponse<User>>('/auth/me'),

  updateProfile: (data: ProfileUpdate) =>
    // Not run through sanitizeObject (it turns arrays into objects); the server strips markup and validates
    fetchApiWithRetry<ApiResponse<User>>('/auth/me', { method: 'PATCH', body: JSON.stringify(data) }),

  logout: () => fetchApiWithRetry<ApiResponse<void>>('/auth/logout', { method: 'POST' }),

  // ---- Authenticator app (TOTP) ----
  /** mfaToken during first login; omit when a signed-in patient opts in */
  mfaSetup: (mfaToken?: string) =>
    fetchApiWithRetry<ApiResponse<MfaSetup>>(
      '/auth/mfa/setup',
      { method: 'POST', body: JSON.stringify(mfaToken ? { mfaToken } : {}) },
      !mfaToken
    ),

  mfaEnable: (code: string, mfaToken?: string) =>
    fetchApiWithRetry<ApiResponse<{ user: User; token?: string; backupCodes: string[] }>>(
      '/auth/mfa/enable',
      { method: 'POST', body: JSON.stringify(mfaToken ? { mfaToken, code } : { code }) },
      !mfaToken
    ),

  /** Which social providers this server accepts: real (client ID configured) or the dev-only demo stand-in */
  socialConfig: () =>
    fetchApiWithRetry<ApiResponse<Record<SocialProvider, { enabled: boolean; demo: boolean; signup: boolean }>>>('/auth/social/config', {}, false),

  /** Sign in to an existing account with a Google access token (a first sign-in on the Patient tab creates the account), or (development only) a demo email */
  socialLogin: (body: { provider: SocialProvider; role: LoginRole; remember: boolean; accessToken?: string; demoEmail?: string }) =>
    fetchApiWithRetry<ApiResponse<LoginResult>>('/auth/social', { method: 'POST', body: JSON.stringify(body) }, false),

  mfaVerify: (mfaToken: string, code: string) =>
    fetchApiWithRetry<ApiResponse<{ user: User; token: string }>>(
      '/auth/mfa/verify',
      { method: 'POST', body: JSON.stringify({ mfaToken, code }) },
      false
    ),

  mfaStatus: () => fetchApiWithRetry<ApiResponse<MfaStatus>>('/auth/mfa/status'),

  mfaDisable: (code: string) =>
    fetchApiWithRetry<ApiResponse<void>>('/auth/mfa/disable', { method: 'POST', body: JSON.stringify({ code }) }),

  forgotPassword: (email: string) =>
    fetchApi<ApiResponse<void>>('/auth/password/forgot', { method: 'POST', body: JSON.stringify({ email }) }, false),

  resetPassword: (email: string, code: string, newPassword: string) =>
    fetchApi<ApiResponse<void>>('/auth/password/reset', { method: 'POST', body: JSON.stringify({ email, code, newPassword }) }, false),

  changePassword: (currentPassword: string, newPassword: string) =>
    fetchApi<ApiResponse<void>>('/auth/password/change', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }),
}

// Shared
export const commonApi = {
  getBodyParts: () => fetchApiWithRetry<ApiResponse<BodyPart[]>>('/body-parts'),

  /** Decrypted file as a Blob; doctors must pass the access request that grants it */
  downloadFile: (fileId: string, requestId?: string) =>
    fetchApiWithRetry<Blob>(
      `/files/${encodeURIComponent(fileId)}/download${requestId ? `?requestId=${encodeURIComponent(requestId)}` : ''}`,
      {},
      true,
      0,
      true
    ),
}

// Patient API
export const patientApi = {
  getFiles: (params?: { category?: string; search?: string; bodyPart?: string }) => {
    const sp = new URLSearchParams()
    if (params?.category) sp.set('category', params.category)
    if (params?.search) sp.set('search', params.search.slice(0, 100))
    if (params?.bodyPart) sp.set('bodyPart', params.bodyPart)
    return fetchApiWithRetry<ApiResponse<PaginatedResponse<MedicalFile>>>(`/patient/files?${sp.toString()}`)
  },

  /** Multipart: file, bodyParts (comma-separated ids), category, name?, description?, source? */
  uploadFile: (formData: FormData) =>
    fetchApiWithRetry<ApiResponse<MedicalFile & { analysis?: ReportAnalysis }>>('/patient/files', { method: 'POST', body: formData }),

  /** Readings the patient confirmed from their reports, oldest first */
  getVitals: () => fetchApiWithRetry<ApiResponse<VitalReading[]>>('/patient/vitals'),

  /** Save the checked readings for one report; replaces what was saved for it before */
  saveVitals: (fileId: string, measuredAt: string, readings: ExtractedVital[]) =>
    fetchApiWithRetry<ApiResponse<VitalReading[]>>('/patient/vitals', {
      method: 'POST',
      body: JSON.stringify({ fileId, measuredAt, readings }),
    }),

  deleteFile: (fileId: string) =>
    fetchApiWithRetry<ApiResponse<void>>(`/patient/files/${encodeURIComponent(fileId)}`, { method: 'DELETE' }),

  getAccessRequests: () => fetchApiWithRetry<ApiResponse<AccessRequest[]>>('/patient/access-requests'),

  /** Only rejection goes through here; approval always needs the OTP */
  rejectAccessRequest: (requestId: string, rejectionReason?: string) =>
    fetchApiWithRetry<ApiResponse<AccessRequest>>(
      `/patient/access-requests/${encodeURIComponent(requestId)}/respond`,
      { method: 'POST', body: JSON.stringify({ action: 'reject', rejectionReason }) }
    ),

  sendOTPForAccess: (requestId: string) =>
    fetchApiWithRetry<ApiResponse<{ expiresAt: string; devCode?: string }>>(
      `/patient/access-requests/${encodeURIComponent(requestId)}/send-otp`,
      { method: 'POST' }
    ),

  verifyAccessOTP: (requestId: string, code: string) =>
    fetchApiWithRetry<ApiResponse<AccessRequest>>(
      `/patient/access-requests/${encodeURIComponent(requestId)}/verify-otp`,
      { method: 'POST', body: JSON.stringify({ code }) }
    ),

  revokeAccess: (requestId: string) =>
    fetchApiWithRetry<ApiResponse<AccessRequest>>(
      `/patient/access-requests/${encodeURIComponent(requestId)}/revoke`,
      { method: 'POST' }
    ),

  getNFCInfo: () => fetchApiWithRetry<ApiResponse<NFCCardInfo>>('/patient/nfc'),
  activateNFC: () => fetchApiWithRetry<ApiResponse<NFCCardInfo>>('/patient/nfc/activate', { method: 'POST' }),
  deactivateNFC: () => fetchApiWithRetry<ApiResponse<NFCCardInfo>>('/patient/nfc/deactivate', { method: 'POST' }),
  getAccessLog: () => fetchApiWithRetry<ApiResponse<AccessLogEntry[]>>('/patient/access-log'),

  regenerateNFC: () => fetchApiWithRetry<ApiResponse<NFCCardInfo>>('/patient/nfc/regenerate', { method: 'POST' }),
}

// Doctor API
export type ScanRequest = {
  nfcCardId: string
  location?: string
  reason: string
} & (
  | { purpose: 'diagnostic'; bodyParts: string[] }
  | { purpose: 'emergency'; emergencyReason: EmergencyReason }
)

export const doctorApi = {
  /** Creates an access request the patient must approve; returns no patient data */
  scanNFC: (data: ScanRequest) =>
    fetchApiWithRetry<ApiResponse<{ accessRequest: AccessRequest; scanEvent: NFCScanEvent; patient: { id: string; name: string } }>>(
      '/doctor/nfc/scan',
      { method: 'POST', body: JSON.stringify({ ...data, nfcCardId: data.nfcCardId.trim().toUpperCase() }) }
    ),

  getScanHistory: () => fetchApiWithRetry<ApiResponse<NFCScanEvent[]>>('/doctor/nfc/history'),

  getAccessRequests: (purpose?: AccessPurpose) =>
    fetchApiWithRetry<ApiResponse<AccessRequest[]>>(`/doctor/access-requests${purpose ? `?purpose=${purpose}` : ''}`),

  getApprovedFiles: (requestId: string) =>
    fetchApiWithRetry<ApiResponse<MedicalFile[]>>(`/doctor/access-requests/${encodeURIComponent(requestId)}/files`),

  /** Files grouped by body part: approved parts for diagnostic, full body for emergency */
  getReport: (requestId: string) =>
    fetchApiWithRetry<ApiResponse<ScopedReport>>(`/doctor/access-requests/${encodeURIComponent(requestId)}/report`),

  /** Vitals from the reports this consent covers */
  getVitals: (requestId: string) =>
    fetchApiWithRetry<ApiResponse<VitalReading[]>>(`/doctor/access-requests/${encodeURIComponent(requestId)}/vitals`),

  revokeAccess: (requestId: string) =>
    fetchApiWithRetry<ApiResponse<AccessRequest>>(
      `/doctor/access-requests/${encodeURIComponent(requestId)}/revoke`,
      { method: 'POST' }
    ),

  getEmergencyReasons: () =>
    fetchApiWithRetry<ApiResponse<{ value: EmergencyReason; label: string }[]>>('/doctor/emergency/reasons'),
}

// Admin API
export const adminApi = {
  getStats: () => fetchApiWithRetry<ApiResponse<SystemStats>>('/admin/stats'),

  getUsers: (params?: { page?: number; limit?: number; role?: string }) => {
    const sp = new URLSearchParams()
    if (params?.page) sp.set('page', params.page.toString())
    if (params?.limit) sp.set('limit', params.limit.toString())
    if (params?.role) sp.set('role', params.role)
    return fetchApiWithRetry<ApiResponse<PaginatedResponse<User>>>(`/admin/users?${sp.toString()}`)
  },

  updateUser: (userId: string, data: Partial<User>) =>
    fetchApiWithRetry<ApiResponse<User>>(`/admin/users/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      body: JSON.stringify(sanitizeObject(data)),
    }),

  deleteUser: (userId: string) =>
    fetchApiWithRetry<ApiResponse<void>>(`/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE' }),

  getScreeningQueue: (params?: { status?: string }) =>
    fetchApiWithRetry<ApiResponse<PaginatedResponse<ScreeningRequest>>>(
      `/admin/screening${params?.status ? `?status=${encodeURIComponent(params.status)}` : ''}`
    ),

  /** Opening a document is recorded; approval requires both to have been opened */
  getScreeningDocument: (requestId: string, kind: 'idDocument' | 'selfie') =>
    fetchApiWithRetry<Blob>(
      `/admin/screening/${encodeURIComponent(requestId)}/documents/${kind}`,
      {},
      true,
      0,
      true
    ),

  reviewScreeningRequest: (requestId: string, data: {
    action: 'approve' | 'reject' | 'request_info'
    notes?: string
    rejectionReason?: string
    identityConfirmed?: boolean
  }) =>
    fetchApiWithRetry<ApiResponse<ScreeningRequest>>(`/admin/screening/${encodeURIComponent(requestId)}/review`, {
      method: 'POST',
      body: JSON.stringify(sanitizeObject(data)),
    }),

  getAuditLogs: (params?: { page?: number; limit?: number; userId?: string; action?: string; severity?: string }) => {
    const sp = new URLSearchParams()
    if (params?.page) sp.set('page', params.page.toString())
    if (params?.limit) sp.set('limit', params.limit.toString())
    if (params?.userId) sp.set('userId', params.userId)
    if (params?.action) sp.set('action', params.action)
    if (params?.severity) sp.set('severity', params.severity)
    return fetchApiWithRetry<ApiResponse<PaginatedResponse<AuditLogEntry>>>(`/admin/audit-logs?${sp.toString()}`)
  },
}

// Self-registration with verification
export const authScreeningApi = {
  getCaptcha: () => fetchApiWithRetry<ApiResponse<CaptchaChallenge>>('/auth/captcha', {}, false),

  sendCode: (channel: 'email' | 'phone', target: string) =>
    fetchApiWithRetry<ApiResponse<{ verificationId: string; expiresAt: string; devCode?: string }>>(
      '/auth/screening/send-code',
      { method: 'POST', body: JSON.stringify({ channel, target }) },
      false
    ),

  verifyCode: (verificationId: string, code: string) =>
    fetchApiWithRetry<ApiResponse<{ verified: boolean }>>(
      '/auth/screening/verify-code',
      { method: 'POST', body: JSON.stringify({ verificationId, code }) },
      false
    ),

  /** Multipart: applicant fields + idDocument + selfie files */
  submitScreening: (form: FormData) =>
    fetchApiWithRetry<ApiResponse<{ screeningId: string; status: string; message: string }>>(
      '/auth/screening/submit',
      { method: 'POST', body: form },
      false
    ),
}

export { ApiError }
