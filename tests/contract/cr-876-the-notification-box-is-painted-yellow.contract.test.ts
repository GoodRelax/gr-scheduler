// File: cr-876-the-notification-box-is-painted-yellow.contract.test: CR-876 tests: the notification box is painted by S-641 (ground), S-642 (rule), S-643 (quiet text); NT-8 entry and NT-7 box keep their rows.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { entryStyle, PAINT, STYLE, themeStyle } from '../../src/framework/dom-screen-surface/dom-screen-surface'

const HUE_DEFAULT = 214
const HUE_OTHER = 40

function variable(style: string, name: string): string {
  const found = new RegExp(`--gr-${name}:([^;]*);`).exec(style)
  if (found === null) throw new Error(`no --gr-${name} in ${style}`)
  return found[1] ?? ''
}

describe('CR-876 the notification box is painted yellow', () => {
  // Spec: NT-10, S-641, S-642, S-643
  it('Given theme light, When a notification stands, Then ground #fff8c5, rule #d4a72c, next-step text #5b6068', () => {
    const style = themeStyle({ preference: 'light', hue: HUE_DEFAULT })
    expect(variable(style, 'notificationGround')).toBe('#fff8c5')
    expect(variable(style, 'notificationRule')).toBe('#d4a72c')
    expect(variable(style, 'notificationQuiet')).toBe('#5b6068')
  })

  it('Given theme dark, When a notification stands, Then ground #4a3b00, rule #8a6d00, next-step text #d9c98a', () => {
    const style = themeStyle({ preference: 'dark', hue: HUE_DEFAULT })
    expect(variable(style, 'notificationGround')).toBe('#4a3b00')
    expect(variable(style, 'notificationRule')).toBe('#8a6d00')
    expect(variable(style, 'notificationQuiet')).toBe('#d9c98a')
  })

  it('Given the theme hue is not 214, Then the notification box colors do not change', () => {
    for (const preference of ['light', 'dark'] as const) {
      const base = themeStyle({ preference, hue: HUE_DEFAULT })
      const moved = themeStyle({ preference, hue: HUE_OTHER })
      for (const name of ['notificationGround', 'notificationRule', 'notificationQuiet']) {
        expect(variable(moved, name)).toBe(variable(base, name))
      }
    }
  })

  it('Given monochrome, Then the ground is S-641 with zero saturation (light #e2e2e2, dark #252525)', () => {
    const light = themeStyle({ preference: 'light', hue: HUE_DEFAULT, isMonochrome: true })
    const dark = themeStyle({ preference: 'dark', hue: HUE_DEFAULT, isMonochrome: true })
    // Why: the one graying writes hsl(0 0% L%); L is the S-641 lightness kept (#e2e2e2 = 226/255, #252525 = 37/255).
    const lightnessOf = (style: string): number => {
      const found = /^hsl\(0 0% ([0-9.]+)%\)$/.exec(variable(style, 'notificationGround'))
      return Math.round(((found === null ? NaN : Number(found[1])) * 255) / 100)
    }
    expect(lightnessOf(light)).toBe(0xe2)
    expect(lightnessOf(dark)).toBe(0x25)
  })

  // Spec: NT-10, NT-8, S-149, S-150
  it('Given a notification stands, Then the box takes the notification rows and the NT-8 entry keeps S-150 and S-149', () => {
    expect(STYLE.notification).toContain(`background:${PAINT.notificationGround};`)
    expect(STYLE.notification).toContain(`border:1px solid ${PAINT.notificationRule};`)
    expect(STYLE.notificationNextStep).toBe(`color:${PAINT.notificationQuiet};white-space:pre-line;`)
    expect(entryStyle()).toContain(`background:${PAINT.panel};`)
    expect(entryStyle()).toContain(`solid ${PAINT.rule};`)
  })

  // Spec: NT-10, NT-7
  it('Given the question surface (NT-7) is open, Then its ground is not the notification ground', () => {
    expect(STYLE.confirmation).toContain(`background:${PAINT.ground};`)
    expect(STYLE.confirmation).not.toContain(PAINT.notificationGround)
  })

  // Spec: NT-10, U-61, U-62, S-148
  it('Given Import Report Dialog or Difference Review Dialog shows a next step, Then its text stays on S-148, not S-643', () => {
    expect(STYLE.reportNextStep).toBe(`color:${PAINT.quiet};`)
    const modals = readFileSync(join(process.cwd(), 'src/framework/dom-screen-surface/open-modals-drawing.ts'), 'utf8')
    expect(modals).not.toContain('STYLE.notificationNextStep')
    expect(modals.split('STYLE.reportNextStep').length - 1).toBe(3)
    const notifications = readFileSync(join(process.cwd(), 'src/framework/dom-screen-surface/notifications-drawing.ts'), 'utf8')
    expect(notifications).toContain('STYLE.notificationNextStep')
  })
})
