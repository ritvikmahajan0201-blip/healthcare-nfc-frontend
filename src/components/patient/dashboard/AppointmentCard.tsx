import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { Eye, Star, PersonStanding } from 'lucide-react'
import { getInitials } from '../../../lib/utils'
import { REDUCED, lift, rise, tx } from '../../doctor/dashboard/motion'

const PIN_COLORS = ['#FDBA74', '#93C5FD', '#C4B5FD', '#86EFAC', '#FCA5A5']

function MiniAvatar({ name, i, size = 22 }: { name: string; i: number; size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-full ring-2 ring-white text-[8px] font-bold text-pat-text"
      style={{ width: size, height: size, background: PIN_COLORS[i % PIN_COLORS.length] }}
      title={name}
    >
      {getInitials(name)}
    </span>
  )
}

/** Stylised map drawn in SVG (no map API) */
function MapArt() {
  return (
    <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="200" height="200" fill="#ECEEF3" />
      {/* water */}
      <path d="M150 0 C140 30 165 45 158 70 C150 95 175 110 200 105 V0 Z" fill="#CFE7F7" />
      {/* parks */}
      <rect x="18" y="128" width="38" height="26" rx="4" fill="#DDEFD9" />
      <rect x="96" y="150" width="30" height="34" rx="4" fill="#DDEFD9" />
      {/* streets */}
      <g stroke="#fff" strokeLinecap="round" fill="none">
        <path d="M0 40 L200 58" strokeWidth="6" />
        <path d="M0 110 C60 100 110 120 200 140" strokeWidth="7" />
        <path d="M40 0 L58 200" strokeWidth="5" />
        <path d="M110 0 C100 70 130 130 118 200" strokeWidth="5" />
        <path d="M0 175 L200 186" strokeWidth="4" />
        <path d="M150 70 L176 200" strokeWidth="3" />
        <path d="M0 76 L90 82" strokeWidth="3" />
      </g>
      {/* route */}
      <motion.path d="M118 64 C104 78 92 84 98 102 C104 118 82 130 76 142 C70 156 74 166 70 176"
        fill="none" stroke="#4F46E5" strokeWidth="2.2" strokeDasharray="5 4" strokeLinecap="round"
        initial={REDUCED ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={tx({ duration: 0.8, delay: 0.5 })} />
    </svg>
  )
}

interface AppointmentCardProps {
  title: string
  time: string
  location: string
  attendees: string[]
  extra: number
  eta: string
}

export function AppointmentCard({ title, time, location, attendees, extra, eta }: AppointmentCardProps) {
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`
  return (
    <motion.section variants={rise} whileHover={lift} className="bg-pat-surface rounded-card shadow-soft p-2 flex gap-3 h-full" aria-label={`${title} session`}>
      <div className="relative w-[55%] min-h-[200px] rounded-2xl overflow-hidden">
        <MapArt />
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-white/90 px-2 py-1 text-[8px] font-semibold text-pat-text shadow-sm hover:bg-white"
        >
          <Eye className="w-2.5 h-2.5" /> View on Google Map
        </a>
        {/* destination star pin */}
        <span className="absolute left-[56%] top-[22%] -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-pat-orange ring-4 ring-white flex items-center justify-center shadow-soft">
          <Star className="w-3.5 h-3.5 fill-white text-white" />
        </span>
        {/* people on the route */}
        <span className="absolute left-[28%] top-[55%] -translate-x-1/2 -translate-y-1/2 flex items-center gap-1">
          <span className="rounded bg-white px-1 py-0.5 text-[6px] leading-tight text-pat-text shadow-sm">{eta}</span>
          <MiniAvatar name={attendees[0] ?? 'A'} i={0} size={26} />
        </span>
        <span className="absolute left-[42%] top-[82%] -translate-x-1/2 -translate-y-1/2 flex items-center gap-1">
          <span className="w-5 h-5 rounded bg-white flex items-center justify-center shadow-sm"><PersonStanding className="w-3 h-3 text-pat-primary" /></span>
          <MiniAvatar name={attendees[1] ?? 'B'} i={1} size={26} />
        </span>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center text-center py-3 pr-2">
        <PersonStanding className="w-8 h-8 text-pat-primary" strokeWidth={2.2} aria-hidden="true" />
        <p className="mt-2 font-semibold text-pat-text">{title}</p>
        <p className="mt-3 text-[10px] text-pat-text">{time}</p>
        <p className="text-[10px] text-pat-text">{location}</p>
        <div className="mt-3 flex items-center">
          <div className="flex -space-x-1.5">{attendees.map((a, i) => <MiniAvatar key={a} name={a} i={i} />)}</div>
          <span className="ml-1.5 text-[10px] text-pat-muted">+{extra}</span>
        </div>
        <button type="button" onClick={() => toast.success(`Joined ${title} (sample session)`)} className="mt-3 w-full rounded-full bg-pat-primary py-2 text-xs font-semibold text-white hover:brightness-110 transition">
          Join
        </button>
      </div>
    </motion.section>
  )
}
