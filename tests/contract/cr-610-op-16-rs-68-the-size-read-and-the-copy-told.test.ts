// File: cr-610-op-16-rs-68-the-size-read-and-the-copy-told.test: CR-610 spec-only tests: OP-16 spells the size read as HS-3 does; FR-025 / RS-68 tells a picture copied to the clipboard.

import { describe, expect, it } from 'vitest'

import type { Clipboard, ClipboardContent } from '../../src/adapter/clipboard-gateway/clipboard'
import type { Rasterizer } from '../../src/adapter/image-exporter/rasterizer'
import { oneByRole } from '../fixtures/fake-browser'
import {
  OPEN_CHOOSER,
  REQUIREMENTS,
  jsonBytes,
  reasonWords,
  shellStage,
  sizeSpelling,
  surfaceOfEntrance,
  there,
  type ShellStage,
} from './cr-610-file-flow-stage'
import { specTable } from './spec-table'

const RS_68 = reasonWords('RS-68')
const ONE_SPELLING = '`GRS` は、② の大きさを読んだ中身のバイト数とすること。`GRS` は、② の大きさを `FR-101` の 表 T-341 の `HS-3` のとおり綴ること'
const COPY_TOLD = '`GRS` が `IO-6`（表 T-024）の画像をクリップボードへ送れたとき、`GRS` は、送ったことを告げること。'
const COPY_TOLD_WITH_RS_68 = '`GRS` は、送ったことを告げる理由を 表 T-233 の `RS-68` として運ぶこと。'
const NOT_TOLD = '`IO-6` の画像をクリップボードへ送れなかったとき、`GRS` は、送ったことの知らせを出さないこと。'
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

const rasterizer: Rasterizer = { rasterizePng: async () => ({ ok: true, pngBytes: PNG_BYTES }) }

function clipboard(answer: 'isAccepted' | 'refused'): { readonly clipboard: Clipboard; readonly sent: ClipboardContent[] } {
  const sent: ClipboardContent[] = []
  return {
    sent,
    clipboard: {
      writeClipboardContent: async (content) => {
        sent.push(content)
        return answer === 'isAccepted' ? { ok: true } : { ok: false, fault: 'notPermitted' }
      },
    },
  }
}

const told = (built: ShellStage): readonly string[] => built.last().notifications.map((one) => one.text)

describe('OP-16 / FR-025 / RS-68 -- the manuscript still says it', () => {
  it('OP-16 spells the size read by HS-3; FR-025 tells a copy with RS-68 and only a copy that happened', () => {
    expect(REQUIREMENTS).toContain(ONE_SPELLING)
    expect(REQUIREMENTS).toContain(COPY_TOLD)
    expect(REQUIREMENTS).toContain(COPY_TOLD_WITH_RS_68)
    expect(REQUIREMENTS).toContain(NOT_TOLD)
    expect(specTable('T-233').rows.find((one) => one.id === 'RS-68')?.cells.join(' ')).toContain('NT-5')
  })
})

describe('OP-16 (MUST) -- U-56 shows the file read and its size, spelled as HS-3', () => {
  it('OP-16 / HS-3: the file row of U-56 holds the name and the bytes read in parentheses', async () => {
    const built = await shellStage({ dom: true })
    const bytes = jsonBytes(there())
    await built.open(built.file('theirs.json', bytes))
    expect(built.last().openModal, 'precondition: SK-10 raised no U-56').not.toBeNull()
    const shown = oneByRole(built.domRoot(), OPEN_CHOOSER()).textContent
    expect(shown).toContain('theirs.json')
    expect(shown, 'OP-16: the size read is not spelled as HS-3').toContain(`(${sizeSpelling(bytes.byteLength)})`)
  })
})

describe('FR-025 (MUST / MUST NOT) / RS-68 -- a picture copied through IC-3', () => {
  // Spec: IMPS-965, FR-343
  it('RS-68: a picture the clipboard took is told (NT-5)', async () => {
    const copy = clipboard('isAccepted')
    const built = await shellStage({ clipboard: copy.clipboard, rasterizer })
    await built.press(surfaceOfEntrance('IC-3'), 'IC-3')
    expect(copy.sent.map((one) => one.kind), 'precondition: IC-3 sent no picture').toEqual(['picture'])
    expect(told(built), 'FR-025: the copy was not told').toContain(RS_68.text.ja)
  })

  // Spec: IMPS-966
  it('RS-68 (MUST NOT): a picture the clipboard refused is not told as copied', async () => {
    const copy = clipboard('refused')
    const built = await shellStage({ clipboard: copy.clipboard, rasterizer })
    await built.press(surfaceOfEntrance('IC-3'), 'IC-3')
    expect(copy.sent).toHaveLength(1)
    expect(told(built)).not.toContain(RS_68.text.ja)
  })
})
