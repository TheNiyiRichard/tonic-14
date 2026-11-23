import { describe, expect, it } from 'vitest'
import { BASE_PRICE, defaultBuild, formatPrice, priceFor } from './pricing'

describe('priceFor', () => {
  it('charges the base price for the default build', () => {
    expect(priceFor(defaultBuild)).toBe(BASE_PRICE)
  })

  it('adds memory and storage upgrades together', () => {
    expect(priceFor({ memory: '32', storage: '2000' })).toBe(BASE_PRICE + 400 + 600)
    expect(priceFor({ memory: '24', storage: '512' })).toBe(BASE_PRICE + 200)
  })

  it('rejects options that do not exist', () => {
    expect(() => priceFor({ memory: '64', storage: '512' })).toThrow(/Unknown option/)
  })
})

describe('formatPrice', () => {
  it('formats whole dollars with a thousands separator', () => {
    expect(formatPrice(1299)).toBe('$1,299')
    expect(formatPrice(2299.4)).toBe('$2,299')
  })
})
