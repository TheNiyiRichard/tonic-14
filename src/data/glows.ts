/**
 * The laptop comes in silver. What you choose is its light: the keyboard
 * backlight, the edge lighting and the screen. Each glow is also a full page
 * theme (a pale base, a near-black ink and a three-colour gradient), so
 * picking one recolours the whole site.
 */
export interface Glow {
  id: string
  name: string
  /** One-line description shown next to the swatches. */
  note: string
  /** Pale page colour. */
  base: string
  /** Text colour, and the colour of dark blocks. */
  ink: string
  /** Gradient stops, in order. `a` also fills the section that follows the hero, with white text on it. */
  a: string
  b: string
  c: string
}

export const glows = [
  {
    id: 'sunrise',
    name: 'Sunrise',
    note: 'Violet into pink into orange. The one on the box.',
    base: '#FFE9E5',
    ink: '#14080E',
    a: '#6A1FD0',
    b: '#C4267A',
    c: '#E4521B',
  },
  {
    id: 'lagoon',
    name: 'Lagoon',
    note: 'Deep blue through to sea green. The calm one.',
    base: '#E6F4FF',
    ink: '#06121F',
    a: '#1D3FD8',
    b: '#0C7FD1',
    c: '#0A8F7A',
  },
  {
    id: 'orchard',
    name: 'Orchard',
    note: 'Leaf green ripening to amber.',
    base: '#F1F8E4',
    ink: '#0E1A08',
    a: '#0B6B47',
    b: '#4E8F10',
    c: '#B36A00',
  },
  {
    id: 'candy',
    name: 'Candy',
    note: 'Magenta, cherry and tangerine. Not subtle.',
    base: '#FFE9F3',
    ink: '#1F0716',
    a: '#B0128A',
    b: '#E0245E',
    c: '#E0561B',
  },
  {
    id: 'graphite',
    name: 'Graphite',
    note: "Black fading to grey. For people who say they don't like colour.",
    base: '#EDEDF0',
    ink: '#0C0C0F',
    a: '#17171C',
    b: '#55555F',
    c: '#7C7C88',
  },
] as const satisfies readonly Glow[]

export const defaultGlow: Glow = glows[0]

export function getGlow(id: string | null | undefined): Glow {
  return glows.find((g) => g.id === id) ?? defaultGlow
}

/** How much ink is mixed into the base for secondary text. Mirrors `--color-muted` in index.css. */
export const MUTED_INK = 0.72
