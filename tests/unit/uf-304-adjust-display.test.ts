// File: uf-304-adjust-display.test: Unit test: UF-304 adjust-display (UC-016, CP-58, PI-58).

import { describe, expect, it } from 'vitest'

import { THEME_COLOR, type Color } from '../../src/entity/document-model/schedule/schedule'
import type { DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import { colorCommandsOf } from '../../src/use-case/adjust-display/adjust-display'

const written = (color: Color): DocumentCommand => ({ type: 'writtenColor', color }) as unknown as DocumentCommand
const MADE_TRANSPARENT = { type: 'madeTransparent' } as unknown as DocumentCommand
const LIGHT = false

// Spec: CP-58, CV-4, CV-5, CV-9
describe('UF-304 -- the answer of a color field becomes the command that writes the color or makes it transparent', () => {
  it('an empty answer (settled to null) writes the theme color', () => {
    expect(colorCommandsOf(null, { type: 'palette', name: 'red' }, LIGHT, written, MADE_TRANSPARENT)).toEqual([written(THEME_COLOR)])
  })

  it('a palette name writes that palette color', () => {
    expect(colorCommandsOf('green', undefined, LIGHT, written, null)).toEqual([written({ type: 'palette', name: 'green' })])
  })

  it('transparent hands back the field\'s own command, and only where the field offers one', () => {
    expect(colorCommandsOf('transparent', undefined, LIGHT, written, MADE_TRANSPARENT)).toEqual([MADE_TRANSPARENT])
    expect(colorCommandsOf('transparent', undefined, LIGHT, written, null)).toEqual([])
  })

  it('a name the palette does not hold writes nothing', () => {
    expect(colorCommandsOf('mauve', undefined, LIGHT, written, MADE_TRANSPARENT)).toEqual([])
  })

  it('a #rrggbb from the custom entrance is written on the side of the theme being drawn', () => {
    const [command] = colorCommandsOf('#336699', undefined, LIGHT, written, null)
    const color = (command as unknown as { readonly color: Color }).color
    expect(color.type).toBe('custom')
    expect(color.type === 'custom' ? color.light?.hexColor : null).toBe('#336699')
  })
})
