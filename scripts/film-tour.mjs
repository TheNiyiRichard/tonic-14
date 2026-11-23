/**
 * Films a guided tour of the live site for the launch film: the scroll-lit
 * statement, the morphing header, the type-on keyboard, the tilting spec label,
 * the turntable and glow picker, the benchmark race, the battery slider, the
 * configurator, the kinetic footer and the pointer-following laptop.
 *
 *   npm run build && npm run preview          (in another terminal)
 *   node scripts/film-tour.mjs [url]
 *
 * The site animates in real time, which a slow renderer cannot keep up with.
 * So this script takes over the page's clock: requestAnimationFrame, timers,
 * performance.now and every CSS animation are stepped by hand, one thirtieth
 * of a second per frame. The page then looks exactly as it would at full
 * speed, however long each frame takes to draw.
 *
 * Each segment is encoded to its own file in the work folder. Run
 * scripts/render-film.mjs afterwards to join them with the studio scenes.
 *
 *   SEGMENTS=race,battery node scripts/film-tour.mjs    (render only some; the rest are skipped)
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')

const url = process.argv[2] ?? 'http://localhost:4173/'
const workDir = resolve(process.env.FILM_WORK_DIR ?? '.film')
const only = process.env.SEGMENTS?.split(',')
/** Set to a number to save a still every that many frames instead of encoding video. For checking the tour quickly. */
const previewEvery = Number(process.env.PREVIEW_EVERY ?? 0)
mkdirSync(workDir, { recursive: true })

const FPS = 30
const FRAME_MS = 1000 / FPS
const WIDTH = 1920
const HEIGHT = 1080

/* ---------- Runs inside the page, before any of its own code ---------- */

function installClock() {
  const realFrame = window.requestAnimationFrame.bind(window)
  const epoch = Date.now()
  let now = 0
  const frames = new Map()
  const timers = new Map()
  let ids = 0

  window.requestAnimationFrame = (callback) => {
    frames.set(++ids, callback)
    return ids
  }
  window.cancelAnimationFrame = (id) => void frames.delete(id)
  const schedule = (callback, delay, every, args) => {
    timers.set(++ids, { at: now + Math.max(0, Number(delay) || 0), callback, every, args })
    return ids
  }
  window.setTimeout = (callback, delay, ...args) => schedule(callback, delay, 0, args)
  window.setInterval = (callback, delay, ...args) => schedule(callback, delay, Math.max(1, Number(delay) || 1), args)
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id)
  performance.now = () => now
  Date.now = () => epoch + now

  // CSS transitions and animations run on the browser's own clock, so each one is
  // paused the first time it is seen and moved by hand from then on.
  const started = new WeakMap()
  const syncAnimations = () => {
    for (const animation of document.getAnimations()) {
      if (!started.has(animation)) started.set(animation, now)
      try {
        animation.pause()
        animation.currentTime = now - started.get(animation)
      } catch {
        // Some animations cannot be paused or moved; they are left alone.
      }
    }
  }
  const painted = () => new Promise((done) => realFrame(() => done()))

  window.__clock = {
    /** Advances the page by `ms` and resolves once the result is on screen. */
    async step(ms) {
      const target = now + ms
      for (let guard = 0; guard < 5000; guard++) {
        let due = null
        let dueId = 0
        for (const [id, timer] of timers) {
          if (timer.at <= target && (!due || timer.at < due.at)) {
            due = timer
            dueId = id
          }
        }
        if (!due) break
        now = Math.max(now, due.at)
        if (due.every) due.at += due.every
        else timers.delete(dueId)
        try {
          if (typeof due.callback === 'function') due.callback(...due.args)
        } catch (error) {
          console.error(error)
        }
      }
      now = target
      const callbacks = [...frames.values()]
      frames.clear()
      for (const callback of callbacks) {
        try {
          callback(now)
        } catch (error) {
          console.error(error)
        }
      }
      // Give React a moment to commit, then pin every animation to the new time.
      await painted()
      await painted()
      syncAnimations()
      await painted()
    },
  }
}

