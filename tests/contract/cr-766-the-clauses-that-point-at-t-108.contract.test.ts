// CR-766 spec-only tests: the MUST clauses that point at table T-108 follow it to tbl-document-commands.md, and still hold.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { editDocument, type DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import type { SettingsLimits } from '../../src/use-case/edit-document/edit-document-settings'
import { taskGroupDocument } from '../unit/cr-541-stage'
import { printedCommands } from './cr-766-printed-commands'
import { specTable, unbroken } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))

// Spec: FR-019, CM-46, IMPS-853
const CM_46_FIVE_NULLS =
  'コメントボックスを置くとき（`_assets/tbl-document-commands.md` の 表 T-108 の `CM-46`）、`GRS` は、6 列を `null` とすること。'
// Spec: FR-057, CM-39
const CM_39_WRITER_ALIGNS =
  '`CM-39`（`_assets/tbl-document-commands.md` の 表 T-108）を受けて文書へ書く側は、例外日の `fromDate` ／ `toDate` のうち、足した行と日の動いた列だけを `WT-6` ／ `WT-7` の時刻で書くこと。'
// Spec: UF-16
const UF_16_ONLY_UNIT = '例外日の日付の時刻を揃えるのは本ユニットだけである（`_assets/tbl-document-commands.md` の `CM-39`）。'

// Why: the beta home of each of the five alpha look columns, the value an alpha null there is read as
// (tools/grs-json-converter/MAPPING.md), and the T-058 row of the CommentBoxStyle property that holds it (beta folds
// the five columns into stroke AT-148, fill AT-150 and font.color AT-152; the alpha width column is retired for AT-104, AT-151 is Paint.opacityPercent).
const FIVE_LOOK_FIELDS = [
  ['style.stroke.color', { type: 'theme' }, 'AT-148'],
  ['style.stroke.widthPx', 1, 'AT-148'],
  ['style.fill.color', { type: 'theme' }, 'AT-150'],
  ['style.fill.opacityPercent', 100, 'AT-150'],
  ['style.font.color', { type: 'theme' }, 'AT-152'],
] as const
const FIVE_LOOK_COLUMNS = [...new Set(FIVE_LOOK_FIELDS.map(([, , column]) => column))]
const valueAt = (from: unknown, path: string): unknown =>
  path.split('.').reduce<unknown>((at, step) => (at as Record<string, unknown> | undefined)?.[step], from)

const GROUP = 'aaaaaaaa-0000-4000-8000-000000000001'
const BOX = 'bbbbbbbb-0000-4000-8000-000000000001'
const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupAreaWidthWithoutPanels: 982 }

const { commands } = printedCommands()
const commandOf = (id: string) => commands.find((command) => command.id === id)
const documentWithOneGroup = (): Document => taskGroupDocument([{ id: GROUP, parentId: null }]) as unknown as Document

describe('FR-019 (MUST): a comment box is placed (CM-46) with its five look columns null', () => {
  it('the requirement still says so, pointing at table T-108 in its printed file', () => {
    expect(REQUIREMENTS).toContain(CM_46_FIVE_NULLS)
  })

  it('CM-46 createCommentBox carries no value for any of the five columns -- it has nothing to put there but null', () => {
    const create = commandOf('CM-46')
    expect(create?.name).toBe('createCommentBox')
    const pointers = [...(create?.values ?? []), ...(create?.values.flatMap((value) => value.fields) ?? [])].map((value) => value.pointer)
    for (const column of FIVE_LOOK_COLUMNS) expect(pointers).not.toContain(column)
  })

  it('each of the five columns has its own command in the table, so a value is set only after the box is placed', () => {
    for (const column of FIVE_LOOK_COLUMNS) {
      // Why: a beta edit row names the column on its set line (CM-109 editCommentBox), not as a value of its own.
      const setters = commands.filter((command) =>
        command.values.some((value) => value.pointer === column || (value.name === 'set' && value.listed.includes(column))),
      )
      expect(setters.map((command) => command.group), column).toEqual(['`CommentBox`'])
    }
  })

  it('a comment box placed by CM-46 holds null in all five columns', () => {
    const command: DocumentCommand = {
      type: 'createCommentBox',
      commentBoxId: BOX,
      leaderTarget: { type: 'freePoint', dateTime: '2026-04-08T00:00:00', taskGroupId: GROUP, taskGroupTopOffsetPercent: 50 },
    }
    const result = editDocument(documentWithOneGroup(), command, LIMITS, 'row')
    if (!result.ok) throw new Error(`CM-46 was refused: ${JSON.stringify(result.refusals)}`)
    const placed = result.document.scheduleData.commentBoxes?.find((box) => box.id === BOX)
    expect(placed).toBeDefined()
    for (const [field, unchosen] of FIVE_LOOK_FIELDS) expect(valueAt(placed, field), field).toEqual(unchosen)
  })
})

describe('FR-057 (MUST): the side that writes CM-39 into the document sets the times of an exception day', () => {
  it('the requirement still says so, pointing at table T-108 in its printed file', () => {
    expect(REQUIREMENTS).toContain(CM_39_WRITER_ALIGNS)
  })

  it('UF-16 says edit-calendar.ts is the one unit that aligns them, pointing at the same file', () => {
    const row = specTable('T-075').rows.find((one) => one.id === 'UF-16')
    expect(unbroken(row?.cells.join(' ') ?? '')).toContain(UF_16_ONLY_UNIT)
  })

  it('CM-39 setCalendar carries the exception days as the Calendar.exceptions column, and says the writer aligns their times', () => {
    const calendar = commandOf('CM-39')
    expect(calendar?.name).toBe('replaceCalendarRules')
    const exceptions = calendar?.values.find((value) => value.name === 'exceptions')
    expect([exceptions?.role, exceptions?.writes, exceptions?.pointer]).toEqual(['column', 'Calendar.exceptions', 'AT-71'])
    expect(calendar?.carries).toContain('例外日の `fromDate` ／ `toDate` の時刻は、本命令を受けて文書へ書く側が揃える')
    expect(calendar?.carries).toContain('`FR-057` の 表 T-350')
  })

  it('an exception day added by CM-39 is written from WT-6 00:00:00 to WT-7 23:59:00, whatever times it came with', () => {
    const added = {
      name: 'cr-766 added day',
      fromDate: '2026-05-01T12:34:00',
      toDate: '2026-05-01T12:34:00',
      dayWorking: false,
    }
    const command = { type: 'replaceCalendarRules', exceptions: [added] } as unknown as DocumentCommand
    const result = editDocument(documentWithOneGroup(), command, LIMITS, 'row')
    if (!result.ok) throw new Error(`CM-39 was refused: ${JSON.stringify(result.refusals)}`)
    const written = (result.document.scheduleData.calendars ?? []).flatMap((one) => one.exceptions ?? []).find((one) => one.name === added.name)
    expect([written?.fromDate, written?.toDate]).toEqual(['2026-05-01T00:00:00', '2026-05-01T23:59:00'])
  })
})
