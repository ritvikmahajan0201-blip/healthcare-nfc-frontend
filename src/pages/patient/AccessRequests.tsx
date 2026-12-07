import { useState, useEffect } from 'react'
import {
  Key,
  Shield,
  Mail,
  Eye,
  MoreVertical,
  XCircle,
} from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { Dropdown } from '../../components/ui/Dropdown'
import { Modal } from '../../components/ui/Modal'
import { Tabs, TabPanel, TabPanels } from '../../components/ui/Tabs'
import { useAccessStore } from '../../stores/accessStore'
import type { AccessRequest } from '../../types'
import { patientApi } from '../../lib/api'
import { formatRelativeTime, formatDateTime } from '../../lib/utils'
import { cn } from '../../lib/utils'
import toast from 'react-hot-toast'

const statusTabs: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'otp_sent', label: 'OTP Sent' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'expired', label: 'Expired' },
]

export function PatientAccessRequests() {
  const { incomingRequests, setIncomingRequests, updateAccessRequest } = useAccessStore()
  const [activeTab, setActiveTab] = useState<string>('all')
  const [isLoading, setIsLoading] = useState(true)
  const [selectedRequest, setSelectedRequest] = useState<typeof incomingRequests[0] | null>(null)
  const [otpModalOpen, setOtpModalOpen] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [_isSendingOtp, setIsSendingOtp] = useState(false)
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false)
  const [approveModalOpen, setApproveModalOpen] = useState(false)
  const [selectedFilesForApproval, setSelectedFilesForApproval] = useState<string[]>([])
  const [rejectReason, setRejectReason] = useState('')

  useEffect(() => {
    loadRequests()
  }, [])

  const loadRequests = async () => {
    try {
      const response = await patientApi.getAccessRequests()
      if (response.success && response.data) {
        setIncomingRequests(response.data)
      }
    } catch (error) {
      toast.error('Failed to load access requests')
    } finally {
      setIsLoading(false)
    }
  }

  const filteredRequests = incomingRequests.filter((request) => {
    if (activeTab === 'all') return true
    return request.status === activeTab
  })

  const pendingCount = incomingRequests.filter(r => r.status === 'pending' || r.status === 'otp_sent').length

  const handleSendOTP = async (requestId: string) => {
    setIsSendingOtp(true)
    try {
      const response = await patientApi.sendOTPForAccess(requestId)
      if (response.success) {
        updateAccessRequest(requestId, { status: 'otp_sent' })
        toast.success('OTP sent to your registered phone/email')
        setSelectedRequest(incomingRequests.find(r => r.id === requestId) || null)
        setOtpModalOpen(true)
      }
    } catch (error) {
      toast.error('Failed to send OTP')
    } finally {
      setIsSendingOtp(false)
    }
  }

  const handleVerifyOTP = async () => {
    if (!selectedRequest || otpCode.length !== 6) return
    setIsVerifyingOtp(true)
    try {
      const response = await patientApi.verifyAccessOTP(selectedRequest.id, otpCode)
      if (response.success && response.data) {
        updateAccessRequest(selectedRequest.id, { ...response.data, status: 'approved' })
        toast.success('Access approved! Doctor can now view approved files.')
        setOtpModalOpen(false)
        setOtpCode('')
        setSelectedRequest(null)
        setApproveModalOpen(true)
      }
    } catch (error) {
      toast.error('Invalid OTP. Please try again.')
    } finally {
      setIsVerifyingOtp(false)
    }
  }

  const handleApprove = async () => {
    if (!selectedRequest) return
    try {
      const response = await patientApi.respondToAccessRequest(selectedRequest.id, 'approve', {
        approvedFiles: selectedFilesForApproval.length > 0 ? selectedFilesForApproval : ['all'],
      })
      if (response.success) {
        updateAccessRequest(selectedRequest.id, { status: 'approved', approvedFiles: selectedFilesForApproval })
        toast.success('Access granted successfully')
        setApproveModalOpen(false)
        setSelectedFilesForApproval([])
        setSelectedRequest(null)
      }
    } catch (error) {
      toast.error('Failed to approve access')
    }
  }

  const handleReject = async (requestId: string) => {
    if (!rejectReason.trim()) {
      toast.error('Please provide a reason for rejection')
      return
    }
    try {
      const response = await patientApi.respondToAccessRequest(requestId, 'reject', {
        rejectionReason: rejectReason,
      })
      if (response.success) {
        updateAccessRequest(requestId, { status: 'rejected', rejectionReason: rejectReason })
        toast.success('Access request rejected')
        setRejectReason('')
        setSelectedRequest(null)
      }
    } catch (error) {
      toast.error('Failed to reject request')
    }
  }

  const openRejectModal = (request: typeof incomingRequests[0]) => {
    setSelectedRequest(request)
    // Show reject confirmation in a simple way
    if (confirm(`Reject access request from ${request.doctorName}?`)) {
      const reason = prompt('Please provide a reason for rejection:')
      if (reason) {
        setRejectReason(reason)
        handleReject(request.id)
      }
    }
  }

  const handleFileSelection = (fileId: string) => {
    setSelectedFilesForApproval(prev =>
      prev.includes(fileId) ? prev.filter(f => f !== fileId) : [...prev, fileId]
    )
  }

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">Access Requests</h1>
          <p className="text-gray-600 mt-1">Manage doctor requests to view your medical records</p>
        </div>
        {pendingCount > 0 && (
          <Badge variant="alert" className="text-sm">
            {pendingCount} pending request{pendingCount !== 1 ? 's' : ''}
          </Badge>
        )}
      </div>

      <Tabs
        tabs={statusTabs}
        activeTab={activeTab}
        onChange={setActiveTab}
        className="mb-4"
      />

      <TabPanels>
        {statusTabs.map(tab => (
          <TabPanel key={tab.id} id={tab.id} activeTab={activeTab}>
            <RequestList
              requests={filteredRequests}
              onSendOTP={handleSendOTP}
              onReject={openRejectModal}
              onView={(req) => setSelectedRequest(req)}
              isLoading={isLoading}
              activeTab={activeTab}
            />
          </TabPanel>
        ))}
      </TabPanels>

      <OTPModal
        isOpen={otpModalOpen}
        onClose={() => { setOtpModalOpen(false); setOtpCode(''); setSelectedRequest(null); }}
        onVerify={handleVerifyOTP}
        otpCode={otpCode}
        setOtpCode={setOtpCode}
        isVerifying={isVerifyingOtp}
        request={selectedRequest}
      />

      <ApproveModal
        isOpen={approveModalOpen}
        onClose={() => { setApproveModalOpen(false); setSelectedFilesForApproval([]); setSelectedRequest(null); }}
        onApprove={handleApprove}
        request={selectedRequest}
        selectedFiles={selectedFilesForApproval}
        onFileToggle={handleFileSelection}
      />
    </div>
  )
}

