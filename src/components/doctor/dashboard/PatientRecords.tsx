import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Eye } from 'lucide-react'
import { useBodyParts } from '../../../hooks/useBodyParts'
import { cn, formatDateTime, formatRelativeTime } from '../../../lib/utils'
import type { AccessRequest, AccessRequestStatus } from '../../../types'
import { rise } from './motion'

const statusStyle: Record<AccessRequestStatus, string> = {
  pending: 'text-doc-warn bg-doc-warn/10',
  otp_sent: 'text-doc-warn bg-doc-warn/10',
  approved: 'text-doc-accent bg-doc-accent/10',
  rejected: 'text-red-400 bg-red-400/10',
  expired: 'text-doc-muted bg-white/5',
  revoked: 'text-doc-muted bg-white/5',
}
const statusLabel: Record<AccessRequestStatus, string> = {
  pending: 'Pending', otp_sent: 'Code sent', approved: 'Approved', rejected: 'Declined', expired: 'Expired', revoked: 'Revoked',
}

function Panel({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <motion.section variants={rise} className="rounded-card bg-doc-card border border-doc-border/50 p-6">
      <h2 className="text-base font-bold text-white">{title}</h2>
      <p className="text-xs text-doc-muted mt-0.5">{sub}</p>
      <div className="mt-4">{children}</div>
    </motion.section>
  )
}

/** The existing "open records" and "recent requests" lists, in the dark theme */
export function PatientRecords({ requests, isLoading }: { requests: AccessRequest[]; isLoading: boolean }) {
  const { nameOf } = useBodyParts()
  const active = requests.filter((r) => r.status === 'approved')

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <Panel title="Records you can open now" sub="Approved by the patient, until access expires">
        {isLoading ? <p className="text-sm text-doc-muted py-6 text-center">Loading…</p> : active.length === 0 ? (
          <p className="text-sm text-doc-muted py-6 text-center">No open records. Scan a patient's card to request access.</p>
        ) : (
          <ul className="divide-y divide-doc-border">
            {active.slice(0, 5).map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {r.patientName ?? 'Patient'}
                    {r.purpose === 'emergency' && <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] text-red-400">Emergency</span>}
                  </p>
                  <p className="text-xs text-doc-muted truncate">
                    {(r.bodyParts ?? []).map(nameOf).join(', ')}{r.accessExpiresAt ? ` • until ${formatDateTime(r.accessExpiresAt)}` : ''}
                  </p>
                </div>
                <Link
                  to={r.purpose === 'emergency' ? '/doctor/emergency' : '/doctor/diagnostic'}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-doc-control px-3 py-1.5 text-xs font-medium text-doc-accent hover:brightness-125"
                >
                  <Eye className="w-3.5 h-3.5" /> Open
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Recent requests" sub="Latest requests and how patients answered">
        {isLoading ? <p className="text-sm text-doc-muted py-6 text-center">Loading…</p> : requests.length === 0 ? (
          <p className="text-sm text-doc-muted py-6 text-center">No requests yet.</p>
        ) : (
          <ul className="divide-y divide-doc-border">
            {requests.slice(0, 5).map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{r.patientName ?? 'Patient'}</p>
                  <p className="text-xs text-doc-muted">{r.purpose === 'emergency' ? 'Emergency' : 'Diagnostic'} • {formatRelativeTime(r.requestedAt)}</p>
                </div>
                <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-medium', statusStyle[r.status])}>{statusLabel[r.status]}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
