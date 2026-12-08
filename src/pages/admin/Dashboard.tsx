import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Users, UserCheck, FileText, Shield, AlertTriangle, Wifi, Key, RefreshCw } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { adminApi } from '../../lib/api'
import { cn } from '../../lib/utils'
import type { SystemStats } from '../../types'

export function AdminDashboard() {
  const [stats, setStats] = useState<SystemStats | null>(null)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await adminApi.getStats()
      setStats(res.data ?? null)
      setUpdatedAt(new Date())
    } catch {
      toast.error('Failed to load statistics')
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const v = (n: number | undefined) => (stats ? (n ?? 0).toLocaleString() : '…')

  const cards = [
    { label: 'Patients', value: v(stats?.totalPatients), icon: Users, color: 'text-medical-600 bg-medical-100', href: '/admin/users' },
    { label: 'Doctors', value: v(stats?.totalDoctors), icon: UserCheck, color: 'text-primary-600 bg-primary-100', href: '/admin/users' },
    { label: 'Medical files', value: v(stats?.totalFiles), icon: FileText, color: 'text-green-600 bg-green-100', href: '/admin/audit-logs' },
    { label: 'Screening to review', value: v(stats?.pendingScreening), icon: Shield, color: 'text-amber-600 bg-amber-100', href: '/admin/screening' },
  ]

  const needsAttention = [
    { show: (stats?.pendingScreening ?? 0) > 0, text: `${stats?.pendingScreening} patient application(s) waiting for identity review`, href: '/admin/screening', tone: 'amber' },
    { show: (stats?.pendingDoctors ?? 0) > 0, text: `${stats?.pendingDoctors} doctor account(s) waiting for licence verification`, href: '/admin/users', tone: 'amber' },
    { show: (stats?.activeEmergencyAccess ?? 0) > 0, text: `${stats?.activeEmergencyAccess} emergency full-record access currently open`, href: '/admin/audit-logs', tone: 'red' },
  ].filter((x) => x.show)

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">Admin Dashboard</h1>
          <p className="text-gray-600 mt-1">{updatedAt ? `Live figures, updated ${updatedAt.toLocaleTimeString()}` : 'Loading live figures...'}</p>
        </div>
        <Button variant="secondary" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={load}>Refresh</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <Link key={c.label} to={c.href}>
            <Card className="p-6 h-full hover:shadow-medical transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{c.label}</p>
                  <p className="text-3xl font-display font-bold text-gray-900 mt-1">{c.value}</p>
                </div>
                <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center', c.color)}><c.icon className="w-6 h-6" /></div>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Needs attention</CardTitle>
            <CardDescription>Items waiting for an administrator</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {stats && needsAttention.length === 0 && (
              <div className="p-4 bg-green-50 border border-green-100 rounded-xl flex items-center gap-3">
                <Shield className="w-5 h-5 text-green-600" />
                <p className="text-sm text-gray-800">Nothing waiting. All queues are clear.</p>
              </div>
            )}
            {needsAttention.map((n) => (
              <Link key={n.text} to={n.href} className={cn('p-4 rounded-xl border flex items-center gap-3', n.tone === 'red' ? 'bg-red-50 border-red-100' : 'bg-amber-50 border-amber-100')}>
                <AlertTriangle className={cn('w-5 h-5', n.tone === 'red' ? 'text-red-600' : 'text-amber-600')} />
                <p className="text-sm text-gray-800 flex-1">{n.text}</p>
                <span className="text-sm font-medium text-medical-700">Open</span>
              </Link>
            ))}

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="p-4 rounded-xl bg-gray-50">
                <p className="text-sm text-gray-500 flex items-center gap-1.5"><Wifi className="w-4 h-4" /> Card scans (24h)</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{v(stats?.scansLast24h)}</p>
              </div>
              <div className="p-4 rounded-xl bg-gray-50">
                <p className="text-sm text-gray-500 flex items-center gap-1.5"><Key className="w-4 h-4" /> Access requests (all time)</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{v(stats?.totalAccessRequests)}</p>
              </div>
            </div>
            {stats && (
              <div className="flex items-center justify-between p-4 rounded-xl border border-gray-100">
                <span className="text-sm text-gray-700">API status</span>
                <Badge variant={stats.systemHealth === 'healthy' ? 'success' : 'danger'} dot>{stats.systemHealth}</Badge>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick actions</CardTitle>
            <CardDescription>Common administrative tasks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { to: '/admin/screening', label: 'Review patient screening', icon: Shield },
              { to: '/admin/users', label: 'Verify doctors and manage users', icon: UserCheck },
              { to: '/admin/audit-logs', label: 'View audit logs', icon: FileText },
            ].map((a) => (
              <Link key={a.to} to={a.to} className="block">
                <Button variant="secondary" className="w-full justify-start" leftIcon={<a.icon className="w-4 h-4" />}>{a.label}</Button>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
