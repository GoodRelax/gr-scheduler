// Contract test: table T-250 SD-3 -- the task-group-tree manuscript (T-328) against showModeWritesFor.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { ScheduleData, TaskGroup } from '../../src/entity/document-model/schedule/schedule-entities'
import { showModeWritesFor, type ShowModeEvent } from '../../src/use-case/edit-document/task-group-folding'
import { treeFunctions } from './guard-functions'
import { termHolds } from './guard-language'
import { specTable, unbroken } from './spec-table'
import { readStateMachineView } from './state-machine-manuscript'

type TreeState = NonNullable<TaskGroup['showMode']>
type Guard = { readonly name: string; readonly not?: boolean }
type Branch = { readonly to: TreeState; readonly guard?: readonly Guard[] }
type Cell = Branch | readonly Branch[]
type RawRegion = {
  readonly region: string
  readonly events: readonly { readonly key: string; readonly carries: readonly { readonly name: string }[] }[]
  readonly machines: readonly {
    readonly name: string
    readonly states: readonly { readonly key: string; readonly initial: boolean }[]
    readonly transitions: Readonly<Record<string, Readonly<Record<string, Cell>>>>
  }[]
}

// Why: the manuscript, not the generated table, is the single source; generated-vs-manuscript
// drift is gen:check's job, and the generated copy is compared below only as a second reader.
const MANUSCRIPT = readStateMachineView() as { readonly regions: readonly RawRegion[] }
const REGION = MANUSCRIPT.regions.find((r) => r.region === 'taskGroupTree')
if (REGION === undefined) throw new Error('state-machines.json has no region "taskGroupTree"')
const MACHINE = REGION.machines.find((m) => m.name === 'showModeStateMachine')
if (MACHINE === undefined) throw new Error('region taskGroupTree has no showModeStateMachine')

const STATES = MACHINE.states.map((s) => s.key as TreeState)
const EVENTS = REGION.events

// Why: JDG-139 stage 3 -- the generated table is read as the printed text, so the unit keeps it unexported.
const FOLDING_UNIT = readRepoFile(
  join(process.cwd(), 'src', 'use-case', 'edit-document', 'task-group-folding.ts'),
  'utf8',
).replace(/\r\n/g, '\n')
const PRINTED_TABLE = /^const SHOW_MODE_TRANSITIONS: readonly ShowModeTransition\[\] = \[\n([\s\S]*?)^\]$/m
const PRINTED_ROW = /^ {4}state: '([^']*)',\n {4}event: '([^']*)',\n {4}guard: [^\n]*\n {4}to: '([^']*)',$/gm

// Spec: T-328
const printedTransitions = (): readonly { readonly state: string; readonly event: string; readonly to: string }[] => {
  const table = PRINTED_TABLE.exec(FOLDING_UNIT)?.[1]
  if (table === undefined) throw new Error('task-group-folding.ts prints no unexported SHOW_MODE_TRANSITIONS')
  return [...table.matchAll(PRINTED_ROW)].map(([, state, event, to]) => ({
    state: state ?? '',
    event: event ?? '',
    to: to ?? '',
  }))
}

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Spec: IMPS-778
const FR_018_BY_T_328 =
  '`GRS` は、`showMode` の値を書き換える入口と先の値を、`_assets/tbl-state-machines.md` の 表 T-328 に従わせること —— 段 0 は表示の値を持たない。'
const FR_018_NO_OTHER_WRITER = '`GRS` は、表 T-328 に無い操作で `showMode` の値を書き換えないこと。'
const FR_018_BY_T_329 =
  '`GRS` は、タスクグループの表示の方法（`_assets/fig-erd-detail.md` の `AT-153`、`TaskGroup.showMode`）によって、本要求の対象から外すタスクグループを 表 T-329 に従って決めること。'

