import type {
  User,
  PatientProfile,
  DoctorProfile,
  MedicalFile,
  AccessRequest,
  Notification,
  NFCScanEvent,
  ApiResponse,
  PaginatedResponse,
  OTPVerification,
  BodyPart,
  DiagnosticReport,
  EmergencyAccessRequest,
  EmergencyReason,
  AdminUser,
  ScreeningRequest,
  SystemStats,
  AuditLogEntry,
  CaptchaChallenge,
} from '../types'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data?: unknown
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('auth_token')

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new ApiError(
      errorData.message || `HTTP error! status: ${response.status}`,
      response.status,
      errorData
    )
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json()
}

// Auth API
export const authApi = {
  login: (email: string, password: string, role: 'patient' | 'doctor') =>
    fetchApi<ApiResponse<{ user: User; token: string }>>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, role }),
    }),

  register: (data: {
    email: string
    password: string
    name: string
    role: 'patient' | 'doctor'
    phone?: string
  }) =>
    fetchApi<ApiResponse<{ user: User; token: string }>>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getMe: () => fetchApi<ApiResponse<User>>('/auth/me'),

  refreshToken: () =>
    fetchApi<ApiResponse<{ token: string }>>('/auth/refresh', {
      method: 'POST',
    }),

  logout: () =>
    fetchApi<ApiResponse<void>>('/auth/logout', {
      method: 'POST',
    }),

  requestOTP: (email: string, purpose: 'login' | 'access_approval') =>
    fetchApi<ApiResponse<void>>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ email, purpose }),
    }),

  verifyOTP: (data: OTPVerification) =>
    fetchApi<ApiResponse<{ token: string }>>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
}

// Patient API
export const patientApi = {
  getProfile: () => fetchApi<ApiResponse<PatientProfile>>('/patient/profile'),

  updateProfile: (data: Partial<PatientProfile>) =>
    fetchApi<ApiResponse<PatientProfile>>('/patient/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  getFiles: (params?: {
    page?: number
    limit?: number
    category?: string
    search?: string
  }) => {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.set('page', params.page.toString())
    if (params?.limit) searchParams.set('limit', params.limit.toString())
    if (params?.category) searchParams.set('category', params.category)
    if (params?.search) searchParams.set('search', params.search)
    return fetchApi<ApiResponse<PaginatedResponse<MedicalFile>>>(
      `/patient/files?${searchParams.toString()}`
    )
  },

  uploadFile: (formData: FormData) =>
    fetchApi<ApiResponse<MedicalFile>>('/patient/files', {
      method: 'POST',
      headers: {}, // Let browser set Content-Type with boundary
      body: formData,
    }),

  deleteFile: (fileId: string) =>
    fetchApi<ApiResponse<void>>(`/patient/files/${fileId}`, {
      method: 'DELETE',
    }),

  getFile: (fileId: string) =>
    fetchApi<ApiResponse<MedicalFile>>(`/patient/files/${fileId}`),

  getAccessRequests: (status?: string) => {
    const params = status ? `?status=${status}` : ''
    return fetchApi<ApiResponse<AccessRequest[]>>(
      `/patient/access-requests${params}`
    )
  },

  respondToAccessRequest: (
    requestId: string,
    action: 'approve' | 'reject',
    data?: { approvedFiles?: string[]; rejectionReason?: string }
  ) =>
    fetchApi<ApiResponse<AccessRequest>>(
      `/patient/access-requests/${requestId}/respond`,
      {
        method: 'POST',
        body: JSON.stringify({ action, ...data }),
      }
    ),

  sendOTPForAccess: (requestId: string) =>
    fetchApi<ApiResponse<void>>(
      `/patient/access-requests/${requestId}/send-otp`,
      {
        method: 'POST',
      }
    ),

  verifyAccessOTP: (requestId: string, code: string) =>
    fetchApi<ApiResponse<AccessRequest>>(
      `/patient/access-requests/${requestId}/verify-otp`,
      {
        method: 'POST',
        body: JSON.stringify({ code }),
      }
    ),

  getNotifications: (unreadOnly = false) => {
    const params = unreadOnly ? '?unread=true' : ''
    return fetchApi<ApiResponse<Notification[]>>(
      `/patient/notifications${params}`
    )
  },

  markNotificationRead: (notificationId: string) =>
    fetchApi<ApiResponse<void>>(
      `/patient/notifications/${notificationId}/read`,
      {
        method: 'PATCH',
      }
    ),

  getNFCInfo: () =>
    fetchApi<ApiResponse<{ nfcCardId: string; isActive: boolean }>>(
      '/patient/nfc'
    ),

  activateNFC: () =>
    fetchApi<ApiResponse<void>>('/patient/nfc/activate', {
      method: 'POST',
    }),

  deactivateNFC: () =>
    fetchApi<ApiResponse<void>>('/patient/nfc/deactivate', {
      method: 'POST',
    }),
}

