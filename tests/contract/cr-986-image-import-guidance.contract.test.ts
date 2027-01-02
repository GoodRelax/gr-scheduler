// File: ImageImportGuidance: exercise the prompt, its notification and the files returned by an AI.

import { afterEach, describe, expect, it } from 'vitest'

import words from '../../docs/spec/_source/display-words.json'
import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { imageToJsonPromptTextForAgent } from '../../src/use-case/import-schedule-from-image/import-schedule-from-image'
import { UTF8, there, keyOfRow, partName, shellStage, surfaceOfEntrance } from './cr-610-file-flow-stage'
import { SMALL_SCREEN, exportStage, restoreAnimationFrames, templateDocument } from './w3-t3-frame-stage'

afterEach(restoreAnimationFrames)

const SCHEMA_FILE = 'grs-document.schema.json'
const LANGUAGES = ['ja', 'en'] as const

/** @purity pure */
function guidanceOf(reason: string, language: 'ja' | 'en') {
  const row = words.reasons.find((entry) => entry.specTableRowId === reason)
  if (!row?.nextStep) throw new Error(reason)
  return { text: row.text[language], nextSteps: [row.nextStep[language]] }
}

/** @purity non-pure */
async function copyPrompt(language: 'ja' | 'en') {
  const stage = exportStage(templateDocument(), SMALL_SCREEN, language)
  await stage.take('IC-115')
  const content = stage.clipped[0]
  if (content?.kind !== 'document') throw new Error('Missing prompt')
  return { stage, prompt: content.text }
}

describe('Image import guidance', () => {
  // Spec: SCN-881, FR-068, FR-367, FR-368
  it.each(LANGUAGES)('should show completion and three steps after the %s copy and download', async (language) => {
    const { stage } = await copyPrompt(language)
    expect(stage.downloaded.map((file) => file.fileName)).toEqual([SCHEMA_FILE])
    const cards = stage.lastView().notifications
    expect(cards).toMatchObject([{ ...guidanceOf('RS-65', language), raisedNotifications: [{ reason: 'RS-65' }] }])
    expect(cards[0]?.nextSteps.join('\n').split('\n')).toEqual([
      expect.stringMatching(/^1\. .*grs-document\.schema\.json/),
      expect.stringMatching(/^2\. .*\{.*\}.*\.json/),
      expect.stringMatching(/^3\. /),
    ])
  })

  // Spec: SCN-881, RS-15
  it('should show only the refusal when the clipboard rejects the prompt', async () => {
    const stage = await shellStage({ clipboard: { writeClipboardContent: async () => ({ ok: false, fault: 'notPermitted' }) } })
    await stage.press(surfaceOfEntrance('IC-115'), 'IC-115')
    expect(stage.last().notifications).toMatchObject([{ raisedNotifications: [{ reason: 'RS-15' }] }])
  })

  // Spec: SCN-883, NT-8
  it.each(['OK', 'Enter', 'Esc'])('should dismiss the prompt with %s', async (answer) => {
    const stage = await shellStage({ clipboard: { writeClipboardContent: async () => ({ ok: true }) } })
    await stage.press(surfaceOfEntrance('IC-115'), 'IC-115')
    const [card] = stage.last().notifications
    expect(card?.raisedNotifications).toMatchObject([{ reason: 'RS-65' }])
    if (answer === 'OK') {
      await stage.press(partName('U-57'), null, { notificationDismissKey: card?.dismissKey })
    } else {
      await stage.key({ ...keyOfRow('SK-19'), key: answer })
    }
    expect(stage.last().notifications).toEqual([])
  })
})

