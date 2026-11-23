import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'

const LETTERS = [...'tonic']

/**
 * The closing wordmark is kinetic type: each letter's width follows the
 * pointer, swelling when the cursor is close and narrowing as it moves away.
 */
function KineticWordmark() {
  const reduced = useReducedMotion() ?? false
  const letters = useRef<Array<HTMLSpanElement | null>>([])
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (reduced || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const widths = LETTERS.map(() => 110)
    const goals = LETTERS.map(() => 110)
    let frame = 0

    const onMove = (event: PointerEvent) => {
      letters.current.forEach((letter, index) => {
        if (!letter) return
        const box = letter.getBoundingClientRect()
        const distance = Math.abs(event.clientX - (box.left + box.width / 2)) / window.innerWidth
        goals[index] = 150 - Math.min(1, distance * 3.2) * 90
      })
    }
    const onLeave = () => goals.fill(110)

    const tick = () => {
      letters.current.forEach((letter, index) => {
        widths[index] += (goals[index] - widths[index]) * 0.12
        if (letter) letter.style.fontStretch = `${widths[index].toFixed(1)}%`
      })
      frame = requestAnimationFrame(tick)
    }

    const el = wrap.current
    el?.addEventListener('pointermove', onMove)
    el?.addEventListener('pointerleave', onLeave)
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      el?.removeEventListener('pointermove', onMove)
      el?.removeEventListener('pointerleave', onLeave)
    }
  }, [reduced])

  return (
    <div
      ref={wrap}
      aria-hidden
      className="mt-16 flex cursor-default justify-center overflow-hidden pt-[2vw] select-none"
    >
      <span className="display relative flex translate-y-[0.14em] text-[19vw] leading-[0.74] whitespace-nowrap text-paper">
        {LETTERS.map((letter, index) => (
          <span
            key={index}
            ref={(el) => {
              letters.current[index] = el
            }}
            style={{ fontStretch: '110%' }}
          >
            {letter}
          </span>
        ))}
        <span className="grad absolute -right-[0.32em] top-[0.02em] size-[0.24em] rounded-full" />
      </span>
    </div>
  )
}

export function Footer() {
  return (
    <footer className="overflow-hidden bg-ink pt-[clamp(4rem,9vw,8rem)] text-paper">
      <div className="shell grid gap-10 md:grid-cols-2">
        <p className="m-0 max-w-[40ch] text-xl leading-normal opacity-80">
          Tonic 14 is a concept, not a product. The brand, the laptop and every number on this page were invented to
          show what a launch site can look like.
        </p>
        <div className="md:justify-self-end">
          <p className="m-0 text-xl leading-normal">
            Designed and built by
            <span className="block font-bold">Adeniyi Richard Adedokun</span>
          </p>
          <ul className="m-0 mt-4 flex list-none flex-wrap gap-x-6 gap-y-2 p-0 text-lg font-semibold">
            <li>
              <a href="https://adeniyi-richard.netlify.app" className="text-paper underline underline-offset-4">
                Portfolio
              </a>
            </li>
            <li>
              <a href="https://github.com/TheNiyiRichard" className="text-paper underline underline-offset-4">
                GitHub
              </a>
            </li>
          </ul>
          <p className="mt-4 mb-0 opacity-70">React, TypeScript, Tailwind CSS, React Three Fiber and Motion.</p>
        </div>
      </div>
      <KineticWordmark />
    </footer>
  )
}
