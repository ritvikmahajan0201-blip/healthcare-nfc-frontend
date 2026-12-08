// ⚠️ MOCK DATA for the patient dashboard. The API has no activity, exercise or appointment data yet.
// Replace these with real API calls later and keep the shapes.

export type ActivityPeriod = 'weekly' | 'monthly'

export interface ActivitySeries {
  labels: string[]
  /** minutes per point */
  walking: number[]
  running: number[]
}

export interface ExerciseRow {
  label: string
  done: number
  goal: number
  unit: string
}

export interface MockMessage {
  id: string
  name: string
  preview: string
  time: string
}

export const MOCK_ACTIVITY_SUMMARY = {
  isMock: true,
  walkingSteps: 3612,
  runningKm: 2.6,
  cyclingMin: 57,
  /** cycling goal progress, 0..1 */
  cyclingProgress: 0.75,
  walkingSpark: [6, 14, 4, 16, 8, 18, 5, 20, 10],
  runningBars: [18, 10, 14, 6, 16, 9, 12, 7, 18],
}

export const MOCK_ACTIVITY: Record<ActivityPeriod, ActivitySeries> = {
  weekly: {
    labels: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    walking: [18, 50, 22, 62, 32, 40, 78],
    running: [36, 24, 38, 34, 42, 36, 22],
  },
  monthly: {
    labels: ['W1', 'W2', 'W3', 'W4', 'W5'],
    walking: [34, 58, 41, 66, 52],
    running: [22, 30, 44, 28, 38],
  },
}

export const MOCK_EXERCISES: ExerciseRow[] = [
  { label: 'Body Building', done: 4, goal: 6, unit: 'hours' },
  { label: 'Swimming', done: 3, goal: 4, unit: 'hours' },
  { label: 'Soccer', done: 90, goal: 180, unit: 'min' },
]

export const MOCK_APPOINTMENT = {
  title: 'Walking',
  time: '15:00 to 17:00 pm',
  location: 'Tehran, Chitgar Lake',
  attendees: ['Aarav Shah', 'Meera Iyer', 'Kabir Singh', 'Ananya Rao'],
  extra: 6,
  eta: '15 min to Goal',
}

export const MOCK_MESSAGES: MockMessage[] = [
  { id: 'm1', name: 'Dan Stones', preview: 'Hi Don, Shall we go for the check-up?', time: '10:14' },
  { id: 'm2', name: 'Mahdi', preview: 'Thanks buddy', time: '10:02' },
  { id: 'm3', name: 'Mohamad Hosein', preview: 'That was perfect', time: '09:31' },
  { id: 'm4', name: 'Javad', preview: 'How can I do this move?', time: '08:16' },
]
