import { glows } from '../data/glows'
import { useGlow } from '../context/GlowContext'

interface GlowPickerProps {
  /** Radio group name. Must be unique per picker on the page. */
  name: string
  legend: string
  /** Hide the legend visually when a nearby heading already says it. */
  hideLegend?: boolean
}

/** Swatches as a native radio group, so arrow keys and screen readers work without extra code. */
export function GlowPicker({ name, legend, hideLegend = false }: GlowPickerProps) {
  const { glow, setGlow } = useGlow()

  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className={hideLegend ? 'sr-only' : 'mb-3 p-0 font-semibold'}>{legend}</legend>
      <div className="flex flex-wrap gap-3.5">
        {glows.map((option) => (
          <label key={option.id} className="relative cursor-pointer" title={option.name}>
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={option.id === glow.id}
              onChange={() => setGlow(option.id)}
              className="peer sr-only"
            />
            {/* Each swatch shows the glow's own gradient. */}
            <span
              aria-hidden
              className="block size-12 rounded-full outline-current transition-transform duration-200 peer-checked:outline-3 peer-checked:outline-offset-4 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-[8px] hover:scale-110"
              style={{ background: `linear-gradient(135deg, ${option.a}, ${option.b} 52%, ${option.c})` }}
            />
            <span className="sr-only">{option.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
