/**
 * The hero choreography as plain data. Each shot says where the camera is
 * and what the laptop is doing at a point in the scroll; `sampleShot` blends
 * between the two shots around the current scroll position.
 */
export interface Shot {
  /** Camera orbit around the target, in radians. 0 azimuth is straight in front of the laptop. */
  az: number
  el: number
  dist: number
  /** Point the camera looks at, in laptop space. */
  tx: number
  ty: number
  tz: number
  /** How far the laptop sits right of centre on wide screens, as a fraction of half the view. */
  shift: number
  /** Lid angle in radians. 0 is closed. */
  lid: number
  /** 1 while the power key is held down. */
  power: number
  /** Screen start-up: 0 is off, 1 is fully on. */
  boot: number
  /** How much of its demo sentence the laptop has typed, 0 to 1. */
  typed: number
  /** Strength of the wave that runs across the keyboard. */
  wave: number
  /** 0 keys are seated, 1 they are all in the air. */
  storm: number
  /** 1 lines the T, O, N, I and C caps up in front of the camera. */
  spell: number
  /** 0 is assembled, 1 is fully pulled apart. */
  explode: number
  /** 1 moves the camera right up to the screen. */
  approach: number
  /** 1 floods the screen with the glow colour, ready for the next section. */
  fill: number
}

export interface Keyframe extends Shot {
  /** Scroll progress through the stage, from 0 to 1. */
  at: number
}

const deg = (d: number) => (d * Math.PI) / 180

const SHOT_KEYS = [
  'az',
  'el',
  'dist',
  'tx',
  'ty',
  'tz',
  'shift',
  'lid',
  'power',
  'boot',
  'typed',
  'wave',
  'storm',
  'spell',
  'explode',
  'approach',
  'fill',
] as const satisfies ReadonlyArray<keyof Shot>

const OPEN = deg(104)

/** Each entry only lists what changes; everything else carries over from the shot before. */
const script: Array<{ at: number } & Partial<Shot>> = [
  // Closed, turning slowly.
  { at: 0, az: deg(-32), el: deg(34), dist: 7.6, tx: 0, ty: 0.05, tz: 0, shift: 0.34 },
  { at: 0.05, az: deg(26), el: deg(22), dist: 7.4 },
  // The lid opens.
  { at: 0.11, az: deg(-20), el: deg(15), dist: 7.8, ty: 0.75, lid: OPEN },
  // Close-up on the power key, which gets pressed.
  { at: 0.145, az: deg(34), el: deg(46), dist: 2.5, tx: 1.2, ty: 0.02, tz: -0.7, shift: 0.3 },
  { at: 0.17, power: 1 },
  { at: 0.185, power: 0, boot: 0.12 },
  // Pull back while the screen starts up.
  { at: 0.235, az: deg(-10), el: deg(16), dist: 7.2, tx: 0, ty: 0.7, tz: 0, shift: 0.34, boot: 1 },
  // The laptop types a sentence on its own keys.
  { at: 0.25, az: deg(-6), el: deg(24), dist: 7.1, ty: 0.82, tz: -0.1 },
  { at: 0.37, az: deg(9), el: deg(26), dist: 6.9, typed: 1 },
  // Glide along the keyboard as a wave of light runs through the keys.
  { at: 0.4, az: deg(-42), el: deg(24), dist: 3, tx: -0.7, ty: 0.02, tz: -0.25, shift: 0.3, wave: 1 },
  { at: 0.47, az: deg(38), el: deg(20), dist: 3.2, tx: 0.7 },
  // The keycaps lift off, spin up into a funnel, and five of them spell the name.
  { at: 0.5, az: deg(6), el: deg(22), dist: 8.6, tx: 0, ty: 0.85, tz: 0, shift: 0.34, wave: 0, typed: 0 },
  { at: 0.555, az: deg(-14), el: deg(20), dist: 9, storm: 1 },
  { at: 0.595, az: deg(0), el: deg(15), dist: 8.8, spell: 1 },
  { at: 0.63, az: deg(6) },
  { at: 0.68, az: deg(-18), el: deg(20), dist: 8, storm: 0, spell: 0 },
  // Side on: thickness and ports.
  { at: 0.715, az: deg(-90), el: deg(5), dist: 6.6, ty: 0.6 },
  { at: 0.76, az: deg(-74), el: deg(7), dist: 3.4, tx: -0.5, ty: 0.12, tz: -0.5 },
  // Pulled apart.
  { at: 0.82, az: deg(-38), el: deg(30), dist: 10.6, tx: 0, ty: 0.35, tz: 0.35, shift: 0.34, explode: 1 },
  { at: 0.88, az: deg(-46) },
  // Back together, then straight into the screen.
  { at: 0.925, az: deg(-8), el: deg(12), dist: 7.4, ty: 0.85, tz: 0, shift: 0, explode: 0 },
  { at: 0.965, approach: 0.8 },
  { at: 1, approach: 1, fill: 1 },
]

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

export const heroTimeline: Keyframe[] = script.reduce<Keyframe[]>((frames, step) => {
  const previous: Shot = frames.at(-1) ?? blank
  frames.push({ ...previous, ...step })
  return frames
}, [])

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

/** Interpolates between the two keyframes that surround `progress`. */
export function sampleShot(frames: readonly Keyframe[], progress: number): Shot {
  const p = Math.min(1, Math.max(0, progress))
  let next = frames.findIndex((f) => f.at >= p)
  if (next === -1) next = frames.length - 1
  const b = frames[next]
  const a = frames[Math.max(0, next - 1)]
  const span = b.at - a.at
  const t = span === 0 ? 1 : easeInOut((p - a.at) / span)
  const shot = {} as Shot
  for (const key of SHOT_KEYS) shot[key] = a[key] + (b[key] - a[key]) * t
  return shot
}

/** Moves `current` towards `target` in place. `amount` is 0 to 1. */
export function easeShot(current: Shot, target: Shot, amount: number): void {
  for (const key of SHOT_KEYS) current[key] += (target[key] - current[key]) * amount
}

/** Mirrors the `wide:` CSS variant in index.css: landscape and at least 56rem (896px) across. */
export function isWideStage(width: number, height: number): boolean {
  return width >= 896 && width / height >= 9 / 8
}

/** Scroll progress used when the visitor prefers reduced motion: lid open, screen on, nothing moving. */
export const STILL_PROGRESS = 0.24
