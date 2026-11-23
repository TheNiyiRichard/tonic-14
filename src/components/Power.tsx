import { useEffect, useRef, useState } from 'react'
import { animate, useInView, useReducedMotion } from 'motion/react'
import { benchmarks, formatDuration, type Benchmark } from '../data/specs'

/** Seconds of animation the slower laptop takes to finish a task. The faster one stops proportionally sooner. */
const RACE_SECONDS = 2.8

/**
 * One benchmark as a race. Both bars grow at the same speed and each stops
 * when its laptop finishes, so the shorter bar is the faster machine. The
 * clocks beside them count up as the bars move.
 */
function Race({ item, run }: { item: Benchmark; run: number }) {
  const reduced = useReducedMotion() ?? false
  const fastBar = useRef<HTMLDivElement>(null)
  const slowBar = useRef<HTMLDivElement>(null)
  const fastClock = useRef<HTMLSpanElement>(null)
  const slowClock = useRef<HTMLSpanElement>(null)
  const share = item.tonic14 / item.tonic13

  useEffect(() => {
    const paint = (fast: number, slow: number) => {
      if (fastBar.current) fastBar.current.style.width = `${fast * share * 100}%`
      if (slowBar.current) slowBar.current.style.width = `${slow * 100}%`
      if (fastClock.current) fastClock.current.textContent = formatDuration(Math.round(fast * item.tonic14))
      if (slowClock.current) slowClock.current.textContent = formatDuration(Math.round(slow * item.tonic13))
    }
    // Before the first run, and with reduced motion, show the finished result.
    if (run === 0 || reduced) {
      paint(1, 1)
      return
    }
    let fast = 0
    let slow = 0
    const controls = [
      animate(0, 1, { duration: RACE_SECONDS * share, ease: 'linear', onUpdate: (v) => paint((fast = v), slow) }),
      animate(0, 1, { duration: RACE_SECONDS, ease: 'linear', onUpdate: (v) => paint(fast, (slow = v)) }),
    ]
    return () => controls.forEach((control) => control.stop())
  }, [run, reduced, item, share])

  return (
    <li className="grid gap-x-10 gap-y-3 lg:grid-cols-[18rem_1fr] lg:items-center">
      <h3 className="m-0 text-xl leading-snug font-semibold">{item.task}</h3>
      <div className="grid gap-2">
        <div className="flex items-center gap-4">
          <div className="h-11 flex-1">
            <div
              ref={fastBar}
              className="grad flex h-full min-w-24 items-center rounded-r-full px-4 font-bold text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.4)]"
              style={{ width: `${share * 100}%` }}
            >
              <span className="truncate">Tonic 14</span>
            </div>
          </div>
          <span ref={fastClock} className="w-28 shrink-0 text-right text-lg font-bold tabular-nums">
            {formatDuration(item.tonic14)}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <div className="h-11 flex-1">
            <div
              ref={slowBar}
              className="flex h-full min-w-24 items-center rounded-r-full bg-ink/12 px-4 font-semibold text-muted"
              style={{ width: '100%' }}
            >
              <span className="truncate">Tonic 13</span>
            </div>
          </div>
          <span ref={slowClock} className="w-28 shrink-0 text-right text-lg text-muted tabular-nums">
            {formatDuration(item.tonic13)}
          </span>
        </div>
      </div>
    </li>
  )
}

export function Power() {
  const section = useRef<HTMLElement>(null)
  const inView = useInView(section, { once: true, amount: 0.45 })
  const [run, setRun] = useState(0)

  useEffect(() => {
    if (inView) setRun((value) => value || 1)
  }, [inView])

  return (
    <section
      id="power"
      ref={section}
      className="scroll-mt-20 border-t border-line bg-paper py-[clamp(4.5rem,10vw,9rem)] text-ink"
    >
      <div className="shell">
        <h2 className="display m-0 max-w-[13ch] text-[clamp(2.75rem,7vw,6.5rem)]">
          Ten cores, <span className="grad-text">nothing that spins</span>
        </h2>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
          <p className="m-0 max-w-[46ch] text-xl leading-normal text-muted">
            The Fizz F1 chip finishes heavy work in a little over half the time last year's Tonic 13 took, and it does
            it in silence. Both bars move at the same speed. The first to stop wins.
          </p>
          <button type="button" onClick={() => setRun((value) => value + 1)} className="button button-solid">
            Run the race again
          </button>
        </div>

        <ul className="m-0 mt-14 grid list-none gap-10 p-0 lg:mt-16">
          {benchmarks.map((item) => (
            <Race key={item.task} item={item} run={run} />
          ))}
        </ul>
      </div>
    </section>
  )
}
