import { useState, useEffect } from 'react'
import {
  Wifi,
  Scan,
  X,
  CheckCircle,
  User,
  Building,
  Eye,
  RefreshCw,
  AlertCircle,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { StatusBadge } from '../../components/ui/Badge'
import { Modal } from '../../components/ui/Modal'
import { Progress } from '../../components/ui/Progress'
import { useAuthStore } from '../../stores/authStore'
import { useAccessStore } from '../../stores/accessStore'
import { doctorApi } from '../../lib/api'
import { formatRelativeTime, formatDateTime } from '../../lib/utils'
import { cn } from '../../lib/utils'
import toast from 'react-hot-toast'

export function DoctorScan() {
  const { doctorProfile: _doctorProfile } = useAuthStore()
  const { addNFCScanEvent } = useAccessStore()
  const [scanMode, setScanMode] = useState<'manual' | 'camera'>('manual')
  const [nfcCardId, setNfcCardId] = useState('')
  const [location, setLocation] = useState('')
  const [isScanning, setIsScanning] = useState(false)
  const [scanResult, setScanResult] = useState<{
    accessRequest: {
      id: string
      patientName: string
      patientAge: number
      status: string
      requestedFiles: string[]
      expiresAt: string
    }
    scanEvent: {
      id: string
      scannedAt: string
      location?: string
    }
  } | null>(null)
  const [showResultModal, setShowResultModal] = useState(false)
  const [recentScans, setRecentScans] = useState<Array<{
    id: string
    patientName: string
    patientAge: number
    scannedAt: string
    location?: string
    status: string
  }>>([])

  useEffect(() => {
    loadRecentScans()
  }, [])

  const loadRecentScans = async () => {
    try {
      const response = await doctorApi.getScanHistory()
      if (response.success && response.data) {
        setRecentScans(response.data.map(scan => ({
          id: scan.id,
          patientName: 'Patient', // Would come from API
          patientAge: 0,
          scannedAt: scan.scannedAt,
          location: scan.location,
          status: scan.accessRequestId ? 'completed' : 'failed',
        })))
      }
    } catch (error) {
      // Ignore error for demo
    }
  }

  const handleManualScan = async () => {
    if (!nfcCardId.trim()) {
      toast.error('Please enter NFC Card ID')
      return
    }

    setIsScanning(true)
    try {
      const response = await doctorApi.scanNFC(nfcCardId.trim(), location.trim() || undefined)
      if (response.success && response.data) {
        const { accessRequest, scanEvent } = response.data
        setScanResult({
          accessRequest: {
            id: accessRequest.id,
            patientName: 'Patient Name', // Would come from API
            patientAge: 35,
            status: accessRequest.status,
            requestedFiles: accessRequest.requestedFiles,
            expiresAt: accessRequest.expiresAt,
          },
          scanEvent: {
            id: scanEvent.id,
            scannedAt: scanEvent.scannedAt,
            location: scanEvent.location,
          },
        })
        addNFCScanEvent(scanEvent)
        toast.success('NFC card scanned successfully')
        setShowResultModal(true)
        setNfcCardId('')
        setLocation('')
        loadRecentScans()
      }
    } catch (error) {
      toast.error('Scan failed. Please check the NFC Card ID and try again.')
    } finally {
      setIsScanning(false)
    }
  }

  const handleCameraScan = () => {
    // In a real app, this would use Web NFC API or a camera-based scanner
    toast('Camera-based NFC scanning requires Web NFC API support', { icon: 'ℹ️' })
    // Simulate a scan for demo
    setTimeout(() => {
      setNfcCardId('NFC-' + Math.random().toString(36).substr(2, 12).toUpperCase())
      toast.success('NFC card detected!')
    }, 1000)
  }

  const handleViewFiles = async () => {
    if (!scanResult) return
    try {
      const response = await doctorApi.getApprovedFiles(scanResult.accessRequest.id)
      if (response.success && response.data) {
        // Navigate to files view or show in modal
        toast.success(`${response.data.length} files available for viewing`)
      }
    } catch (error) {
      toast.error('Failed to load files')
    }
  }

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">Scan NFC Card</h1>
          <p className="text-gray-600 mt-1">Scan a patient's NFC wristband to request access to their medical records</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={loadRecentScans}>
            Refresh History
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Scan Patient NFC Card</CardTitle>
            <CardDescription>Enter the NFC Card ID manually or use camera scanning</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex gap-2" role="tablist" aria-label="Scan method">
              <button
                role="tab"
                aria-selected={scanMode === 'manual'}
                onClick={() => setScanMode('manual')}
                className={cn(
                  'flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all',
                  scanMode === 'manual'
                    ? 'bg-medical-50 text-medical-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                )}
              >
                <Wifi className="w-4 h-4 inline mr-2" /> Manual Entry
              </button>
              <button
                role="tab"
                aria-selected={scanMode === 'camera'}
                onClick={() => setScanMode('camera')}
                className={cn(
                  'flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all',
                  scanMode === 'camera'
                    ? 'bg-medical-50 text-medical-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                )}
              >
                <Scan className="w-4 h-4 inline mr-2" /> Camera Scan
              </button>
            </div>

            {scanMode === 'manual' && (
              <div className="space-y-4">
                <Input
                  label="NFC Card ID"
                  placeholder="NFC-XXXX-XXXX-XXXX"
                  value={nfcCardId}
                  onChange={(e) => setNfcCardId(e.target.value.toUpperCase())}
                  leftIcon={<Wifi className="w-5 h-5" />}
                  autoComplete="off"
                  autoFocus
                />
                <Input
                  label="Location (Optional)"
                  placeholder="Emergency Room, Ward 3, etc."
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  leftIcon={<Building className="w-5 h-5" />}
                />
                <Button
                  className="w-full"
                  size="lg"
                  onClick={handleManualScan}
                  loading={isScanning}
                  leftIcon={<Wifi className="w-5 h-5" />}
                >
                  {isScanning ? 'Scanning...' : 'Scan NFC Card'}
                </Button>
              </div>
            )}

            {scanMode === 'camera' && (
              <div className="space-y-4 text-center py-8">
                <div className="relative">
                  <div className="w-48 h-48 mx-auto rounded-2xl border-4 border-dashed border-medical-300 bg-medical-50 flex items-center justify-center">
                    <div className="text-center">
                      <Wifi className="w-16 h-16 text-medical-300 mx-auto mb-4 animate-pulse" />
                      <p className="text-gray-600">Position NFC card within frame</p>
                      <p className="text-sm text-gray-400 mt-1">Web NFC API required</p>
                    </div>
                  </div>
                  <div className="absolute -top-4 -right-4 w-8 h-8 rounded-full bg-medical-600 text-white flex items-center justify-center animate-pulse">
                    <span className="text-sm font-bold">NFC</span>
                  </div>
                </div>
                <Button
                  className="w-full"
                  size="lg"
                  onClick={handleCameraScan}
                  loading={isScanning}
                  leftIcon={<Scan className="w-5 h-5" />}
                >
                  {isScanning ? 'Scanning...' : 'Start Camera Scan'}
                </Button>
                <p className="text-sm text-gray-500">
                  Or <button onClick={() => setScanMode('manual')} className="text-medical-600 hover:underline">enter manually</button>
                </p>
              </div>
            )}

            <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
              <h4 className="font-medium text-gray-900 flex items-center gap-2">
                <Info className="w-5 h-5 text-medical-600" />
                How Scanning Works
              </h4>
              <ul className="mt-3 space-y-2 text-sm text-gray-600">
                <li className="flex items-center gap-2">1. Patient taps their NFC wristband on your reader</li>
                <li className="flex items-center gap-2">2. System creates an access request automatically</li>
                <li className="flex items-center gap-2">3. Patient receives OTP to approve the request</li>
                <li className="flex items-center gap-2">4. Once approved, you can view authorized files</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="w-5 h-5 text-medical-600" />
              Recent Scans
            </CardTitle>
            <CardDescription>Your latest NFC scan activity</CardDescription>
          </CardHeader>
          <CardContent>
            {recentScans.length === 0 ? (
              <div className="text-center py-8">
                <Wifi className="mx-auto w-12 h-12 text-gray-300 mb-4" />
                <h3 className="text-lg font-medium text-gray-900">No scans yet</h3>
                <p className="text-gray-500 mt-1">Scan your first patient NFC card</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentScans.slice(0, 10).map((scan) => (
                  <div key={scan.id} className="p-3 rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-medical-100 flex items-center justify-center">
                          <User className="w-5 h-5 text-medical-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{scan.patientName}</p>
                          <p className="text-sm text-gray-500">{scan.patientAge} years • {scan.location || 'Unknown location'}</p>
                        </div>
                      </div>
                      <StatusBadge status={scan.status} />
                    </div>
                    <p className="text-xs text-gray-400 mt-1">{formatRelativeTime(scan.scannedAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ScanResultModal
        isOpen={showResultModal}
        onClose={() => setShowResultModal(false)}
        result={scanResult}
        onViewFiles={handleViewFiles}
      />
    </div>
  )
}

import { Info, History } from 'lucide-react'

interface ScanResultModalProps {
  isOpen: boolean
  onClose: () => void
  result: {
    accessRequest: {
      id: string
      patientName: string
      patientAge: number
      status: string
      requestedFiles: string[]
      expiresAt: string
    }
    scanEvent: {
      id: string
      scannedAt: string
      location?: string
    }
  } | null
  onViewFiles: () => void
}

function ScanResultModal({ isOpen, onClose, result, onViewFiles }: ScanResultModalProps) {
  if (!isOpen || !result) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Scan Successful"
      description="Access request created and sent to patient for approval"
      size="lg"
    >
      <div className="space-y-6">
        <div className="text-center py-4">
          <div className="w-16 h-16 rounded-full bg-primary-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-primary-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900">Access Request Sent</h3>
          <p className="text-gray-500 mt-1">Waiting for patient approval via OTP</p>
        </div>

        <Card className="p-4 bg-gray-50">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Patient</p>
              <p className="font-medium text-gray-900">{result.accessRequest.patientName}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Age</p>
              <p className="font-medium text-gray-900">{result.accessRequest.patientAge} years</p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Files Requested</p>
              <p className="font-medium text-gray-900">
                {result.accessRequest.requestedFiles.includes('all') ? 'All Files' : `${result.accessRequest.requestedFiles.length} files`}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Expires</p>
              <p className="font-medium text-gray-900">{formatDateTime(result.accessRequest.expiresAt)}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Scanned At</p>
              <p className="font-medium text-gray-900">{formatRelativeTime(result.scanEvent.scannedAt)}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Location</p>
              <p className="font-medium text-gray-900">{result.scanEvent.location || 'Not specified'}</p>
            </div>
          </div>
        </Card>

        <div className="p-4 bg-alert-50 border border-alert-100 rounded-xl">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-alert-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium text-alert-900">Patient Approval Required</p>
              <p className="text-sm text-alert-700 mt-1">
                The patient will receive an OTP on their registered phone/email. Once they approve,
                you'll be able to view the authorized files. Request expires in 24 hours.
              </p>
            </div>
          </div>
        </div>

        <Progress value={0} max={100} label="Waiting for patient response" animated className="mt-4" />

        <div className="flex gap-3 pt-4 border-t border-gray-100">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            <X className="w-4 h-4 mr-2" />
            Close
          </Button>
          <Button variant="primary" className="flex-1" onClick={onViewFiles} leftIcon={<Eye className="w-4 h-4" />}>
            View Files (when approved)
          </Button>
        </div>
      </div>
    </Modal>
  )
}