import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { FolderOpen, Key, Wifi, Shield, Upload, Clock, Plus, CheckCircle, AlertTriangle, FileText } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { useAuthStore } from '../../stores/authStore'
import { useBodyParts } from '../../hooks/useBodyParts'
import { patientApi } from '../../lib/api'
import { cn, formatDateTime, formatFileSize, formatRelativeTime, getFileCategoryColor, getFileCategoryLabel } from '../../lib/utils'
import type { AccessRequest, FileCategory, MedicalFile, NFCCardInfo } from '../../types'

const quickActions = [
  { name: 'Upload a report', href: '/files', icon: Upload, description: 'Add medical documents', color: 'bg-primary-100 text-primary-600' },
  { name: 'Access requests', href: '/access-requests', icon: Key, description: 'Approve or decline doctors', color: 'bg-medical-100 text-medical-600' },
  { name: 'NFC card', href: '/nfc', icon: Wifi, description: 'Tap to upload, manage card', color: 'bg-purple-100 text-purple-600' },
  { name: 'Security', href: '/settings', icon: Shield, description: '2FA, password, access log', color: 'bg-orange-100 text-orange-600' },
]

const isPending = (r: AccessRequest) => r.status === 'pending' || r.status === 'otp_sent'

export function PatientDashboard() {
  const { user } = useAuthStore()
  const { nameOf } = useBodyParts()
  const [files, setFiles] = useState<MedicalFile[]>([])
  const [requests, setRequests] = useState<AccessRequest[]>([])
  const [card, setCard] = useState<NFCCardInfo | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    Promise.allSettled([patientApi.getFiles(), patientApi.getAccessRequests(), patientApi.getNFCInfo()])
      .then(([f, r, c]) => {
        if (f.status === 'fulfilled') setFiles(f.value.data?.data ?? [])
        if (r.status === 'fulfilled') setRequests(r.value.data ?? [])
        if (c.status === 'fulfilled') setCard(c.value.data ?? null)
        if ([f, r, c].some((x) => x.status === 'rejected')) toast.error('Some dashboard data could not be loaded')
      })
      .finally(() => setIsLoading(false))
  }, [])

  const pending = requests.filter(isPending)
  const active = requests.filter((r) => r.status === 'approved')
  const monthAgo = Date.now() - 30 * 24 * 3600e3
  const newThisMonth = files.filter((f) => new Date(f.uploadedAt).getTime() > monthAgo).length
  const recentFiles = [...files].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)).slice(0, 4)

  const stats = [
    { label: 'Medical files', value: files.length, icon: FolderOpen, color: 'bg-primary-100 text-primary-600', foot: `${newThisMonth} added in the last 30 days`, href: '/files' },
    { label: 'Waiting for you', value: pending.length, icon: Clock, color: 'bg-alert-100 text-alert-600', foot: pending.length ? 'Review now' : 'Nothing to review', href: '/access-requests' },
    { label: 'Doctors with access', value: active.length, icon: CheckCircle, color: 'bg-medical-100 text-medical-600', foot: 'Revoke at any time', href: '/access-requests' },
    { label: 'NFC card', value: card ? (card.isActive ? 'Active' : 'Off') : '—', icon: Wifi, color: 'bg-purple-100 text-purple-600', foot: card?.lastTappedAt ? `Tapped ${formatRelativeTime(card.lastTappedAt)}` : 'Not tapped yet', href: '/nfc' },
  ]

  return (
    <div className="space-y-8 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">Welcome back, {user?.name?.split(' ')[0] || 'there'}</h1>
          <p className="text-gray-600 mt-1">Your medical record and who can see it</p>
        </div>
        <Link to="/files"><Button leftIcon={<Plus className="w-4 h-4" />}>Upload a report</Button></Link>
      </div>

      {pending.length > 0 && (
        <Link to="/access-requests" className="block">
          <Card className={cn('p-4 flex items-center gap-3', pending.some((r) => r.purpose === 'emergency') ? 'border-red-300 bg-red-50' : 'border-alert-200 bg-alert-50')}>
            <AlertTriangle className={cn('w-5 h-5 flex-shrink-0', pending.some((r) => r.purpose === 'emergency') ? 'text-red-600' : 'text-alert-600')} />
            <p className="text-sm text-gray-800 flex-1">
              {pending.some((r) => r.purpose === 'emergency')
                ? <><strong>Emergency request:</strong> a doctor is asking for your full record.</>
                : <>{pending.length} doctor{pending.length > 1 ? 's are' : ' is'} waiting for your approval.</>}
            </p>
            <span className="text-sm font-medium text-medical-700">Review</span>
          </Card>
        </Link>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{s.label}</p>
                <p className="text-3xl font-display font-bold text-gray-900 mt-1">{isLoading ? '…' : s.value}</p>
              </div>
              <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center', s.color)}>
                <s.icon className="w-6 h-6" />
              </div>
            </div>
            <Link to={s.href} className="mt-4 block text-sm text-medical-600 hover:underline">{s.foot}</Link>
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
            <CardTitle>Recent files</CardTitle>
            <CardDescription>Latest reports in your record</CardDescription>
          </CardHeader>
          <CardContent>
            {recentFiles.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="mx-auto w-10 h-10 text-gray-300 mb-3" />
                <p className="text-gray-500">No files yet. Upload your first report or tap your NFC card.</p>
              </div>
            ) : (
              <ul className="divide-y divide-gray-100">
                {recentFiles.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 py-3">
                    <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', getFileCategoryColor(f.category as FileCategory))}>
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 truncate">{f.name}</p>
                      <p className="text-xs text-gray-500">
                        {getFileCategoryLabel(f.category as FileCategory)} • {formatFileSize(f.size)} • {formatRelativeTime(f.uploadedAt)}
                      </p>
                    </div>
                    <div className="hidden sm:flex gap-1">
                      {(f.bodyParts ?? []).slice(0, 2).map((b) => <Badge key={b} variant="medical" size="sm">{nameOf(b)}</Badge>)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Doctors and requests</CardTitle>
            <CardDescription>Pending requests and current access</CardDescription>
          </CardHeader>
          <CardContent>
            {pending.length + active.length === 0 ? (
              <div className="text-center py-8">
                <Shield className="mx-auto w-10 h-10 text-gray-300 mb-3" />
                <p className="text-gray-500">No doctor has access to your records.</p>
              </div>
            ) : (
              <ul className="divide-y divide-gray-100">
                {[...pending, ...active].slice(0, 5).map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-gray-900 truncate">{r.doctorName}</p>
                        {r.purpose === 'emergency' && <Badge variant="danger" size="sm">Emergency</Badge>}
                      </div>
                      <p className="text-xs text-gray-500">
                        {(r.bodyParts ?? []).map(nameOf).join(', ')}
                        {r.status === 'approved' && r.accessExpiresAt ? ` • until ${formatDateTime(r.accessExpiresAt)}` : ` • ${formatRelativeTime(r.requestedAt)}`}
                      </p>
                    </div>
                    <StatusBadge status={r.status} />
                  </li>
                ))}
              </ul>
            )}
            <Link to="/access-requests" className="mt-3 block text-sm text-medical-600 hover:underline">Manage all requests</Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
