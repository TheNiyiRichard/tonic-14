import { Environment, Lightformer } from '@react-three/drei'
import type { Glow } from '../data/glows'

/**
 * Lighting rig for silver metal on a pale page. The metal is lit almost
 * entirely by reflections: a bright surround so it reads as silver, a soft
 * white panel overhead, and two coloured strips at the sides in the glow's
 * first and last colours. The panels are built in code, so no HDR image is
 * downloaded. The rig is rebuilt when the glow changes.
 */
export function Studio({ glow }: { glow: Glow }) {
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[2, 6, 4]} intensity={1.1} />
      <Environment key={glow.id} resolution={256} frames={1} environmentIntensity={0.85}>
        <color attach="background" args={['#b9b9c2']} />
        <Lightformer form="rect" intensity={4} position={[0, 7, 1]} rotation-x={Math.PI / 2} scale={[9, 7, 1]} />
        <Lightformer
          form="rect"
          color={glow.c}
          intensity={5.5}
          position={[7, 1.5, 1]}
          rotation-y={-Math.PI / 2}
          scale={[9, 2.4, 1]}
        />
        <Lightformer
          form="rect"
          color={glow.a}
          intensity={5.5}
          position={[-7, 1.5, 1]}
          rotation-y={Math.PI / 2}
          scale={[9, 2.4, 1]}
        />
        <Lightformer form="rect" intensity={3} position={[0, 2.5, -8]} scale={[12, 1.6, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[0, 1, 8]} rotation-y={Math.PI} scale={[10, 4, 1]} />
        <Lightformer
          form="rect"
          color={glow.b}
          intensity={1.4}
          position={[0, -6, 0]}
          rotation-x={-Math.PI / 2}
          scale={[10, 10, 1]}
        />
      </Environment>
    </>
  )
}
