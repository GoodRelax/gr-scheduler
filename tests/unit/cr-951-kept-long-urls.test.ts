// File: cr-951-kept-long-urls.test: Pins the MS Project URL limit and when RS-144 is told for URLs an import kept aside (CR-951).

import { describe, expect, it } from 'vitest'

import { isOverMsProjectUrlLimit } from '../../src/entity/document-model/schedule/schedule'
import { tellKeptLongUrls } from '../../src/framework/single-html-shell/outcome-notifications-and-questions'
import type { OpenChoice } from '../../src/use-case/import-document/import-document'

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

// Spec: IMPS-2330, RS-144
describe('tellKeptLongUrls -- RS-144 carries the count, and never for an overlay', () => {
  it.each<[OpenChoice, number | undefined, readonly (readonly [string, number | null])[]]>([
    ['replace', 2, [['RS-144', 2]]],
    ['merge', 1, [['RS-144', 1]]],
    ['baseline', 3, []],
    ['replace', 0, []],
    ['merge', undefined, []],
  ])('Given the choice %s and %s kept URLs, When the import is told, Then the notifications are %j', (choice, count, told) => {
    const raised: (readonly [string, number | null])[] = []
    tellKeptLongUrls({ raiseNotification: (reason, value) => raised.push([reason, value ?? null]) }, count, choice)
    expect(raised).toEqual(told)
  })
})
