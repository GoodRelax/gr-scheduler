// File: cr-646-grs-json-shape.test: CR-646 X-8..X-13: the GRS JSON shape -- the time pattern, one TaskStyle per Task, no stackOrder / lastSaved, created, the schema words.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { scheduleViolations } from '../../src/entity/document-model/schedule/schedule'
import { importDocument, type MergeMapping } from '../../src/use-case/import-document/import-document'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'
import { specTable } from '../contract/spec-table'
import {
  ERD_TEXT,
  KNOWN_VERSION,
  MANIFEST,
  REQUIREMENTS,
  S_482,
  S_483,
  SCHEMA,
  asDocument,
  documentObject,
  restoreAnimationFrames,
  stage,
  taskRow,
} from './cr-646-stage'

const VERSION_TABLE = readFileSync(join(process.cwd(), 'docs', 'development-rules', '10-versions.md'), 'utf8')

afterEach(() => {
  vi.useRealTimers()
  restoreAnimationFrames()
})

const CREATED = '2025-12-01T09:15:00'

const SCHEMA_VERSION = (SCHEMA['x-grsChanges'] as readonly { grsJsonVersion: string }[]).at(-1)?.grsJsonVersion

/** @purity pure */
function textOf(document: Record<string, any>): string {
  return jsonFromDocument(document as never)
}

/** @purity pure */
function readOk(text: string): Document {
  const read = documentFromJson(text, KNOWN_VERSION)
  if (!read.ok) throw new Error(`premise: the GRS JSON was refused: ${JSON.stringify(read.faults).slice(0, 400)}`)
  return read.document
}

/** @purity pure */
function twoTasks(project: Record<string, unknown> = {}): Record<string, any> {
  return documentObject({ tasks: [taskRow(1), taskRow(2, { start: '2026-04-13T08:00:00', finish: '2026-04-17T17:00:00' })], project })
}

