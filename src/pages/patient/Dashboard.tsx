import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { format, isToday } from 'date-fns'
import { AlertTriangle, Bell, Search } from 'lucide-react'
import { useAuthStore } from '../../stores/authStore'
import { useBodyParts } from '../../hooks/useBodyParts'
import { patientApi } from '../../lib/api'
import { cn, formatDateTime } from '../../lib/utils'
import { MOCK_ACTIVITY, MOCK_ACTIVITY_SUMMARY, MOCK_APPOINTMENT, MOCK_EXERCISES, MOCK_MESSAGES } from '../../lib/mockPatientDashboard'
import { PatientRightPanel } from '../../components/layout/PatientShell'
import { stagger } from '../../components/doctor/dashboard/motion'
import { ActivityCards } from '../../components/patient/dashboard/ActivityCards'
import { ActivityChart } from '../../components/patient/dashboard/ActivityChart'
import { VitalsCard } from '../../components/patient/dashboard/VitalsCard'
import { NfcCardGauge } from '../../components/patient/dashboard/NfcCardGauge'
import { AppointmentCard } from '../../components/patient/dashboard/AppointmentCard'
import { ExercisesCard } from '../../components/patient/dashboard/ExercisesCard'
import { ProfilePanel, type PanelMessage } from '../../components/patient/dashboard/ProfilePanel'
import type { AccessRequest, NFCCardInfo, User, VitalReading } from '../../types'

const isPending = (r: AccessRequest) => r.status === 'pending' || r.status === 'otp_sent'

function greeting(d = new Date()) {
  const h = d.getHours()
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening'
}

/** Share of the profile the patient has filled in (real data) */
function profileCompleteness(user: User | null, card: NFCCardInfo | null) {
  const p = user?.profile ?? {}
  const checks = [
    !!user?.name,
    !!user?.phone,
    !!p.dateOfBirth,
    !!p.bloodType,
    !!p.emergencyContact?.name,
    !!p.emergencyContact?.phone,
    (p.allergies?.length ?? 0) + (p.medicalConditions?.length ?? 0) + (p.medications?.length ?? 0) > 0,
    !!card?.isActive,
  ]
  return Math.round((checks.filter(Boolean).length / checks.length) * 100)
}

