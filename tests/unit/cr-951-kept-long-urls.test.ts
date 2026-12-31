// File: cr-951-kept-long-urls.test: Pins the MS Project URL limit that the MSPDI export, import and merge share (CR-951).

import { describe, expect, it } from 'vitest'

import { isOverMsProjectUrlLimit } from '../../src/entity/document-model/schedule/schedule'

// Spec: EX-60, IMPS-2330, MG-16
describe('isOverMsProjectUrlLimit -- MS Project holds a URL of at most 512 UTF-16 units', () => {
  it.each([
    [undefined, false],
    ['a'.repeat(512), false],
    ['a'.repeat(513), true],
    ['\u{1F600}'.repeat(257), true],
  ])('Given a URL %#, When it is measured, Then over is %s', (url, isOver) => {
    expect(isOverMsProjectUrlLimit(url)).toBe(isOver)
  })
})