describe('CR-646 the manuscript as these cases read it', () => {
  // Why: CR-905 (JDG-4702) raises one part of a semver version; CR-699 (JDG-1677) had raised it to an instant.
  it('FR-073: a shape change raises the version once, by one semver step, and is not read across', () => {
    // Why: CR-822 (JDG-2985) moved when and how often the version is raised to docs/development-rules/10-versions.md.
    expect(REQUIREMENTS).toContain('文書の形（`_assets/fig-erd-detail.md` の 表 T-058 の列と、表 T-052 の鍵）か、刊行するスキーマの説明が変わったとき、`GRS` は、`IMPS-1013` の 3 つの数のうち当たる最も上の数を 1 つ上げ、上げた数より下の数を 0 にすること。')
    // Spec: IMPS-1014, IMPS-1015, IMPS-1016
    expect(VERSION_TABLE).toContain('互換を判じる版は `main` へ公開するときだけ変える。')
    expect(VERSION_TABLE).toContain('直前に公開した `main` と公開する内容を比べ、版ごとに当たる最も上の数を 1 回だけ上げ、下の数を 0 にする。')
    expect(VERSION_TABLE).toContain('差が無ければ公開済みの版を保つ。開発中のコミットや変更要求ごとには上げない。')
    expect(REQUIREMENTS).toContain('は、バージョンを上げても古い形の文書を読み替えない')
    expect(REQUIREMENTS).toContain('`S-541` が `null` でない間も、`GRS` は、台帳の行で古い形の文書を `GRS` の中で読み替えないこと（BGQA74 の問 4、JDG-4710）')
  })

  // Why: CR-905 (JDG-4704) made the version semver; check 76 holds the same shape.
  // Spec: IMPS-1381
  it('FR-073 / JDG-4704: the schema version (the last x-grsChanges version) is the manifest version, and it is semver', () => {
    expect(SCHEMA_VERSION).toBe(MANIFEST['grsJsonVersion'])
    expect(SCHEMA_VERSION).toMatch(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
  })

  // Spec: IMPS-1382
  it('$defs/Time: the two default-time columns point at one time definition with the xsd:time pattern', () => {
    const project = SCHEMA['$defs'].Project.properties
    expect(project.defaultStartTime.$ref).toBe('#/$defs/Time')
    expect(project.defaultFinishTime.$ref).toBe('#/$defs/Time')
    expect(typeof SCHEMA['$defs'].Time.pattern).toBe('string')
  })
})

describe('X-8 Chapter 6.1 / AT-154: a malformed default time refuses the whole GRS JSON (RS-25)', () => {
  // Spec: IMPS-1318
  it('RS-25: defaultStartTime 8:00 refuses the document', () => {
    const read = documentFromJson(textOf(twoTasks({ defaultStartTime: '8:00' })), KNOWN_VERSION)
    expect(read.ok).toBe(false)
    if (!read.ok) expect(read.reason).toBe('RS-25')
  })

  it('RS-25: defaultFinishTime 17:00 refuses the document', () => {
    const read = documentFromJson(textOf(twoTasks({ defaultFinishTime: '17:00' })), KNOWN_VERSION)
    expect(read.ok).toBe(false)
    if (!read.ok) expect(read.reason).toBe('RS-25')
  })

  it('AT-154: defaultStartTime 08:00:00 is read into the column', () => {
    expect(readOk(textOf(twoTasks({ defaultStartTime: '08:00:00' }))).scheduleData.project).toMatchObject({ defaultStartTime: '08:00:00' })
  })

  it('AT-155: defaultFinishTime 18:30:00 is read into the column', () => {
    expect(readOk(textOf(twoTasks({ defaultFinishTime: '18:30:00' }))).scheduleData.project).toMatchObject({ defaultFinishTime: '18:30:00' })
  })

  it('AT-154 / AT-155: both columns null are read as null', () => {
    const project = readOk(textOf(twoTasks())).scheduleData.project
    expect([project?.defaultStartTime, project?.defaultFinishTime]).toEqual([undefined, undefined])
  })
})

describe('X-9 IV-23: exactly one TaskStyle per Task', () => {
  /** @purity pure */
  function missingOne(): Record<string, any> {
    const document = twoTasks()
    delete document['scheduleData'].tasks[1].grs.style
    return document
  }

  it('IV-23: scheduleViolations names IV-23 for a Task no TaskStyle points at', () => {
    const document = missingOne() as unknown as Document
    const rows = scheduleViolations(document.scheduleData, document.documentSettings as DocumentSettings).map((one) => one.row)
    expect(rows).toContain('IV-23')
  })


  it('IV-23: a sound document answers no IV-23', () => {
    const typed = twoTasks() as unknown as Document
    expect(scheduleViolations(typed.scheduleData, typed.documentSettings as DocumentSettings).map((one) => one.row)).not.toContain('IV-23')
  })

  it('IV-23 / CP-13: the codec refuses a GRS JSON whose Task lacks its style (RS-25 shape fault)', () => {
    const read = documentFromJson(textOf(missingOne()), KNOWN_VERSION)
    expect(read.ok).toBe(false)
    if (read.ok) return
    expect(read.reason).toBe('RS-25')
    expect(read.faults.map((one) => one.at).join(' ')).toContain('/scheduleData/tasks/1/grs')
  })

  it('IV-23 / OP-5: opening a GRS JSON whose Task lacks a TaskStyle is refused by PI-13 with reason IV-23 (NT-1)', () => {
    const told = validateImportedDocument({ document: missingOne() as unknown as Document, byteLength: textOf(missingOne()).length, emptyRowTaskUids: [], fileFormat: 'grsJson' })
    expect(told.ok).toBe(false)
    if (!told.ok) {
      const named = told.refusals.filter((one) => one.rule === 'IV-23')
      expect(named.length).toBeGreaterThan(0)
      expect(named.every((one) => one.notification === 'NT-1')).toBe(true)
    }
  })

  const MAPPINGS: readonly MergeMapping[] = [{ kind: 'allSame' }, { kind: 'allDifferent' }]

  it.each(MAPPINGS)('IV-23 / FR-022: after a merge ($kind) every Task still has exactly one TaskStyle', (mapping) => {
    const current = asDocument({ tasks: [taskRow(1), taskRow(2)] })
    const incoming = asDocument({ tasks: [taskRow(1, { name: 'T1 again' }), taskRow(3)] })
    const outcome = importDocument({
      current,
      incoming,
      format: 'grsJson',
      choice: 'merge',
      isValidationPassed: true,
      isAnotherOpenInProgress: false,
      isUnsavedEditsDiscardConfirmed: true,
      merge: { mapping },
      defaultSettings: current.documentSettings as DocumentSettings,
      importSessionId: '64600000-0000-4000-8000-00000000a001',
    })
    if (!outcome.ok) throw new Error(`premise: the merge was refused: ${JSON.stringify(outcome.refusal)}`)
    const tasks = (outcome.document.scheduleData.tasks ?? []).map((one) => one.uid).sort((a, b) => a - b)
    const visuals = (outcome.document.scheduleData.tasks ?? [])
      .filter((one) => one.grs.style !== undefined)
      .map((one) => one.uid)
      .sort((a, b) => a - b)
    expect(visuals).toEqual(tasks)
  })
})

describe('X-10 FR-073 / T-297 / JDG-1206: the old shape is refused, not read across', () => {
  it('JDG-1206: a TaskGroupMember carrying stackOrder refuses the document', () => {
    const document = twoTasks()
    document['scheduleData'].taskGroupMembers = document['scheduleData'].tasks.map((one: Record<string, any>) => ({
      taskUid: one['uid'],
      taskGroupId: one['grs'].taskGroupId,
      stackOrder: null,
    }))
    expect(documentFromJson(textOf(document), KNOWN_VERSION).ok).toBe(false)
  })

  it('JDG-1206: a Project carrying lastSaved refuses the document', () => {
    // Why: documentObject drops a lastSaved handed in through the project part, so it is put back after.
    const document = twoTasks()
    document['scheduleData'].project.lastSaved = '2026-01-01T00:00:00'
    expect(Object.keys(document['scheduleData'].project), 'premise: the Project carries lastSaved').toContain('lastSaved')
    expect(documentFromJson(textOf(document), KNOWN_VERSION).ok).toBe(false)
  })

  // Spec: IMPS-1343
  it('AT-62 / AT-11 retired: the written GRS JSON holds no stackOrder and no lastSaved', () => {
    const text = jsonFromDocument(readOk(textOf(twoTasks())))
    expect(text).not.toContain('"stackOrder"')
    expect(text).not.toContain('"lastSaved"')
  })

  it('FR-073: the written GRS JSON names the version the schema holds', () => {
    expect(JSON.parse(jsonFromDocument(readOk(textOf(twoTasks()))))['grsJsonVersion']).toBe(SCHEMA_VERSION)
  })
})

describe('X-11 BK-4 / WT-9: a document started new', () => {
  const EMPTY = JSON.parse(
    readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'empty-document.json'), 'utf8'),
  ) as Document
  const NOW = new Date(2026, 9, 3, 14, 5, 6)

  /** @purity non-pure */
  function startedNew(): Document {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    const built = stage(asDocument({ tasks: [taskRow(1)] }), EMPTY)
    built.pressEntry('App Header', 'IC-98')
    built.answer('proceed')
    const document = built.loop.document()
    expect((document.scheduleData.tasks ?? []).length, 'premise: IC-98 replaced the document with the empty one').toBe(0)
    return document
  }

  it('WT-9 / BK-4: created is the local instant it was started, without a zone, to the second', () => {
    expect(startedNew().scheduleData.project?.creationDate).toBe('2026-10-03T14:05:06')
  })

  it('BK-4: defaultStartTime and defaultFinishTime stay null', () => {
    const project = startedNew().scheduleData.project
    expect([project?.defaultStartTime, project?.defaultFinishTime]).toEqual([undefined, undefined])
  })
})

