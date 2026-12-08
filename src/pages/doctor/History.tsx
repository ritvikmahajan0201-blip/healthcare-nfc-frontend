import { useCallback, useEffect, useState } from 'react'
import {
  History,
  Calendar,
  Filter,
  Download,
  Eye,
  MapPin,
  User,
  Wifi,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  ChevronDown,
  AlertCircle,
  XCircle,
  FileText,
  Key,
  MoreVertical,
} from 'lucide-react'
import { Card, CardHeader, CardContent } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { StatusBadge } from '../../components/ui/Badge'
import { Dropdown } from '../../components/ui/Dropdown'
import { Modal } from '../../components/ui/Modal'
import { useAuthStore } from '../../stores/authStore'
import { useAccessStore } from '../../stores/accessStore'
import { formatDateTime } from '../../lib/utils'
import { doctorApi } from '../../lib/api'
import { formatRelativeTime, formatDate } from '../../lib/utils'
import { cn } from '../../lib/utils'
import toast from 'react-hot-toast'

interface ScanRecord {
  id: string
  patientName: string
  purposeLabel: string
  nfcCardId: string
  scannedAt: string
  location?: string
  deviceInfo?: string
  accessRequestId?: string
  status: 'completed' | 'failed' | 'pending'
}

export function DoctorHistory() {
  const { doctorProfile: _doctorProfile } = useAuthStore()
  const { nfcScanEvents: _nfcScanEvents, setNFCScanEvents } = useAccessStore()
  const [scans, setScans] = useState<ScanRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [filters, setFilters] = useState({
    dateRange: { from: null as Date | null, to: null as Date | null },
    location: '',
    status: 'all' as 'all' | 'completed' | 'failed' | 'pending',
  })
  const [selectedScan, setSelectedScan] = useState<ScanRecord | null>(null)
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10


  const loadScanHistory = useCallback(async () => {
    try {
      const [response, reqs] = await Promise.all([doctorApi.getScanHistory(), doctorApi.getAccessRequests()])
      if (response.success && response.data) {
        setNFCScanEvents(response.data)
        const byId = new Map((reqs.data ?? []).map((r) => [r.id, r]))
        // Outcome of each scan comes from the access request it created
        const transformedScans: ScanRecord[] = response.data.map((event) => {
          const req = event.accessRequestId ? byId.get(event.accessRequestId) : undefined
          const st = req?.status
          return {
            id: event.id,
            patientName: req?.patientName ?? event.patientName ?? 'Unknown patient',
            purposeLabel: (req?.purpose ?? event.purpose) === 'emergency' ? 'Emergency' : 'Diagnostic',
            nfcCardId: event.nfcCardId,
            scannedAt: event.scannedAt,
            location: event.location,
            deviceInfo: event.deviceInfo,
            accessRequestId: event.accessRequestId,
            status: st === 'approved' ? 'completed' : st === 'pending' || st === 'otp_sent' ? 'pending' : 'failed',
          }
        })
        setScans(transformedScans)
      }
    } catch (error) {
      toast.error('Failed to load scan history')
    } finally {
      setIsLoading(false)
    }
  }, [setIsLoading, setNFCScanEvents, setScans])

  useEffect(() => {
    loadScanHistory()
  }, [loadScanHistory])

  const filteredScans = scans.filter((scan) => {
    if (filters.status !== 'all' && scan.status !== filters.status) return false
    if (filters.location && !scan.location?.toLowerCase().includes(filters.location.toLowerCase())) return false
    if (filters.dateRange.from && new Date(scan.scannedAt) < filters.dateRange.from) return false
    if (filters.dateRange.to && new Date(scan.scannedAt) > filters.dateRange.to) return false
    return true
  })

  const totalPages = Math.ceil(filteredScans.length / itemsPerPage)
  const paginatedScans = filteredScans.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  )

  const stats = [
    { label: 'Total Scans', value: scans.length, icon: Wifi, color: 'text-medical-600 bg-medical-100' },
    { label: 'Approved', value: scans.filter(s => s.status === 'completed').length, icon: CheckCircle, color: 'text-green-600 bg-green-100' },
    { label: 'Declined / expired', value: scans.filter(s => s.status === 'failed').length, icon: XCircle, color: 'text-red-600 bg-red-100' },
    { label: 'Unique Patients', value: new Set(scans.map(s => s.patientName)).size, icon: User, color: 'text-purple-600 bg-purple-100' },
  ]

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">Scan History</h1>
          <p className="text-gray-600 mt-1">View all your NFC scan activity and access events</p>
        </div>
        <Button variant="secondary" leftIcon={<Download className="w-4 h-4" />}>Export History</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{stat.label}</p>
                <p className="text-3xl font-display font-bold text-gray-900 mt-1">{stat.value}</p>
              </div>
              <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center', stat.color)}>
                <stat.icon className="w-6 h-6" />
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-0">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-md">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                type="date"
                placeholder="From date"
                value={filters.dateRange.from ? formatDate(filters.dateRange.from.toISOString()).split('T')[0] : ''}
                onChange={(e) => setFilters(prev => ({ ...prev, dateRange: { ...prev.dateRange, from: e.target.value ? new Date(e.target.value) : null } }))}
                className="pl-10"
              />
            </div>
            <div className="relative flex-1 max-w-md">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                type="date"
                placeholder="To date"
                value={filters.dateRange.to ? formatDate(filters.dateRange.to.toISOString()).split('T')[0] : ''}
                onChange={(e) => setFilters(prev => ({ ...prev, dateRange: { ...prev.dateRange, to: e.target.value ? new Date(e.target.value) : null } }))}
                className="pl-10"
              />
            </div>
            <Input
              placeholder="Filter by location..."
              value={filters.location}
              onChange={(e) => setFilters(prev => ({ ...prev, location: e.target.value }))}
              leftIcon={<MapPin className="w-4 h-4" />}
              className="max-w-xs"
            />
            <Dropdown
              trigger={
                <Button variant="secondary" leftIcon={<Filter className="w-4 h-4" />}>
                  Status: {filters.status === 'all' ? 'All' : filters.status.charAt(0).toUpperCase() + filters.status.slice(1)}
                  <ChevronDown className="w-4 h-4" />
                </Button>
              }
              items={[
                { label: 'All', value: 'all' },
                { label: 'Completed', value: 'completed' },
                { label: 'Failed', value: 'failed' },
                { label: 'Pending', value: 'pending' },
              ]}
              onSelect={(value) => setFilters(prev => ({ ...prev, status: value as 'all' | 'completed' | 'failed' | 'pending' }))}
              value={filters.status}
            />
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="flex items-center gap-4 p-4">
                    <div className="w-10 h-10 rounded-full bg-gray-200" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-1/4 bg-gray-200 rounded" />
                      <div className="h-3 w-1/2 bg-gray-200 rounded" />
                    </div>
                    <div className="w-24 h-6 bg-gray-200 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredScans.length === 0 ? (
            <div className="text-center py-12">
              <History className="mx-auto w-12 h-12 text-gray-300 mb-4" />
              <h3 className="text-lg font-medium text-gray-900">No scans found</h3>
              <p className="text-gray-500 mt-1">Try adjusting your filters or scan a patient's NFC card</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full" role="table">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left p-3 font-medium text-gray-500">Patient</th>
                      <th className="text-left p-3 font-medium text-gray-500">Date & Time</th>
                      <th className="text-left p-3 font-medium text-gray-500">Location</th>
                      <th className="text-left p-3 font-medium text-gray-500">Status</th>
                      <th className="text-left p-3 font-medium text-gray-500">Type</th>
                      <th className="text-right p-3 font-medium text-gray-500">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {paginatedScans.map((scan) => (
                      <tr key={scan.id} className="hover:bg-gray-50 transition-colors">
                        <td className="p-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-medical-100 flex items-center justify-center">
                              <User className="w-5 h-5 text-medical-600" />
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{scan.patientName}</p>
                              <p className="text-sm text-gray-500">
                                {scan.purposeLabel} • {scan.nfcCardId}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="text-sm text-gray-900">{formatDateTime(scan.scannedAt)}</div>
                          <div className="text-xs text-gray-500">{formatRelativeTime(scan.scannedAt)}</div>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1 text-sm text-gray-600">
                            {scan.location && (
                              <>
                                <MapPin className="w-3 h-3 text-gray-400" />
                                <span>{scan.location}</span>
                              </>
                            )}
                            {!scan.location && <span className="text-gray-400">Not specified</span>}
                          </div>
                        </td>
                        <td className="p-3">
                          <StatusBadge status={scan.status} />
                        </td>
                        <td className="p-3">
                          <span className={cn('font-medium', scan.purposeLabel === 'Emergency' ? 'text-red-600' : 'text-medical-600')}>{scan.purposeLabel}</span>
                        </td>
                        <td className="p-3 text-right">
                          <Dropdown
                            trigger={
                              <button className="p-2 rounded hover:bg-gray-100" aria-label="More options">
                                <MoreVertical className="w-4 h-4 text-gray-400" />
                              </button>
                            }
                            items={[
                              { label: 'View Details', value: 'view', icon: <Eye className="w-4 h-4" /> },
                              ...(scan.accessRequestId ? [
                                { label: 'View Access Request', value: 'request', icon: <FileText className="w-4 h-4" /> },
                              ] : []),
                            ]}
                            onSelect={(value) => {
                              if (value === 'view') {
                                setSelectedScan(scan)
                                setDetailModalOpen(true)
                              }
                            }}
                            align="right"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-100">
                  <p className="text-sm text-gray-500">
                    Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredScans.length)} of {filteredScans.length} scans
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <span className="px-3 text-sm text-gray-600">Page {currentPage} of {totalPages}</span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <ScanDetailModal
        isOpen={detailModalOpen}
        onClose={() => { setDetailModalOpen(false); setSelectedScan(null); }}
        scan={selectedScan}
      />
    </div>
  )
}


