/**
 * Renders the launch film to an MP4, one frame at a time.
 *
 *   npm i -D playwright && npx playwright install chromium   (once)
 *   npm run build && npm run preview                         (in another terminal)
 *   node scripts/render-film.mjs [url] [output.mp4]
 *
 * Needs ffmpeg on the PATH. The film page (`?film`) exposes window.__film.seek(frame),
 * which draws exactly that frame, so the result is identical on any machine however
 * slow it renders. Each scene is encoded to its own file and the files are joined
 * without re-encoding, so a single scene can be re-rendered on its own:
 *
 *   SCENES=swarm,glows node scripts/render-film.mjs
 *   SCENES=none node scripts/render-film.mjs          (render nothing, just join what is there)
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')

const url = process.argv[2] ?? 'http://localhost:4173/'
const output = resolve(process.argv[3] ?? 'tonic-14-launch.mp4')
const workDir = resolve(process.env.FILM_WORK_DIR ?? '.film')
const only = process.env.SCENES?.split(',')
mkdirSync(workDir, { recursive: true })

function run(command, args, input) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, { stdio: [input ? 'pipe' : 'ignore', 'ignore', 'pipe'] })
    let log = ''
    child.stderr.on('data', (chunk) => (log = (log + chunk).slice(-2000)))
    child.on('error', fail)
    child.on('close', (code) => (code === 0 ? done() : fail(new Error(`${command} exited with ${code}\n${log}`))))
    if (input) input(child.stdin)
  })
}

const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL,
  args: (process.env.CHROMIUM_ARGS ?? '').split(' ').filter(Boolean),
})
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
await page.goto(new URL('?film', url).href, { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__film)
const film = await page.evaluate(() => ({ fps: window.__film.fps, scenes: window.__film.scenes }))

for (const scene of film.scenes) {
  const file = join(workDir, `${scene.name}.mp4`)
  if (only ? !only.includes(scene.name) : existsSync(file)) continue
  const first = Math.round(scene.from * film.fps)
  const last = Math.round(scene.to * film.fps)
  const started = Date.now()
  // Write to a temporary name and rename on success, so a stopped render never leaves a short file behind.
  const partial = join(workDir, `${scene.name}.part.mp4`)
  await run(
    'ffmpeg',
    [
      '-y',
      '-f',
      'image2pipe',
      '-c:v',
      'mjpeg',
      '-framerate',
      String(film.fps),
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
      String(film.fps),
      partial,
    ],
    async (stdin) => {
      // The lighting and colours ease over a few frames, so warm up from just before the scene.
      for (let frame = Math.max(0, first - 12); frame < last; frame++) {
        await page.evaluate((f) => window.__film.seek(f), frame)
        if (frame < first) continue
        const jpeg = await page.screenshot({ type: 'jpeg', quality: 92 })
        if (!stdin.write(jpeg)) await new Promise((drained) => stdin.once('drain', drained))
      }
      stdin.end()
    },
  )
  renameSync(partial, file)
  console.log(`${scene.name}: ${last - first} frames in ${Math.round((Date.now() - started) / 1000)} s`)
}
await browser.close()

const missing = film.scenes.filter((scene) => !existsSync(join(workDir, `${scene.name}.mp4`)))
if (missing.length) {
  console.log(`Waiting on: ${missing.map((scene) => scene.name).join(', ')}`)
} else {
  // If the site tour has been filmed (scripts/film-tour.mjs), it goes between the dive and the end card.
  const tourList = join(workDir, 'tour.json')
  const tour = existsSync(tourList)
    ? JSON.parse(readFileSync(tourList, 'utf8')).filter((file) => existsSync(join(workDir, file)))
    : []
  const files = film.scenes.flatMap((scene) => (scene.name === 'end' ? [...tour, 'end.mp4'] : [`${scene.name}.mp4`]))
  const list = join(workDir, 'scenes.txt')
  writeFileSync(list, files.map((file) => `file '${join(workDir, file)}'`).join('\n'))
  await run('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', output])
  console.log(`Wrote ${output}`)
}
