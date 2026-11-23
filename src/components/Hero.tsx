import { lazy, useRef, useState } from 'react'
import {
  motion,
  useInView,
  useMotionTemplate,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react'
import { useGlow } from '../context/GlowContext'
import { layerLabels } from '../data/layers'
import { BASE_PRICE, formatPrice } from '../lib/pricing'
import { STILL_PROGRESS } from '../lib/timeline'
import { SceneBoundary } from './SceneBoundary'

const HeroScene = lazy(() => import('../three/HeroScene'))

interface Beat {
  /** Scroll range, 0 to 1, in which the caption is on screen. Matches the shots in lib/timeline.ts. */
  from: number
  to: number
  title: string
  body: string
}

const beats: Beat[] = [
  {
    from: 0.125,
    to: 0.205,
    title: 'One press',
    body: 'The power key sits at the top right and reads your fingerprint. The display is on before your finger lifts.',
  },
  {
    from: 0.25,
    to: 0.385,
    title: 'It types back',
    body: 'Keep scrolling. Every key press you see is the real cap moving 1.2 mm, and the words land on its own screen.',
  },
  {
    from: 0.4,
    to: 0.485,
    title: 'Keys that carry your colour',
    body: 'Every legend is backlit, and the light runs the width of the keyboard in the glow you choose.',
  },
  {
    from: 0.51,
    to: 0.665,
    title: '78 caps, each its own part',
    body: 'Every key is cut, printed and lit separately. So we let them out for a minute.',
  },
  {
    from: 0.7,
    to: 0.79,
    title: '11.9 mm, hinge to lip',
    body: 'Two USB-C ports and a headphone jack on this side. USB-C, HDMI and an SD card slot on the other.',
  },
  {
    from: 0.81,
    to: 0.905,
    title: 'Nothing inside spins',
    body: 'Display, keyboard, logic board, speakers and battery. The F1 chip runs cool enough to need no fan.',
  },
]

function Caption({ beat, progress }: { beat: Beat; progress: MotionValue<number> }) {
  const fade = 0.02
  const opacity = useTransform(progress, [beat.from, beat.from + fade, beat.to - fade, beat.to], [0, 1, 1, 0])
  const y = useTransform(progress, [beat.from, beat.from + fade, beat.to - fade, beat.to], [28, 0, 0, -28])

  return (
    <motion.div
      style={{ opacity, y }}
      className="pointer-events-none absolute inset-x-0 bottom-0 pb-[8svh] wide:inset-y-0 wide:flex wide:items-center wide:pb-0"
    >
      <div className="shell">
        <div className="max-w-[26rem] wide:max-w-[min(26rem,32vw)]">
          <h2 className="display m-0 text-[clamp(2rem,4.4vw,4rem)]">{beat.title}</h2>
          <p className="mt-4 mb-0 max-w-[34ch] text-lg leading-snug text-muted wide:mt-6 wide:text-xl">{beat.body}</p>
        </div>
      </div>
    </motion.div>
  )
}

/**
 * The scroll story. The section is ten screens tall and its content is
 * pinned, so scrolling moves a camera around the laptop: it opens, the power
 * key is pressed, it types a sentence, the keys take off and spell the name,
 * and the camera ends by flying into the screen.
 */
export function Hero() {
  const { glow } = useGlow()
  const reduced = useReducedMotion() ?? false
  const stage = useRef<HTMLElement>(null)
  const labels = useRef<Array<HTMLElement | null>>([])
  const [ready, setReady] = useState(false)

  const { scrollYProgress } = useScroll({ target: stage, offset: ['start start', 'end end'] })
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.0004 })
  const inView = useInView(stage, { margin: '100px' })

  // With reduced motion the stage is one screen tall and the laptop holds one open, switched-on pose.
  const sceneProgress = useTransform(scrollYProgress, (p) => (reduced ? STILL_PROGRESS : p))

  const wordWidth = useTransform(smooth, [0, 0.08], [150, 70])
  const wordStretch = useMotionTemplate`${wordWidth}%`
  const wordOpacity = useTransform(smooth, [0.03, 0.08], [1, 0])
  const wordY = useTransform(smooth, [0, 0.08], ['0%', '-18%'])
  const introOpacity = useTransform(smooth, [0, 0.04], [1, 0])
  const introY = useTransform(smooth, [0, 0.04], [0, -24])
  const introEvents = useTransform(smooth, (p) => (p > 0.03 ? 'none' : 'auto'))
  const scrimOpacity = useTransform(smooth, [0.09, 0.13, 0.91, 0.94], [0, 0.96, 0.96, 0])

  // Three pools of the glow's colours drift behind the laptop as the story moves on.
  const orbTurn = useTransform(smooth, [0, 1], [0, 220])
  const orbScale = useTransform(smooth, [0, 0.5, 0.9, 1], [1, 1.25, 1.05, 0.6])
  const orbOpacity = useTransform(smooth, [0, 0.93, 0.98], [1, 1, 0])

  return (
    <>
      <section
        id="top"
        ref={stage}
        aria-label="Tonic 14"
        className="relative bg-paper text-ink"
        style={{ height: reduced ? '100svh' : '1000vh' }}
      >
        <div className="sticky top-0 h-svh overflow-hidden">
          <motion.div
            aria-hidden
            style={reduced ? undefined : { rotate: orbTurn, scale: orbScale, opacity: orbOpacity }}
            className="pointer-events-none absolute top-1/2 left-1/2 size-[150vmax] -translate-1/2"
          >
            <div className="absolute top-[18%] left-[42%] size-[46%] rounded-full bg-[radial-gradient(closest-side,var(--g2),transparent)] opacity-55" />
            <div className="absolute top-[40%] left-[20%] size-[40%] rounded-full bg-[radial-gradient(closest-side,var(--g1),transparent)] opacity-45" />
            <div className="absolute top-[42%] left-[48%] size-[38%] rounded-full bg-[radial-gradient(closest-side,var(--g3),transparent)] opacity-50" />
          </motion.div>

          <motion.h1
            aria-label="Tonic 14"
            style={reduced ? undefined : { fontStretch: wordStretch, opacity: wordOpacity, y: wordY }}
            className="display display-wide pointer-events-none absolute inset-x-0 top-[15svh] m-0 text-center text-[21.5vw] leading-[0.8] text-ink select-none md:top-[13svh] md:text-[20.5vw]"
          >
            <span aria-hidden>tonic</span>
          </motion.h1>

          <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}>
            <SceneBoundary>
              <HeroScene
                glow={glow}
                progress={sceneProgress}
                active={inView}
                labels={labels}
                still={reduced}
                onReady={() => setReady(true)}
              />
            </SceneBoundary>
          </div>

          {/* Fades the side the captions sit on back to the page colour, so text stays readable over the laptop. */}
          {!reduced && (
            <motion.div
              aria-hidden
              style={{ opacity: scrimOpacity }}
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[50%] bg-linear-to-t from-paper from-35% to-transparent wide:inset-y-0 wide:right-auto wide:h-auto wide:w-[60%] wide:bg-linear-to-r wide:from-42%"
            />
          )}

          {/* Callouts for the pulled-apart view. Decorative: the caption beside them names the same layers. */}
          <div aria-hidden className="pointer-events-none absolute inset-0 hidden wide:min-[72rem]:block">
            {layerLabels.map((layer, index) => (
              <div
                key={layer.title}
                ref={(el) => {
                  labels.current[index] = el
                }}
                className="layer-label absolute top-0 left-0"
                style={{ opacity: 0 }}
              >
                <strong>{layer.title}</strong>
                {layer.detail}
              </div>
            ))}
          </div>

          <motion.div
            style={reduced ? undefined : { opacity: introOpacity, y: introY, pointerEvents: introEvents }}
            className="absolute inset-x-0 bottom-0 pb-[5svh]"
          >
            <div className="shell flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="display display-narrow m-0 max-w-[17ch] text-[clamp(1.75rem,3.4vw,3rem)] leading-[1.02]">
                  The laptop comes in silver. <span className="grad-text">The light comes in five.</span>
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a href="#glows" className="button button-solid">
                    Pick a glow
                  </a>
                  <a href="#build" className="button border-ink text-ink hover:bg-ink hover:text-paper">
                    Build yours
                  </a>
                </div>
              </div>
              <p className="m-0 hidden text-right text-lg leading-snug font-semibold md:block">
                From {formatPrice(BASE_PRICE)}
                <span className="block font-normal text-muted">Scroll to switch it on</span>
              </p>
            </div>
          </motion.div>

          {!reduced && beats.map((beat) => <Caption key={beat.title} beat={beat} progress={smooth} />)}

          {!reduced && (
            <motion.div
              aria-hidden
              style={{ scaleX: smooth }}
              className="grad absolute inset-x-0 bottom-0 h-1.5 origin-left"
            />
          )}
        </div>
      </section>

      {reduced && (
        <section aria-label="Design details" className="bg-paper pb-20 text-ink">
          <div className="shell grid gap-10 md:grid-cols-2">
            {beats.map((beat) => (
              <div key={beat.title}>
                <h2 className="display m-0 text-3xl">{beat.title}</h2>
                <p className="mt-3 mb-0 max-w-[40ch] text-lg leading-snug text-muted">{beat.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
