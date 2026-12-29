import { afterEach, expect, it, vi } from 'vitest'

import { mspdiText } from './codex-uat-codec-stage'
import { openedStage, standInFile } from './codex-uat-stage'

const START = '2026-04-06T08:00:00'
const FINISH = '2026-04-06T17:00:00'
const ACTUAL_START = `<ActualStart>${START}</ActualStart>`
const EXPLICIT_STOP = '<Stop>2026-04-06T12:00:00</Stop>'
const COMPLETE = '<PercentComplete>100</PercentComplete>'
const HALF = '<PercentComplete>50</PercentComplete>'

function projectWithTaskProgress(progressElements: readonly string[]): string {
  const text = mspdiText(START, FINISH, 'PT8H', progressElements[0] ?? '')
  const otherTasks = progressElements.slice(1).map((progress, index) => {
    const uid = index + 2
    return `<Task><UID>${uid}</UID><Name>Task ${uid}</Name><OutlineLevel>1</OutlineLevel>`
      + `<Start>${START}</Start><Finish>${FINISH}</Finish>${progress}</Task>`
  })
  return text.replace('</Tasks>', `${otherTasks.join('')}</Tasks>`)
}

afterEach(() => { vi.unstubAllGlobals() })

// Spec: MR-8, U-62
// Given an MSPDI file with zero, one or several tasks affected by each reason.
// When the user opens the file as a replacement.
// Then the report lists each positive count once and interpolates it into the approved words.
it.each([
  { label: 'neither reason', tasks: [''], expected: [] },
  {
    label: 'filled start and stop count as one task',
    tasks: [HALF],
    expected: [['RS-118', 'GRS filled in missing actual dates for 1 tasks.']],
  },
  {
    label: 'missing ActualFinish with explicit start and stop',
    tasks: [ACTUAL_START + EXPLICIT_STOP + COMPLETE],
    expected: [['RS-119', '1 tasks are 100% complete in the MSPDI file but have no actual finish date. GRS treats the tasks as in progress.']],
  },
  {
    label: 'both reasons apply to a single task',
    tasks: [COMPLETE],
    expected: [
      ['RS-118', 'GRS filled in missing actual dates for 1 tasks.'],
      ['RS-119', '1 tasks are 100% complete in the MSPDI file but have no actual finish date. GRS treats the tasks as in progress.'],
    ],
  },
  {
    label: 'independent totals across several tasks',
    tasks: [COMPLETE, HALF, ACTUAL_START + EXPLICIT_STOP + COMPLETE, HALF, ''],
    expected: [
      ['RS-118', 'GRS filled in missing actual dates for 3 tasks.'],
      ['RS-119', '2 tasks are 100% complete in the MSPDI file but have no actual finish date. GRS treats the tasks as in progress.'],
    ],
  },
])('$label', async ({ tasks, expected }) => {
  const stage = await openedStage('saved.json')
  const file = standInFile('progress.xml', projectWithTaskProgress(tasks), [])
  stage.opens.push(file.handle)
  await stage.key('O', true)
  expect(stage.last().openModal?.surface).toBe('Open As Dialog')
  await stage.press('Open As Dialog', 'IC-71')
  if (stage.last().confirmation !== null) await stage.press('Confirmation Message', null, 'proceed')

  expect(stage.loop.document().scheduleData.tasks).toHaveLength(tasks.length)
  const modal = stage.last().openModal
  if (expected.length > 0) expect(modal?.surface).toBe('Import Report Dialog')
  const lines = modal !== null && 'reportLines' in modal ? modal.reportLines : []
  const progressLines = lines.filter(({ reason }) => reason === 'RS-118' || reason === 'RS-119')
  expect(progressLines.map(({ reason, text }) => [reason, text])).toEqual(expected)
})
