// File: cr-965-gr-scheduler-cli-raises-a-minor-version.contract.test: CR-965: IMPS-2244, IMPS-2253 and IMPS-2254 under a build one minor version newer than the file.

import { readdirSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { minorAfter } from '../fixtures/grs-json-version'
import {
  CURRENT_VERSION, PLAN, answerOf, apply, bakOf, documentIn, documentOf, fileText, folderOf, makeFolder, removeFolders, renameOf, textOf,
} from './cr-954-gr-scheduler-cli-fixtures'

// Why: the newest version may be x.0.0, which has no older minor version, so the build under test knows one more.
vi.mock('../../src/framework/single-html-shell/startup-template-manifest.json',
  /** @purity non-pure */
  async (importOriginal) => {
    const manifest = (await importOriginal<{ default: { grsJsonVersion: string } }>()).default
    const { minorAfter: next } = await import('../fixtures/grs-json-version')
    return { default: { ...manifest, grsJsonVersion: next(manifest.grsJsonVersion) } }
  },
)

const BUILD_VERSION = minorAfter(CURRENT_VERSION)
const NEW_NAME = 'Acceptance'
const FILE = textOf(documentOf())
const RECENT = '\u8a08\u753b-auto-bak-20261230-235000.json'

/** @purity pure */
function dated(day: string): string {
  return `\u8a08\u753b-auto-bak-${day}-100000.json`
}

afterEach(removeFolders)

describe('GoodRelax Scheduler Command Line Interface edits a file of an older minor version (FR-397)', () => {
  // Spec: IMPS-2244, IMPS-2253
  it('IMPS-2244 a minor version rise is told in the answer and on standard error, with no cannot-open warning and no conversion backup', async () => {
    const folder = makeFolder({ [PLAN]: FILE, [RECENT]: FILE })
    const ran = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(ran.code).toBe(0)
    expect(answerOf(ran)['grsJsonVersion']).toEqual({ before: CURRENT_VERSION, after: BUILD_VERSION })
    expect(ran.stderr).toBe(`GoodRelax Scheduler Command Line Interface saves ${PLAN} as GRS JSON ${BUILD_VERSION}.`)
    expect(documentIn(folder)['grsJsonVersion']).toBe(BUILD_VERSION)
    expect(fileText(folder, bakOf(PLAN))).toBe(FILE)
    expect(Object.keys(folderOf(folder)).sort()).toEqual([RECENT, PLAN, bakOf(PLAN)].sort())
  })

  // Spec: IMPS-2254
  it('IMPS-2254 condition 4 holds: an old backup of an older minor version is deleted', async () => {
    const old = dated('20261102')
    const recent = Array.from({ length: 10 }, (_, index) => dated(`202612${20 + index}`))
    const folder = makeFolder(Object.fromEntries([PLAN, old, ...recent].map((name) => [name, FILE])))
    const ran = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(ran.code).toBe(0)
    expect(ran.stderr).toContain(old)
    const names = readdirSync(join(folder))
    expect(names).not.toContain(old)
    expect(names).toEqual(expect.arrayContaining(recent))
  })
})
