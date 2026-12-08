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
