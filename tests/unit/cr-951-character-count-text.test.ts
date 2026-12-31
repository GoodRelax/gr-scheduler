// File: cr-951-character-count-text.test: Pins how a character count or limit is written where GRS tells it (CR-951).

import { describe, expect, it } from 'vitest'

import { characterCountText } from '../../src/adapter/screen-renderer/notifications'

// Spec: IMPS-2014, IMPS-2223, SCN-381
describe('characterCountText -- a count of characters is written with digit groups', () => {
  it.each([
    [512, '512'],
    [65535, '65,535'],
    [65536, '65,536'],
  ])('Given %i characters, When the count is written, Then it reads %s', (count, written) => {
    expect(characterCountText(count)).toBe(written)
  })
})