describe('WT-10: a GRS JSON read keeps the created it holds', () => {
  it('WT-10: created is kept as it came', () => {
    expect(readOk(textOf(twoTasks({ creationDate: CREATED }))).scheduleData.project?.creationDate).toBe(CREATED)
  })

  it('WT-10: created is written back as it came', () => {
    const text = jsonFromDocument(readOk(textOf(twoTasks({ creationDate: CREATED }))))
    expect(JSON.parse(text)['scheduleData'].project.creationDate).toBe(CREATED)
  })
})

describe('X-12 T-224 / ST-6: what the profile and the member hold', () => {
  it('T-224: the profile surface writes PF-1..PF-9 and nothing else', () => {
    expect(specTable('T-224').rows.map((one) => one.id)).toEqual(['PF-1', 'PF-2', 'PF-3', 'PF-4', 'PF-5', 'PF-6', 'PF-7', 'PF-8', 'PF-9'])
  })

  // Why: CR-924 (MG-4, BGQA113) stopped asking: the merge lands, keeps the current values and tells PF rows only.
  it('MG-4 / T-224: a merge whose profiles differ lands and tells only PF rows the table holds, never PF-9', () => {
    const current = asDocument({ tasks: [taskRow(1)], project: { creationDate: CREATED } })
    const incoming = asDocument({ tasks: [taskRow(1)], project: { creationDate: '2026-02-02T10:00:00', name: 'Other' } })
    const outcome = importDocument({
      current,
      incoming,
      format: 'grsJson',
      choice: 'merge',
      isValidationPassed: true,
      isAnotherOpenInProgress: false,
      isUnsavedEditsDiscardConfirmed: true,
      merge: { mapping: { kind: 'allSame' } },
      defaultSettings: current.documentSettings as DocumentSettings,
      importSessionId: '64600000-0000-4000-8000-00000000a002',
    })
    if (!outcome.ok) throw new Error(`premise: the merge lands, was ${JSON.stringify(outcome.refusal)}`)
    const held = specTable('T-224').rows.map((one) => one.id)
    expect(outcome.report.keptProfileRows.every((one) => held.includes(one))).toBe(true)
    expect(outcome.report.keptProfileRows, 'PF-1 differs and is told; PF-9 differs and is not').toEqual(['PF-1'])
    expect(outcome.document.scheduleData.project?.creationDate, 'the current creation is kept').toBe(CREATED)
    expect(outcome.document.scheduleData.project?.name, 'the current name is kept').toBe(current.scheduleData.project?.name)
    expect(current.scheduleData.project?.name, 'premise: the current document holds a name').not.toBe('Other')
  })

  it('ST-6 / AT-62 retired: a Task names its task group in grs.taskGroupId, and no TaskGroupMember remains', () => {
    expect(Object.keys(SCHEMA['$defs'])).not.toContain('TaskGroupMember')
    const grs = SCHEMA['$defs'].Task.properties.grs
    expect(Object.keys(grs.properties)).toContain('taskGroupId')
    expect(grs.required).toContain('taskGroupId')
  })

  it('AT-11 retired: the Project of the schema has no lastSaved', () => {
    expect(Object.keys(SCHEMA['$defs'].Project.properties)).not.toContain('lastSaved')
  })
})

describe('X-13 Chapter 6.2: the schema says why each kind of time is what it is', () => {

  it('ST-5 / S-58: documentSettings.stackDirection carries a description', () => {
    expect(String(SCHEMA['properties'].documentSettings.properties.taskPlacementDirection.description ?? '').length).toBeGreaterThan(0)
  })

  it('S-482: the defaultStartTime description holds the S-482 value', () => {
    expect(SCHEMA['$defs'].Project.properties.defaultStartTime.description).toContain(S_482)
  })

  it('S-483: the defaultFinishTime description holds the S-483 value', () => {
    expect(SCHEMA['$defs'].Project.properties.defaultFinishTime.description).toContain(S_483)
  })

  it('Chapter 6.2: the manuscript prints the S-482 / S-483 values rather than copying them by hand', () => {
    expect(ERD_TEXT).toContain('{{S-482}}')
    expect(ERD_TEXT).toContain('{{S-483}}')
    expect(ERD_TEXT).not.toContain(`writes on start-side dates; ${S_482}`)
  })
})
