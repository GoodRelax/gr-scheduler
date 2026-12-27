// File: dfc-1229-fr-133-the-markers-are-drawn-while-a-diagnosis-is-shown.test: DFC-1229: while a delay diagnosis is shown the progress markers are drawn though S-63 is false, and S-63 is not written (FR-133, FR-049).

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type {
  HumanInput,
  InputModifiers,
  PointerInput,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart, ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { frameLoop, type FrameEnvironment } from '../../src/framework/single-html-shell/frame-loop'
import { bare, specTable } from './spec-table'
import { shownAsSvg } from '../beneath-picture-svg'

const TEMPLATE = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, any>

// Spec: FR-130, T-109
const DIAGNOSE_ENTRY = specTable('T-109').rows.find((one) => (one.cells.join(' ')).includes('遅延診断を行う'))?.id ?? ''
const APP_HEADER = bare(specTable('T-109').rows.find((one) => one.id === DIAGNOSE_ENTRY)?.by['面'] ?? '')

// Spec: T-109
const END_ENTRY = 'IC-40'
const END_SURFACE = bare(specTable('T-109').rows.find((one) => one.id === END_ENTRY)?.by['面'] ?? '')

const ROW_ID = '11111111-1111-4111-8111-111111111111'

const documentWith = (isProgressMarkerVisible: boolean): Document => {
  const template = structuredClone(TEMPLATE.documentSettings)
  const settings = {
    ...template,
    scheduleCanvasElements: { ...template.scheduleCanvasElements, isProgressStatusMarkVisible: isProgressMarkerVisible },
  }
  const scheduleData = structuredClone(TEMPLATE.scheduleData)
  return {
    '$schema': TEMPLATE['$schema'],
    grsJsonVersion: TEMPLATE.grsJsonVersion,
    documentStamp: structuredClone(TEMPLATE.documentStamp),
    documentSettings: settings,
    scheduleData: {
      scheduleDataTimeZone: scheduleData.scheduleDataTimeZone,
      sourceFormat: scheduleData.sourceFormat,
      importedTopTaskOutlineLevel: scheduleData.importedTopTaskOutlineLevel,
      mspdiImportCount: scheduleData.mspdiImportCount,
      highestIssuedUid: 100,
      project: { ...scheduleData.project, statusDate: '2026-04-15T17:00:00' },
      calendars: scheduleData.calendars,
      tasks: [
        {
          uid: 1, name: 'Held', start: '2026-04-06T00:00:00', finish: '2026-04-20T00:00:00',
          milestone: false, percentComplete: 0, siblingIndex: 0,
          grs: {
            style: {
              taskShape: 'rectangle',
              fill: { color: { type: 'theme' }, opacityPercent: 100 },
              stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 },
            },
            taskGroupId: ROW_ID,
          },
        },
      ],
      taskGroups: [{ id: ROW_ID, name: 'Alpha', siblingIndex: 0, style: { color: { type: 'theme' } } }],
    },
  } as unknown as Document
}

const SCREEN: FrameEnvironment = { width: 1400, height: 800, appHeaderHeight: 56, scrollbarThickness: 8 }
const GLOBAL = globalThis as unknown as Record<string, unknown>
const realRaf = GLOBAL['requestAnimationFrame']

afterEach(() => {
  if (realRaf === undefined) delete GLOBAL['requestAnimationFrame']
  else GLOBAL['requestAnimationFrame'] = realRaf
})

const NO_MODIFIERS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }

const pointer = (phase: PointerInput['phase'], x: number, y: number): PointerInput => ({
  kind: 'pointer', phase, button: 'left', x, y, modifiers: NO_MODIFIERS, clickCount: 1,
})

const benchOf = (isProgressMarkerVisible: boolean) => {
  const waiting: ((time: number) => void)[] = []
  GLOBAL['requestAnimationFrame'] = (callback: (time: number) => void): number => waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) for (const run of waiting.splice(0)) run(turn)
  }
  let aimed: ScreenPart | null = null
  let shown = ''
  const surface: ScreenSurface = {
    showScreenView: () => undefined,
    readFieldCommit: () => null,
    readScreenPartAt: () => aimed,
  }
  const loop = frameLoop({ showBeneathPicture: shownAsSvg((svg: string) => void (shown = svg)) } as never, documentWith(isProgressMarkerVisible), SCREEN, { surface, language: 'ja' })
  drain()
  const send = (input: HumanInput): void => {
    loop.receiveInput(input)
    drain()
  }
  return {
    svg: () => shown,
    canvasElements: () => loop.document().documentSettings?.scheduleCanvasElements as unknown as Record<string, unknown>,
    pressEnd: (): void => {
      aimed = { part: END_SURFACE, entry: END_ENTRY, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: null } as unknown as ScreenPart
      send(pointer('down', 700, 20))
      send(pointer('up', 700, 20))
      aimed = null
    },
    pressDiagnose: (): void => {
      aimed = { part: APP_HEADER, entry: DIAGNOSE_ENTRY, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: null } as unknown as ScreenPart
      send(pointer('down', 700, 20))
      send(pointer('up', 700, 20))
      aimed = null
    },
  }
}

const hasMarkers = (svg: string): boolean => svg.includes('data-figure="task-1-marker"')

describe('DFC-1229: a diagnosis draws the progress markers whatever S-63 holds (FR-133, FR-049)', () => {
  it('FR-130 premise: the entrance that starts a diagnosis is found in table T-109', () => {
    expect(DIAGNOSE_ENTRY).not.toBe('')
    expect(APP_HEADER).toBe('App Header')
    expect(END_SURFACE).toBe('Command Palette')
  })

  it('FR-049 premise: with S-63 false and no diagnosis the markers are not drawn', () => {
    const bench = benchOf(false)
    expect(hasMarkers(bench.svg())).toBe(false)
  })

  // Spec: IMPS-612, IMPS-864
  it('FR-133 starting a diagnosis draws the markers although S-63 is false (DFC-1229)', () => {
    const bench = benchOf(false)
    bench.pressDiagnose()
    expect(hasMarkers(bench.svg())).toBe(true)
  })

  // Spec: IMPS-611
  it('FR-133 starting a diagnosis does not write S-63 (MUST NOT)', () => {
    const bench = benchOf(false)
    bench.pressDiagnose()
    expect(bench.canvasElements()['isProgressStatusMarkVisible']).toBe(false)
  })

  it('FR-130 the second press of the entrance closes the window alone: the markers stay drawn (CR-781)', () => {
    const bench = benchOf(false)
    bench.pressDiagnose()
    bench.pressDiagnose()
    expect(hasMarkers(bench.svg())).toBe(true)
  })

  // Spec: IMPS-613
  it('FR-130 IC-40 ends the diagnosis (RW-1): the markers go away again, S-63 being false (CR-797)', () => {
    const bench = benchOf(false)
    bench.pressDiagnose()
    bench.pressEnd()
    expect(hasMarkers(bench.svg())).toBe(false)
    expect(bench.canvasElements()['isProgressStatusMarkVisible']).toBe(false)
  })

  it('FR-133 with S-63 true the markers stay drawn through a diagnosis', () => {
    const bench = benchOf(true)
    bench.pressDiagnose()
    expect(hasMarkers(bench.svg())).toBe(true)
  })
})
