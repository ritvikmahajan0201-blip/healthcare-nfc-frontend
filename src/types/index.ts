export interface User {
  id: string
  email: string
  name: string
  role: 'patient' | 'doctor' | 'admin'
  phone?: string
  mfaEnabled?: boolean
  nfcCardId?: string
  avatar?: string
  status?: 'active' | 'suspended' | 'pending_verification'
  // doctors only
  licenseNumber?: string | null
  hospital?: string | null
  specialization?: string | null
  // patients only: health details they choose to share
  profile?: PatientHealthProfile
  createdAt: string
  updatedAt: string
}

export interface PatientHealthProfile {
  dateOfBirth?: string | null
  bloodType?: string | null
  allergies?: string[]
  medicalConditions?: string[]
  medications?: string[]
  emergencyContact?: { name: string; phone: string; relationship: string }
}

export interface ProfileUpdate {
  name?: string
  phone?: string
  specialization?: string
  hospital?: string
  profile?: PatientHealthProfile
}

export interface PatientProfile extends User {
  role: 'patient'
  dateOfBirth: string
  bloodType: string
  allergies: string[]
  emergencyContact: {
    name: string
    phone: string
    relationship: string
  }
  medicalConditions: string[]
  medications: string[]
}

export interface DoctorProfile extends User {
  role: 'doctor'
  licenseNumber: string
  specialization: string
  hospital: string
  department: string
  verified: boolean
}

export interface MedicalFile {
  id: string
  patientId: string
  name: string
  originalName: string
  type: FileType
  category: FileCategory
  size: number
  mimeType: string
  url: string
  thumbnailUrl?: string
  uploadedAt: string
  uploadedBy: string
  description?: string
  tags: string[]
  isEncrypted: boolean
  encryptionKey?: string
  status?: 'uploaded' | 'processing' | 'error'
  bodyParts?: string[]
  source?: 'upload' | 'nfc_tap'
}

export type FileType = 'pdf' | 'image' | 'document' | 'spreadsheet' | 'other'
export type FileCategory = 'lab_results' | 'imaging' | 'prescriptions' | 'discharge_summary' | 'insurance' | 'vaccination' | 'other'

export interface AccessRequest {
  id: string
  patientId: string
  doctorId: string
  doctorName: string
  doctorSpecialization: string
  hospital: string
  requestedFiles: string[] // file IDs or 'all'
  status: AccessRequestStatus
  requestedAt: string
  respondedAt?: string
  expiresAt: string
  otpCode?: string
  otpExpiresAt?: string
  approvedFiles?: string[]
  rejectionReason?: string
  /** diagnostic = specific body parts; emergency = full body */
  purpose?: AccessPurpose
  /** body part ids, or ['full_body'] for emergency */
  bodyParts?: string[]
  reason?: string
  emergencyReason?: EmergencyReason
  patientName?: string
  /** when approved access ends */
  accessExpiresAt?: string
  revokedAt?: string
}

export type AccessPurpose = 'diagnostic' | 'emergency'

export interface ScopedReport {
  requestId: string
  purpose: AccessPurpose
  patientName: string
  accessExpiresAt: string
  generatedAt: string
  totalFiles: number
  sections: { bodyPart: BodyPart; files: MedicalFile[] }[]
}

export interface NFCCardInfo {
  nfcCardId: string
  isActive: boolean
  lastTappedAt: string | null
  holderName: string
  createdAt: string
}

// ==================== MFA ====================

/** Login either completes, or asks for a second factor */
export type LoginResult =
  | { user: User; token: string }
  | { mfaRequired: true; mfaToken: string }
  | { mfaSetupRequired: true; mfaToken: string }

export interface MfaSetup {
  secret: string
  otpauthUrl: string
  issuer: string
  account: string
}

export interface MfaStatus {
  enabled: boolean
  required: boolean
  backupCodesRemaining: number
}

export type AccessRequestStatus = 'pending' | 'otp_sent' | 'approved' | 'rejected' | 'expired' | 'revoked'

