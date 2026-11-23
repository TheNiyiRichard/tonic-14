import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Glow } from '../data/glows'
import {
  KEYBOARD_DEPTH,
  KEYBOARD_WIDTH,
  KEY_HEIGHT,
  drawLegendAtlas,
  keys,
  legendUv,
  nameKeys,
  powerKey,
  type KeyDef,
} from './keyboard'
import { createScreenMaterial } from './screenMaterial'

/** Footprint and layer thicknesses in scene units (1 unit is 10 cm). Closed, the laptop is 11.8 mm thick. */
const WIDTH = 3.13
const DEPTH = 2.21
const BOTTOM = 0.04
const DECK = 0.036
const PANEL = 0.012
const COVER = 0.03
const CORNER = 0.13

const KEYBOARD_Z = -DEPTH / 2 + 0.17 + KEYBOARD_DEPTH / 2
const DECK_TOP = DECK / 2
const WELL_HEIGHT = 0.004
const KEY_Y = DECK_TOP + WELL_HEIGHT + KEY_HEIGHT / 2
const SCREEN_WIDTH = WIDTH - 0.12
const SCREEN_HEIGHT = DEPTH - 0.14
/** The picture's corners follow the lid's, one bezel width in. */
const SCREEN_CORNER = CORNER - 0.065
const GLASS_INSET = 0.01

export interface LaptopState {
  /** Lid angle in radians. 0 is closed. */
  lid: number
  /** 0 is assembled, 1 is fully pulled apart. */
  explode: number
  /** 1 while the power key is held down. */
  power: number
  /** Screen start-up, 0 to 1. Also switches the keyboard backlight on. */
  boot: number
  /** Strength of the wave running across the keys. */
  wave: number
  /** 0 keys are seated, 1 they are all in the air. */
  storm: number
  /** 1 lines up the caps that spell the name. */
  spell: number
  /** 1 floods the screen with the glow colour. */
  fill: number
  /** How much of the demo sentence the laptop has typed, 0 to 1. */
  typed: number
}

export const createLaptopState = (overrides: Partial<LaptopState> = {}): LaptopState => ({
  lid: 0,
  explode: 0,
  power: 0,
  boot: 0,
  wave: 0,
  storm: 0,
  spell: 0,
  fill: 0,
  typed: 0,
  ...overrides,
})

interface LaptopProps {
  glow: Glow
  /** Read every frame, so scroll can drive the model without re-rendering React. */
  state: RefObject<LaptopState>
  /**
   * Filled with one empty object per layer (see data/layers.ts). The scene
   * projects these points to the screen to position the HTML callouts.
   */
  anchors?: RefObject<THREE.Object3D[]>
  /** Set to an object at the centre of the display whose +Z axis points out of the glass. */
  screenAnchor?: RefObject<THREE.Object3D | null>
  /** Freeze time-based motion (wallpaper, idle key movement) for reduced motion. */
  still?: boolean
  /**
   * Take time straight from the renderer's clock instead of counting it up frame by frame.
   * The film uses this so a frame looks the same whichever frame was drawn before it.
   */
  clockTime?: boolean
}

/** A rectangle with rounded corners, centred on the origin and drawn anticlockwise. */
function roundedOutline(w: number, d: number, radius: number): THREE.Shape {
  const r = Math.min(radius, w / 2, d / 2)
  const shape = new THREE.Shape()
  shape.moveTo(-w / 2 + r, -d / 2)
  shape.lineTo(w / 2 - r, -d / 2)
  shape.absarc(w / 2 - r, -d / 2 + r, r, -Math.PI / 2, 0, false)
  shape.lineTo(w / 2, d / 2 - r)
  shape.absarc(w / 2 - r, d / 2 - r, r, 0, Math.PI / 2, false)
  shape.lineTo(-w / 2 + r, d / 2)
  shape.absarc(-w / 2 + r, d / 2 - r, r, Math.PI / 2, Math.PI, false)
  shape.lineTo(-w / 2, -d / 2 + r)
  shape.absarc(-w / 2 + r, -d / 2 + r, r, Math.PI, Math.PI * 1.5, false)
  return shape
}

