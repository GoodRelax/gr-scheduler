// DFC-2950 spec-only cases: the format version (DR-4 schemaVersion) that the spec's published schema records, the shipped documents carry and a written GRS JSON carries is newer than the version that lacked the comment tip columns AT-163 .. AT-167, and a document saved with those columns opens (FR-073, FR-024).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { validateDocument } from '../fixtures/grs-document'
import { ERD_DETAIL, REQUIREMENTS, documentObject } from '../unit/cr-646-stage'
import { BAR_UID, COMMENT_ID, HIGHLIGHT_ID, OTHER_COMMENT_ID, commentRow, highlightRow, tasksOf } from './cr-777-stage'

const FR_073_RAISE =
  '文書の形（`_assets/fig-erd-detail.md` の 表 T-058 の列と、表 T-052 の鍵）が変わったとき、形式の版は、それまでのどの版よりも新しい時刻になること。'
const FR_073_ONE_PLACE = '値の置き場は 表 T-052 の `DR-4` の 1 か所である'
const FR_073_OLDER_READABLE = '`GRS` は、動いている `GRS` の造りが知る最大の版より新しい版を、読めない版とすること。'
const DR_4_CONST = '刊行するスキーマは `schemaVersion` を、その造りの版の `const` で示すこと（MUST）'
const DR_4_TEMPLATE = '値は `FR-027` のテンプレートが載せる版と同じ 1 か所から採る。'
// Spec: IMPS-943
const FR_024_BUILD_VERSION = '`GRS` は、載せる形式の版を、この造りの版とすること。'

// Why: AT-163 .. AT-167, the comment tip columns whose addition is the shape change DFC-2950 is about.
const TIP_COLUMNS = ['AT-163', 'AT-164', 'AT-165', 'AT-166', 'AT-167'] as const

// Why: the version the builds before the tip columns carried (ledger row DFC-2950: the CR-769 version); a later shape must be newer.
const VERSION_WITHOUT_TIP_COLUMNS = '2026-10-15T05:52:20Z'

const INSTANT_FORM = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

const ROOT = process.cwd()
const readJson = (...parts: string[]): Record<string, any> => JSON.parse(readRepoFile(join(ROOT, ...parts), 'utf8')) as Record<string, any>

// Spec: DR-4
// Why: the beta schema names the version schemaVersionUtc (RN-073) and records it as the version of its last
// x-grsChanges row, not as a const (tools/grs-json-converter/MAPPING.md /schemaVersion).
const SCHEMA = readJson('docs', 'spec', '_source', 'grs-document.schema.json')
const SPEC_VERSION = String((SCHEMA['x-grsChanges'] as readonly Record<string, unknown>[]).at(-1)?.['version'])

