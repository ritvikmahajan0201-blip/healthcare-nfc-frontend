import { useState, useEffect } from 'react'
import {
  Wifi,
  Shield,
  Lock,
  Unlock,
  RefreshCw,
  QrCode,
  Download,
  Copy,
  Check,
  AlertTriangle,
  Info,
  Settings,
  Bell,
  Calendar,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Modal } from '../../components/ui/Modal'
import { useAuthStore } from '../../stores/authStore'
import { patientApi } from '../../lib/api'
import { formatDateTime, copyToClipboard } from '../../lib/utils'
import { cn } from '../../lib/utils'
import toast from 'react-hot-toast'

export function PatientNFC() {
  const { user, patientProfile } = useAuthStore()
  const [nfcInfo, setNfcInfo] = useState<{
    nfcCardId: string
    isActive: boolean
    lastScanned?: string
    scanCount: number
    expiresAt?: string
  } | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isActivating, setIsActivating] = useState(false)
  const [showQrModal, setShowQrModal] = useState(false)
  const [copiedId, setCopiedId] = useState(false)

  useEffect(() => {
    loadNFCInfo()
  }, [])

  const loadNFCInfo = async () => {
    try {
      const response = await patientApi.getNFCInfo()
      if (response.success && response.data) {
        setNfcInfo({
          nfcCardId: response.data.nfcCardId,
          isActive: response.data.isActive,
          lastScanned: '2024-01-15T10:30:00Z',
          scanCount: 12,
          expiresAt: '2025-01-15T00:00:00Z',
        })
      }
    } catch (error) {
      toast.error('Failed to load NFC card info')
    } finally {
      setIsLoading(false)
    }
  }

  const handleActivate = async () => {
    setIsActivating(true)
    try {
      await patientApi.activateNFC()
      setNfcInfo(prev => prev ? { ...prev, isActive: true } : null)
      toast.success('NFC card activated successfully')
    } catch (error) {
      toast.error('Failed to activate NFC card')
    } finally {
      setIsActivating(false)
    }
  }

  const handleDeactivate = async () => {
    setIsActivating(true)
    try {
      await patientApi.deactivateNFC()
      setNfcInfo(prev => prev ? { ...prev, isActive: false } : null)
      toast.success('NFC card deactivated')
    } catch (error) {
      toast.error('Failed to deactivate NFC card')
    } finally {
      setIsActivating(false)
    }
  }

  const handleCopyId = async () => {
    if (nfcInfo) {
      await copyToClipboard(nfcInfo.nfcCardId)
      setCopiedId(true)
      toast.success('NFC Card ID copied to clipboard')
      setTimeout(() => setCopiedId(false), 2000)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6 animate-in">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="p-6 animate-pulse">
              <div className="h-8 w-1/4 bg-gray-200 rounded mb-4" />
              <div className="h-12 w-1/2 bg-gray-200 rounded" />
            </Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">NFC Card</h1>
          <p className="text-gray-600 mt-1">Manage your NFC wristband for secure healthcare access</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" leftIcon={<QrCode className="w-4 h-4" />} onClick={() => setShowQrModal(true)}>
            Show QR Code
          </Button>
          <Button variant="secondary" leftIcon={<Settings className="w-4 h-4" />}>
            Settings
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2 p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className={cn(
                'w-16 h-16 rounded-2xl flex items-center justify-center',
                nfcInfo?.isActive ? 'bg-primary-100' : 'bg-gray-100'
              )}>
                <Wifi className={cn('w-8 h-8', nfcInfo?.isActive ? 'text-primary-600' : 'text-gray-400')} />
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-display font-bold text-gray-900">NFC Wristband</h2>
                  <Badge variant={nfcInfo?.isActive ? 'success' : 'gray'} dot>
                    {nfcInfo?.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <p className="text-gray-500 mt-1">Tap your wristband on any compatible device to share access</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {nfcInfo?.isActive ? (
                <Button variant="danger" onClick={handleDeactivate} loading={isActivating} leftIcon={<Lock className="w-4 h-4" />}>
                  Deactivate
                </Button>
              ) : (
                <Button variant="success" onClick={handleActivate} loading={isActivating} leftIcon={<Unlock className="w-4 h-4" />}>
                  Activate
                </Button>
              )}
            </div>
          </div>

          <div className="mt-6 p-4 bg-gray-50 rounded-xl">
            <h3 className="font-medium text-gray-900 mb-4">Card Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">NFC Card ID</label>
                <div className="flex items-center gap-2 mt-1">
                  <code className="font-mono text-sm text-gray-900 bg-white px-3 py-2 rounded-lg border flex-1">
                    {nfcInfo?.nfcCardId || 'NFC-XXXX-XXXX-XXXX'}
                  </code>
                  <Button variant="ghost" size="sm" onClick={handleCopyId} aria-label="Copy NFC Card ID">
                    {copiedId ? <Check className="w-4 h-4 text-primary-600" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Last Scanned</label>
                <p className="text-sm text-gray-900 mt-1 font-mono">
                  {nfcInfo?.lastScanned ? formatDateTime(nfcInfo.lastScanned) : 'Never'}
                </p>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Total Scans</label>
                <p className="text-sm text-gray-900 mt-1 font-mono">{nfcInfo?.scanCount || 0}</p>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Expires</label>
                <p className="text-sm text-gray-900 mt-1 font-mono">
                  {nfcInfo?.expiresAt ? formatDateTime(nfcInfo.expiresAt) : 'Never'}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-medical-600" />
              Security Features
            </CardTitle>
            <CardDescription>Your data is protected by multiple layers</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <SecurityFeature icon={Lock} title="End-to-End Encryption" description="All data encrypted in transit and at rest" />
            <SecurityFeature icon={Shield} title="Two-Factor Authentication" description="OTP required for every access request" />
            <SecurityFeature icon={Bell} title="Real-time Notifications" description="Instant alerts for every scan attempt" />
            <SecurityFeature icon={Calendar} title="Auto-Expiry" description="Access requests expire after 24 hours" />
            <SecurityFeature icon={RefreshCw} title="Revokable Access" description="Revoke access anytime from dashboard" />
            <SecurityFeature icon={AlertTriangle} title="Audit Trail" description="Complete log of all access events" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="w-5 h-5 text-medical-600" />
            How It Works
          </CardTitle>
          <CardDescription>Simple 3-step process for secure healthcare data sharing</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Step number={1} icon={Wifi} title="Doctor Scans" description="Doctor taps NFC reader with your wristband" />
            <Step number={2} icon={Bell} title="You Approve" description="Receive OTP on phone/email to approve access" />
            <Step number={3} icon={Shield} title="Access Granted" description="Doctor views approved files for limited time" />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-medical-50 border-medical-100">
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-medical-100 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-5 h-5 text-medical-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-medium text-medical-900">Important Security Notes</h3>
              <ul className="mt-2 space-y-1 text-sm text-medical-700">
                <li className="flex items-center gap-2">• Never share your NFC Card ID or OTP with anyone</li>
                <li className="flex items-center gap-2">• Always verify the doctor's identity before approving</li>
                <li className="flex items-center gap-2">• Deactivate card immediately if wristband is lost</li>
                <li className="flex items-center gap-2">• Access expires automatically after 24 hours</li>
                <li className="flex items-center gap-2">• You can revoke access anytime from the dashboard</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      <QRCodeModal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        nfcCardId={nfcInfo?.nfcCardId || 'NFC-XXXX-XXXX-XXXX'}
        patientName={patientProfile?.name || user?.name || 'Patient'}
      />
    </div>
  )
}

function SecurityFeature({ icon: Icon, title, description }: { icon: React.ComponentType<{ className?: string }>; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-lg bg-medical-100 flex items-center justify-center flex-shrink-0">
        <Icon className="w-4 h-4 text-medical-600" />
      </div>
      <div>
        <h4 className="font-medium text-gray-900">{title}</h4>
        <p className="text-sm text-gray-500">{description}</p>
      </div>
    </div>
  )
}

function Step({ number, icon: Icon, title, description }: { number: number; icon: React.ComponentType<{ className?: string }>; title: string; description: string }) {
  return (
    <div className="text-center">
      <div className="relative mb-4">
        <div className="w-16 h-16 rounded-full bg-medical-100 flex items-center justify-center mx-auto">
          <Icon className="w-7 h-7 text-medical-600" />
        </div>
        <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-medical-600 text-white font-bold text-lg flex items-center justify-center">
          {number}
        </div>
      </div>
      <h3 className="font-semibold text-gray-900">{title}</h3>
      <p className="text-sm text-gray-500 mt-1">{description}</p>
    </div>
  )
}

interface QRCodeModalProps {
  isOpen: boolean
  onClose: () => void
  nfcCardId: string
  patientName: string
}

function QRCodeModal({ isOpen, onClose, nfcCardId, patientName }: QRCodeModalProps) {
  const qrData = JSON.stringify({
    type: 'healthnfc',
    cardId: nfcCardId,
    name: patientName,
    timestamp: Date.now(),
  })

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="QR Code for NFC Card"
      description="Scan this QR code with a compatible NFC reader app"
      size="md"
    >
      <div className="text-center space-y-4">
        <div className="w-64 h-64 mx-auto bg-white p-4 rounded-lg border">
          <div className="w-full h-full bg-gray-100 rounded flex items-center justify-center">
            <div className="text-center p-4">
              <Wifi className="w-12 h-12 text-medical-600 mx-auto mb-2" />
              <p className="text-xs text-gray-500 font-mono">QR Code Placeholder</p>
              <p className="text-xs text-gray-400 mt-1">Integrate with QR library</p>
            </div>
          </div>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-medium text-gray-900">{patientName}</p>
          <p className="font-mono text-gray-500 truncate max-w-xs mx-auto">{nfcCardId}</p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" leftIcon={<Download className="w-4 h-4" />}>
            Download QR
          </Button>
          <Button variant="primary" className="flex-1" leftIcon={<Copy className="w-4 h-4" />} onClick={() => copyToClipboard(qrData)}>
            Copy Data
          </Button>
        </div>
      </div>
    </Modal>
  )
}