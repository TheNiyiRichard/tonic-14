import { useState, type CSSProperties } from 'react'
import { BATTERY_HOURS, UNPLUG_HOUR, clockTime, daySegments } from '../data/specs'
import { skyAt } from '../lib/sky'

const STEP = 0.25

function formatClock(hour: number): string {
  const wrapped = ((hour % 24) + 24) % 24
  const minutes = Math.round((wrapped % 1) * 60)
  return `${Math.floor(wrapped)}:${String(minutes).padStart(2, '0')}`
}

/** Sunrise to sunset, then moonrise to the end of the charge. */
const SUNSET = 19.5

/**
 * One charge as a day you can drag through. The slider moves the clock; the
 * sky behind the section runs from sunrise to night, the sun and moon cross
 * it, and the readout shows how much battery is left and what it was spent on.
 */
export function BatteryDay() {
  const [elapsed, setElapsed] = useState(0)
  const hour = UNPLUG_HOUR + elapsed
  const left = Math.round((1 - elapsed / BATTERY_HOURS) * 100)
  const { sky, ink, night } = skyAt(hour)

  let start = 0
  const segments = daySegments.map((segment) => {
    const from = start
    start += segment.hours
    return { ...segment, from, to: start }
  })
  const current = segments.find((segment) => elapsed < segment.to) ?? segments[segments.length - 1]

  // Position of the sun (by day) or moon (by night) along an arc across the sky.
  const along =
    night || hour >= SUNSET
      ? (hour - SUNSET) / (UNPLUG_HOUR + BATTERY_HOURS - SUNSET)
      : (hour - UNPLUG_HOUR) / (SUNSET - UNPLUG_HOUR)
  const isMoon = hour >= SUNSET
  const bodyX = 30 + 340 * along
  const bodyY = 180 - 150 * Math.sin(Math.PI * along)

  return (
    <section
      id="battery"
      className="scroll-mt-20 py-[clamp(4.5rem,10vw,9rem)]"
      style={{ backgroundColor: sky, color: ink, '--sky': sky } as CSSProperties}
    >
      <div className="shell">
        <h2 className="display m-0 max-w-[14ch] text-[clamp(2.75rem,7vw,6.5rem)]">
          Unplug at 7. Plug in at 5 tomorrow.
        </h2>
        <p className="mt-6 mb-0 max-w-[46ch] text-xl leading-normal opacity-80">
          {BATTERY_HOURS} hours on one charge. Drag through the day and watch where it goes.
        </p>

        <div className="mt-10 grid items-end gap-x-12 gap-y-6 md:grid-cols-[1fr_minmax(0,26rem)]">
          <div>
            <p className="display display-wide m-0 text-[clamp(4.5rem,15vw,12rem)] leading-[0.82] tabular-nums">
              {left}
              <span className="text-[0.45em]">%</span>
            </p>
            <p className="mt-4 mb-0 text-2xl leading-snug font-semibold">
              left at {formatClock(hour)}
              <span className="block text-xl font-normal opacity-80">{current.label}</span>
            </p>
          </div>

          <svg viewBox="0 0 400 200" className="w-full" aria-hidden>
            <defs>
              <linearGradient id="sun" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="var(--g3)" />
                <stop offset="1" stopColor="var(--g2)" />
              </linearGradient>
            </defs>
            <path
              d="M30 180 A170 150 0 0 1 370 180"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.3"
              strokeWidth="2"
              strokeDasharray="2 9"
              strokeLinecap="round"
            />
            <line x1="6" y1="181" x2="394" y2="181" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2" />
            {isMoon ? (
              <g>
                <circle cx={bodyX} cy={bodyY} r="20" fill="#FFF1EA" />
                <circle cx={bodyX + 9} cy={bodyY - 6} r="17" fill="var(--sky)" />
              </g>
            ) : (
              <circle cx={bodyX} cy={bodyY} r="22" fill="url(#sun)" />
            )}
          </svg>
        </div>

        <div className="mt-10">
          <label htmlFor="day" className="mb-3 block font-semibold">
            Time of day
          </label>
          <input
            id="day"
            type="range"
            min={0}
            max={BATTERY_HOURS}
            step={STEP}
            value={elapsed}
            onChange={(event) => setElapsed(Number(event.target.value))}
            aria-valuetext={`${formatClock(hour)}, ${left} percent battery left, ${current.label}`}
            className="h-11 w-full cursor-grab accent-current active:cursor-grabbing"
          />
          <div className="flex justify-between text-base tabular-nums opacity-80">
            <span>{clockTime(UNPLUG_HOUR)}</span>
            <span>{clockTime(UNPLUG_HOUR + BATTERY_HOURS)}</span>
          </div>
        </div>

        <ol className="m-0 mt-8 flex list-none flex-col gap-1.5 p-0 md:flex-row">
          {segments.map((segment) => {
            const active = segment === current
            const spent = elapsed >= segment.to
            return (
              <li
                key={segment.label}
                className={`flex min-w-0 items-baseline justify-between gap-3 rounded-2xl border-2 border-current px-4 py-3 transition-opacity md:min-h-32 md:flex-col md:items-start md:[flex:var(--hours)_1_0%] ${
                  spent ? 'opacity-35' : active ? '' : 'opacity-70'
                }`}
                style={
                  {
                    '--hours': segment.hours,
                    backgroundColor: active ? ink : 'transparent',
                    color: active ? sky : undefined,
                  } as CSSProperties
                }
              >
                <span className="text-base tabular-nums">{clockTime(UNPLUG_HOUR + segment.from)}</span>
                <span className="flex-1 md:flex-none">
                  <span className="display display-narrow block text-2xl leading-none">{segment.hours} h</span>
                  <span className="mt-1 block leading-tight font-semibold">{segment.label}</span>
                </span>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
