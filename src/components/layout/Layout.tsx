import { Outlet } from 'react-router-dom'
import { Header } from './Header'
import { DoctorShell } from './DoctorShell'
import { PatientShell } from './PatientShell'
import { useAuthStore } from '../../stores/authStore'

/** Role-aware app shell: doctors and patients get their themed shells; admins keep the header layout */
export function Layout() {
  const role = useAuthStore((s) => s.user?.role)
  if (role === 'doctor') return <DoctorShell />
  if (role === 'patient') return <PatientShell />
  return <AdminLayout />
}

function AdminLayout() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="container-main py-8" id="main-content" role="main">
        <Outlet />
      </main>
      <footer className="border-t border-gray-100 bg-white">
        <div className="container-main py-6">
          <p className="text-center text-sm text-gray-500">
            © {new Date().getFullYear()} HealthNFC. Secure healthcare data access via NFC technology.
          </p>
        </div>
      </footer>
    </div>
  )
}
