import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react'

const links = [
  { id: 'try', label: 'Keys' },
  { id: 'inside', label: 'Inside' },
  { id: 'glows', label: 'Glows' },
  { id: 'power', label: 'Power' },
  { id: 'battery', label: 'Battery' },
]

const sectionNames: Record<string, string> = {
  ...Object.fromEntries(links.map((link) => [link.id, link.label])),
  build: 'Build yours',
}

/** Chapters of the pinned hero story, by scroll progress. Matches the shots in lib/timeline.ts. */
const chapters: Array<[from: number, name: string]> = [
  [0, 'Tonic 14'],
  [0.11, 'Power on'],
  [0.24, 'Typing'],
  [0.39, 'Backlight'],
  [0.5, 'Key swarm'],
  [0.7, 'Profile'],
  [0.8, 'Inside'],
  [0.92, 'Dive in'],
]

const spring = { type: 'spring', stiffness: 420, damping: 36 } as const

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const list = window.matchMedia(query)
    const update = () => setMatches(list.matches)
    list.addEventListener('change', update)
    return () => list.removeEventListener('change', update)
  }, [query])
  return matches
}

/** Works out what the capsule should say: the hero chapter while the story is pinned, then the section name. */
function useNowPlaying(): { label: string; section: string | null; atTop: boolean } {
  const { scrollY } = useScroll()
  const [label, setLabel] = useState('Tonic 14')
  const [section, setSection] = useState<string | null>(null)
  const [atTop, setAtTop] = useState(true)

  useMotionValueEvent(scrollY, 'change', (y) => {
    setAtTop(y < 60)
    const middle = y + window.innerHeight * 0.45
    const story = document.getElementById('top')
    if (story && middle < story.offsetTop + story.offsetHeight) {
      const progress = y / Math.max(1, story.offsetHeight - window.innerHeight)
      const chapter = [...chapters].reverse().find(([from]) => progress >= from) ?? chapters[0]
      setLabel(chapter[1])
      setSection(null)
      return
    }
    let current: string | null = null
    for (const id of Object.keys(sectionNames)) {
      const el = document.getElementById(id)
      if (el && el.offsetTop <= middle) current = id
    }
    setSection(current)
    setLabel(current ? sectionNames[current] : 'Tonic 14')
  })

  return { label, section, atTop }
}

/**
 * A black capsule that changes shape. While you read it shrinks to a logo, the
 * name of what is on screen and a ring showing how far down the page you are.
 * At the top of the page, on hover or on keyboard focus it springs open into
 * the full menu. On phones the menu drops down out of the capsule.
 */
