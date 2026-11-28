// CR-851 spec-only cases: the beta showModeStateMachine's guard judgments are generated from the manuscript (SD-5, T-328).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { ScheduleData, TaskGroup } from '../../src/entity/document-model/schedule/schedule-entities'
import { showModeWritesFor, type ShowModeEvent } from '../../src/use-case/edit-document/task-group-folding'
import { treeFunctions } from './guard-functions'
import { guardHolds, guardRegion, termHolds, type GuardScope, type GuardTerm } from './guard-language'
import { readStateMachineView } from './state-machine-manuscript'

type ShowMode = NonNullable<TaskGroup['showMode']>
type Branch = { readonly to: string; readonly guard?: readonly GuardTerm[] }
type Cell = Branch | readonly Branch[]
type RawRegion = {
  readonly region: string
  readonly unit: string
  readonly typeStem: string
  readonly holds?: string
  readonly guards: readonly { readonly name: string; readonly condition: string }[]
  readonly events: readonly { readonly key: string; readonly carries: readonly { readonly name: string }[] }[]
  readonly root: { readonly carries: readonly unknown[]; readonly transitions: Readonly<Record<string, unknown>> }
  readonly machines: readonly {
    readonly name: string
    readonly states: readonly { readonly key: string; readonly initial: boolean }[]
    readonly transitions: Readonly<Record<string, Readonly<Record<string, Cell>>>>
    readonly unhandled: readonly { readonly source: string; readonly trigger: string; readonly handling: string }[]
  }[]
}

const MANUSCRIPT = readStateMachineView() as { readonly regions: readonly RawRegion[] }
const REGION = ((): RawRegion => {
  const found = MANUSCRIPT.regions.find((r) => r.region === 'taskGroupTree')
  if (found === undefined) throw new Error('state-machines.json has no region "taskGroupTree"')
  return found
})()
const MACHINE = ((): RawRegion['machines'][number] => {
  const found = REGION.machines.find((m) => m.name === 'showModeStateMachine')
  if (found === undefined) throw new Error('region taskGroupTree has no showModeStateMachine')
  return found
})()
const GUARD_NAMES = REGION.guards.map((g) => g.name)
const STATES = MACHINE.states.map((s) => s.key as ShowMode)

// Spec: SD-5, RA-2
// Why: JDG-139 stage 3 -- the unit keeps its generated tables unexported, so they are read as the printed text.
const GENERATED = ((): string => {
  const text = readRepoFile(join(process.cwd(), REGION.unit), 'utf8').replace(/\r\n/g, '\n')
  const open = text.indexOf('// <generated -- do not edit by hand>\n// From docs/spec/_source/state-machines.json')
  const close = text.indexOf('// </generated>', open)
  if (open < 0 || close < 0) throw new Error(`${REGION.unit} has no generated region from state-machines.json`)
  return text.slice(open, close)
})()

// Spec: SD-5
// Why: one printed entry runs from its "  name: (" line to the next one or the closing brace.
function printedGuardEntries(): readonly { readonly name: string; readonly text: string }[] {
  const head = `const ${REGION.typeStem.replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase()}_GUARDS = {\n`
  const at = GENERATED.indexOf(head)
  if (at < 0) throw new Error(`${REGION.unit} prints no ${head.trim()}`)
  const entries: { name: string; text: string }[] = []
  for (const line of GENERATED.slice(at + head.length).split('\n')) {
    if (line === '}') return entries
    const key = /^ {2}([A-Za-z0-9]+): /.exec(line)
    if (key !== null) entries.push({ name: key[1] as string, text: line })
    else if (entries.length > 0) (entries[entries.length - 1] as { text: string }).text += `\n${line}`
  }
  throw new Error('the guard table never closes')
}

// Spec: T-328
// Why: R and A are top level, P has a leaf child L and a child C with children, G sits three deep over GG, S is
// beside P; the manuscript reads parentTaskGroupId and the tree functions parentId, so each row carries both.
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
const ABSENT = 'Z'
const FUNCTIONS = treeFunctions(TREE, {})

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as { readonly scheduleData: ScheduleData }
const TEMPLATE_GROUP: TaskGroup = ((): TaskGroup => {
  const first = TEMPLATE.scheduleData.taskGroups?.[0]
  if (first === undefined) throw new Error('the startup template holds no task group')
  return first
})()

