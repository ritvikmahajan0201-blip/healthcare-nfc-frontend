// Turns the readings saved from a patient's reports into what the dashboards show.
import { format } from 'date-fns'
import { MOCK_VITALS, type HeartRange, type HeartRateColumn, type PatientVitals } from './mockVitals'
import type { VitalReading, VitalType } from '../types'

export const VITAL_INFO: Record<VitalType, { label: string; unit: string; step: number }> = {
  bloodPressure: { label: 'Blood pressure', unit: 'mmHg', step: 1 },
  heartRate: { label: 'Heart rate', unit: 'bpm', step: 1 },
  spo2: { label: 'Oxygen (SpO2)', unit: '%', step: 0.1 },
  temperature: { label: 'Temperature', unit: '°C', step: 0.1 },
  bloodSugar: { label: 'Blood sugar', unit: 'mg/dL', step: 1 },
  cholesterol: { label: 'Total cholesterol', unit: 'mg/dL', step: 1 },
  hemoglobin: { label: 'Haemoglobin', unit: 'g/dL', step: 0.1 },
  weight: { label: 'Weight', unit: 'kg', step: 0.1 },
  height: { label: 'Height', unit: 'cm', step: 1 },
}

export const formatVital = (r: { type: VitalType; value: number; value2?: number }) =>
  r.type === 'bloodPressure' && r.value2 != null ? `${r.value}/${r.value2}` : String(r.value)

/** Newest reading of each type, with the one before it */
export function latestByType(readings: VitalReading[]) {
  const out = new Map<VitalType, { latest: VitalReading; previous?: VitalReading }>()
  for (const r of readings) {
    const cur = out.get(r.type)
    if (!cur || r.measuredAt >= cur.latest.measuredAt) out.set(r.type, { latest: r, previous: cur?.latest })
    else if (!cur.previous || r.measuredAt >= cur.previous.measuredAt) cur.previous = r
  }
  return out
}

const day = (iso: string) => format(new Date(iso), 'd MMM yyyy')

/** "+3.1% vs 2 Jan" when there is an earlier reading, else the report date */
export function changeText(latest: VitalReading, previous?: VitalReading) {
  if (!previous || previous.value === 0) return `Report, ${day(latest.measuredAt)}`
  const pct = ((latest.value - previous.value) / previous.value) * 100
  const sign = pct > 0 ? '+' : pct < 0 ? '−' : '±'
  const then = new Date(previous.measuredAt)
  return `${sign}${Math.abs(pct).toFixed(1)}% vs ${format(then, then.getFullYear() === new Date(latest.measuredAt).getFullYear() ? 'd MMM' : 'd MMM yyyy')}`
}

const RANGE_DAYS: Record<HeartRange, number> = { day: 1, week: 7, month: 31, year: 366 }
const RANGE_FMT: Record<HeartRange, string> = { day: 'HH:mm', week: 'EEE', month: 'd MMM', year: 'MMM' }

function heartRate(readings: VitalReading[], now = Date.now()): PatientVitals['heartRate'] {
  const hr = readings.filter((r) => r.type === 'heartRate')
  const build = (range: HeartRange) => {
    const since = now - RANGE_DAYS[range] * 24 * 3600e3
    const inRange = hr.filter((r) => Date.parse(r.measuredAt) >= since)
    const columns: HeartRateColumn[] = inRange.map((r) => ({
      label: `${day(r.measuredAt)}${r.fileName ? ` · ${r.fileName}` : ''}`,
      lo: r.value,
      hi: r.value,
    }))
    const labels = inRange.map((r) => format(new Date(r.measuredAt), RANGE_FMT[range]))
    // At most six axis labels, spread evenly
    const every = Math.max(1, Math.ceil(labels.length / 6))
    return { columns, axis: labels.filter((_, i) => i % every === 0) }
  }
  return { day: build('day'), week: build('week'), month: build('month'), year: build('year') }
}

/**
 * Dashboard vitals from saved readings. With no readings at all the sample values are returned
 * (isMock stays true) so the layout never looks broken.
 */
export function vitalsFromReadings(readings: VitalReading[]): PatientVitals {
  if (readings.length === 0) return MOCK_VITALS
  const latest = latestByType(readings)
  const card = (type: VitalType) => {
    const l = latest.get(type)
    return l
      ? { value: formatVital(l.latest), unit: VITAL_INFO[type].unit, change: changeText(l.latest, l.previous) }
      : { value: '—', unit: VITAL_INFO[type].unit, change: 'No reading yet' }
  }
  const num = (type: VitalType) => latest.get(type)?.latest.value ?? '—'
  const temp = card('temperature')
  const spo2 = card('spo2')
  const hr = card('heartRate')

  return {
    isMock: false,
    ageYears: '—',
    heightCm: num('height'),
    weightKg: num('weight'),
    bloodType: '—',
    temperature: { value: temp.value === '—' ? temp.value : `${temp.value}°`, change: temp.change },
    bloodSugar: card('bloodSugar'),
    bloodPressure: card('bloodPressure'),
    heartRate: heartRate(readings),
    bodyMetrics: MOCK_VITALS.bodyMetrics.map((m) => {
      if (m.id === 'oxygen') return { ...m, value: spo2.value === '—' ? '—' : `${spo2.value}%`, change: spo2.change }
      if (m.id === 'heart') return { ...m, value: hr.value, change: hr.change }
      return { ...m, value: '—', change: 'No reading yet' }
    }),
  }
}
