import { createContext, useContext, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Home, Activity, CalendarDays, MessageSquare, Settings, LogOut, Menu, X } from 'lucide-react'
import { cn } from '../../lib/utils'
import { SignOutDialog } from './SignOutDialog'

// Design icons mapped onto the existing patient routes
const nav = [
  { name: 'Home', href: '/dashboard', icon: Home },
  { name: 'Activity (NFC card)', href: '/nfc', icon: Activity },
  { name: 'Files', href: '/files', icon: CalendarDays },
  { name: 'Access requests', href: '/access-requests', icon: MessageSquare },
  { name: 'Settings', href: '/settings', icon: Settings },
]

/** Three-petal clover mark */
export function CloverLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <g fill="#4F46E5">
        <circle cx="20" cy="12" r="8" />
        <circle cx="12.5" cy="25" r="8" />
        <circle cx="27.5" cy="25" r="8" />
      </g>
      <circle cx="20" cy="21" r="3.2" fill="#fff" />
    </svg>
  )
}

// ---- Right panel slot: pages portal content into the shell's right column ----
const RightPanelContext = createContext<HTMLElement | null>(null)

/** Renders its children in the shell's right panel (stacked under the content below xl) */
export function PatientRightPanel({ children }: { children: React.ReactNode }) {
  const target = useContext(RightPanelContext)
  return target ? createPortal(children, target) : null
}

function Rail({ onNavigate, onSignOut, labels }: { onNavigate?: () => void; onSignOut: () => void; labels?: boolean }) {
  const { pathname } = useLocation()
  return (
    <div className="flex flex-col items-center h-full py-8 gap-10">
      <Link to="/dashboard" aria-label="Home"><CloverLogo className="w-10 h-10" /></Link>
      <nav className={cn('flex flex-col gap-4', labels ? 'items-stretch w-full px-4' : 'items-center')} aria-label="Patient navigation">
        {nav.map((item) => {
          const active = pathname.startsWith(item.href)
          return (
            <NavLink
              key={item.href}
              to={item.href}
              onClick={onNavigate}
              title={item.name}
              aria-label={labels ? undefined : item.name}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-2xl transition-colors',
                labels ? 'h-12 px-3' : 'w-12 h-12 justify-center',
                active ? 'bg-pat-primary text-white shadow-soft' : 'text-[#8B8BA3] hover:text-pat-primary hover:bg-pat-primarySoft'
              )}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
              {labels && <span className={cn('text-sm font-semibold', !active && 'text-pat-text')}>{item.name}</span>}
            </NavLink>
          )
        })}
      </nav>
      <button
        type="button"
        onClick={onSignOut}
        title="Sign out"
        aria-label="Sign out"
        className={cn('mt-auto flex items-center gap-3 rounded-2xl text-[#8B8BA3] hover:text-pat-orange hover:bg-orange-50 transition-colors', labels ? 'h-12 px-7 w-full' : 'w-12 h-12 justify-center')}
      >
        <LogOut className="w-5 h-5" aria-hidden="true" />
        {labels && <span className="text-sm font-semibold text-pat-text">Sign out</span>}
      </button>
    </div>
  )
}

export function PatientShell() {
  const [panelEl, setPanelEl] = useState<HTMLElement | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [signOutOpen, setSignOutOpen] = useState(false)

  return (
    <div className="theme-pat min-h-screen bg-pat-bg font-pat text-pat-text p-0 lg:p-6">
      <div className="flex min-h-screen lg:min-h-[calc(100vh-3rem)] bg-pat-surface lg:rounded-shell shadow-soft overflow-hidden">
        {/* Icon rail from lg; drawer with labels below */}
        <aside className="hidden lg:block w-[100px] flex-shrink-0 bg-pat-surface border-r border-pat-border">
          <Rail onSignOut={() => setSignOutOpen(true)} />
        </aside>

        <AnimatePresence>
          {drawerOpen && (
            <>
              <motion.div
                className="fixed inset-0 z-40 bg-pat-text/40 lg:hidden"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onClick={() => setDrawerOpen(false)}
                aria-hidden="true"
              />
              <motion.aside
                className="fixed inset-y-0 left-0 z-50 w-[250px] bg-pat-surface lg:hidden"
                initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
                transition={{ type: 'tween', duration: 0.25 }}
                role="dialog" aria-modal="true" aria-label="Navigation"
              >
                <button type="button" onClick={() => setDrawerOpen(false)} className="absolute top-4 right-4 text-pat-muted hover:text-pat-text" aria-label="Close menu">
                  <X className="w-5 h-5" />
                </button>
                <Rail labels onNavigate={() => setDrawerOpen(false)} onSignOut={() => { setDrawerOpen(false); setSignOutOpen(true) }} />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <div className="flex-1 min-w-0 flex flex-col bg-pat-bg">
          {/* Mobile top bar */}
          <div className="lg:hidden flex items-center gap-3 px-4 py-3 bg-pat-surface border-b border-pat-border">
            <button type="button" onClick={() => setDrawerOpen(true)} className="w-10 h-10 rounded-xl bg-pat-primarySoft text-pat-primary flex items-center justify-center" aria-label="Open menu">
              <Menu className="w-5 h-5" />
            </button>
            <CloverLogo className="w-8 h-8" />
          </div>

          <div className="flex-1 flex flex-col xl:flex-row min-w-0">
            <RightPanelContext.Provider value={panelEl}>
              <main id="main-content" className="flex-1 min-w-0 p-4 sm:p-8 lg:p-10">
                <Outlet />
              </main>
            </RightPanelContext.Provider>
            {/* Right panel slot: hidden when no page fills it */}
            <aside ref={setPanelEl} className="w-full xl:w-[340px] flex-shrink-0 bg-pat-surface p-6 xl:px-9 xl:py-8 empty:hidden" aria-label="Summary" />
          </div>
        </div>
      </div>

      <SignOutDialog isOpen={signOutOpen} onClose={() => setSignOutOpen(false)} />
    </div>
  )
}
