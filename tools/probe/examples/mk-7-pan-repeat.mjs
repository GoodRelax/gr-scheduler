// Repeats the MK-7 pan of tests/nfr/nfr-002-003-frame-time-is-the-interval.test.ts on one
// or more builds, alternating between them, and prints the spread (DFC-4070).
// Run from the repository root:
//   node tools/probe/examples/mk-7-pan-repeat.mjs                                  (dist/index.html, 5 runs)
//   node tools/probe/examples/mk-7-pan-repeat.mjs --build old.html --build new.html --runs 10
//   node tools/probe/examples/mk-7-pan-repeat.mjs --drive burst                    (the drive before DFC-4070)
// Prints one JSON line per run, then one JSON summary per build and drive; fpsBelowFloor
// counts the runs under fpsFloor, the pan's floor of table T-741 row TG-2.
// Exit 0 = measured, 1 = could not be measured, 2 = bad arguments.
//
// NOT COPIED: FRAME_PROBE, PAN_PROBE and PAN_STEPS are read at run time out of the test
// file, as tools/probe/examples/lm-19-frame-time-baseline.mjs reads FRAME_PROBE, so the
// frames are recorded with the test's own code. The walk below mirrors the test's
// driveFramePacedPan (the same points, one awaited move per frame, back to the press
// point before the release); the arithmetic mirrors its summarize.
//
// `--drive burst` replays the drive the test used before DFC-4070 (warm-up, MK-1, MK-2,
// then 150 bursts of 24 moves), only so the two spreads can be put side by side.

import { chromium } from 'playwright'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../..')
const NFR_TEST = path.join(ROOT, 'tests', 'nfr', 'nfr-002-003-frame-time-is-the-interval.test.ts')
const SPEC = path.join(ROOT, 'docs', 'spec')
const DRAWN_SVG = '[data-role="Schedule Canvas"] svg'

function fail(code, reason) {
  process.stdout.write(JSON.stringify({ ok: false, reason }) + '\n')
  process.exit(code)
}

const args = { build: [], runs: 5, drive: 'paced', channel: 'msedge', width: 1920, height: 1080 }
const argv = process.argv.slice(2)
for (let i = 0; i < argv.length; i += 2) {
  const key = argv[i].replace(/^--/, '')
  const raw = argv[i + 1]
  if (!(key in args)) fail(2, `unknown argument ${argv[i]}`)
  if (raw === undefined) fail(2, `argument ${argv[i]} needs a value`)
  if (key === 'build') args.build.push(path.resolve(raw))
  else if (typeof args[key] === 'number') {
    args[key] = Number(raw)
    if (!(Number.isInteger(args[key]) && args[key] > 0)) fail(2, `argument ${argv[i]} must be a positive integer`)
  } else args[key] = raw
}
if (args.build.length === 0) args.build.push(path.join(ROOT, 'dist', 'index.html'))
if (!['paced', 'burst'].includes(args.drive)) fail(2, `--drive is paced or burst, not ${args.drive}`)
for (const one of args.build) if (!existsSync(one)) fail(2, `no build at ${one}`)

const source = readFileSync(NFR_TEST, 'utf8')
const constant = (name) => {
  const found = new RegExp(`const ${name} = \`([\\s\\S]*?)\``).exec(source)
  if (found === null) fail(1, `${name} is not in ${NFR_TEST}`)
  return found[1]
}
const FRAME_PROBE = constant('FRAME_PROBE')
const PAN_PROBE = constant('PAN_PROBE').replace('${JSON.stringify(DRAWN_SVG)}', JSON.stringify(DRAWN_SVG))
const PAN_STEPS = Number(/const PAN_STEPS = (\d+)/.exec(source)?.[1] ?? NaN)
if (!Number.isInteger(PAN_STEPS)) fail(1, `PAN_STEPS is not in ${NFR_TEST}`)

