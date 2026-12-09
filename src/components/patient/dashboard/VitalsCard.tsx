import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { FileText, Upload } from 'lucide-react'
import { changeText, formatVital, latestByType, VITAL_INFO } from '../../../lib/vitals'
import type { VitalReading, VitalType } from '../../../types'
import { rise } from '../../doctor/dashboard/motion'

const ORDER: VitalType[] = ['bloodPressure', 'heartRate', 'spo2', 'temperature', 'bloodSugar', 'cholesterol', 'hemoglobin', 'weight', 'height']

/** Latest value of each vital, read from the patient's confirmed reports */
export function VitalsCard({ readings, loading }: { readings: VitalReading[]; loading: boolean }) {
  const latest = latestByType(readings)
  const shown = ORDER.filter((t) => latest.has(t))

  return (
    <motion.section variants={rise} className="bg-pat-surface rounded-card shadow-soft p-6" aria-labelledby="vitals-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="vitals-title" className="text-xl font-semibold text-pat-text">My vitals</h2>
        <Link to="/files" className="inline-flex items-center gap-1.5 text-sm font-medium text-pat-primary hover:underline">
          <Upload className="w-4 h-4" /> Add a report
        </Link>
      </div>

      {loading ? (
        <p className="mt-4 text-sm text-pat-muted">Loading your vitals…</p>
      ) : shown.length === 0 ? (
        <p className="mt-4 text-sm text-pat-muted">
          Upload a lab or check-up report as a PDF and we will read your blood pressure, heart rate, sugar and other values from it.
          You check them before they are saved.
        </p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {shown.map((type) => {
            const { latest: r, previous } = latest.get(type)!
            const info = VITAL_INFO[type]
            return (
              <li key={type} className="rounded-2xl bg-pat-bg/60 ring-1 ring-black/5 p-3 min-w-0">
                <p className="text-xs text-pat-muted truncate">{info.label}</p>
                <p className="mt-1 text-xl font-bold text-pat-text leading-tight">
                  {formatVital(r)} <span className="text-xs font-medium text-pat-muted">{info.unit}</span>
                </p>
                <p className="mt-1 text-[11px] text-pat-muted">{changeText(r, previous)}</p>
                {r.fileName && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-pat-muted/80 min-w-0" title={r.fileName}>
                    <FileText className="w-3 h-3 flex-shrink-0" /> <span className="truncate">{r.fileName}</span>
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </motion.section>
  )
}
