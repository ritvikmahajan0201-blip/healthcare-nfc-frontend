import { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { AlertTriangle, Stethoscope, ShieldCheck, ShieldOff, Clock, CheckCircle, XCircle } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { Modal, ConfirmDialog } from '../../components/ui/Modal'
import { Input, Textarea } from '../../components/ui/Input'
import { useAccessStore } from '../../stores/accessStore'
import { useBodyParts } from '../../hooks/useBodyParts'
import { patientApi } from '../../lib/api'
import { formatDateTime, formatRelativeTime } from '../../lib/utils'
import type { AccessRequest } from '../../types'

const MAX_OTP_ATTEMPTS = 3
const OTP_LOCKOUT_MS = 60_000

type Tab = 'action' | 'active' | 'history'

const needsAction = (r: AccessRequest) => r.status === 'pending' || r.status === 'otp_sent'

export function PatientAccessRequests() {
  const { incomingRequests, setIncomingRequests, updateAccessRequest } = useAccessStore()
  const { nameOf } = useBodyParts()
  const [tab, setTab] = useState<Tab>('action')
  const [isLoading, setIsLoading] = useState(true)

  // consent (OTP) flow
  const [approving, setApproving] = useState<AccessRequest | null>(null)
  const [otpCode, setOtpCode] = useState('')
  const [sendingOtp, setSendingOtp] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [otpFailures, setOtpFailures] = useState(0)
  const [otpLockedUntil, setOtpLockedUntil] = useState(0)

  // decline / revoke
  const [declining, setDeclining] = useState<AccessRequest | null>(null)
  const [declineReason, setDeclineReason] = useState('')
  const [revoking, setRevoking] = useState<AccessRequest | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await patientApi.getAccessRequests()
      if (res.data) setIncomingRequests(res.data)
    } catch {
      toast.error('Failed to load access requests')
    } finally {
      setIsLoading(false)
    }
  }, [setIncomingRequests])

  useEffect(() => {
    load()
  }, [load])

  const lists = useMemo(() => ({
    action: incomingRequests.filter(needsAction),
    active: incomingRequests.filter((r) => r.status === 'approved'),
    history: incomingRequests.filter((r) => !needsAction(r) && r.status !== 'approved'),
  }), [incomingRequests])

  const startApproval = async (r: AccessRequest) => {
    setApproving(r)
    setOtpCode('')
    setSendingOtp(true)
    try {
      const res = await patientApi.sendOTPForAccess(r.id)
      updateAccessRequest(r.id, { status: 'otp_sent' })
      if (res.data?.devCode) toast(`Dev mode: your approval code is ${res.data.devCode}`, { icon: '🔑', duration: 15000 })
      else toast.success('We sent a one-time code to your registered phone/email')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not send the code')
      setApproving(null)
    } finally {
      setSendingOtp(false)
    }
  }

  const verify = async () => {
    if (!approving || !/^\d{6}$/.test(otpCode)) return
    if (otpLockedUntil > Date.now()) {
      toast.error(`Too many attempts. Try again in ${Math.ceil((otpLockedUntil - Date.now()) / 1000)}s.`)
      return
    }
    setVerifying(true)
    try {
      const res = await patientApi.verifyAccessOTP(approving.id, otpCode)
      if (res.data) updateAccessRequest(approving.id, res.data)
      toast.success('Access approved')
      setOtpFailures(0)
      setApproving(null)
      setTab('active')
    } catch (e) {
      const failures = otpFailures + 1
      if (failures >= MAX_OTP_ATTEMPTS) {
        setOtpFailures(0)
        setOtpLockedUntil(Date.now() + OTP_LOCKOUT_MS)
        toast.error('Too many incorrect codes. Request a new code in a minute.')
        setApproving(null)
        load()
      } else {
        setOtpFailures(failures)
        toast.error(`${e instanceof Error ? e.message : 'Incorrect code'}. ${MAX_OTP_ATTEMPTS - failures} attempt(s) left.`)
      }
      setOtpCode('')
    } finally {
      setVerifying(false)
    }
  }

  const decline = async () => {
    if (!declining) return
    setBusy(true)
    try {
      const res = await patientApi.rejectAccessRequest(declining.id, declineReason.trim() || undefined)
      if (res.data) updateAccessRequest(declining.id, res.data)
      toast.success('Request declined')
      setDeclining(null)
      setDeclineReason('')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not decline')
    } finally {
      setBusy(false)
    }
  }

  const revoke = async () => {
    if (!revoking) return
    setBusy(true)
    try {
      const res = await patientApi.revokeAccess(revoking.id)
      if (res.data) updateAccessRequest(revoking.id, res.data)
      toast.success('Access revoked. The doctor can no longer see your records.')
      setRevoking(null)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not revoke')
    } finally {
      setBusy(false)
    }
  }

  const TABS: { id: Tab; label: string }[] = [
    { id: 'action', label: `Needs your answer (${lists.action.length})` },
    { id: 'active', label: `Active (${lists.active.length})` },
    { id: 'history', label: 'History' },
  ]

  const current = lists[tab]

  return (
    <div className="space-y-6 animate-in">
      <div>
        <h1 className="text-2xl font-display font-bold text-gray-900">Access Requests</h1>
        <p className="text-gray-600 mt-1">Doctors who scanned your card. Nothing is shared until you approve with a one-time code.</p>
      </div>

      <div className="flex gap-2 overflow-x-auto" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={tab === t.id
              ? 'px-4 py-2 rounded-lg text-sm font-medium bg-medical-50 text-medical-700 whitespace-nowrap'
              : 'px-4 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 whitespace-nowrap'}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Card className="p-6 animate-pulse"><div className="h-24 bg-gray-200 rounded" /></Card>
      ) : current.length === 0 ? (
        <Card className="p-10 text-center">
          <ShieldCheck className="mx-auto w-12 h-12 text-gray-300 mb-3" />
          <p className="text-gray-500">
            {tab === 'action' ? 'No requests waiting for you.' : tab === 'active' ? 'No doctor currently has access to your records.' : 'No past requests.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {current.map((r) => {
            const emergency = r.purpose === 'emergency'
            return (
              <Card key={r.id} className={emergency ? 'p-5 border-red-200 bg-red-50/30' : 'p-5'}>
                <div className="flex flex-col md:flex-row md:items-start gap-4">
                  <div className={emergency ? 'w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center flex-shrink-0' : 'w-12 h-12 rounded-xl bg-medical-100 flex items-center justify-center flex-shrink-0'}>
                    {emergency ? <AlertTriangle className="w-6 h-6 text-red-600" /> : <Stethoscope className="w-6 h-6 text-medical-600" />}
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-gray-900">{r.doctorName}</h3>
                      <Badge variant={emergency ? 'danger' : 'medical'} size="sm">{emergency ? 'Emergency: full record' : 'Diagnostic'}</Badge>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="text-sm text-gray-600">
                      <span className="font-medium text-gray-700">Reason: </span>{r.reason || 'Not given'}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm text-gray-500">Wants to see:</span>
                      {(r.bodyParts ?? []).map((b) => (
                        <Badge key={b} variant={b === 'full_body' ? 'danger' : 'gray'} size="sm">{nameOf(b)}</Badge>
                      ))}
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-gray-500">
                      <Clock className="w-3.5 h-3.5" />
                      Requested {formatRelativeTime(r.requestedAt)}
                      {r.status === 'approved' && r.accessExpiresAt && <> • access ends {formatDateTime(r.accessExpiresAt)}</>}
                      {needsAction(r) && <> • request expires {formatDateTime(r.expiresAt)}</>}
                    </p>
                  </div>
                  <div className="flex md:flex-col gap-2 flex-shrink-0">
                    {needsAction(r) && (
                      <>
                        <Button size="sm" variant={emergency ? 'danger' : 'success'} leftIcon={<CheckCircle className="w-4 h-4" />} onClick={() => startApproval(r)}>
                          Approve
                        </Button>
                        <Button size="sm" variant="secondary" leftIcon={<XCircle className="w-4 h-4" />} onClick={() => setDeclining(r)}>
                          Decline
                        </Button>
                      </>
                    )}
                    {r.status === 'approved' && (
                      <Button size="sm" variant="secondary" leftIcon={<ShieldOff className="w-4 h-4" />} onClick={() => setRevoking(r)}>
                        Revoke access
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal isOpen={approving !== null} onClose={() => setApproving(null)} title="Confirm with your one-time code">
        {approving && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              verify()
            }}
          >
            <div className={approving.purpose === 'emergency' ? 'p-4 rounded-xl bg-red-50 text-sm text-red-800' : 'p-4 rounded-xl bg-medical-50 text-sm text-medical-900'}>
              You are allowing <strong>{approving.doctorName}</strong> to see{' '}
              <strong>{approving.purpose === 'emergency' ? 'your full medical record' : (approving.bodyParts ?? []).map(nameOf).join(', ')}</strong>{' '}
              for {approving.purpose === 'emergency' ? '4 hours' : '24 hours'}. You can revoke this at any time.
            </div>
            <Input
              label="6-digit code"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              className="text-center text-xl tracking-[0.4em] font-mono"
              disabled={sendingOtp}
              autoFocus
            />
            <div className="flex justify-between items-center">
              <button type="button" className="text-sm text-medical-600 hover:text-medical-700 disabled:text-gray-400" disabled={sendingOtp} onClick={() => startApproval(approving)}>
                Resend code
              </button>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setApproving(null)}>Cancel</Button>
                <Button type="submit" loading={verifying || sendingOtp} disabled={!/^\d{6}$/.test(otpCode)}>Approve access</Button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <Modal isOpen={declining !== null} onClose={() => setDeclining(null)} title="Decline this request?">
        <div className="space-y-4">
          <Textarea label="Message to the doctor (optional)" value={declineReason} maxLength={300} rows={3} onChange={(e) => setDeclineReason(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeclining(null)} disabled={busy}>Cancel</Button>
            <Button variant="danger" onClick={decline} loading={busy}>Decline</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={revoking !== null}
        onClose={() => setRevoking(null)}
        onConfirm={revoke}
        title="Revoke access?"
        message={`${revoking?.doctorName ?? 'This doctor'} will immediately lose access to your records.`}
        confirmText="Revoke"
        variant="danger"
        loading={busy}
      />
    </div>
  )
}
