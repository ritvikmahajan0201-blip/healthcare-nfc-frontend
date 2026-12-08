import { motion } from 'framer-motion'
import { Footprints, PersonStanding, Bike } from 'lucide-react'
import { REDUCED, draw, lift, rise, stagger, tx } from '../../doctor/dashboard/motion'

function Sparkline({ points }: { points: number[] }) {
  // Smooth squiggle through the points
  const w = 90
  const h = 30
  const step = w / (points.length - 1)
  const max = Math.max(...points)
  const pt = (i: number) => [i * step, h - (points[i] / max) * (h - 4) - 2] as const
  let d = `M${pt(0).join(' ')}`
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = pt(i - 1)
    const [x1, y1] = pt(i)
    const cx = (x0 + x1) / 2
    d += ` C${cx} ${y0} ${cx} ${y1} ${x1} ${y1}`
  }
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-[64px] 2xl:w-[90px] h-[34px]" fill="none" aria-hidden="true">
      <motion.path d={d} stroke="#F97362" strokeWidth="2" strokeLinecap="round"
        variants={draw(1, 0.3, 1)} initial="undrawn" animate="drawn" />
    </svg>
  )
}

function MiniBars({ bars }: { bars: number[] }) {
  const max = Math.max(...bars)
  return (
    <div className="flex items-end gap-[3px] 2xl:gap-[5px] h-10" aria-hidden="true">
      {bars.map((b, i) => (
        <motion.span
          key={i}
          className={i % 2 ? 'w-[3px] rounded-full bg-pat-primary' : 'w-[3px] rounded-full bg-pat-orange'}
          initial={REDUCED ? false : { height: 0 }}
          animate={{ height: `${(b / max) * 100}%` }}
          transition={tx({ duration: 0.5, delay: 0.3 + i * 0.04 })}
        />
      ))}
    </div>
  )
}

function Ring({ progress }: { progress: number }) {
  return (
    <svg viewBox="0 0 44 44" className="w-12 h-12 2xl:w-14 2xl:h-14 -rotate-90" aria-hidden="true">
      <circle cx="22" cy="22" r="17" fill="none" stroke="#F97362" strokeOpacity="0.15" strokeWidth="5" />
      <motion.circle cx="22" cy="22" r="17" fill="none" stroke="#F97362" strokeWidth="5" strokeLinecap="round"
        variants={draw(progress, 0.3, 1)} initial="undrawn" animate="drawn" />
    </svg>
  )
}

function Card({ icon: Icon, title, sub, children }: { icon: React.ElementType; title: string; sub: string; children: React.ReactNode }) {
  return (
    <motion.div variants={rise} whileHover={lift} className="bg-pat-surface rounded-card shadow-soft h-[100px] px-4 2xl:px-6 flex items-center gap-3 2xl:gap-4">
      <Icon className="w-8 h-8 2xl:w-9 2xl:h-9 text-pat-primary flex-shrink-0" strokeWidth={2.2} aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-lg font-semibold text-pat-text leading-tight">{title}</p>
        <p className="text-sm text-pat-muted mt-1 whitespace-nowrap">{sub}</p>
      </div>
      <div className="ml-auto flex-shrink-0">{children}</div>
    </motion.div>
  )
}

interface ActivityCardsProps {
  walkingSteps: number
  runningKm: number
  cyclingMin: number
  cyclingProgress: number
  walkingSpark: number[]
  runningBars: number[]
}

export function ActivityCards(p: ActivityCardsProps) {
  return (
    <motion.div variants={stagger} className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <Card icon={Footprints} title="Walking" sub={`${p.walkingSteps} steps`}><Sparkline points={p.walkingSpark} /></Card>
      <Card icon={PersonStanding} title="Running" sub={`${p.runningKm} Km`}><MiniBars bars={p.runningBars} /></Card>
      <Card icon={Bike} title="Cycling" sub={`${p.cyclingMin} Min`}><Ring progress={p.cyclingProgress} /></Card>
    </motion.div>
  )
}
