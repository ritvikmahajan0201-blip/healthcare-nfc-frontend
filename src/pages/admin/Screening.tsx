import { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Card, CardHeader, CardContent } from '../../components/ui/Card'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { Search, CheckCircle, XCircle, User, AlertTriangle, FileText, Camera, IdCard, Check, X } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input, Textarea } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { adminApi } from '../../lib/api'
import { formatRelativeTime } from '../../lib/utils'
import type { ScreeningRequest, ScreeningStatus } from '../../types'

type ReviewAction = 'approve' | 'reject' | 'request_info'

const STATUS_FILTERS: ('all' | ScreeningStatus)[] = [
  'all', 'pending', 'under_review', 'flagged_suspicious', 'requires_additional_info', 'approved', 'rejected',
]

const isOpen = (s: ScreeningStatus) =>
  s === 'pending' || s === 'under_review' || s === 'flagged_suspicious' || s === 'requires_additional_info'

export function AdminScreening() {
  const [requests, setRequests] = useState<ScreeningRequest[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>('all')
  const [review, setReview] = useState<{ request: ScreeningRequest; action: ReviewAction } | null>(null)
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [identityConfirmed, setIdentityConfirmed] = useState(false)
  const [docUrls, setDocUrls] = useState<{ idDocument?: string; selfie?: string; idMime?: string }>({})
  const [docLoading, setDocLoading] = useState<'idDocument' | 'selfie' | null>(null)

  // Revoke blob URLs whenever the review closes
  useEffect(() => {
    if (review) return
    setDocUrls((d) => {
      if (d.idDocument) URL.revokeObjectURL(d.idDocument)
      if (d.selfie) URL.revokeObjectURL(d.selfie)
      return {}
    })
  }, [review])

  const openDoc = async (kind: 'idDocument' | 'selfie') => {
    if (!review) return
    setDocLoading(kind)
    try {
      const blob = await adminApi.getScreeningDocument(review.request.id, kind)
      const url = URL.createObjectURL(blob)
      setDocUrls((d) => ({ ...d, [kind]: url, ...(kind === 'idDocument' ? { idMime: blob.type } : {}) }))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not open document')
    } finally {
      setDocLoading(null)
    }
  }

  const load = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await adminApi.getScreeningQueue({
        status: statusFilter === 'all' ? undefined : statusFilter,
      })
      if (res.success && res.data) setRequests(res.data.data)
    } catch {
      toast.error('Failed to load screening queue')
    } finally {
      setIsLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase().slice(0, 100)
    if (!q) return requests
    return requests.filter((r) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q))
  }, [requests, search])

  const openReview = (request: ScreeningRequest, action: ReviewAction) => {
    setNotes('')
    setIdentityConfirmed(false)
    setReview({ request, action })
  }

  const submitReview = async () => {
    if (!review) return
    const text = notes.trim().slice(0, 1000)
    if (review.action !== 'approve' && text.length < 5) {
      toast.error('Please give a reason (at least 5 characters)')
      return
    }
    setIsSubmitting(true)
    try {
      await adminApi.reviewScreeningRequest(review.request.id, {
        action: review.action,
        notes: review.action !== 'reject' ? text || undefined : undefined,
        rejectionReason: review.action === 'reject' ? text : undefined,
        identityConfirmed: review.action === 'approve' ? identityConfirmed : undefined,
      })
      toast.success(
        review.action === 'approve' ? 'Application approved' :
        review.action === 'reject' ? 'Application rejected' : 'More information requested'
      )
      setReview(null)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to submit review')
    } finally {
      setIsSubmitting(false)
    }
  }

  const actionTitle = review?.action === 'approve' ? 'Approve application'
    : review?.action === 'reject' ? 'Reject application' : 'Request more information'

  return (
    <div className="space-y-6 animate-in">
      <div>
        <h1 className="text-2xl font-display font-bold text-gray-900">Screening Queue</h1>
        <p className="text-gray-600 mt-1">Review and approve user registration applications</p>
      </div>

      <Card>
        <CardHeader className="pb-0">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by name or email..."
                className="pl-10"
                value={search}
                maxLength={100}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as (typeof STATUS_FILTERS)[number])}
              aria-label="Filter by status"
            >
              {STATUS_FILTERS.map((s) => (
                <option key={s} value={s}>
                  {s === 'all' ? 'All statuses' : s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {isLoading && <p className="py-8 text-center text-gray-500">Loading applications...</p>}
            {!isLoading && filtered.length === 0 && (
              <p className="py-8 text-center text-gray-500">No applications found</p>
            )}
            {!isLoading && filtered.map((app) => (
              <Card key={app.id} className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-medical-100 flex items-center justify-center flex-shrink-0">
                      <User className="w-6 h-6 text-medical-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 flex-wrap">
                        <h3 className="font-semibold text-gray-900">{app.name}</h3>
                        <StatusBadge status={app.status} />
                        <Badge variant={app.riskScore > 50 ? 'danger' : 'gray'} size="sm">Risk: {app.riskScore}%</Badge>
                      </div>
                      <p className="text-sm text-gray-500 mt-0.5 break-all">{app.email} • {app.phone}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        ID: {app.governmentId.type.replace(/_/g, ' ')} {app.governmentId.number} • Submitted {formatRelativeTime(app.submittedAt)}
                      </p>
                      <div className="flex flex-wrap gap-1 mt-2">
                        <Flag ok={app.emailVerified} label="Email" />
                        <Flag ok={app.phoneVerified} label="Phone" />
                        <Flag ok={app.captchaPassed} label="CAPTCHA" />
                        {app.governmentId.checks.map((c) => <Flag key={c} ok label={c.replace(/_/g, ' ')} />)}
                        <Flag ok={app.livenessCheck.passed} label="Face match" />
                        {app.riskSignals.map((r) => <Badge key={r} variant="alert" size="sm">{r.replace(/_/g, ' ')}</Badge>)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
                    {isOpen(app.status) ? (
                      <>
                        {app.status === 'flagged_suspicious' && (
                          <Badge variant="danger" className="gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Flagged
                          </Badge>
                        )}
                        <Button variant="success" size="sm" leftIcon={<CheckCircle className="w-4 h-4" />} onClick={() => openReview(app, 'approve')}>
                          Approve
                        </Button>
                        <Button variant="danger" size="sm" leftIcon={<XCircle className="w-4 h-4" />} onClick={() => openReview(app, 'reject')}>
                          Reject
                        </Button>
                        <Button variant="secondary" size="sm" leftIcon={<FileText className="w-4 h-4" />} onClick={() => openReview(app, 'request_info')}>
                          Request info
                        </Button>
                      </>
                    ) : (
                      <Badge variant={app.status === 'approved' ? 'success' : 'danger'} dot>Processed</Badge>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      <Modal isOpen={review !== null} onClose={() => setReview(null)} title={actionTitle}>
        {review && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              {review.request.name} ({review.request.email}) • born {review.request.dateOfBirth} • {review.request.governmentId.type.replace(/_/g, ' ')} {review.request.governmentId.number}
            </p>
            {review.action === 'approve' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  {(['idDocument', 'selfie'] as const).map((kind) => (
                    <div key={kind} className="aspect-[4/3] rounded-lg bg-gray-100 overflow-hidden flex items-center justify-center">
                      {docUrls[kind] ? (
                        kind === 'idDocument' && docUrls.idMime === 'application/pdf' ? (
                          <a href={docUrls[kind]} download="id-document.pdf" className="text-sm text-medical-600 underline">Download ID (PDF)</a>
                        ) : (
                          <img src={docUrls[kind]} alt={kind === 'selfie' ? 'Applicant selfie' : 'ID document'} className="w-full h-full object-contain" />
                        )
                      ) : (
                        <Button size="sm" variant="secondary" loading={docLoading === kind} onClick={() => openDoc(kind)}
                          leftIcon={kind === 'selfie' ? <Camera className="w-4 h-4" /> : <IdCard className="w-4 h-4" />}>
                          {kind === 'selfie' ? 'Open selfie' : 'Open ID document'}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
                <label className="flex items-start gap-2 text-sm text-gray-700">
                  <input type="checkbox" className="mt-0.5 w-4 h-4" checked={identityConfirmed}
                    disabled={!docUrls.idDocument || !docUrls.selfie}
                    onChange={(e) => setIdentityConfirmed(e.target.checked)} />
                  <span>I opened both documents. The face matches the ID photo, and the name and date of birth match the application.</span>
                </label>
              </>
            )}
            <Textarea
              label={review.action === 'approve' ? 'Notes (optional)' : 'Reason (required)'}
              value={notes}
              maxLength={1000}
              rows={4}
              onChange={(e) => setNotes(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setReview(null)} disabled={isSubmitting}>Cancel</Button>
              <Button
                variant={review.action === 'reject' ? 'danger' : review.action === 'approve' ? 'success' : 'primary'}
                onClick={submitReview}
                loading={isSubmitting}
                disabled={review.action === 'approve' && !identityConfirmed}
              >
                Confirm
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

function Flag({ ok, label }: { ok: boolean; label: string }) {
  return (
    <Badge variant={ok ? 'success' : 'gray'} size="sm" className="gap-1 capitalize">
      {ok ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}{label}
    </Badge>
  )
}
