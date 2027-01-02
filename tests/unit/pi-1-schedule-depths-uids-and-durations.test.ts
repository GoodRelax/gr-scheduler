// File: pi-1-schedule-depths-uids-and-durations.test: PI-1 spec-only tests: Schedule's published taskGroupDepthOf, nextIssuedUid, wbsNestingOf and isoDurationTextOfMinutes.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  isoDurationTextOfMinutes,
  nextIssuedUid,
  taskGroupDepthOf,
  wbsNestingOf,
  type Task,
  type TaskGroup,
} from '../../src/entity/document-model/schedule/schedule'

const SPEC = join(process.cwd(), 'docs', 'spec')
const SETTINGS_TABLE = readRepoFile(join(SPEC, '_assets', 'tbl-settings.md'), 'utf8')
const REQUIREMENTS = readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8')
const DESIGN = readRepoFile(join(SPEC, '05-07-design.md'), 'utf8')
const ERD_DETAIL = readRepoFile(join(SPEC, '_assets', 'fig-erd-detail.md'), 'utf8')

interface PublishedRow {
  readonly id: string
  readonly members: readonly { readonly name?: string; readonly note?: { readonly ja?: readonly string[] } }[]
}

const PUBLISHED = JSON.parse(readRepoFile(join(SPEC, '_source', 'published-entries.json'), 'utf8')) as {
  readonly rows: readonly PublishedRow[]
}

/** @purity pure */
function noteOf(rowId: string, name: string): string {
  const member = PUBLISHED.rows.find((row) => row.id === rowId)?.members.find((one) => one.name === name)
  if (member === undefined) throw new Error(`premise: ${rowId} publishes ${name}`)
  return (member.note?.ja ?? []).join('')
}

// Spec: PI-1, S-125, S-115, AT-20, IV-4, EX-9
const PI_1_DEPTH_TOP = 'タスクグループの深さ（最上位が 1）。'
const PI_1_DEPTH_RING = '親が循環していても、タスクグループの数より 1 回多く辿ったところで止まる'
const PI_1_NEXT_UID = '次に発行する `uid`（`highestIssuedUid` に 1 を足した数）。'
const PI_1_WBS = 'タスクの WBS の木の深さと親の循環（`IV-4`）。'
const PI_1_DURATION = '働く分の長さを期間の字にする（`EX-9`）'
const S_125_ROOT = '`parentId` が `null` の `TaskGroup` が深さ 1 である'
const S_115_ROOT = '`parentTaskUid` が `null` の `Task` が深さ 1 である'
const AT_20_HIGHEST = '発番済みの `uid` の最大値。'
const IV_4_NO_RING = '`Task.parentTaskUid` がたどる親タスクと子タスクの関係が循環しないこと'
// Spec: EX-9
const EX_9_FORM = '`GRS` が期間や作業時間を計算したとき、`GRS` は、時・分・秒をすべて含む `PTnHnMnS` の形で時間の量を書くこと（`EX-12` の `ManualDuration` を除く）。'
const EX_9_PRESERVED_FORMAT = '`GRS` は、`EX-4` で書式を保つ時間の量を元の字面で書くこと。'

/** @purity pure */
function group(id: string, parentTaskGroupId: string | null): TaskGroup {
  return { id, name: id, ...(parentTaskGroupId === null ? {} : { parentTaskGroupId }) } as TaskGroup
}

/** @purity pure */
function byIdOf(groups: readonly TaskGroup[]): ReadonlyMap<string, TaskGroup> {
  return new Map(groups.map((one) => [one.id, one]))
}

/** @purity pure */
function task(uid: number, parentTaskUid: number | null): Task {
  return { uid, ...(parentTaskUid === null ? {} : { parentTaskUid }) } as unknown as Task
}

describe('PI-1: the rows the specification states', () => {
  it('the published row and the manuscripts hold the sentences these cases read', () => {
    expect(noteOf('PI-1', 'taskGroupDepthOf')).toContain(PI_1_DEPTH_TOP)
    expect(noteOf('PI-1', 'taskGroupDepthOf')).toContain(PI_1_DEPTH_RING)
    expect(noteOf('PI-1', 'nextIssuedUid')).toContain(PI_1_NEXT_UID)
    expect(noteOf('PI-1', 'wbsNestingOf')).toContain(PI_1_WBS)
    expect(noteOf('PI-1', 'isoDurationTextOfMinutes')).toContain(PI_1_DURATION)
    expect(SETTINGS_TABLE).toContain(S_125_ROOT)
    expect(SETTINGS_TABLE).toContain(S_115_ROOT)
    expect(ERD_DETAIL).toContain(AT_20_HIGHEST)
    expect(DESIGN).toContain(IV_4_NO_RING)
    // Spec: EX-9
    expect(REQUIREMENTS).toContain(EX_9_FORM)
    expect(REQUIREMENTS).toContain(EX_9_PRESERVED_FORMAT)
  })
})

