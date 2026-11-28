// DFC-920: every color spelling the copied image-to-data prompt (FR-068) allows is one the GRS JSON read path opens (AT-102, AT-58).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { DisplayLanguage } from '../../src/adapter/screen-renderer/screen-renderer'
import { taskGroupDocument } from '../unit/cr-541-stage'
import { unbroken } from './spec-table'
import { exportStage, restoreAnimationFrames, SMALL_SCREEN, templateDocument } from './w3-t3-frame-stage'

afterEach(restoreAnimationFrames)

const FIGURE = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '_assets', 'fig-erd-detail.md'), 'utf8').replace(/\r\n/g, '\n'),
)

// Why: each clause is cut from the manuscript as check 39 reads it, so the cases cannot drift from the words they test.
// Why: the alpha "light/dark" color string is retired (CR-851): a beta fill holds a Color object (AT-237) and the task
// group band a TaskGroupColor (AT-242), so the rows that name those forms are the ones quoted.
const AT_102_SPELLING = '| AT-237 | `Paint` | `color` | `Color` |'
const AT_58_SAME_FORM = '| AT-242 | `TaskGroupStyle` | `color` | `TaskGroupColor` |'

describe('DFC-920 the manuscript these cases are driven by', () => {
  it.each([AT_102_SPELLING, AT_58_SAME_FORM])('fig-erd-detail still says it: %s', (clause) => {
    expect(FIGURE).toContain(clause)
  })
})

const LANGUAGES: readonly DisplayLanguage[] = ['ja', 'en']

// Spec: FR-068, IC-115
async function copiedPrompt(language: DisplayLanguage): Promise<string> {
  const stage = exportStage(templateDocument(), SMALL_SCREEN, language)
  await stage.take('IC-115')
  const last = stage.clipped[stage.clipped.length - 1]
  if (last === undefined || last.kind !== 'document') throw new Error('IC-115 copied no text')
  return last.text
}

// Why: the prompt ends its manuscript where the version line begins; only the base document follows it (CR-827).
const manuscriptOf = (prompt: string): string => prompt.slice(0, prompt.indexOf('schemaVersion:'))

// Why: the prompt writes the digits as r, g, b letters; a real digit string stands in for them.
const SAMPLE_DIGITS = 'ff8800'
const spellingsIn = (manuscript: string): string[] =>
  [...manuscript.matchAll(/"(#[^"\s]*)"/g)].map((one) => (one[1] ?? '').replace(/rrggbb/i, SAMPLE_DIGITS))

// Why: the beta color is an object (AT-237, AT-242); an alpha custom spelling light/dark is a custom color with those sides.
const customOf = (light: string | null, dark: string | null): unknown => ({
  type: 'custom',
  ...(light === null ? {} : { light: { hexColor: light } }),
  ...(dark === null ? {} : { dark: { hexColor: dark } }),
})

// Why: the shared bench decodes a document with one task and one task group, whose style and band colors are the ones under test;
// the task group id passes the codec, so it is a UUID (AT-51).
function documentWith(color: unknown): string {
  const raw = taskGroupDocument([{ id: '00000000-0000-4000-8000-000000000001', parentId: null }])
  raw['scheduleData'].tasks[0].grs.style.fill.color = color
  raw['scheduleData'].tasks[0].grs.style.stroke.color = color
  raw['scheduleData'].taskGroups[0].style.color = color
  return JSON.stringify(raw)
}

describe('FR-068 / AT-102 (MUST): the prompt offers the author a custom color only in a spelling GRS opens (DFC-920)', () => {
  it.each(LANGUAGES)('the %s prompt names at least one custom color spelling', async (language) => {
    expect(spellingsIn(manuscriptOf(await copiedPrompt(language))).length).toBeGreaterThan(0)
  })

  it.each(LANGUAGES)('every custom color the %s prompt allows opens as fill, outline and task group band', async (language) => {
    for (const spelling of spellingsIn(manuscriptOf(await copiedPrompt(language)))) {
      const read = documentFromJson(documentWith(customOf(spelling, null)))
      expect(read.ok, `${language} prompt allows ${JSON.stringify(spelling)}`).toBe(true)
    }
  })

  it('the spelling AT-102 gives as its example opens', () => {
    expect(documentFromJson(documentWith(customOf('#c0504d', null))).ok).toBe(true)
    expect(documentFromJson(documentWith(customOf(null, '#c0504d'))).ok).toBe(true)
    expect(documentFromJson(documentWith(customOf('#c0504d', '#4d50c0'))).ok).toBe(true)
  })

  // Why: the beta holds a custom color as an object with its sides, so a bare #rrggbb string is no color at all.
  it('a bare #rrggbb is not one of the spellings (the light-theme value is followed by a slash)', () => {
    expect(documentFromJson(documentWith('#ff8800')).ok).toBe(false)
  })

  it('both values empty is not a spelling (AT-102 "両方空は無い")', () => {
    expect(documentFromJson(documentWith(customOf(null, null))).ok).toBe(false)
  })
})
