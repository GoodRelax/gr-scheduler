// File: w3-t2-mspdi-write-back.contract.test: W3 spec-only tester 2: EX-15, EX-16 and FR-021's Stop rule of 01-04-requirements.md, through the DocumentCodec public entry (PI-20).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { currentDocument, day, hours, pj12Fixture, templateDocument, withTask, withTaskLeaves } from '../unit/cr-429-mspdi-fixtures'
import { childrenNamed, leaf, mspdiText, node, nodeAt, parseXml, textAt, type Spec, type XmlNode } from '../unit/cr-429-mspdi-schema'
import { unbroken } from './spec-table'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Spec: EX-15, T-033
const EX_15_GRS_MADE =
  'MSPDI をインポートせずに作った文書をエクスポートするとき、`GRS` は、根の要素の名前空間 URI に pj12 の `targetNamespace`（`http://schemas.microsoft.com/project/2007`）を書くこと。'

// Spec: EX-16, T-033
const EX_16_SAME_PLACE =
  '`GRS` は、インポートしたスロープの長さの値（`Task` の子の `ExtendedAttribute` のうち、`EX-6` の見分け方でスロープの枠と分かったもの）を、インポートしたときの位置へ書き戻すこと'
const EX_16_MARKER =
  '`GRS` は、スロープの長さの位置を、値を解釈した要素の代わりに、値（`Value`）を持たない同じ名前の印としてその `Task` の `grs.passthrough` に残すこと'

// Spec: IMPS-422, EX-28
// Why: CR-949 turned IMPS-422 into a pointer to EX-28, so an in-progress task now writes its actualStop even when the file had no Stop.
const STOP_FOLLOWS_EX_28 = '| IMPS-422 | エクスポートの `Stop` | `GRS` は、表 T-764 の `EX-28` に従うこと。 |'
const EX_28_WRITES_THE_STOP = '`GRS` は、進行中と中断中のタスクに `actualStop` を書くこと。'

const PJ12_NAMESPACE = 'http://schemas.microsoft.com/project/2007'
const SAVED_AT = '2026-10-07T09:00:00'

// Spec: EX-6
const ROSTER = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'mspdi-custom-fields.json'), 'utf8')) as {
  readonly frames: readonly { readonly name: string; readonly fieldId: number; readonly prefers: string; readonly alias: string }[]
}
const START_SLOPE_FRAME = ROSTER.frames.find((one) => one.prefers === 'startSlopeElapsedMinutes')
const TEXT1_FIELD = 188743731
const SLOPE_TASK = 2
const SLOPE_MINUTES = 3 * 1440

const written = (document: Document): XmlNode => parseXml(mspdiFromDocument(document, SAVED_AT).text)

const taskIn = (root: XmlNode, uid: number): XmlNode => {
  const found = childrenNamed(nodeAt(root, 'Tasks') as XmlNode, 'Task').find((one) => textAt(one, 'UID') === String(uid))
  if (found === undefined) throw new Error(`no Task with UID ${uid} was written`)
  return found
}

const read = (root: Spec): Document => {
  const decoded = documentFromMspdi(mspdiText(root), currentDocument())
  if (!decoded.ok) throw new Error(`the fixture was refused: ${JSON.stringify(decoded.faults)}`)
  return decoded.document
}

const withDefinition = (root: Spec, definition: Spec): Spec => ({
  ...root,
  children: (root.children ?? []).map((child) => (child.name === 'ExtendedAttributes' ? { ...child, children: [definition, ...(child.children ?? [])] } : child)),
})

const attributeOrder = (task: XmlNode): readonly string[] =>
  childrenNamed(task, 'ExtendedAttribute').map((one) => `${textAt(one, 'FieldID') ?? ''}=${textAt(one, 'Value') ?? ''}`)

