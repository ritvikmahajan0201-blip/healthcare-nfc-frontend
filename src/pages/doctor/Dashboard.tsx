import { Link } from 'react-router-dom'
import {
  Wifi,
  Key,
  History,
  Clock,
  CheckCircle,
  Plus,
  Eye,
  TrendingUp,
  Users,
  FileText,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { useAuthStore } from '../../stores/authStore'
import { useAccessStore } from '../../stores/accessStore'
import { formatRelativeTime } from '../../lib/utils'
import { cn } from '../../lib/utils'

const quickActions = [
  { name: 'Scan NFC Card', href: '/doctor/scan', icon: Wifi, description: 'Scan patient wristband', color: 'bg-medical-100 text-medical-600' },
  { name: 'Access Requests', href: '/doctor/access-requests', icon: Key, description: 'Manage pending requests', color: 'bg-primary-100 text-primary-600' },
  { name: 'Scan History', href: '/doctor/history', icon: History, description: 'View past scans', color: 'bg-purple-100 text-purple-600' },
]

const recentRequests = [
  { id: '1', patientName: 'John Doe', patientAge: 45, requestedAt: '2024-01-16T08:30:00Z', status: 'approved', hospital: 'City General Hospital' },
  { id: '2', patientName: 'Jane Smith', patientAge: 32, requestedAt: '2024-01-15T14:22:00Z', status: 'pending', hospital: 'Metro Medical Center' },
  { id: '3', patientName: 'Robert Johnson', patientAge: 67, requestedAt: '2024-01-14T10:15:00Z', status: 'rejected', hospital: 'City General Hospital' },
  { id: '4', patientName: 'Maria Garcia', patientAge: 28, requestedAt: '2024-01-13T16:45:00Z', status: 'approved', hospital: 'Metro Medical Center' },
]

const stats = [
  { label: 'Total Scans', value: '127', change: '+12%', icon: Wifi, color: 'text-medical-600 bg-medical-100' },
  { label: 'Active Requests', value: '3', change: '+2', icon: Key, color: 'text-primary-600 bg-primary-100' },
  { label: 'Approved Today', value: '8', change: '+3', icon: CheckCircle, color: 'text-green-600 bg-green-100' },
  { label: 'Patients Served', value: '45', change: '+5', icon: Users, color: 'text-purple-600 bg-purple-100' },
]

export function DoctorDashboard() {
  const { user, doctorProfile } = useAuthStore()
  const { outgoingRequests } = useAccessStore()

  const pendingCount = outgoingRequests.filter(r => r.status === 'pending' || r.status === 'otp_sent').length

  return (
    <div className="space-y-8 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">
            Welcome, Dr. {doctorProfile?.name?.split(' ').slice(1).join(' ') || user?.name?.split(' ').slice(1).join(' ') || 'Doctor'}
          </h1>
          <p className="text-gray-600 mt-1">{doctorProfile?.specialization || 'General Medicine'} • {doctorProfile?.hospital || 'Hospital'}</p>
        </div>
        <Link to="/doctor/scan">
          <Button leftIcon={<Plus className="w-4 h-4" />}>New Scan</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{stat.label}</p>
                <p className="text-3xl font-display font-bold text-gray-900 mt-1">{stat.value}</p>
                <p className="text-sm text-green-600 mt-1 flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" />
                  {stat.change} vs last month
                </p>
              </div>
              <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center', stat.color)}>
                <stat.icon className="w-6 h-6" />
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Recent Access Requests</CardTitle>
                <CardDescription>Your latest patient access requests</CardDescription>
              </div>
              <Link to="/doctor/access-requests" className="text-sm text-medical-600 hover:underline">View all</Link>
            </div>
          </CardHeader>
          <CardContent>
            {recentRequests.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="mx-auto w-12 h-12 text-gray-300 mb-4" />
                <h3 className="text-lg font-medium text-gray-900">No requests yet</h3>
                <p className="text-gray-500 mt-1">Scan a patient's NFC card to request access</p>
                <Link to="/doctor/scan" className="mt-4 inline-block">
                  <Button leftIcon={<Wifi className="w-4 h-4" />}>Scan NFC Card</Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentRequests.slice(0, 5).map((request) => (
                  <Link
                    key={request.id}
                    to={`/doctor/access-requests/${request.id}`}
                    className="flex items-center gap-4 p-3 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <div className="w-12 h-12 rounded-xl bg-medical-100 flex items-center justify-center flex-shrink-0">
                      <span className="text-2xl">👤</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-gray-900 truncate">{request.patientName}</p>
                        <Badge variant="gray" size="sm">{request.patientAge} years</Badge>
                        <StatusBadge status={request.status} />
                      </div>
                      <p className="text-sm text-gray-500 flex items-center gap-2">
                        <span>{request.hospital}</span>
                        <span className="text-gray-300">•</span>
                        <span>{formatRelativeTime(request.requestedAt)}</span>
                      </p>
                    </div>
                    {request.status === 'approved' && (
                      <Button variant="ghost" size="sm" leftIcon={<Eye className="w-4 h-4" />}>
                        View Files
                      </Button>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pending Actions</CardTitle>
            <CardDescription>Requests requiring your attention</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingCount > 0 ? (
              <>
                <div className="p-3 rounded-lg bg-alert-50 border border-alert-100">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-alert-100 flex items-center justify-center">
                      <Clock className="w-4 h-4 text-alert-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{pendingCount} pending request{pendingCount !== 1 ? 's' : ''}</p>
                      <p className="text-sm text-gray-500">Waiting for patient approval</p>
                    </div>
                  </div>
                </div>
                <Link to="/doctor/access-requests" className="block text-center">
                  <Button variant="secondary" className="w-full">Review Pending</Button>
                </Link>
              </>
            ) : (
              <div className="text-center py-8">
                <CheckCircle className="mx-auto w-10 h-10 text-primary-500 mb-3" />
                <h3 className="text-lg font-medium text-gray-900">All caught up!</h3>
                <p className="text-gray-500 mt-1">No pending requests at the moment</p>
              </div>
            )}

            <div className="pt-4 border-t border-gray-100">
              <h4 className="font-medium text-gray-900 mb-3">Quick Stats</h4>
              <div className="space-y-3">
                <StatRow label="Approval Rate" value="94%" icon={CheckCircle} color="text-green-600" />
                <StatRow label="Avg Response Time" value="2.3 min" icon={Clock} color="text-medical-600" />
                <StatRow label="Active Sessions" value="3" icon={Wifi} color="text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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

function StatRow({ label, value, icon: Icon, color }: { label: string; value: string; icon: React.ComponentType<{ className?: string }>; color: string }) {
  const iconColor = color.replace('text-', '').replace('/10', '')
  return (
    <div className="flex items-center gap-3">
      <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', `${color}/10`)}>
        <Icon className={cn('w-4 h-4', `text-${iconColor}`)} />
      </div>
      <div className="flex-1">
        <p className="text-sm text-gray-500">{label}</p>
        <p className="font-medium text-gray-900">{value}</p>
      </div>
    </div>
  )
}