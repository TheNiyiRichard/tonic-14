import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { Canvas, useFrame, type RootState } from '@react-three/fiber'
import * as THREE from 'three'
import type { Glow } from '../data/glows'
import { sampleShot } from '../lib/timeline'
import { FOV, HALF_FOV_TAN, aimCamera } from '../three/camera'
import { Laptop, createLaptopState, type LaptopState } from '../three/Laptop'
import { Studio } from '../three/Studio'
import { layerLabels } from '../data/layers'
import { ARRIVAL, END_CARD, FILM_FPS, FILM_FRAMES, FILM_SECONDS, filmTimeline, glowAt, scenes } from './filmTimeline'

const WIDTH = 1920
const HEIGHT = 1080

declare global {
  interface Window {
    /** Used by scripts/render-film.mjs to step through the film one frame at a time. */
    __film?: {
      fps: number
      frames: number
      scenes: typeof scenes
      seek: (frame: number) => Promise<void>
    }
  }
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
/** 0 before `from`, 1 after `to`, eased in between. */
const ramp = (t: number, from: number, to: number) => {
  const x = clamp01((t - from) / (to - from))
  return x * x * (3 - 2 * x)
}
const easeOutBack = (x: number) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2
const easeOutCubic = (x: number) => 1 - (1 - x) ** 3

const point = new THREE.Vector3()

function Rig({ glow, labels }: { glow: Glow; labels: RefObject<Array<HTMLElement | null>> }) {
  const state = useRef<LaptopState>(createLaptopState())
  const screen = useRef<THREE.Object3D | null>(null)
  const float = useRef<THREE.Group>(null)
  const anchors = useRef<THREE.Object3D[]>([])

  useFrame(({ clock, camera, size }) => {
    const time = clock.elapsedTime
    const shot = sampleShot(filmTimeline, time / FILM_SECONDS)
    Object.assign(state.current, {
      lid: shot.lid,
      explode: shot.explode,
      power: shot.power,
      boot: shot.boot,
      wave: shot.wave,
      storm: shot.storm,
      spell: shot.spell,
      fill: shot.fill,
      typed: shot.typed,
    })

    const calm = 1 - shot.approach
    const target = aimCamera(camera, shot, {
      azOffset: Math.sin(time * 0.35) * 0.02 * calm,
      screen: screen.current,
    })
    const reach = camera.position.distanceTo(target) * HALF_FOV_TAN
    camera.translateX(-shot.shift * reach * (size.width / size.height) * calm)
    camera.updateMatrixWorld()

    // The laptop rises into frame spinning, and settles with a small overshoot.
    const arrived = easeOutBack(clamp01((time - ARRIVAL.at) / ARRIVAL.seconds))
    if (float.current) {
      // Hidden before it arrives, and again once the end card has covered the frame.
      float.current.visible = time >= ARRIVAL.at && time < END_CARD.from + 0.5
      float.current.position.y = Math.sin(time * 0.8) * 0.03 * calm - (1 - arrived) * 5
      float.current.rotation.y = (1 - arrived) * -3.4
      float.current.scale.setScalar(0.55 + 0.45 * arrived)
    }

    // Pin each callout to its layer once the layers have mostly separated.
    float.current?.updateMatrixWorld(true)
    const opacity = String(clamp01((shot.explode - 0.6) / 0.35))
    anchors.current.forEach((object, index) => {
      const el = labels.current[index]
      if (!el) return
      object.getWorldPosition(point).project(camera)
      const x = (point.x * 0.5 + 0.5) * size.width
      const y = (-point.y * 0.5 + 0.5) * size.height
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateY(-0.6em)`
      el.style.opacity = opacity
    })
  })

  return (
    <group ref={float} visible={false}>
      <Laptop glow={glow} state={state} anchors={anchors} screenAnchor={screen} clockTime />
    </group>
  )
}

/** A line of film text that slides up into place and leaves the same way. */
function Line({
  t,
  from,
  to,
  children,
  className = '',
  style,
}: {
  t: number
  from: number
  to: number
  children: ReactNode
  className?: string
  style?: CSSProperties
}) {
  const enter = easeOutCubic(clamp01((t - from) / 0.5))
  const leave = ramp(t, to - 0.35, to)
  if (t < from || t > to) return null
  return (
    <div
      className={className}
      style={{ ...style, opacity: enter * (1 - leave), transform: `translateY(${(1 - enter) * 60 - leave * 40}px)` }}
    >
      {children}
    </div>
  )
}

/** Words that arrive one after another. */
function Words({ t, from, text, gap = 0.12 }: { t: number; from: number; text: string; gap?: number }) {
  return (
    <>
      {text.split(' ').map((word, index) => {
        const p = easeOutCubic(clamp01((t - from - index * gap) / 0.45))
        return (
          <span
            key={index}
            style={{
              display: 'inline-block',
              opacity: p,
              transform: `translateY(${(1 - p) * 0.5}em)`,
              fontStretch: `${150 - 45 * p}%`,
            }}
          >
            {word}&nbsp;
          </span>
        )
      })}
    </>
  )
}

/** The wordmark: its letters land one at a time, then the word settles behind the laptop. */
function BackTitle({ t }: { t: number }) {
  const settle = ramp(t, 2.3, 3.2)
  const out = ramp(t, 6.2, 7)
  if (t >= 7) return null
  return (
    <div className="absolute inset-0 text-ink">
      <Line
        t={t}
        from={0.1}
        to={2.5}
        className="absolute inset-x-0 top-[250px] text-center text-[44px] font-semibold text-muted"
      >
        Introducing
      </Line>
      <div
        className="display absolute inset-x-0 text-center leading-[0.8] whitespace-nowrap"
        style={{
          top: `${360 - settle * 190}px`,
          fontSize: `${330 + settle * 60}px`,
          opacity: 1 - out,
          transform: `translateY(${-out * 80}px)`,
        }}
      >
        {[...'tonic'].map((letter, index) => {
          const p = easeOutBack(clamp01((t - 0.25 - index * 0.16) / 0.55))
          return (
            <span
              key={index}
              style={{
                display: 'inline-block',
                opacity: clamp01(p * 3),
                fontStretch: `${60 + 90 * clamp01(p)}%`,
                transform: `translateY(${(1 - p) * 140}px)`,
              }}
            >
              {letter}
            </span>
          )
        })}
      </div>
    </div>
  )
}

function Overlay({ t, glow }: { t: number; glow: Glow }) {
  const endIn = ramp(t, END_CARD.from, END_CARD.from + 0.8)

  return (
    <div className="pointer-events-none absolute inset-0 text-ink">
      <Line
        t={t}
        from={4.2}
        to={6.9}
        className="display display-narrow absolute bottom-[110px] left-[120px] max-w-[900px] text-[84px] leading-[1.02]"
      >
        <Words t={t} from={4.2} text="The laptop that brings its own light." />
      </Line>

      <Line t={t} from={10.3} to={10.95} className="absolute top-[400px] left-[120px]">
        <div className="display text-[116px]">
          One
          <br />
          press.
        </div>
      </Line>

      <Line t={t} from={11.5} to={15.3} className="absolute top-[380px] left-[120px] max-w-[620px]">
        <div className="display text-[130px]">It types back.</div>
        <div className="mt-8 text-[38px] leading-snug text-muted">Every key press is the real cap moving.</div>
      </Line>

      <Line t={t} from={15.9} to={17.7} className="display absolute top-[380px] left-[120px] text-[150px]">
        78
        <br />
        keys.
      </Line>
      <Line t={t} from={17.9} to={20.6} className="display absolute top-[380px] left-[120px] text-[150px]">
        <span className="grad-text">
          Let
          <br />
          loose.
        </span>
      </Line>

      <Line t={t} from={21.1} to={24.9} className="absolute top-[330px] left-[120px]">
        <div className="display text-[150px] leading-[0.9]">
          Five
          <br />
          <span className="grad-text">glows.</span>
        </div>
        <div key={glow.id} className="display mt-10 text-[64px]">
          {glow.name}
        </div>
      </Line>

      <Line t={t} from={25.5} to={27.9} className="absolute bottom-[90px] left-[120px]">
        <span className="inline-block rounded-full bg-ink px-12 py-6 text-[46px] font-semibold text-paper">
          Backlight in your glow, key by key
        </span>
      </Line>

      <Line t={t} from={28.5} to={30.4} className="absolute top-[170px] right-[120px] text-right">
        <div className="display text-[150px]">11.9 mm.</div>
        <div className="mt-8 text-[40px] leading-snug text-muted">Thin, and it still has six ports.</div>
      </Line>

      <Line t={t} from={31} to={34.3} className="absolute top-[330px] left-[120px]">
        <div className="display text-[112px] leading-[0.92]">
          Nothing
          <br />
          inside
          <br />
          <span className="grad-text">spins.</span>
        </div>
      </Line>

      {/* End card, on the colour the screen floods the frame with. */}
      {t >= END_CARD.cover && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center bg-g1 text-white"
          style={{ opacity: endIn }}
        >
          <div
            className="display display-wide relative text-[300px] leading-[0.8]"
            style={{ transform: `scale(${0.9 + 0.1 * easeOutCubic(endIn)})` }}
          >
            tonic
            <span className="absolute -right-[0.42em] top-[0.02em] size-[0.26em] rounded-full bg-white" />
          </div>
          <Line t={t} from={END_CARD.from + 0.9} to={99} className="display display-narrow mt-16 text-[70px]">
            14 inches. Five glows. One website.
          </Line>
          <Line t={t} from={END_CARD.from + 1.5} to={99} className="mt-10 text-center text-[36px] leading-snug">
            A concept launch site, designed and built by
            <div className="font-bold">Adeniyi Richard Adedokun</div>
          </Line>
        </div>
      )}
    </div>
  )
}

/**
 * The launch film as a page. Nothing animates on its own: `window.__film.seek(frame)`
 * moves the clock, renders that frame, and resolves when it is on screen.
 */
export default function Film() {
  const [frame, setFrame] = useState(0)
  const three = useRef<RootState | null>(null)
  const labels = useRef<Array<HTMLElement | null>>([])
  const t = frame / FILM_FPS
  const glow = glowAt(t)
  const shot = sampleShot(filmTimeline, t / FILM_SECONDS)

  useEffect(() => {
    const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
    let lastGlow = glowAt(0).id
    window.__film = {
      fps: FILM_FPS,
      frames: FILM_FRAMES,
      scenes,
      seek: async (next: number) => {
        await document.fonts.ready
        flushSync(() => setFrame(next))
        const seconds = next / FILM_FPS
        // Give both React roots a turn to commit before drawing.
        await tick()
        await tick()
        three.current?.advance(seconds)
        const glowNow = glowAt(seconds).id
        if (glowNow !== lastGlow || next === 0) {
          // A new glow rebuilds the lighting rig, which needs one extra pass to bake.
          lastGlow = glowNow
          await tick()
          three.current?.advance(seconds)
          await tick()
          three.current?.advance(seconds)
        }
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      },
    }
    return () => {
      delete window.__film
    }
  }, [])

  const themed = {
    '--base': glow.base,
    '--ink': glow.ink,
    '--g1': glow.a,
    '--g2': glow.b,
    '--g3': glow.c,
  } as CSSProperties
  const orbTurn = t * 9 + ramp(t, 15.5, 21) * 120
  const orbFade = 1 - ramp(t, END_CARD.cover - 0.8, END_CARD.cover)

  return (
    <div className="relative overflow-hidden bg-paper text-ink" style={{ ...themed, width: WIDTH, height: HEIGHT }}>
      <div
        className="absolute top-1/2 left-1/2 size-[3000px] -translate-1/2"
        style={{ rotate: `${orbTurn}deg`, scale: `${1 + 0.2 * Math.sin(t * 0.5)}`, opacity: orbFade }}
      >
        <div className="absolute top-[18%] left-[42%] size-[46%] rounded-full bg-[radial-gradient(closest-side,var(--g2),transparent)] opacity-55" />
        <div className="absolute top-[40%] left-[20%] size-[40%] rounded-full bg-[radial-gradient(closest-side,var(--g1),transparent)] opacity-45" />
        <div className="absolute top-[42%] left-[48%] size-[38%] rounded-full bg-[radial-gradient(closest-side,var(--g3),transparent)] opacity-50" />
      </div>

      {/* The big wordmark sits behind the laptop, everything else in front of it. */}
      <BackTitle t={t} />
      <div className="absolute inset-0">
        <Canvas
          dpr={1}
          camera={{ position: [0, 3, 8], fov: FOV, near: 0.05, far: 80 }}
          frameloop="never"
          gl={{ preserveDrawingBuffer: true }}
          onCreated={(state) => {
            state.gl.toneMapping = THREE.ACESFilmicToneMapping
            state.gl.toneMappingExposure = 1
            three.current = state
          }}
        >
          <Studio glow={glow} />
          <Rig glow={glow} labels={labels} />
        </Canvas>
      </div>
      {/* Callouts for the pulled-apart view, moved every frame by the rig. Names only: the film has no room for more. */}
      <div className="absolute inset-0">
        {layerLabels.map((layer, index) => (
          <div
            key={layer.title}
            ref={(el) => {
              labels.current[index] = el
            }}
            className="layer-label absolute top-0 left-0"
            style={{ opacity: 0 }}
          >
            <strong style={{ fontSize: 32 }}>{layer.title}</strong>
          </div>
        ))}
      </div>
      {/* Covers the last pixels of the dive, so the cut to the end card is clean. */}
      <div
        className="absolute inset-0 bg-g1"
        style={{ opacity: ramp(t, END_CARD.cover - 0.1, END_CARD.cover + 0.1) * shot.fill }}
      />
      <Overlay t={t} glow={glow} />
    </div>
  )
}
