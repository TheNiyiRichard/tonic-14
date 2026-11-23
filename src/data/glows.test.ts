import { describe, expect, it } from 'vitest'
import { contrastRatio, mix } from '../lib/contrast'
import { MUTED_INK, getGlow, glows } from './glows'

describe('glow themes', () => {
  it.each(glows.map((g) => [g.name, g] as const))('%s keeps text readable (WCAG AA)', (_, g) => {
    // Body text and secondary text on the page.
    expect(contrastRatio(g.ink, g.base)).toBeGreaterThanOrEqual(7)
    expect(contrastRatio(mix(g.ink, g.base, MUTED_INK), g.base)).toBeGreaterThanOrEqual(4.5)
    // Page-coloured text on dark blocks, and white text on the colour-flood section.
    expect(contrastRatio(g.base, g.ink)).toBeGreaterThanOrEqual(7)
    expect(contrastRatio('#FFFFFF', g.a)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(glows.map((g) => [g.name, g] as const))('%s keeps gradient headings and graphics visible', (_, g) => {
    // Large display type and chart fills need at least 3:1 against the page.
    for (const stop of [g.a, g.b, g.c]) expect(contrastRatio(stop, g.base)).toBeGreaterThanOrEqual(3)
  })

  it('falls back to the default glow for unknown ids', () => {
    expect(getGlow('beige').id).toBe(glows[0].id)
    expect(getGlow(null).id).toBe(glows[0].id)
  })
})
