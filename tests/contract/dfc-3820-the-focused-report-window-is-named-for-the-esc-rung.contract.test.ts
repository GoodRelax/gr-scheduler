// File: dfc-3820-the-focused-report-window-is-named-for-the-esc-rung.contract.test: DFC-3820: the focused Delay Diagnosis Report window is read under its window name, so one Esc closes it first.

import { describe, expect, it } from 'vitest'

import { windowClosedByEscape } from '../../src/entity/document-model/screen-state/screen-state'
import { FakeElement, descendants } from '../fixtures/fake-browser'
import { templateDocument } from './cr-610-file-flow-stage'
import { windowStage } from './cr-731-window-stage'

// Spec: RG-16, IN-4, U-66
describe('DFC-3820 -- the focused report window is named for the Esc rung', () => {
  it('focus inside the report window reads as delayDiagnosisReport, the WindowName the Esc rung closes first', async () => {
    const stage = await windowStage(templateDocument())
    // Why: the stand-in document keeps the focus in its world; the reader asks the host, as a browser would.
    Object.defineProperty(stage.built.host, 'activeElement', { get: () => stage.built.world.activeElement, configurable: true })
    await stage.press('IC-107')
    const window = stage.window()
    expect(window, 'premise: IC-107 opened the report window').not.toBeNull()
    const inside = descendants(window as FakeElement).find((one) => one.tagName === 'BUTTON' || one.tagName === 'INPUT')
    expect(inside, 'premise: the report window holds something that takes the focus').toBeDefined()
    ;(inside as FakeElement).focus()
    expect(stage.focusedWindow()).toBe('delayDiagnosisReport')
  })

  it('with the report focused and the resource list in front, one Esc closes the report (the focused window first)', () => {
    const standing = {
      isSearchWindowStanding: false,
      isDelayDiagnosisReportStanding: true,
      isResourceListStanding: true,
      isResourceListInFront: true,
      focusedWindow: 'delayDiagnosisReport',
    }
    expect(windowClosedByEscape(standing as unknown as Parameters<typeof windowClosedByEscape>[0])).toBe('delayDiagnosisReport')
  })
})