/** A flat slab with rounded corners in plan view and a small bevel on its edges. */
function slabGeometry(
  width: number,
  depth: number,
  height: number,
  radius: number,
  bevel = 0.006,
): THREE.ExtrudeGeometry {
  const b = Math.min(bevel, height / 3)
  const shape = roundedOutline(width - b * 2, depth - b * 2, radius)
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height - b * 2,
    bevelEnabled: true,
    bevelSize: b,
    bevelThickness: b,
    bevelSegments: 3,
    curveSegments: 16,
  })
  geometry.rotateX(-Math.PI / 2)
  geometry.center()
  return geometry
}

/**
 * A flat sheet with rounded corners, mapped like a plane (0 to 1 across each side). Everything laid on
 * the inside of the lid uses this, so nothing square can reach past the lid's rounded corners.
 */
function sheetGeometry(width: number, height: number, radius: number): THREE.ShapeGeometry {
  const geometry = new THREE.ShapeGeometry(roundedOutline(width, height, radius), 16)
  const position = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / width + 0.5, position.getY(i) / height + 0.5)
  }
  uv.needsUpdate = true
  return geometry
}

/**
 * The studio is drawn into a small cube map, so the edge of a light panel in it is a staircase, and a
 * flat mirror the size of the screen magnifies every step. Averaging 16 nearby directions for each pixel
 * turns those steps into one soft edge. The 4 by 4 grid of samples is turned slightly, so no two of them
 * line up along an edge and the blur has no bands of its own.
 */
function softenReflection(material: THREE.MeshBasicMaterial) {
  const sharp = 'vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );'
  const soft = /* glsl */ `
    vec3 glassDir = normalize( envMapRotation * reflectVec );
    vec3 glassSide = normalize( cross( glassDir, abs( glassDir.y ) > 0.99 ? vec3( 1.0, 0.0, 0.0 ) : vec3( 0.0, 1.0, 0.0 ) ) );
    vec3 glassUp = cross( glassDir, glassSide );
    vec4 envColor = vec4( 0.0 );
    for ( int i = 0; i < 4; i ++ ) {
      for ( int j = 0; j < 4; j ++ ) {
        vec2 cell = vec2( float( i ), float( j ) ) - 1.5;
        vec2 offset = vec2( cell.x + cell.y * 0.25, cell.y - cell.x * 0.25 ) * 0.0065;
        envColor += textureCube( envMap, glassDir + glassSide * offset.x + glassUp * offset.y );
      }
    }
    envColor /= 16.0;
  `
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <envmap_fragment>',
      THREE.ShaderChunk.envmap_fragment.replace(sharp, soft),
    )
  }
}

/** A port opening, turned to sit flat against the laptop's left or right side. */
function portGeometry(length: number, height: number, radius: number): THREE.ExtrudeGeometry {
  const geometry = slabGeometry(length, height, 0.004, radius, 0.001)
  geometry.rotateX(Math.PI / 2)
  geometry.rotateY(Math.PI / 2)
  return geometry
}

/** A square facing up, textured with one key's legend from the atlas. */
function legendGeometry(key: KeyDef): THREE.PlaneGeometry {
  const size = 0.158 * key.legendScale
  const geometry = new THREE.PlaneGeometry(size, size)
  geometry.rotateX(-Math.PI / 2)
  const [u0, v0, u1, v1] = legendUv(key.index)
  const uv = geometry.attributes.uv
  uv.setXY(0, u0, v1)
  uv.setXY(1, u1, v1)
  uv.setXY(2, u0, v0)
  uv.setXY(3, u1, v0)
  uv.needsUpdate = true
  return geometry
}

/** Small round holes on a transparent tile, repeated to make the speaker grilles. */
function grilleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.arc(16, 16, 7, 0, Math.PI * 2)
    ctx.fill()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(5, 52)
  return texture
}

/** The sentence the laptop types on its own during the scroll story. */
export const TYPED_TEXT = 'tonic 14 brings its own light.'

/** For each character of the sentence, the key that types it. */
const typedKeys: number[] = [...TYPED_TEXT].map((char) => {
  if (char === ' ') return keys.find((key) => key.kind === 'blank')!.index
  return keys.find((key) => key.kind === 'text' && key.legend === char.toUpperCase())!.index
})

