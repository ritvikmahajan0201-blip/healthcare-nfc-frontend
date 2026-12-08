import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CreditCard } from 'lucide-react'
import { rise, draw } from '../../doctor/dashboard/motion'

// 270° arc, open at the bottom: from 135° to 405° (0° = 3 o'clock)
const R = 80
const C = 100
const polar = (deg: number) => {
  const rad = (deg * Math.PI) / 180
  return [C + R * Math.cos(rad), C + R * Math.sin(rad)]
}
const [sx, sy] = polar(135)
const [ex, ey] = polar(405)
const ARC = `M${sx} ${sy} A${R} ${R} 0 1 1 ${ex} ${ey}`

interface NfcCardGaugeProps {
  /** profile completeness, 0..100 */
  percent: number
  cardActive: boolean | null
}

export function NfcCardGauge({ percent, cardActive }: NfcCardGaugeProps) {
  return (
    <motion.section variants={rise} className="bg-pat-surface rounded-card shadow-soft p-6 sm:p-8 h-full flex flex-col items-center text-center" aria-labelledby="nfc-gauge-title">
      <h2 id="nfc-gauge-title" className="text-xl font-semibold text-pat-text">Your NFC Card</h2>

      <div className="relative w-[200px] h-[200px] mt-6">
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <path d={ARC} fill="none" stroke="#F1F1F6" strokeWidth="12" strokeLinecap="round" />
          <motion.path d={ARC} fill="none" stroke="#4F46E5" strokeWidth="12" strokeLinecap="round"
            variants={draw(percent / 100, 0.3, 1.2)} initial="undrawn" animate="drawn" />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-14 h-16 rounded-xl bg-[#55546A] flex items-center justify-center">
            <CreditCard className="w-7 h-7 text-white" aria-hidden="true" />
          </div>
        </div>
      </div>

      <p className="mt-2 text-sm text-pat-text">
        <span className="font-bold">{percent}%</span> Profile complete
      </p>
      {cardActive === false && <p className="text-xs text-pat-orange mt-1">Card is switched off</p>}
      <Link
        to="/nfc"
        className="mt-5 inline-flex items-center justify-center rounded-full bg-pat-primary px-9 py-2.5 text-sm font-semibold text-white shadow-soft hover:brightness-110 transition"
      >
        View Card
      </Link>
    </motion.section>
  )
}
