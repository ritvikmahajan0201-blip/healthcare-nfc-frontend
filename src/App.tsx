import { Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { LoginPage } from './pages/auth/LoginPage'
import { RegisterPage } from './pages/auth/RegisterPage'
import { PatientDashboard } from './pages/patient/Dashboard'
import { PatientFiles } from './pages/patient/Files'
import { PatientAccessRequests } from './pages/patient/AccessRequests'
import { PatientNFC } from './pages/patient/NFC'
import { DoctorDashboard } from './pages/doctor/Dashboard'
import { DoctorScan } from './pages/doctor/Scan'
import { DoctorAccessRequests } from './pages/doctor/AccessRequests'
import { DoctorHistory } from './pages/doctor/History'
import { DoctorDiagnostic } from './pages/doctor/Diagnostic'
import { DoctorEmergency } from './pages/doctor/Emergency'
import { AdminDashboard } from './pages/admin/Dashboard'
import { AdminUsers } from './pages/admin/Users'
import { AdminScreening } from './pages/admin/Screening'
import { AdminAuditLogs } from './pages/admin/AuditLogs'
import { Layout } from './components/layout/Layout'

function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/screening" element={<ScreeningPage />} />

        <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          {/* Patient Routes */}
          <Route path="/dashboard" element={<PatientDashboard />} />
          <Route path="/files" element={<PatientFiles />} />
          <Route path="/access-requests" element={<PatientAccessRequests />} />
          <Route path="/nfc" element={<PatientNFC />} />

          {/* Doctor Routes */}
          <Route path="/doctor/dashboard" element={<DoctorDashboard />} />
          <Route path="/doctor/scan" element={<DoctorScan />} />
          <Route path="/doctor/access-requests" element={<DoctorAccessRequests />} />
          <Route path="/doctor/history" element={<DoctorHistory />} />
          <Route path="/doctor/diagnostic" element={<DoctorDiagnostic />} />
          <Route path="/doctor/emergency" element={<DoctorEmergency />} />

          {/* Admin Routes */}
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/screening" element={<AdminScreening />} />
          <Route path="/admin/audit-logs" element={<AdminAuditLogs />} />
        </Route>

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      <Toaster />
    </div>
  )
}

// Lazy load ScreeningPage to avoid circular imports
import { ScreeningPage } from './pages/auth/ScreeningPage'

export default App