export interface NFCScanEvent {
  id: string
  nfcCardId: string
  scannedBy: string // doctor ID
  scannedAt: string
  location?: string
  deviceInfo?: string
  accessRequestId?: string
  patientName?: string
  purpose?: AccessPurpose
}

export interface Notification {
  id: string
  userId: string
  type: NotificationType
  title: string
  message: string
  data?: Record<string, unknown>
  read: boolean
  createdAt: string
}

export type NotificationType = 'access_request' | 'access_approved' | 'access_rejected' | 'file_uploaded' | 'otp_sent' | 'nfc_scan' | 'system'

export interface AuditLog {
  id: string
  userId: string
  action: string
  resource: string
  resourceId: string
  details: Record<string, unknown>
  ipAddress: string
  userAgent: string
  createdAt: string
}

export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface UploadProgress {
  fileId: string
  fileName: string
  progress: number
  status: 'pending' | 'uploading' | 'completed' | 'error'
  error?: string
}

export interface OTPVerification {
  requestId: string
  code: string
  purpose: 'access_approval' | 'login' | 'nfc_scan'
}

// ==================== DIAGNOSTIC & EMERGENCY ====================

export interface BodyPart {
  id: string
  name: string
  category: BodySystem
  icon: string
  description: string
}

export type BodySystem =
  | 'cardiovascular'
  | 'neurological'
  | 'respiratory'
  | 'digestive'
  | 'musculoskeletal'
  | 'endocrine'
  | 'renal'
  | 'reproductive'
  | 'integumentary'
  | 'lymphatic'
  | 'immune'

export interface DiagnosticReport {
  id: string
  patientId: string
  fileId: string
  bodyPartId: string
  bodySystem: BodySystem
  title: string
  findings: string
  impression: string
  recommendations: string[]
  severity: 'normal' | 'mild' | 'moderate' | 'severe' | 'critical'
  status: 'preliminary' | 'final' | 'amended' | 'corrected'
  diagnosedAt: string
  diagnosedBy: string // doctor ID
  verifiedBy?: string
  verifiedAt?: string
  images?: DiagnosticImage[]
  measurements?: DiagnosticMeasurement[]
  tags: string[]
  aiAnalysis?: AIAnalysisResult
}

export interface DiagnosticImage {
  id: string
  url: string
  thumbnailUrl: string
  type: 'xray' | 'mri' | 'ct' | 'ultrasound' | 'ecg' | 'photo' | 'other'
  bodyPart: string
  view: string // e.g., 'AP', 'Lateral', 'Axial'
  annotations?: ImageAnnotation[]
}

export interface ImageAnnotation {
  id: string
  type: 'arrow' | 'circle' | 'rectangle' | 'text' | 'measurement'
  coordinates: { x: number; y: number; width?: number; height?: number }
  label: string
  color: string
  createdBy: string
  createdAt: string
}

export interface DiagnosticMeasurement {
  name: string
  value: number
  unit: string
  referenceRange: { min: number; max: number }
  status: 'normal' | 'low' | 'high' | 'critical'
}

export interface AIAnalysisResult {
  modelVersion: string
  analyzedAt: string
  findings: AIFinding[]
  confidence: number
  flaggedForReview: boolean
}

export interface AIFinding {
  condition: string
  probability: number
  severity: 'low' | 'medium' | 'high'
  description: string
  recommendedAction: string
}

export interface EmergencyAccessRequest {
  id: string
  patientId: string
  doctorId: string
  doctorName: string
  hospital: string
  department: string
  reason: EmergencyReason
  justification: string
  requestedAt: string
  approvedAt?: string
  approvedBy?: string // admin/supervisor ID
  expiresAt: string
  status: EmergencyAccessStatus
  accessLevel: 'full' | 'summary' | 'critical_only'
  auditTrail: EmergencyAuditEntry[]
  patientNotified: boolean
  patientConsent?: 'granted' | 'denied' | 'unreachable'
}

