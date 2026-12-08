import { motion } from 'framer-motion'
import { cn } from '../../../lib/utils'
import { lift, rise } from './motion'

interface VitalCardProps {
  title: string
  change: string
  value: string
  unit?: string
  variant: 'accent' | 'dark'
  graphic?: 'ecg' | 'wave'
}

/** Heartbeat trace: flat, spike, flat */
function EcgLine() {
  return (
    <svg viewBox="0 0 120 100" className="absolute right-0 top-6 w-[58%] h-[62%]" fill="none" aria-hidden="true">
      <path
        d="M0 55 H40 L46 48 L52 58 L60 8 L68 92 L75 50 L80 55 L88 40 L96 62 L104 30 L112 55 H120"
        stroke="white" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"
      />
    </svg>
  )
}

/** Smooth rising wave */
function WaveLine() {
  return (
    <svg viewBox="0 0 120 70" className="absolute right-0 top-10 w-[62%] h-[45%]" fill="none" aria-hidden="true">
      <path d="M0 52 C18 60, 30 40, 48 46 S70 54, 82 30 S102 12, 120 26" stroke="white" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

export function VitalCard({ title, change, value, unit, variant, graphic }: VitalCardProps) {
  const accent = variant === 'accent'
  return (
    <motion.div
      variants={rise}
      whileHover={lift}
      className={cn(
        'relative overflow-hidden rounded-card h-[180px] p-4 flex flex-col',
        // Spec: dark-navy text on the cyan cards
        accent ? 'bg-doc-accent text-doc-bg' : 'bg-doc-cardAlt text-white border border-doc-border/60'
      )}
    >
      <p className="text-[15px] font-semibold leading-tight">{title}</p>
      <p className={cn('text-[11px] mt-1.5 pl-4', accent ? 'text-doc-bg/70' : 'text-doc-muted')}>{change}</p>
      {graphic === 'ecg' && <EcgLine />}
      {graphic === 'wave' && <WaveLine />}
      <div className="mt-auto relative">
        {unit && <p className={cn('text-[11px]', accent ? 'text-doc-bg/70' : 'text-doc-text/80')}>{unit}</p>}
        <p className="text-3xl font-light tracking-tight leading-none mt-1">{value}</p>
      </div>
    </motion.div>
  )
}

export function StatTile({ value, label }: { value: string | number; label: string }) {
  return (
    <motion.div
      variants={rise}
      whileHover={lift}
      className="rounded-card bg-doc-card border border-doc-border/50 h-[84px] flex flex-col items-center justify-center text-center"
    >
      <p className="text-2xl text-white leading-none">{value}</p>
      <p className="text-[11px] text-doc-text/80 mt-2">{label}</p>
    </motion.div>
  )
}
