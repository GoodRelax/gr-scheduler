// File: dfc-707-fr-102-a-hidden-palette-is-never-recorded-as-minimized.test: DFC-707 spec-only cases: FR-102 / T-280 -- the record's frame lines tell the palette as minimized only while it is shown and minimized; a hidden palette has no fold to tell.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { Clipboard, ClipboardContent } from '../../src/adapter/clipboard-gateway/clipboard'
import { keyOfRow, shellStage, surfaceOfEntrance, type ShellStage } from './cr-610-file-flow-stage'
import { unbroken } from './spec-table'

const MACHINES = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '_assets', 'tbl-state-machines.md'), 'utf8'))
const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Why: the state list, not the diagram -- the diagram became an SVG figure, which a text match
// cannot read.
const HIDDEN_STATE = '- `paletteDisplayStateMachine.hidden` —— '
const A_CHILD_OF_HIDDEN = '親 `paletteDisplayStateMachine.hidden`'
const SHOWN_MINIMIZED_STATE = '- `paletteDisplayStateMachine.shown.minimized` —— 親 `paletteDisplayStateMachine.shown`。'
const FR_102_SHOWN_BY_BAND = 'パレットを最小化している間、`GRS` は、グリップに載せた `IC-76` の押下状態で、いま記録しているかどうかを読ませること'

const RECORD_ENTRANCE = 'IC-76'
const MINIMIZE_ENTRANCE = 'IC-75'
const TOGGLE_KEY = 'SK-14'

function recordingClipboard(): { readonly clipboard: Clipboard; readonly sent: ClipboardContent[] } {
  const sent: ClipboardContent[] = []
  return {
    sent,
    clipboard: {
      writeClipboardContent: async (content) => {
        sent.push(content)
        return { ok: true }
      },
    },
  }
}

// Spec: IC-76, IC-75, SK-14
async function recordWithPaletteStates(): Promise<{ readonly shownThenMinimized: string[]; readonly hidden: string[] }> {
  const copy = recordingClipboard()
  const built: ShellStage = await shellStage({ clipboard: copy.clipboard })
  await built.press(surfaceOfEntrance(RECORD_ENTRANCE), RECORD_ENTRANCE)
  await built.press(surfaceOfEntrance(MINIMIZE_ENTRANCE), MINIMIZE_ENTRANCE)
  await built.key(keyOfRow(TOGGLE_KEY))
  await built.repaint()
  await built.key(keyOfRow(TOGGLE_KEY))
  await built.press(surfaceOfEntrance(RECORD_ENTRANCE), RECORD_ENTRANCE)
  const handed = copy.sent.find((one) => one.kind === 'record')
  if (handed === undefined) throw new Error('precondition: stopping the record handed nothing to the clipboard')
  const lines = handed.text.split('\n').slice(3)
  const shownThenMinimized: string[] = []
  const hidden: string[] = []
  let hiding = false
  let hides = 0
  for (const line of lines) {
    const cells = line.split('\t')
    if (cells[2] === 'in.key') {
      hides += 1
      hiding = hides === 1
      continue
    }
    if (cells[2] !== 'frame') continue
    if (hiding) hidden.push(cells[3] ?? '')
    else if (hides === 0) shownThenMinimized.push(cells[3] ?? '')
  }
  return { shownThenMinimized, hidden }
}

describe('DFC-707 -- the manuscript these cases are driven by', () => {
  it('T-280: the hidden state of the palette machine holds no child; the minimized fold is a child of shown', () => {
    expect(MACHINES).toContain(HIDDEN_STATE)
    expect(MACHINES).not.toContain(A_CHILD_OF_HIDDEN)
    expect(MACHINES).toContain(SHOWN_MINIMIZED_STATE)
  })

  it('FR-102: a minimized palette is read from IC-76 on the grab band', () => {
    expect(REQUIREMENTS).toContain(FR_102_SHOWN_BY_BAND)
  })
})

describe('DFC-707 -- FR-102 the record while the palette is hidden', () => {
  it('T-280 control: frames drawn while the palette is shown and minimized say minimized', async () => {
    const { shownThenMinimized } = await recordWithPaletteStates()
    expect(shownThenMinimized.length, 'precondition: no frame line before the hide').toBeGreaterThan(0)
    expect(shownThenMinimized[shownThenMinimized.length - 1]).toContain('minimized=true')
  })

  it('T-280: frames drawn while the palette is hidden never say minimized', async () => {
    const { hidden } = await recordWithPaletteStates()
    expect(hidden.length, 'precondition: no frame line while hidden').toBeGreaterThan(0)
    for (const detail of hidden) expect(detail).toContain('minimized=false')
  })
})
