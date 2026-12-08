import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import {
  Menu,
  X,
  Bell,
  LogOut,
  Settings,
  Shield,
  HelpCircle,
  ChevronDown,
  LayoutDashboard,
  FolderOpen,
  Key,
  Wifi,
  Mail,
  AlertTriangle,
  UserRound,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { Button } from '../ui/Button'
import { Avatar } from '../ui/Avatar'
import { DropdownItemComponent } from '../ui/Dropdown'
import { Badge } from '../ui/Badge'
import { useAuthStore } from '../../stores/authStore'
import { useAccessStore } from '../../stores/accessStore'
import { formatRelativeTime } from '../../lib/utils'

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'My Files', href: '/files', icon: FolderOpen },
  { name: 'Access Requests', href: '/access-requests', icon: Key },
  { name: 'NFC Card', href: '/nfc', icon: Wifi },
]

const doctorNavigation = [
  { name: 'Dashboard', href: '/doctor/dashboard', icon: LayoutDashboard },
  { name: 'Scan Card', href: '/doctor/scan', icon: Wifi },
  { name: 'Diagnostic', href: '/doctor/diagnostic', icon: Key },
  { name: 'Emergency', href: '/doctor/emergency', icon: AlertTriangle },
  { name: 'History', href: '/doctor/history', icon: HelpCircle },
]

const adminNavigation = [
  { name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
  { name: 'Users', href: '/admin/users', icon: Key },
  { name: 'Screening', href: '/admin/screening', icon: HelpCircle },
  { name: 'Audit Logs', href: '/admin/audit-logs', icon: FolderOpen },
]

export function Header() {
  const { user, logout } = useAuthStore()
  const { notifications, unreadCount, markNotificationRead, markAllNotificationsRead } = useAccessStore()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)

  const navItems = user?.role === 'admin' ? adminNavigation : user?.role === 'doctor' ? doctorNavigation : navigation

  const handleLogout = () => {
    logout()
    setUserMenuOpen(false)
    setShowLogoutConfirm(false)
  }

  const recentNotifications = notifications.slice(0, 5)

  return (
    <header className="page-header">
      <nav className="container-main" aria-label="Main navigation">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-8">
            <Link to={user?.role === 'admin' ? '/admin/dashboard' : user?.role === 'doctor' ? '/doctor/dashboard' : '/dashboard'} className="flex items-center gap-2" aria-label="Healthcare NFC Home">
              <div className="w-8 h-8 rounded-lg bg-medical-600 flex items-center justify-center">
                <Wifi className="w-5 h-5 text-white" />
              </div>
              <span className="font-display font-bold text-xl text-gray-900 hidden sm:block">
                HealthNFC
              </span>
            </Link>

            <div className="hidden lg:flex items-center gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.name}
                  to={item.href}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-medical-50 text-medical-700'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                    )
                  }
                >
                  <item.icon className="w-4 h-4" aria-hidden="true" />
                  {item.name}
                </NavLink>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setNotificationsOpen(true)}
              className="relative"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            >
              <Bell className="w-5 h-5 text-gray-600" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-xs font-medium flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Button>

            <div className="hidden sm:block w-px h-6 bg-gray-200" />

            {/* The shared Dropdown ignores custom triggers, so the user menu is a plain button + panel */}
            <Button
              variant="ghost"
              className="gap-2 px-3"
              onClick={() => setUserMenuOpen((o) => !o)}
              aria-label="User menu"
              aria-haspopup="menu"
              aria-expanded={userMenuOpen}
            >
              <Avatar src={user?.avatar} name={user?.name} size="sm" status={user ? 'online' : undefined} />
              <span className="hidden sm:block text-sm font-medium text-gray-700">{user?.name}</span>
              <ChevronDown className={cn('w-4 h-4 text-gray-400 hidden sm:block transition-transform', userMenuOpen && 'rotate-180')} />
            </Button>

            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </Button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden py-4 border-t border-gray-100 animate-slide-down">
            <div className="flex flex-col gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.name}
                  to={item.href}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium',
                      isActive
                        ? 'bg-medical-50 text-medical-700'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                    )
                  }
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <item.icon className="w-5 h-5" aria-hidden="true" />
                  {item.name}
                </NavLink>
              ))}
              <div className="border-t border-gray-100 my-2" />
              <NavLink to="/profile" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">
                <UserRound className="w-5 h-5" aria-hidden="true" /> My profile
              </NavLink>
              <button type="button" onClick={() => { setMobileMenuOpen(false); setShowLogoutConfirm(true) }} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 text-left">
                <LogOut className="w-5 h-5" aria-hidden="true" /> Sign out
              </button>
            </div>
          </div>
        )}
      </nav>

      <NotificationDropdown
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={recentNotifications}
        unreadCount={unreadCount}
        onMarkRead={markNotificationRead}
        onMarkAllRead={markAllNotificationsRead}
      />

      <UserDropdown
        isOpen={userMenuOpen}
        onClose={() => setUserMenuOpen(false)}
        user={user}
        onLogout={() => { setUserMenuOpen(false); setShowLogoutConfirm(true) }}
      />

      <ConfirmDialog
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={handleLogout}
        title="Sign Out"
        message="Are you sure you want to sign out of your account?"
        confirmText="Sign Out"
        variant="danger"
      />
    </header>
  )
}