// Spec: T-328
// Why: one tree reaches every guard of the table: an ancestor of the pressed task group, the pressed task group,
// a child that has children, a deeper task group that has children, a leaf below, a leaf child, others.
const TREE: readonly { readonly id: string; readonly parentId: string | null; readonly parentTaskGroupId: string | null }[] = [
  { id: 'R', parentId: null, parentTaskGroupId: null },
  { id: 'P', parentId: 'R', parentTaskGroupId: 'R' },
  { id: 'C', parentId: 'P', parentTaskGroupId: 'P' },
  { id: 'G', parentId: 'C', parentTaskGroupId: 'C' },
  { id: 'GG', parentId: 'G', parentTaskGroupId: 'G' },
  { id: 'L', parentId: 'P', parentTaskGroupId: 'P' },
  { id: 'S', parentId: 'R', parentTaskGroupId: 'R' },
  { id: 'A', parentId: null, parentTaskGroupId: null },
]
const PRESSED = 'P'
// Why: (T-332 SJ-2) G has three ancestors (C, P, R), a child (GG), and task groups beside it (L, S, A) -- every
// relation isRevealedTaskGroupOrAncestor has to tell apart.
const REVEALED = 'G'
const SJ_2_OPENS =
  '`GRS` は、飛ぶ先のタスクグループ（タスクは `AT-61`、コメントボックスは `AT-114`）の `showMode` を `shown` にすること。`GRS` は、飛ぶ先のタスクグループの祖先のうち `showMode` が `hidden` か `hiddenUntilZoomIn` のものを `automatic` にすること。'

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as { readonly scheduleData: ScheduleData }
const TEMPLATE_GROUP: TaskGroup = ((): TaskGroup => {
  const first = TEMPLATE.scheduleData.taskGroups?.[0]
  if (first === undefined) throw new Error('the startup template holds no task group')
  return first
})()

// Why: an absent showMode is automatic (AT-153), so a task group left automatic is written without the key.
/** @purity pure */
function scheduleWith(states: Readonly<Record<string, TreeState>>): ScheduleData {
  const taskGroups: TaskGroup[] = TREE.map((row, order) => {
    const { parentTaskGroupId: _parent, showMode: _showMode, ...template } = TEMPLATE_GROUP
    const showMode = states[row.id] ?? 'automatic'
    return {
      ...template,
      id: row.id,
      ...(row.parentId === null ? {} : { parentTaskGroupId: row.parentId }),
      name: row.id,
      siblingIndex: order,
      ...(showMode === 'automatic' ? {} : { showMode }),
    }
  })
  const { tasks: _tasks, ...data } = TEMPLATE.scheduleData
  return { ...data, taskGroups }
}

// Spec: T-328
// Why: the tree's named functions read TREE; the machine cells name no setting, so none is given.
const TREE_FUNCTIONS = treeFunctions(TREE, {})

// Why: a guard the table names and the manuscript condition cannot read fails loudly instead of passing as true.
/** @purity pure */
function guardTrue(guard: Guard, id: string, event: ShowModeEvent): boolean {
  const row = TREE.find((one) => one.id === id)
  if (row === undefined) throw new Error(`no task group ${id}`)
  return termHolds({ region: 'taskGroupTree', values: {}, event, taskGroup: row, functions: TREE_FUNCTIONS }, guard)
}

/** @purity pure */
function branchesOf(cell: Cell | undefined): readonly Branch[] {
  if (cell === undefined) return []
  return Array.isArray(cell) ? (cell as readonly Branch[]) : [cell as Branch]
}

// Why: null when the cell leaves the task group alone, the same reference SD-3 asks for.
/** @purity pure */
function manuscriptAnswer(
  event: string,
  from: TreeState,
  id: string,
  carried: ShowModeEvent,
): TreeState | null {
  const taken = branchesOf(MACHINE?.transitions[event]?.[from]).filter((b) =>
    (b.guard ?? []).every((g) => guardTrue(g, id, carried)),
  )
  if (taken.length > 1) throw new Error(`table T-328 gives ${id} in ${from} on ${event} ${taken.length} branches`)
  const to = taken[0]?.to ?? null
  return to === from ? null : to
}

