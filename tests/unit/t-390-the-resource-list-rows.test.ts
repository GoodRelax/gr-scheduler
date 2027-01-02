// File: t-390-the-resource-list-rows.test: Tables T-390 and T-370 (FR-099): the Resource List deletes imported assignees, edits nothing else and follows the document.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromMspdi } from '../../src/adapter/document-codec/document-codec'
import type { ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import { specTable } from '../contract/spec-table'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { keyOf, pointerOf, rowOf, shell, taskGroupDocument, TEMPLATE, type ShellBench } from './cr-541-stage'

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

// Spec: IC-62, IC-66, IC-68, IC-71, T-371
const OPEN_LIST = rowOf('T-109', 'IC-62').id
const DELETE_CHOSEN = rowOf('T-109', 'IC-66').id
const CHOOSE = rowOf('T-109', 'IC-68').id
const REPLACE = rowOf('T-109', 'IC-71').id
const LIST_COLUMNS = specTable('T-371').rows.map((one) => one.id)

const SMALL_SAMPLE = readFileSync(join(process.cwd(), 'sample-schedule', 'sample-small-website-renewal.en.xml'), 'utf8')

const press = (built: ShellBench, part: string, entry: string, resourceUid: number | null = null): void => {
  built.aim({ part, entry, format: null, taskGroupId: null, resourceUid, dividerPanel: null, notificationDismissKey: null } as ScreenPart)
  built.click(80, 120)
  built.aim(null)
}
const openList = (built: ShellBench): void => press(built, 'Command Palette', OPEN_LIST)

type ListRow = { key: number | string; cells: readonly string[]; [more: string]: unknown }
const rowsOf = (built: ShellBench): readonly ListRow[] => (built.last().resourceList?.rows ?? []) as unknown as readonly ListRow[]
const resourceUids = (built: ShellBench): readonly number[] =>
  ((built.loop.document().scheduleData as unknown as { resources?: { uid: number }[] }).resources ?? []).map((one) => one.uid)
// Why: an Agent API write asks for a frame the bench only runs on its next input.
const named = (built: ShellBench, uid: number): readonly string[] => {
  built.send(pointerOf('move', 5, 790))
  return rowsOf(built).find((one) => one.key === uid)?.cells ?? []
}

// Why: the reading of an imported file settles over later turns; yield turns until the screen shows what is awaited.
const until = async (built: ShellBench, isThere: () => boolean): Promise<void> => {
  for (let turn = 0; turn < 200 && !isThere(); turn += 1) {
    await new Promise((done) => setTimeout(done, 0))
    built.send(pointerOf('move', 5, 790))
  }
}

const apiOf = (built: ShellBench) => installAgentApi({ ...built.loop.agentApiSeams(), writerName: 't-390', schemaVersion: TEMPLATE.grsJsonVersion } as never)

describe('T-390 -- the Resource List deletes an assignee that came in by an import', () => {
  // Spec: IMPS-277
  it('IMPS-277: an assignee read from an MSPDI file is chosen and deleted like any other', () => {
    const decoded = documentFromMspdi(SMALL_SAMPLE, taskGroupDocument([{ id: 'g1', parentId: null }]) as never) as { ok: boolean; document?: unknown }
    expect(decoded.ok, 'premise: the sample reads').toBe(true)
    const built = shell(decoded.document as Record<string, unknown>)
    benches.push(built)
    const before = resourceUids(built)
    expect(before.length, 'premise: the sample brings assignees').toBeGreaterThan(0)
    const gone = before[0] as number
    openList(built)
    press(built, 'Resource List', CHOOSE, gone)
    press(built, 'Resource List', DELETE_CHOSEN)
    if (built.last().confirmation !== null) built.send(keyOf('Y'))
    expect(resourceUids(built)).toEqual(before.filter((one) => one !== gone))
  })
})

describe('T-390 -- the Resource List edits no attribute of an assignee', () => {
  // Spec: IMPS-283
  it('IMPS-283: the list carries the T-371 columns only, and a row offers no entrance but its choice', () => {
    const built = shell(taskGroupDocument([{ id: 'g1', parentId: null }], {}, { resources: [{ uid: 41, name: 'Anna', type: 1, isCostResource: false }] }))
    benches.push(built)
    openList(built)
    const columns = (built.last().resourceList?.columns ?? []) as unknown as readonly { column: string }[]
    expect(columns.map((one) => one.column).sort()).toEqual([...LIST_COLUMNS].sort())
    const anna = rowsOf(built).find((one) => one.key === 41)
    expect(anna, 'premise: Anna is listed').toBeDefined()
    const entrances = JSON.stringify(anna).match(/"icon":"IC-\d+"/g) ?? []
    expect([...new Set(entrances)]).toEqual(['"icon":"' + CHOOSE + '"'])
  })
})

describe('T-370 -- the Resource List follows the document', () => {
  // Spec: RO-8
  it('RO-8: the rows are built again after an edit, an undo and a replacement of the document', async () => {
    const built = shell(taskGroupDocument([{ id: 'g1', parentId: null }], {}, { resources: [{ uid: 41, name: 'Anna', type: 1, isCostResource: false }] }))
    benches.push(built)
    const api = apiOf(built)
    openList(built)
    expect(named(built, 41), 'premise').toContain('Anna')
    api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editResource', resourceUid: 41, set: { name: 'Anna B' } }] } as never)
    expect(named(built, 41), 'an edit').toContain('Anna B')
    api.undoEdit(api.readStamp())
    expect(named(built, 41), 'an undo').toContain('Anna')
    expect(named(built, 41)).not.toContain('Anna B')
    const replacement = taskGroupDocument([{ id: '5c390000-0000-4000-8000-000000000009', parentId: null }], {}, { resources: [{ uid: 77, name: 'Boris', type: 1, isCostResource: false }] })
    const outcome = (await api.importDocument({ grsJsonText: JSON.stringify(grsJsonFileOf(replacement)) })) as { isAccepted: boolean }
    expect(outcome.isAccepted, 'premise: the document was replaced').toBe(true)
    // Why: AM-8 asks the person the three ways of OP-3 first; IC-71 replaces.
    await until(built, () => built.last().openModal?.surface === 'Open As Dialog')
    expect(built.last().openModal?.surface, 'premise: AM-8 asks how to open').toBe('Open As Dialog')
    press(built, 'Open As Dialog', REPLACE)
    await until(built, () => built.last().confirmation !== null || resourceUids(built).includes(77))
    if (built.last().confirmation !== null) built.send(keyOf('Y'))
    await until(built, () => resourceUids(built).includes(77))
    expect(resourceUids(built), 'premise').toEqual([77])
    expect(rowsOf(built).filter((one) => typeof one.key === 'number').map((one) => one.key), 'a replacement').toEqual([77])
  })
})
