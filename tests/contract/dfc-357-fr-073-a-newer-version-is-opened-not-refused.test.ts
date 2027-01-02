// File: dfc-357-fr-073-a-newer-version-is-opened-not-refused.test: DFC-357 / FR-073 fix-confirmation anchor: a newer document with nothing unread is opened, not refused (FR-360 refuses the rest).

import { describe, expect, it } from 'vitest'
import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import startupTemplate from '../../src/framework/single-html-shell/startup-template.json'
import { comparedVersions, minorAfter } from '../fixtures/grs-json-version'

// Why: read off the bundled startup template rather than typed here, so
// moving the manuscript's version moves these cases with it.
const GREATEST_KNOWN: string = (startupTemplate as { grsJsonVersion: string }).grsJsonVersion

const COLUMN_FROM_THE_FUTURE = 'aColumnNoBuildOfThisToolCanRead'

// Why: built from GREATEST_KNOWN as the next minor (IMPS-1001), rather than a
// literal, so it stays newer however far the version moves.
const NEWER_THAN_KNOWN = minorAfter(GREATEST_KNOWN)

function templateCopy(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(startupTemplate)) as Record<string, unknown>
}

function handed(version: string, isColumnPlanted = true): string {
  const root = templateCopy()
  root['grsJsonVersion'] = version
  const schedule = root['scheduleData'] as { tasks: Record<string, unknown>[] }
  const first = schedule.tasks[0]
  if (first === undefined) throw new Error('the startup template holds no task to plant on')
  if (isColumnPlanted) first[COLUMN_FROM_THE_FUTURE] = 'carried, not dropped'
  return JSON.stringify(root)
}

describe('DFC-357 / FR-073 -- a version newer than this build is opened, not refused', () => {
  it('sanity: the fixture is newer than the version this build knows', () => {
    expect(comparedVersions(NEWER_THAN_KNOWN, GREATEST_KNOWN)).toBeGreaterThan(0)
  })

  // Spec: IMPS-1002, IMPS-1008
  it('opens it when nothing in it goes unread (MUST), and does not refuse it (MUST NOT)', () => {
    const read = documentFromJson(handed(NEWER_THAN_KNOWN, false), GREATEST_KNOWN)
    expect(read.ok, read.ok ? '' : `refused: ${JSON.stringify(read.faults)}`).toBe(true)
    if (!read.ok) return
    expect(read.formatVersion).toBe('newerThanKnown')
  })

  // Spec: FR-360, IMPS-1005
  it('refuses it with RS-64 when a column in it cannot be read, naming the column, rather than dropping it to open', () => {
    const read = documentFromJson(handed(NEWER_THAN_KNOWN), GREATEST_KNOWN)
    expect(read.ok, 'FR-360: a newer document with an unread column is not opened').toBe(false)
    if (read.ok) return
    expect(read.reason, 'FR-360: the refusal carries RS-64').toBe('RS-64')
    expect(read.faults.some((one) => one.at.endsWith(COLUMN_FROM_THE_FUTURE))).toBe(true)
    expect(read.repair, 'IMPS-1005: nothing is offered to go on past').toBeUndefined()
  })

  // Why: the contrast rule 04 section 2 asks for -- if the repair had gone
  // the other way, this case would wrongly pass while RS-25 stopped meaning anything.
  it('still refuses an invented column when the version is one this build knows', () => {
    const read = documentFromJson(handed(GREATEST_KNOWN), GREATEST_KNOWN)
    expect(read.ok).toBe(false)
    if (read.ok) return
    expect(read.reason).toBe('RS-25')
    expect(read.faults.some((one) => one.at.endsWith(COLUMN_FROM_THE_FUTURE))).toBe(true)
  })

  it('still refuses a newer document whose fault is not an unknown key', () => {
    const root = templateCopy()
    root['grsJsonVersion'] = NEWER_THAN_KNOWN
    const schedule = root['scheduleData'] as { tasks: Record<string, unknown>[] }
    const first = schedule.tasks[0]
    if (first === undefined) throw new Error('the startup template holds no task to spoil')
    // Why: `uid` is an integer in every version of the shape, so a string
    // there is a fault no version can excuse.
    first['uid'] = 'not an integer'
    const read = documentFromJson(JSON.stringify(root), GREATEST_KNOWN)
    expect(read.ok).toBe(false)
    if (read.ok) return
    expect(read.reason, 'FR-073: a newer document refused carries RS-64').toBe('RS-64')
    expect(read.faults.some((one) => one.at.endsWith('/uid'))).toBe(true)
  })

  // Why: the second half of "must not open silently" this unit can answer --
  // an unversioned caller must not be told the document was found readable.
  it('says nothing was compared when the caller named no version', () => {
    const read = documentFromJson(JSON.stringify(templateCopy()))
    expect(read.ok).toBe(true)
    if (!read.ok) return
    expect(read.formatVersion).toBe('notCompared')
  })
})