/** @purity pure */
function eventOf(key: string): ShowModeEvent {
  const carries = EVENTS.find((e) => e.key === key)?.carries ?? []
  const has = (name: string): boolean => carries.some((c) => c.name === name)
  return {
    type: key,
    ...(has('pressedTarget') ? { pressedTarget: { type: 'taskGroup', taskGroupId: PRESSED } } : {}),
    ...(has('taskGroupId') ? { taskGroupId: PRESSED } : {}),
    ...(has('isReparent') ? { isReparent: true } : {}),
    ...(has('isIntoFoldedParent') ? { isIntoFoldedParent: false } : {}),
    ...(has('revealTargetId') ? { revealTargetId: REVEALED } : {}),
  } as unknown as ShowModeEvent
}

type Written = { readonly id: string; readonly to: string }

/** @purity pure */
function writesOf(schedule: ScheduleData, event: ShowModeEvent): Written[] {
  return showModeWritesFor(schedule, event)
    .map((command) => {
      const loose = command as unknown as { type: string; taskGroupId?: string; showMode?: string }
      expect(loose.type, 'CM-85: every write is setTaskGroupShowMode').toBe('setTaskGroupShowMode')
      return { id: String(loose.taskGroupId), to: String(loose.showMode) }
    })
    .sort((a, b) => a.id.localeCompare(b.id))
}

describe('table T-328 -- the manuscript this contract walks', () => {
  it('the taskGroupTree region holds the four values of AT-153, starts a new task group automatic, and names its nine events', () => {
    expect(STATES).toEqual(['shown', 'hidden', 'automatic', 'hiddenUntilZoomIn'])
    expect(MACHINE.states.filter((s) => s.initial).map((s) => s.key)).toEqual(['automatic'])
    expect(EVENTS.map((e) => e.key)).toEqual([
      'expandOneLevelPressed',
      'expandBelowPressed',
      'collapseBelowPressed',
      'retractIntoParentPressed',
      'childTaskGroupAddPressed',
      'taskGroupDropped',
      'fitPressed',
      'verticalZoomInRequested',
      'taskGroupRevealAsked',
    ])
    expect(EVENTS.find((e) => e.key === 'taskGroupRevealAsked')?.carries.map((c) => c.name)).toEqual(['revealTargetId'])
    expect(specTable('T-329').rows.map((row) => row.id)).toEqual(['TD-1', 'TD-2', 'TD-3', 'TD-4', 'TD-5', 'TD-6', 'TD-7', 'TD-8'])
  })

  it('FR-018 sends every write of a tree value to table T-328, and every drawing to table T-329', () => {
    expect(REQUIREMENTS).toContain(FR_018_BY_T_328)
    expect(REQUIREMENTS).toContain(`${FR_018_BY_T_328}${FR_018_NO_OTHER_WRITER}`)
    expect(REQUIREMENTS).toContain(FR_018_BY_T_329)
  })

  it('the generated SHOW_MODE_TRANSITIONS carries one row per branch of the machine cells', () => {
    const branchCount = Object.values(MACHINE.transitions).reduce(
      (sum, row) => sum + Object.values(row).reduce((inner, cell) => inner + branchesOf(cell).length, 0),
      0,
    )
    const machineRows = printedTransitions().filter((row) => row.state.startsWith('showModeStateMachine.'))
    expect(machineRows).toHaveLength(branchCount)
    for (const row of machineRows) {
      const from = row.state.split('.')[1] as TreeState
      const to = row.to.split('.')[1] as TreeState
      const cell = branchesOf(MACHINE.transitions[row.event]?.[from])
      expect(cell.map((b) => b.to), `${row.event} x ${from}`).toContain(to)
    }
  })
})