/** Adds the on-screen pointer and the caption pill. They sit above the page and ignore the mouse. */
function installProps() {
  const cursor = document.createElement('div')
  cursor.innerHTML =
    '<svg width="34" height="34" viewBox="0 0 24 24"><path d="M5 3l14 8.5-6.2 1.4L16 20l-3 1.4-3.2-7.1L5 18z" fill="#14080E" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>'
  Object.assign(cursor.style, {
    position: 'fixed',
    left: '0',
    top: '0',
    zIndex: '99999',
    pointerEvents: 'none',
    transformOrigin: '5px 3px',
    willChange: 'transform',
  })
  const caption = document.createElement('div')
  Object.assign(caption.style, {
    position: 'fixed',
    zIndex: '99998',
    pointerEvents: 'none',
    padding: '20px 38px',
    borderRadius: '999px',
    background: '#14080E',
    color: '#FFE9E5',
    font: "600 36px 'Instrument Sans Variable', system-ui, sans-serif",
    whiteSpace: 'nowrap',
    boxShadow: '0 18px 50px -18px rgba(0,0,0,.55)',
    opacity: '0',
  })
  document.body.append(caption, cursor)
  window.__props = {
    cursor(x, y, pressed) {
      cursor.style.transform = `translate(${x - 5}px, ${y - 3}px) scale(${pressed ? 0.82 : 1})`
    },
    /** `where` is two letters: t or b for top or bottom, then l, c or r for left, centre or right. */
    caption(text, opacity, where) {
      if (caption.textContent !== text) caption.textContent = text
      const [vertical, horizontal] = where
      Object.assign(caption.style, {
        top: vertical === 't' ? '112px' : 'auto',
        bottom: vertical === 'b' ? '56px' : 'auto',
        left: horizontal === 'l' ? '64px' : horizontal === 'c' ? '50%' : 'auto',
        right: horizontal === 'r' ? '64px' : 'auto',
        opacity: String(opacity),
        transform: `translate(${horizontal === 'c' ? '-50%' : '0'}, ${(1 - opacity) * (vertical === 't' ? -24 : 24)}px)`,
      })
    },
  }
}

/* ---------- Helpers ---------- */

const clamp01 = (x) => Math.min(1, Math.max(0, x))
const ease = (x) => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}
const lerp = (a, b, t) => a + (b - a) * t
/** 0 before `from`, 1 after `to`, eased between, for a frame number. */
const ramp = (frame, from, to) => ease((frame - from) / (to - from))

function run(command, args, input) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, { stdio: [input ? 'pipe' : 'ignore', 'ignore', 'pipe'] })
    let log = ''
    child.stderr.on('data', (chunk) => (log = (log + chunk).slice(-2000)))
    child.on('error', fail)
    child.on('close', (code) => (code === 0 ? done() : fail(new Error(`${command} exited with ${code}\n${log}`))))
    if (input) input(child.stdin).catch(fail)
  })
}

const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL,
  args: (process.env.CHROMIUM_ARGS ?? '').split(' ').filter(Boolean),
})
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 })
page.on('pageerror', (error) => console.log('page error:', error.message))
await page.addInitScript(installClock)
await page.goto(url, { waitUntil: 'networkidle' })
await page.evaluate(installProps)
// Headings re-wrap when the web fonts arrive, so wait for them before measuring where sections are.
await page.evaluate(async () => {
  await Promise.all([
    document.fonts.load("900 80px 'Anybody Variable'"),
    document.fonts.load("400 20px 'Instrument Sans Variable'"),
  ])
  await document.fonts.ready
})

const pointer = { x: WIDTH / 2, y: HEIGHT * 0.6, pressed: false }
let scrollY = 0

const step = () => page.evaluate((ms) => window.__clock.step(ms), FRAME_MS)
const docTop = (selector) =>
  page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + window.scrollY, selector)
const box = (selector, index = 0) =>
  page.evaluate(
    ([s, i]) => {
      const r = document.querySelectorAll(s)[i].getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }
    },
    [selector, index],
  )
const pageHeight = () => page.evaluate(() => document.documentElement.scrollHeight)

async function scrollTo(y) {
  scrollY = y
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
}
async function moveTo(x, y) {
  pointer.x = x
  pointer.y = y
  await page.mouse.move(x, y)
  await page.evaluate(([px, py, down]) => window.__props.cursor(px, py, down), [x, y, pointer.pressed])
}
async function press(down) {
  pointer.pressed = down
  if (down) await page.mouse.down()
  else await page.mouse.up()
  await page.evaluate(([px, py, isDown]) => window.__props.cursor(px, py, isDown), [pointer.x, pointer.y, down])
}
/** Shows the pointer clicking without sending a real click. */
async function mime(down) {
  pointer.pressed = down
  await page.evaluate(([px, py, isDown]) => window.__props.cursor(px, py, isDown), [pointer.x, pointer.y, down])
}
const caption = (text, opacity, where = 'bl') =>
  page.evaluate(([t, o, w]) => window.__props.caption(t, o, w), [text, opacity, where])

