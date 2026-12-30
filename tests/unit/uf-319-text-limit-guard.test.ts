// File: uf-319-text-limit-guard.test: Pins the guard of the screen fields that write a text column (UF-319, CR-951).

import { describe, expect, it } from 'vitest'

import {
  isOverLimit,
  isTypedByHost,
  markTextLimit,
  textLimitGuardOf,
  titleWithinLimit,
  type TextLimitTold,
} from '../../src/framework/dom-screen-surface/text-limit-guard'

interface StandInField {
  readonly attributes: Map<string, string>
  value: string
  setAttribute(name: string, value: string): void
  getAttribute(name: string): string | null
}

function standInField(value = ''): StandInField {
  const attributes = new Map<string, string>()
  return {
    attributes,
    value,
    setAttribute: (name, held) => void attributes.set(name, held),
    getAttribute: (name) => attributes.get(name) ?? null,
  }
}

function limitedField(characterLimit: number, fieldName: string, isUrl = false): StandInField {
  const field = standInField()
  markTextLimit(field as never, { characterLimit, fieldName, isUrl })
  return field
}

function guardTelling(told: TextLimitTold[]) {
  const measure = {
    countOf: (text: string) => [...text].length,
    headWithin: (text: string, limit: number) => [...text].slice(0, limit).join(''),
  }
  return textLimitGuardOf({} as Document, { measure, tell: (one) => void told.push(one) })
}

// Spec: IMPS-2222, IMPS-2224, SCN-380
describe('markTextLimit -- a field drawn for a text column carries its limit', () => {
  it('Given a field with no limit, When it is marked, Then it carries no mark', () => {
    const drawn = standInField()
    markTextLimit(drawn as never, undefined)
    expect([...drawn.attributes.keys()]).toEqual([])
  })

  it('Given the task name field, When it is marked, Then it carries the limit and the field name and no URL mark', () => {
    const drawn = limitedField(512, 'タスク名')
    expect(Object.fromEntries(drawn.attributes)).toEqual({ 'data-character-limit': '512', 'data-field-name': 'タスク名' })
  })

  it('Given a hyperlink URL field, When it is marked, Then it also carries the URL mark', () => {
    expect(limitedField(512, 'URL', true).attributes.get('data-url-field')).toBe('true')
  })
})

// Spec: IMPS-2224, SCN-383
describe('isOverLimit -- a pasted URL over the limit is left out whole', () => {
  it('Given a URL field of 512, When a URL of 513 characters is pasted, Then the URL is over and RS-132 is told', () => {
    const told: TextLimitTold[] = []
    expect(isOverLimit(guardTelling(told), limitedField(512, 'URL', true), `https://${'a'.repeat(505)}`)).toBe(true)
    expect(told).toEqual([{ reason: 'RS-132', fieldName: 'URL', characterLimit: 512, leftOutCount: null }])
  })

  it('Given a URL field of 512, When a URL of 512 characters is pasted, Then nothing is told', () => {
    const told: TextLimitTold[] = []
    expect(isOverLimit(guardTelling(told), limitedField(512, 'URL', true), `https://${'a'.repeat(504)}`)).toBe(false)
    expect(told).toEqual([])
  })

  it('Given no guard, When a URL is pasted, Then the URL is never over', () => {
    expect(isOverLimit(null, limitedField(512, 'URL', true), 'x'.repeat(600))).toBe(false)
  })
})

// Spec: IMPS-2224, IMPS-2223, SCN-384
describe('titleWithinLimit -- the title a link paste fills is cut at the limit', () => {
  it('Given a title field of 512, When a title of 515 characters comes with the link, Then 512 are kept and RS-131 tells 3 left out', () => {
    const told: TextLimitTold[] = []
    const kept = titleWithinLimit(guardTelling(told), limitedField(512, 'タイトル') as never, 't'.repeat(515))
    expect([...kept]).toHaveLength(512)
    expect(told).toEqual([{ reason: 'RS-131', fieldName: 'タイトル', characterLimit: 512, leftOutCount: 3 }])
  })

  it('Given a title that fits, When it comes with the link, Then it is kept whole and nothing is told', () => {
    const told: TextLimitTold[] = []
    expect(titleWithinLimit(guardTelling(told), limitedField(512, 'タイトル') as never, 'Docs')).toBe('Docs')
    expect(told).toEqual([])
  })
})

// Spec: IMPS-2223
describe('isTypedByHost -- a fitting part is typed as the host types', () => {
  it('Given a host that types, When a text is typed, Then the host took it', () => {
    const typed: string[] = []
    const host = { execCommand: (_: string, __: boolean, text: string) => typed.push(text) > 0 }
    expect(isTypedByHost(host as never, 'abc')).toBe(true)
    expect(typed).toEqual(['abc'])
  })

  it('Given a host with no execCommand, When a text is typed, Then the host did not take it', () => {
    expect(isTypedByHost({} as never, 'abc')).toBe(false)
  })
})
