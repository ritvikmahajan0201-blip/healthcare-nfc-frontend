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
        {/* Google sends users back here after sign-in; the login page finishes it */}
        <Route path="/google-callback" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/screening" element={<ScreeningPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />

        {/* Patient & Doctor Routes */}
        <Route element={<ProtectedRoute allowedRoles={['patient', 'doctor']}><Layout /></ProtectedRoute>}>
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
        </Route>

        {/* Admin Routes - Separate protection */}
        <Route element={<ProtectedRoute allowedRoles={['admin']}><Layout /></ProtectedRoute>}>
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/screening" element={<AdminScreening />} />
          <Route path="/admin/audit-logs" element={<AdminAuditLogs />} />
        </Route>

        {/* Security settings: every signed-in role */}
        <Route element={<ProtectedRoute allowedRoles={['patient', 'doctor', 'admin']}><Layout /></ProtectedRoute>}>
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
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
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage'
import { SettingsPage } from './pages/Settings'
import { ProfilePage } from './pages/Profile'

export default App