// Reads the cursor the screen really shows while real OS mouse input drags in GRS (study 86).
// Windows: node studies/86-bug-rootcause-drag-cursor/cursor-probe.mjs msedge   (moves the real mouse for about a minute)
// Linux (cloud): put x11-cursor-shim.py on PATH as powershell.exe, then
//   PROBE_EXE=<chromium> xvfb-run -a -s "-screen 0 1600x1000x24" node <this file> chromium
// Run from the repo root on the owner's Windows PC:  node <this file> [msedge|chrome]
// It moves the real mouse for about one minute. Read-only for the repo: it opens dist/index.html and undoes its drags.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'

const CHANNEL = process.argv[2] ?? 'msedge'
const CS = `
using System; using System.Runtime.InteropServices;
public static class P {
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
  [StructLayout(LayoutKind.Sequential)] public struct CURSORINFO { public int cbSize; public int flags; public IntPtr hCursor; public POINT pt; }
  [DllImport("user32.dll")] public static extern bool GetCursorInfo(ref CURSORINFO ci);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint f, UIntPtr e);
  [DllImport("user32.dll")] public static extern IntPtr LoadCursor(IntPtr h, int id);
  public static string Cur() { var c = new CURSORINFO(); c.cbSize = Marshal.SizeOf(c); GetCursorInfo(ref c); return c.hCursor.ToString(); }
  public static void Move(int x, int y) { int w = GetSystemMetrics(0), h = GetSystemMetrics(1); mouse_event(0x8001, x * 65535 / (w - 1), y * 65535 / (h - 1), 0, UIntPtr.Zero); }
}`
const PS_BOOT = `Add-Type -TypeDefinition @'\n${CS}\n'@\n[P]::SetProcessDPIAware() | Out-Null\n` +
  `while ($true) { $l = [Console]::In.ReadLine(); if ($l -eq $null) { break }; $a = $l.Split(' ');` +
  ` switch ($a[0]) { 'cur' { [Console]::Out.WriteLine([P]::Cur()) } 'move' { [P]::Move([int]$a[1], [int]$a[2]); [Console]::Out.WriteLine('ok') }` +
  ` 'down' { [P]::mouse_event(2,0,0,0,[UIntPtr]::Zero); [Console]::Out.WriteLine('ok') } 'up' { [P]::mouse_event(4,0,0,0,[UIntPtr]::Zero); [Console]::Out.WriteLine('ok') }` +
  ` 'ctrldown' { [P]::keybd_event(0x11,0,0,[UIntPtr]::Zero); [Console]::Out.WriteLine('ok') } 'ctrlup' { [P]::keybd_event(0x11,0,2,[UIntPtr]::Zero); [Console]::Out.WriteLine('ok') }` +
  ` 'arrow' { [Console]::Out.WriteLine([P]::LoadCursor([IntPtr]::Zero, 32512).ToString()) } 'metrics' { [Console]::Out.WriteLine(([P]::GetSystemMetrics(0)).ToString() + ' ' + ([P]::GetSystemMetrics(1)).ToString()) } } }\n`
const ps = spawn('powershell.exe', ['-NoProfile', '-NoLogo', '-Command', '-'], { stdio: ['pipe', 'pipe', 'inherit'] })
const lines = createInterface({ input: ps.stdout })
const waiting = []
lines.on('line', (l) => { const w = waiting.shift(); if (w) w(l.trim()) })
ps.stdin.write(PS_BOOT)
const cmd = (c) => new Promise((ok) => { waiting.push(ok); ps.stdin.write(c + '\n') })
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))

const ARROW = await cmd('arrow')
console.log('metrics(physical px):', await cmd('metrics'), ' IDC_ARROW handle:', ARROW)
const browser = await chromium.launch({ ...(process.env.PROBE_EXE ? { executablePath: process.env.PROBE_EXE } : { channel: CHANNEL }), headless: false, args: ['--window-position=40,40', '--window-size=1400,900'] })
console.log('browser:', CHANNEL, browser.version())
const page = await browser.newPage({ viewport: null })
await page.bringToFront()
let dpr = 1, off = { x: 0, y: 0 }
const toScreen = (cx, cy) => [Math.round((cx + off.x) * dpr), Math.round((cy + off.y) * dpr)]
async function calibrateOffset() {
  dpr = await page.evaluate(() => window.devicePixelRatio)
  await page.evaluate(() => { window.__last = null; addEventListener('pointermove', (e) => { window.__last = { x: e.clientX, y: e.clientY, sx: e.screenX, sy: e.screenY } }, true) })
  const est = await page.evaluate(() => ({ x: screenX + (outerWidth - innerWidth) / 2, y: screenY + (outerHeight - innerHeight) - (outerWidth - innerWidth) / 2 }))
  off = est
  const [px, py] = toScreen(300, 300); await cmd(`move ${px - 3} ${py}`); await cmd(`move ${px} ${py}`); await sleep(150)
  const last = await page.evaluate(() => window.__last)
  if (last) off = { x: off.x + (300 - last.x), y: off.y + (300 - last.y) }
  console.log('dpr', dpr, 'offset', off, 'first probe saw', last)
}
const names = {}
const shown = async () => { const h = await cmd('cur'); return names[h] ?? (h === ARROW ? 'ARROW' : 'handle ' + h) }
const realMove = async (cx, cy) => { const [x, y] = toScreen(cx, cy); await cmd(`move ${x} ${y}`) }

