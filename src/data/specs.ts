/** Everything on this page is invented for a concept product. */

export interface FactRow {
  label: string
  value: string
  /** Indented detail lines under the main row. */
  details?: Array<{ label: string; value: string }>
}

export const facts: FactRow[] = [
  {
    label: 'Display',
    value: '14.2 in',
    details: [
      { label: 'Resolution', value: '3024 × 1964' },
      { label: 'Refresh rate', value: '120 Hz' },
      { label: 'Peak brightness', value: '1,600 nits' },
    ],
  },
  {
    label: 'Chip',
    value: 'Fizz F1',
    details: [
      { label: 'Processor', value: '10 cores' },
      { label: 'Graphics', value: '16 cores' },
    ],
  },
  { label: 'Memory', value: '16 to 32 GB' },
  { label: 'Storage', value: '512 GB to 2 TB' },
  {
    label: 'Battery',
    value: '72 Wh',
    details: [{ label: 'Video playback', value: '22 hours (92%*)' }],
  },
  {
    label: 'Ports',
    value: '6',
    details: [
      { label: 'USB-C', value: '3' },
      { label: 'HDMI', value: '1' },
      { label: 'SD card', value: '1' },
      { label: 'Headphone', value: '1' },
    ],
  },
  { label: 'Fans', value: '0' },
]

export interface Benchmark {
  task: string
  /** Seconds taken by this model and by the previous one. Lower is better. */
  tonic14: number
  tonic13: number
}

export const benchmarks: Benchmark[] = [
  { task: 'Export a 10-minute 4K video', tonic14: 190, tonic13: 340 },
  { task: 'Build a two-million-line project', tonic14: 48, tonic13: 91 },
  { task: 'Apply a filter to 500 photos', tonic14: 22, tonic13: 41 },
]

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  if (minutes === 0) return `${rest} s`
  return rest === 0 ? `${minutes} min` : `${minutes} min ${rest} s`
}

export interface DaySegment {
  label: string
  hours: number
}

export const BATTERY_HOURS = 22
export const UNPLUG_HOUR = 7

export const daySegments: DaySegment[] = [
  { label: 'Video calls', hours: 3 },
  { label: 'Writing and browsing', hours: 7 },
  { label: 'Photo editing', hours: 4 },
  { label: 'Films', hours: 6 },
  { label: 'Still in the tank', hours: 2 },
]

/** Formats an hour count from midnight as a 24-hour clock time, wrapping past midnight. */
export function clockTime(hour: number): string {
  return `${((hour % 24) + 24) % 24}:00`
}
