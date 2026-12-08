import { useCallback, useEffect, useState } from 'react'
import {
  Key,
  XCircle,
  Eye,
  MoreVertical,
  FileText,
  Plus,
  Download,
} from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { Dropdown } from '../../components/ui/Dropdown'
import { Tabs, TabPanel, TabPanels } from '../../components/ui/Tabs'
import { Modal } from '../../components/ui/Modal'
import { useAccessStore } from '../../stores/accessStore'
import { useAuthStore } from '../../stores/authStore'
import { doctorApi } from '../../lib/api'
import { formatRelativeTime, formatDateTime } from '../../lib/utils'
import { cn } from '../../lib/utils'
import { Link } from 'react-router-dom'
import type { AccessRequest } from '../../types'
import toast from 'react-hot-toast'

const statusTabs: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'otp_sent', label: 'OTP Sent' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'expired', label: 'Expired' },
]

export function DoctorAccessRequests() {
  const { doctorProfile: _doctorProfile } = useAuthStore()
  const { outgoingRequests, setOutgoingRequests, updateAccessRequest } = useAccessStore()
  const [activeTab, setActiveTab] = useState<string>('all')
  const [isLoading, setIsLoading] = useState(true)
  const [selectedRequest, setSelectedRequest] = useState<AccessRequest | null>(null)
  const [filesModalOpen, setFilesModalOpen] = useState(false)
  const [approvedFiles, setApprovedFiles] = useState<Array<{
    id: string
    name: string
    category: string
    size: number
    uploadedAt: string
  }>>([])


  const loadRequests = useCallback(async () => {
    try {
      const response = await doctorApi.getAccessRequests()
      if (response.success && response.data) {
        setOutgoingRequests(response.data)
      }
    } catch (error) {
      toast.error('Failed to load access requests')
    } finally {
      setIsLoading(false)
    }
  }, [setIsLoading, setOutgoingRequests])

  useEffect(() => {
    loadRequests()
  }, [loadRequests])

  const filteredRequests = outgoingRequests.filter((request) => {
    if (activeTab === 'all') return true
    return request.status === activeTab
  })

  const handleViewFiles = async (requestId: string) => {
    try {
      const response = await doctorApi.getApprovedFiles(requestId)
      if (response.success && response.data) {
        setApprovedFiles(response.data)
        setFilesModalOpen(true)
      }
    } catch (error) {
      toast.error('Failed to load approved files')
    }
  }

  const handleRevoke = async (requestId: string) => {
    if (!confirm('Are you sure you want to revoke access? This will immediately remove the patient\'s access to your files.')) {
      return
    }
    try {
      await doctorApi.revokeAccess(requestId)
      updateAccessRequest(requestId, { status: 'revoked' })
      toast.success('Access revoked successfully')
    } catch (error) {
      toast.error('Failed to revoke access')
    }
  }

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">Access Requests</h1>
          <p className="text-gray-600 mt-1">Manage your patient access requests</p>
        </div>
        <Link to="/doctor/scan">
          <Button leftIcon={<Plus className="w-4 h-4" />}>New Request</Button>
        </Link>
      </div>

      <Tabs tabs={statusTabs} activeTab={activeTab} onChange={setActiveTab} className="mb-4" />

      <TabPanels>
        {statusTabs.map(tab => (
          <TabPanel key={tab.id} id={tab.id} activeTab={activeTab}>
            <RequestList
              requests={filteredRequests}
              onViewFiles={handleViewFiles}
              onRevoke={handleRevoke}
              onView={(req) => setSelectedRequest(req)}
              isLoading={isLoading}
            />
          </TabPanel>
        ))}
      </TabPanels>

      <FilesModal
        isOpen={filesModalOpen}
        onClose={() => { setFilesModalOpen(false); setApprovedFiles([]); }}
        files={approvedFiles}
        request={selectedRequest}
      />
    </div>
  )
}

interface RequestListProps {
  requests: AccessRequest[]
  onViewFiles: (id: string) => void
  onRevoke: (id: string) => void
  onView: (request: AccessRequest) => void
  isLoading: boolean
}

function RequestList({ requests, onViewFiles, onRevoke, onView, isLoading }: RequestListProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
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
    )
  }

  if (requests.length === 0) {
    return (
      <div className="text-center py-12">
        <Key className="mx-auto w-12 h-12 text-gray-300 mb-4" />
        <h3 className="text-lg font-medium text-gray-900">No access requests</h3>
        <p className="text-gray-500 mt-1">
          Scan a patient's NFC card to create a new access request
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {requests.map((request) => (
        <AccessRequestCard
          key={request.id}
          request={request}
          onViewFiles={onViewFiles}
          onRevoke={onRevoke}
          onView={onView}
        />
      ))}
    </div>
  )
}

interface AccessRequestCardProps {
  request: AccessRequest
  onViewFiles: (id: string) => void
  onRevoke: (id: string) => void
  onView: (request: AccessRequest) => void
}