interface ScanDetailModalProps {
  isOpen: boolean
  onClose: () => void
  scan: {
    id: string
    patientName: string
    purposeLabel: string
    nfcCardId: string
    scannedAt: string
    location?: string
    deviceInfo?: string
    accessRequestId?: string
    status: string
  } | null
}

function ScanDetailModal({ isOpen, onClose, scan }: ScanDetailModalProps) {
  if (!isOpen || !scan) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Scan Details"
      size="lg"
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-medical-100 flex items-center justify-center">
              <User className="w-8 h-8 text-medical-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">{scan.patientName}</h3>
              <p className="text-gray-500">{scan.purposeLabel} • {scan.nfcCardId}</p>
            </div>
          </div>
          <StatusBadge status={scan.status} />
        </div>

        <Card className="p-4 bg-gray-50">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <DetailItem label="Scan ID" value={scan.id} />
            <DetailItem label="Date & Time" value={formatDateTime(scan.scannedAt)} />
            <DetailItem label="Relative Time" value={formatRelativeTime(scan.scannedAt)} />
            <DetailItem label="Location" value={scan.location || 'Not specified'} icon={<MapPin className="w-4 h-4" />} />
            <DetailItem label="Device Info" value={scan.deviceInfo || 'Not available'} icon={<Wifi className="w-4 h-4" />} />
            <DetailItem label="Request type" value={scan.purposeLabel} icon={<FileText className="w-4 h-4" />} />
            {scan.accessRequestId && (
              <DetailItem label="Access Request ID" value={scan.accessRequestId} icon={<Key className="w-4 h-4" />} />
            )}
          </div>
        </Card>

        <div className="p-4 bg-alert-50 border border-alert-100 rounded-xl">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-alert-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium text-alert-900">Audit Trail Entry</p>
              <p className="text-sm text-alert-700 mt-1">
                This scan has been logged in the audit trail for compliance and security purposes.
                All access events are recorded with timestamp, location, and device information.
              </p>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-gray-100">
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>
      </div>
    </Modal>
  )
}

interface DetailItemProps {
  label: string
  value: string
  icon?: React.ReactNode
}

function DetailItem({ label, value, icon }: DetailItemProps) {
  return (
    <div className="flex items-start gap-3">
      {icon && <div className="w-8 h-8 rounded-lg bg-medical-100 flex items-center justify-center text-medical-600 flex-shrink-0">{icon}</div>}
      <div className="flex-1">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</p>
        <p className="font-medium text-gray-900 mt-0.5 font-mono text-sm">{value}</p>
      </div>
    </div>
  )
}