// 1. Calibrate the handles this browser uses for each cursor.
await page.setContent(['default', 'grab', 'grabbing', 'pointer', 'move', 'copy'].map((s, i) => `<div style="position:absolute;left:${i * 120}px;top:0;width:120px;height:200px;cursor:${s};border:1px solid #ccc">${s}</div>`).join(''))
await calibrateOffset()
for (const [i, s] of ['default', 'grab', 'grabbing', 'pointer', 'move', 'copy'].entries()) {
  await realMove(i * 120 + 50, 100); await realMove(i * 120 + 60, 100); await sleep(200)
  const h = await cmd('cur'); names[h] = names[h] ?? s; console.log('calibrate', s.padEnd(9), h)
}

// 1b. Bare browser check: <html> captures the pointer and holds cursor:grabbing; does Windows show it over a child that says cursor:pointer?
await page.setContent(`<div id=a style="position:absolute;left:0;top:0;width:400px;height:300px;cursor:pointer;background:#eef">pointer</div><div style="position:absolute;left:400px;top:0;width:400px;height:300px;background:#efe">plain</div>
<script>document.addEventListener('pointerdown', e => { document.documentElement.setPointerCapture(e.pointerId); document.documentElement.style.cursor = 'grabbing'; e.preventDefault() }); document.addEventListener('pointerup', () => { document.documentElement.style.cursor = '' })</script>`)
await sleep(300)
for (const [label, fn] of [['hover plain', () => realMove(600, 150)], ['down on plain (html captures)', () => cmd('down')], ['move on plain, held', () => realMove(620, 160)], ['move onto pointer div, held', () => realMove(200, 150)], ['still 1s, held', () => sleep(1000)], ['up', () => cmd('up')]]) { await fn(); await sleep(200); console.log('bare  ', label.padEnd(32), await shown()) }

// 2. GRS itself.
await page.goto(pathToFileURL(resolve('dist/index.html')).href)
await sleep(3500)
await calibrateOffset()
const styles = () => page.evaluate(() => { const c = document.querySelector('[data-role="Schedule Canvas"]'); return `html=${(document.documentElement.style.cursor || '-').slice(0, 14)} canvas=${(c?.style.cursor || '-').slice(0, 14)}` })
const t0 = Date.now()
const underAt = () => page.evaluate(() => { const p = window.__last; if (!p) return '?'; const e = document.elementFromPoint(p.x, p.y); return e ? `${e.tagName.toLowerCase()}[${e.getAttribute('data-figure') ?? e.getAttribute('data-role') ?? ''}]:${getComputedStyle(e).cursor.slice(0, 12)}` : 'none' })
const log = async (label, wait = 150) => { await sleep(wait); console.log(String(Date.now() - t0).padStart(6), label.padEnd(24), (await shown()).padEnd(12), await styles(), ' under=', await underAt()) }
const findTarget = () => page.evaluate(() => {
  const plans = [...document.querySelectorAll('[data-figure$="-plan"]')].map((e) => ({ e, r: e.getBoundingClientRect(), id: e.getAttribute('data-figure') }))
    .filter((o) => o.r.width > 120 && o.r.height > 8 && o.r.y > 120 && o.r.bottom < innerHeight - 120)
  for (const o of plans) {
    const y = o.r.y + o.r.height / 2
    const lo = Math.max(o.r.x + 40, 300), hi = Math.min(o.r.right - 40, innerWidth - 360)
    for (let x = (lo + hi) / 2, k = 0; x >= lo && x <= hi; k += 1, x = (lo + hi) / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 12) {
      const top = document.elementFromPoint(x, y)
      if (top === o.e || o.e.contains(top)) return { x, y, id: o.id }
    }
  }
  return null
})
const findBg = () => page.evaluate(() => {
  for (let y = innerHeight - 120; y > 150; y -= 20) for (let x = 500; x < innerWidth - 400; x += 40) {
    const t = document.elementFromPoint(x, y)
    if (t && (t.getAttribute('data-figure') ?? '').endsWith('-band')) return { x, y }
  }
  return null
})
async function run(title, find, ctrl) {
  const at = await find()
  console.log('target', at)
  if (at === null) { console.log('== ' + title + ': no target found'); return }
  console.log('== ' + title)
  await realMove(at.x - 5, at.y); await realMove(at.x, at.y); await log('hover')
  if (ctrl) await cmd('ctrldown')
  await cmd('down'); await log('down')
  for (let i = 1; i <= 12; i++) { await realMove(at.x - (ctrl ? i * 10 : -i * 10), at.y + (i > 6 ? 30 : 0)); await log(`move ${i * 10}px`, 40) }
  await log('held still 1.5s', 1500)
  await cmd('up'); if (ctrl) await cmd('ctrlup'); await log('up')
  if (!ctrl) { await page.keyboard.press('Control+z'); await sleep(400) }
}
await run('task body drag', findTarget, false)
await run('Ctrl drag pan on background', findBg, true)
// 3. The same two drags with a trial rule: every element takes the shape written on <html> while it holds one.
await page.addStyleTag({ content: 'html[style*="cursor"] *{cursor:inherit !important}' })
console.log('-- trial rule on: html[style*=cursor] * { cursor: inherit !important }')
await run('task body drag + trial rule', findTarget, false)
await run('Ctrl drag pan + trial rule', findBg, true)
await browser.close()
ps.stdin.end()
