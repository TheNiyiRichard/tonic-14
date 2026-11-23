/**
 * Keyboard layout and the texture that holds every key legend.
 * 78 keys in six rows, each row 14.5 key-widths across.
 */

export const KEY_PITCH = 0.19
export const KEY_GAP = 0.024
export const KEY_HEIGHT = 0.022
export const ROW_UNITS = 14.5
export const KEYBOARD_WIDTH = ROW_UNITS * KEY_PITCH
export const KEYBOARD_DEPTH = 6 * KEY_PITCH

type Kind = 'text' | 'power' | 'brand' | 'left' | 'right' | 'up' | 'down' | 'blank'

interface KeySpec {
  legend: string
  /** Width in key units. */
  width: number
  kind: Kind
  /** Half-height keys used for the arrow cluster. */
  half?: 'top' | 'bottom'
  /** Stacks on the previous key's column instead of advancing. */
  stack?: boolean
}

const k = (legend: string, width = 1, kind: Kind = 'text'): KeySpec => ({ legend, width, kind })
const letters = (row: string) => [...row].map((c) => k(c))

const FN_WIDTH = ROW_UNITS / 14

const rows: KeySpec[][] = [
  [k('esc', FN_WIDTH), ...Array.from({ length: 12 }, (_, i) => k(`F${i + 1}`, FN_WIDTH)), k('', FN_WIDTH, 'power')],
  [...letters('`1234567890-='), k('delete', 1.5)],
  [k('tab', 1.5), ...letters('QWERTYUIOP[]\\')],
  [k('caps', 1.75), ...letters("ASDFGHJKL;'"), k('return', 1.75)],
  [k('shift', 2.25), ...letters('ZXCVBNM,./'), k('shift', 2.25)],
  [
    k('fn'),
    k('ctrl'),
    k('alt'),
    k('', 1.25, 'brand'),
    k('', 5, 'blank'),
    k('', 1.25, 'brand'),
    k('alt'),
    { legend: '', width: 1, kind: 'left', half: 'bottom' },
    { legend: '', width: 1, kind: 'up', half: 'top' },
    { legend: '', width: 1, kind: 'down', half: 'bottom', stack: true },
    { legend: '', width: 1, kind: 'right', half: 'bottom' },
  ],
]

export interface KeyDef {
  index: number
  legend: string
  kind: Kind
  /** Centre of the key on the deck, in scene units. */
  x: number
  z: number
  /** Cap size in scene units. */
  width: number
  depth: number
  /** Legend size relative to a full key. */
  legendScale: number
  /** 0 at the middle of the keyboard, 1 at its far corners. Used to stagger animations. */
  spread: number
}

function buildKeys(): KeyDef[] {
  const keys: KeyDef[] = []
  const left = -KEYBOARD_WIDTH / 2
  const back = -KEYBOARD_DEPTH / 2
  rows.forEach((row, rowIndex) => {
    let cursor = 0
    row.forEach((spec) => {
      if (spec.stack) cursor -= spec.width
      const full = KEY_PITCH - KEY_GAP
      const depth = spec.half ? (KEY_PITCH - KEY_GAP * 1.5) / 2 : full
      const rowCentre = back + (rowIndex + 0.5) * KEY_PITCH
      const offset = spec.half ? ((spec.half === 'top' ? -1 : 1) * (depth + KEY_GAP / 2)) / 2 : 0
      keys.push({
        index: keys.length,
        legend: spec.legend,
        kind: spec.kind,
        x: left + (cursor + spec.width / 2) * KEY_PITCH,
        z: rowCentre + offset,
        width: spec.width * KEY_PITCH - KEY_GAP,
        depth,
        legendScale: spec.half ? 0.5 : 1,
        spread: 0,
      })
      cursor += spec.width
    })
  })
  const reach = Math.hypot(KEYBOARD_WIDTH / 2, KEYBOARD_DEPTH / 2)
  for (const key of keys) key.spread = Math.hypot(key.x, key.z) / reach
  return keys
}

export const keys: readonly KeyDef[] = buildKeys()
export const powerKey: KeyDef = keys.find((key) => key.kind === 'power')!

/** The caps that line up to spell the name, in reading order. */
export const nameKeys: readonly KeyDef[] = [...'TONIC'].map((letter) => keys.find((key) => key.legend === letter)!)

/* ---------- Legend atlas ---------- */

const CELL = 200
const COLUMNS = 10
const ATLAS_ROWS = Math.ceil(keys.length / COLUMNS)

/** UV rectangle [u0, v0, u1, v1] of a key's legend inside the atlas. */
export function legendUv(index: number): [number, number, number, number] {
  const column = index % COLUMNS
  const row = Math.floor(index / COLUMNS)
  return [column / COLUMNS, 1 - (row + 1) / ATLAS_ROWS, (column + 1) / COLUMNS, 1 - row / ATLAS_ROWS]
}

function drawArrow(ctx: CanvasRenderingContext2D, kind: Kind) {
  const turns = { right: 0, down: 1, left: 2, up: 3 }[kind as 'right' | 'down' | 'left' | 'up']
  ctx.save()
  ctx.rotate((turns * Math.PI) / 2)
  ctx.beginPath()
  ctx.moveTo(34, 0)
  ctx.lineTo(-26, -36)
  ctx.lineTo(-26, 36)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/**
 * Draws every legend in white on black. The texture is used additively, so
 * black adds nothing and the glyphs take the colour of the backlight.
 */
export function drawLegendAtlas(fontFamily: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = COLUMNS * CELL
  canvas.height = ATLAS_ROWS * CELL
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#fff'
  ctx.strokeStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineCap = 'round'

  for (const key of keys) {
    ctx.save()
    ctx.translate((key.index % COLUMNS) * CELL + CELL / 2, Math.floor(key.index / COLUMNS) * CELL + CELL / 2)
    switch (key.kind) {
      case 'power':
        ctx.lineWidth = 13
        ctx.beginPath()
        ctx.arc(0, 6, 44, -Math.PI / 2 + 0.62, -Math.PI / 2 - 0.62 + Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(0, -52)
        ctx.lineTo(0, -2)
        ctx.stroke()
        break
      case 'brand':
        ctx.lineWidth = 15
        ctx.beginPath()
        ctx.arc(-6, 8, 34, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(46, -40, 12, 0, Math.PI * 2)
        ctx.fill()
        break
      case 'left':
      case 'right':
      case 'up':
      case 'down':
        drawArrow(ctx, key.kind)
        break
      case 'text': {
        const single = key.legend.length === 1
        const size = single ? 104 : key.legend.length <= 3 ? 62 : 50
        ctx.font = `${single ? 600 : 500} ${size}px ${fontFamily}`
        ctx.fillText(key.legend, 0, single ? 6 : 4)
        break
      }
      case 'blank':
        break
    }
    ctx.restore()
  }
  return canvas
}