export function Header() {
  const { label, section, atTop } = useNowPlaying()
  const { scrollYProgress } = useScroll()
  const desktop = useMediaQuery('(min-width: 56rem)')
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [open, setOpen] = useState(false)
  const [hoverLink, setHoverLink] = useState<string | null>(null)
  const capsule = useRef<HTMLDivElement>(null)
  const panelId = useId()

  const inline = desktop && (atTop || hovered || focused)
  const dropped = !desktop && open

  // Close the phone menu with Escape or by tapping outside it.
  useEffect(() => {
    if (!dropped) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const onPointer = (event: PointerEvent) => {
      if (!capsule.current?.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [dropped])

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-40 flex justify-center px-3">
      <div
        ref={capsule}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => {
          setHovered(false)
          setHoverLink(null)
        }}
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
        }}
        className="pointer-events-auto max-w-full overflow-hidden rounded-[1.75rem] bg-ink text-paper shadow-[0_10px_40px_-12px_rgb(0_0_0/0.45)]"
      >
        <div className="flex h-14 items-center gap-1 pr-2 pl-2">
          <a
            href="#top"
            aria-label="Tonic, back to top"
            className="flex h-10 items-center gap-2 rounded-full pr-3 pl-2 text-paper no-underline"
          >
            <span aria-hidden className="grad block size-6 rounded-full" />
            <span className="display display-wide text-[1.15rem] leading-none">tonic</span>
          </a>

          {/* Now showing: a ring for page progress and the name of what is on screen. */}
          <div className="flex h-10 items-center gap-2.5 rounded-full bg-white/10 pr-4 pl-2.5">
            <svg aria-hidden viewBox="0 0 24 24" className="size-5 -rotate-90">
              <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
              <motion.circle
                cx="12"
                cy="12"
                r="9"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                style={{ pathLength: scrollYProgress }}
              />
            </svg>
            <span
              className="relative block h-6 overflow-hidden text-[0.95rem] leading-6 font-semibold whitespace-nowrap"
              aria-live="off"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={label}
                  initial={{ y: 18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -18, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="block"
                >
                  {label}
                </motion.span>
              </AnimatePresence>
            </span>
          </div>

          <AnimatePresence initial={false}>
            {inline && (
              <motion.nav
                key="inline"
                aria-label="Sections"
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: 'auto', opacity: 1 }}
                exit={{ width: 0, opacity: 0 }}
                transition={spring}
                className="overflow-hidden"
              >
                <ul className="m-0 flex list-none items-center p-0 pl-1">
                  {links.map((link) => (
                    <li key={link.id}>
                      <a
                        href={`#${link.id}`}
                        aria-current={section === link.id ? 'true' : undefined}
                        onMouseEnter={() => setHoverLink(link.id)}
                        onFocus={() => setHoverLink(link.id)}
                        className="relative block rounded-full px-3.5 py-2 font-semibold whitespace-nowrap text-paper no-underline"
                      >
                        {hoverLink === link.id && (
                          <motion.span
                            layoutId="nav-hover"
                            className="grad absolute inset-0 rounded-full"
                            transition={spring}
                          />
                        )}
                        <span className={`relative ${hoverLink === link.id ? 'text-white' : ''}`}>{link.label}</span>
                        {section === link.id && hoverLink !== link.id && (
                          <span aria-hidden className="grad absolute inset-x-3.5 bottom-0.5 h-0.5 rounded-full" />
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              </motion.nav>
            )}
          </AnimatePresence>

          <a
            href="#build"
            className="grad ml-1 hidden h-10 items-center rounded-full px-4 font-bold whitespace-nowrap text-white no-underline min-[30rem]:flex [text-shadow:0_1px_2px_rgb(0_0_0/0.35)] transition-transform hover:scale-[1.04]"
          >
            Build yours
          </a>

          {!desktop && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen((value) => !value)}
              className="relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-white/10 text-paper"
            >
              <span aria-hidden className="relative block h-3.5 w-5">
                <span
                  className={`absolute inset-x-0 top-0 h-0.5 rounded bg-current transition-transform duration-300 ${open ? 'translate-y-[6px] rotate-45' : ''}`}
                />
                <span
                  className={`absolute inset-x-0 bottom-0 h-0.5 rounded bg-current transition-transform duration-300 ${open ? '-translate-y-[6px] -rotate-45' : ''}`}
                />
              </span>
            </button>
          )}
        </div>

        <AnimatePresence initial={false}>
          {dropped && (
            <motion.nav
              key="dropped"
              id={panelId}
              aria-label="Sections"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={spring}
              className="overflow-hidden"
            >
              <ul className="m-0 list-none px-4 pt-1 pb-4">
                {[...links, { id: 'build', label: 'Build yours' }].map((link, index) => (
                  <motion.li
                    key={link.id}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.04 + index * 0.04, duration: 0.3 }}
                    className="border-t border-white/15"
                  >
                    <a
                      href={`#${link.id}`}
                      onClick={(event) => {
                        // Jump straight there. A smooth scroll from a closing menu would have to
                        // play the whole pinned story on the way, and browsers tend to cancel it.
                        event.preventDefault()
                        setOpen(false)
                        window.history.replaceState(null, '', `#${link.id}`)
                        document.getElementById(link.id)?.scrollIntoView({ behavior: 'instant' })
                      }}
                      className="display flex items-center justify-between py-3 text-[1.9rem] text-paper no-underline"
                    >
                      {link.label}
                      {section === link.id && <span aria-hidden className="grad block size-3 rounded-full" />}
                    </a>
                  </motion.li>
                ))}
              </ul>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </header>
  )
}
