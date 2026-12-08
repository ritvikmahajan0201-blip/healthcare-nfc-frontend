/** Human figure geometry (SVG units), shared by HumanFigure and BodyModel */
export const FIGURE_W = 300
export const FIGURE_H = 540

export const mirror = (x: number) => FIGURE_W - x

/** Hotspot anchor points on the figure */
export const HOTSPOTS = {
  chest: { x: 168, y: 150 },
  leftElbow: { x: 74, y: 214 },
  rightKnee: { x: mirror(126), y: 386 },
} as const
