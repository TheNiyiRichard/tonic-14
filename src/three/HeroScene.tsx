import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import type { MotionValue } from 'motion/react'
import * as THREE from 'three'
import type { Glow } from '../data/glows'
import { easeShot, heroTimeline, isWideStage, sampleShot } from '../lib/timeline'
import { FOV, HALF_FOV_TAN, aimCamera } from './camera'
import { Laptop, createLaptopState, type LaptopState } from './Laptop'
import { Studio } from './Studio'

interface HeroSceneProps {
  glow: Glow
  /** Scroll progress through the hero stage, 0 to 1. */
  progress: MotionValue<number>
  /** Rendering pauses while the stage is off screen. */
  active: boolean
  /** HTML callouts, one per layer, moved every frame to follow the model. */
  labels: RefObject<Array<HTMLElement | null>>
  /** Hold one calm pose: no drifting, no pointer reaction. */
  still: boolean
  onReady: () => void
}

const point = new THREE.Vector3()
const right = new THREE.Vector3()
const up = new THREE.Vector3()
const forward = new THREE.Vector3()

/** Seconds the laptop takes to drop into place when the page first loads. */
const ENTRANCE = 1.7
const easeOutBack = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2

/** A soft shadow on the floor below the laptop, so it sits in the space instead of on the page. */
function useShadow() {
  return useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
      gradient.addColorStop(0, 'rgba(255,255,255,1)')
      gradient.addColorStop(0.45, 'rgba(255,255,255,0.45)')
      gradient.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 256, 256)
    }
    return new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      opacity: 0,
    })
  }, [])
}

function Rig({ glow, progress, labels, still }: Omit<HeroSceneProps, 'active' | 'onReady'>) {
  const state = useRef<LaptopState>(createLaptopState())
  const shot = useRef(sampleShot(heroTimeline, progress.get()))
  const anchors = useRef<THREE.Object3D[]>([])
  const screen = useRef<THREE.Object3D | null>(null)
  const float = useRef<THREE.Group>(null)
  const pointerLight = useRef<THREE.PointLight>(null)
  const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 })
  const shadow = useShadow()
  const shadowColor = useMemo(() => new THREE.Color(glow.ink), [glow])
  // Skip the entrance when the page loads part-way down, or when motion is reduced.
  const entrance = useRef(still || progress.get() > 0.02 ? ENTRANCE : 0)

  // The laptop leans and its highlight moves with the pointer. Only on devices that have one.
  useEffect(() => {
    if (still || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const onMove = (event: PointerEvent) => {
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = -((event.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [still])

  useFrame(({ clock, camera, size }, delta) => {
    const dt = Math.min(delta, 0.1)
    // Ease towards the scroll position so fast scrolling still reads as one camera move.
    easeShot(shot.current, sampleShot(heroTimeline, progress.get()), still ? 1 : 1 - Math.exp(-dt * 6))
    const s = shot.current

    Object.assign(state.current, {
      lid: s.lid,
      explode: s.explode,
      power: s.power,
      boot: s.boot,
      wave: s.wave,
      storm: s.storm,
      spell: s.spell,
      fill: s.fill,
      typed: s.typed,
    })

    const p = pointer.current
    p.sx += (p.x - p.sx) * (1 - Math.exp(-dt * 4))
    p.sy += (p.y - p.sy) * (1 - Math.exp(-dt * 4))

    const aspect = size.width / size.height
    const wide = isWideStage(size.width, size.height)
    // Step back on narrower screens so the laptop always fits.
    const fit = wide ? Math.min(1.35, Math.max(1, 1.6 / aspect)) : Math.min(2.2, Math.max(1.25, 0.93 / aspect))
    const distance = s.dist * fit

    // Orbit position, nudged by the pointer and a slow drift.
    const time = still ? 0 : clock.elapsedTime
    const calm = 1 - s.approach
    const target = aimCamera(camera, s, {
      fit,
      azOffset: (p.sx * 0.07 + Math.sin(time * 0.35) * 0.025) * calm,
      elOffset: (-p.sy * 0.05 + Math.sin(time * 0.27) * 0.012) * calm,
      screen: screen.current,
    })

    // Slide the frame so the laptop sits right of centre (wide) or above centre (narrow), leaving room for captions.
    const reach = camera.position.distanceTo(target) * HALF_FOV_TAN
    if (wide) camera.translateX(-s.shift * reach * aspect * calm)
    else camera.translateY(-0.2 * reach * calm)
    camera.updateMatrixWorld()

    // On first load the laptop rises into frame, spinning, and settles with a small overshoot.
    entrance.current = Math.min(ENTRANCE, entrance.current + dt)
    const arrived = easeOutBack(entrance.current / ENTRANCE)
    if (float.current) {
      float.current.position.y = Math.sin(time * 0.8) * 0.03 * calm - (1 - arrived) * 4.5
      float.current.rotation.z = Math.sin(time * 0.5) * 0.008 * calm
      float.current.rotation.y = (1 - arrived) * -2.6
      float.current.scale.setScalar(0.6 + 0.4 * arrived)
    }
    shadow.color.lerp(shadowColor, still ? 1 : 1 - Math.exp(-dt * 5))
    shadow.opacity = 0.15 * calm * Math.max(0, arrived) * (1 - s.explode * 0.5)

    // A small light that follows the pointer, so highlights slide across the metal.
    if (pointerLight.current) {
      camera.matrixWorld.extractBasis(right, up, forward)
      pointerLight.current.position
        .copy(target)
        .addScaledVector(forward, distance * 0.42)
        .addScaledVector(right, p.sx * distance * 0.38)
        .addScaledVector(up, 0.6 + p.sy * distance * 0.24)
      pointerLight.current.intensity = 1.1 * distance * calm
    }

    // Pin each callout to its layer. They fade in once the layers have mostly separated.
    const opacity = String(Math.min(1, Math.max(0, (s.explode - 0.6) / 0.35)))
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
    <>
      <pointLight ref={pointerLight} intensity={0} decay={2} />
      <group ref={float}>
        <Laptop glow={glow} state={state} anchors={anchors} screenAnchor={screen} still={still} />
      </group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -1.35, 0.2]} material={shadow}>
        <planeGeometry args={[5.4, 3.8]} />
      </mesh>
    </>
  )
}

export default function HeroScene({ glow, progress, active, labels, still, onReady }: HeroSceneProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 3, 8], fov: FOV, near: 0.05, far: 80 }}
      frameloop={active ? 'always' : 'never'}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1
        onReady()
      }}
      aria-hidden
    >
      <Studio glow={glow} />
      <Rig glow={glow} progress={progress} labels={labels} still={still} />
    </Canvas>
  )
}
