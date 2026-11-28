// CR-611 spec-only tests: SK-25 / FR-095 / table T-342 -- N asks, then replaces the document with the empty document.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { settingDefaultOf } from '../fixtures/setting-default'
import {
  REQUIREMENTS,
  SPEC_WORDS,
  TEMPLATE_TEXT,
  jsonBytes,
  keyOfRow,
  mergeSomething,
  replaceWith,
  settingNumber,
  settingRow,
  shellStage,
  surfaceOfEntrance,
  here,
  there,
  type ShellStage,
} from './cr-610-file-flow-stage'
import { bare, specTable } from './spec-table'

const SK_25 = keyOfRow('SK-25')
const T_342 = specTable('T-342')
const ERD = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'erd.json'), 'utf8')) as {
  entities: { name: string; columns: { name: string; required: boolean }[] }[]
}
const BASE_DOCUMENT = JSON.parse(
  (
    JSON.parse(
      readRepoFile(join(process.cwd(), 'src', 'adapter', 'screen-renderer', 'image-to-grs-json-prompt.json'), 'utf8'),
    ) as { emptyDocument: string }
  ).emptyDocument,
) as Record<string, any>
const HELP_ROSTER = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'adapter', 'screen-renderer', 'help-roster.json'), 'utf8'),
) as unknown
const GENERATED_WORDS = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'adapter', 'screen-renderer', 'display-words.json'), 'utf8'),
) as Record<string, any>

const ASKS_WITH_UNSAVED =
  '保存していない編集がある間、作成者が新しく始めることを選んだとき、`GRS` は、開いている文書を捨てる前に、表 T-024a の `OP-4` と同じ確認を求めること。'
const GOES_ON_UNASKED = '保存していない編集が無い間、作成者が新しく始めることを選んだとき、`GRS` は問わずに進めること。'
const NO_TARGET_AFTER = '新しく始めた後、`GRS` は、上書きする先を持たないこと。'

type Loose = Record<string, any>

const documentOf = (built: ShellStage): Loose => JSON.parse(JSON.stringify(built.loop.document())) as Loose

async function startAnew(built: ShellStage): Promise<void> {
  await built.press(surfaceOfEntrance('IC-98'), 'IC-98')
  if (built.last().confirmation?.question === 'QN-5') await built.answer('proceed')
  expect(built.last().confirmation, 'precondition: the answer did not take QN-5 down').toBeNull()
}

