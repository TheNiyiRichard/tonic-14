import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { KEYBOARD_DEPTH, KEYBOARD_WIDTH, keys, type KeyDef } from '../three/keyboard'

/** Maps a physical key (KeyboardEvent.code) to a key on the drawn keyboard. */
function buildCodeMap(): Map<string, number> {
  const byLegend = (legend: string, nth = 0) =>
    keys.filter((key) => key.kind === 'text' && key.legend === legend)[nth]?.index
  const byKind = (kind: KeyDef['kind'], nth = 0) => keys.filter((key) => key.kind === kind)[nth]?.index
  const map = new Map<string, number | undefined>()
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') map.set(`Key${letter}`, byLegend(letter))
  for (const digit of '0123456789') map.set(`Digit${digit}`, byLegend(digit))
  for (let i = 1; i <= 12; i++) map.set(`F${i}`, byLegend(`F${i}`))
  const named: Record<string, string> = {
    Backquote: '`',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/',
    Escape: 'esc',
    Backspace: 'delete',
    Tab: 'tab',
    CapsLock: 'caps',
    Enter: 'return',
    ShiftLeft: 'shift',
    Fn: 'fn',
    ControlLeft: 'ctrl',
    ControlRight: 'ctrl',
    AltLeft: 'alt',
  }
  for (const [code, legend] of Object.entries(named)) map.set(code, byLegend(legend))
  map.set('ShiftRight', byLegend('shift', 1))
  map.set('AltRight', byLegend('alt', 1))
  map.set('MetaLeft', byKind('brand'))
  map.set('MetaRight', byKind('brand', 1))
  map.set('Space', byKind('blank'))
  map.set('ArrowLeft', byKind('left'))
  map.set('ArrowRight', byKind('right'))
  map.set('ArrowUp', byKind('up'))
  map.set('ArrowDown', byKind('down'))
  return new Map([...map].filter((entry): entry is [string, number] => entry[1] !== undefined))
}

const codeMap = buildCodeMap()
const MAX_CHARS = 22

function Legend({ keyDef }: { keyDef: KeyDef }) {
  switch (keyDef.kind) {
    case 'text':
      return <>{keyDef.legend}</>
    case 'power':
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-[42%]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        >
          <path d="M12 3v8" />
          <path d="M6.6 6.8a8 8 0 1 0 10.8 0" />
        </svg>
      )
    case 'brand':
      return (
        <svg viewBox="0 0 24 24" className="size-[38%]" fill="none" stroke="currentColor" strokeWidth="3">
          <circle cx="11" cy="13" r="6" />
          <circle cx="19.5" cy="4.5" r="2" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'left':
    case 'right':
    case 'up':
    case 'down': {
      const turn = { right: 0, down: 90, left: 180, up: 270 }[keyDef.kind]
      return (
        <svg viewBox="0 0 24 24" className="h-[60%]" fill="currentColor" style={{ rotate: `${turn}deg` }}>
          <path d="M17 12 8 6.5v11z" />
        </svg>
      )
    }
    default:
      return null
  }
}

/**
 * The same 78-key layout as the 3D model, drawn in HTML. Click or tap the
 * keys, or focus the keyboard and type: caps go down, light up in the glow's
 * gradient, and the letters appear above.
 */