// The pan's floor is read out of table T-741 row TG-2 (CR-912: 55 for MK-7, 60 elsewhere),
// the second "per second N frames" of the value, after `MK-7`, as the test reads it.
const tg2 = readdirSync(SPEC).filter((one) => one.endsWith('.md'))
  .flatMap((one) => readFileSync(path.join(SPEC, one), 'utf8').split('\n'))
  .find((line) => line.startsWith('| TG-2 |'))
const floors = [...(tg2 ?? '').matchAll(/\u6bce\u79d2 (\d+) \u30d5\u30ec\u30fc\u30e0/g)]
if (floors.length !== 2 || !(floors[0].index < tg2.indexOf('`MK-7`') && tg2.indexOf('`MK-7`') < floors[1].index)) {
  fail(1, `table T-741 row TG-2 no longer states a floor and then the MK-7 pan's floor: ${tg2}`)
}
const PAN_FLOOR = Number(floors[1][1])

const CTRL = 2
const PER_BURST = 24
const send = (cdp, one) => cdp.send('Input.dispatchMouseEvent', one)
const burst = (cdp, events) => Promise.all(events.map((one) => send(cdp, one)))
const percentile = (values, fraction) => {
  if (values.length === 0) return NaN
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.max(1, Math.ceil(fraction * sorted.length)) - 1]
}
const round2 = (value) => Math.round(value * 100) / 100

async function measureOnce(browser, build) {
  const context = await browser.newContext({ viewport: { width: args.width, height: args.height } })
  try {
    const page = await context.newPage()
    await page.addInitScript(PAN_PROBE)
    await page.addInitScript(FRAME_PROBE)
    await page.goto(pathToFileURL(build).href)
    await page.waitForSelector(DRAWN_SVG)
    await page.waitForTimeout(2000)
    const c = await page.evaluate((s) => {
      const box = document.querySelector(s).getBoundingClientRect()
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, w: box.width, h: box.height }
    }, DRAWN_SVG)
    const cdp = await context.newCDPSession(page)
    const mark = (name, edge) => page.evaluate(([n, e]) => window.__grsFrameProbe.mark(n, e), [name, edge])
    const pointAt = (step) => ({
      type: 'mouseMoved', x: c.x + Math.sin(step / 7) * (c.w / 5), y: c.y + Math.cos(step / 14) * (c.h / 5),
      button: 'left', buttons: 1, modifiers: CTRL,
    })

    // Warm-up, thrown away, as in the test.
    for (let i = 0; i < 8; i += 1) {
      await burst(cdp, [
        { type: 'mouseMoved', x: c.x, y: c.y },
        { type: 'mouseWheel', x: c.x, y: c.y, deltaX: 0, deltaY: 60 },
      ])
    }
    await page.waitForTimeout(500)
    if (args.drive === 'burst') {
      for (let r = 0; r < 26; r += 1) {
        await burst(cdp, Array.from({ length: PER_BURST }, (_u, s) => ({
          type: 'mouseWheel', x: c.x, y: c.y, deltaX: 0, deltaY: (r + s) % 12 < 6 ? 90 : -90 })))
      }
      await page.waitForTimeout(500)
      for (let r = 0; r < 26; r += 1) {
        await burst(cdp, Array.from({ length: PER_BURST }, (_u, s) => ({
          type: 'mouseWheel', x: c.x, y: c.y, deltaX: 0, deltaY: (r + s) % 8 < 4 ? 80 : -80, modifiers: CTRL })))
      }
      await page.waitForTimeout(500)
    }

    await send(cdp, { type: 'mouseMoved', x: c.x, y: c.y, modifiers: CTRL })
    await send(cdp, { type: 'mousePressed', x: c.x, y: c.y, button: 'left', buttons: 1, clickCount: 1, modifiers: CTRL })
    await page.evaluate(() => { window.__grsPanProbe.counting = true })
    await mark('pan', 'start')
    if (args.drive === 'paced') {
      for (let step = 0; step < PAN_STEPS; step += 1) await send(cdp, pointAt(step))
    } else {
      for (let r = 0; r < 150; r += 1) {
        await burst(cdp, Array.from({ length: PER_BURST }, (_u, s) => pointAt(r * PER_BURST + s)))
      }
    }
    await mark('pan', 'end')
    await page.evaluate(() => { window.__grsPanProbe.counting = false })
    await send(cdp, { type: 'mouseMoved', x: c.x, y: c.y, button: 'left', buttons: 1, modifiers: CTRL })
    await send(cdp, { type: 'mouseReleased', x: c.x, y: c.y, button: 'left', buttons: 0, clickCount: 1 })
    await page.waitForTimeout(300)

    const raw = await page.evaluate(() => ({
      samples: window.__grsFrameProbe.samples,
      marks: window.__grsFrameProbe.marks,
      drawn: window.__grsPanProbe.drawn,
    }))
    const start = raw.marks.find(([n, e]) => n === 'pan' && e === 'start')[2]
    const end = raw.marks.find(([n, e]) => n === 'pan' && e === 'end')[2]
    const byStamp = new Map()
    for (const [stamp, enter, leave] of raw.samples) {
      const held = byStamp.get(stamp)
      if (held === undefined) byStamp.set(stamp, { stamp, enter, inside: leave - enter })
      else held.inside += leave - enter
    }
    const mine = [...byStamp.values()].sort((a, b) => a.enter - b.enter).filter((f) => f.enter >= start && f.enter <= end)
    const intervals = mine.slice(1).map((f, k) => f.stamp - mine[k].stamp)
    const span = mine.length > 1 ? mine.at(-1).stamp - mine[0].stamp : 0
    const drawnAt = new Map(raw.drawn)
    const drawn = mine.map((f) => drawnAt.get(f.stamp)).filter((n) => n !== undefined)
    return {
      frames: mine.length,
      fps: span > 0 ? round2(((mine.length - 1) * 1000) / span) : NaN,
      frameTimeP95: round2(percentile(intervals, 0.95)),
      insideMean: round2(mine.reduce((sum, f) => sum + f.inside, 0) / Math.max(1, mine.length)),
      drawnLeast: drawn.length === 0 ? NaN : Math.min(...drawn),
      drawnMedian: percentile(drawn, 0.5),
      drawnMost: drawn.length === 0 ? NaN : Math.max(...drawn),
      drawnTotal: drawn.reduce((sum, n) => sum + n, 0),
    }
  } finally {
    await context.close()
  }
}

