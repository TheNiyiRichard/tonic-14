import { describe, expect, it } from 'vitest'
import { BATTERY_HOURS, clockTime, daySegments, formatDuration } from './specs'

describe('specs helpers', () => {
  it('formats durations in minutes and seconds', () => {
    expect(formatDuration(22)).toBe('22 s')
    expect(formatDuration(120)).toBe('2 min')
    expect(formatDuration(190)).toBe('3 min 10 s')
  })

  it('wraps clock times past midnight', () => {
    expect(clockTime(7)).toBe('7:00')
    expect(clockTime(27)).toBe('3:00')
  })

  it('accounts for every hour of battery life', () => {
    expect(daySegments.reduce((sum, s) => sum + s.hours, 0)).toBe(BATTERY_HOURS)
  })
})
