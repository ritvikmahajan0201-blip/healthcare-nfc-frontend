import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { LayoutGrid, HeartPulse, BarChart3, MailCheck, PieChart, Bell, Settings, Menu, X, LogOut } from 'lucide-react'
import { cn, getInitials } from '../../lib/utils'
import { useAuthStore } from '../../stores/authStore'
import { SignOutDialog } from './SignOutDialog'

// Design labels mapped onto the existing doctor routes
const nav = [
  { name: 'Dashboard', href: '/doctor/dashboard', icon: LayoutGrid, match: ['/doctor/dashboard'] },
  { name: 'Health', href: '/doctor/scan', icon: HeartPulse, match: ['/doctor/scan'] },
  { name: 'Statistics', href: '/doctor/history', icon: BarChart3, match: ['/doctor/history'] },
  { name: 'Notifications', href: '/doctor/access-requests', icon: MailCheck, match: ['/doctor/access-requests'] },
  { name: 'Analytics', href: '/doctor/diagnostic', icon: PieChart, match: ['/doctor/diagnostic', '/doctor/emergency'] },
]

function Logo() {
  return (
    <Link to="/doctor/dashboard" className="relative inline-flex items-center h-10" aria-label="Health. home">
      <span className="absolute left-0 w-9 h-9 rounded-full bg-doc-accent" aria-hidden="true" />
      <span className="relative pl-4 text-2xl font-bold text-white tracking-tight">Health.</span>
    </Link>
  )
}

function SidebarContent({ onNavigate, onSignOut }: { onNavigate?: () => void; onSignOut: () => void }) {
  const { pathname } = useLocation()
  return (
    <div className="flex flex-col h-full px-6 py-8">
      <Logo />
      <nav className="mt-12 flex flex-col gap-1" aria-label="Doctor navigation">
        {nav.map((item) => {
          const active = item.match.some((m) => pathname.startsWith(m))
          return (
            <NavLink
              key={item.name}
              to={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-4 rounded-xl px-3 py-3 text-sm font-medium transition-colors',
                active ? 'text-white bg-white/[0.04]' : 'text-doc-muted hover:text-doc-text'
              )}
            >
              <item.icon className={cn('w-5 h-5', active && 'text-doc-accent')} aria-hidden="true" />
              {item.name}
            </NavLink>
          )
        })}
      </nav>

      <div className="mt-auto pt-8 space-y-6">
        <button
          type="button"
          onClick={onSignOut}
          className="flex items-center gap-4 w-full rounded-xl px-3 py-3 text-sm font-medium text-doc-muted hover:text-red-400 transition-colors"
        >
          <LogOut className="w-5 h-5" aria-hidden="true" /> Sign out
        </button>
        <div className="text-center">
          <p className="text-[11px] text-doc-muted">Powered by</p>
          <p className="text-lg font-bold text-white leading-tight">Health<span className="text-doc-accent">.</span></p>
          <p className="text-[11px] text-doc-muted">Healthcare</p>
        </div>
        <p className="text-center text-[10px] text-doc-muted/70">© {new Date().getFullYear()} HealthNFC</p>
      </div>
    </div>
  )
}

export function DoctorShell() {
  const { user } = useAuthStore()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [signOutOpen, setSignOutOpen] = useState(false)
  const regNo = user?.licenseNumber || user?.id.slice(-8).toUpperCase() || '—'

  return (
    <div className="min-h-screen bg-doc-bg font-doc text-doc-text p-0 lg:p-6">
      <div className="flex min-h-screen lg:min-h-[calc(100vh-3rem)] bg-doc-bg lg:rounded-shell lg:border lg:border-doc-border overflow-hidden">
        {/* Sidebar: fixed column from lg, drawer below */}
        <aside className="hidden lg:block w-[230px] flex-shrink-0 bg-doc-surface">
          <SidebarContent onSignOut={() => setSignOutOpen(true)} />
        </aside>

        <AnimatePresence>
          {drawerOpen && (
            <>
              <motion.div
                className="fixed inset-0 z-40 bg-black/60 lg:hidden"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onClick={() => setDrawerOpen(false)}
                aria-hidden="true"
              />
              <motion.aside
                className="fixed inset-y-0 left-0 z-50 w-[260px] bg-doc-surface lg:hidden"
                initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
                transition={{ type: 'tween', duration: 0.25 }}
                role="dialog" aria-modal="true" aria-label="Navigation"
              >
                <button type="button" onClick={() => setDrawerOpen(false)} className="absolute top-8 right-4 text-doc-muted hover:text-white" aria-label="Close menu">
                  <X className="w-5 h-5" />
                </button>
                <SidebarContent onNavigate={() => setDrawerOpen(false)} onSignOut={() => { setDrawerOpen(false); setSignOutOpen(true) }} />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <div className="flex-1 min-w-0 flex flex-col">
          <header className="flex items-center gap-3 px-4 sm:px-8 py-5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden w-10 h-10 rounded-xl bg-doc-control flex items-center justify-center text-doc-text"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="lg:hidden"><Logo /></div>

            <div className="ml-auto flex items-center gap-3">
              <Link to="/doctor/access-requests" className="w-10 h-10 rounded-xl bg-doc-control flex items-center justify-center hover:brightness-125 transition" aria-label="Notifications">
                <Bell className="w-5 h-5 text-doc-warn" />
              </Link>
              <Link to="/settings" className="w-10 h-10 rounded-xl bg-doc-control flex items-center justify-center hover:brightness-125 transition" aria-label="Settings">
                <Settings className="w-5 h-5 text-sky-400" />
              </Link>
              <Link to="/profile" className="flex items-center gap-3 pl-2" aria-label="Your profile">
                <div className="hidden sm:block text-right">
                  <p className="text-sm font-bold text-white leading-tight">{user?.name}</p>
                  <p className="text-xs text-doc-muted">Rg. No. {regNo}</p>
                </div>
                {user?.avatar
                  ? <img src={user.avatar} alt="" className="w-11 h-11 rounded-lg object-cover" />
                  : <span className="w-11 h-11 rounded-lg bg-doc-accent text-doc-bg font-bold flex items-center justify-center" aria-hidden="true">{getInitials(user?.name ?? '?')}</span>}
              </Link>
            </div>
          </header>

          <main id="main-content" className="flex-1 px-4 sm:px-8 pb-8">
            <Outlet />
          </main>
        </div>
      </div>

      <SignOutDialog isOpen={signOutOpen} onClose={() => setSignOutOpen(false)} />
    </div>
  )
}
