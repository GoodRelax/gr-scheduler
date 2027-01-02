// File: t-056-color-entities-and-t-062-edit-document.contract.test: T-056 / T-062 spec-only cases: Color has three forms, TaskGroupColor is Color less black, and EditDocument returns a new document without settling it

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import { editDocument } from '../../src/use-case/edit-document/edit-document'

const TEMPLATE_TEXT = readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')
const LIMITS = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }

const THEME = { type: 'theme' }
const PALETTE_RED = { type: 'palette', name: 'red' }
const PALETTE_BLACK = { type: 'palette', name: 'black' }
const CUSTOM = { type: 'custom', light: { hexColor: '#336699' } }

function withColors(taskFill: unknown, taskGroupColor: unknown): ReturnType<typeof documentFromJson> {
  const raw = JSON.parse(TEMPLATE_TEXT) as Record<string, any>
  raw.scheduleData.tasks[0].grs.style.fill.color = taskFill
  raw.scheduleData.taskGroups[0].style = { color: taskGroupColor }
  return documentFromJson(JSON.stringify(raw))
}

describe('ET-34 -- a Color is a theme color, a palette name or an own color', () => {
  // Spec: ET-34
  it.each([
    ['theme', THEME],
    ['palette', PALETTE_BLACK],
    ['custom', CUSTOM],
  ])('a task fill of the %s form is read', (_form, color) => {
    expect(withColors(color, THEME).ok).toBe(true)
  })

  // Spec: ET-34
  it('a fourth form is refused', () => {
    expect(withColors({ type: 'rgb', hexColor: '#336699' }, THEME).ok).toBe(false)
  })
})

describe('ET-35 -- a TaskGroupColor is a Color without black', () => {
  // Spec: ET-35
  it.each([
    ['theme', THEME],
    ['palette red', PALETTE_RED],
    ['custom', CUSTOM],
  ])('a task group color of the %s form is read', (_form, color) => {
    expect(withColors(THEME, color).ok).toBe(true)
  })

  // Spec: ET-35
  it('palette black is refused on a task group, though a task fill takes it', () => {
    expect(withColors(PALETTE_BLACK, THEME).ok).toBe(true)
    expect(withColors(THEME, PALETTE_BLACK).ok).toBe(false)
  })
})

describe('CP-9 -- EditDocument validates and returns a new document, and settles nothing', () => {
  // Spec: CP-9
  it('an accepted edit returns another document and leaves the given one as it was', () => {
    const opened = documentFromJson(TEMPLATE_TEXT)
    if (!opened.ok) throw new Error('premise: the template decodes')
    const before = structuredClone(opened.document)
    const task = opened.document.scheduleData.tasks![0]!
    const result = editDocument(opened.document, { type: 'editTask', taskUid: task.uid, set: { name: 'Renamed by CP-9' } } as never, LIMITS, 'Row')
    if (!result.ok) throw new Error(`premise: the rename is accepted, was ${JSON.stringify(result.refusals)}`)
    expect(result.document).not.toBe(opened.document)
    expect(result.document.scheduleData.tasks!.find((one) => one.uid === task.uid)?.name).toBe('Renamed by CP-9')
    expect(opened.document).toEqual(before)
    expect(result.document.documentStamp).toEqual(before.documentStamp)
  })

  // Spec: CP-9
  it('a refused edit returns refusals and no document', () => {
    const opened = documentFromJson(TEMPLATE_TEXT)
    if (!opened.ok) throw new Error('premise: the template decodes')
    const result = editDocument(opened.document, { type: 'editTask', taskUid: 999999, set: { name: 'x' } } as never, LIMITS, 'Row') as unknown as Record<string, unknown>
    expect(result['ok']).toBe(false)
    expect(result['document']).toBeUndefined()
    expect((result['refusals'] as readonly unknown[]).length).toBeGreaterThan(0)
  })
})
