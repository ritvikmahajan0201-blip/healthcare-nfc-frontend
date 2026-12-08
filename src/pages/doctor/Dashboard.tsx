import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Wifi, Stethoscope, AlertTriangle, History, Clock, CheckCircle, Plus, Users, Eye } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { useAuthStore } from '../../stores/authStore'
import { useBodyParts } from '../../hooks/useBodyParts'
import { doctorApi } from '../../lib/api'
import { cn, formatDateTime, formatRelativeTime } from '../../lib/utils'
import type { AccessRequest, NFCScanEvent } from '../../types'

const quickActions = [
  { name: 'Scan a card', href: '/doctor/scan', icon: Wifi, description: 'Start a new request', color: 'bg-medical-100 text-medical-600' },
  { name: 'Diagnostic', href: '/doctor/diagnostic', icon: Stethoscope, description: 'Body-part reports', color: 'bg-primary-100 text-primary-600' },
  { name: 'Emergency', href: '/doctor/emergency', icon: AlertTriangle, description: 'Full-body report', color: 'bg-red-100 text-red-600' },
  { name: 'Scan history', href: '/doctor/history', icon: History, description: 'Past scans and outcomes', color: 'bg-purple-100 text-purple-600' },
]

const isPending = (r: AccessRequest) => r.status === 'pending' || r.status === 'otp_sent'

export function DoctorDashboard() {
  const { user } = useAuthStore()
  const { nameOf } = useBodyParts()
  const [requests, setRequests] = useState<AccessRequest[]>([])
  const [scans, setScans] = useState<NFCScanEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    Promise.allSettled([doctorApi.getAccessRequests(), doctorApi.getScanHistory()])
      .then(([r, s]) => {
        if (r.status === 'fulfilled') setRequests(r.value.data ?? [])
        if (s.status === 'fulfilled') setScans(s.value.data ?? [])
        if (r.status === 'rejected' || s.status === 'rejected') toast.error('Some dashboard data could not be loaded')
      })
      .finally(() => setIsLoading(false))
  }, [])

  const active = requests.filter((r) => r.status === 'approved')
  const pending = requests.filter(isPending)
  const today = new Date().toDateString()
  const approvedToday = requests.filter((r) => r.status === 'approved' && r.respondedAt && new Date(r.respondedAt).toDateString() === today).length
  const patients = new Set(requests.map((r) => r.patientId)).size

  const stats = [
    { label: 'Open records', value: active.length, icon: CheckCircle, color: 'text-green-600 bg-green-100' },
    { label: 'Waiting for patient', value: pending.length, icon: Clock, color: 'text-alert-600 bg-alert-100' },
    { label: 'Approved today', value: approvedToday, icon: Stethoscope, color: 'text-primary-600 bg-primary-100' },
    { label: 'Patients seen', value: patients, icon: Users, color: 'text-purple-600 bg-purple-100' },
  ]

  return (
    <div className="space-y-8 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">Welcome, {user?.name || 'Doctor'}</h1>
          <p className="text-gray-600 mt-1">{scans.length} card scan{scans.length === 1 ? '' : 's'} so far</p>
        </div>
        <Link to="/doctor/scan"><Button leftIcon={<Plus className="w-4 h-4" />}>Scan a card</Button></Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{s.label}</p>
                <p className="text-3xl font-display font-bold text-gray-900 mt-1">{isLoading ? '…' : s.value}</p>
              </div>
              <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center', s.color)}><s.icon className="w-6 h-6" /></div>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {quickActions.map((a) => (
          <Link key={a.name} to={a.href}>
            <Card className="p-4 h-full hover:shadow-medical transition-shadow">
              <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center mb-3', a.color)}><a.icon className="w-5 h-5" /></div>
              <p className="font-medium text-gray-900">{a.name}</p>
              <p className="text-sm text-gray-500">{a.description}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Records you can open now</CardTitle>
            <CardDescription>Approved by the patient, until access expires</CardDescription>
          </CardHeader>
          <CardContent>
            {active.length === 0 ? (
              <p className="text-center text-gray-500 py-8">No open records. Scan a patient's card to request access.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {active.slice(0, 5).map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-gray-900 truncate">{r.patientName ?? 'Patient'}</p>
                        {r.purpose === 'emergency' && <Badge variant="danger" size="sm">Emergency</Badge>}
                      </div>
                      <p className="text-xs text-gray-500">
                        {(r.bodyParts ?? []).map(nameOf).join(', ')}{r.accessExpiresAt ? ` • until ${formatDateTime(r.accessExpiresAt)}` : ''}
                      </p>
                    </div>
                    <Link to={r.purpose === 'emergency' ? '/doctor/emergency' : '/doctor/diagnostic'}>
                      <Button size="sm" variant="secondary" leftIcon={<Eye className="w-4 h-4" />}>Open</Button>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent requests</CardTitle>
            <CardDescription>Latest requests and how patients answered</CardDescription>
          </CardHeader>
          <CardContent>
            {requests.length === 0 ? (
              <p className="text-center text-gray-500 py-8">No requests yet.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {requests.slice(0, 5).map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 truncate">{r.patientName ?? 'Patient'}</p>
                      <p className="text-xs text-gray-500">{r.purpose === 'emergency' ? 'Emergency' : 'Diagnostic'} • {formatRelativeTime(r.requestedAt)}</p>
                    </div>
                    <StatusBadge status={r.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
