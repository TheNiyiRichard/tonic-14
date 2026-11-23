import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { defaultGlow, getGlow, type Glow } from '../data/glows'

interface GlowContextValue {
  glow: Glow
  setGlow: (id: string) => void
}

const GlowContext = createContext<GlowContextValue | null>(null)

const STORAGE_KEY = 'tonic-glow'

function readStoredGlow(): Glow {
  try {
    return getGlow(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return defaultGlow
  }
}

/** Writes the glow's colours to the root element, where the Tailwind tokens read them. */
function applyTheme(glow: Glow) {
  const root = document.documentElement.style
  root.setProperty('--base', glow.base)
  root.setProperty('--ink', glow.ink)
  root.setProperty('--g1', glow.a)
  root.setProperty('--g2', glow.b)
  root.setProperty('--g3', glow.c)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', glow.base)
}

export function GlowProvider({ children }: { children: ReactNode }) {
  const [glow, setState] = useState<Glow>(readStoredGlow)

  useEffect(() => {
    applyTheme(glow)
  }, [glow])

  const setGlow = useCallback((id: string) => {
    setState(getGlow(id))
    try {
      window.localStorage.setItem(STORAGE_KEY, id)
    } catch {
      // Storage can be unavailable (private mode, embedded frames). The choice still applies for this visit.
    }
  }, [])

  const value = useMemo(() => ({ glow, setGlow }), [glow, setGlow])
  return <GlowContext.Provider value={value}>{children}</GlowContext.Provider>
}

export function useGlow(): GlowContextValue {
  const value = useContext(GlowContext)
  if (!value) throw new Error('useGlow must be used inside <GlowProvider>')
  return value
}
