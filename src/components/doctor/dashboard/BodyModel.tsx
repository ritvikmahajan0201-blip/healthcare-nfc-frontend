import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '../../../lib/utils'
import type { BodyMetric } from '../../../lib/mockVitals'
import { HumanFigure } from './HumanFigure'
import { FIGURE_H, FIGURE_W, HOTSPOTS } from './geometry'
import { REDUCED, rise, tx } from './motion'

type HotspotId = keyof typeof HOTSPOTS
const pct = (v: number, of: number) => `${(v / of) * 100}%`

function Hotspot({ id, active, label, onClick }: { id: HotspotId; active: boolean; label: string; onClick: () => void }) {
  const p = HOTSPOTS[id]
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className="absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center group"
      style={{ left: pct(p.x, FIGURE_W), top: pct(p.y, FIGURE_H) }}
    >
      {/* pulsing ring */}
      <motion.span
        className="absolute inset-0 rounded-full bg-doc-accent/25"
        animate={REDUCED ? undefined : { scale: [0.6, 1.25, 0.6], opacity: [0.7, 0.15, 0.7] }}
        transition={tx({ duration: 2.2, repeat: Infinity, ease: 'easeInOut' })}
      />
      <span className={cn('relative w-3 h-3 rounded-full bg-doc-accent shadow-glow flex items-center justify-center transition-transform', active ? 'scale-125' : 'group-hover:scale-110')}>
        <span className="w-1 h-1 rounded-full bg-white" />
      </span>
    </button>
  )
}

interface BodyModelProps {
  metrics: BodyMetric[]
  /** opens the scoped reports for a metric's body part */
  onOpenReports: (metric: BodyMetric) => void
}

export function BodyModel({ metrics, onOpenReports }: BodyModelProps) {
  const [index, setIndex] = useState(0)
  const metric = metrics[index]
  const cycle = (dir: 1 | -1) => setIndex((i) => (i + dir + metrics.length) % metrics.length)

  const hotspotIds = Array.from(new Set(metrics.map((m) => m.hotspot)))
  const anchor = metric ? HOTSPOTS[metric.hotspot] : null

  // Clicking a hotspot shows its reading and opens the matching scoped reports
  const selectHotspot = (id: HotspotId) => {
    const keep = metric?.hotspot === id ? index : metrics.findIndex((m) => m.hotspot === id)
    if (keep < 0) return
    setIndex(keep)
    onOpenReports(metrics[keep])
  }

  return (
    <motion.section variants={rise} className="relative h-full min-h-[520px] flex items-center justify-center" aria-label="Body model">
      <div className="relative h-full max-h-[620px] w-full max-w-[360px]" style={{ aspectRatio: `${FIGURE_W} / ${FIGURE_H}` }}>
        <HumanFigure className="absolute inset-0 w-full h-full" />

        {hotspotIds.map((id) => (
          <Hotspot
            key={id}
            id={id}
            active={metric?.hotspot === id}
            label={`${metrics.find((m) => m.hotspot === id)?.label ?? id}: open reports`}
            onClick={() => selectHotspot(id)}
          />
        ))}

        {/* Reading card attached to the active hotspot */}
        <AnimatePresence mode="wait">
          {metric && anchor && (
            <motion.button
              key={metric.id}
              type="button"
              onClick={() => onOpenReports(metric)}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={tx({ duration: 0.2 })}
              className="absolute w-[112px] rounded-lg border border-doc-accent bg-doc-bg px-3 py-2.5 text-left hover:shadow-glow transition-shadow"
              style={{
                left: `calc(${pct(anchor.x, FIGURE_W)} + ${anchor.x > FIGURE_W / 2 ? '-6px' : '18px'})`,
                top: `calc(${pct(anchor.y, FIGURE_H)} + 22px)`,
                transform: anchor.x > FIGURE_W / 2 ? 'translateX(-10%)' : undefined,
              }}
              aria-label={`${metric.label} ${metric.value}. Open reports`}
            >
              <p className="text-[11px] font-medium text-white leading-tight">{metric.label}</p>
              <p className="text-[10px] text-doc-text/80 mt-1 pl-2">{metric.change}</p>
              <p className="text-[9px] text-doc-text/80 mt-3">{metric.unitLabel}</p>
              <p className="text-xl text-white leading-none mt-0.5">{metric.value}</p>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Cycle through readings */}
      {(['prev', 'next'] as const).map((dir) => (
        <button
          key={dir}
          type="button"
          onClick={() => cycle(dir === 'prev' ? -1 : 1)}
          className={cn(
            'absolute top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg bg-[#1E293B] flex items-center justify-center text-doc-accent shadow-soft hover:brightness-125 transition',
            dir === 'prev' ? 'left-0' : 'right-0'
          )}
          aria-label={dir === 'prev' ? 'Previous reading' : 'Next reading'}
        >
          {dir === 'prev' ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
        </button>
      ))}
    </motion.section>
  )
}