export type EmergencyReason =
  | 'cardiac_arrest'
  | 'stroke'
  | 'trauma'
  | 'sepsis'
  | 'respiratory_failure'
  | 'anaphylaxis'
  | 'poisoning'
  | 'unconscious_unknown'
  | 'other_life_threatening'

export type EmergencyAccessStatus =
  | 'requested'
  | 'approved'
  | 'active'
  | 'expired'
  | 'revoked'
  | 'denied'

export interface EmergencyAuditEntry {
  id: string
  action: string
  performedBy: string
  performedAt: string
  details: Record<string, unknown>
  ipAddress: string
}

// ==================== ADMIN & SCREENING ====================

export interface AdminUser {
  id: string
  email: string
  name: string
  role: 'admin' | 'super_admin'
  permissions: AdminPermission[]
  lastLogin: string
  createdAt: string
}

export type AdminPermission =
  | 'manage_users'
  | 'manage_doctors'
  | 'manage_patients'
  | 'view_audit_logs'
  | 'manage_screening'
  | 'system_settings'
  | 'emergency_override'

export interface ScreeningDocumentMeta {
  mimeType: string
  size: number
  sha256: string
}

export interface ScreeningRequest {
  id: string
  userId: string
  email: string
  name: string
  phone: string
  dateOfBirth: string
  governmentId: {
    type: GovernmentIdType
    number: string // masked, last 4 only
    verified: boolean
    checks: string[] // e.g. format, verhoeff_checksum, duplicate_check
  }
  documents: { idDocument: ScreeningDocumentMeta; selfie: ScreeningDocumentMeta }
  documentsViewedBy: Record<string, { idDocument?: string; selfie?: string }>
  livenessCheck: {
    passed: boolean
    method: 'manual_review'
    checkedAt: string | null
    checkedBy?: string
  }
  emailVerified: boolean
  phoneVerified: boolean
  captchaPassed: boolean
  riskSignals: string[]
  riskScore: number // 0-100
  status: ScreeningStatus
  submittedAt: string
  reviewedAt?: string
  reviewedBy?: string
  reviewNotes?: string
  rejectionReason?: string
}

export type GovernmentIdType = 'aadhaar' | 'passport' | 'drivers_license' | 'national_id'

export type ScreeningStatus =
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'requires_additional_info'
  | 'flagged_suspicious'

export interface SystemStats {
  totalPatients: number
  totalDoctors: number
  totalAdmins: number
  pendingScreening: number
  pendingDoctors?: number
  activeEmergencyAccess: number
  totalFiles: number
  totalAccessRequests: number
  scansLast24h: number
  systemHealth: 'healthy' | 'degraded' | 'critical'
}

export interface AuditLogEntry {
  id: string
  userId: string
  userRole: string
  action: string
  resource: string
  resourceId: string
  details: Record<string, unknown>
  ipAddress: string
  userAgent: string
  severity: 'info' | 'warning' | 'critical'
  createdAt: string
}

export interface CaptchaChallenge {
  id: string
  type: 'image' | 'audio' | 'math' | 'slider'
  challenge: string // base64 image or question
  answer: string
  expiresAt: string
}
export interface AccessLogEntry {
  id: string
  at: string
  doctorName: string
  hospital: string | null
  action: string
  label: string
  fileName: string | null
  critical: boolean
}

// Vital signs read from a patient's uploaded reports
export type VitalType =
  | 'bloodPressure'
  | 'heartRate'
  | 'spo2'
  | 'temperature'
  | 'bloodSugar'
  | 'cholesterol'
  | 'hemoglobin'
  | 'weight'
  | 'height'

/** A value the server found in a report, not yet saved */
export interface ExtractedVital {
  type: VitalType
  value: number
  /** diastolic, for blood pressure */
  value2?: number
  unit: string
}

export interface VitalReading extends ExtractedVital {
  id: string
  measuredAt: string
  fileId: string
  fileName: string | null
}

export interface ReportAnalysis {
  /** false for images and scanned PDFs with no text */
  readable: boolean
  vitals: ExtractedVital[]
}