describe('the clauses are the specification words', () => {
  it.each([EX_15_GRS_MADE, EX_16_SAME_PLACE, EX_16_MARKER, STOP_FOLLOWS_EX_28, EX_28_WRITES_THE_STOP])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

describe('EX-15: a document GRS made writes the pj12 namespace', () => {
  it(EX_15_GRS_MADE, () => {
    const document = templateDocument()
    expect(document.scheduleData.sourceFormat, 'precondition: the template is not an MSPDI import').toBe('grs')
    expect(written(document).uri).toBe(PJ12_NAMESPACE)
  })
})

describe('EX-28: a Task imported without Stop is written with the stop GRS placed, and its actual start untouched', () => {
  const actualWithoutStop: readonly Spec[] = [leaf('PercentComplete', 40), leaf('ActualStart', day(6)), leaf('ActualDuration', hours(16))]

  it(EX_28_WRITES_THE_STOP, () => {
    const document = read(withTaskLeaves(pj12Fixture(), 2, actualWithoutStop))
    const task = (document.scheduleData.tasks ?? []).find((one) => one.uid === 2)
    expect(task?.actualStart, 'precondition: the actual start was read').not.toBeUndefined()
    expect(task?.actualStop, 'precondition: MR-7 places stop from ActualDuration').not.toBeUndefined()
    const out = taskIn(written(document), 2)
    expect(childrenNamed(out, 'Stop'), 'EX-28: one Stop for the in-progress task').toHaveLength(1)
    expect(textAt(out, 'Stop'), 'EX-28: the Stop is the actualStop GRS placed').toBe(task?.actualStop)
    expect(textAt(out, 'ActualStart')).toBe(day(6))
  })
})

describe('EX-16: an imported slope value goes back to where it was read', () => {
  // Why: the slope value is put BEFORE the Text1 value, so moving it behind the carried ExtendedAttribute changes the order.
  const fixture = (): Spec => {
    if (START_SLOPE_FRAME === undefined) throw new Error('the roster names no startSlopeElapsedMinutes frame')
    const definition = node('ExtendedAttribute', leaf('FieldID', START_SLOPE_FRAME.fieldId), leaf('FieldName', 'Number1'), leaf('Alias', START_SLOPE_FRAME.alias))
    const slope = node('ExtendedAttribute', leaf('FieldID', START_SLOPE_FRAME.fieldId), leaf('Value', SLOPE_MINUTES))
    const withSlope = withTask(pj12Fixture(), SLOPE_TASK, (children) => {
      const first = children.findIndex((one) => one.name === 'ExtendedAttribute')
      return [...children.slice(0, first), slope, ...children.slice(first)]
    })
    return withDefinition(withSlope, definition)
  }

  it(EX_16_SAME_PLACE, () => {
    const source = taskIn(parseXml(mspdiText(fixture())), SLOPE_TASK)
    const before = attributeOrder(source)
    expect(before, 'precondition: the fixture puts the slope value first').toEqual([`${START_SLOPE_FRAME?.fieldId}=${SLOPE_MINUTES}`, `${TEXT1_FIELD}=N-1`])
    const after = attributeOrder(taskIn(written(read(fixture())), SLOPE_TASK))
    expect(after).toEqual(before)
  })

  it(EX_16_MARKER, () => {
    const document = read(fixture())
    const task = (document.scheduleData.tasks ?? []).find((one) => one.uid === SLOPE_TASK)
    // Why: the clause binds only a value EX-6 recognized; an unrecognized one is carried whole (DF-2), and then no marker is due.
    const recognized = task?.grs.startSlopeElapsedMinutes === SLOPE_MINUTES
    const held = task?.grs.passthrough?.['ExtendedAttribute']
    const kept = (held === undefined ? [] : Array.isArray(held) ? held : [held]) as readonly Readonly<Record<string, unknown>>[]
    if (recognized) {
      const markers = kept.filter((one) => !('Value' in one))
      expect(markers, 'the interpreted slope value left no marker without Value').toHaveLength(1)
      expect(markers[0]?.['FieldID']).toBe(String(START_SLOPE_FRAME?.fieldId))
    } else {
      expect(kept.some((one) => one['FieldID'] === String(START_SLOPE_FRAME?.fieldId) && one['Value'] === String(SLOPE_MINUTES))).toBe(true)
    }
  })
})