let browser
try {
  browser = await chromium.launch({ channel: args.channel === 'chromium' ? undefined : args.channel })
} catch (cause) {
  fail(1, `the browser channel ${args.channel} could not be started: ${String(cause).split('\n')[0]}`)
}
const results = new Map(args.build.map((one) => [one, []]))
try {
  for (let run = 0; run < args.runs; run += 1) {
    for (const build of args.build) {
      const one = await measureOnce(browser, build)
      results.get(build).push(one)
      process.stdout.write(JSON.stringify({ run, build: path.relative(process.cwd(), build), drive: args.drive, ...one }) + '\n')
    }
  }
} catch (cause) {
  fail(1, String(cause))
} finally {
  await browser.close()
}
for (const [build, runs] of results) {
  const fps = runs.map((one) => one.fps).sort((a, b) => a - b)
  const totals = runs.map((one) => one.drawnTotal)
  process.stdout.write(JSON.stringify({
    ok: true,
    build: path.relative(process.cwd(), build),
    drive: args.drive,
    browserVersion: browser.version(),
    runs: runs.length,
    fps,
    fpsMedian: percentile(fps, 0.5),
    fpsSpread: round2(fps.at(-1) - fps[0]),
    fpsFloor: PAN_FLOOR,
    fpsBelowFloor: fps.filter((one) => one < PAN_FLOOR).length,
    drawnTotalLeast: Math.min(...totals),
    drawnTotalMost: Math.max(...totals),
  }) + '\n')
}