interface RequestListProps {
  requests: AccessRequest[]
  onSendOTP: (id: string) => void
  onReject: (request: AccessRequest) => void
  onView: (request: AccessRequest) => void
  isLoading: boolean
  activeTab: string
}

function RequestList({ requests, onSendOTP, onReject, onView, isLoading, activeTab }: RequestListProps) {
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
        <Shield className="mx-auto w-12 h-12 text-gray-300 mb-4" />
        <h3 className="text-lg font-medium text-gray-900">No access requests</h3>
        <p className="text-gray-500 mt-1">
          {activeTab === 'all' ? 'No doctors have requested access to your records yet.' : `No ${activeTab.replace('_', ' ')} requests.`}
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
          onSendOTP={onSendOTP}
          onReject={onReject}
          onView={onView}
        />
      ))}
    </div>
  )
}

interface AccessRequestCardProps {
  request: AccessRequest
  onSendOTP: (id: string) => void
  onReject: (request: AccessRequest) => void
  onView: (request: AccessRequest) => void
}

function AccessRequestCard({ request, onSendOTP, onReject, onView }: AccessRequestCardProps) {
  const isPending = request.status === 'pending' || request.status === 'otp_sent'
  const isActionable = request.status === 'pending'
  const isOTPSent = request.status === 'otp_sent'

  return (
    <Card className="p-4 hover:shadow-card-hover transition-shadow">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-medical-100 flex items-center justify-center flex-shrink-0">
            <Mail className="w-6 h-6 text-medical-600" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h3 className="font-semibold text-gray-900">{request.doctorName}</h3>
              <StatusBadge status={request.status} />
            </div>
            <p className="text-sm text-gray-500 mt-0.5">
              {request.doctorSpecialization} • {request.hospital}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Requested {formatRelativeTime(request.requestedAt)} • Expires {formatDateTime(request.expiresAt)}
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
          {isActionable && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onSendOTP(request.id)}
                leftIcon={<Key className="w-4 h-4" />}
              >
                Send OTP
              </Button>
              <Button variant="danger" size="sm" onClick={() => onReject(request)}>
                Reject
              </Button>
            </>
          )}
          {isOTPSent && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => onView(request)}
              leftIcon={<Key className="w-4 h-4" />}
            >
              Verify OTP
            </Button>
          )}
          {request.status === 'approved' && (
            <Badge variant="success" dot>Access Granted</Badge>
          )}
          {request.status === 'rejected' && (
            <Badge variant="danger" dot>Rejected</Badge>
          )}
          {request.status === 'expired' && (
            <Badge variant="gray" dot>Expired</Badge>
          )}
          <Dropdown
            trigger={
              <button className="p-2 rounded hover:bg-gray-100" aria-label="More options">
                <MoreVertical className="w-4 h-4 text-gray-400" />
              </button>
            }
            items={[
              { label: 'View Details', value: 'view', icon: <Eye className="w-4 h-4" /> },
              ...(isPending ? [
                { label: 'Send OTP', value: 'otp', icon: <Key className="w-4 h-4" /> },
                { label: 'Reject', value: 'reject', icon: <XCircle className="w-4 h-4" />, danger: true },
              ] : []),
            ]}
            onSelect={(value) => {
              if (value === 'view') onView(request)
              else if (value === 'otp') onSendOTP(request.id)
              else if (value === 'reject') onReject(request)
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

interface OTPModalProps {
  isOpen: boolean
  onClose: () => void
  onVerify: () => void
  otpCode: string
  setOtpCode: (code: string) => void
  isVerifying: boolean
  request: {
    doctorName: string
    hospital: string
    otpExpiresAt?: string
  } | null
}

function OTPModal({ isOpen, onClose, onVerify, otpCode, setOtpCode, isVerifying, request }: OTPModalProps) {
  if (!isOpen || !request) return null

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && otpCode.length === 6) {
      onVerify()
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Verify OTP"
      description={`An OTP has been sent to approve access for ${request.doctorName} from ${request.hospital}`}
      size="sm"
    >
      <div className="space-y-4">
        <p className="text-gray-600">
          Enter the 6-digit code sent to your registered phone or email.
          {request.otpExpiresAt && <span className="ml-2">Expires {formatRelativeTime(request.otpExpiresAt)}</span>}
        </p>
        <div className="flex gap-3 justify-center" onKeyDown={handleKeyDown}>
          {[...Array(6)].map((_, i) => (
            <input
              key={i}
              type="text"
              maxLength={1}
              value={otpCode[i] || ''}
              onChange={(e) => {
                const newCode = otpCode.slice(0, i) + e.target.value + otpCode.slice(i + 1)
                setOtpCode(newCode)
                if (e.target.value && i < 5) {
                  ;(document.getElementById(`otp-${i + 1}`) as HTMLInputElement)?.focus()
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Backspace' && !e.currentTarget.value && i > 0) {
                  ;(document.getElementById(`otp-${i - 1}`) as HTMLInputElement)?.focus()
                }
              }}
              id={`otp-${i}`}
              className="w-12 h-12 text-center text-2xl font-mono border-2 rounded-lg focus:border-medical-500 focus:ring-2 focus:ring-medical-500/20 focus:outline-none"
              autoFocus={i === 0}
            />
          ))}
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button variant="primary" className="flex-1" onClick={onVerify} loading={isVerifying} disabled={otpCode.length !== 6}>
            Verify & Approve
          </Button>
        </div>
      </div>
    </Modal>
  )
}

interface ApproveModalProps {
  isOpen: boolean
  onClose: () => void
  onApprove: () => void
  request: {
    doctorName: string
    hospital: string
    requestedFiles: string[]
  } | null
  selectedFiles: string[]
  onFileToggle: (fileId: string) => void
}

function ApproveModal({ isOpen, onClose, onApprove, request, selectedFiles, onFileToggle }: ApproveModalProps) {
  if (!isOpen || !request) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Select Files to Share"
      description={`Choose which files ${request.doctorName} from ${request.hospital} can access`}
      size="lg"
    >
      <div className="space-y-4 max-h-96 overflow-y-auto">
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="select-all"
            checked={selectedFiles.length === request.requestedFiles.length || (request.requestedFiles.includes('all') && selectedFiles.length > 0)}
            onChange={(e) => {
              if (e.target.checked) {
                if (request.requestedFiles.includes('all')) {
                  // Handle all files case
                } else {
                  request.requestedFiles.forEach(f => onFileToggle(f))
                }
              } else {
                if (request.requestedFiles.includes('all')) {
                  // Clear selection
                } else {
                  request.requestedFiles.forEach(f => {
                    if (selectedFiles.includes(f)) onFileToggle(f)
                  })
                }
              }
            }}
            className="w-4 h-4 rounded border-gray-300 text-medical-600 focus:ring-medical-500"
          />
          <label htmlFor="select-all" className="text-sm font-medium text-gray-900 cursor-pointer">
            Select All Files
          </label>
        </div>

        {request.requestedFiles.includes('all') ? (
          <div className="text-center py-8 text-gray-500">
            <p>Doctor requested access to all files.</p>
            <p className="mt-1 text-sm">Approving will grant access to all your medical records.</p>
          </div>
        ) : (
          request.requestedFiles.map((fileId) => (
            <label
              key={fileId}
              className={cn(
                'flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors',
                selectedFiles.includes(fileId)
                  ? 'bg-medical-50 border-medical-200'
                  : 'border-gray-200 hover:bg-gray-50'
              )}
            >
              <input
                type="checkbox"
                checked={selectedFiles.includes(fileId)}
                onChange={() => onFileToggle(fileId)}
                className="w-4 h-4 rounded border-gray-300 text-medical-600 focus:ring-medical-500"
              />
              <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                <span className="text-xl">📄</span>
              </div>
              <div className="flex-1">
                <p className="font-medium text-gray-900">Medical Document</p>
                <p className="text-sm text-gray-500">File ID: {fileId}</p>
              </div>
            </label>
          ))
        )}
      </div>
      <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={onApprove}>
          Grant Access
        </Button>
      </div>
    </Modal>
  )
}