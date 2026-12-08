import { motion } from 'framer-motion'
import type { ExerciseRow } from '../../../lib/mockPatientDashboard'
import { REDUCED, lift, rise, tx } from '../../doctor/dashboard/motion'

/** Duffel bag and water bottle */
function BagIllustration() {
  return (
    <svg viewBox="0 0 220 190" className="w-full h-full max-h-[190px]" aria-hidden="true">
      <defs>
        <linearGradient id="bag-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2B2A5E" />
          <stop offset="1" stopColor="#14133A" />
        </linearGradient>
        <linearGradient id="bag-trim" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6D5DF6" />
          <stop offset="1" stopColor="#4F46E5" />
        </linearGradient>
      </defs>
      {/* shadow */}
      <ellipse cx="112" cy="176" rx="88" ry="8" fill="#1E1B39" opacity="0.12" />
      {/* handles */}
      <path d="M78 74 C78 30 146 30 146 74" fill="none" stroke="url(#bag-trim)" strokeWidth="9" strokeLinecap="round" />
      <path d="M64 80 C60 52 84 40 96 46" fill="none" stroke="#2B2A5E" strokeWidth="6" strokeLinecap="round" />
      {/* body */}
      <rect x="40" y="70" width="160" height="104" rx="46" fill="url(#bag-body)" />
      <path d="M58 82 H182" stroke="url(#bag-trim)" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="186" cy="122" rx="14" ry="38" fill="#3A3878" />
      <ellipse cx="186" cy="122" rx="7" ry="22" fill="#4F46E5" opacity="0.8" />
      <rect x="92" y="62" width="36" height="14" rx="4" fill="#1E1B39" />
      {/* bottle */}
      <rect x="28" y="84" width="34" height="88" rx="9" fill="#4F46E5" />
      <rect x="31" y="98" width="10" height="60" rx="4" fill="#6D5DF6" opacity="0.7" />
      <rect x="31" y="70" width="28" height="18" rx="5" fill="#1E1B39" />
      <rect x="36" y="64" width="18" height="8" rx="3" fill="#2B2A5E" />
    </svg>
  )
}

export function ExercisesCard({ rows }: { rows: ExerciseRow[] }) {
  return (
    <motion.section variants={rise} whileHover={lift} className="bg-pat-surface rounded-card shadow-soft p-2 flex flex-col sm:flex-row gap-4 h-full" aria-labelledby="exercises-title">
      <div className="flex-1 px-5 py-5 sm:py-6">
        <h2 id="exercises-title" className="text-xl font-semibold text-pat-text">Exercises</h2>
        {rows.length === 0 ? (
          <p className="mt-6 text-sm text-pat-muted">No exercises match your search.</p>
        ) : (
          <ul className="mt-6 space-y-5">
            {rows.map((r, i) => (
              <li key={r.label}>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-pat-text">{r.label}</span>
                  <span className="text-[10px] text-pat-text/70">{r.done} of {r.goal} ({r.unit})</span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-pat-border overflow-hidden" role="progressbar" aria-label={r.label} aria-valuenow={r.done} aria-valuemin={0} aria-valuemax={r.goal}>
                  <motion.div
                    className="h-full rounded-full bg-pat-primary"
                    style={{ opacity: 1 - i * 0.2 }}
                    initial={REDUCED ? false : { width: 0 }}
                    animate={{ width: `${(r.done / r.goal) * 100}%` }}
                    transition={tx({ duration: 0.9, delay: 0.4 + i * 0.1 })}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="sm:w-[42%] rounded-2xl bg-pat-primarySoft flex items-center justify-center p-4 min-h-[180px]">
        <BagIllustration />
      </div>
    </motion.section>
  )
}
