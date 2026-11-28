// Contract tests: command values carry their column names, and PI-39 drops the grab axis type.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { shell, taskGroupDocument, taskOf, TEMPLATE, type ShellBench } from '../unit/cr-541-stage'
import { readStateMachineView } from './state-machine-manuscript'

const SOURCE = join(process.cwd(), 'docs', 'spec', '_source')
const readJson = (name: string): any => JSON.parse(readRepoFile(join(SOURCE, name), 'utf8'))

const COMMANDS = readJson('document-commands.json')
const ERD = readJson('erd.json')
const SETTINGS = readJson('settings.json')
const PUBLISHED = readJson('published-entries.json')
const MACHINES = readStateMachineView()

// Spec: T-058
// Why: a beta column may hold its own columns (Task.grs.taskGroupId, CR-851); every level is a row of T-058.
const AT_NAMES = new Map<string, string>()
const collectColumns = (columns: readonly any[]): void => {
  for (const column of columns) {
    AT_NAMES.set(`AT-${column.seat}`, column.name)
    collectColumns(column.columns ?? [])
  }
}
for (const entity of ERD.entities) collectColumns(entity.columns ?? [])

// Spec: T-202
const S_NAMES = new Map<string, string>()
for (const block of SETTINGS.blocks) {
  if (block.id !== 'T-202' && block.id !== 'T-203') continue
  for (const row of block.rows ?? []) S_NAMES.set(row.id, String(row.key).replace(/`/g, '').split('.').pop() as string)
}

const columnNameOf = (row: string): string | undefined => AT_NAMES.get(row) ?? S_NAMES.get(row)

const NOT_RENAMED = new Set([
  // Why: the command that makes a box names it as every command on that box does.
  'CM-46.commentBoxId',
  'CM-52.highlightBoxId',
  'CM-39.workingDayTypes',
  // Why: setCommentBoxBodyOffsetPx's dx / dy and the AnnotationAnchor shape are gone in beta: setCommentBoxBodyOffsetPx is folded into editCommentBox
  // set.bodyOffsetPx (JDG-3267) and the anchor is the stored leaderTarget itself (ET-22), so no exception is left there.
])

interface CommandValue {
  readonly where: string
  readonly name: string
  readonly column: unknown
}

function valuesOfManuscript(): CommandValue[] {
  const found: CommandValue[] = []
  for (const row of COMMANDS.rows) {
    for (const value of row.values) found.push({ where: row.id, name: value.name, column: value.column })
  }
  for (const shape of COMMANDS.shapes) {
    const fields = shape.variants !== undefined ? shape.variants.flatMap((v: any) => v.fields) : shape.fields
    for (const field of fields) found.push({ where: shape.name, name: field.name, column: field.column })
  }
  return found
}

describe('CR-776 -- the manuscript: a value that writes one column carries that column name', () => {
  const values = valuesOfManuscript()
  const oneColumn = values.filter((v) => typeof v.column === 'string')

  it('the manuscripts are read: every single-column value points at a row the sources hold', () => {
    // Why: beta folds the one-column setters into nine edit commands (93 -> 49 commands, JDG-3267), whose set keys are
    // the column names themselves; the named commands keep 40 single-column values.
    expect(oneColumn.length).toBeGreaterThanOrEqual(40)
    for (const value of oneColumn) {
      expect(columnNameOf(value.column as string), `${value.where}.${value.name} points at ${String(value.column)}`).toBeDefined()
    }
  })

  it('every value naming exactly one AT-/S- row is named after it, but for the CR-776 section 4 words', () => {
    const wrong: string[] = []
    for (const value of oneColumn) {
      if (NOT_RENAMED.has(`${value.where}.${value.name}`)) continue
      const expected = columnNameOf(value.column as string)
      if (value.name !== expected) wrong.push(`${value.where}.${value.name} writes ${String(value.column)} = ${expected}`)
    }
    expect(wrong).toEqual([])
  })

  it('the words section 4 leaves alone still exist (so the exception list is not stale)', () => {
    for (const word of NOT_RENAMED) {
      expect(
        values.find((v) => `${v.where}.${v.name}` === word),
        word,
      ).toBeDefined()
    }
  })

  it('a value writing several columns (a list of rows) is out of scope and exists only in that form', () => {
    expect(values.filter((v) => Array.isArray(v.column)).length).toBeGreaterThan(0)
  })

  it('CR-776 section 2: the 19 renamed values carry their new names and point at the named column', () => {
    // Why: the beta carrier of each value. A folded setter lives on as a set key of its edit command (CM-104..CM-112,
    // JDG-3267), and the column is named as beta names it (MAPPING / renames.tsv: fadeInDays -> startSlopeCalendarDays,
    // milestoneGlyph -> milestoneShape, stackDirection -> taskPlacementDirection, fontSizeStep -> fontSizePreset,
    // displayScale -> displayScaleRatio, displayTimeZones -> additionalTimeZones, the tolerance in working days,
    // themeHue moved to the settings S-73). HighlightRange is unwrapped into CM-52 (firstDay / lastDay).
    const renamed: [string, string, string, string][] = [
      ['CM-104', 'date', 'statusDate', 'AT-13'],
      ['CM-111', 'hue', 'themeHue', 'S-73'],
      ['CM-105', 'days', 'startSlopeCalendarDays', 'AT-40'],
      ['CM-105', 'days', 'finishSlopeCalendarDays', 'AT-41'],
      ['CM-105', 'parentUid', 'parentTaskUid', 'AT-25'],
      ['CM-106', 'glyph', 'milestoneShape', 'AT-101'],
      ['CM-26', 'label', 'name', 'AT-53'],
      ['CM-107', 'label', 'name', 'AT-53'],
      ['CM-107', 'minHeight', 'minHeightPx', 'AT-59'],
      ['CM-111', 'direction', 'taskPlacementDirection', 'S-58'],
      ['CM-111', 'scale', 'fontSizePreset', 'S-70'],
      ['CM-111', 'monochrome', 'isThemeMonochrome', 'S-74'],
      ['CM-111', 'scale', 'displayScaleRatio', 'S-234'],
      ['CM-111', 'workingDays', 'parentTaskProgressToleranceWorkingDays', 'S-487'],
      ['CM-94', 'timeZone', 'scheduleDataTimeZone', 'AT-157'],
      ['CM-111', 'timeZone', 'viewTimeZone', 'S-574'],
      ['CM-111', 'timeZones', 'additionalTimeZones', 'S-575'],
      ['CM-52', 'startDate', 'firstDay', 'AT-117'],
      ['CM-52', 'endDate', 'lastDay', 'AT-118'],
    ]
    const setKeysOf = (where: string): readonly string[] =>
      ((COMMANDS.rows.find((row: any) => row.id === where)?.edit?.set ?? []) as readonly string[]).map((pointer) => pointer.split('/').pop() as string)
    for (const [where, oldName, newName, column] of renamed) {
      const names = [...values.filter((v) => v.where === where).map((v) => v.name), ...setKeysOf(where)]
      expect(names, `${where} carries ${newName}`).toContain(newName)
      expect(names, `${where} no longer carries ${oldName}`).not.toContain(oldName)
      const value = values.find((v) => v.where === where && v.name === newName)
      // Why: an edit command's set key is the column name itself, so its column is checked by the name it writes.
      if (value === undefined) expect(columnNameOf(column), `${where}.${newName}`).toBe(newName)
      else expect(value.column, `${where}.${newName}`).toBe(column)
    }
  })
})

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

function stage(): { api: AgentApi; bench: ShellBench } {
  const document = taskGroupDocument([
    { id: 'g1', parentId: null },
    { id: 'g2', parentId: null },
  ])
  const tasks = document.scheduleData.tasks as Record<string, unknown>[]
  document.scheduleData.tasks = [tasks[0], taskOf(2, { grs: { taskGroupId: 'g2' } })]
  const bench = shell(document)
  benches.push(bench)
  const api = installAgentApi({
    ...bench.loop.agentApiSeams(),
    writerName: 'cr-776 tester',
    $schema: TEMPLATE['$schema'],
    schemaVersion: TEMPLATE.schemaVersionUtc,
  } as never)
  return { api, bench }
}

const write = (api: AgentApi, commands: readonly unknown[]) =>
  api.applyCommands({ expectedStamp: api.readStamp(), commands: commands as never })

const documentOf = (bench: ShellBench): any => bench.loop.document()
const groupName = (bench: ShellBench): unknown => documentOf(bench).scheduleData.taskGroups.find((g: any) => g.id === 'g1').name
const fadeIn = (bench: ShellBench): unknown => documentOf(bench).scheduleData.tasks.find((t: any) => t.uid === 1).grs.startSlopeCalendarDays

// Why: the beta carriers of the alpha setters (JDG-3267): each sample sends its edit command with the value under set.
interface Sample {
  readonly title: string
  readonly type: string
  readonly target: Record<string, unknown>
  readonly newName: string
  readonly oldName: string
  readonly value: unknown
  readonly read: (bench: ShellBench) => unknown
  // Why: where the key sits inside set; the slope days sit under grs (JDG-3732).
  readonly setOf?: (name: string, value: unknown) => Record<string, unknown>
}

const setWith = (sample: Sample, name: string): Record<string, unknown> =>
  (sample.setOf ?? ((key: string, value: unknown) => ({ [key]: value })))(name, sample.value)

const SAMPLES: Sample[] = [
  { title: 'editTaskGroup set.name (was setTaskGroupName label) -> AT-53', type: 'editTaskGroup', target: { taskGroupId: 'g1' }, newName: 'name', oldName: 'label', value: 'Renamed group', read: groupName },
  { title: 'editProject set.statusDate (was setStatusDate date) -> AT-13', type: 'editProject', target: {}, newName: 'statusDate', oldName: 'date', value: '2026-04-08T00:00:00', read: (b) => documentOf(b).scheduleData.project.statusDate },
  // Why: the beta hue is a T-305 name (JDG-3541); green stands for an angle the template does not hold.
  { title: 'editDocumentSettings set.themeHue (was setThemeHue hue) -> S-73', type: 'editDocumentSettings', target: {}, newName: 'themeHue', oldName: 'hue', value: 'green', read: (b) => documentOf(b).documentSettings.themeHue },
  { title: 'editTask set.grs.startSlopeCalendarDays (was setTaskFadeInDays days) -> AT-40', type: 'editTask', target: { taskUid: 1 }, newName: 'startSlopeCalendarDays', oldName: 'days', value: 2, read: fadeIn, setOf: (key, value) => ({ grs: { [key]: value } }) },
  // Why: the display scale 125 percent is the ratio 1.25 (MAPPING displayScale).
  { title: 'editDocumentSettings set.displayScaleRatio (was setDisplayScale scale) -> S-234', type: 'editDocumentSettings', target: {}, newName: 'displayScaleRatio', oldName: 'scale', value: 1.25, read: (b) => documentOf(b).documentSettings.displayScaleRatio },
]

describe('CR-776 -- applyCommands (AM-7): the new name is accepted and lands, the old name is refused', () => {
  it.each(SAMPLES)('$title: the new name is accepted and the column holds the value', (sample) => {
    const { api, bench } = stage()
    expect(sample.read(bench), 'the sample value differs from the starting one').not.toEqual(sample.value)
    const outcome = write(api, [{ type: sample.type, ...sample.target, set: setWith(sample, sample.newName) }])
    expect(outcome.isAccepted).toBe(true)
    expect(sample.read(bench)).toEqual(sample.value)
  })

  it.each(SAMPLES)('$title: the old name is refused as malformedRequest and the document is unchanged', (sample) => {
    const { api, bench } = stage()
    const documentBefore = JSON.stringify(documentOf(bench))
    const stampBefore = JSON.stringify(api.readStamp())
    const outcome = write(api, [{ type: sample.type, ...sample.target, set: setWith(sample, sample.oldName) }])
    expect(outcome.isAccepted).toBe(false)
    if (outcome.isAccepted) return
    expect(outcome.refusal.reason).toBe('malformedRequest')
    expect(JSON.stringify(documentOf(bench))).toBe(documentBefore)
    expect(JSON.stringify(api.readStamp())).toBe(stampBefore)
  })

  it('both names at once are refused too (the old name is a value the command does not carry)', () => {
    const { api, bench } = stage()
    const documentBefore = JSON.stringify(documentOf(bench))
    const outcome = write(api, [{ type: 'editTaskGroup', taskGroupId: 'g1', set: { name: 'New', label: 'Old' } }])
    expect(outcome.isAccepted).toBe(false)
    if (outcome.isAccepted) return
    expect(outcome.refusal.reason).toBe('malformedRequest')
    expect(JSON.stringify(documentOf(bench))).toBe(documentBefore)
  })
})

describe('CR-778 -- table T-064 PI-39 drops GrabbedVerticalAxis; the grab state machine carries no axis', () => {
  it('no entry of PI-39 is named GrabbedVerticalAxis, and the printed table does not mention it', () => {
    const row = PUBLISHED.rows.find((one: any) => one.id === 'PI-39')
    expect(row, 'PI-39 still exists').toBeDefined()
    expect(row.members.map((m: any) => m.name)).not.toContain('GrabbedVerticalAxis')
    expect(JSON.stringify(PUBLISHED)).not.toContain('GrabbedVerticalAxis')
    const table = readRepoFile(join(process.cwd(), 'docs', 'spec', '_assets', 'tbl-published-entries.md'), 'utf8')
    expect(table).not.toContain('GrabbedVerticalAxis')
  })

  it('taskGroupGrabStateMachine has three states, carries no value, and names no axis', () => {
    let machine: any = null
    for (const region of MACHINES.regions) {
      for (const one of region.machines ?? []) if (one.name === 'taskGroupGrabStateMachine') machine = one
    }
    expect(machine, 'taskGroupGrabStateMachine is in state-machines.json').not.toBeNull()
    // Why: grabPressed and carrying sit under the composite state grabbed, so the three states
    // are the leaves.
    expect(machine.states.map((s: any) => s.key)).toEqual(['notGrabbed', 'grabbed', 'grabbed.grabPressed', 'grabbed.carrying'])
    const leaves = machine.states.filter((s: any) => !machine.states.some((t: any) => t.parent === s.key))
    expect(leaves.map((s: any) => s.key)).toEqual(['notGrabbed', 'grabbed.grabPressed', 'grabbed.carrying'])
    for (const state of machine.states) expect(state.carries, state.key).toEqual([])
    expect(JSON.stringify(machine).toLowerCase()).not.toContain('axis')
  })
})