// Why: an absent showMode is automatic (AT-153).
/** @purity pure */
function scheduleWith(rest: ShowMode, states: Readonly<Record<string, ShowMode>>): ScheduleData {
  const { parentTaskGroupId: _parent, showMode: _showMode, ...template } = TEMPLATE_GROUP
  const taskGroups: TaskGroup[] = TREE.map((row, order) => {
    const showMode = states[row.id] ?? rest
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

/** @purity pure */
function carriedOf(event: ShowModeEvent): Readonly<Record<string, unknown>> {
  const { type: _type, ...carried } = event as unknown as Record<string, unknown>
  return carried
}

/** @purity pure */
function scopeOf(id: string, event: ShowModeEvent): GuardScope {
  const row = TREE.find((one) => one.id === id)
  if (row === undefined) throw new Error(`no task group ${id}`)
  return { region: 'taskGroupTree', values: {}, event: carriedOf(event), taskGroup: row, functions: FUNCTIONS }
}

/** @purity pure */
function branchesOf(cell: Cell | undefined): readonly Branch[] {
  if (cell === undefined) return []
  return Array.isArray(cell) ? (cell as readonly Branch[]) : [cell as Branch]
}

type Written = { readonly id: string; readonly to: string }

// Why: the expected writes come from the manuscript's conditions over the same tree, never from the code;
// a task group whose cell leaves it where it is writes nothing (SD-3).
/** @purity pure */
function manuscriptWrites(rest: ShowMode, states: Readonly<Record<string, ShowMode>>, event: ShowModeEvent): Written[] {
  const out: Written[] = []
  for (const row of TREE) {
    const from = states[row.id] ?? rest
    const taken = branchesOf(MACHINE.transitions[event.type]?.[from]).filter((b) =>
      (b.guard ?? []).every((term) => termHolds(scopeOf(row.id, event), term)),
    )
    if (taken.length > 1) throw new Error(`T-328 gives ${row.id} in ${from} on ${event.type} ${taken.length} branches`)
    const to = taken[0]?.to
    if (to !== undefined && to !== from) out.push({ id: row.id, to })
  }
  return out.sort((a, b) => a.id.localeCompare(b.id))
}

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

const press = (type: string, target: string | null): ShowModeEvent =>
  ({ type, pressedTarget: target === null ? { type: 'root' } : { type: 'taskGroup', taskGroupId: target } }) as unknown as ShowModeEvent
const drop = (taskGroupId: string, isReparent: boolean): ShowModeEvent =>
  ({ type: 'taskGroupDropped', taskGroupId, isReparent }) as unknown as ShowModeEvent
const reveal = (revealTargetId: string): ShowModeEvent =>
  ({ type: 'taskGroupRevealAsked', revealTargetId }) as unknown as ShowModeEvent

type Scene = {
  readonly label: string
  readonly guard: string
  // Why: the truth the clause gives the subject task group, written by hand; the manuscript condition must agree.
  readonly holds: boolean
  readonly subject: string
  readonly from: ShowMode
  readonly rest: ShowMode
  readonly event: ShowModeEvent
}

// Spec: HR-3, HR-4, HR-6, HR-7, HF-3, HF-13, HF-15, HF-16, SJ-2, TD-2, TD-3
// Why: each guard is read in a cell that names it; every other task group holds a value that event ignores,
// so the subject's write is decided by that guard's truth alone.
const SCENES: readonly Scene[] = [
  // Why: isAtOrBelowPressedTaskGroup is read in retractIntoParentPressed x automatic -> hidden (HR-6, HF-3)
  { label: 'the pressed task group itself', guard: 'isAtOrBelowPressedTaskGroup', holds: true, subject: 'P', from: 'automatic', rest: 'hidden', event: press('retractIntoParentPressed', 'P') },
  { label: 'a leaf three below the pressed task group', guard: 'isAtOrBelowPressedTaskGroup', holds: true, subject: 'GG', from: 'automatic', rest: 'hidden', event: press('retractIntoParentPressed', 'P') },
  { label: 'a leaf child of the pressed task group', guard: 'isAtOrBelowPressedTaskGroup', holds: true, subject: 'L', from: 'automatic', rest: 'hidden', event: press('retractIntoParentPressed', 'P') },
  { label: 'an ancestor of the pressed task group', guard: 'isAtOrBelowPressedTaskGroup', holds: false, subject: 'R', from: 'automatic', rest: 'hidden', event: press('retractIntoParentPressed', 'P') },
  { label: 'a task group beside the pressed one', guard: 'isAtOrBelowPressedTaskGroup', holds: false, subject: 'S', from: 'automatic', rest: 'hidden', event: press('retractIntoParentPressed', 'P') },
  { label: 'a top-level task group when the root is pressed', guard: 'isAtOrBelowPressedTaskGroup', holds: false, subject: 'A', from: 'automatic', rest: 'hidden', event: press('retractIntoParentPressed', null) },
  { label: 'a task group when an absent id is pressed', guard: 'isAtOrBelowPressedTaskGroup', holds: false, subject: 'P', from: 'automatic', rest: 'hidden', event: press('retractIntoParentPressed', ABSENT) },
  // Why: isBelowPressedTarget is read in collapseBelowPressed x automatic -> hiddenUntilZoomIn (HR-4, HF-12)
  { label: 'a child of the pressed task group', guard: 'isBelowPressedTarget', holds: true, subject: 'C', from: 'automatic', rest: 'hidden', event: press('collapseBelowPressed', 'P') },
  { label: 'a leaf three below the pressed task group', guard: 'isBelowPressedTarget', holds: true, subject: 'GG', from: 'automatic', rest: 'hidden', event: press('collapseBelowPressed', 'P') },
  { label: 'a top-level task group when the root is pressed', guard: 'isBelowPressedTarget', holds: true, subject: 'A', from: 'automatic', rest: 'hidden', event: press('collapseBelowPressed', null) },
  { label: 'a deep task group when the root is pressed', guard: 'isBelowPressedTarget', holds: true, subject: 'GG', from: 'automatic', rest: 'hidden', event: press('collapseBelowPressed', null) },
  { label: 'the pressed task group itself', guard: 'isBelowPressedTarget', holds: false, subject: 'P', from: 'automatic', rest: 'hidden', event: press('collapseBelowPressed', 'P') },
  { label: 'an ancestor of the pressed task group', guard: 'isBelowPressedTarget', holds: false, subject: 'R', from: 'automatic', rest: 'hidden', event: press('collapseBelowPressed', 'P') },
  { label: 'a task group beside the pressed one', guard: 'isBelowPressedTarget', holds: false, subject: 'S', from: 'automatic', rest: 'hidden', event: press('collapseBelowPressed', 'P') },
  { label: 'a task group when an absent id is pressed', guard: 'isBelowPressedTarget', holds: false, subject: 'C', from: 'automatic', rest: 'hidden', event: press('collapseBelowPressed', ABSENT) },
  // Why: isChildOfPressedTarget is read in expandOneLevelPressed x automatic -> shown (HR-7, HF-13, HF-16)
  { label: 'a child with children of the pressed task group', guard: 'isChildOfPressedTarget', holds: true, subject: 'C', from: 'automatic', rest: 'shown', event: press('expandOneLevelPressed', 'P') },
  { label: 'a leaf child of the pressed task group', guard: 'isChildOfPressedTarget', holds: true, subject: 'L', from: 'automatic', rest: 'shown', event: press('expandOneLevelPressed', 'P') },
  { label: 'a top-level parent when the root is pressed', guard: 'isChildOfPressedTarget', holds: true, subject: 'R', from: 'automatic', rest: 'shown', event: press('expandOneLevelPressed', null) },
  { label: 'a top-level leaf when the root is pressed', guard: 'isChildOfPressedTarget', holds: true, subject: 'A', from: 'automatic', rest: 'shown', event: press('expandOneLevelPressed', null) },
  { label: 'a grandchild of the pressed task group', guard: 'isChildOfPressedTarget', holds: false, subject: 'G', from: 'automatic', rest: 'shown', event: press('expandOneLevelPressed', 'P') },
  { label: 'the pressed task group itself', guard: 'isChildOfPressedTarget', holds: false, subject: 'P', from: 'automatic', rest: 'shown', event: press('expandOneLevelPressed', 'P') },
  { label: 'a second-level task group when the root is pressed', guard: 'isChildOfPressedTarget', holds: false, subject: 'P', from: 'automatic', rest: 'shown', event: press('expandOneLevelPressed', null) },
  { label: 'a task group when an absent id is pressed', guard: 'isChildOfPressedTarget', holds: false, subject: 'C', from: 'automatic', rest: 'shown', event: press('expandOneLevelPressed', ABSENT) },
  // Why: isOnPathToPressedTaskGroup is read in childTaskGroupAddPressed x hidden -> automatic (TD-2, TD-3, HF-14)
  { label: 'the pressed task group itself', guard: 'isOnPathToPressedTaskGroup', holds: true, subject: 'P', from: 'hidden', rest: 'automatic', event: press('childTaskGroupAddPressed', 'P') },
  { label: 'an ancestor of the pressed task group', guard: 'isOnPathToPressedTaskGroup', holds: true, subject: 'R', from: 'hidden', rest: 'automatic', event: press('childTaskGroupAddPressed', 'P') },
  { label: 'a middle ancestor of a deep pressed task group', guard: 'isOnPathToPressedTaskGroup', holds: true, subject: 'C', from: 'hidden', rest: 'automatic', event: press('childTaskGroupAddPressed', 'GG') },
  { label: 'a child of the pressed task group', guard: 'isOnPathToPressedTaskGroup', holds: false, subject: 'C', from: 'hidden', rest: 'automatic', event: press('childTaskGroupAddPressed', 'P') },
  { label: 'a task group beside the pressed one', guard: 'isOnPathToPressedTaskGroup', holds: false, subject: 'S', from: 'hidden', rest: 'automatic', event: press('childTaskGroupAddPressed', 'P') },
  { label: 'a top-level task group when the root is pressed', guard: 'isOnPathToPressedTaskGroup', holds: false, subject: 'R', from: 'hidden', rest: 'automatic', event: press('childTaskGroupAddPressed', null) },
  { label: 'a task group when an absent id is pressed', guard: 'isOnPathToPressedTaskGroup', holds: false, subject: 'A', from: 'hidden', rest: 'automatic', event: press('childTaskGroupAddPressed', ABSENT) },
  // Why: isDroppedTaskGroup and isReparent are read together in taskGroupDropped x automatic -> shown (HF-15)
  { label: 'the dropped task group', guard: 'isDroppedTaskGroup', holds: true, subject: 'C', from: 'automatic', rest: 'shown', event: drop('C', true) },
  { label: 'the parent of the dropped task group', guard: 'isDroppedTaskGroup', holds: false, subject: 'P', from: 'automatic', rest: 'shown', event: drop('C', true) },
  { label: 'a task group below the dropped one', guard: 'isDroppedTaskGroup', holds: false, subject: 'GG', from: 'automatic', rest: 'shown', event: drop('C', true) },
  { label: 'a drop under another parent', guard: 'isReparent', holds: true, subject: 'C', from: 'automatic', rest: 'shown', event: drop('C', true) },
  { label: 'a reorder among the same siblings', guard: 'isReparent', holds: false, subject: 'C', from: 'automatic', rest: 'shown', event: drop('C', false) },
  // Why: isRevealTarget is read in taskGroupRevealAsked x automatic -> shown (SJ-2)
  { label: 'the task group revealed', guard: 'isRevealTarget', holds: true, subject: 'G', from: 'automatic', rest: 'shown', event: reveal('G') },
  { label: 'a revealed top-level task group', guard: 'isRevealTarget', holds: true, subject: 'A', from: 'automatic', rest: 'shown', event: reveal('A') },
  { label: 'an ancestor of the task group revealed', guard: 'isRevealTarget', holds: false, subject: 'C', from: 'automatic', rest: 'shown', event: reveal('G') },
  { label: 'a descendant of the task group revealed', guard: 'isRevealTarget', holds: false, subject: 'GG', from: 'automatic', rest: 'shown', event: reveal('G') },
  { label: 'a task group when the revealed id is absent', guard: 'isRevealTarget', holds: false, subject: 'P', from: 'automatic', rest: 'shown', event: reveal(ABSENT) },
  // Why: isAncestorOfRevealTarget is read in taskGroupRevealAsked x hidden -> automatic (SJ-2)
  { label: 'the parent of the task group revealed', guard: 'isAncestorOfRevealTarget', holds: true, subject: 'C', from: 'hidden', rest: 'shown', event: reveal('G') },
  { label: 'a top-level ancestor of the task group revealed', guard: 'isAncestorOfRevealTarget', holds: true, subject: 'R', from: 'hidden', rest: 'shown', event: reveal('G') },
  { label: 'a descendant of the task group revealed', guard: 'isAncestorOfRevealTarget', holds: false, subject: 'GG', from: 'hidden', rest: 'shown', event: reveal('G') },
  { label: 'a task group beside the path', guard: 'isAncestorOfRevealTarget', holds: false, subject: 'S', from: 'hidden', rest: 'shown', event: reveal('G') },
  { label: 'a task group when the revealed id is absent', guard: 'isAncestorOfRevealTarget', holds: false, subject: 'R', from: 'hidden', rest: 'shown', event: reveal(ABSENT) },
]

// Why: every event a cell can be read with over TREE: each press target (the root, every task group, an absent id),
// each drop both ways, each reveal.
const CANDIDATE_EVENTS: readonly ShowModeEvent[] = [
  ...REGION.events.flatMap((e): ShowModeEvent[] => {
    const names = e.carries.map((c) => c.name)
    if (names.includes('pressedTarget')) return [null, ...TREE.map((r) => r.id), ABSENT].map((t) => press(e.key, t))
    if (names.includes('isReparent')) return TREE.flatMap((r) => [drop(r.id, true), drop(r.id, false)])
    if (names.includes('revealTargetId')) return [...TREE.map((r) => reveal(r.id)), reveal(ABSENT)]
    return [{ type: e.key } as unknown as ShowModeEvent]
  }),
]

type Row = { readonly event: string; readonly from: ShowMode; readonly branch: Branch }
const ROWS: readonly Row[] = Object.entries(MACHINE.transitions).flatMap(([event, row]) =>
  Object.entries(row).flatMap(([from, cell]) => branchesOf(cell).map((branch) => ({ event, from: from as ShowMode, branch }))),
)

describe('SD-5, RA-2: the generated region prints the guard table of the taskGroupTree region', () => {
  it('T-328: the root holds no value, so the region carries nothing and has no root cell (JDG-3664)', () => {
    expect(REGION.holds).toBe('documentData')
    expect(REGION.typeStem).toBe('ShowMode')
    expect(REGION.root.carries).toEqual([])
    expect(REGION.root.transitions).toEqual({})
  })

  it('SD-5: the printed guard table is keyed by exactly the region guard names, in manuscript order', () => {
    expect(printedGuardEntries().map((e) => e.name)).toEqual(GUARD_NAMES)
    expect((guardRegion('taskGroupTree').guards ?? []).map((g) => g.name)).toEqual(GUARD_NAMES)
    expect(GUARD_NAMES).toHaveLength(8)
  })

  it('SD-5: each judgment takes one input and reads only the task group, the event and the functions its condition calls', () => {
    for (const guard of REGION.guards) {
      const entry = printedGuardEntries().find((e) => e.name === guard.name)
      const input = /^ {2}[A-Za-z0-9]+: \(\{ ([^}]*) \}: ShowModeGuardInput\): boolean =>/.exec(entry?.text ?? '')
      expect(input, `${guard.name} takes one destructured ShowModeGuardInput`).not.toBeNull()
      const read = (input?.[1] ?? '').split(',').map((n) => n.trim())
      const called = [...guard.condition.matchAll(/\b([A-Za-z]+)\(/g)].map((m) => m[1] as string)
      const allowed = new Set(['taskGroup', 'event', ...called])
      for (const name of read) expect(allowed.has(name), `${guard.name} reads ${name}`).toBe(true)
    }
  })

  it('RA-3: a named function a tree condition calls is called, not defined, in the generated region', () => {
    const called = [...new Set(REGION.guards.flatMap((g) => [...g.condition.matchAll(/\b([A-Za-z]+)\(/g)].map((m) => m[1] as string)))]
    expect(called.sort()).toEqual(['ancestors'])
    for (const name of called) {
      expect(GENERATED).toContain(`${name}(`)
      expect(GENERATED).not.toMatch(new RegExp(`function ${name}\\b|const ${name} =`))
    }
  })
})

describe('SD-5, T-328: every guard, true and false, through showModeWritesFor', () => {
  it('T-328: every guard of the region has a true and a false scene in this file', () => {
    for (const name of GUARD_NAMES) {
      expect(SCENES.some((s) => s.guard === name && s.holds), `${name} true`).toBe(true)
      expect(SCENES.some((s) => s.guard === name && !s.holds), `${name} false`).toBe(true)
    }
  })

  it.each(SCENES.map((s) => [`${s.guard}: ${s.label} (${String(s.holds)})`, s] as const))('%s', (_, scene) => {
    // Step: the manuscript condition reads the subject as the clause says
    expect(guardHolds(scopeOf(scene.subject, scene.event), scene.guard)).toBe(scene.holds)
    // Step: the writes are exactly what the manuscript cells give over the same tree
    const states = { [scene.subject]: scene.from }
    const expected = manuscriptWrites(scene.rest, states, scene.event)
    expect(writesOf(scheduleWith(scene.rest, states), scene.event)).toEqual(expected)
    // Step: the subject moves exactly when its guard holds, so the scene is a boundary of that guard
    const positive = branchesOf(MACHINE.transitions[scene.event.type]?.[scene.from]).filter((b) =>
      (b.guard ?? []).some((g) => g.name === scene.guard && g.not !== true),
    )
    expect(positive.length, `${scene.event.type} x ${scene.from} names ${scene.guard}`).toBeGreaterThan(0)
    const taken = positive.find((b) => (b.guard ?? []).every((t) => termHolds(scopeOf(scene.subject, scene.event), t)))
    const moved = expected.find((w) => w.id === scene.subject)
    if (scene.holds) {
      expect(taken, `${scene.subject} takes a ${scene.guard} branch`).toBeDefined()
      expect(moved?.to, `${scene.subject} is written to that branch's target`).toBe(taken?.to)
    } else {
      expect(taken, `${scene.subject} takes no ${scene.guard} branch`).toBeUndefined()
    }
  })
})

describe('T-328: every transition row of showModeStateMachine is taken by showModeWritesFor', () => {
  it.each(ROWS.map((r) => [`${r.event} x ${r.from} -> ${r.branch.to} [${(r.branch.guard ?? []).map((g) => g.name).join(', ')}]`, r] as const))(
    '%s',
    (_, row) => {
      // Step: find an event and a task group over TREE for which every guard of the row holds
      const found = CANDIDATE_EVENTS.filter((e) => e.type === row.event)
        .flatMap((event) => TREE.map((t) => ({ event, id: t.id })))
        .find(({ event, id }) => (row.branch.guard ?? []).every((g) => termHolds(scopeOf(id, event), g)))
      expect(found, 'premise: TREE reaches the row').toBeDefined()
      if (found === undefined) return
      // Step: that task group alone holds the row's source value; every other task group is in a value the event ignores
      const rest = STATES.find((s) => branchesOf(MACHINE.transitions[row.event]?.[s]).length === 0) ?? row.from
      const states = { [found.id]: row.from }
      const written = writesOf(scheduleWith(rest, states), found.event)
      expect(written).toEqual(manuscriptWrites(rest, states, found.event))
      expect(written.find((w) => w.id === found.id)?.to).toBe(row.branch.to)
    },
  )
})

describe('T-328: every cell the machine marks ignore writes nothing for the task group in it', () => {
  it('the ignore cells and the transition rows cover every event x value exactly once', () => {
    const covered = new Set([...ROWS.map((r) => `${r.event}|${r.from}`), ...MACHINE.unhandled.map((u) => `${u.trigger}|${u.source}`)])
    expect(covered.size).toBe(REGION.events.length * STATES.length)
    for (const u of MACHINE.unhandled) expect(u.handling).toBe('ignore')
  })

  it.each(MACHINE.unhandled.map((u) => [`${u.trigger} x ${u.source}`, u] as const))('%s', (_, cell) => {
    for (const event of CANDIDATE_EVENTS.filter((e) => e.type === cell.trigger)) {
      // Step: every task group holds the cell's value, so none may be written
      const written = writesOf(scheduleWith(cell.source as ShowMode, {}), event)
      expect(written, `every task group in ${cell.source} on ${JSON.stringify(event)}`).toEqual([])
    }
  })
})