export function TryKeys() {
  const [down, setDown] = useState<ReadonlySet<number>>(new Set())
  const [text, setText] = useState('')
  const timers = useRef(new Map<number, number>())

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), [])

  const type = (key: KeyDef) => {
    if (key.kind === 'text' && key.legend.length === 1)
      setText((value) => (value + key.legend.toLowerCase()).slice(-MAX_CHARS))
    else if (key.kind === 'blank') setText((value) => (value + ' ').slice(-MAX_CHARS))
    else if (key.legend === 'delete') setText((value) => value.slice(0, -1))
  }

  const press = (index: number, held: boolean) => {
    window.clearTimeout(timers.current.get(index))
    setDown((current) => new Set(current).add(index))
    // Taps and clicks release on their own; held physical keys release on keyup.
    if (!held)
      timers.current.set(
        index,
        window.setTimeout(() => release(index), 160),
      )
  }

  const release = (index: number) =>
    setDown((current) => {
      const next = new Set(current)
      next.delete(index)
      return next
    })

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = codeMap.get(event.code)
    // Tab and Escape keep their normal jobs, so the keyboard never traps focus.
    if (index === undefined || event.code === 'Tab' || event.code === 'Escape') {
      if (event.code === 'Escape') event.currentTarget.blur()
      return
    }
    if (event.metaKey || event.ctrlKey) return
    event.preventDefault()
    if (!event.repeat) press(index, true)
    type(keys[index])
  }

  const onKeyUp = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = codeMap.get(event.code)
    if (index !== undefined) release(index)
  }

  return (
    <section id="try" className="scroll-mt-20 bg-paper py-[clamp(4.5rem,10vw,9rem)] text-ink">
      <div className="shell">
        <h2 className="display m-0 text-[clamp(2.75rem,7vw,6.5rem)]">
          Go on, <span className="grad-text">type something</span>
        </h2>
        <p className="mt-6 mb-0 max-w-[44ch] text-xl leading-normal text-muted">
          Click the keyboard and use your own keys, or tap the caps. Press Escape to let go.
        </p>

        <p
          aria-live="polite"
          className="display display-wide mt-10 mb-0 flex min-h-[1.1em] items-center overflow-hidden text-[clamp(2rem,7.4vw,6.5rem)] whitespace-pre"
        >
          <span className={text ? 'grad-text' : 'text-ink/20'}>{text || 'hello'}</span>
          <span
            aria-hidden
            className="grad ml-[0.08em] inline-block h-[0.82em] w-[0.09em] animate-pulse rounded-full"
          />
        </p>

        <div
          role="group"
          tabIndex={0}
          aria-label="Keyboard you can type on. Press Escape to leave."
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
          onBlur={() => setDown(new Set())}
          className="mt-8 overflow-x-auto rounded-2xl outline-offset-8 focus-visible:outline-g2"
        >
          {/* On small screens the keyboard keeps a usable key size and scrolls sideways. */}
          <div className="relative w-full min-w-[42rem] rounded-[1.1rem] bg-ink p-[1.1%] shadow-[0_30px_60px_-30px_rgb(0_0_0/0.5)]">
            <div
              className="relative w-full"
              style={{ aspectRatio: `${KEYBOARD_WIDTH} / ${KEYBOARD_DEPTH}`, containerType: 'inline-size' }}
            >
              {keys.map((key) => {
                const pressed = down.has(key.index)
                return (
                  <button
                    key={key.index}
                    type="button"
                    tabIndex={-1}
                    aria-hidden
                    onPointerDown={() => {
                      press(key.index, false)
                      type(key)
                    }}
                    className={`absolute grid cursor-pointer place-items-center rounded-[0.7cqw] border-0 p-0 font-semibold transition-[transform,background-color,color] duration-100 select-none ${
                      pressed ? 'grad scale-[0.94] text-white' : 'bg-white/[0.09] text-paper/80 hover:bg-white/[0.16]'
                    }`}
                    style={{
                      left: `${((key.x - key.width / 2) / KEYBOARD_WIDTH + 0.5) * 100}%`,
                      top: `${((key.z - key.depth / 2) / KEYBOARD_DEPTH + 0.5) * 100}%`,
                      width: `${(key.width / KEYBOARD_WIDTH) * 100}%`,
                      height: `${(key.depth / KEYBOARD_DEPTH) * 100}%`,
                      fontSize: key.legend.length > 1 ? '1.25cqw' : '2.1cqw',
                    }}
                  >
                    <Legend keyDef={key} />
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
