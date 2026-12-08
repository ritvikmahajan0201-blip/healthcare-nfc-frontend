import { Outlet } from 'react-router-dom'
import { Header } from './Header'

export function Layout() {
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