const NOTE_WIDTH = 1024
const NOTE_HEIGHT = 704

/** Draws the note window that appears on the display, with the first `count` characters typed. */
function drawNote(canvas: HTMLCanvasElement, count: number, fontFamily: string) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, NOTE_WIDTH, NOTE_HEIGHT)
  const x = 96
  const y = 150
  const w = NOTE_WIDTH - x * 2
  const h = 400
  ctx.fillStyle = 'rgba(14, 6, 12, 0.72)'
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, 36)
  else ctx.rect(x, y, w, h)
  ctx.fill()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.arc(x + 46 + i * 34, y + 46, 10, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#ffffff'
  ctx.font = `600 78px ${fontFamily}`
  ctx.textBaseline = 'alphabetic'
  const words = TYPED_TEXT.slice(0, count).split(' ')
  const lines: string[] = ['']
  for (const word of words) {
    const candidate = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word
    if (ctx.measureText(candidate).width > w - 110 && lines[lines.length - 1]) lines.push(word)
    else lines[lines.length - 1] = candidate
  }
  lines.forEach((line, index) => ctx.fillText(line, x + 54, y + 160 + index * 98))
  // Caret after the last character.
  const last = lines[lines.length - 1]
  const caretX = x + 54 + ctx.measureText(last + (TYPED_TEXT[count - 1] === ' ' ? ' ' : '')).width + 8
  ctx.fillRect(caretX, y + 160 + (lines.length - 1) * 98 - 66, 8, 80)
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
/** Cheap repeatable pseudo-random number in 0 to 1 for a key and a channel. */
const hash = (index: number, channel: number) => {
  const x = Math.sin(index * 127.1 + channel * 311.7) * 43758.5453
  return x - Math.floor(x)
}

/** Where each name cap floats when the caps spell the word: a row in front of the display, facing the camera. */
const NAME_SCALE = 3.3
const NAME_SPACING = 0.64
const nameSlot = new Map(nameKeys.map((key, order) => [key.index, order]))

const WHITE = new THREE.Color('#ffffff')

const LEGEND_FONT = "'Instrument Sans Variable', system-ui, sans-serif"

export function Laptop({ glow, state, anchors, screenAnchor, still = false, clockTime = false }: LaptopProps) {
  const deck = useRef<THREE.Group>(null)
  const bottom = useRef<THREE.Group>(null)
  const internals = useRef<THREE.Group>(null)
  const hinge = useRef<THREE.Group>(null)
  const cover = useRef<THREE.Group>(null)
  const spill = useRef<THREE.PointLight>(null)
  const keyGroups = useRef<Array<THREE.Group | null>>([])
  const time = useRef(0)
  const typedShown = useRef(-1)

  const geometry = useMemo(() => {
    const caps = new Map<string, THREE.ExtrudeGeometry>()
    const capFor = (key: KeyDef) => {
      const id = `${key.width.toFixed(3)}x${key.depth.toFixed(3)}`
      let cap = caps.get(id)
      if (!cap) {
        cap = slabGeometry(key.width, key.depth, KEY_HEIGHT, 0.02, 0.005)
        caps.set(id, cap)
      }
      return cap
    }
    return {
      bottom: slabGeometry(WIDTH, DEPTH, BOTTOM, CORNER),
      // Fills the groove where the two halves of the body meet, so the side reads as one piece.
      seam: slabGeometry(WIDTH - 0.003, DEPTH - 0.003, 0.03, CORNER - 0.0015, 0.001),
      deck: slabGeometry(WIDTH, DEPTH, DECK, CORNER),
      panel: slabGeometry(WIDTH, DEPTH, PANEL, CORNER, 0.003),
      cover: slabGeometry(WIDTH, DEPTH, COVER, CORNER),
      screen: sheetGeometry(SCREEN_WIDTH, SCREEN_HEIGHT, SCREEN_CORNER),
      glass: sheetGeometry(WIDTH - GLASS_INSET * 2, DEPTH - GLASS_INSET * 2, CORNER - GLASS_INSET),
      well: slabGeometry(KEYBOARD_WIDTH + 0.03, KEYBOARD_DEPTH + 0.03, WELL_HEIGHT, 0.035, 0.001),
      trackpad: slabGeometry(1.3, 0.78, 0.003, 0.045, 0.001),
      usbC: portGeometry(0.092, 0.022, 0.011),
      slot: portGeometry(0.24, 0.014, 0.006),
      hdmi: portGeometry(0.15, 0.024, 0.006),
      caps: keys.map(capFor),
      capSet: [...caps.values()],
      legends: keys.map((key) => (key.kind === 'blank' ? null : legendGeometry(key))),
    }
  }, [])

  const textures = useMemo(() => {
    const legends = new THREE.CanvasTexture(drawLegendAtlas(LEGEND_FONT))
    legends.colorSpace = THREE.SRGBColorSpace
    legends.anisotropy = 8
    const noteCanvas = document.createElement('canvas')
    noteCanvas.width = NOTE_WIDTH
    noteCanvas.height = NOTE_HEIGHT
    const note = new THREE.CanvasTexture(noteCanvas)
    note.colorSpace = THREE.SRGBColorSpace
    note.anisotropy = 8
    return { legends, grille: grilleTexture(), note }
  }, [])

  // Redraw the legends once the web font has loaded, so they match the page's type.
  useEffect(() => {
    let cancelled = false
    document.fonts
      ?.load(`600 100px ${LEGEND_FONT}`)
      .then(() => {
        if (cancelled) return
        textures.legends.image = drawLegendAtlas(LEGEND_FONT)
        textures.legends.needsUpdate = true
        typedShown.current = -1
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [textures])

  const materials = useMemo(() => {
    // Reflects the studio only, never the small lights, so the glass shows soft panels and no hot spots.
    const glass = new THREE.MeshBasicMaterial({
      color: '#000000',
      combine: THREE.AddOperation,
      reflectivity: 0.07,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    softenReflection(glass)
    return {
      metal: new THREE.MeshStandardMaterial({ color: '#d4d5da', metalness: 0.9, roughness: 0.34 }),
      metalSmooth: new THREE.MeshStandardMaterial({ color: '#dcdde2', metalness: 0.9, roughness: 0.2 }),
      cap: new THREE.MeshStandardMaterial({ color: '#141418', metalness: 0, roughness: 0.68 }),
      well: new THREE.MeshStandardMaterial({ color: '#040405', metalness: 0, roughness: 0.85, emissive: '#000000' }),
      bezel: new THREE.MeshStandardMaterial({ color: '#020203', metalness: 0, roughness: 0.32 }),
      hole: new THREE.MeshBasicMaterial({ color: '#000000' }),
      rubber: new THREE.MeshStandardMaterial({ color: '#0a0a0b', metalness: 0, roughness: 0.9 }),
      grille: new THREE.MeshBasicMaterial({ map: textures.grille, transparent: true, depthWrite: false }),
      board: new THREE.MeshStandardMaterial({ color: '#14503c', metalness: 0.15, roughness: 0.6 }),
      chip: new THREE.MeshStandardMaterial({ color: '#17171a', metalness: 0.6, roughness: 0.3, emissive: '#000000' }),
      copper: new THREE.MeshStandardMaterial({ color: '#b56a3c', metalness: 0.9, roughness: 0.35 }),
      module: new THREE.MeshStandardMaterial({ color: '#4a4c52', metalness: 0.6, roughness: 0.4 }),
      cell: new THREE.MeshStandardMaterial({ color: '#b9bcc4', metalness: 0.75, roughness: 0.38 }),
      logo: new THREE.MeshBasicMaterial({ toneMapped: false }),
      lens: new THREE.MeshStandardMaterial({ color: '#0a1020', metalness: 0.4, roughness: 0.1 }),
      glass,
      note: new THREE.MeshBasicMaterial({
        map: textures.note,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        opacity: 0,
      }),
      screen: createScreenMaterial(SCREEN_WIDTH / SCREEN_HEIGHT),
      // One material per key so each legend can brighten on its own.
      legends: keys.map(
        () =>
          new THREE.MeshBasicMaterial({
            map: textures.legends,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          }),
      ),
    }
  }, [textures])

  const light = useMemo(
    () => ({ a: new THREE.Color(glow.a), b: new THREE.Color(glow.b), c: new THREE.Color(glow.c) }),
    [],
  )
  const scratch = useMemo(() => new THREE.Color(), [])
  const targets = useMemo(
    () => ({ a: new THREE.Color(glow.a), b: new THREE.Color(glow.b), c: new THREE.Color(glow.c) }),
    [glow],
  )

  useEffect(
    () => () => {
      const { caps: _caps, capSet, legends, ...single } = geometry
      Object.values(single).forEach((g) => g.dispose())
      capSet.forEach((g) => g.dispose())
      legends.forEach((g) => g?.dispose())
      const { legends: legendMaterials, ...rest } = materials
      Object.values(rest).forEach((m) => m.dispose())
      legendMaterials.forEach((m) => m.dispose())
      Object.values(textures).forEach((t) => t.dispose())
    },
    [geometry, materials, textures],
  )

  useFrame(({ scene, clock }, delta) => {
    const { lid, explode, power, boot, wave, storm, spell, fill, typed } = state.current
    const dt = Math.min(delta, 0.1)
    if (clockTime) time.current = clock.elapsedTime
    else if (!still) time.current += dt
    const t = time.current

    // Ease the two light colours towards the selected glow.
    const ease = 1 - Math.exp(-dt * 5)
    light.a.lerp(targets.a, ease)
    light.b.lerp(targets.b, ease)
    light.c.lerp(targets.c, ease)

    const open = smoothstep(0.2, 1.2, lid)
    const backlight = smoothstep(0.35, 1, boot)

    materials.logo.color.copy(light.b)
    materials.well.emissive.copy(light.b).multiplyScalar(0.12 * backlight)
    materials.chip.emissive.copy(light.b).multiplyScalar(0.9 * smoothstep(0.3, 1, explode))

    const uniforms = materials.screen.uniforms
    uniforms.uTime.value = t
    uniforms.uBoot.value = boot
    uniforms.uFill.value = fill
    uniforms.uA.value.copy(light.a)
    uniforms.uB.value.copy(light.b)
    uniforms.uC.value.copy(light.c)
    uniforms.uFillColor.value.copy(light.a)

    // The laptop types a sentence: one key goes down per character, and the note on screen keeps up.
    const cursor = typed * TYPED_TEXT.length
    const typing = typed > 0.0005 && typed < 0.9995
    const typingKey = typing ? typedKeys[Math.min(TYPED_TEXT.length - 1, Math.floor(cursor))] : -1
    const typingPress = Math.sin((cursor - Math.floor(cursor)) * Math.PI)
    const shown = Math.min(TYPED_TEXT.length, Math.floor(cursor + 0.5))
    if (shown !== typedShown.current) {
      typedShown.current = shown
      drawNote(textures.note.image as HTMLCanvasElement, shown, LEGEND_FONT)
      textures.note.needsUpdate = true
    }
    materials.note.opacity = smoothstep(0, 0.04, typed) * smoothstep(0.6, 1, boot) * (1 - fill)
    materials.glass.opacity = 1 - smoothstep(0, 0.35, fill)
    const studio = scene.environment
    if (studio && materials.glass.envMap !== studio) {
      materials.glass.envMap = studio
      materials.glass.needsUpdate = true
    }

    if (spill.current) {
      spill.current.color.copy(light.b)
      spill.current.intensity = 0.9 * smoothstep(0.5, 1, boot) * open
    }

    // Layers separate vertically and step towards the viewer, so each one stays in view.
    const lift = explode * 0.55
    if (deck.current) deck.current.position.y = -DECK / 2 + lift
    if (hinge.current) {
      hinge.current.position.y = lift
      hinge.current.rotation.x = -lid
    }
    if (cover.current) cover.current.position.y = PANEL + COVER / 2 + explode * 0.5
    if (internals.current) {
      internals.current.position.set(0, -DECK - explode * 0.3, explode * 0.75)
      internals.current.visible = explode > 0.01
    }
    if (bottom.current) bottom.current.position.set(0, -DECK - BOTTOM / 2 - explode * 0.95, explode * 1.15)

    // Keys: presses, the start-up ripple, the travelling wave, and the swarm.
    const rippleRadius = boot * 4.4
    const rippleOn = boot > 0.02 && boot < 0.98
    for (const key of keys) {
      const group = keyGroups.current[key.index]
      if (!group) continue

      const crest = wave > 0.001 ? Math.max(0, Math.sin(t * 5.2 - (key.x + 1.4) * 2.4 - key.z * 0.9)) ** 8 : 0
      const fromPower = Math.hypot(key.x - powerKey.x, key.z - powerKey.z)
      const ripple = rippleOn ? Math.exp(-(((fromPower - rippleRadius) / 0.3) ** 2)) : 0
      const isPower = key.kind === 'power'
      const typingDown = key.index === typingKey ? typingPress : 0
      const press = clamp01(wave * crest + ripple * 0.9 + typingDown + (isPower ? power : 0))

      let brightness = backlight * (0.85 + 1.5 * wave * crest + 1.8 * ripple + 1.6 * typingDown)
      if (isPower) brightness = Math.max(brightness, 0.55 + 2.2 * power)

      const homeY = KEY_Y - 0.012 * press
      const homeZ = KEYBOARD_Z + key.z

      // Keys nearer the middle leave first and land first.
      const flight = easeInOutCubic(clamp01(storm * 1.6 - 0.6 * key.spread))
      if (flight < 0.0005) {
        group.position.set(key.x, homeY, homeZ)
        group.rotation.set(0, 0, 0)
        group.scale.setScalar(1)
      } else {
        // A funnel: each cap circles the laptop, climbing slowly and swinging wider as it rises.
        const climb = (hash(key.index, 4) + t * 0.06 * (0.6 + hash(key.index, 1))) % 1
        const radius = 0.95 + climb * 2.2 + 0.25 * hash(key.index, 1)
        const angle = hash(key.index, 2) * Math.PI * 2 + t * (0.9 + 0.5 * hash(key.index, 3))
        let x = Math.cos(angle) * radius
        let y = 0.4 + climb * 2.5
        let z = Math.sin(angle) * radius * 0.62 + 0.35
        let rx = t * (0.6 + hash(key.index, 5))
        let ry = t * (0.4 + hash(key.index, 6))
        let rz = t * (0.5 + hash(key.index, 7))
        let scale = 1

        const slot = nameSlot.get(key.index)
        if (slot !== undefined && spell > 0.0005) {
          const s = easeInOutCubic(clamp01(spell))
          x += ((slot - 2) * NAME_SPACING - x) * s
          y += (1.2 - y) * s
          z += (1.0 - z) * s
          // Stand the cap up so its legend faces the camera.
          rx += (Math.PI / 2 - 0.22 - rx) * s
          ry += (0 - ry) * s
          rz += (0 - rz) * s
          scale = 1 + (NAME_SCALE - 1) * s
          brightness = Math.max(brightness, 0.8 + 1.6 * s)
        } else if (spell > 0.0005) {
          // Everyone else drifts behind the name and dims, so the word reads cleanly.
          const s = clamp01(spell)
          z -= Math.max(0, z - 0.3) * 1.5 * s
          brightness *= 1 - 0.6 * s
        }

        group.position.set(
          key.x + (x - key.x) * flight,
          homeY + (y - homeY) * flight + Math.sin(flight * Math.PI) * 0.35,
          homeZ + (z - homeZ) * flight,
        )
        group.rotation.set(rx * flight, ry * flight, rz * flight)
        group.scale.setScalar(1 + (scale - 1) * flight)
      }

      // The backlight runs the glow's gradient across the width of the keyboard.
      const across = key.x / KEYBOARD_WIDTH + 0.5
      if (across < 0.5) scratch.copy(light.a).lerp(light.b, across * 2)
      else scratch.copy(light.b).lerp(light.c, across * 2 - 1)
      scratch.lerp(WHITE, 0.45).multiplyScalar(brightness)
      // Unlit, the legends still read as pale print on the caps.
      const print = 0.38 * (1 - backlight)
      materials.legends[key.index].color.setRGB(scratch.r + print, scratch.g + print, scratch.b + print)
    }
  })

  const anchor = (index: number, position: [number, number, number]) => (
    <group
      position={position}
      ref={(object) => {
        if (object && anchors) anchors.current[index] = object
      }}
    />
  )

  const sideX = WIDTH / 2 + 0.0005

  return (
    <group>
      {/* Bottom case with four rubber feet */}
      <group ref={bottom}>
        <mesh geometry={geometry.bottom} material={materials.metal} />
        <mesh geometry={geometry.seam} material={materials.metal} position={[0, BOTTOM / 2, 0]} />
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => (
            <mesh
              key={`${sx}${sz}`}
              position={[sx * (WIDTH / 2 - 0.3), -BOTTOM / 2 - 0.003, sz * (DEPTH / 2 - 0.26)]}
              material={materials.rubber}
            >
              <cylinderGeometry args={[0.08, 0.08, 0.008, 28]} />
            </mesh>
          )),
        )}
      </group>

      {/* Inside: logic board, chip, speakers and battery. Visible only when the laptop is pulled apart. */}
      <group ref={internals} visible={false}>
        <mesh position={[0, 0, -DEPTH * 0.25]} material={materials.board}>
          <boxGeometry args={[WIDTH * 0.86, 0.016, DEPTH * 0.36]} />
        </mesh>
        <mesh position={[0, 0.022, -DEPTH * 0.25]} material={materials.chip}>
          <boxGeometry args={[0.46, 0.03, 0.46]} />
        </mesh>
        <mesh position={[0, 0.016, -DEPTH * 0.385]} material={materials.copper}>
          <boxGeometry args={[1.7, 0.012, 0.12]} />
        </mesh>
        {[-0.82, 0.82].map((x) => (
          <mesh key={x} position={[x, 0.018, -DEPTH * 0.23]} material={materials.module}>
            <boxGeometry args={[0.62, 0.02, 0.24]} />
          </mesh>
        ))}
        {[-1.36, 1.36].map((x) => (
          <mesh key={x} position={[x, 0.006, DEPTH * 0.2]} material={materials.module}>
            <boxGeometry args={[0.2, 0.034, DEPTH * 0.42]} />
          </mesh>
        ))}
        {[-0.76, 0, 0.76].map((x) => (
          <mesh key={x} position={[x, 0.004, DEPTH * 0.2]} material={materials.cell}>
            <boxGeometry args={[0.72, 0.028, DEPTH * 0.42]} />
          </mesh>
        ))}
        {anchor(2, [WIDTH * 0.43 + 0.05, 0.02, -DEPTH * 0.32])}
        {anchor(3, [WIDTH * 0.47 + 0.05, 0.03, DEPTH * 0.1])}
      </group>

      {/* Top case: keyboard, trackpad, speaker grilles, hinge and ports */}
      <group ref={deck}>
        <mesh geometry={geometry.deck} material={materials.metal} />
        <mesh
          geometry={geometry.well}
          material={materials.well}
          position={[0, DECK_TOP + WELL_HEIGHT / 2, KEYBOARD_Z]}
        />
        <mesh geometry={geometry.trackpad} material={materials.metalSmooth} position={[0, DECK_TOP + 0.0012, 0.665]} />
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * (KEYBOARD_WIDTH / 2 + 0.088), DECK_TOP + 0.0006, KEYBOARD_Z]}
            rotation-x={-Math.PI / 2}
            material={materials.grille}
          >
            <planeGeometry args={[0.1, KEYBOARD_DEPTH - 0.1]} />
          </mesh>
        ))}
        {/* Thumb scoop on the front edge */}
        <mesh position={[0, DECK_TOP - 0.004, DEPTH / 2 - 0.004]} material={materials.hole}>
          <boxGeometry args={[0.46, 0.01, 0.012]} />
        </mesh>
        {/* Hinge barrel */}
        <mesh position={[0, DECK_TOP - 0.004, -DEPTH / 2 + 0.012]} rotation-z={Math.PI / 2} material={materials.rubber}>
          <cylinderGeometry args={[0.03, 0.03, WIDTH * 0.78, 24]} />
        </mesh>
        {/* Left side: two USB-C and a headphone jack */}
        {[-0.78, -0.6].map((z) => (
          <mesh key={z} geometry={geometry.usbC} material={materials.hole} position={[-sideX, -0.002, z]} />
        ))}
        <mesh position={[-sideX, -0.002, -0.36]} rotation-z={Math.PI / 2} material={materials.hole}>
          <cylinderGeometry args={[0.012, 0.012, 0.004, 20]} />
        </mesh>
        {/* Right side: USB-C, HDMI and an SD card slot */}
        <mesh geometry={geometry.usbC} material={materials.hole} position={[sideX, -0.002, -0.78]} />
        <mesh geometry={geometry.hdmi} material={materials.hole} position={[sideX, -0.002, -0.54]} />
        <mesh geometry={geometry.slot} material={materials.hole} position={[sideX, -0.002, -0.2]} />

        {keys.map((key) => {
          const legend = geometry.legends[key.index]
          return (
            <group
              key={key.index}
              ref={(group) => {
                keyGroups.current[key.index] = group
              }}
              position={[key.x, KEY_Y, KEYBOARD_Z + key.z]}
            >
              <mesh geometry={geometry.caps[key.index]} material={materials.cap} />
              {legend && (
                <mesh
                  geometry={legend}
                  material={materials.legends[key.index]}
                  position={[0, KEY_HEIGHT / 2 + 0.0008, 0]}
                  renderOrder={2}
                />
              )}
            </group>
          )
        })}
        {anchor(1, [WIDTH / 2 + 0.05, 0, -0.55])}
      </group>

      {/* Lid, hinged along the back edge */}
      <group ref={hinge} position={[0, 0, -DEPTH / 2]}>
        <mesh geometry={geometry.panel} material={materials.bezel} position={[0, PANEL / 2, DEPTH / 2]} />
        <mesh
          geometry={geometry.screen}
          material={materials.screen}
          position={[0, -0.0006, DEPTH / 2]}
          rotation-x={Math.PI / 2}
        />
        {/* Camera */}
        <mesh position={[0, -0.0008, DEPTH - 0.034]} rotation-x={Math.PI / 2} material={materials.lens}>
          <circleGeometry args={[0.012, 20]} />
        </mesh>
        {/* Glass: adds reflections over the picture without darkening it */}
        <mesh
          geometry={geometry.glass}
          material={materials.glass}
          position={[0, -0.0016, DEPTH / 2]}
          rotation-x={Math.PI / 2}
          renderOrder={3}
        />
        {/* The note the laptop types into, between the picture and the glass */}
        <mesh
          geometry={geometry.screen}
          material={materials.note}
          position={[0, -0.0011, DEPTH / 2]}
          rotation-x={Math.PI / 2}
          renderOrder={2}
        />
        <pointLight ref={spill} position={[0, -0.9, DEPTH * 0.45]} intensity={0} distance={5} decay={2} />
        <group
          position={[0, 0, DEPTH / 2]}
          rotation-x={Math.PI / 2}
          ref={(object) => {
            if (screenAnchor) screenAnchor.current = object
          }}
        />

        <group ref={cover} position={[0, PANEL + COVER / 2, DEPTH / 2]}>
          <mesh geometry={geometry.cover} material={materials.metal} />
          {/* Solid backing just under the top face, so hairline gaps between triangles never show the dark panel below. */}
          <mesh position={[0, COVER / 2 - 0.006, 0]} rotation-x={-Math.PI / 2} material={materials.metal}>
            <planeGeometry args={[WIDTH - 0.3, DEPTH - 0.3]} />
          </mesh>
          <mesh position={[0, COVER / 2 + 0.0006, 0]} rotation-x={-Math.PI / 2} material={materials.logo}>
            <ringGeometry args={[0.15, 0.24, 64]} />
          </mesh>
          <mesh position={[0.3, COVER / 2 + 0.0006, -0.28]} rotation-x={-Math.PI / 2} material={materials.logo}>
            <circleGeometry args={[0.062, 40]} />
          </mesh>
        </group>
        {anchor(0, [WIDTH / 2 + 0.05, 0, DEPTH * 0.6])}
      </group>
    </group>
  )
}
