import type { Variants } from 'framer-motion'

/** Parent: reveals children one after another */
export const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
}

/** Child: fade and slide up */
export const rise: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
}

/** Slight lift on hover */
export const lift = { y: -4, transition: { duration: 0.2 } }

/** SVG stroke draw-in to a fraction (0..1). Use with initial="undrawn" animate="drawn". */
// framer-motion animates SVG pathLength at runtime, but its v11 types reject a numeric pathLength
// in targets, so the cast is kept to this one helper.
export const draw = (to = 1, delay = 0, duration = 1): Variants =>
  ({
    undrawn: { pathLength: 0 },
    drawn: { pathLength: to, transition: { duration, delay, ease: 'easeInOut' } },
  }) as unknown as Variants