// Spec: PI-1, S-125
describe('PI-1 taskGroupDepthOf: a top task group is depth 1 and each parent adds one', () => {
  const groups = [group('child', 'top'), group('top', null), group('grandchild', 'child'), group('other', null)]
  const byId = byIdOf(groups)

  it('counts the root as 1, its child as 2 and its grandchild as 3, whatever the array order', () => {
    expect(groups.map((one) => [one.id, taskGroupDepthOf(byId, one)])).toEqual([
      ['child', 2],
      ['top', 1],
      ['grandchild', 3],
      ['other', 1],
    ])
  })

  it('stops on a ring of parents and answers a finite depth', () => {
    const ring = [group('a', 'b'), group('b', 'a'), group('self', 'self')]
    const ringById = byIdOf(ring)
    for (const one of ring) expect(Number.isFinite(taskGroupDepthOf(ringById, one))).toBe(true)
  })
})

// Spec: PI-1, AT-20
describe('PI-1 nextIssuedUid: the highest issued uid plus 1', () => {
  it('answers highestIssuedUid + 1 at the bottom, in the middle and below the top of the range', () => {
    expect(nextIssuedUid({ highestIssuedUid: 0 })).toBe(1)
    expect(nextIssuedUid({ highestIssuedUid: 100 })).toBe(101)
    expect(nextIssuedUid({ highestIssuedUid: 2147483646 })).toBe(2147483647)
  })
})

// Spec: PI-1, IV-4, S-115, IMPS-931
describe('PI-1 wbsNestingOf: the depth of the WBS tree and its rings of parents', () => {
  it('counts a task with no parent as depth 1 and a child one deeper, whatever the array order', () => {
    const nesting = wbsNestingOf([task(3, 2), task(1, null), task(2, 1), task(4, null)])
    expect(nesting.rings).toEqual([])
    expect([1, 2, 3, 4].map((uid) => nesting.depthByKey.get(uid))).toEqual([1, 2, 3, 1])
  })

  it('reports a ring of parents once, naming the tasks on it, and still measures the tasks off the ring', () => {
    const nesting = wbsNestingOf([task(5, 6), task(6, 5), task(7, null), task(8, 7)])
    expect(nesting.rings).toHaveLength(1)
    expect([...(nesting.rings[0] ?? [])].sort((a, b) => a - b)).toEqual([5, 6])
    expect(nesting.depthByKey.get(7)).toBe(1)
    expect(nesting.depthByKey.get(8)).toBe(2)
  })

  it('reports a task that is its own parent as a ring', () => {
    const nesting = wbsNestingOf([task(9, 9)])
    expect(nesting.rings).toEqual([[9]])
  })

  it('reads no task as no depth and no ring', () => {
    const nesting = wbsNestingOf([])
    expect(nesting.depthByKey.size).toBe(0)
    expect(nesting.rings).toEqual([])
  })
})

// Spec: PI-1, EX-9
describe('PI-1 isoDurationTextOfMinutes: working minutes as PTnHnMnS with hours, minutes and seconds always written', () => {
  it('writes all three parts, zero included', () => {
    expect(isoDurationTextOfMinutes(0)).toBe('PT0H0M0S')
    expect(isoDurationTextOfMinutes(30)).toBe('PT0H30M0S')
    expect(isoDurationTextOfMinutes(60)).toBe('PT1H0M0S')
    expect(isoDurationTextOfMinutes(90)).toBe('PT1H30M0S')
    expect(isoDurationTextOfMinutes(480)).toBe('PT8H0M0S')
  })

  it('keeps counting hours past a day, since no day, month or year part is written', () => {
    expect(isoDurationTextOfMinutes(1500)).toBe('PT25H0M0S')
    expect(isoDurationTextOfMinutes(6000)).toBe('PT100H0M0S')
    for (const minutes of [0, 1, 59, 61, 1439, 1441, 2400, 525600]) {
      expect(isoDurationTextOfMinutes(minutes)).toMatch(/^PT\d+H\d+M\d+S$/)
    }
  })
})
