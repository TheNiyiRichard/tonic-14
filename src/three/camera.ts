import * as THREE from 'three'
import type { Shot } from '../lib/timeline'

export const FOV = 30
export const HALF_FOV_TAN = Math.tan((FOV * Math.PI) / 360)
/** How close the camera ends up to the glass at the end of a dive into the screen. */
const DIVE_DISTANCE = 1.15

const target = new THREE.Vector3()
const position = new THREE.Vector3()
const screenPoint = new THREE.Vector3()
const screenNormal = new THREE.Vector3()

interface AimOptions {
  /** Multiplies the shot's distance, to step back on narrow screens. */
  fit?: number
  /** Extra orbit angles in radians, for pointer reaction and idle drift. */
  azOffset?: number
  elOffset?: number
  /** Object at the centre of the display, facing out of the glass. Needed for `shot.approach`. */
  screen?: THREE.Object3D | null
}

/**
 * Points the camera for one shot: an orbit around the shot's target, blended
 * towards a spot straight in front of the display as `approach` rises.
 * Returns the point the camera ends up looking at (a shared vector, so copy it to keep it).
 */
export function aimCamera(
  camera: THREE.Camera,
  shot: Shot,
  { fit = 1, azOffset = 0, elOffset = 0, screen }: AimOptions = {},
): THREE.Vector3 {
  const az = shot.az + azOffset
  const el = shot.el + elOffset
  target.set(shot.tx, shot.ty, shot.tz)
  position
    .set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    .multiplyScalar(shot.dist * fit)
    .add(target)

  if (shot.approach > 0.0005 && screen) {
    screen.getWorldPosition(screenPoint)
    screen.getWorldDirection(screenNormal)
    const blend = shot.approach * shot.approach * (3 - 2 * shot.approach)
    target.lerp(screenPoint, blend)
    position.lerp(screenPoint.addScaledVector(screenNormal, DIVE_DISTANCE), blend)
  }

  camera.position.copy(position)
  camera.lookAt(target)
  return target
}
