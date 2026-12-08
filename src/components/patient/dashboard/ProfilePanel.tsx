import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { addDays, addWeeks, format, isSameDay, startOfWeek } from 'date-fns'
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react'
import { cn, getInitials } from '../../../lib/utils'
import { rise, stagger } from '../../doctor/dashboard/motion'

export interface PanelMessage {
  id: string
  name: string
  preview: string
  time: string
  href?: string
}

interface ProfilePanelProps {
  name: string
  avatar?: string | null
  subtitle: string
  messages: PanelMessage[]
}

const AVATAR_BG = ['#FDBA74', '#93C5FD', '#C4B5FD', '#86EFAC']

function WeekCalendar() {
  const [offset, setOffset] = useState(0)
  const today = new Date()
  const start = startOfWeek(addWeeks(today, offset), { weekStartsOn: 0 })
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))

  return (
    <section aria-label="Calendar">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-pat-text">{format(addDays(start, 3), 'MMM - yyyy')}</h3>
        <div className="flex gap-2">
          {[-1, 1].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setOffset((o) => o + d)}
              className="w-6 h-6 rounded-full border border-pat-border flex items-center justify-center text-pat-muted hover:text-pat-primary hover:border-pat-primary transition-colors"
              aria-label={d < 0 ? 'Previous week' : 'Next week'}
            >
              {d < 0 ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-1 text-center">
        {days.map((d) => {
          const isToday = isSameDay(d, today)
          return (
            <div
              key={d.toISOString()}
              className={cn('flex flex-col items-center gap-2 py-2 rounded-full', isToday ? 'bg-pat-primary text-white shadow-soft py-4 -my-2' : 'text-pat-text')}
              aria-current={isToday ? 'date' : undefined}
            >
              <span className={cn('text-[11px]', isToday ? 'text-white' : 'text-pat-text/70')}>{format(d, 'EEE')}</span>
              <span className="text-sm font-semibold">{format(d, 'd')}</span>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function ProfilePanel({ name, avatar, subtitle, messages }: ProfilePanelProps) {
  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-10 xl:py-4">
      <motion.div variants={rise} className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-pat-text">My Profile</h2>
        <Link to="/profile" className="w-11 h-11 rounded-full bg-pat-bg flex items-center justify-center text-pat-muted hover:text-pat-primary transition-colors" aria-label="Open full profile">
          <MoreHorizontal className="w-5 h-5" />
        </Link>
      </motion.div>

      <motion.div variants={rise} className="flex flex-col items-center text-center">
        {avatar ? (
          <img src={avatar} alt="" className="w-[136px] h-[136px] rounded-full object-cover" />
        ) : (
          <span className="w-[136px] h-[136px] rounded-full bg-gradient-to-br from-pat-primarySoft to-indigo-200 text-pat-primary text-4xl font-bold flex items-center justify-center" aria-hidden="true">
            {getInitials(name)}
          </span>
        )}
        <p className="mt-4 text-2xl font-semibold text-pat-text">{name}</p>
        <p className="text-pat-muted mt-0.5">{subtitle}</p>
      </motion.div>

      <motion.div variants={rise}><WeekCalendar /></motion.div>

      <motion.section variants={rise} aria-labelledby="messages-title">
        <div className="flex items-center justify-between">
          <h3 id="messages-title" className="text-lg font-semibold text-pat-text">Messages</h3>
          <Link to="/access-requests" className="text-sm text-pat-primary hover:underline">See all</Link>
        </div>
        {messages.length === 0 ? (
          <p className="mt-5 text-sm text-pat-muted">No messages match your search.</p>
        ) : (
          <ul className="mt-5 space-y-5">
            {messages.map((m, i) => (
              <li key={m.id}>
                <Link to={m.href ?? '/access-requests'} className="flex items-center gap-3 group">
                  <span className="w-11 h-11 rounded-full flex-shrink-0 flex items-center justify-center text-sm font-bold text-pat-text" style={{ background: AVATAR_BG[i % AVATAR_BG.length] }} aria-hidden="true">
                    {getInitials(m.name)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-pat-text truncate group-hover:text-pat-primary transition-colors">{m.name}</p>
                    <p className="text-xs text-pat-muted truncate">{m.preview}</p>
                  </div>
                  <span className="text-xs text-pat-muted flex-shrink-0 self-start mt-1">{m.time}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </motion.section>
    </motion.div>
  )
}