describe('SD-3: every event x every value x every task group relation equals table T-328', () => {
  for (const event of EVENTS) {
    for (const from of STATES) {
      it(`${event.key} from ${from}`, () => {
        const pressed = eventOf(event.key)
        for (const row of TREE) {
          // Step: only this task group holds the value under test; every other task group is automatic
          const schedule = scheduleWith({ [row.id]: from })
          const expected: Written[] = []
          for (const other of TREE) {
            const value = other.id === row.id ? from : 'automatic'
            const to = manuscriptAnswer(event.key, value, other.id, pressed)
            if (to !== null) expected.push({ id: other.id, to })
          }
          expected.sort((a, b) => a.id.localeCompare(b.id))
          // Step: the writes are exactly the changed task groups the manuscript names
          expect(writesOf(schedule, pressed), `${event.key}: task group ${row.id} in ${from}`).toEqual(expected)
        }
      })
    }
  }
})

describe('SD-3: a cell the table leaves empty writes nothing (the same reference)', () => {
  // Spec: IMPS-222, ZE-2
  // Why: IMPS-222 -- table T-328 has no vertical zoom-out event; its one zoom event names none of the ZE-2
  // zoom-out inputs (IC-14, SK-16c), so only the zoom-in moves the hiddenUntilZoomIn task group below.
  it('a vertical zoom-out sends no event of the table, so it writes no show mode (FR-031, IMPS-222, ZE-2)', () => {
    const zoomEvents = EVENTS.filter((e) => /zoom/i.test(e.key))
    expect(zoomEvents.map((e) => e.key)).toEqual(['verticalZoomInRequested'])
    const sourceRows = (zoomEvents[0] as { readonly source?: { readonly rows?: readonly string[] } } | undefined)
      ?.source?.rows ?? []
    expect(sourceRows).not.toContain('IC-14')
    expect(sourceRows).not.toContain('SK-16c')
    const schedule = scheduleWith({ P: 'shown', C: 'hiddenUntilZoomIn', G: 'hidden' })
    expect(writesOf(schedule, eventOf('verticalZoomInRequested'))).toEqual([{ id: 'C', to: 'automatic' }])
  })

  it('fit leaves a hidden task group hidden and an automatic task group alone (HF-8)', () => {
    const schedule = scheduleWith({ P: 'hidden', C: 'shown', G: 'shown', S: 'hiddenUntilZoomIn' })
    expect(writesOf(schedule, eventOf('fitPressed'))).toEqual([
      { id: 'C', to: 'automatic' },
      { id: 'G', to: 'automatic' },
      { id: 'S', to: 'automatic' },
    ])
  })
})

describe(`table T-332 SJ-2 -- ${SJ_2_OPENS}`, () => {
  it('the requirement still says it, word for word, and names taskGroupRevealAsked of table T-328', () => {
    expect(REQUIREMENTS).toContain(SJ_2_OPENS)
    expect(REQUIREMENTS).toContain('`GRS` は、`SJ-2` の展開を、タスクグループの木のステートマシン（表 T-328）の出来事 `taskGroupRevealAsked` に従わせること。')
  })

  it('opens the task group jumped to and every ancestor, a hidden one included, and nothing else', () => {
    const schedule = scheduleWith({ R: 'hiddenUntilZoomIn', P: 'hidden', C: 'shown', G: 'automatic', GG: 'hiddenUntilZoomIn', S: 'hiddenUntilZoomIn' })
    expect(writesOf(schedule, eventOf('taskGroupRevealAsked'))).toEqual([
      { id: 'G', to: 'shown' },
      { id: 'P', to: 'automatic' },
      { id: 'R', to: 'automatic' },
    ])
  })

  it('writes nothing when the task group is already shown and no ancestor hides it (SJ-2: 1 つも変わらなければ段を積まない)', () => {
    const schedule = scheduleWith({ R: 'automatic', P: 'shown', C: 'automatic', G: 'shown' })
    expect(writesOf(schedule, eventOf('taskGroupRevealAsked'))).toEqual([])
  })
})
