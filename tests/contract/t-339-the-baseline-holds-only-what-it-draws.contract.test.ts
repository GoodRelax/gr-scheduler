// File: t-339-the-baseline-holds-only-what-it-draws.contract.test: T-339 spec-only case: the overlaid pre-change plan holds only what it needs to draw, no dependency, calendar, assignee or assignment

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { importDocument } from '../../src/use-case/import-document/import-document'

const TEMPLATE_TEXT = readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')

// Why: AT-134 to AT-138 are the columns of BaselineTask (ET-18); anything else would be held beyond the drawing.
const DRAWN_COLUMNS = new Set(['uid', 'name', 'start', 'finish', 'milestone'])

const nested = (flat: Readonly<Record<string, unknown>>): DocumentSettings => {
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(flat)) {
    const path = key.split('.')
    let at = out
    for (const step of path.slice(0, -1)) {
      if (typeof at[step] !== 'object' || at[step] === null) at[step] = {}
      at = at[step] as Record<string, unknown>
    }
    at[path[path.length - 1] as string] = structuredClone(flat[key])
  }
  return out as unknown as DocumentSettings
}

function opened(edit: (raw: Record<string, any>) => void): Document {
  const raw = JSON.parse(TEMPLATE_TEXT) as Record<string, any>
  edit(raw)
  const decoded = documentFromJson(JSON.stringify(raw))
  if (!decoded.ok) throw new Error(`the template does not decode: ${JSON.stringify(decoded.faults)}`)
  return decoded.document
}

describe('IMPS-1455 -- the pre-change plan keeps no dependency, calendar, assignee or assignment', () => {
  // Spec: IMPS-1455
  it('overlaying the sample on a copy without links, resources and assignments holds drawn columns only', () => {
    const incoming = opened(() => undefined)
    const current = opened((raw) => {
      delete raw.scheduleData.resources
      delete raw.scheduleData.assignments
      for (const task of raw.scheduleData.tasks) delete task.predecessorLinks
    })
    expect((incoming.scheduleData.assignments ?? []).length, 'premise: the overlay file carries assignments').toBeGreaterThan(0)
    const outcome = importDocument({
      current,
      incoming,
      format: 'grsJson',
      choice: 'baseline',
      isValidationPassed: true,
      isAnotherOpenInProgress: false,
      isUnsavedEditsDiscardConfirmed: true,
      merge: null,
      defaultSettings: nested(SETTINGS_DEFAULTS as Readonly<Record<string, unknown>>),
      importSessionId: 't-339-baseline',
    })
    if (!outcome.ok) throw new Error(`premise: the overlay is accepted, was ${JSON.stringify(outcome.refusal)}`)
    const held = outcome.document.scheduleData.baselineTasks ?? []
    expect(held.length).toBeGreaterThan(0)
    for (const one of held) expect(Object.keys(one).filter((key) => !DRAWN_COLUMNS.has(key)), `baseline task ${String(one.uid)}`).toEqual([])
    expect(outcome.document.scheduleData.assignments ?? []).toEqual([])
    expect(outcome.document.scheduleData.resources ?? []).toEqual([])
    expect(outcome.document.scheduleData.calendars).toEqual(current.scheduleData.calendars)
    expect((outcome.document.scheduleData.tasks ?? []).some((task) => task.predecessorLinks !== undefined)).toBe(false)
  })
})
