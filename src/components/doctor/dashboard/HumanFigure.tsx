import { useId } from 'react'
import { FIGURE_H, FIGURE_W, mirror } from './geometry'

function Limb({ points, width, paint }: { points: [number, number][]; width: number; paint: string }) {
  const d = points.map(([px, py], i) => `${i ? 'L' : 'M'}${px} ${py}`).join(' ')
  return <path d={d} stroke={paint} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
}

/** Front-facing human figure on a floor platform (light gray with soft radial shading) */
export function HumanFigure({ className }: { className?: string }) {
  const id = useId().replace(/:/g, '') // colons break url(#...) references
  const skin = `url(#${id}-skin)`
  const side = (flip: boolean) => {
    const fx = (x: number) => (flip ? mirror(x) : x)
    return (
      <g>
        {/* leg */}
        <Limb points={[[fx(128), 292], [fx(126), 386]]} width={40} paint={skin} />
        <Limb points={[[fx(126), 386], [fx(129), 476]]} width={27} paint={skin} />
        <ellipse cx={fx(124)} cy={493} rx={17} ry={8} fill={skin} />
        {/* arm */}
        <Limb points={[[fx(98), 130], [fx(74), 214]]} width={27} paint={skin} />
        <Limb points={[[fx(74), 214], [fx(50), 292]]} width={20} paint={skin} />
        <ellipse cx={fx(43)} cy={316} rx={11} ry={21} transform={`rotate(${flip ? -18 : 18} ${fx(43)} 316)`} fill={skin} />
      </g>
    )
  }

  return (
    <svg viewBox={`0 0 ${FIGURE_W} ${FIGURE_H}`} className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-skin`} cx="150" cy="230" r="270" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F9FAFB" />
          <stop offset="0.55" stopColor="#E5E7EB" />
          <stop offset="1" stopColor="#B9BFC9" />
        </radialGradient>
        <filter id={`${id}-shade`} x="-20%" y="-10%" width="140%" height="130%">
          <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#000" floodOpacity="0.35" />
        </filter>
      </defs>

      {/* Floor platform */}
      <ellipse cx="150" cy="498" rx="128" ry="36" fill="#1E293B" opacity="0.75" />
      <ellipse cx="150" cy="496" rx="80" ry="20" fill="#2A3446" opacity="0.8" />

      <g filter={`url(#${id}-shade)`}>
        {side(false)}
        {side(true)}
        {/* torso */}
        <path
          d="M150 106 C180 106 202 110 211 124 C219 138 214 162 206 180 C199 206 188 228 187 252 C191 268 195 282 193 300 L107 300 C105 282 109 268 113 252 C112 228 101 206 94 180 C86 162 81 138 89 124 C98 110 120 106 150 106 Z"
          fill={skin}
        />
        {/* subtle chest and abdomen definition */}
        <path d="M118 168 C132 178 146 176 150 170 C154 176 168 178 182 168" stroke="#C9CED6" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <path d="M150 182 V262" stroke="#D3D7DE" strokeWidth="1.2" strokeLinecap="round" />
        {/* neck and head */}
        <rect x="138" y="84" width="24" height="28" rx="10" fill={skin} />
        <ellipse cx="150" cy="60" rx="25" ry="31" fill={skin} />
      </g>
    </svg>
  )
}

