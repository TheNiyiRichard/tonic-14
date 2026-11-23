import { lazy, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { useGlow } from '../context/GlowContext'
import type { Spin } from '../three/TurntableScene'
import { GlowPicker } from './GlowPicker'
import { SceneBoundary } from './SceneBoundary'

const TurntableScene = lazy(() => import('../three/TurntableScene'))

const STEP = Math.PI / 12

/** Light picker with a laptop the visitor can spin by dragging or with the arrow keys. */
export function Glows() {
  const { glow } = useGlow()
  const reduced = useReducedMotion() ?? false
  const section = useRef<HTMLElement>(null)
  const inView = useInView(section, { margin: '100px' })
  const spin = useRef<Spin>({ angle: -0.5, held: false })
  const drag = useRef<{ x: number; angle: number } | null>(null)
  const [degrees, setDegrees] = useState(0)

  const report = () => {
    const turn = ((spin.current.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
    setDegrees(Math.round((turn * 180) / Math.PI))
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, angle: spin.current.angle }
    spin.current.held = true
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    spin.current.angle = drag.current.angle + (event.clientX - drag.current.x) * 0.012
  }

  const onPointerEnd = () => {
    if (!drag.current) return
    drag.current = null
    spin.current.held = false
    report()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    spin.current.held = true
    spin.current.angle += event.key === 'ArrowRight' ? STEP : -STEP
    report()
  }

  return (
    <section
      id="glows"
      ref={section}
      className="scroll-mt-20 overflow-hidden border-t border-line bg-paper py-[clamp(4.5rem,10vw,9rem)] text-ink"
    >
      <div className="shell">
        <h2 className="display display-wide m-0 text-[clamp(2.75rem,8.6vw,8.5rem)]">
          Five <span className="grad-text">glows</span>
        </h2>
        <p className="mt-5 mb-0 max-w-[42ch] text-xl leading-snug text-muted">
          The laptop only comes in silver. Pick the light, and the keys, the screen and this whole page follow.
        </p>

        <div className="mt-8 grid items-center gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
          <div
            role="slider"
            tabIndex={0}
            aria-label="Rotate the laptop"
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={degrees}
            aria-valuetext={`${degrees} degrees`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onKeyDown={onKeyDown}
            onBlur={() => {
              spin.current.held = false
            }}
            className="aspect-[4/3] w-full cursor-grab touch-pan-y rounded-3xl select-none active:cursor-grabbing sm:aspect-[16/10] lg:-ml-[4%] lg:w-[104%]"
          >
            <SceneBoundary>
              <TurntableScene glow={glow} spin={spin} active={inView} still={reduced} />
            </SceneBoundary>
          </div>

          <div>
            <div aria-live="polite" className="min-h-[9.5rem]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={glow.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.22 }}
                >
                  <p className="display grad-text m-0 text-[clamp(2.25rem,4.4vw,4rem)]">{glow.name}</p>
                  <p className="mt-3 mb-0 max-w-[30ch] text-xl leading-snug">{glow.note}</p>
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="mt-6">
              <GlowPicker name="glow-showcase" legend="Glow" hideLegend />
            </div>
            <p className="mt-6 mb-0 text-base text-muted">Drag the laptop to turn it, or use the arrow keys.</p>
          </div>
        </div>
      </div>
    </section>
  )
}