interface NotificationDropdownProps {
  isOpen: boolean
  onClose: () => void
  notifications: Array<{
    id: string
    type: string
    title: string
    message: string
    read: boolean
    createdAt: string
  }>
  unreadCount: number
  onMarkRead: (id: string) => void
  onMarkAllRead: () => void
}

function NotificationDropdown({
  isOpen,
  onClose,
  notifications,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
}: NotificationDropdownProps) {
  if (!isOpen) return null

  return (
    <div className="fixed top-16 right-4 z-50 w-96 bg-white rounded-xl border border-gray-200 shadow-lg animate-slide-down" role="dialog" aria-label="Notifications">
      <div className="flex items-center justify-between p-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-gray-900">Notifications</h3>
          {unreadCount > 0 && (
            <Badge variant="medical" size="sm">{unreadCount}</Badge>
          )}
        </div>
        {unreadCount > 0 && (
          <Button variant="ghost" size="sm" onClick={onMarkAllRead}>
            Mark all read
          </Button>
        )}
      </div>
      <div className="max-h-96 overflow-y-auto">
        {notifications.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No notifications yet
          </div>
        ) : (
          notifications.map((notification) => (
            <button
              key={notification.id}
              onClick={() => {
                if (!notification.read) onMarkRead(notification.id)
                onClose()
              }}
              className={cn(
                'w-full p-4 text-left hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-0',
                !notification.read && 'bg-medical-50/50'
              )}
            >
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    'w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0',
                    notification.type === 'access_request' && 'bg-medical-100 text-medical-600',
                    notification.type === 'access_approved' && 'bg-primary-100 text-primary-600',
                    notification.type === 'access_rejected' && 'bg-red-100 text-red-600',
                    notification.type === 'otp_sent' && 'bg-alert-100 text-alert-600',
                  )}
                >
                  {notification.type === 'access_request' && <Mail className="w-4 h-4" />}
                  {notification.type === 'access_approved' && <Shield className="w-4 h-4" />}
                  {notification.type === 'access_rejected' && <X className="w-4 h-4" />}
                  {notification.type === 'otp_sent' && <Key className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={cn('text-sm font-medium', !notification.read ? 'text-gray-900' : 'text-gray-700')}>
                    {notification.title}
                  </p>
                  <p className="text-sm text-gray-500 mt-0.5 truncate">{notification.message}</p>
                  <p className="text-xs text-gray-400 mt-1">{formatRelativeTime(notification.createdAt)}</p>
                </div>
                {!notification.read && (
                  <div className="w-2 h-2 rounded-full bg-medical-500 flex-shrink-0 mt-2" />
                )}
              </div>
            </button>
          ))
        )}
      </div>
      <div className="p-3 border-t border-gray-100">
        <Button variant="ghost" className="w-full" onClick={onClose}>
          View all notifications
        </Button>
      </div>
    </div>
  )
}

interface UserDropdownProps {
  isOpen: boolean
  onClose: () => void
  user: { name?: string; email?: string; avatar?: string; role?: string } | null
  onLogout: () => void
}

function UserDropdown({ isOpen, onClose, user, onLogout }: UserDropdownProps) {
  const navigate = useNavigate()
  if (!isOpen || !user) return null

  return (
    <>
    {/* Click anywhere else to close */}
    <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden="true" />
    <div className="fixed top-16 right-4 z-50 w-56 bg-white rounded-xl border border-gray-200 shadow-lg animate-slide-down" role="dialog" aria-label="User menu">
      <div className="p-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <Avatar src={user.avatar} name={user.name} size="md" />
          <div>
            <p className="font-medium text-gray-900">{user.name}</p>
            <p className="text-sm text-gray-500 truncate max-w-[160px]">{user.email}</p>
            <Badge variant="medical" size="sm" className="mt-1 capitalize">{user.role}</Badge>
          </div>
        </div>
      </div>
      <div className="py-1">
        <DropdownItemComponent onClick={() => { onClose(); navigate('/profile') }}>
          <UserRound className="w-4 h-4" />
          My profile
        </DropdownItemComponent>
        <DropdownItemComponent onClick={() => { onClose(); navigate('/settings') }}>
          <Settings className="w-4 h-4" />
          Security &amp; settings
        </DropdownItemComponent>
        <div className="border-t border-gray-100 my-1" />
        <DropdownItemComponent onClick={onLogout} danger>
          <LogOut className="w-4 h-4" />
          Sign Out
        </DropdownItemComponent>
      </div>
    </div>
    </>
  )
}

interface ConfirmDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmText?: string
  variant?: 'danger' | 'primary'
  loading?: boolean
}

function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  variant = 'primary',
  loading = false,
}: ConfirmDialogProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-medical-lg animate-scale-in" onClick={(e) => e.stopPropagation()}>
        <div className="p-6">
          <h3 id="confirm-title" className="text-lg font-semibold text-gray-900">{title}</h3>
          <p className="mt-2 text-gray-600">{message}</p>
        </div>
        <div className="p-6 border-t border-gray-100 flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button variant={variant} onClick={onConfirm} loading={loading}>{confirmText}</Button>
        </div>
      </div>
    </div>
  )
}