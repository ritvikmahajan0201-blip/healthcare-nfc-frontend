import type { Transition, Variants } from 'framer-motion'

/** True when the user asked the OS to reduce motion: every dashboard animation becomes instant */
export const REDUCED =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Use for inline transitions: instant when motion is reduced */
export const tx = (t: Transition): Transition => (REDUCED ? { duration: 0 } : t)

/** Parent: reveals children one after another */
export const stagger: Variants = {
  hidden: {},
  show: { transition: REDUCED ? { duration: 0 } : { staggerChildren: 0.07, delayChildren: 0.05 } },
}

/** Child: fade and slide up */
export const rise: Variants = REDUCED
  ? { hidden: { opacity: 1, y: 0 }, show: { opacity: 1, y: 0 } }
  : {
      hidden: { opacity: 0, y: 16 },
      show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
    }

/** Slight lift on hover */
export const lift = REDUCED ? {} : { y: -4, transition: { duration: 0.2 } }

// framer-motion animates SVG pathLength at runtime, but its v11 types reject a numeric pathLength
// in targets, so the cast is kept to this one helper.
/** SVG stroke draw-in to a fraction (0..1). Use with initial="undrawn" animate="drawn". */
export const draw = (to = 1, delay = 0, duration = 1): Variants =>
  ({
    undrawn: { pathLength: REDUCED ? to : 0 },
    drawn: { pathLength: to, transition: tx({ duration, delay, ease: 'easeInOut' }) },
  }) as unknown as Variants
