import { describe, expect, it } from 'vitest'
import { contrastRatio } from './contrast'
import { skyAt } from './sky'

describe('skyAt', () => {
  it('starts pale at sunrise and ends dark before dawn', () => {
    expect(skyAt(7).night).toBe(false)
    expect(skyAt(29).night).toBe(true)
  })

  it('clamps hours outside the day', () => {
    expect(skyAt(2)).toEqual(skyAt(7))
    expect(skyAt(40)).toEqual(skyAt(29))
  })

  it('keeps large text readable at every quarter hour', () => {
    for (let hour = 7; hour <= 29; hour += 0.25) {
      const { sky, ink } = skyAt(hour)
      expect(contrastRatio(sky, ink)).toBeGreaterThanOrEqual(4)
    }
  })
})
