// Demo mode: shows the signed-in dashboards with sample data, no login or API.
// Only active in the Vite dev server with VITE_DEMO_MODE=true; stripped from production builds.
import type { User, MedicalFile, AccessRequest, NFCCardInfo, NFCScanEvent, SystemStats } from '../types'

export const DEMO_MODE = import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE === 'true'

const now = Date.now()
const ago = (h: number) => new Date(now - h * 3600_000).toISOString()
const ahead = (h: number) => new Date(now + h * 3600_000).toISOString()

export function demoUser(): User {
  const path = typeof window !== 'undefined' ? window.location.pathname : ''
  const role: User['role'] = path.startsWith('/admin') ? 'admin' : path.startsWith('/doctor') ? 'doctor' : 'patient'
  const names = { patient: 'Demo Patient', doctor: 'Dr. Demo Doctor', admin: 'Demo Admin' }
  return {
    id: `demo-${role}`,
    email: `${role}@demo.local`,
    name: names[role],
    role,
    nfcCardId: role === 'patient' ? 'NFC-7A3F-91C2-4E8B' : undefined,
    specialization: role === 'doctor' ? 'Cardiology' : null,
    hospital: role === 'doctor' ? 'City General Hospital' : null,
    status: 'active',
    createdAt: ago(24 * 90),
    updatedAt: ago(2),
  }
}

const file = (id: string, name: string, category: MedicalFile['category'], h: number, part: string): MedicalFile => ({
  id, patientId: 'demo-patient', name, originalName: name, type: 'pdf', category, size: 240_000,
  mimeType: 'application/pdf', url: '#', uploadedAt: ago(h), uploadedBy: 'demo-patient', tags: [],
  isEncrypted: true, status: 'uploaded', bodyParts: [part], source: 'upload',
})

const files: MedicalFile[] = [
  file('f1', 'Blood panel - Nov.pdf', 'lab_results', 30, 'blood'),
  file('f2', 'Chest X-ray.pdf', 'imaging', 24 * 12, 'chest'),
  file('f3', 'Prescription - Atorvastatin.pdf', 'prescriptions', 24 * 40, 'heart'),
  file('f4', 'Discharge summary.pdf', 'discharge_summary', 24 * 70, 'heart'),
]

const req = (id: string, status: AccessRequest['status'], h: number, doctorName: string, spec: string, purpose: AccessRequest['purpose']): AccessRequest => ({
  id, patientId: `p-${id}`, doctorId: 'demo-doctor', doctorName, doctorSpecialization: spec, hospital: 'City General Hospital',
  requestedFiles: ['all'], status, requestedAt: ago(h), respondedAt: status === 'approved' ? ago(h - 0.5) : undefined,
  expiresAt: ahead(24), accessExpiresAt: status === 'approved' ? ahead(6) : undefined, purpose,
  bodyParts: purpose === 'emergency' ? ['full_body'] : ['heart'], reason: 'Follow-up consultation',
  patientName: ['Aarav Sharma', 'Meera Iyer', 'Kabir Singh', 'Ananya Rao'][Number(id.slice(1)) % 4],
})

const requests: AccessRequest[] = [
  req('r1', 'pending', 1, 'Dr. Priya Nair', 'Cardiology', 'diagnostic'),
  req('r2', 'approved', 3, 'Dr. Rohan Mehta', 'Emergency Medicine', 'emergency'),
  req('r3', 'otp_sent', 5, 'Dr. Sana Khan', 'Radiology', 'diagnostic'),
  req('r4', 'rejected', 48, 'Dr. Vikram Das', 'Orthopedics', 'diagnostic'),
]

const card: NFCCardInfo = { nfcCardId: 'NFC-7A3F-91C2-4E8B', isActive: true, lastTappedAt: ago(3), holderName: 'Demo Patient', createdAt: ago(24 * 90) }

const scans: NFCScanEvent[] = [
  { id: 's1', nfcCardId: 'NFC-7A3F-91C2-4E8B', scannedBy: 'demo-doctor', scannedAt: ago(3), location: 'ER Bay 2', patientName: 'Meera Iyer', purpose: 'emergency' },
  { id: 's2', nfcCardId: 'NFC-22B1-0C9D-77AE', scannedBy: 'demo-doctor', scannedAt: ago(26), location: 'OPD 4', patientName: 'Aarav Sharma', purpose: 'diagnostic' },
]

const stats: SystemStats = {
  totalPatients: 1284, totalDoctors: 96, totalAdmins: 4, pendingScreening: 7, pendingDoctors: 3,
  activeEmergencyAccess: 2, totalFiles: 15230, totalAccessRequests: 4312, scansLast24h: 58, systemHealth: 'healthy',
}

/** Sample response for an API path, wrapped like the real API ({ success, data }). */
export function demoResponse(endpoint: string): unknown {
  const path = endpoint.split('?')[0]
  const data =
    path === '/patient/files' ? { data: files, total: files.length, page: 1, limit: 20, totalPages: 1 } :
    path === '/patient/access-requests' || path === '/doctor/access-requests' ? requests :
    path === '/patient/nfc' ? card :
    path === '/doctor/nfc/history' ? scans :
    path === '/admin/stats' ? stats :
    []
  return { success: true, data }
}
