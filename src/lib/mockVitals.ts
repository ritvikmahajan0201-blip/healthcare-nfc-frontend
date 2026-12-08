// ⚠️ MOCK DATA. The API has no vitals endpoint yet, so the doctor dashboard shows these sample values.
// Replace getPatientVitals() with a real API call later; keep the PatientVitals shape.

export type HeartRange = 'day' | 'week' | 'month' | 'year'

export interface HeartRateColumn {
  label: string
  /** bar spans lo..hi bpm */
  lo: number
  hi: number
  /** optional small detached reading (bpm) */
  dot?: number
}

export interface BodyMetric {
  id: string
  label: string
  unitLabel: string
  value: string
  change: string
  /** hotspot on the body model */
  hotspot: 'chest' | 'leftElbow' | 'rightKnee'
  /** body-part id used to open scoped reports */
  bodyPart: string
}

export interface PatientVitals {
  isMock: boolean
  ageYears: number
  heightCm: number
  weightKg: number
  bloodType: string
  temperature: { value: string; change: string }
  bloodSugar: { value: string; unit: string; change: string }
  bloodPressure: { value: string; unit: string; change: string }
  heartRate: Record<HeartRange, { columns: HeartRateColumn[]; axis: string[] }>
  bodyMetrics: BodyMetric[]
}

// Small seeded generator so the sample chart looks the same on every load
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

function columns(labels: (i: number) => string, count: number, seed: number): HeartRateColumn[] {
  const rnd = seeded(seed)
  return Array.from({ length: count }, (_, i) => {
    const mid = 55 + rnd() * 25
    const half = 4 + rnd() * 10
    const lo = Math.round(mid - half)
    const hi = Math.round(mid + half)
    const r = rnd()
    const dot = r < 0.3 ? Math.round(lo - 6 - rnd() * 4) : r > 0.85 ? Math.round(hi + 6 + rnd() * 3) : undefined
    return { label: labels(i), lo, hi, dot }
  })
}

const dayTime = (i: number) => {
  const minutes = 9 * 60 + Math.round((i * 5 * 60) / 21)
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}
const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const MOCK_VITALS: PatientVitals = {
  isMock: true,
  ageYears: 34,
  heightCm: 180,
  weightKg: 68,
  bloodType: 'A+',
  temperature: { value: '36,6°', change: '1.6%' },
  bloodSugar: { value: '120/160', unit: 'mg/dL', change: '2.1%' },
  bloodPressure: { value: '80/120', unit: 'mmHg', change: '0.4%' },
  heartRate: {
    day: { columns: columns(dayTime, 22, 7), axis: ['9:00', '10:00', '11:00', '12:00', '13:00', '14:00'] },
    week: { columns: columns((i) => weekDays[Math.floor(i / 3)] ?? 'Sun', 21, 13), axis: weekDays },
    month: { columns: columns((i) => `Day ${i + 1}`, 22, 29), axis: ['W1', 'W2', 'W3', 'W4'] },
    year: { columns: columns((i) => months[Math.floor(i / 2)] ?? 'Dec', 24, 41), axis: ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'] },
  },
  bodyMetrics: [
    { id: 'oxygen', label: 'Oxygen level', unitLabel: 'SpO2', value: '95%', change: '1.2%', hotspot: 'chest', bodyPart: 'chest' },
    { id: 'heart', label: 'Heart', unitLabel: 'Resting bpm', value: '72', change: '0.8%', hotspot: 'chest', bodyPart: 'heart' },
    { id: 'elbow', label: 'Elbow joint', unitLabel: 'Range of motion', value: '142°', change: '3.0%', hotspot: 'leftElbow', bodyPart: 'joints' },
    { id: 'knee', label: 'Knee joint', unitLabel: 'Range of motion', value: '128°', change: '2.4%', hotspot: 'rightKnee', bodyPart: 'joints' },
  ],
}

/** Vitals for a patient. Mocked for now: every patient gets the same sample values. */
export function getPatientVitals(_patientId: string | null): PatientVitals {
  return MOCK_VITALS
}
