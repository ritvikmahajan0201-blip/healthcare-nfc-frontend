import { useId, useState } from 'react'
import { motion } from 'framer-motion'
import { PersonStanding } from 'lucide-react'
import { Dropdown } from '../../ui/Dropdown'
import { cn } from '../../../lib/utils'
import type { ActivityPeriod, ActivitySeries } from '../../../lib/mockPatientDashboard'
import { REDUCED, draw, rise, tx } from '../../doctor/dashboard/motion'

const W = 520
const H = 250
const L = 44
const R = 12
const T = 18
const B = 200 // x-axis baseline
const Y_MAX = 80
const TICKS = [80, 60, 40, 20, 0]

const yOf = (v: number) => B - (v / Y_MAX) * (B - T)

/** Smooth curve through points (Catmull-Rom converted to cubic Béziers) */
function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return ''
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`
  }
  return d
}

interface ActivityChartProps {
  data: Record<ActivityPeriod, ActivitySeries>
}

export function ActivityChart({ data }: ActivityChartProps) {
  const [period, setPeriod] = useState<ActivityPeriod>('weekly')
  const series = data[period]
  const [selected, setSelected] = useState(1) // Mon, as in the design
  const fillId = useId().replace(/:/g, '')

  const n = series.labels.length
  const plotL = L + 20
  const plotR = W - R - 10
  const xOf = (i: number) => plotL + (i * (plotR - plotL)) / (n - 1)
  const walk = series.walking.map((v, i) => [xOf(i), yOf(v)] as [number, number])
  const run = series.running.map((v, i) => [xOf(i), yOf(v)] as [number, number])
  const walkPath = smoothPath(walk)
  const areaPath = `${walkPath} L${xOf(n - 1)} ${B} L${xOf(0)} ${B} Z`
  const sel = Math.min(selected, n - 1)
  const [sx, sy] = walk[sel]

  return (
    <motion.section variants={rise} className="bg-pat-surface rounded-card shadow-soft p-6 sm:p-8 h-full" aria-labelledby="activity-title">
      <div className="flex items-center justify-between gap-4">
        <h2 id="activity-title" className="text-xl font-semibold text-pat-text">
          Activity <span className="text-xs font-normal text-pat-muted">(In min)</span>
        </h2>
        <div className="w-[110px]">
          <Dropdown
            items={[{ label: 'Weekly', value: 'weekly' }, { label: 'Monthly', value: 'monthly' }]}
            value={period}
            onSelect={(v) => { setPeriod(v as ActivityPeriod); setSelected(1) }}
            className="!py-1.5 !text-xs !text-pat-muted !shadow-none !border-pat-border"
            placeholder="Period"
          />
        </div>
      </div>

      <div className="mt-4 flex justify-center gap-10 text-[11px] text-pat-muted">
        <span className="inline-flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-pat-sky" />Walking</span>
        <span className="inline-flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-pat-orange" />Running</span>
      </div>

      <div className="mt-2 -mx-2 px-2 overflow-x-auto">
      <div className="relative min-w-[460px] sm:min-w-0">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto rounded-lg"
          role="img"
          tabIndex={0}
          aria-label={`Activity: ${series.labels[sel]}, ${series.walking[sel]} minutes walking, ${series.running[sel]} minutes running. Use left and right arrow keys to change day.`}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
            e.preventDefault()
            setSelected((s) => (Math.min(s, n - 1) + (e.key === 'ArrowRight' ? 1 : -1) + n) % n)
          }}
        >
          <defs>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#38BDF8" stopOpacity="0.35" />
              <stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
            </linearGradient>
          </defs>

          {TICKS.map((t) => (
            <g key={t}>
              <text x={L - 12} y={yOf(t) + 4} textAnchor="end" fontSize="11" fill="#9A9AB0">{String(t).padStart(2, '0')}</text>
              <line x1={plotL - 10} x2={plotR + 10} y1={yOf(t)} y2={yOf(t)} stroke="#EEEFF4" />
            </g>
          ))}

          <motion.path key={`a-${period}`} d={areaPath} fill={`url(#${fillId})`} initial={REDUCED ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={tx({ duration: 0.8, delay: 0.6 })} />
          <motion.path key={`r-${period}`} d={smoothPath(run)} fill="none" stroke="#F97362" strokeOpacity="0.55" strokeWidth="2"
            variants={draw(1, 0, 1.1)} initial="undrawn" animate="drawn" />
          <motion.path key={`w-${period}`} d={walkPath} fill="none" stroke="#38BDF8" strokeWidth="2.5"
            variants={draw(1, 0, 1.1)} initial="undrawn" animate="drawn" />

          {/* Selected day marker */}
          <line x1={sx} x2={sx} y1={sy} y2={B + 8} stroke="#1E1B39" strokeDasharray="3 3" />
          <circle cx={sx} cy={sy} r="5.5" fill="#fff" stroke="#38BDF8" strokeWidth="3" />

          {/* X axis labels; the selected one is a dark pill */}
          {series.labels.map((label, i) => (
            <g key={label}>
              {i === sel && <rect x={xOf(i) - 23} y={B + 13} width="46" height="20" rx="10" fill="#1E1B39" />}
              <text x={xOf(i)} y={B + 27} textAnchor="middle" fontSize="11" fill={i === sel ? '#fff' : '#9A9AB0'}>{label}</text>
            </g>
          ))}

          {/* Hover targets per day */}
          {series.labels.map((label, i) => (
            <rect
              key={`hit-${label}`}
              x={xOf(i) - (plotR - plotL) / (2 * (n - 1))}
              y={T}
              width={(plotR - plotL) / (n - 1)}
              height={B - T + 34}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setSelected(i)}
              onClick={() => setSelected(i)}
            />
          ))}
        </svg>

        {/* Tooltip above the marker */}
        <div
          className={cn('pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-md bg-white px-2.5 py-1.5 shadow-soft',
            'text-[10px] text-pat-muted whitespace-nowrap inline-flex items-center gap-1 transition-all duration-200')}
          style={{ left: `${(sx / W) * 100}%`, top: `${((sy - 14) / H) * 100}%` }}
        >
          <PersonStanding className="w-3 h-3 text-pat-text" aria-hidden="true" />
          {series.walking[sel]}m Walking
        </div>
      </div>
      </div>
    </motion.section>
  )
}
