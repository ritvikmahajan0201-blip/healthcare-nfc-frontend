import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { Wifi } from 'lucide-react'
import { doctorApi } from '../../lib/api'
import { formatRelativeTime } from '../../lib/utils'
import type { BodyMetric } from '../../lib/mockVitals'
import { vitalsFromReadings } from '../../lib/vitals'
import { stagger } from '../../components/doctor/dashboard/motion'
import { StatTile, VitalCard } from '../../components/doctor/dashboard/VitalCard'
import { HeartRateCard } from '../../components/doctor/dashboard/HeartRateCard'
import { BodyModel } from '../../components/doctor/dashboard/BodyModel'
import { ReportsDialog } from '../../components/doctor/dashboard/ReportsDialog'
import { PatientRecords } from '../../components/doctor/dashboard/PatientRecords'
import type { AccessRequest, NFCScanEvent, VitalReading } from '../../types'

/** The patient on screen: whoever was scanned last, else the latest request */
function selectPatient(requests: AccessRequest[], scans: NFCScanEvent[]) {
  const lastScan = [...scans].sort((a, b) => b.scannedAt.localeCompare(a.scannedAt))[0]
  const viaScan = lastScan?.accessRequestId ? requests.find((r) => r.id === lastScan.accessRequestId) : undefined
  const latest = viaScan ?? [...requests].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))[0]
  if (!lastScan && !latest) return null
  return {
    id: latest?.patientId ?? null,
    name: lastScan?.patientName ?? latest?.patientName ?? 'Patient',
    scannedAt: lastScan?.scannedAt ?? null,
  }
}

export function DoctorDashboard() {
  const [requests, setRequests] = useState<AccessRequest[]>([])
  const [scans, setScans] = useState<NFCScanEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [reportsFor, setReportsFor] = useState<BodyMetric | null>(null)

  useEffect(() => {
    Promise.allSettled([doctorApi.getAccessRequests(), doctorApi.getScanHistory()])
      .then(([r, s]) => {
        if (r.status === 'fulfilled') setRequests(r.value.data ?? [])
        if (s.status === 'fulfilled') setScans(s.value.data ?? [])
        if (r.status === 'rejected' || s.status === 'rejected') toast.error('Some dashboard data could not be loaded')
      })
      .finally(() => setIsLoading(false))
  }, [])

  const patient = useMemo(() => selectPatient(requests, scans), [requests, scans])
  const approvedForPatient = useMemo(
    () => requests.filter((r) => r.status === 'approved' && (!patient?.id || r.patientId === patient.id)),
    [requests, patient?.id]
  )

  // Readings from every report the patient's current consents cover
  const [readings, setReadings] = useState<VitalReading[]>([])
  const grantKey = approvedForPatient.map((r) => r.id).join(',')
  useEffect(() => {
    const ids = grantKey ? grantKey.split(',') : []
    if (ids.length === 0) { setReadings([]); return }
    let live = true
    Promise.allSettled(ids.map((id) => doctorApi.getVitals(id))).then((results) => {
      if (!live) return
      const byId = new Map<string, VitalReading>()
      for (const r of results) if (r.status === 'fulfilled') for (const v of r.value.data ?? []) byId.set(v.id, v)
      setReadings([...byId.values()].sort((a, b) => a.measuredAt.localeCompare(b.measuredAt)))
    })
    return () => { live = false }
  }, [grantKey])
  const vitals = useMemo(() => vitalsFromReadings(readings), [readings])
  const reportCount = new Set(readings.map((r) => r.fileId)).size

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-6">
      {/* Who the readings belong to, and that they are samples */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-doc-muted">
        {patient ? (
          <span>
            Patient: <span className="text-white font-medium">{patient.name}</span>
            {patient.scannedAt && <> · scanned {formatRelativeTime(patient.scannedAt)}</>}
          </span>
        ) : (
          <span>
            No patient scanned yet.{' '}
            <Link to="/doctor/scan" className="text-doc-accent hover:underline inline-flex items-center gap-1"><Wifi className="w-3 h-3" />Scan a card</Link>
          </span>
        )}
        {vitals.isMock && (
          <span className="rounded-full border border-doc-warn/40 bg-doc-warn/10 px-2 py-0.5 text-[10px] font-medium text-doc-warn">
            {approvedForPatient.length ? 'Sample vitals: no readings in the reports you can see yet' : 'Sample vitals: patient has not given access'}
          </span>
        )}
        {!vitals.isMock && (
          <span className="rounded-full border border-doc-accent/40 bg-doc-accent/10 px-2 py-0.5 text-[10px] font-medium text-doc-accent">
            Vitals from {reportCount} patient report{reportCount === 1 ? '' : 's'}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        {/* Main column (~60%) */}
        <div className="xl:col-span-3 space-y-5">
          <motion.div variants={stagger} className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <VitalCard variant="accent" graphic="ecg" title="Temperature" change={vitals.temperature.change} value={vitals.temperature.value} />
            <VitalCard variant="dark" title="Blood Sugar" change={vitals.bloodSugar.change} unit={vitals.bloodSugar.unit} value={vitals.bloodSugar.value} />
            <VitalCard variant="accent" graphic="wave" title="Blood Pressure" change={vitals.bloodPressure.change} unit={vitals.bloodPressure.unit} value={vitals.bloodPressure.value} />
          </motion.div>

          <motion.div variants={stagger} className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatTile value={vitals.ageYears} label="Years Old" />
            <StatTile value={vitals.heightCm} label="Height, cm" />
            <StatTile value={vitals.weightKg} label="Weight, kg" />
            <StatTile value={vitals.bloodType} label="Blood Type" />
          </motion.div>

          <HeartRateCard key={readings.length} data={vitals.heartRate} />
        </div>

        {/* Body model column (~40%) */}
        <div className="xl:col-span-2">
          <BodyModel metrics={vitals.bodyMetrics} onOpenReports={setReportsFor} />
        </div>
      </div>

      <PatientRecords requests={requests} isLoading={isLoading} />

      <ReportsDialog
        metric={reportsFor}
        patientName={patient?.name ?? null}
        approved={approvedForPatient}
        onClose={() => setReportsFor(null)}
      />
    </motion.div>
  )
}
