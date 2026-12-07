import { Link } from 'react-router-dom'
import {
  FolderOpen,
  Key,
  Wifi,
  Shield,
  Upload,
  Clock,
  Plus,
  CheckCircle,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { Avatar } from '../../components/ui/Avatar'
import { useAuthStore } from '../../stores/authStore'
import { useFileStore } from '../../stores/fileStore'
import { useAccessStore } from '../../stores/accessStore'
import { formatRelativeTime, getFileCategoryLabel, getFileCategoryColor } from '../../lib/utils'
import { cn } from '../../lib/utils'
import type { FileCategory } from '../../types'

const quickActions = [
  { name: 'Upload Files', href: '/files', icon: Upload, description: 'Add new medical documents', color: 'bg-primary-100 text-primary-600' },
  { name: 'Access Requests', href: '/access-requests', icon: Key, description: 'Manage doctor access requests', color: 'bg-medical-100 text-medical-600' },
  { name: 'NFC Card', href: '/nfc', icon: Wifi, description: 'Configure your NFC wristband', color: 'bg-purple-100 text-purple-600' },
  { name: 'Security', href: '/security', icon: Shield, description: 'Manage 2FA and privacy settings', color: 'bg-orange-100 text-orange-600' },
]

const recentFiles = [
  { id: '1', name: 'Blood Test Results - Jan 2024', category: 'lab_results', size: '2.4 MB', uploadedAt: '2024-01-15T10:30:00Z', status: 'uploaded' },
  { id: '2', name: 'Chest X-Ray Report', category: 'imaging', size: '15.2 MB', uploadedAt: '2024-01-10T14:22:00Z', status: 'uploaded' },
  { id: '3', name: 'Prescription - Antibiotics', category: 'prescriptions', size: '512 KB', uploadedAt: '2024-01-08T09:15:00Z', status: 'uploaded' },
  { id: '4', name: 'Discharge Summary', category: 'discharge_summary', size: '1.8 MB', uploadedAt: '2024-01-05T16:45:00Z', status: 'uploaded' },
]

const pendingRequests = [
  { id: '1', doctorName: 'Dr. Sarah Johnson', specialization: 'Cardiology', hospital: 'City General Hospital', requestedAt: '2024-01-16T08:30:00Z', status: 'pending' },
  { id: '2', doctorName: 'Dr. Michael Chen', specialization: 'Neurology', hospital: 'Metro Medical Center', requestedAt: '2024-01-15T11:15:00Z', status: 'otp_sent' },
]

export function PatientDashboard() {
  const { user, patientProfile } = useAuthStore()
  const { files } = useFileStore()
  const { incomingRequests, unreadCount } = useAccessStore()

  const totalFiles = files.length
  const pendingCount = incomingRequests.filter((r) => r.status === 'pending' || r.status === 'otp_sent').length
  const approvedCount = incomingRequests.filter((r) => r.status === 'approved').length

  return (
    <div className="space-y-8 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">
            Welcome back, {patientProfile?.name?.split(' ')[0] || user?.name?.split(' ')[0] || 'Patient'}
          </h1>
          <p className="text-gray-600 mt-1">Here's an overview of your health data and access requests</p>
        </div>
        <Link to="/files">
          <Button leftIcon={<Plus className="w-4 h-4" />}>Upload New File</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Files</p>
              <p className="text-3xl font-display font-bold text-gray-900 mt-1">{totalFiles}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-primary-100 flex items-center justify-center">
              <FolderOpen className="w-6 h-6 text-primary-600" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
            <span>+3 this month</span>
            <span className="text-gray-300">•</span>
            <Link to="/files" className="text-medical-600 hover:underline">View all</Link>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Pending Requests</p>
              <p className="text-3xl font-display font-bold text-gray-900 mt-1">{pendingCount}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-alert-100 flex items-center justify-center">
              <Clock className="w-6 h-6 text-alert-600" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
            {unreadCount > 0 && (
              <Badge variant="alert" size="sm">{unreadCount} unread</Badge>
            )}
            <Link to="/access-requests" className="text-medical-600 hover:underline">Review</Link>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Approved Access</p>
              <p className="text-3xl font-display font-bold text-gray-900 mt-1">{approvedCount}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-primary-100 flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-primary-600" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
            <Link to="/access-requests" className="text-medical-600 hover:underline">View history</Link>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">NFC Card Status</p>
              <p className="text-3xl font-display font-bold text-gray-900 mt-1">Active</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
              <Wifi className="w-6 h-6 text-purple-600" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
            <Badge variant="success" size="sm" dot>Online</Badge>
            <Link to="/nfc" className="text-medical-600 hover:underline">Configure</Link>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Recent Files</CardTitle>
                <CardDescription>Your most recently uploaded medical documents</CardDescription>
              </div>
              <Link to="/files" className="text-sm text-medical-600 hover:underline">View all</Link>
            </div>
          </CardHeader>
          <CardContent>
            {recentFiles.length === 0 ? (
              <div className="text-center py-12">
                <FolderOpen className="mx-auto w-12 h-12 text-gray-300 mb-4" />
                <h3 className="text-lg font-medium text-gray-900">No files yet</h3>
                <p className="text-gray-500 mt-1">Upload your first medical document to get started</p>
                <Link to="/files" className="mt-4 inline-block">
                  <Button leftIcon={<Plus className="w-4 h-4" />}>Upload File</Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentFiles.slice(0, 5).map((file) => (
                  <Link
                    key={file.id}
                    to={`/files/${file.id}`}
                    className="flex items-center gap-4 p-3 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <div className={cn('w-12 h-12 rounded-lg flex items-center justify-center', getFileCategoryColor(file.category as FileCategory))}>
                      <span className="text-xl">{getFileCategoryLabel(file.category as FileCategory) === 'Lab Results' ? '🧪' : getFileCategoryLabel(file.category as FileCategory) === 'Imaging' ? '🩻' : '📄'}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 truncate">{file.name}</p>
                      <p className="text-sm text-gray-500 flex items-center gap-2">
                        <span className={cn('px-2 py-0.5 rounded text-xs', getFileCategoryColor(file.category as FileCategory))}>
                          {getFileCategoryLabel(file.category as FileCategory)}
                        </span>
                        <span>{file.size}</span>
                        <span className="text-gray-300">•</span>
                        <span>{formatRelativeTime(file.uploadedAt)}</span>
                      </p>
                    </div>
                    <StatusBadge status={file.status} />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pending Access Requests</CardTitle>
            <CardDescription>Doctors requesting access to your records</CardDescription>
          </CardHeader>
          <CardContent>
            {pendingRequests.length === 0 ? (
              <div className="text-center py-8">
                <Shield className="mx-auto w-10 h-10 text-gray-300 mb-3" />
                <h3 className="text-lg font-medium text-gray-900">No pending requests</h3>
                <p className="text-gray-500 mt-1">You're all caught up!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingRequests.map((request) => (
                  <div key={request.id} className="p-3 rounded-lg bg-gray-50 border border-gray-100">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Avatar name={request.doctorName} size="sm" />
                          <div>
                            <p className="font-medium text-gray-900">{request.doctorName}</p>
                            <p className="text-sm text-gray-500">{request.specialization} • {request.hospital}</p>
                          </div>
                        </div>
                        <p className="text-xs text-gray-400 mt-1">Requested {formatRelativeTime(request.requestedAt)}</p>
                      </div>
                      <StatusBadge status={request.status} />
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button variant="success" size="sm" className="flex-1">Approve</Button>
                      <Button variant="danger" size="sm" className="flex-1">Reject</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Link to="/access-requests" className="block mt-4 text-center text-sm text-medical-600 hover:underline">
              View all requests
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {quickActions.map((action) => (
          <Link key={action.name} to={action.href}>
            <Card className="p-6 hover:shadow-card-hover transition-shadow cursor-pointer group">
              <div className="flex items-start gap-4">
                <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', action.color)}>
                  <action.icon className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h3 className="font-medium text-gray-900 group-hover:text-medical-600 transition-colors">{action.name}</h3>
                  <p className="text-sm text-gray-500 mt-1">{action.description}</p>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}