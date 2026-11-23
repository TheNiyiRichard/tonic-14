import { glows, type Glow } from '../data/glows'
import type { Keyframe, Shot } from '../lib/timeline'

/**
 * The studio part of the launch film, at 30 frames a second: the laptop on its own, then the end card.
 * (scripts/film-tour.mjs films the live site, and the two are joined between `dive` and `end`.) It reuses the site's
 * laptop and camera, but runs on its own clock so every frame is a pure
 * function of time and can be rendered one at a time.
 */
export const FILM_FPS = 30
export const FILM_SECONDS = 40.5
export const FILM_FRAMES = FILM_FPS * FILM_SECONDS

/** Scene boundaries in seconds. The renderer encodes one file per scene. */
export const scenes = [
  { name: 'title', from: 0, to: 3 },
  { name: 'arrival', from: 3, to: 7 },
  { name: 'power', from: 7, to: 11 },
  { name: 'typing', from: 11, to: 15.5 },
  { name: 'swarm', from: 15.5, to: 21 },
  { name: 'glows', from: 21, to: 25 },
  { name: 'wave', from: 25, to: 28 },
  { name: 'profile', from: 28, to: 30.5 },
  { name: 'inside', from: 30.5, to: 34.5 },
  { name: 'dive', from: 34.5, to: 37 },
  { name: 'end', from: 37, to: 40.5 },
] as const

/**
 * When the dive has filled the frame with colour, and when the end card starts to appear over it.
 * The card must not start before the `end` scene does, because the site tour is cut in between the two.
 */
export const END_CARD = { cover: 36.7, from: 37 }

const deg = (d: number) => (d * Math.PI) / 180
const OPEN = deg(104)

const blank: Shot = {
  az: 0,
  el: 0,
  dist: 8,
  tx: 0,
  ty: 0,
  tz: 0,
  shift: 0,
  lid: 0,
  power: 0,
  boot: 0,
  typed: 0,
  wave: 0,
  storm: 0,
  spell: 0,
  explode: 0,
  approach: 0,
  fill: 0,
}

/** Camera and laptop state by time in seconds. Each entry lists only what changes. */
const script: Array<{ at: number } & Partial<Shot>> = [
  { at: 0, az: deg(-52), el: deg(30), dist: 8.4, ty: 0.05 },
  // The laptop arrives closed and the camera circles it.
  { at: 3, az: deg(-52), el: deg(30), dist: 8.4, shift: 0.3 },
  { at: 5.2, az: deg(-18), el: deg(34), dist: 7.6 },
  { at: 7, az: deg(22), el: deg(24), dist: 7.4 },
  // Lid up, in close on the power key, press, start-up.
  { at: 8.2, az: deg(-16), el: deg(15), dist: 7.6, ty: 0.75, lid: OPEN },
  { at: 9.3, az: deg(34), el: deg(46), dist: 2.5, tx: 1.2, ty: 0.02, tz: -0.7, shift: 0.2 },
  { at: 9.55, power: 1 },
  { at: 9.8, power: 0, boot: 0.12 },
  { at: 11, az: deg(-10), el: deg(16), dist: 7.6, tx: 0, ty: 0.75, tz: 0, shift: 0.34, boot: 1 },
  // It types a sentence.
  { at: 11.4, az: deg(-8), el: deg(24), dist: 7.2, ty: 0.82, tz: -0.1 },
  { at: 15, az: deg(10), el: deg(26), dist: 7, typed: 1 },
  // Keys take off, spin, spell the name, land.
  { at: 15.5, az: deg(4), el: deg(22), dist: 8.8, ty: 0.9, tz: 0, shift: 0.26, typed: 0 },
  { at: 16.8, az: deg(-14), el: deg(20), dist: 9.4, storm: 1 },
  { at: 17.8, az: deg(0), el: deg(15), dist: 9.2, spell: 1 },
  { at: 19.4, az: deg(8), el: deg(15), dist: 9 },
  { at: 20.8, az: deg(-18), el: deg(20), dist: 8, storm: 0, spell: 0 },
  // A slow turn while the glows change.
  { at: 21, az: deg(-24), el: deg(18), dist: 8.2, ty: 0.8, shift: 0.36, wave: 1 },
  { at: 25, az: deg(22), el: deg(14), dist: 8 },
  // In close along the keyboard while a wave of light runs through the keys.
  { at: 25.7, az: deg(-42), el: deg(24), dist: 3, tx: -0.7, ty: 0.02, tz: -0.25, shift: 0 },
  { at: 27.7, az: deg(38), el: deg(20), dist: 3.2, tx: 0.7 },
  // Side on: thickness and ports.
  { at: 28.5, az: deg(-90), el: deg(5), dist: 6.6, tx: 0, ty: 0.6, tz: 0, shift: 0.3, wave: 0 },
  { at: 30.3, az: deg(-74), el: deg(7), dist: 3.4, tx: -0.5, ty: 0.12, tz: -0.5 },
  // Pulled apart, layer by layer.
  { at: 31.6, az: deg(-38), el: deg(30), dist: 11.2, tx: 0, ty: 0.35, tz: 0.35, shift: 0.36, explode: 1 },
  { at: 33.6, az: deg(-48) },
  // Back together, then straight into the screen.
  { at: 34.8, az: deg(-8), el: deg(12), dist: 7.4, ty: 0.85, tz: 0, shift: 0, explode: 0 },
  { at: 35.9, approach: 0.8 },
  { at: END_CARD.cover, approach: 1, fill: 1 },
  { at: FILM_SECONDS },
]

export const filmTimeline: Keyframe[] = script.reduce<Keyframe[]>((frames, step) => {
  const previous: Shot = frames.at(-1) ?? blank
  frames.push({ ...previous, ...step, at: step.at / FILM_SECONDS })
  return frames
}, [])

/** When the laptop starts its drop into frame, and how long it takes. */
export const ARRIVAL = { at: 3, seconds: 1.7 }

const byId = (id: string): Glow => glows.find((glow) => glow.id === id)!

/** Which glow is on at a given time. The cuts land on the beat in the glows scene. */
const glowCuts: Array<[at: number, glow: Glow]> = [
  [0, byId('sunrise')],
  [21.6, byId('lagoon')],
  [22.4, byId('orchard')],
  [23.2, byId('candy')],
  [24, byId('graphite')],
  [24.8, byId('sunrise')],
]

export function glowAt(seconds: number): Glow {
  let current = glowCuts[0][1]
  for (const [at, glow] of glowCuts) if (seconds >= at) current = glow
  return current
}
