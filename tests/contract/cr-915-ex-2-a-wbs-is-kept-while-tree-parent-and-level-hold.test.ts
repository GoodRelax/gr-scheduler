// File: cr-915-ex-2-a-wbs-is-kept-while-tree-parent-and-level-hold.test: CR-915 (PR 174, finding 2): a task keeps its carried WBS while its tree parent and level are as imported; order alone is no reason (EX-2, DV-16, DV-17).

import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { editDocument, type DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import { readRepoFile } from '../spec-files'

const TEMPLATE_TEXT = readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')
const KNOWN_VERSION = String((JSON.parse(TEMPLATE_TEXT) as Record<string, unknown>)['grsJsonVersion'])
const SAMPLE_TEXT = readRepoFile(join(process.cwd(), 'sample-schedule', 'sample-small-website-renewal.en.xml'), 'utf8')
const LIMITS = { zoomMin: 0.02, zoomMax: 240, taskGroupLanesWidthWithoutTaskGroupPanel: 1000 }
const LAST_SAVED = '2026-12-25T10:00:00'

// Why: the partner's own WBS format, W-<UID> with WBSLevel 9, which no tree number can be mistaken for.
const OWN_FORMAT = SAMPLE_TEXT.replace(
  /<UID>(\d+)<\/UID>([\s\S]*?)<WBS>[^<]*<\/WBS>/g,
  (_whole, uid: string, between: string) => `<UID>${uid}</UID>${between}<WBS>W-${uid}</WBS><WBSLevel>9</WBSLevel>`,
)

// Why: summary tasks of the sample, each with its own task group: 1 Project Initiation, 8 Design (2), 16 Content (3).
const INITIATION = 1
const DESIGN = 8
const CONTENT = 16

const opened = (text: string): Document => {
  const read = documentFromJson(text, KNOWN_VERSION)
  if (!read.ok) throw new Error('premise: the template opens')
  return read.document
}

const imported = (text: string): Document => {
  const read = documentFromMspdi(text, opened(TEMPLATE_TEXT))
  if (!read.ok) throw new Error(`premise: the sample imports, was ${read.reason}`)
  return read.document
}

const edited = (document: Document, command: unknown): Document => {
  const result = editDocument(document, command as DocumentCommand, LIMITS, 'fixture default task group name')
  if (!result.ok) throw new Error(`premise: the edit is accepted, was ${JSON.stringify(result.refusals)}`)
  return result.document
}

const groupOf = (document: Document, uid: number): TaskGroup => {
  const found = (document.scheduleData.taskGroups ?? []).find((group) => group.representativeTaskUid === uid)
  if (found === undefined) throw new Error(`premise: task ${String(uid)} has its own task group`)
  return found
}

interface WrittenRow {
  readonly outline: string
  readonly wbs: string
  readonly level: string
  readonly wbsLevel: string
}

const rowsOf = (document: Document): ReadonlyMap<number, WrittenRow> => {
  const rows = new Map<number, WrittenRow>()
  for (const found of mspdiFromDocument(document, LAST_SAVED).text.matchAll(/<Task>([\s\S]*?)<\/Task>/g)) {
    const body = found[1] ?? ''
    const leaf = (name: string): string => body.match(new RegExp(`<${name}>([^<]*)</${name}>`))?.[1] ?? ''
    rows.set(Number(leaf('UID')), { outline: leaf('OutlineNumber'), wbs: leaf('WBS'), level: leaf('OutlineLevel'), wbsLevel: leaf('WBSLevel') })
  }
  return rows
}

const wbsChangedOf = (before: ReadonlyMap<number, WrittenRow>, after: ReadonlyMap<number, WrittenRow>): readonly number[] =>
  [...after].filter(([uid, row]) => before.get(uid)?.wbs !== row.wbs).map(([uid]) => uid)

const duplicatesOf = (rows: ReadonlyMap<number, WrittenRow>): readonly string[] => {
  const all = [...rows.values()].map((row) => row.wbs)
  return all.filter((wbs, index) => all.indexOf(wbs) !== index)
}

describe('CR-915 EX-2: a change of order alone keeps every carried WBS (PR 174, finding 2)', () => {
  // Spec: EX-2, DV-16, DV-17
  it('moving task group 3 to the top and back writes W-<UID> and WBSLevel 9 on every task', () => {
    const start = imported(OWN_FORMAT)
    const before = rowsOf(start)
    const away = edited(start, { type: 'moveTaskGroup', taskGroupId: groupOf(start, CONTENT).id, siblingIndex: 0 })
    const back = edited(away, { type: 'moveTaskGroup', taskGroupId: groupOf(start, CONTENT).id, siblingIndex: 2 })
    const after = rowsOf(back)
    expect([...after.values()].filter((row) => row.wbs.startsWith('W-')).length, 'premise: tasks were written').toBeGreaterThan(40)
    expect(wbsChangedOf(before, after)).toEqual([])
    expect([...after.values()].filter((row) => row.wbsLevel !== '9')).toEqual([])
  })

  // Spec: EX-2, DV-16
  it('keeps the WBS of groups 4 and 5, whose tasks are put in date order, when group 2 is indented and outdented back', () => {
    const start = imported(OWN_FORMAT)
    const before = rowsOf(start)
    expect(before.get(26)?.outline, 'premise: 4.4 starts before 4.2 in the file').toBe('4.4')
    const down = edited(start, {
      type: 'moveTaskGroup', taskGroupId: groupOf(start, DESIGN).id, parentTaskGroupId: groupOf(start, INITIATION).id, siblingIndex: 0,
    })
    const up = edited(down, { type: 'moveTaskGroup', taskGroupId: groupOf(start, DESIGN).id, siblingIndex: 1 })
    expect(wbsChangedOf(before, rowsOf(up))).toEqual([])
  })

  // Spec: EX-2, DV-16
  it('does not close up the WBS of the siblings left after leaf 1.1 is deleted', () => {
    const start = imported(OWN_FORMAT)
    const before = rowsOf(start)
    const after = rowsOf(edited(start, { type: 'deleteTask', taskUid: 2 }))
    expect(after.get(3)?.outline, 'premise: the path closed up').toBe('1.1')
    expect(wbsChangedOf(before, after)).toEqual([])
  })

  // Spec: EX-2, DV-16
  it('keeps both WBS when two sibling groups really swap, since tree parent and level hold', () => {
    const start = imported(OWN_FORMAT)
    const before = rowsOf(start)
    const after = rowsOf(edited(start, { type: 'moveTaskGroup', taskGroupId: groupOf(start, DESIGN).id, siblingIndex: 0 }))
    expect(after.get(DESIGN)?.outline, 'premise: the order changed').toBe('1')
    expect(wbsChangedOf(before, after)).toEqual([])
  })
})

const withCarriedWbs = (document: Document, wbsOf: ReadonlyMap<number, string>): Document => ({
  ...document,
  scheduleData: {
    ...document.scheduleData,
    tasks: (document.scheduleData.tasks ?? []).map((task) => {
      const wbs = wbsOf.get(task.uid)
      return wbs === undefined ? task : { ...task, grs: { ...task.grs, passthrough: { ...task.grs.passthrough, WBS: wbs } } }
    }),
  },
})

describe('CR-915 EX-2: a task whose tree parent or level changed gets the tree number, and no WBS is written twice', () => {
  // Spec: EX-2, DV-16, DV-17
  it('rebuilds the moved summary task and its children and keeps the tasks whose tree parent and level hold', () => {
    const start = imported(SAMPLE_TEXT)
    const moved = edited(start, {
      type: 'moveTaskGroup', taskGroupId: groupOf(start, CONTENT).id, parentTaskGroupId: groupOf(start, DESIGN).id, siblingIndex: 0,
    })
    const after = rowsOf(moved)
    const content = after.get(CONTENT)
    expect(content?.outline, 'premise: Content Preparation went under Design, after its 7 tasks').toBe('2.8')
    expect(content?.wbs, 'DV-16: a task whose parent changed gets the tree number').toBe('2.8')
    expect(content?.wbsLevel, 'DV-17: its WBSLevel is its OutlineLevel').toBe(content?.level)
    expect(after.get(17)?.wbs, 'DV-16: a child whose level changed gets the tree number').toBe(after.get(17)?.outline)
    expect(after.get(22)?.outline, 'premise: Build moved up one place').toBe('3')
    expect(after.get(22)?.wbs, 'Build kept its tree parent and level, so its carried WBS stays').toBe('4')
    expect(duplicatesOf(after), 'DV-16: no WBS is written twice').toEqual([])
  })

  // Spec: EX-2, DV-16
  it('rebuilds a kept task whose carried WBS a rebuilt one takes, and repeats until no WBS is written twice', () => {
    // Why: 9 (2.1) carries the text the moved task is rebuilt to, and 10 (2.2) carries the text 9 is then rebuilt to.
    const start = withCarriedWbs(imported(SAMPLE_TEXT), new Map([[9, '2.8'], [10, '2.1'], [11, 'own-eleven']]))
    const moved = edited(start, {
      type: 'moveTaskGroup', taskGroupId: groupOf(start, CONTENT).id, parentTaskGroupId: groupOf(start, DESIGN).id, siblingIndex: 0,
    })
    const after = rowsOf(moved)
    expect(after.get(CONTENT)?.wbs).toBe('2.8')
    expect(after.get(9)?.wbs, 'the kept sibling holding 2.8 is rebuilt to its tree number').toBe('2.1')
    expect(after.get(10)?.wbs, 'the next one holding 2.1 is rebuilt in turn').toBe('2.2')
    expect(after.get(11)?.wbs, 'a task no rebuilt text reaches keeps its carried WBS').toBe('own-eleven')
    expect(duplicatesOf(after), 'DV-16: no WBS is written twice').toEqual([])
  })
})

// Why: a nested summary task with its own task group, which the sample does not hold: Plan 1 > Screens 1.1 > Draft 1.1.1,
// and Build 2 > Coding 2.1; the WBS of each is its outline number.
const PLAN = 1
const SCREENS = 2
const DRAFT = 3
const BUILD = 4
const CODING = 5

const fileTask = (uid: number, name: string, outline: string, isSummary: boolean, week: string): string =>
  `<Task><UID>${String(uid)}</UID><ID>${String(uid)}</ID><Name>${name}</Name><WBS>${outline}</WBS>` +
  `<OutlineNumber>${outline}</OutlineNumber><OutlineLevel>${String(outline.split('.').length)}</OutlineLevel>` +
  `<Start>2026-04-${week}T08:00:00</Start><Finish>2026-04-${week}T17:00:00</Finish>` +
  `<Milestone>0</Milestone><Summary>${isSummary ? '1' : '0'}</Summary></Task>`

const WEEK_DAYS = [0, 1, 1, 1, 1, 1, 0]
  .map((working, index) => `<WeekDay><DayType>${String(index + 1)}</DayType><DayWorking>${String(working)}</DayWorking></WeekDay>`)
  .join('')

const NESTED_TEXT = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<Project xmlns="http://schemas.microsoft.com/project">',
  '<SaveVersion>12</SaveVersion><Name>Nested</Name><StartDate>2026-04-06T08:00:00</StartDate><MinutesPerDay>480</MinutesPerDay>',
  `<Calendars><Calendar><UID>1</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar><WeekDays>${WEEK_DAYS}</WeekDays></Calendar></Calendars>`,
  '<Tasks>',
  fileTask(PLAN, 'Plan', '1', true, '06'),
  fileTask(SCREENS, 'Screens', '1.1', true, '06'),
  fileTask(DRAFT, 'Draft', '1.1.1', false, '06'),
  fileTask(BUILD, 'Build', '2', true, '13'),
  fileTask(CODING, 'Coding', '2.1', false, '13'),
  '</Tasks>',
  '</Project>',
].join('\n')