describe('Opening the saved answer', () => {
  const valid = jsonFromDocument(there())
  const fence = '```'

  // Spec: SCN-884, OP-12, IMPS-2414
  it.each([
    ['answer.txt', valid, 'RS-11'],
    ['reply.json', 'Here is the schedule:\n' + valid, 'RS-12'],
    ['block.json', fence + 'json\n' + valid + '\n' + fence, 'RS-12'],
    ['answer.xml', valid, 'RS-13'],
  ])('should give the JSON range and extension for %s', async (name, content, reason) => {
    const stage = await shellStage()
    const before = stage.loop.document()
    await stage.drop(stage.file(name, UTF8.encode(content)))
    expect(stage.last().notifications).toMatchObject([
      { ...guidanceOf('RS-11', 'ja'), raisedNotifications: [{ reason }] },
    ])
    expect(stage.loop.document()).toBe(before)
  })

  // Spec: SCN-885, RS-25, IMPS-2414
  it.each([
    ['truncated', valid.slice(0, valid.lastIndexOf('}'))],
    ['missing schedule', JSON.stringify({ grsJsonVersion: there().grsJsonVersion })],
    ['unknown root key', JSON.stringify({ ...JSON.parse(valid), extraColumn: true })],
  ])('should give both remedies for a %s document', async (_fault, content) => {
    const stage = await shellStage()
    const before = stage.loop.document()
    await stage.drop(stage.file('answer.json', UTF8.encode(content)))
    expect(stage.last().notifications).toMatchObject([
      { ...guidanceOf('RS-25', 'ja'), raisedNotifications: [{ reason: 'RS-25' }] },
    ])
    expect(stage.loop.document()).toBe(before)
  })

  // Spec: SCN-886, FR-382, IMPS-2015
  it('should offer difference review for one extra key and continue on approval', async () => {
    const stage = await shellStage()
    const document = JSON.parse(valid)
    document.scheduleData.tasks[0].extraColumn = true
    const content = JSON.stringify(document)
    await stage.drop(stage.file('answer.json', UTF8.encode(content)))
    expect(stage.last().notifications).toEqual([])
    expect(stage.last().openModal).toMatchObject({ surface: partName('U-61'), unreadColumns: ['extraColumn'] })
    await stage.press(partName('U-61'), 'IC-170')
    expect(stage.last().openModal).toBeNull()
    expect(stage.loop.document().scheduleData.project?.title).toBe('There')
    expect(stage.loop.document().scheduleData.tasks?.[0]).not.toHaveProperty('extraColumn')
  })
})

const PLACEMENT_LINE = {
  ja: '- documentSettings.taskPlacementDirection: "topToBottom" にする\n',
  en: '- documentSettings.taskPlacementDirection: set "topToBottom"\n',
} as const

const ASSIGNEE_LABEL_LINE = {
  ja: '- documentSettings.scheduleCanvasElements.isAssigneeLabelVisible: 担当が読み取れたときだけ true にする\n',
  en: '- documentSettings.scheduleCanvasElements.isAssigneeLabelVisible: set true only when people are readable\n',
} as const

const STATUS_DATE_WORDS = {
  ja: [
    'statusDate に原本の「今日」の線の日か基準日（無ければ書かない）を入れる。',
    '原本に実績が 1 つも無いとき、AI は statusDate を書かず、「今日」の線の日を「合わせきれなかったこと」に書く。',
  ],
  en: [
    'statusDate is the day of the original\'s "today" line or status date (left out if none).',
    'When the original has no actual dates at all, the AI leaves statusDate out and reports the day of the "today" line under "Could not match".',
  ],
} as const

const COLOR_WORDS = {
  ja: [
    '色の合わせ方: ［自由／パレット。書かなければ自由］',
    '自由: 原本の色を {"type": "custom", "light": {"hexColor": "#rrggbb"} } の形で書く',
    'documentSettings.themeHue を、原本で最も多く使われているバーの色に最も近い色相の名にする。',
    '「色の合わせ方」がパレットのときは、最も多く使われているバーの色を、パレットの色の代わりに {"type": "theme"} にする。',
    '「色の合わせ方」が自由のときは、{"type": "theme"} を、原本にバーの色が無いときだけ使う。',
  ],
  en: [
    'Color mode: [free / palette; if blank, free]',
    'free: write each color of the original as {"type": "custom", "light": {"hexColor": "#rrggbb"} }',
    'Set documentSettings.themeHue to the hue name closest to the bar color used most in the original.',
    'In palette color mode, write {"type": "theme"} instead of a palette color for the bar color used most.',
    'In free color mode, write {"type": "theme"} only when the original has no bar colors.',
  ],
} as const

/** @purity pure */
function guidanceWordsOf(language: 'ja' | 'en'): readonly string[] {
  return [PLACEMENT_LINE[language], ASSIGNEE_LABEL_LINE[language], ...STATUS_DATE_WORDS[language], ...COLOR_WORDS[language]]
}

// Why: the instructions end where the version line starts; the base document after the line holds the same keys.
/** @purity pure */
function instructionsOf(prompt: string): string {
  return prompt.split('\ngrsJsonVersion: ')[0]!
}

describe('Instructions for the AI', () => {
  // Spec: SCN-887, SCN-888, IMPS-2410, IMPS-2411, IMPS-2412, IMPS-2413
  it.each(LANGUAGES)('should tell placement, labels, status date and colors in the copied %s prompt', async (language) => {
    const instructions = instructionsOf((await copyPrompt(language)).prompt)
    for (const words of guidanceWordsOf(language)) expect(instructions).toContain(words)
  })

  // Spec: SCN-887, SCN-888, FR-392, IMPS-2185, IMPS-2186
  it.each(['cli', 'relay'] as const)('should give the same instructions through the %s route', async (route) => {
    const { prompt } = await copyPrompt('en')
    const answer = imageToJsonPromptTextForAgent(route)
    expect(answer).toContain(prompt.trimEnd())
    for (const words of guidanceWordsOf('en')) expect(instructionsOf(answer)).toContain(words)
  })
})