/** Moves a value from where it was when the segment began to `to`, between two frames. */
function glide(from, to, frame, start, end) {
  return lerp(from, to, ramp(frame, start, end))
}

/* ---------- The tour ---------- */

for (let i = 0; i < 4; i++) await step()

const tops = {
  statement: await docTop('main > section:nth-of-type(2)'),
  keys: await docTop('#try'),
  typed: await docTop('#try [aria-live]'),
  inside: await docTop('#inside'),
  glows: await docTop('#glows'),
  power: await docTop('#power'),
  battery: await docTop('#battery'),
  build: await docTop('#build'),
  end: (await pageHeight()) - HEIGHT,
}

/**
 * Each segment says how many frames it lasts, the caption shown over it and which corner it sits in, where the
 * page is scrolled when it starts, and what happens on each frame. `memo` is a
 * scratch object for values measured part-way through.
 */
const segments = [
  {
    name: 'statement',
    captionAt: 'br',
    frames: 150,
    caption: 'Words that light up as you scroll',
    start: tops.statement - HEIGHT,
    async frame(f, memo) {
      // Rises out of the screen the film just dived into, then keeps going.
      await scrollTo(glide(tops.statement - HEIGHT, tops.statement + 190, f, 0, 150))
      await moveTo(glide(memo.x0, 1500, f, 0, 140), glide(memo.y0, 700, f, 0, 140))
    },
  },
  {
    name: 'header',
    captionAt: 'tr',
    frames: 130,
    caption: 'A header that changes shape',
    start: tops.statement + 190,
    async frame(f, memo) {
      await scrollTo(glide(tops.statement + 190, tops.keys - 150, f, 0, 50))
      if (f <= 40) await moveTo(glide(memo.x0, 900, f, 0, 40), glide(memo.y0, 44, f, 0, 40))
      // Hovering opens the capsule; then the pointer runs along the links.
      if (f === 64)
        memo.links = await page.evaluate(() =>
          [...document.querySelectorAll('header nav a')].map((a) => {
            const r = a.getBoundingClientRect()
            return r.x + r.width / 2
          }),
        )
      if (f >= 64 && f <= 102 && memo.links?.length) {
        const first = memo.links[0]
        const last = memo.links[memo.links.length - 1]
        await moveTo(glide(900, first, f, 64, 72) + (f > 72 ? (last - first) * ramp(f, 72, 102) : 0), 44)
      }
      if (f > 104) await moveTo(glide(pointer.x, 1240, f, 104, 128), glide(44, 520, f, 104, 128))
    },
  },
  {
    name: 'keys',
    captionAt: 'tr',
    frames: 185,
    caption: 'A keyboard you can really type on',
    start: tops.keys - 150,
    async frame(f, memo) {
      await scrollTo(glide(tops.keys - 150, tops.typed - 190, f, 0, 30))
      if (f === 30) memo.board = await box('#try [role="group"]')
      if (f >= 30 && f <= 48)
        await moveTo(glide(memo.x0, memo.board.cx + 300, f, 30, 48), glide(memo.y0, memo.board.cy + 120, f, 30, 48))
      // A real click would type whichever key it landed on, so the click is mimed and focus is set directly.
      if (f === 50) await mime(true)
      if (f === 53) {
        await mime(false)
        await page.evaluate(() => document.querySelector('#try [role="group"]').focus())
      }
      // One key every nine frames, held for four.
      const word = ['KeyH', 'KeyE', 'KeyL', 'KeyL', 'KeyO', 'Space', 'KeyW', 'KeyO', 'KeyR', 'KeyL', 'KeyD']
      const at = f - 62
      if (at >= 0 && at % 9 === 0 && at / 9 < word.length) await page.keyboard.down(word[at / 9])
      if (at >= 4 && (at - 4) % 9 === 0 && (at - 4) / 9 < word.length) await page.keyboard.up(word[(at - 4) / 9])
      if (f === 176) await page.keyboard.press('Escape')
    },
  },
  {
    name: 'label',
    captionAt: 'bl',
    frames: 125,
    caption: 'A spec sheet that tips like a card in your hand',
    start: tops.typed - 190,
    async frame(f, memo) {
      await scrollTo(glide(tops.typed - 190, tops.inside - 40, f, 0, 34))
      if (f === 34) memo.card = await box('#inside table')
      if (f >= 34 && memo.card) {
        // A slow loop over the label so it tips one way, then the other.
        const turn = ((f - 34) / 88) * Math.PI * 2
        const reach = ramp(f, 34, 52) * (1 - ramp(f, 112, 124))
        await moveTo(
          lerp(memo.x0, memo.card.cx + Math.cos(turn) * memo.card.w * 0.42, reach),
          lerp(memo.y0, memo.card.cy + Math.sin(turn) * memo.card.h * 0.4, reach),
        )
      }
    },
  },
  {
    name: 'glows',
    captionAt: 'br',
    frames: 235,
    caption: 'Drag to spin it. Pick a glow and the whole site follows',
    start: tops.inside - 40,
    async frame(f, memo) {
      await scrollTo(glide(tops.inside - 40, tops.glows + 70, f, 0, 36))
      if (f === 36) {
        memo.stage = await box('#glows [role="slider"]')
        memo.swatches = await page.evaluate(() =>
          [...document.querySelectorAll('#glows label')].map((l) => {
            const r = l.getBoundingClientRect()
            return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
          }),
        )
      }
      if (!memo.stage) return
      const { cx, cy } = memo.stage
      if (f > 36 && f <= 52) await moveTo(glide(memo.x0, cx - 230, f, 36, 52), glide(memo.y0, cy + 40, f, 36, 52))
      if (f === 54) await press(true)
      if (f > 54 && f < 104) await moveTo(glide(cx - 230, cx + 260, f, 54, 104), cy + 40)
      if (f === 104) await press(false)
      // Lagoon, Candy, then back to Sunrise.
      const picks = [
        [1, 112, 126],
        [3, 150, 164],
        [0, 190, 204],
      ]
      for (const [index, from, to] of picks) {
        const swatch = memo.swatches[index]
        if (f === from) memo.leave = { ...pointer }
        if (f > from && f <= to)
          await moveTo(glide(memo.leave.x, swatch.x, f, from, to), glide(memo.leave.y, swatch.y, f, from, to))
        if (f === to + 2) await press(true)
        if (f === to + 5) await press(false)
      }
    },
  },
  {
    name: 'race',
    captionAt: 'tr',
    frames: 170,
    caption: 'Benchmarks you can race, and race again',
    start: tops.glows + 70,
    async frame(f, memo) {
      await scrollTo(glide(tops.glows + 70, tops.power - 30, f, 0, 30))
      if (f === 96) memo.button = await box('#power button')
      if (f >= 96 && f <= 114)
        await moveTo(glide(memo.x0, memo.button.cx, f, 96, 114), glide(memo.y0, memo.button.cy, f, 96, 114))
      if (f === 117) await press(true)
      if (f === 120) await press(false)
    },
  },
  {
    name: 'battery',
    captionAt: 'tr',
    frames: 200,
    caption: 'Drag the day from sunrise to night',
    start: tops.power - 30,
    async frame(f, memo) {
      await scrollTo(glide(tops.power - 30, tops.battery + 40, f, 0, 34))
      if (f === 34) memo.slider = await box('#day')
      if (!memo.slider) return
      const { x, w, cy } = memo.slider
      // The thumb travels a little inside the track's ends.
      const left = x + 12
      const right = x + w - 12
      if (f > 34 && f <= 50) await moveTo(glide(memo.x0, left, f, 34, 50), glide(memo.y0, cy, f, 34, 50))
      if (f === 52) await press(true)
      if (f > 52 && f < 176) await moveTo(glide(left, right, f, 52, 176), cy)
      if (f === 178) await press(false)
    },
  },
  {
    name: 'build',
    captionAt: 'bl',
    frames: 150,
    caption: 'Build one and watch the price count',
    start: tops.battery + 40,
    async frame(f, memo) {
      await scrollTo(glide(tops.battery + 40, tops.build - 20, f, 0, 34))
      if (f === 34) {
        memo.memory = await box('#build input[name="memory"][value="32"] + span')
        memo.storage = await box('#build input[name="storage"][value="2000"] + span')
        memo.order = await box('#build button[type="submit"]')
      }
      const stops = [
        ['memory', 36, 52],
        ['storage', 70, 86],
        ['order', 108, 126],
      ]
      for (const [key, from, to] of stops) {
        if (f === from) memo.leave = { ...pointer }
        if (f > from && f <= to)
          await moveTo(glide(memo.leave.x, memo[key].cx, f, from, to), glide(memo.leave.y, memo[key].cy, f, from, to))
        if (f === to + 2) await press(true)
        if (f === to + 5) await press(false)
      }
    },
  },
  {
    name: 'footer',
    captionAt: 'tl',
    frames: 120,
    caption: 'A logo that leans into your cursor',
    start: tops.build - 20,
    async frame(f, memo) {
      await scrollTo(glide(tops.build - 20, tops.end, f, 0, 36))
      const y = HEIGHT - 190
      if (f <= 40) await moveTo(glide(memo.x0, 360, f, 16, 40), glide(memo.y0, y, f, 16, 40))
      else if (f <= 82) await moveTo(glide(360, 1560, f, 40, 82), y)
      else await moveTo(glide(1560, 700, f, 82, 118), y)
    },
  },
  {
    name: 'pointer',
    captionAt: 'bc',
    frames: 100,
    caption: 'Even the laptop watches your cursor',
    start: 0,
    // A cut back to the top of the page, so the capsule and laptop get a moment to settle first.
    warmup: 45,
    async frame(f, memo) {
      if (f === 0) await scrollTo(0)
      const turn = (f / 100) * Math.PI * 2
      const reach = ramp(f, 0, 16)
      await moveTo(
        lerp(memo.x0, 960 + Math.cos(turn - 2.4) * 760, reach),
        lerp(memo.y0, 520 + Math.sin(turn - 2.4) * 330, reach),
      )
    },
  },
]

