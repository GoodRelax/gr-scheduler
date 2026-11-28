// CR-723 spec-only fixture: the text of a GRS JSON document with five tasks and three resources, reading nothing from src/ but the startup template.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export type Loose = Record<string, unknown>

export const ALPHA = 1
export const BRAVO = 2
export const CHARLIE = 3
export const DELTA = 4
export const ECHO = 5
export const SATO = 2001
export const TANAKA = 2002
export const IDLE = 2003
export const GROUP = '5c000000-0000-4000-8000-000000007230'

// Why: the system cases scroll to a day clear of the palette so every figure is on the screen.
// Why: alpha zoomX 6 is dayWidthPx 3.75 x 6 (JDG-3292); the alpha scroll keys are the fixed scrollPosition (JDG-3705).
export const SCROLLED_CLEAR_OF_THE_PALETTE: Loose = {
  dayWidthPx: 22.5,
  scrollPosition: {
    type: 'fixed',
    leftEdgeDay: '2025-12-20',
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId: GROUP,
    topEdgeTaskGroupOffsetPercent: 0,
  },
}

const TASK_DAYS: readonly (readonly [number, string, string])[] = [
  [ALPHA, '2026-01-05', '2026-01-09'],
  [BRAVO, '2026-01-06', '2026-01-08'],
  [CHARLIE, '2026-01-12', '2026-01-14'],
  [DELTA, '2026-01-13', '2026-01-16'],
  [ECHO, '2026-01-15', '2026-01-17'],
]
const NAMES: Readonly<Record<number, string>> = { [ALPHA]: 'Alpha', [BRAVO]: 'Bravo', [CHARLIE]: 'Charlie', [DELTA]: 'Delta', [ECHO]: 'Echo' }

/** @purity semi-pure-mutable */
export function templateCopy(): Loose {
  return JSON.parse(readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')) as Loose
}

const THEME = { type: 'theme' }

// Why: Sato carries Alpha and Charlie, Tanaka Bravo and Delta, Echo nobody, and Idle carries no task; the beta GRS JSON
// (CR-851) leaves an absent value out (JDG-3309) and each task names its task group in grs.taskGroupId.
/** @purity semi-pure-mutable */
export function scheduleFixture(): Loose {
  const scheduleData = templateCopy()['scheduleData'] as Loose
  const tasks = TASK_DAYS.map(([uid, from, to], at) => ({
    uid,
    name: NAMES[uid],
    start: `${from}T00:00:00`,
    finish: `${to}T00:00:00`,
    milestone: false,
    percentComplete: 0,
    siblingIndex: at,
    grs: {
      style: { taskShape: 'rectangle', fill: { color: THEME, opacityPercent: 100 }, stroke: { color: THEME, opacityPercent: 100, widthPx: 1 } },
      taskGroupId: GROUP,
    },
  }))
  const pairs: readonly (readonly [number, number])[] = [
    [ALPHA, SATO],
    [BRAVO, TANAKA],
    [CHARLIE, SATO],
    [DELTA, TANAKA],
  ]
  return {
    ...scheduleData,
    highestIssuedUid: 3000,
    project: { ...(scheduleData['project'] as Loose), statusDate: '2026-01-20T17:00:00' },
    tasks,
    resources: [SATO, TANAKA, IDLE].map((uid) => ({
      uid,
      name: uid === SATO ? 'Sato Hanako' : uid === TANAKA ? 'Tanaka Jiro' : 'Idle Ken',
      type: 1,
      isCostResource: false,
    })),
    assignments: pairs.map(([taskUid, resourceUid], at) => ({ uid: 2101 + at, taskUid, resourceUid })),
    taskGroups: [{ id: GROUP, name: 'Row', siblingIndex: 0, style: { color: THEME } }],
  }
}

/** @purity semi-pure-mutable */
export function documentText(settingsPart: Loose = {}, scheduleData: unknown = scheduleFixture()): string {
  const base = templateCopy()
  const settings = base['documentSettings'] as Loose
  return JSON.stringify({ ...base, scheduleData, documentSettings: { ...settings, ...settingsPart } })
}