const wbsOf = (rows: ReadonlyMap<number, WrittenRow>, uid: number): readonly [string, string] =>
  [rows.get(uid)?.wbs ?? '', rows.get(uid)?.wbsLevel ?? '']

describe('CR-915 EX-2: a task whose parent WBS is rebuilt is rebuilt too, from the root down (DV-16 condition 3)', () => {
  // Spec: EX-2, DV-16, DV-17
  it('moving Screens to the end under Build writes 2.2 with level 2 and Draft 2.2.1 with level 3, and keeps Build and Coding', () => {
    const start = imported(NESTED_TEXT)
    const after = rowsOf(edited(start, {
      type: 'moveTaskGroup', taskGroupId: groupOf(start, SCREENS).id, parentTaskGroupId: groupOf(start, BUILD).id, siblingIndex: 99,
    }))
    expect(wbsOf(after, SCREENS)).toEqual(['2.2', '2'])
    expect(wbsOf(after, DRAFT), 'DV-16 condition 3: the child of a rebuilt task is rebuilt, though its parent and level hold').toEqual(['2.2.1', '3'])
    expect([after.get(BUILD)?.wbs, after.get(CODING)?.wbs], 'a branch not touched keeps its WBS').toEqual(['2', '2.1'])
  })

  // Spec: EX-2, DV-16
  it('raising Screens one level, after Build, rebuilds Screens and Draft to their tree numbers and keeps Build and Coding', () => {
    const start = imported(NESTED_TEXT)
    const after = rowsOf(edited(start, { type: 'moveTaskGroup', taskGroupId: groupOf(start, SCREENS).id, siblingIndex: 99 }))
    expect(after.get(SCREENS)?.outline, 'premise: Screens went to the top level after Build').toBe('3')
    expect([after.get(SCREENS)?.wbs, after.get(DRAFT)?.wbs]).toEqual(['3', '3.1'])
    expect([after.get(BUILD)?.wbs, after.get(CODING)?.wbs]).toEqual(['2', '2.1'])
  })

  // Spec: EX-2, DV-16
  it('putting Screens first under Build rebuilds Coding, whose carried 2.1 the rebuilt Screens takes, and no WBS repeats', () => {
    const start = imported(NESTED_TEXT)
    // Why: no command puts a task group before the tasks of its parent group, so the tree is placed in the document.
    const tasks = (start.scheduleData.tasks ?? []).map((task) =>
      task.uid === SCREENS ? { ...task, parentTaskUid: BUILD, siblingIndex: -1 } : task)
    const after = rowsOf({ ...start, scheduleData: { ...start.scheduleData, tasks } })
    expect([after.get(SCREENS)?.wbs, after.get(DRAFT)?.wbs]).toEqual(['2.1', '2.1.1'])
    expect(wbsOf(after, CODING), 'the kept task holding the rebuilt text is rebuilt to its tree number').toEqual(['2.2', '2'])
    expect(after.get(BUILD)?.wbs).toBe('2')
    expect(duplicatesOf(after)).toEqual([])
  })

  // Spec: DV-16
  it('rebuilds a task with a carried WBS but no imported path when a rebuilt text meets its WBS', () => {
    const start = imported(NESTED_TEXT)
    // Why: Coding as a task GRS made, carrying a WBS and no #ImportedOutlineNumber.
    const tasks = (start.scheduleData.tasks ?? []).map((task) => {
      if (task.uid === SCREENS) return { ...task, parentTaskUid: BUILD, siblingIndex: -1 }
      if (task.uid !== CODING) return task
      return { ...task, grs: { ...task.grs, passthrough: { WBS: '2.1' } } }
    })
    const after = rowsOf({ ...start, scheduleData: { ...start.scheduleData, tasks } })
    expect(after.get(SCREENS)?.wbs).toBe('2.1')
    expect(after.get(CODING)?.wbs, 'GRS never writes the rebuilt 2.1 twice').toBe('2.2')
  })

  // Spec: DV-16
  it('keeps a WBS the file itself wrote twice while no rebuilt text meets it', () => {
    const doubled = NESTED_TEXT.replace('<WBS>2.1</WBS>', '<WBS>1.1.1</WBS>')
    const after = rowsOf(imported(doubled))
    expect([after.get(DRAFT)?.wbs, after.get(CODING)?.wbs], 'the partner wrote the repeat, not GRS').toEqual(['1.1.1', '1.1.1'])
  })
})
