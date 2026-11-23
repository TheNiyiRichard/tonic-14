import { useRef } from 'react'
import { motion, useMotionTemplate, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'

const sentence = 'Most laptops come in silver and stop there. This one comes in silver and brings its own light.'
const words = sentence.split(' ')

/**
 * One word of the statement. It sharpens from faint and narrow to solid and full width as the
 * scroll reaches it. An invisible copy at full width holds the word's place in the line, so the
 * text never re-wraps (and nothing below it moves) while the visible copy changes width.
 */
function Word({ text, index, progress }: { text: string; index: number; progress: MotionValue<number> }) {
  const start = index / words.length
  const end = (index + 1.6) / words.length
  const opacity = useTransform(progress, [start, end], [0.22, 1])
  const width = useTransform(progress, [start, end], [62, 104])
  const stretch = useMotionTemplate`${width}%`
  return (
    <span className="relative inline-block">
      <span className="invisible">{text}&nbsp;</span>
      <motion.span style={{ opacity, fontStretch: stretch }} className="absolute top-0 left-0 whitespace-nowrap">
        {text}
      </motion.span>
    </span>
  )
}

/**
 * The one section flooded with colour. The hero ends with the laptop's
 * screen filling the viewport in this same colour, so the page appears to
 * continue from inside the display. The sentence then lights up word by
 * word as you scroll through it.
 */
export function Statement() {
  const reduced = useReducedMotion() ?? false
  const section = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: section, offset: ['start 0.75', 'end 0.85'] })

  return (
    <section ref={section} className="bg-g1 py-[clamp(5rem,14vw,11rem)] text-white">
      <div className="shell">
        <p className="display m-0 max-w-[20ch] text-[clamp(2.25rem,6.4vw,6rem)]" style={{ fontStretch: '104%' }}>
          {reduced
            ? sentence
            : words.map((word, index) => <Word key={index} text={word} index={index} progress={scrollYProgress} />)}
        </p>
        <p className="mt-10 mb-0 max-w-[52ch] text-xl leading-normal md:ml-auto md:mr-[8%]">
          Tonic 14 is one slab of aluminium with a 14.2-inch display, a chip that never needs a fan and a battery that
          lasts 22 hours. The colour is in the keys, the edges and the screen, and you can change it whenever you like.
        </p>
      </div>
    </section>
  )
}
