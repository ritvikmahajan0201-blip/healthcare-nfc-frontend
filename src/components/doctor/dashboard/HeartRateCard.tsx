import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { cn } from '../../../lib/utils'
import type { HeartRange, PatientVitals } from '../../../lib/mockVitals'
import { REDUCED, rise, tx } from './motion'

const tabs: { id: HeartRange; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
]

// Chart geometry (SVG user units)
const W = 680
const H = 300
const LEFT = 44
const RIGHT = 12
const TOP = 16
const BOTTOM = 262 // x-axis line
const Y_MIN = 8
const Y_MAX = 106
const TICKS = [100, 80, 60, 40, 20]
const BAR_W = 6

const y = (bpm: number) => BOTTOM - ((bpm - Y_MIN) / (Y_MAX - Y_MIN)) * (BOTTOM - TOP)

export function HeartRateCard({ data }: { data: PatientVitals['heartRate'] }) {
  // Open on the shortest period that has readings
  const [range, setRange] = useState<HeartRange>(() => tabs.find((t) => data[t.id].columns.length > 0)?.id ?? 'day')
  const [hover, setHover] = useState<number | null>(null)
  const gradId = useId().replace(/:/g, '') // colons break url(#...) references
  const { columns, axis } = data[range]

  const plotL = LEFT + 18
  const plotR = W - RIGHT - 8
  const step = (plotR - plotL) / Math.max(1, columns.length - 1)
  const x = (i: number) => plotL + i * step
  const avg = Math.round(columns.reduce((s, c) => s + (c.lo + c.hi) / 2, 0) / Math.max(1, columns.length))
  const hovered = hover != null ? columns[hover] : null

  return (
    <motion.section variants={rise} className="rounded-card bg-doc-cardAlt border border-doc-border/50 p-6" aria-labelledby="hr-title">
      <div className="flex items-center justify-between">
        <h2 id="hr-title" className="text-lg font-bold text-white">Heart Rate</h2>
        <Link to="/doctor/history" className="text-xs text-doc-text hover:text-doc-accent inline-flex items-center gap-0.5">
          View All Trends <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="mt-5 flex gap-12 pl-3 text-xs" role="tablist" aria-label="Heart rate period">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={range === t.id}
            onClick={() => { setRange(t.id); setHover(null) }}
            className={cn('transition-colors', range === t.id ? 'text-doc-accent' : 'text-doc-muted hover:text-doc-text')}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4 -mx-2 px-2 overflow-x-auto">
      <div className="relative min-w-[520px] sm:min-w-0">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto rounded-lg"
          role="img"
          tabIndex={0}
          aria-label={`Heart rate, average ${avg} bpm. Use left and right arrow keys to read each bar.`}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
            e.preventDefault()
            const d = e.key === 'ArrowRight' ? 1 : -1
            setHover((h) => (h == null ? (d > 0 ? 0 : columns.length - 1) : (h + d + columns.length) % columns.length))
          }}
          onBlur={() => setHover(null)}
        >
          <defs>
            <linearGradient id={gradId} x1={plotL} x2={plotR} y1="0" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#14B8A6" />
              <stop offset="1" stopColor="#67E8F9" />
            </linearGradient>
          </defs>

          {/* Axes */}
          {TICKS.map((t) => (
            <text key={t} x={LEFT - 14} y={y(t) + 4} textAnchor="end" className="fill-doc-muted" fontSize="11">{t}</text>
          ))}
          <line x1={LEFT} y1={TOP - 4} x2={LEFT} y2={BOTTOM} stroke="#8A97AD" strokeOpacity="0.5" />
          <line x1={LEFT} y1={BOTTOM} x2={W - RIGHT} y2={BOTTOM} stroke="#8A97AD" strokeOpacity="0.5" />
          {axis.map((label, i) => (
            <text
              key={label + i}
              x={plotL + 14 + (i * (plotR - plotL - 28)) / Math.max(1, axis.length - 1)}
              y={BOTTOM + 20}
              textAnchor="middle"
              className="fill-doc-muted"
              fontSize="11"
            >
              {label}
            </text>
          ))}

          {columns.length === 0 && (
            <text x={(plotL + plotR) / 2} y={(TOP + BOTTOM) / 2} textAnchor="middle" className="fill-doc-muted" fontSize="13">No heart-rate readings in this period</text>
          )}

          {/* Average */}
          {columns.length > 0 && <>
          <text x={(plotL + plotR) / 2} y={TOP + 26} textAnchor="middle" className="fill-white" fontSize="17" fontWeight="700">{avg}</text>
          <text x={(plotL + plotR) / 2} y={TOP + 38} textAnchor="middle" className="fill-doc-muted" fontSize="8">avg bpm</text>
          </>}

          {/* Bars (+ detached dots); key on range so they regrow when the tab changes */}
          <g key={range}>
            {columns.map((c, i) => {
              const top = y(c.hi)
              const height = Math.max(BAR_W, y(c.lo) - top)
              return (
                <g
                  key={i}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  className="cursor-pointer"
                >
                  {/* wide transparent hit area */}
                  <rect x={x(i) - step / 2} y={TOP} width={step} height={BOTTOM - TOP} fill="transparent" />
                  <motion.rect
                    x={x(i) - BAR_W / 2}
                    y={top}
                    width={BAR_W}
                    height={height}
                    rx={BAR_W / 2}
                    fill={`url(#${gradId})`}
                    opacity={hover == null || hover === i ? 1 : 0.45}
                    initial={REDUCED ? false : { scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={tx({ duration: 0.5, delay: 0.15 + i * 0.025, ease: 'easeOut' })}
                    style={{ transformBox: 'fill-box', originY: 1 }}
                  />
                  {c.dot != null && (
                    <motion.rect
                      x={x(i) - BAR_W / 2}
                      y={y(c.dot) - 4}
                      width={BAR_W}
                      height={8}
                      rx={BAR_W / 2}
                      fill={`url(#${gradId})`}
                      initial={REDUCED ? false : { opacity: 0 }}
                      animate={{ opacity: hover == null || hover === i ? 1 : 0.45 }}
                      transition={tx({ delay: 0.5 + i * 0.025 })}
                    />
                  )}
                </g>
              )
            })}
          </g>
        </svg>

        {hovered && hover != null && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg border border-doc-accent/60 bg-doc-bg px-2.5 py-1.5 text-center"
            style={{ left: `${(x(hover) / W) * 100}%`, top: `${((y(hovered.hi) - 8) / H) * 100}%` }}
            role="tooltip"
          >
            <p className="text-[10px] text-doc-muted whitespace-nowrap">{hovered.label}</p>
            <p className="text-xs font-semibold text-white whitespace-nowrap">{hovered.lo === hovered.hi ? hovered.lo : `${hovered.lo}–${hovered.hi}`} bpm</p>
          </div>
        )}
      </div>
      </div>
    </motion.section>
  )
}
