import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Plus, FileText, AlertTriangle, Stethoscope, RefreshCw, Clock, Eye, XCircle } from 'lucide-react'
import { Card, CardHeader, CardContent } from '../ui/Card'
import { Button } from '../ui/Button'
import { Badge, StatusBadge } from '../ui/Badge'
import { Modal, ConfirmDialog } from '../ui/Modal'
import { ScopedReportView } from './ScopedReportView'
import { doctorApi } from '../../lib/api'
import { useBodyParts } from '../../hooks/useBodyParts'
import { formatDateTime, formatRelativeTime } from '../../lib/utils'
import type { AccessPurpose, AccessRequest } from '../../types'

const POLL_MS = 15_000

/** A doctor's requests of one purpose, with live status and the report once approved */
export function DoctorRequestList({ purpose }: { purpose: AccessPurpose }) {
  const [requests, setRequests] = useState<AccessRequest[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [open, setOpen] = useState<AccessRequest | null>(null)
  const [cancelling, setCancelling] = useState<AccessRequest | null>(null)
  const [busy, setBusy] = useState(false)
  const { nameOf } = useBodyParts()
  const emergency = purpose === 'emergency'

  const load = useCallback(async (quiet = false) => {
    try {
      const res = await doctorApi.getAccessRequests(purpose)
      setRequests(res.data ?? [])
    } catch {
      if (!quiet) toast.error('Failed to load requests')
    } finally {
      setIsLoading(false)
    }
  }, [purpose])

  const waiting = useMemo(() => requests.some((r) => r.status === 'pending' || r.status === 'otp_sent'), [requests])

  useEffect(() => {
    load()
  }, [load])

  // While a patient has not answered yet, refresh quietly so approval shows up without reloading
  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => load(true), POLL_MS)
    return () => clearInterval(t)
  }, [waiting, load])

  const cancel = async () => {
    if (!cancelling) return
    setBusy(true)
    try {
      await doctorApi.revokeAccess(cancelling.id)
      toast.success(cancelling.status === 'approved' ? 'Access given up' : 'Request cancelled')
      setCancelling(null)
      load(true)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not cancel')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">{emergency ? 'Emergency access' : 'Diagnostic requests'}</h1>
          <p className="text-gray-600 mt-1">
            {emergency
              ? 'Full-body reports for life-threatening situations. The patient still approves, and every view is logged as critical.'
              : 'Ask for reports on specific body parts. You see only what the patient approves.'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => load()}>Refresh</Button>
          <Link to={`/doctor/scan?purpose=${purpose}`}>
            <Button variant={emergency ? 'danger' : 'primary'} leftIcon={emergency ? <AlertTriangle className="w-4 h-4" /> : <Plus className="w-4 h-4" />}>
              {emergency ? 'New emergency request' : 'New diagnostic request'}
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-0">
          {waiting && (
            <p className="flex items-center gap-1.5 text-sm text-gray-500">
              <Clock className="w-4 h-4" /> Waiting for patient approval. This list refreshes automatically.
            </p>
          )}
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="h-24 rounded-lg bg-gray-100 animate-pulse" />
          ) : requests.length === 0 ? (
            <div className="text-center py-12">
              {emergency ? <AlertTriangle className="mx-auto w-12 h-12 text-gray-300 mb-4" /> : <FileText className="mx-auto w-12 h-12 text-gray-300 mb-4" />}
              <h3 className="text-lg font-medium text-gray-900">No {emergency ? 'emergency' : 'diagnostic'} requests yet</h3>
              <p className="text-gray-500 mt-1">Scan a patient's card to start one.</p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {requests.map((r) => (
                <li key={r.id} className="py-4 flex flex-col md:flex-row md:items-center gap-3">
                  <div className={emergency ? 'w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center flex-shrink-0' : 'w-10 h-10 rounded-xl bg-medical-100 flex items-center justify-center flex-shrink-0'}>
                    {emergency ? <AlertTriangle className="w-5 h-5 text-red-600" /> : <Stethoscope className="w-5 h-5 text-medical-600" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-gray-900">{r.patientName ?? 'Patient'}</p>
                      <StatusBadge status={r.status} />
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {(r.bodyParts ?? []).map((b) => <Badge key={b} variant={b === 'full_body' ? 'danger' : 'gray'} size="sm">{nameOf(b)}</Badge>)}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Requested {formatRelativeTime(r.requestedAt)}
                      {r.status === 'approved' && r.accessExpiresAt && <> • access until {formatDateTime(r.accessExpiresAt)}</>}
                      {r.status === 'rejected' && r.rejectionReason && <> • patient said: “{r.rejectionReason}”</>}
                    </p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    {r.status === 'approved' && (
                      <Button size="sm" variant={emergency ? 'danger' : 'primary'} leftIcon={<Eye className="w-4 h-4" />} onClick={() => setOpen(r)}>
                        {emergency ? 'Open full-body report' : 'Open report'}
                      </Button>
                    )}
                    {['pending', 'otp_sent', 'approved'].includes(r.status) && (
                      <Button size="sm" variant="secondary" leftIcon={<XCircle className="w-4 h-4" />} onClick={() => setCancelling(r)}>
                        {r.status === 'approved' ? 'Done' : 'Cancel'}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Modal isOpen={open !== null} onClose={() => setOpen(null)} title={emergency ? 'Full-body report' : 'Diagnostic report'} size="xl">
        {open && <ScopedReportView requestId={open.id} />}
      </Modal>

      <ConfirmDialog
        isOpen={cancelling !== null}
        onClose={() => setCancelling(null)}
        onConfirm={cancel}
        title={cancelling?.status === 'approved' ? 'Finished with these records?' : 'Cancel this request?'}
        message={cancelling?.status === 'approved' ? 'Your access ends now. You would need a new approval to see them again.' : 'The patient will no longer be asked to approve it.'}
        confirmText={cancelling?.status === 'approved' ? 'End access' : 'Cancel request'}
        variant="danger"
        loading={busy}
      />
    </div>
  )
}