// Doctor API
export const doctorApi = {
  getProfile: () => fetchApi<ApiResponse<DoctorProfile>>('/doctor/profile'),

  updateProfile: (data: Partial<DoctorProfile>) =>
    fetchApi<ApiResponse<DoctorProfile>>('/doctor/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  requestAccess: (data: {
    patientNfcId: string
    requestedFiles: string[] // file IDs or ['all']
    reason: string
  }) =>
    fetchApi<ApiResponse<AccessRequest>>('/doctor/access-requests', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getAccessRequests: (status?: string) => {
    const params = status ? `?status=${status}` : ''
    return fetchApi<ApiResponse<AccessRequest[]>>(
      `/doctor/access-requests${params}`
    )
  },

  getApprovedFiles: (requestId: string) =>
    fetchApi<ApiResponse<MedicalFile[]>>(
      `/doctor/access-requests/${requestId}/files`
    ),

  revokeAccess: (requestId: string) =>
    fetchApi<ApiResponse<void>>(
      `/doctor/access-requests/${requestId}/revoke`,
      {
        method: 'POST',
      }
    ),

  scanNFC: (nfcCardId: string, location?: string) =>
    fetchApi<ApiResponse<{ accessRequest: AccessRequest; scanEvent: NFCScanEvent }>>(
      '/doctor/nfc/scan',
      {
        method: 'POST',
        body: JSON.stringify({ nfcCardId, location }),
      }
    ),

  getScanHistory: () =>
    fetchApi<ApiResponse<NFCScanEvent[]>>('/doctor/nfc/history'),

  getNotifications: (unreadOnly = false) => {
    const params = unreadOnly ? '?unread=true' : ''
    return fetchApi<ApiResponse<Notification[]>>(
      `/doctor/notifications${params}`
    )
  },

  markNotificationRead: (notificationId: string) =>
    fetchApi<ApiResponse<void>>(
      `/doctor/notifications/${notificationId}/read`,
      {
        method: 'PATCH',
      }
    ),

  // Diagnostic API
  getBodyParts: () =>
    fetchApi<ApiResponse<BodyPart[]>>('/doctor/diagnostic/body-parts'),

  getDiagnosticReports: (params?: {
    patientId?: string
    bodySystem?: string
    bodyPartId?: string
    status?: string
  }) => {
    const searchParams = new URLSearchParams()
    if (params?.patientId) searchParams.set('patientId', params.patientId)
    if (params?.bodySystem) searchParams.set('bodySystem', params.bodySystem)
    if (params?.bodyPartId) searchParams.set('bodyPartId', params.bodyPartId)
    if (params?.status) searchParams.set('status', params.status)
    return fetchApi<ApiResponse<PaginatedResponse<DiagnosticReport>>>(
      `/doctor/diagnostic/reports?${searchParams.toString()}`
    )
  },

  getDiagnosticReport: (reportId: string) =>
    fetchApi<ApiResponse<DiagnosticReport>>(`/doctor/diagnostic/reports/${reportId}`),

  createDiagnosticReport: (data: Partial<DiagnosticReport>) =>
    fetchApi<ApiResponse<DiagnosticReport>>('/doctor/diagnostic/reports', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateDiagnosticReport: (reportId: string, data: Partial<DiagnosticReport>) =>
    fetchApi<ApiResponse<DiagnosticReport>>(`/doctor/diagnostic/reports/${reportId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // Emergency API
  getEmergencyReasons: () =>
    fetchApi<ApiResponse<EmergencyReason[]>>('/doctor/emergency/reasons'),

  requestEmergencyAccess: (data: {
    patientId: string
    reason: string
    justification: string
    accessLevel?: 'full' | 'summary' | 'critical_only'
  }) =>
    fetchApi<ApiResponse<EmergencyAccessRequest>>('/doctor/emergency/request', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getEmergencyRequests: () =>
    fetchApi<ApiResponse<EmergencyAccessRequest[]>>('/doctor/emergency/requests'),

  getEmergencyRequest: (requestId: string) =>
    fetchApi<ApiResponse<EmergencyAccessRequest>>(`/doctor/emergency/requests/${requestId}`),

  revokeEmergencyAccess: (requestId: string) =>
    fetchApi<ApiResponse<EmergencyAccessRequest>>(
      `/doctor/emergency/requests/${requestId}/revoke`,
      { method: 'POST' }
    ),

  getEmergencyFiles: (requestId: string) =>
    fetchApi<ApiResponse<DiagnosticReport[]>>(
      `/doctor/emergency/requests/${requestId}/files`
    ),
}

// Admin API
export const adminApi = {
  getStats: () =>
    fetchApi<ApiResponse<SystemStats>>('/admin/stats'),

  getUsers: (params?: { page?: number; limit?: number; role?: string }) => {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.set('page', params.page.toString())
    if (params?.limit) searchParams.set('limit', params.limit.toString())
    if (params?.role) searchParams.set('role', params.role)
    return fetchApi<ApiResponse<PaginatedResponse<User>>>(
      `/admin/users?${searchParams.toString()}`
    )
  },

  getUser: (userId: string) =>
    fetchApi<ApiResponse<User>>(`/admin/users/${userId}`),

  updateUser: (userId: string, data: Partial<User>) =>
    fetchApi<ApiResponse<User>>(`/admin/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteUser: (userId: string) =>
    fetchApi<ApiResponse<void>>(`/admin/users/${userId}`, {
      method: 'DELETE',
    }),

  // Screening API
  getScreeningQueue: (params?: { page?: number; limit?: number; status?: string }) => {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.set('page', params.page.toString())
    if (params?.limit) searchParams.set('limit', params.limit.toString())
    if (params?.status) searchParams.set('status', params.status)
    return fetchApi<ApiResponse<PaginatedResponse<ScreeningRequest>>>(
      `/admin/screening?${searchParams.toString()}`
    )
  },

  getScreeningRequest: (requestId: string) =>
    fetchApi<ApiResponse<ScreeningRequest>>(`/admin/screening/${requestId}`),

  reviewScreeningRequest: (requestId: string, data: {
    action: 'approve' | 'reject' | 'request_info'
    notes?: string
    rejectionReason?: string
  }) =>
    fetchApi<ApiResponse<ScreeningRequest>>(`/admin/screening/${requestId}/review`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getAuditLogs: (params?: {
    page?: number
    limit?: number
    userId?: string
    action?: string
    severity?: string
  }) => {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.set('page', params.page.toString())
    if (params?.limit) searchParams.set('limit', params.limit.toString())
    if (params?.userId) searchParams.set('userId', params.userId)
    if (params?.action) searchParams.set('action', params.action)
    if (params?.severity) searchParams.set('severity', params.severity)
    return fetchApi<ApiResponse<PaginatedResponse<AuditLogEntry>>>(
      `/admin/audit-logs?${searchParams.toString()}`
    )
  },
}

// Auth - CAPTCHA & Screening
export const authScreeningApi = {
  getCaptcha: () =>
    fetchApi<ApiResponse<CaptchaChallenge>>('/auth/captcha'),

  verifyCaptcha: (captchaId: string, answer: string) =>
    fetchApi<ApiResponse<{ valid: boolean }>>('/auth/captcha/verify', {
      method: 'POST',
      body: JSON.stringify({ captchaId, answer }),
    }),

  submitScreening: (data: {
    name: string
    email: string
    password: string
    phone: string
    dateOfBirth: string
    governmentId: {
      type: 'aadhaar' | 'passport' | 'drivers_license' | 'national_id'
      number: string
      documentUrl: string
    }
    selfieUrl: string
    captchaId: string
    captchaAnswer: string
  }) =>
    fetchApi<ApiResponse<{ screeningId: string; status: string; message: string }>>(
      '/auth/screening/submit',
      { method: 'POST', body: JSON.stringify(data) }
    ),
}

export { ApiError }