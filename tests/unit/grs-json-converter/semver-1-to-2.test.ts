// File: semver-1-to-2.test: step JCS-3 of the GRS JSON Version Converter (JCR-32, JCR-34) and what a 1.x file meets in the command, without the counting of JCR-32 and JCR-33.

import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { convertSemver1ToSemver2 } from '../../../tools/grs-json-converter/semver-1-to-2.mjs'

type Obj = Record<string, any>

const COMMAND = join(process.cwd(), 'tools', 'grs-json-converter', 'grs-json-convert.mjs')
const START_FIELD_ID = '188743767'
const FINISH_FIELD_ID = '188743768'

const documentOf = (tasks: Obj[], definitions?: unknown, version = '1.0.0'): Obj => ({
  $schema: 'https://example.invalid/schema.json',
  grsJsonVersion: version,
  scheduleData: {
    project: definitions === undefined ? { name: 'p' } : { name: 'p', grs: { passthrough: { ExtendedAttributes: { ExtendedAttribute: definitions } } } },
    tasks,
  },
  documentSettings: { a: 1 },
})
const taskOf = (uid: number, grs: Obj): Obj => ({ uid, name: `t${uid}`, start: '2026-12-01T08:00:00', finish: '2026-12-04T17:00:00', grs })

const converted = (document: Obj): { doc: Obj; notes: string[] } => {
  const result = convertSemver1ToSemver2(document, '2.0.0')
  if (!result.ok) throw new Error(`JCS-3 refuses: ${result.message}`)
  return { doc: result.doc as Obj, notes: result.notes }
}

// Spec: JCR-32, JCR-34
describe('JCR-32 the step', () => {
  it('JCR-32: writes the grsJsonVersion in place and keeps every other key, value and place; the input is not changed', () => {
    const input = documentOf([taskOf(1, { taskGroupId: 'g' })])
    const before = JSON.stringify(input)
    const { doc, notes } = converted(input)
    expect(JSON.stringify(doc)).toBe(before.replace('"grsJsonVersion":"1.0.0"', '"grsJsonVersion":"2.0.0"'))
    expect(JSON.stringify(input)).toBe(before)
    expect(notes).toEqual([])
  })
  it('JCR-32: a slope of 0 stays 0 under the new key, in the same place', () => {
    const { doc, notes } = converted(documentOf([taskOf(1, { a: 1, startSlopeCalendarDays: 0, b: 2, finishSlopeCalendarDays: 0, c: 3 })]))
    const grs = doc.scheduleData.tasks[0].grs
    expect(Object.entries(grs)).toEqual([['a', 1], ['startSlopeElapsedMinutes', 0], ['b', 2], ['finishSlopeElapsedMinutes', 0], ['c', 3]])
    expect(notes).toEqual([])
  })
  it('JCR-32: a task without the slope keys gets none', () => {
    const { doc } = converted(documentOf([taskOf(1, { taskGroupId: 'g' }), { uid: 2, name: 'no grs' }]))
    expect(doc.scheduleData.tasks[0].grs).toEqual({ taskGroupId: 'g' })
    expect(doc.scheduleData.tasks[1]).toEqual({ uid: 2, name: 'no grs' })
  })
  it.each(['2.0.0', '3.0.0', undefined])('JCR-32: a document whose major is not 1 (%s) is refused', (version) => {
    const input = documentOf([], undefined, version ?? '')
    if (version === undefined) delete input.grsJsonVersion
    expect(convertSemver1ToSemver2(input, '2.0.0')).toEqual({ ok: false, message: 'The file is not a GRS JSON 1.x file: the major version of grsJsonVersion is not 1.' })
  })
  it('JCR-34: the Alias of the two slope frames is renamed; other frames and other aliases are kept', () => {
    const definitions = [
      { FieldID: START_FIELD_ID, FieldName: 'Number1', Alias: 'startSlopeCalendarDays' },
      { FieldID: FINISH_FIELD_ID, FieldName: 'Number2', Alias: 'finishSlopeCalendarDays' },
      { FieldID: '188743769', FieldName: 'Number3', Alias: 'startSlopeCalendarDays' },
      { FieldID: START_FIELD_ID, Alias: 'another tool' },
    ]
    const { doc } = converted(documentOf([], definitions))
    const out = doc.scheduleData.project.grs.passthrough.ExtendedAttributes.ExtendedAttribute
    expect(out).toEqual([
      { FieldID: START_FIELD_ID, FieldName: 'Number1', Alias: 'startSlopeElapsedMinutes' },
      { FieldID: FINISH_FIELD_ID, FieldName: 'Number2', Alias: 'finishSlopeElapsedMinutes' },
      definitions[2],
      definitions[3],
    ])
  })
  it('JCR-34: a single frame held as one object is renamed too', () => {
    const { doc } = converted(documentOf([], { FieldID: FINISH_FIELD_ID, Alias: 'finishSlopeCalendarDays' }))
    expect(doc.scheduleData.project.grs.passthrough.ExtendedAttributes.ExtendedAttribute).toEqual({ FieldID: FINISH_FIELD_ID, Alias: 'finishSlopeElapsedMinutes' })
  })
})

// Spec: JCR-7, JCR-8, JCR-25, JCR-28
describe('JCR-32 in the command', () => {
  const made: string[] = []
  afterEach(() => {
    for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true })
  })
  const runWith = (name: string, document: Obj): { status: number | null; stdout: string; out: string } => {
    const cwd = mkdtempSync(join(tmpdir(), 'grs-semver-1-to-2-'))
    made.push(cwd)
    writeFileSync(join(cwd, name), JSON.stringify(document))
    const done = spawnSync(process.execPath, [COMMAND, '--out', 'out', name], { cwd, encoding: 'utf8', timeout: 60_000 })
    if (done.error) throw done.error
    return { status: done.status, stdout: done.stdout, out: join(cwd, 'out') }
  }
  const writtenIn = (folder: string): string[] => (existsSync(folder) ? readdirSync(folder) : [])

  it.each(['1.0.0', '1.10.0'])('JCR-8 / JCR-28: a %s file becomes 2.0.0; an old version at the end of the name is replaced', (version) => {
    const r = runWith('plan.1.0.0.json', documentOf([taskOf(1, { startSlopeCalendarDays: 0 })], undefined, version))
    expect(r.status).toBe(0)
    expect(writtenIn(r.out)).toEqual(['plan.2.0.0.json'])
    const doc = JSON.parse(readFileSync(join(r.out, 'plan.2.0.0.json'), 'utf8'))
    expect(doc.grsJsonVersion).toBe('2.0.0')
    expect(doc.scheduleData.tasks[0].grs).toEqual({ startSlopeElapsedMinutes: 0 })
  })
  it('JCR-7: a file already 2.0.0 is skipped and not written', () => {
    const r = runWith('plan.json', documentOf([], undefined, '2.0.0'))
    expect(r.status).toBe(0)
    expect(r.stdout).toContain('already 2.0.0')
    expect(writtenIn(r.out)).toEqual([])
  })
  it('JCR-25: a file of an unknown major version fails and nothing is written', () => {
    const r = runWith('plan.json', documentOf([], undefined, '3.0.0'))
    expect(r.status).toBe(1)
    expect(r.stdout).toContain('grsJsonVersion 3.0.0')
    expect(writtenIn(r.out)).toEqual([])
  })
})