const FADE = 9
const first = only ? segments.findIndex((segment) => only.includes(segment.name)) : 0
const last = only ? segments.findLastIndex((segment) => only.includes(segment.name)) : segments.length - 1

// Start where the first wanted segment starts, and let the page settle there.
await scrollTo(segments[first].start)
await moveTo(pointer.x, pointer.y)
for (let i = 0; i < 70; i++) await step()

for (let index = first; index <= last; index++) {
  const segment = segments[index]
  const file = join(workDir, `tour-${segment.name}.mp4`)
  const memo = { x0: pointer.x, y0: pointer.y }
  const started = Date.now()

  if (segment.warmup) {
    await segment.frame(0, memo)
    await caption('', 0, segment.captionAt)
    for (let i = 0; i < segment.warmup; i++) await step()
  }

  const film = async (stdin) => {
    for (let f = 0; f < segment.frames; f++) {
      await segment.frame(f, memo)
      const shown = Math.min(ramp(f, 4, 4 + FADE), 1 - ramp(f, segment.frames - FADE - 2, segment.frames - 2))
      await caption(segment.caption, shown, segment.captionAt)
      await step()
      if (previewEvery && f % previewEvery === 0) {
        await page.screenshot({
          type: 'jpeg',
          quality: 80,
          path: join(workDir, `preview-${segment.name}-${String(f).padStart(3, '0')}.jpg`),
        })
      }
      if (!stdin) continue
      const jpeg = await page.screenshot({ type: 'jpeg', quality: 92 })
      if (!stdin.write(jpeg)) await new Promise((drained) => stdin.once('drain', drained))
    }
    stdin?.end()
  }

  if (previewEvery || (only && !only.includes(segment.name))) {
    // Not being encoded, but later segments depend on the state it leaves behind.
    await film(null)
    continue
  }
  // Write to a temporary name and rename on success, so a stopped render never leaves a short file behind.
  const partial = join(workDir, `tour-${segment.name}.part.mp4`)
  await run(
    'ffmpeg',
    [
      '-y',
      '-f',
      'image2pipe',
      '-c:v',
      'mjpeg',
      '-framerate',
      String(FPS),
      '-i',
      '-',
      '-c:v',
      'libx264',
      '-crf',
      '18',
      '-preset',
      'veryfast',
      '-pix_fmt',
      'yuv420p',
      '-r',
      String(FPS),
      partial,
    ],
    film,
  )
  renameSync(partial, file)
  console.log(`${segment.name}: ${segment.frames} frames in ${Math.round((Date.now() - started) / 1000)} s`)
}
await browser.close()

// The join step reads this list to place the tour between the dive and the end card.
writeFileSync(join(workDir, 'tour.json'), JSON.stringify(segments.map((segment) => `tour-${segment.name}.mp4`)))
const missing = segments.filter((segment) => !existsSync(join(workDir, `tour-${segment.name}.mp4`)))
console.log(
  missing.length
    ? `Still to film: ${missing.map((segment) => segment.name).join(', ')}`
    : 'Tour filmed. Run scripts/render-film.mjs to join the film.',
)