export function PatientDashboard() {
  const { user } = useAuthStore()
  const { nameOf } = useBodyParts()
  const [requests, setRequests] = useState<AccessRequest[]>([])
  const [card, setCard] = useState<NFCCardInfo | null>(null)
  const [query, setQuery] = useState('')
  const [vitals, setVitals] = useState<VitalReading[]>([])
  const [vitalsLoading, setVitalsLoading] = useState(true)

  useEffect(() => {
    Promise.allSettled([patientApi.getAccessRequests(), patientApi.getNFCInfo(), patientApi.getVitals()])
      .then(([r, c, v]) => {
        if (r.status === 'fulfilled') setRequests(r.value.data ?? [])
        if (c.status === 'fulfilled') setCard(c.value.data ?? null)
        if (v.status === 'fulfilled') setVitals(v.value.data ?? [])
        if (r.status === 'rejected' || c.status === 'rejected' || v.status === 'rejected') toast.error('Some dashboard data could not be loaded')
      })
      .finally(() => setVitalsLoading(false))
  }, [])

  const pending = requests.filter(isPending)
  const emergency = pending.some((r) => r.purpose === 'emergency')

  // Messages: doctors' access requests (real); sample messages only when there are none yet
  const messages: PanelMessage[] = useMemo(() => {
    const real = [...requests]
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))
      .slice(0, 4)
      .map((r) => {
        const parts = (r.bodyParts ?? []).map(nameOf).join(', ') || 'your records'
        const preview =
          isPending(r) ? `${r.purpose === 'emergency' ? 'Emergency: ' : ''}asks to see ${parts}`
            : r.status === 'approved' ? `Has access${r.accessExpiresAt ? ` until ${formatDateTime(r.accessExpiresAt)}` : ''}`
              : r.status === 'rejected' ? 'You declined this request'
                : `Request ${r.status}`
        const when = new Date(r.requestedAt)
        return { id: r.id, name: r.doctorName, preview, time: isToday(when) ? format(when, 'HH:mm') : format(when, 'd MMM') }
      })
    return real.length ? real : MOCK_MESSAGES
  }, [requests, nameOf])

  const q = query.trim().toLowerCase()
  const shownMessages = q ? messages.filter((m) => `${m.name} ${m.preview}`.toLowerCase().includes(q)) : messages
  const shownExercises = q ? MOCK_EXERCISES.filter((e) => e.label.toLowerCase().includes(q)) : MOCK_EXERCISES

  const firstName = user?.name?.split(' ')[0] || 'there'
  const subtitle = [user?.profile?.bloodType && `Blood group ${user.profile.bloodType}`, user?.nfcCardId].filter(Boolean).join(' · ') || 'Patient'

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="flex-1">
          <h1 className="text-3xl font-extrabold text-pat-text">Dashboard</h1>
          <p className="text-pat-muted text-lg mt-0.5">Hi {firstName}, {greeting()}</p>
        </div>
        <div className="flex items-center gap-4">
          <label className="relative flex-1 lg:w-[420px] lg:flex-none">
            <span className="sr-only">Search activities</span>
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-pat-muted" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search activities ..."
              className="w-full h-12 rounded-full bg-pat-surface pl-14 pr-5 text-sm text-pat-text placeholder:text-pat-muted outline-none focus:ring-2 focus:ring-pat-primary/30"
            />
          </label>
          <Link to="/access-requests" className="relative w-12 h-12 rounded-full bg-pat-surface flex items-center justify-center text-pat-text hover:text-pat-primary transition-colors flex-shrink-0" aria-label={`Access requests${pending.length ? `, ${pending.length} waiting` : ''}`}>
            <Bell className="w-5 h-5" />
            {pending.length > 0 && <span className="absolute top-3 right-3.5 w-2 h-2 rounded-full bg-pat-orange ring-2 ring-white" />}
          </Link>
        </div>
      </div>

      {/* Doctors waiting for approval (kept from the previous dashboard) */}
      {pending.length > 0 && (
        <Link
          to="/access-requests"
          className={cn('flex items-center gap-3 rounded-card px-5 py-3.5 text-sm', emergency ? 'bg-red-50 text-red-800 ring-1 ring-red-200' : 'bg-pat-primarySoft text-pat-text')}
        >
          <AlertTriangle className={cn('w-5 h-5 flex-shrink-0', emergency ? 'text-red-600' : 'text-pat-primary')} />
          <span className="flex-1">
            {emergency ? <><strong>Emergency request:</strong> a doctor is asking for your full record.</> : <>{pending.length} doctor{pending.length > 1 ? 's are' : ' is'} waiting for your approval.</>}
          </span>
          <span className="font-semibold text-pat-primary">Review</span>
        </Link>
      )}

      <VitalsCard readings={vitals} loading={vitalsLoading} />

      <ActivityCards {...MOCK_ACTIVITY_SUMMARY} />

      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <div className="md:col-span-3"><ActivityChart data={MOCK_ACTIVITY} /></div>
        <div className="md:col-span-2"><NfcCardGauge percent={profileCompleteness(user, card)} cardActive={card ? card.isActive : null} /></div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-5"><AppointmentCard {...MOCK_APPOINTMENT} /></div>
        <div className="md:col-span-7"><ExercisesCard rows={shownExercises} /></div>
      </div>

      <p className="text-[11px] text-pat-muted">Activity, exercise and appointment figures are sample data until a fitness source is connected.</p>

      <PatientRightPanel>
        <ProfilePanel name={user?.name ?? 'Patient'} avatar={user?.avatar} subtitle={subtitle} messages={shownMessages} />
      </PatientRightPanel>
    </motion.div>
  )
}
