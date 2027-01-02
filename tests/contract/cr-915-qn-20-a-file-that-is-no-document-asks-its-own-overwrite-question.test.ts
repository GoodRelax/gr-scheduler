// File: cr-915-qn-20-a-file-that-is-no-document-asks-its-own-overwrite-question.test: CR-915 wave C (9): IC-140, IC-169 and IC-158 ask QN-20 over an occupied file, and the next Ctrl+S still saves (T-290, DI-4).

import { describe, expect, it } from 'vitest'

import { KEY, type KeyInput } from '../../src/adapter/input-command-translator/input-command-translator'
import { ONE_PARENT } from './cr-731-documents'
import { benchOver, diagnosisStarted, pressEntry, proposalsShown, type FixBench } from './cr-731-shell'
import { STATE_MACHINES_SOURCE } from './cr-731-stage'
import { reasonWords, type StandInFile } from './cr-610-file-flow-stage'
import { specTable } from './spec-table'

const QN_20 = 'QN-20'
const OLD_TEXT = 'old contents of the chosen file'
const NOT_AVAILABLE = reasonWords('RS-3').text

const escapeKey: KeyInput = { kind: 'key', key: KEY.escape, modifiers: { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false } }

type Answer = 'Yes' | 'No' | 'Esc'

async function answerWith(bench: FixBench, answer: Answer): Promise<void> {
  if (answer === 'Esc') return bench.built.key(escapeKey)
  return bench.built.answer(answer === 'Yes' ? 'proceed' : 'cancel')
}

function occupiedFile(bench: FixBench, name: string): StandInFile {
  const file = bench.built.file(name, new TextEncoder().encode(OLD_TEXT))
  bench.built.browser.toSave.push(file)
  return file
}

const textOf = (file: StandInFile): string => new TextDecoder().decode(file.bytes())

function notificationTexts(bench: FixBench): string[] {
  return bench.built.last().notifications.map((one) => JSON.stringify(one))
}

// Spec: QN-20, T-290, DI-4, IC-140, IC-158, IC-169
describe('T-290 / DI-4 -- the manuscript and the table the cases read', () => {
  it('T-234 holds QN-20, and isOverwriteQuestion and overwriteQuestionRaised name it', () => {
    expect(specTable('T-234').rows.map((one) => one.id)).toContain(QN_20)
    const source = JSON.stringify(STATE_MACHINES_SOURCE)
    // Why: CR-947 adds QN-21, the third overwrite question, to the same condition.
    expect(source).toContain("confirmationStateMachine.question.question in ['QN-4', 'QN-20', 'QN-21']")
  })
})

describe('IC-140 -- the report written over an occupied file (CR-915 1.2)', () => {
  it.each<[Answer, boolean]>([
    ['Yes', true],
    ['No', false],
    ['Esc', false],
  ])('answered %s: the file holds the report only on Yes, and Ctrl+S then saves', async (answer, isWritten) => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await diagnosisStarted(bench)
    const chosen = occupiedFile(bench, 'report.md')
    await pressEntry(bench.built, 'IC-140')
    expect(bench.built.last().confirmation?.question, 'GRS asks QN-20, not the document question QN-4').toBe(QN_20)
    await answerWith(bench, answer)
    expect(bench.built.last().confirmation, 'the answer takes the question down').toBeNull()
    if (isWritten) expect(textOf(chosen)).toMatch(/^# /)
    else expect(textOf(chosen)).toBe(OLD_TEXT)
    bench.built.written.length = 0
    await bench.built.save()
    expect(bench.built.written, 'the next Ctrl+S writes the work file').toEqual(['mine.json'])
    for (const words of [NOT_AVAILABLE.ja, NOT_AVAILABLE.en]) {
      expect(notificationTexts(bench).some((one) => one.includes(words)), `no "${words}"`).toBe(false)
    }
  })

  it('an empty file is written without a question', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await diagnosisStarted(bench)
    const chosen = bench.built.file('report.md', new Uint8Array(0))
    bench.built.browser.toSave.push(chosen)
    await pressEntry(bench.built, 'IC-140')
    expect(bench.built.last().confirmation).toBeNull()
    expect(textOf(chosen)).toMatch(/^# /)
  })

  it('the .md never becomes the work file, and the unsaved mark of the document stays (FR-100)', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown(bench)
    await pressEntry(bench.built, 'IC-157')
    expect(bench.built.loop.hasUnsavedEdits(), 'premise: the fix left an unsaved edit').toBe(true)
    await bench.built.repaint()
    const header = bench.built.last().appHeaderItems
    const chosen = occupiedFile(bench, 'report.md')
    await pressEntry(bench.built, 'IC-140')
    await answerWith(bench, 'Yes')
    expect(textOf(chosen)).toMatch(/^# /)
    expect(bench.built.loop.hasUnsavedEdits(), 'documentFileSaved was not sent').toBe(true)
    await bench.built.repaint()
    expect(bench.built.last().appHeaderItems.openedFileName).toBe(header.openedFileName)
  })
})

describe('IC-169 -- the fix record written over an occupied file', () => {
  it.each<Answer>(['Yes', 'No', 'Esc'])('answered %s: QN-20 is asked and Ctrl+S then saves', async (answer) => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown(bench)
    await pressEntry(bench.built, 'IC-157')
    const chosen = occupiedFile(bench, 'record.tsv')
    await pressEntry(bench.built, 'IC-169')
    expect(bench.built.last().confirmation?.question).toBe(QN_20)
    await answerWith(bench, answer)
    if (answer === 'Yes') expect(textOf(chosen)).not.toBe(OLD_TEXT)
    else expect(textOf(chosen)).toBe(OLD_TEXT)
    bench.built.written.length = 0
    await bench.built.save()
    expect(bench.built.written).toEqual(['mine.json'])
  })
})

describe('IC-158 -- the backup before a fix written over an occupied file', () => {
  it.each<Answer>(['Yes', 'No'])('answered %s: QN-20 is asked and only Yes writes the backup', async (answer) => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown(bench)
    const chosen = occupiedFile(bench, 'copy.json')
    await pressEntry(bench.built, 'IC-158')
    expect(bench.built.last().confirmation?.question).toBe(QN_20)
    await answerWith(bench, answer)
    expect(textOf(chosen) === OLD_TEXT).toBe(answer === 'No')
    bench.built.written.length = 0
    await bench.built.save()
    expect(bench.built.written).toEqual(['mine.json'])
  })
})
