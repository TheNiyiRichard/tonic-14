import { Component, Suspense, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

/** Flat drawing of the laptop, shown when WebGL is missing or the 3D scene fails. */
export function LaptopFlat() {
  return (
    <svg
      viewBox="0 0 640 420"
      className="mx-auto h-full max-h-[70svh] w-full max-w-3xl"
      role="img"
      aria-label="Tonic 14 laptop, open"
    >
      <defs>
        <clipPath id="flat-screen">
          <rect x="112" y="42" width="416" height="268" rx="6" />
        </clipPath>
      </defs>
      <rect x="100" y="30" width="440" height="292" rx="16" fill="#111114" />
      <g clipPath="url(#flat-screen)">
        <rect x="112" y="42" width="416" height="268" fill="var(--g1)" />
        <circle cx="200" cy="290" r="190" fill="var(--g2)" />
        <circle cx="470" cy="300" r="150" fill="var(--g3)" />
      </g>
      <rect x="60" y="322" width="520" height="22" rx="11" fill="#c9cad1" />
      <rect x="270" y="322" width="100" height="8" rx="4" fill="#9a9ba3" />
    </svg>
  )
}

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

const webgl = supportsWebGL()

class Boundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? <LaptopFlat /> : this.props.children
  }
}

/** Wraps a lazily loaded 3D scene with a loading state and a non-WebGL fallback. */
export function SceneBoundary({ children }: Props) {
  if (!webgl) return <LaptopFlat />
  return (
    <Boundary>
      <Suspense fallback={null}>{children}</Suspense>
    </Boundary>
  )
}
