// File: t-233-an-empty-next-step-adds-no-words.contract.test: T-233 / RS-68 (IMPS-1126): a listed row whose nextStep cell is empty tells no next step; only an unlisted row falls back to RS-15 (IMPS-1126).

import { describe, expect, it } from 'vitest'

import displayWords from '../../src/adapter/screen-renderer/display-words.json'
import { reasonSurfaceWords } from '../../src/adapter/screen-renderer/notifications'

const LANGUAGES = ['ja', 'en'] as const
const UNLISTED_ROW = 'RS-15'
const NOT_A_ROW = 'RS-NOT-LISTED'

const emptyNextStepRows = displayWords.reasons
  .filter((row) => LANGUAGES.some((language) => row.nextStep[language] === ''))
  .map((row) => row.specTableRowId)

// Spec: T-233, RS-68, RS-15
describe('an empty nextStep cell means no words', () => {
  it('RS-68 (a picture copied to the clipboard) is among the rows with an empty nextStep', () => {
    expect(emptyNextStepRows).toContain('RS-68')
  })

  it.each(emptyNextStepRows)('%s tells no next step, not the words of RS-15', (row) => {
    for (const language of LANGUAGES) {
      if (displayWords.reasons.find((one) => one.specTableRowId === row)?.nextStep[language] !== '') continue
      const told = reasonSurfaceWords(row, language)
      expect(told.nextStep, `${row} ${language}`).toBe('')
      expect(told.nextStep).not.toBe(reasonSurfaceWords(UNLISTED_ROW, language).nextStep)
    }
  })

  it('a row missing from table T-233 still falls back to the words of RS-15', () => {
    for (const language of LANGUAGES) {
      const fallback = reasonSurfaceWords(UNLISTED_ROW, language)
      expect(fallback.nextStep).not.toBe('')
      expect(reasonSurfaceWords(NOT_A_ROW, language).nextStep).toBe(fallback.nextStep)
    }
  })
})
