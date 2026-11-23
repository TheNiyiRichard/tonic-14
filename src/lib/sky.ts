import { luminance, mix } from './contrast'

/** Sky colour through one day and night, keyed by clock hour (hours past midnight, running past 24). */
const stops: Array<[hour: number, colour: string]> = [
  [7, '#FFC9B0'],
  [9, '#FFE4CF'],
  [13, '#FFF3DC'],
  [17, '#FFD8A8'],
  [19.5, '#F08A6E'],
  [21, '#8A3F8F'],
  [23, '#2B1552'],
  [29, '#120A2E'],
]

export const DAY_INK = '#14080E'
export const NIGHT_INK = '#FFF1EA'

/** The sky at a given clock hour, and the text colour that reads best on it. */
export function skyAt(hour: number): { sky: string; ink: string; night: boolean } {
  const h = Math.min(stops[stops.length - 1][0], Math.max(stops[0][0], hour))
  let next = stops.findIndex(([at]) => at >= h)
  if (next <= 0) next = 1
  const [fromHour, from] = stops[next - 1]
  const [toHour, to] = stops[next]
  const sky = mix(to, from, (h - fromHour) / (toHour - fromHour))
  const night = luminance(sky) < 0.2
  return { sky, ink: night ? NIGHT_INK : DAY_INK, night }
}
