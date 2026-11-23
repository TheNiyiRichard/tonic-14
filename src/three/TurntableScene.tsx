import { useMemo, useRef, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { Glow } from '../data/glows'
import { Laptop, createLaptopState, type LaptopState } from './Laptop'
import { Studio } from './Studio'

export interface Spin {
  /** Current turn in radians. */
  angle: number
  /** True while the visitor is dragging or using the keyboard. */
  held: boolean
}

interface TurntableSceneProps {
  glow: Glow
  spin: RefObject<Spin>
  active: boolean
  /** Skip the idle rotation and key movement when the visitor prefers reduced motion. */
  still: boolean
}

/** A soft shadow on the floor under the laptop. */
function Shadow({ glow }: { glow: Glow }) {
  const target = useMemo(() => new THREE.Color(glow.ink), [glow])
  const material = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
      gradient.addColorStop(0, 'rgba(255,255,255,1)')
      gradient.addColorStop(0.5, 'rgba(255,255,255,0.4)')
      gradient.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 256, 256)
    }
    return new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      toneMapped: false,
    })
  }, [])
  useFrame((_, delta) => {
    material.color.lerp(target, 1 - Math.exp(-delta * 5))
  })
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.09, 0.1]} material={material} renderOrder={-1}>
      <planeGeometry args={[4.6, 3.4]} />
    </mesh>
  )
}

function Turntable({ glow, spin, still }: Omit<TurntableSceneProps, 'active'>) {
  const group = useRef<THREE.Group>(null)
  const state = useRef<LaptopState>(createLaptopState({ lid: (104 * Math.PI) / 180, boot: 1, wave: still ? 0 : 0.45 }))
  const shown = useRef(spin.current.angle)
  const viewportWidth = useThree((s) => s.viewport.width)

  useFrame((_, delta) => {
    if (!spin.current.held && !still) spin.current.angle += delta * 0.25
    shown.current += (spin.current.angle - shown.current) * (1 - Math.exp(-delta * 10))
    if (group.current) {
      group.current.rotation.y = shown.current
      group.current.scale.setScalar(Math.min(1.3, viewportWidth / 4.9))
    }
  })

  return (
    <group ref={group} position={[0, -0.85, 0]}>
      <Laptop glow={glow} state={state} still={still} />
      <Shadow glow={glow} />
    </group>
  )
}

export default function TurntableScene({ glow, spin, active, still }: TurntableSceneProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 1.5, 8.2], fov: 30 }}
      frameloop={active ? 'always' : 'never'}
      onCreated={({ gl, camera }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1
        camera.lookAt(0, 0, 0)
      }}
      style={{ touchAction: 'pan-y' }}
      aria-hidden
    >
      <Studio glow={glow} />
      <Turntable glow={glow} spin={spin} still={still} />
    </Canvas>
  )
}
