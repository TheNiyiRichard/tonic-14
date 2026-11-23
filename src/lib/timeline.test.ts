import { describe, expect, it } from 'vitest'
import { STILL_PROGRESS, easeShot, heroTimeline, isWideStage, sampleShot } from './timeline'

describe('heroTimeline', () => {
  it('runs from 0 to 1 in scroll order', () => {
    const times = heroTimeline.map((f) => f.at)
    expect(times[0]).toBe(0)
    expect(times.at(-1)).toBe(1)
    expect(times).toEqual([...times].sort((a, b) => a - b))
  })

  it('starts closed and dark, and ends inside a fully lit screen', () => {
    const first = sampleShot(heroTimeline, 0)
    expect(first.lid).toBe(0)
    expect(first.boot).toBe(0)
    const last = sampleShot(heroTimeline, 1)
    expect(last.approach).toBe(1)
    expect(last.fill).toBe(1)
    expect(last.explode).toBe(0)
    expect(last.storm).toBe(0)
  })

  it('only sends the keys flying while the lid is open and the laptop is assembled', () => {
    for (let p = 0; p <= 1; p += 0.005) {
      const shot = sampleShot(heroTimeline, p)
      if (shot.storm > 0.01) {
        expect(shot.lid).toBeGreaterThan(1.5)
        expect(shot.explode).toBeLessThan(0.01)
      }
    }
  })

  it('finishes typing before the keys leave the keyboard', () => {
    for (let p = 0; p <= 1; p += 0.005) {
      const shot = sampleShot(heroTimeline, p)
      if (shot.typed > 0.01 && shot.typed < 0.99) expect(shot.storm).toBe(0)
    }
  })

  it('shows a calm, switched-on laptop for reduced motion', () => {
    const still = sampleShot(heroTimeline, STILL_PROGRESS)
    expect(still.boot).toBe(1)
    expect(still.storm).toBe(0)
    expect(still.wave).toBe(0)
    expect(still.typed).toBe(0)
  })
})

describe('sampleShot', () => {
  it('clamps progress outside 0 to 1', () => {
    expect(sampleShot(heroTimeline, -3)).toEqual(sampleShot(heroTimeline, 0))
    expect(sampleShot(heroTimeline, 7)).toEqual(sampleShot(heroTimeline, 1))
  })
})

describe('easeShot', () => {
  it('moves part of the way towards the target', () => {
    const current = sampleShot(heroTimeline, 0)
    const target = sampleShot(heroTimeline, 0.11)
    const before = current.lid
    easeShot(current, target, 0.5)
    expect(current.lid).toBeCloseTo((before + target.lid) / 2)
  })
})

describe('isWideStage', () => {
  it('treats landscape desktops as wide and phones or portrait tablets as narrow', () => {
    expect(isWideStage(1440, 900)).toBe(true)
    expect(isWideStage(390, 844)).toBe(false)
    expect(isWideStage(820, 1180)).toBe(false)
    expect(isWideStage(844, 390)).toBe(false)
  })
})