function AccessRequestCard({ request, onViewFiles, onRevoke, onView }: AccessRequestCardProps) {
  const isActive = request.status === 'approved'
  const isPending = request.status === 'pending' || request.status === 'otp_sent'

  return (
    <Card className="p-4 hover:shadow-card-hover transition-shadow">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-medical-100 flex items-center justify-center flex-shrink-0">
            <span className="text-2xl">👤</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h3 className="font-semibold text-gray-900">Patient #{request.patientId.slice(0, 8)}</h3>
              <StatusBadge status={request.status} />
            </div>
            <p className="text-sm text-gray-500 flex items-center gap-2 mt-0.5">
              <span>Requested {formatRelativeTime(request.requestedAt)}</span>
              <span className="text-gray-300">•</span>
              <span>Expires {formatDateTime(request.expiresAt)}</span>
            </p>
            <div className="flex items-center gap-2 mt-2 text-sm text-gray-600">
              <span className="font-medium">{request.requestedFiles.length} file{request.requestedFiles.length !== 1 ? 's' : ''} requested</span>
              {request.requestedFiles.includes('all') && (
                <Badge variant="gray" size="sm">All Files</Badge>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {isActive && (
            <>
              <Button
                variant="primary"
                size="sm"
                onClick={() => onViewFiles(request.id)}
                leftIcon={<Eye className="w-4 h-4" />}
              >
                View Files
              </Button>
              <Button variant="danger" size="sm" onClick={() => onRevoke(request.id)} leftIcon={<XCircle className="w-4 h-4" />}>
                Revoke
              </Button>
            </>
          )}
          {isPending && (
            <Badge variant="alert" dot>Waiting for approval</Badge>
          )}
          {request.status === 'rejected' && (
            <Badge variant="danger" dot>Rejected</Badge>
          )}
          {request.status === 'expired' && (
            <Badge variant="gray" dot>Expired</Badge>
          )}
          {request.status === 'revoked' && (
            <Badge variant="gray" dot>Revoked</Badge>
          )}
          <Dropdown
            trigger={
              <button className="p-2 rounded hover:bg-gray-100" aria-label="More options">
                <MoreVertical className="w-4 h-4 text-gray-400" />
              </button>
            }
            items={[
              { label: 'View Details', value: 'view', icon: <Eye className="w-4 h-4" /> },
              ...(isActive ? [
                { label: 'View Files', value: 'files', icon: <FileText className="w-4 h-4" /> },
                { label: 'Revoke Access', value: 'revoke', icon: <XCircle className="w-4 h-4" />, danger: true },
              ] : []),
            ]}
            onSelect={(value) => {
              if (value === 'view') onView(request)
              else if (value === 'files') onViewFiles(request.id)
              else if (value === 'revoke') onRevoke(request.id)
            }}
            align="right"
          />
        </div>
      </div>

      {request.rejectionReason && (
        <div className="mt-3 p-3 bg-red-50 rounded-lg border border-red-100">
          <p className="text-sm text-red-700">
            <strong>Rejection reason:</strong> {request.rejectionReason}
          </p>
        </div>
      )}

      {request.approvedFiles && request.approvedFiles.length > 0 && (
        <div className="mt-3 p-3 bg-primary-50 rounded-lg border border-primary-100">
          <p className="text-sm text-primary-700">
            <strong>Approved files:</strong> {request.approvedFiles.length === 1 && request.approvedFiles[0] === 'all' ? 'All files' : `${request.approvedFiles.length} file(s)`}
          </p>
        </div>
      )}
    </Card>
  )
}

interface FilesModalProps {
  isOpen: boolean
  onClose: () => void
  files: Array<{
    id: string
    name: string
    category: string
    size: number
    uploadedAt: string
  }>
  request: AccessRequest | null
}

function FilesModal({ isOpen, onClose, files, request }: FilesModalProps) {
  if (!isOpen) return null

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      lab_results: 'bg-blue-100 text-blue-800',
      imaging: 'bg-purple-100 text-purple-800',
      prescriptions: 'bg-green-100 text-green-800',
      discharge_summary: 'bg-orange-100 text-orange-800',
      insurance: 'bg-indigo-100 text-indigo-800',
      vaccination: 'bg-pink-100 text-pink-800',
      other: 'bg-gray-100 text-gray-800',
    }
    return colors[category] || 'bg-gray-100 text-gray-800'
  }

  const getCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      lab_results: 'Lab Results',
      imaging: 'Imaging',
      prescriptions: 'Prescriptions',
      discharge_summary: 'Discharge Summary',
      insurance: 'Insurance',
      vaccination: 'Vaccination',
      other: 'Other',
    }
    return labels[category] || category
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Approved Files - Patient #${request?.patientId.slice(0, 8) || 'Unknown'}`}
      size="xl"
    >
      <div className="space-y-4 max-h-96 overflow-y-auto">
        {files.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="mx-auto w-12 h-12 text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-900">No files available</h3>
            <p className="text-gray-500 mt-1">The patient hasn't approved any files yet</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {files.map((file) => (
              <div
                key={file.id}
                className="p-3 rounded-lg border border-gray-100 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', getCategoryColor(file.category))}>
                    <span className="text-xl">{file.category === 'lab_results' ? '🧪' : file.category === 'imaging' ? '🩻' : '📄'}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 truncate">{file.name}</p>
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Badge variant="default" className={getCategoryColor(file.category)} size="sm">
                        {getCategoryLabel(file.category)}
                      </Badge>
                      <span>Uploaded {formatRelativeTime(file.uploadedAt)}</span>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" leftIcon={<Download className="w-4 h-4" />}>
                    Download
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="flex justify-end pt-4 border-t border-gray-100">
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  )
}