function livedIn(): Document {
  const draft = JSON.parse(JSON.stringify(here())) as Loose
  draft['documentSettings']['dayWidthPx'] = 3
  draft['documentSettings']['isThemeMonochrome'] = true
  draft['documentStamp']['fileSavedAt'] = '2026-05-04T03:02:01Z'
  draft['documentSettings']['themeHue'] = 'orange'
  const read = documentFromJson(jsonFromDocument((draft) as never))
  if (!read.ok) throw new Error(`the lived-in document is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document
}

async function emptyDocument(): Promise<{ before: Loose; after: Loose }> {
  const built = await shellStage({ document: livedIn() })
  const before = documentOf(built)
  await startAnew(built)
  return { before, after: documentOf(built) }
}

// Why: the beta shape -- a column without a value is an absent key, so a column that took null is one not required.
function nullableColumns(entity: string): readonly string[] {
  const found = ERD.entities.find((one) => one.name === entity)
  if (found === undefined) throw new Error(`erd.json has no entity ${entity}`)
  return found.columns.filter((one) => !one.required).map((one) => one.name)
}

// Spec: T-206
// Why: a beta settings row states a name, not a number, as its default (S-73 themeHue).
function settingLiteral(id: string): string {
  return String(settingRow(id)['default']?.['lit'] ?? '').replace(/^'|'$/g, '')
}

function rosterEntry(row: string): Loose {
  let found: Loose | undefined
  const walk = (node: unknown): void => {
    if (found !== undefined) return
    if (Array.isArray(node)) for (const one of node) walk(one)
    else if (node !== null && typeof node === 'object') {
      const record = node as Loose
      if (record['row'] === row && record['table'] === 'T-109') found = record
      else for (const value of Object.values(record)) walk(value)
    }
  }
  walk(HELP_ROSTER)
  if (found === undefined) throw new Error(`help-roster.json has no T-109 row ${row}`)
  return found
}

describe('SK-25 / FR-095 / T-342 / QN-5 -- the manuscript still says it', () => {
  it('SK-25: table T-036 assigns a bare N to IC-98', () => {
    expect(SK_25.key.toUpperCase()).toBe('N')
    expect(Object.values(SK_25.modifiers).some(Boolean)).toBe(false)
    expect(bare(specTable('T-036').rows.find((one) => one.id === 'SK-25')?.cells[2] ?? '')).toBe('IC-98')
  })

  it('FR-095 asks only while an edit is unsaved and leaves no save target; T-342 holds BK-1 to BK-6', () => {
    expect(REQUIREMENTS).toContain(ASKS_WITH_UNSAVED)
    expect(REQUIREMENTS).toContain(GOES_ON_UNASKED)
    expect(REQUIREMENTS).toContain(NO_TARGET_AFTER)
    expect(T_342.rows.map((one) => one.id)).toEqual(['BK-1', 'BK-2', 'BK-3', 'BK-4', 'BK-5', 'BK-6'])
  })

  it('QN-5: the generated words are the manuscript words, true whether or not edits are unsaved', () => {
    const spec = (SPEC_WORDS['questions'] as Loose[]).find((one) => one['specTableRowId'] === 'QN-5')
    const built = (GENERATED_WORDS['questions'] as Loose[]).find((one) => one['specTableRowId'] === 'QN-5')
    expect(built?.['text']).toEqual(spec?.['text'])
  })

  it('FR-036: the help lists N at the IC-98 item', () => {
    expect(rosterEntry('IC-98')['keys']).toEqual([['N']])
  })
})

describe('FR-095 (MUST) / SK-25 -- N asks first while an edit is unsaved', () => {
  // Spec: IMPS-1054
  it('SK-25 / FR-095: N with nothing unsaved starts anew without asking (retired: it used to raise QN-5)', async () => {
    const built = await shellStage()
    expect(built.loop.hasUnsavedEdits(), 'precondition: the bench starts with unsaved edits').toBe(false)
    await built.key(SK_25)
    expect(built.last().confirmation, 'FR-095: N asked with nothing unsaved').toBeNull()
    expect(documentOf(built)['scheduleData']['tasks'], 'FR-095: N did not start anew').toBeUndefined()
  })

  // Spec: IMPS-1053
  it('SK-25 / FR-095: N with an unsaved edit raises QN-5', async () => {
    const built = await shellStage()
    await mergeSomething(built)
    await built.key(SK_25)
    expect(built.last().confirmation?.question, 'FR-095: N did not ask before discarding').toBe('QN-5')
  })

  it('SK-25 / NT-7: N pressed again while QN-5 stands closes it and discards nothing', async () => {
    const built = await shellStage()
    await mergeSomething(built)
    const before = documentOf(built)
    await built.key(SK_25)
    expect(built.last().confirmation?.question, 'precondition: N raised no QN-5').toBe('QN-5')
    await built.key(SK_25)
    expect(built.last().confirmation, 'NT-7: the second N did not close the question').toBeNull()
    expect(documentOf(built)).toEqual(before)
  })

  it('FR-095 / IC-98: the header entrance asks the same question', async () => {
    const built = await shellStage()
    await mergeSomething(built)
    await built.press(surfaceOfEntrance('IC-98'), 'IC-98')
    expect(built.last().confirmation?.question).toBe('QN-5')
  })

  it('FR-095 / IC-98: proceeding from the header entrance lands the same empty document as N', async () => {
    const built = await shellStage()
    await startAnew(built)
    const after = documentOf(built)
    expect(after['scheduleData']['tasks'], 'BK-1: IC-98 did not start an empty document').toBeUndefined()
    expect(after['scheduleData']['taskGroups']).toHaveLength(1)
  })
})

describe('T-342 -- the empty document, after N and proceed', () => {
  it('BK-1: every schedule array but taskGroups and calendars is empty', async () => {
    const { after } = await emptyDocument()
    for (const [key, value] of Object.entries(after['scheduleData'] as Loose)) {
      if (!Array.isArray(value) || key === 'taskGroups' || key === 'calendars') continue
      expect(value, `BK-1: schedule.${key} is not empty`).toEqual([])
    }
  })

  it('BK-2: exactly one task group, at the root, named by defaultNames taskGroup', async () => {
    const { after } = await emptyDocument()
    const rows = after['scheduleData']['taskGroups'] as Loose[]
    expect(rows).toHaveLength(1)
    expect(rows[0]?.['parentTaskGroupId']).toBeUndefined()
    const word = (SPEC_WORDS['defaultNames'] as Loose[]).find((one) => one['use'] === 'taskGroup')?.['text']['ja']
    expect(rows[0]?.['name']).toBe(word)
  })

  it('BK-2: the row id is taken anew each time a document is started', async () => {
    const built = await shellStage()
    await startAnew(built)
    const first = documentOf(built)['scheduleData']['taskGroups'][0]['id']
    await startAnew(built)
    const second = documentOf(built)['scheduleData']['taskGroups'][0]['id']
    expect(second).not.toBe(first)
  })

  it('BK-3: one calendar, Monday to Friday per S-106, no exception per S-107, uid/name/ordinal of the FR-068 base', async () => {
    const { after } = await emptyDocument()
    const calendars = after['scheduleData']['calendars'] as Loose[]
    expect(calendars).toHaveLength(1)
    const calendar = calendars[0] as Loose
    const base = BASE_DOCUMENT['scheduleData']['calendars'][0] as Loose
    expect([calendar['uid'], calendar['name']]).toEqual([base['uid'], base['name']])
    const working = (calendar['weekDays'] as Loose[])
      .filter((one) => one['dayWorking'] === true)
      .map((one) => one['dayType'])
      .sort()
    expect(working).toEqual(settingRow('S-106')['value']['days'])
    expect(((calendar['exceptions'] ?? []) as Loose[]).map((one) => one['fromDate'])).toEqual(settingRow('S-107')['value']['days'])
  })

  it('BK-4: project columns that take null are null, calendarUid names the BK-3 calendar', async () => {
    const { after } = await emptyDocument()
    const project = after['scheduleData']['project'] as Loose
    for (const column of nullableColumns('Project')) {
      if (column === 'calendarUid' || column === 'weekStartDay' || column === 'creationDate') continue
      expect(project[column], `BK-4: project.${column}`).toBeUndefined()
    }
    expect(project['calendarUid']).toBe(after['scheduleData']['calendars'][0]['uid'])
  })

  // Why: CR-646 (JDG-1210) moved created out of the null columns: BK-4 writes the moment the document began (WT-9).
  it('BK-4 / WT-9: project.creationDate holds the moment the document began, zoneless and to the second', async () => {
    const { after } = await emptyDocument()
    expect(after['scheduleData']['project']['creationDate']).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/)
  })

  // Why: JDG-1184 settled reading B (CR-638 writes it into BK-4); reading A (null) was turned down.
  it('BK-4 / S-108 (JDG-1184, reading B): project.weekStartDay is not null; it holds S-108', async () => {
    const { after } = await emptyDocument()
    const days = settingRow('S-108')['value']['days'] as readonly number[]
    expect(days, 'precondition: S-108 names exactly one day').toHaveLength(1)
    expect(after['scheduleData']['project']['weekStartDay'], 'JDG-1184: weekStartDay is not S-108').toBe(days[0])
  })

  it('BK-4: the columns that do not take null hold S-73, S-71, 0, 1, grs and empty carries', async () => {
    const { after } = await emptyDocument()
    const scheduleData = after['scheduleData'] as Loose
    const project = scheduleData['project'] as Loose
    expect(after['documentSettings']['themeHue']).toBe(settingLiteral('S-73'))
    expect(scheduleData['mspdiImportCount']).toBe(settingNumber('S-71'))
    expect(scheduleData['highestIssuedUid']).toBe(0)
    expect(scheduleData['importedTopTaskOutlineLevel']).toBe(1)
    expect(scheduleData['sourceFormat']).toBe('grs')
    expect(project['grs'], 'BK-4: the project carries no passthrough').toBeUndefined()
    expect(project['title'], 'BK-4: the title is absent (FR-035 shows Untitled)').toBeUndefined()
  })

  it('BK-5: every view setting holds the T-202 / T-203 default', async () => {
    const { after } = await emptyDocument()
    for (const [key, value] of Object.entries(after['documentSettings'] as Loose)) {
      const fallback = settingDefaultOf(key)
      expect(fallback, `BK-5: documentSettings.${key} has no default in tables T-202 / T-203`).not.toBeUndefined()
      expect(value, `BK-5: documentSettings.${key}`).toEqual(fallback)
    }
  })

  it('BK-6: the template version, an empty changeLog, no fileSavedAt', async () => {
    const { after } = await emptyDocument()
    expect(after['schemaVersionUtc']).toBe((JSON.parse(TEMPLATE_TEXT) as Loose)['schemaVersionUtc'])
    expect(after['changeLogEntries']).toBeUndefined()
    expect(after['documentStamp']['fileSavedAt']).toBeUndefined()
  })

  it('BK-6 / RD-7: the stamp is advanced -- written by ED-1 at a new moment', async () => {
    const { before, after } = await emptyDocument()
    const user = bare(specTable('T-229').rows.find((one) => one.id === 'ED-1')?.cells[1] ?? '')
    expect(after['documentStamp']['lastEditedBy']['type']).toBe(user)
    expect(after['documentStamp']['scheduleDataUpdatedAt']).not.toBe(before['documentStamp']['scheduleDataUpdatedAt'])
  })
})

describe('FR-095 (MUST) -- no save target after starting anew', () => {
  // Spec: IMPS-1055
  it('FR-095: after a replace-open then N, SK-11 asks for a file and never writes the file opened', async () => {
    const built = await shellStage()
    await replaceWith(built, built.file('theirs.json', jsonBytes(there())))
    await startAnew(built)
    const questionsBefore = built.browser.saveQuestions()
    built.browser.toSave.push(built.file('fresh.json', new Uint8Array(0)))
    await built.save()
    expect(built.written, 'FR-095: SK-11 overwrote the file opened before starting anew').toEqual(['fresh.json'])
    expect(built.browser.saveQuestions()).toBe(questionsBefore + 1)
  })
})
