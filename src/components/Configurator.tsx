import { useEffect, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { useGlow } from '../context/GlowContext'
import {
  defaultBuild,
  formatPrice,
  memoryOptions,
  priceFor,
  storageOptions,
  type Build,
  type Option,
} from '../lib/pricing'
import { GlowPicker } from './GlowPicker'

interface OptionGroupProps {
  name: keyof Build
  legend: string
  options: readonly Option[]
  value: string
  onChange: (value: string) => void
}

function OptionGroup({ name, legend, options, value, onChange }: OptionGroupProps) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-3 p-0 font-semibold">{legend}</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        {options.map((option) => (
          <label key={option.id} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={option.id === value}
              onChange={() => onChange(option.id)}
              className="peer sr-only"
            />
            <span className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border-2 border-ink/25 px-4 py-3 transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-ink hover:border-ink/60 sm:flex-col sm:items-start sm:justify-center sm:gap-0.5">
              <span className="text-lg font-bold">{option.label}</span>
              <span className="tabular-nums">{option.extra === 0 ? 'Included' : `+ ${formatPrice(option.extra)}`}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Counts towards the new total when the price changes. */
function Price({ amount }: { amount: number }) {
  const reduced = useReducedMotion()
  const node = useRef<HTMLSpanElement>(null)
  const shown = useRef(amount)

  useEffect(() => {
    if (reduced) {
      shown.current = amount
      if (node.current) node.current.textContent = formatPrice(amount)
      return
    }
    const controls = animate(shown.current, amount, {
      duration: 0.45,
      ease: 'easeOut',
      onUpdate: (value) => {
        shown.current = value
        if (node.current) node.current.textContent = formatPrice(value)
      },
    })
    return () => controls.stop()
  }, [amount, reduced])

  return (
    <span aria-hidden ref={node} className="tabular-nums">
      {formatPrice(amount)}
    </span>
  )
}

export function Configurator() {
  const { glow } = useGlow()
  const [build, setBuild] = useState<Build>(defaultBuild)
  const [asked, setAsked] = useState(false)
  const price = priceFor(build)

  const memory = memoryOptions.find((o) => o.id === build.memory)?.label
  const storage = storageOptions.find((o) => o.id === build.storage)?.label

  return (
    <section id="build" className="scroll-mt-20 bg-paper py-[clamp(4.5rem,10vw,9rem)] text-ink">
      <div className="shell">
        <h2 className="display m-0 text-[clamp(2.75rem,7vw,6.5rem)]">
          Build <span className="grad-text">yours</span>
        </h2>

        <form
          className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-[1fr_minmax(0,25rem)]"
          onSubmit={(event) => {
            event.preventDefault()
            setAsked(true)
          }}
        >
          <div className="grid content-start gap-10">
            <div>
              <GlowPicker name="glow-build" legend="Glow" />
              <p className="mt-4 mb-0 text-muted">{glow.name}</p>
            </div>
            <OptionGroup
              name="memory"
              legend="Memory"
              options={memoryOptions}
              value={build.memory}
              onChange={(memory) => setBuild((b) => ({ ...b, memory }))}
            />
            <OptionGroup
              name="storage"
              legend="Storage"
              options={storageOptions}
              value={build.storage}
              onChange={(storage) => setBuild((b) => ({ ...b, storage }))}
            />
          </div>

          <aside aria-label="Your build" className="grad self-start rounded-[2rem] p-[3px] lg:sticky lg:top-24">
            <div className="rounded-[calc(2rem-3px)] bg-ink p-6 text-paper sm:p-8">
              <svg
                viewBox="0 0 320 220"
                className="w-full"
                role="img"
                aria-label={`Tonic 14 with the ${glow.name} glow, lid closed`}
              >
                <defs>
                  <linearGradient id="lid-logo" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="var(--g1)" />
                    <stop offset="0.5" stopColor="var(--g2)" />
                    <stop offset="1" stopColor="var(--g3)" />
                  </linearGradient>
                  <linearGradient id="lid-metal" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#f2f2f5" />
                    <stop offset="1" stopColor="#b9bac2" />
                  </linearGradient>
                </defs>
                <rect x="6" y="6" width="308" height="208" rx="20" fill="url(#lid-metal)" />
                <circle cx="160" cy="110" r="22" fill="none" stroke="url(#lid-logo)" strokeWidth="9" />
                <circle cx="192" cy="80" r="7" fill="url(#lid-logo)" />
              </svg>
              <p className="display display-narrow mt-6 mb-0 text-3xl leading-none">Tonic 14</p>
              <p className="mt-2 mb-0 text-lg leading-snug opacity-80">
                {glow.name} glow, {memory} memory, {storage} storage
              </p>
              <p className="display mt-6 mb-0 text-[3.5rem] leading-none">
                <span className="sr-only">{formatPrice(price)}</span>
                <Price amount={price} />
              </p>
              <button
                type="submit"
                className="button mt-6 w-full border-paper bg-paper text-ink hover:bg-transparent hover:text-paper"
              >
                Pre-order
              </button>
              <p role="status" className="mt-4 mb-0 min-h-12 leading-snug">
                {asked ? "Pre-orders aren't open. Tonic 14 is a design concept, so there is nothing to buy." : ''}
              </p>
            </div>
          </aside>
        </form>
      </div>
    </section>
  )
}
