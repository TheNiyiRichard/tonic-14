import { Fragment, useRef, type PointerEvent } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { facts } from '../data/specs'

const highlights = [
  {
    title: 'A screen that keeps up',
    body: '14.2 inches, refreshed 120 times a second, and bright enough at 1,600 nits to use on a patio in July.',
  },
  {
    title: 'Keys with somewhere to go',
    body: '1.2 mm of travel under every key, and a glass trackpad wide enough for both thumbs.',
  },
  {
    title: 'Ports on both sides',
    body: 'Three USB-C, HDMI, an SD card slot and a headphone jack. It charges from whichever side the outlet is on.',
  },
]

/** The spec sheet, set as a printed drink label that tips towards the pointer like a card in the hand. */
export function Facts() {
  const reduced = useReducedMotion() ?? false
  const card = useRef<HTMLDivElement>(null)
  const tiltX = useSpring(useMotionValue(0), { stiffness: 160, damping: 16 })
  const tiltY = useSpring(useMotionValue(0), { stiffness: 160, damping: 16 })

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (reduced || event.pointerType !== 'mouse' || !card.current) return
    const box = card.current.getBoundingClientRect()
    tiltY.set(((event.clientX - box.left) / box.width - 0.5) * 14)
    tiltX.set(-((event.clientY - box.top) / box.height - 0.5) * 10)
  }
  const onPointerLeave = () => {
    tiltX.set(0)
    tiltY.set(0)
  }

  return (
    <section id="inside" className="scroll-mt-20 border-t border-line bg-paper py-[clamp(4.5rem,10vw,9rem)] text-ink">
      <div className="shell grid gap-x-16 gap-y-14 lg:grid-cols-[1fr_minmax(0,27rem)]">
        <div>
          <h2 className="display m-0 text-[clamp(2.75rem,7vw,6.5rem)]">
            What's <span className="grad-text">in it</span>
          </h2>
          <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:mt-16 lg:grid-cols-1 lg:gap-12">
            {highlights.map((item) => (
              <div key={item.title} className="max-w-[44ch]">
                <h3 className="display display-narrow m-0 text-[1.75rem] leading-none">{item.title}</h3>
                <p className="mt-3 mb-0 text-lg leading-normal text-muted">{item.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div
          className="self-start [perspective:1100px] lg:sticky lg:top-24"
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
        >
          <motion.div
            ref={card}
            style={{ rotateX: tiltX, rotateY: tiltY }}
            className="bg-white p-5 text-black shadow-[0_40px_70px_-40px_rgb(0_0_0/0.55)] sm:p-6"
          >
            <table className="w-full border-collapse text-left">
              <caption className="text-left">
                <span className="display display-narrow block text-[2.75rem] leading-none">Tonic facts</span>
                <span className="mt-2 block border-t border-black pt-1.5">1 laptop per box</span>
                <span className="flex justify-between border-b-[10px] border-black pb-1.5 font-bold">
                  <span>Serving size</span>
                  <span>14.2 in (1.1 kg)</span>
                </span>
              </caption>
              <tbody>
                {facts.map((row) => (
                  <Fragment key={row.label}>
                    <tr className="border-b border-black">
                      <th scope="row" className="py-1.5 pr-4 font-bold">
                        {row.label}
                      </th>
                      <td className="py-1.5 text-right font-bold tabular-nums">{row.value}</td>
                    </tr>
                    {row.details?.map((detail) => (
                      <tr key={detail.label} className="border-b border-black/25">
                        <th scope="row" className="py-1 pr-4 pl-5 font-normal">
                          {detail.label}
                        </th>
                        <td className="py-1 text-right tabular-nums">{detail.value}</td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
            <p className="m-0 border-t-[6px] border-black pt-2 text-sm leading-snug">
              * Percent of a 24-hour day on one charge. Contains aluminium and glass. Contains no beige.
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