// Spec: AT-163, AT-164, AT-165, AT-166, AT-167
const columnNameOf = (id: string): string => {
  const line = ERD_DETAIL.split('\n').find((one) => one.startsWith(`| ${id} |`))
  if (line === undefined) throw new Error(`fig-erd-detail.md has no row ${id}`)
  const cells = line.split('|').map((one) => one.trim())
  return cells[3]!.replace(/`/g, '')
}

// Why: one box snapped to a task and one snapped to a highlight box, so every tip column holds a value.
// Why: the beta tip columns sit in leaderTarget, one variant per target (RN-009 .. RN-015): a box snapped to a task
// writes taskUid, snapPart and snapPoint, one snapped to a highlight box highlightBoxId and snapPoint, and the anchor
// date, task group and band fraction only of a free point (MAPPING.md /$defs/CommentBox/anchorTaskUid).
const TASK_TARGET = { type: 'task', taskUid: BAR_UID, snapPart: 'planBar', snapPoint: 'topLeftCorner' } as const
const BOX_TARGET = { type: 'highlightBox', highlightBoxId: HIGHLIGHT_ID, snapPoint: 'bottomRightCorner' } as const
const savedText = (version: string): string => {
  const root = documentObject({
    tasks: tasksOf(),
    commentBoxes: [
      commentRow({ leaderTarget: TASK_TARGET }),
      commentRow({ id: OTHER_COMMENT_ID, leaderTarget: BOX_TARGET }),
    ],
    highlightBoxes: [highlightRow()],
  })
  return JSON.stringify({ $schema: SCHEMA['$id'], ...root, schemaVersionUtc: version })
}

const opened = (version: string) => {
  const reading = documentFromJson(savedText(version), SPEC_VERSION)
  if (!reading.ok) throw new Error(`the saved document did not open: ${JSON.stringify(reading)}`)
  return reading
}

describe('DFC-2950 -- the clauses these cases hold are the manuscript words', () => {
  it('FR-073, DR-4 and FR-024 still say what the cases press', () => {
    for (const clause of [FR_073_RAISE, FR_073_ONE_PLACE, FR_073_OLDER_READABLE, DR_4_CONST, DR_4_TEMPLATE, FR_024_BUILD_VERSION]) {
      expect(REQUIREMENTS).toContain(clause)
    }
  })
})

describe('FR-073 / DR-4: the version the spec records is newer than the shape without the tip columns', () => {
  it('DR-4: the published schema records the version as an RFC 3339 UTC instant', () => {
    expect(SPEC_VERSION).toMatch(INSTANT_FORM)
  })

  // Why: the beta CommentBox holds its tip columns in its leaderTarget (ET-22 LeaderTarget, RN-009 .. RN-015).
  it('FR-073 / AT-163 .. AT-167: the published CommentBox holds every tip column', () => {
    const properties = Object.keys(SCHEMA['$defs']['LeaderTarget']['properties'] as Record<string, unknown>)
    for (const id of TIP_COLUMNS) expect(properties, id).toContain(columnNameOf(id))
  })

  it('FR-073: the recorded version is newer than the version that lacked the tip columns (string order is time order)', () => {
    expect(SPEC_VERSION > VERSION_WITHOUT_TIP_COLUMNS).toBe(true)
  })
})

describe('DR-4 / FR-027: the shipped documents carry the version the spec records', () => {
  for (const file of ['startup-template.json', 'empty-document.json'] as const) {
    it(`DR-4 / FR-027: ${file} carries the spec version`, () => {
      const shipped = readJson('src', 'framework', 'single-html-shell', file)
      expect(shipped['schemaVersionUtc']).toBe(SPEC_VERSION)
    })
  }
})

describe('FR-073 / FR-024: a document saved with the tip columns opens and is written at the build version', () => {
  it('FR-073 / RS-25: a document at the spec version holding all five tip columns opens with every column kept', () => {
    const reading = opened(SPEC_VERSION)
    expect(reading.formatVersion).not.toBe('newerThanKnown')
    const boxes = reading.document.scheduleData.commentBoxes ?? []
    const task = boxes.find((one) => one.id === COMMENT_ID)!
    const box = boxes.find((one) => one.id === OTHER_COMMENT_ID)!
    expect(task.leaderTarget).toEqual(TASK_TARGET)
    expect(box.leaderTarget).toEqual(BOX_TARGET)
  })

  it('FR-024 / DR-4: writing the opened document gives the spec version and fits the published schema', () => {
    const written = JSON.parse(jsonFromDocument(opened(SPEC_VERSION).document)) as Record<string, unknown>
    expect(written['schemaVersionUtc']).toBe(SPEC_VERSION)
    const check = validateDocument(written)
    expect(check.errors).toEqual([])
  })

  it('FR-073: a document stamped with the older version but holding the tip columns is a readable version and opens', () => {
    const reading = opened(VERSION_WITHOUT_TIP_COLUMNS)
    expect(reading.formatVersion).not.toBe('newerThanKnown')
    expect(reading.document.scheduleData.commentBoxes).toHaveLength(2)
  })

  it('FR-024: a document read at the older version is written at the build version, not the version it was read with', () => {
    const written = JSON.parse(jsonFromDocument(opened(VERSION_WITHOUT_TIP_COLUMNS).document)) as Record<string, unknown>
    expect(written['schemaVersionUtc']).toBe(SPEC_VERSION)
  })
})
