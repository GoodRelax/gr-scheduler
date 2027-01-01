// File: t-283-priorities.contract.test: Contract test: table T-283 (the order Esc / Enter / y,n are consumed across regions) against its manuscript, its requirements and escapeTarget.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  escapeTarget,
  type EscapeContext,
  type EscapeTarget,
} from '../../src/entity/document-model/screen-state/screen-state'
import { bare, specTable, unbroken } from './spec-table'
import { readStateMachineView } from './state-machine-manuscript'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))
const DESIGN = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '05-07-design.md'), 'utf8'))
const PUBLISHED = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '_assets', 'tbl-published-entries.md'), 'utf8'),
)

const IN_4_ORDER =
  '`GRS` は、消費する階層を 出ている通知 → 確定していないその場の編集 → 開いている面 → 進行中のドラッグ・引きかけの矢印 → 開いているウィンドウ → プロパティパネル → 構えている図形 → 選択 → `Dual Cursor` モード → 出ている説明 → 全画面表示 の順とすること'
const IN_4_QUESTION_THEN_SURFACE =
  '⭐ 開いている面の段では、問いが先、立っている面が後である —— 手前のものから閉じる（`FR-152` の 表 T-337）。'
const IN_4_SEARCH_WINDOW_RUNG =
  '⭐ 閉じる番の検索ウィンドウ（`FR-151`）は、列のフィルターが開いているときはフィルターだけを閉じ、次の `Esc` でパネルを閉じる（表 T-330 の `SV-14`）。'
const IN_4_ONE_WINDOW =
  '`GRS` は、1 度の `Esc` で閉じるウィンドウを 1 つとすること。`GRS` は、焦点がその中にあるウィンドウを先に、ほかは `FR-152` の 表 T-337 の手前のものから閉じること。'
const IN_4_FOCUS_OUTSIDE =
  '`GRS` は、焦点がウィンドウの外にあることを理由に、開いているウィンドウを段から外さないこと'
const IN_4_PANEL_FOCUS_FIRST =
  '焦点がプロパティパネル（`FR-006`）の中にある間、`GRS` は、開いているウィンドウの段より先に、プロパティパネルの段で `Esc` を受けること'
const SV_14_FILTER_FIRST = '`Esc` が同じ段で検索ウィンドウに当たり、列のフィルターが開いているとき、`GRS` は、列のフィルターだけを閉じること。'
const IN_4_SELECTION_AFTER_ARM = '⭐ **選択は構えの次に置く** —— **構えより前に置くと、構えたまま何かを選んでいるとき、構えを解除する手立てが `Esc` から消える'
const NT_8_FIRST = '`GRS` は、この消去を、`Enter` と `Esc` のどの階層よりも先に行うこと'
const NT_8_NOTHING_TO_CLEAR = '消すものが 1 つも無いとき、`GRS` は、`Enter` と `Esc` をこの階層で消費せずに次の階層へ渡すこと'
const NT_7_ORDER = '`GRS` は、この 2 つのキーを受ける順位を、`NT-8` の消去の次、表 T-028 の `IN-4` と 表 T-036 の `SK-19` の階層より先とすること'
const NT_7_KEYS_HELD = '問いが立っている間、`GRS` は、この 2 つのキーをほかの何にも渡さないこと'
const SK_19_NOTIFICATION = '出ている通知がある間、 `Enter` を押したとき、`GRS` は、出ている通知を 1 つ消すこと（作法は 表 T-037 の `NT-8`）。'
const SK_19_PANEL =
  '出ている通知も確定していないその場の編集も無く、プロパティパネルを出している間、 `Enter` を押したとき、`GRS` は、プロパティパネルを出すのをやめること（焦点が名称の欄の外にあるときも含む）。'
const SK_19_SELECTION = '出ている通知も確定していないその場の編集も無く、プロパティパネルも出していない間、 `Enter` を押したとき、`GRS` は、選択しているものの選択を解除すること。'
const PI_36_ESCAPE_TARGET = [
  '`escapeTarget`',
  '`EscapeContext` だけから、`Esc` が次に消費する段を答える。',
  '消費するものが無ければ `null`',
]
const UNDER_THE_NAME = String.fromCharCode(0x3000).repeat(2)

interface StateRef {
  readonly frame?: { readonly ja: string }
  readonly in?: string
  readonly machine?: string
  readonly except?: string
}

interface Rung {
  readonly id: string
  readonly keys: readonly string[]
  readonly rung: { readonly ja: string }
  readonly states: readonly StateRef[]
  readonly evidence: readonly string[]
  readonly note?: { readonly ja: string }
}

interface Machine {
  readonly name: string
  readonly states: readonly { readonly key: string }[]
}

const MANUSCRIPT = readStateMachineView() as {
  readonly priorities: { readonly table: { readonly id: string }; readonly rungs: readonly Rung[] }
  readonly regions: readonly { readonly machines: readonly Machine[] }[]
}

const RUNGS = MANUSCRIPT.priorities.rungs
const MACHINES = new Map(MANUSCRIPT.regions.flatMap((r) => r.machines).map((m) => [m.name, m] as const))
const TABLE = specTable('T-283')

const rungsOf = (key: string): readonly Rung[] => RUNGS.filter((r) => r.keys.includes(key))

const stateKeyExists = (ref: StateRef): boolean => {
  // Why: a frame value is an IF-9 answer, no machine's state (RG-2, CR-874).
  if (ref.frame !== undefined) return ref.frame.ja.includes('`IF-9`')
  if (ref.in !== undefined) {
    const [machine, ...path] = ref.in.split('.')
    return MACHINES.get(machine ?? '')?.states.some((s) => s.key === path.join('.')) ?? false
  }
  const machine = MACHINES.get(ref.machine ?? '')
  return machine !== undefined && machine.states.some((s) => s.key === ref.except)
}

const isSpecRow = (id: string): boolean =>
  [REQUIREMENTS, DESIGN, PUBLISHED].some((text) => text.includes(`| ${id} |`) || text.includes(`**UID**: ${id}\n`))

// Spec: IN-4
const IN_4_WORDS = IN_4_ORDER.replace('`GRS` は、消費する階層を ', '')
  .replace(' の順とすること', '')
  .split(' → ')

describe('table T-283 -- the manuscript and the printed table agree', () => {
  it('the priorities block names table T-283 and holds RG-1..RG-14, RG-16 and RG-17, RG-16 after RG-4, RG-14 after RG-16 and RG-17 after RG-8', () => {
    expect(MANUSCRIPT.priorities.table.id).toBe('T-283')
    expect(RUNGS.map((r) => r.id)).toEqual([
      'RG-1', 'RG-2', 'RG-3', 'RG-4', 'RG-16', 'RG-14', 'RG-5', 'RG-6', 'RG-7', 'RG-8', 'RG-17', 'RG-9', 'RG-10', 'RG-11', 'RG-12', 'RG-13',
    ])
  })

  it('the printed table carries the same rows in the same order', () => {
    expect(TABLE.rows.map((r) => r.id)).toEqual(RUNGS.map((r) => r.id))
    for (const [i, row] of TABLE.rows.entries()) {
      const rung = RUNGS[i] as Rung
      expect(row.by['段'], row.id).toBe(rung.rung.ja)
    }
  })

  it.each(RUNGS.map((r) => [r.id, r] as const))('%s: every state key names a state of a machine in the manuscript', (_id, rung) => {
    expect(rung.states.length).toBeGreaterThan(0)
    for (const ref of rung.states) expect(stateKeyExists(ref), JSON.stringify(ref)).toBe(true)
  })

  it.each(RUNGS.map((r) => [r.id, r] as const))('%s: every row it cites is a row of the specification', (_id, rung) => {
    for (const id of rung.evidence) expect(isSpecRow(id), id).toBe(true)
  })

  it('the three keys contended are Esc, Enter and y / n, and nothing else', () => {
    expect([...new Set(RUNGS.flatMap((r) => r.keys))].sort()).toEqual(['Enter', 'Esc', 'n', 'y'])
  })
})

describe(`table T-283, Esc (RG-1..RG-8, RG-14, RG-16 and RG-17) -- IN-4 (MUST): ${IN_4_ORDER}`, () => {
  it('the requirement still says it, word for word', () => {
    expect(REQUIREMENTS).toContain(IN_4_ORDER)
  })

  it('the Esc rungs, top to bottom, are the IN-4 rungs one for one', () => {
    expect(rungsOf('Esc').map((r) => r.rung.ja)).toEqual(IN_4_WORDS)
    expect(rungsOf('Esc').map((r) => r.id)).toEqual([
      'RG-1', 'RG-2', 'RG-3', 'RG-4', 'RG-16', 'RG-14', 'RG-5', 'RG-6', 'RG-7', 'RG-8', 'RG-17',
    ])
  })

  it(IN_4_SELECTION_AFTER_ARM, () => {
    expect(REQUIREMENTS).toContain(IN_4_SELECTION_AFTER_ARM)
    const ids = rungsOf('Esc').map((r) => r.id)
    expect(ids.indexOf('RG-5')).toBeLessThan(ids.indexOf('RG-6'))
    // Why: wave 2 of CR-767 (JDG-2364) gathers the six arms under the composite `armed`.
    expect(RUNGS.find((r) => r.id === 'RG-5')?.states).toEqual([{ in: 'armModeStateMachine.armed' }])
    expect(RUNGS.find((r) => r.id === 'RG-6')?.states).toEqual([{ in: 'selectionStateMachine.objectsSelected' }])
  })

  it(`RG-3 holds, inside the one rung, the question, then the surface -- ${IN_4_QUESTION_THEN_SURFACE}`, () => {
    expect(REQUIREMENTS).toContain(IN_4_QUESTION_THEN_SURFACE)
    const rg3 = RUNGS.find((r) => r.id === 'RG-3')
    expect(rg3?.states).toEqual([
      { in: 'confirmationStateMachine.questionAsked' },
      { in: 'dialogDisplayStateMachine.open' },
    ])
  })

  it(`RG-16 is every window shown and not minimized, and cites SV-14 -- ${IN_4_SEARCH_WINDOW_RUNG}`, () => {
    expect(REQUIREMENTS).toContain(IN_4_SEARCH_WINDOW_RUNG)
    expect(REQUIREMENTS).toContain(SV_14_FILTER_FIRST)
    const rg16 = RUNGS.find((r) => r.id === 'RG-16')
    expect(rg16?.keys).toEqual(['Esc'])
    expect(rg16?.states).toEqual(
      ['searchWindow', 'help'].flatMap((window) => [
        { in: `${window}DisplayStateMachine.shown.normal` },
        { in: `${window}DisplayStateMachine.shown.maximized` },
      ]),
    )
    expect(rg16?.evidence).toEqual(['IN-4', 'SV-14', 'HN-2', 'FR-152', 'RW-1', 'RO-1', 'WC-11'])
    expect(rg16?.note?.ja ?? '').toContain('`SV-14`')
  })

  it('the properties panel is RG-14, after the drag', () => {
    expect(RUNGS.find((r) => r.id === 'RG-14')?.states).toEqual([
      { machine: 'propertiesPanelContentStateMachine', except: 'hidden' },
    ])
  })
})

describe(`table T-283, notifications first -- NT-8 (MUST): ${NT_8_FIRST}`, () => {
  it('the requirement still says it, word for word', () => {
    expect(REQUIREMENTS).toContain(NT_8_FIRST)
    expect(REQUIREMENTS).toContain(NT_8_NOTHING_TO_CLEAR)
  })

  it('the first Esc rung and the first Enter rung are both the standing notification', () => {
    for (const key of ['Esc', 'Enter']) {
      const first = rungsOf(key)[0]
      expect(first?.states, key).toEqual([{ in: 'notificationDisplayStateMachine.shown' }])
      expect(first?.evidence, key).toContain('NT-8')
    }
  })

  it(NT_8_NOTHING_TO_CLEAR, () => {
    const rg1 = RUNGS.find((r) => r.id === 'RG-1')
    expect(rg1?.states, 'the rung stands only while a notification is shown').toEqual([
      { in: 'notificationDisplayStateMachine.shown' },
    ])
    expect(rg1?.note?.ja ?? '').toContain('`NT-8`')
  })
})

describe(`table T-283, Enter (RG-9..RG-12) -- SK-19 (MUST): ${SK_19_SELECTION}`, () => {
  it('the requirement still says each rung, word for word', () => {
    expect(REQUIREMENTS).toContain(SK_19_NOTIFICATION)
    expect(REQUIREMENTS).toContain(SK_19_PANEL)
    expect(REQUIREMENTS).toContain(SK_19_SELECTION)
  })

  it('the Enter rungs are RG-9..RG-12 in the order SK-19 states them', () => {
    expect(rungsOf('Enter').map((r) => r.id)).toEqual(['RG-9', 'RG-10', 'RG-11', 'RG-12'])
    const sk19 = specTable('T-036').rows.find((r) => r.id === 'SK-19')?.cells.join(' ') ?? ''
    const at = ['出ている通知', 'その場の編集（名称・担当名・タスクグループ名・文書名・プロパティの入力）を確定すること', '出すのをやめること', '選択しているものの選択を解除すること'].map((w) => sk19.indexOf(w))
    for (const one of at) expect(one).toBeGreaterThanOrEqual(0)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it(SK_19_PANEL, () => {
    expect(RUNGS.find((r) => r.id === 'RG-11')?.states).toEqual([
      { machine: 'propertiesPanelContentStateMachine', except: 'hidden' },
    ])
  })

  it(SK_19_SELECTION, () => {
    expect(RUNGS.find((r) => r.id === 'RG-12')?.states).toEqual([{ in: 'selectionStateMachine.objectsSelected' }])
  })

  it('RG-10 settles either an unsettled field edit or the name of a task just made', () => {
    expect(RUNGS.find((r) => r.id === 'RG-10')?.states).toEqual([
      { in: 'fieldEditStateMachine.editingField' },
      { in: 'createdTaskNamingStateMachine.createdNameEnded' },
    ])
  })
})

describe(`table T-283, y / n (RG-13) -- NT-7 (MUST): ${NT_7_ORDER}`, () => {
  it('the requirement still says it, word for word', () => {
    expect(REQUIREMENTS).toContain(NT_7_ORDER)
    expect(REQUIREMENTS).toContain(NT_7_KEYS_HELD)
  })

  it(NT_7_KEYS_HELD, () => {
    const rg13 = RUNGS.find((r) => r.id === 'RG-13')
    expect(rg13?.keys).toEqual(['y', 'n'])
    expect(rg13?.states).toEqual([{ in: 'confirmationStateMachine.questionAsked' }])
    expect(rg13?.evidence).toEqual(['NT-7'])
  })

  it('RG-13 names its place: after the NT-8 clearing, before the IN-4 and SK-19 ladders', () => {
    const note = RUNGS.find((r) => r.id === 'RG-13')?.note?.ja ?? ''
    expect(note).toContain('`NT-8` の消去の次')
    expect(note).toContain('`IN-4` と `SK-19` の階層より先')
    const printed = TABLE.rows.find((r) => r.id === 'RG-13')
    expect(bare(printed?.by['順を決めた行'] ?? '')).toBe('NT-7')
  })
})

describe(`PI-36 -- ${PI_36_ESCAPE_TARGET.join(' ')}`, () => {
  it('the design still says it, word for word', () => {
    expect(PUBLISHED).toContain(PI_36_ESCAPE_TARGET.join(UNDER_THE_NAME))
  })
})

type Flag = Exclude<keyof EscapeContext, 'focusedWindow' | 'isDelayDiagnosisReportInFront' | 'isResourceListInFront' | 'isHolidaySettingsInFront' | 'isFocusInPropertiesPanel'>

const NOTHING_ON: Required<Pick<EscapeContext, Flag>> = {
  isNotificationStanding: false,
  isTextEntryUnsettled: false,
  isSurfaceOpen: false,
  isDragInProgress: false,
  isSearchWindowStanding: false,
  isDelayDiagnosisReportStanding: false,
  isResourceListStanding: false,
  isHolidaySettingsStanding: false,
  isHelpStanding: false,
  isArmed: false,
  isSelectionStanding: false,
  isDualCursorMode: false,
  isConfirmationStanding: false,
  isPropertiesPanelOpen: false,
  isReportTooltipStanding: false,
  isTooltipStanding: false,
  isFullScreen: false,
}

// Spec: T-283, IN-4, RG-16
// Why: inside RG-16 the windows stand in the order of table T-337 (UZ-6, UZ-7) while no window
// holds the focus; the search panel is in front of the report window until RW-5 says otherwise.
const LADDER: readonly (readonly [string, EscapeTarget, Flag])[] = [
  ['RG-1', 'notification', 'isNotificationStanding'],
  ['RG-2', 'textEntry', 'isTextEntryUnsettled'],
  ['RG-3', 'confirmation', 'isConfirmationStanding'],
  ['RG-3', 'surface', 'isSurfaceOpen'],
  ['RG-4', 'gesture', 'isDragInProgress'],
  ['RG-16', 'reportTooltip', 'isReportTooltipStanding'],
  ['RG-16', 'searchWindow', 'isSearchWindowStanding'],
  ['RG-16', 'delayDiagnosisReport', 'isDelayDiagnosisReportStanding'],
  ['RG-16', 'resourceList', 'isResourceListStanding'],
  ['RG-16', 'holidaySettings', 'isHolidaySettingsStanding'],
  ['RG-16', 'helpWindow', 'isHelpStanding'],
  ['RG-14', 'propertiesPanel', 'isPropertiesPanelOpen'],
  ['RG-5', 'armed', 'isArmed'],
  ['RG-6', 'selection', 'isSelectionStanding'],
  ['RG-7', 'dualCursorMode', 'isDualCursorMode'],
  ['RG-8', 'tooltip', 'isTooltipStanding'],
  ['RG-17', 'fullScreen', 'isFullScreen'],
]

// Why: a word of EscapeTarget with no row here fails to compile, so the ladder cannot skip one.
const EVERY_WORD: Record<EscapeTarget, true> = {
  notification: true,
  searchWindow: true,
  delayDiagnosisReport: true,
  resourceList: true,
  holidaySettings: true,
  textEntry: true,
  confirmation: true,
  surface: true,
  helpWindow: true,
  gesture: true,
  propertiesPanel: true,
  armed: true,
  selection: true,
  dualCursorMode: true,
  reportTooltip: true,
  tooltip: true,
  fullScreen: true,
}

const on = (...flags: readonly Flag[]): EscapeContext => {
  const context: Record<string, boolean> = { ...NOTHING_ON }
  for (const flag of flags) context[flag] = true
  return context as unknown as EscapeContext
}

describe(`PI-36 escapeTarget against table T-283 -- IN-4 (MUST): ${IN_4_ORDER}`, () => {
  it('the ladder covers every rung word and every flag', () => {
    expect(LADDER.map(([, word]) => word).sort()).toEqual(Object.keys(EVERY_WORD).sort())
    expect(LADDER.map(([, , flag]) => flag).sort()).toEqual(Object.keys(NOTHING_ON).sort())
  })

  it('the ladder holds every Esc row of T-283 in table order', () => {
    expect(
      [...new Set(LADDER.map(([id]) => id))],
      'an Esc row of T-283 with no escapeTarget word',
    ).toEqual(rungsOf('Esc').map((r) => r.id))
  })

  it('escapeTarget reads the EscapeContext alone: it takes one argument', () => {
    expect(escapeTarget.length).toBe(1)
  })

  it(`nothing on answers null: ${NT_8_NOTHING_TO_CLEAR}`, () => {
    expect(escapeTarget(NOTHING_ON)).toBeNull()
  })

  it.each(LADDER.map(([id, word, flag]) => [`${id} ${word}`, word, flag] as const))(
    '%s alone is the rung Esc consumes',
    (_name, word, flag) => {
      expect(escapeTarget(on(flag))).toBe(word)
    },
  )

  const pairs = LADDER.slice(1).map((lower, i) => {
    const upper = LADDER[i] as (typeof LADDER)[number]
    return [`${upper[0]} ${upper[1]} over ${lower[0]} ${lower[1]}`, upper, lower] as const
  })
  const earlierRowWins = (_name: string, upper: (typeof LADDER)[number], lower: (typeof LADDER)[number]): void => {
    expect(escapeTarget(on(upper[2], lower[2]))).toBe(upper[1])
  }

  it.each(pairs)('%s: both on, the earlier row wins', earlierRowWins)

  it(`${NT_8_FIRST} -- everything on answers the notification`, () => {
    expect(escapeTarget(on(...LADDER.map(([, , flag]) => flag)))).toBe('notification')
  })

  const withEveryLower = LADDER.map(([id, word, flag], i) => [`${id} ${word}`, i, word, flag] as const)
  const stillWins = (_name: string, i: number, word: EscapeTarget, flag: Flag): void => {
    const below = LADDER.slice(i + 1).map(([, , one]) => one)
    expect(escapeTarget(on(flag, ...below))).toBe(word)
  }

  it.each(withEveryLower)('%s with every lower rung on still wins', stillWins)

  it(`${IN_4_SELECTION_AFTER_ARM} -- armed and selected, Esc drops the arm first`, () => {
    expect(escapeTarget(on('isArmed', 'isSelectionStanding'))).toBe('armed')
  })
})

describe(`RG-16, one window per Esc -- IN-4 (MUST): ${IN_4_ONE_WINDOW}`, () => {
  const everyWindow = on('isSearchWindowStanding', 'isDelayDiagnosisReportStanding', 'isHelpStanding')

  it('the requirement still says it, word for word', () => {
    expect(REQUIREMENTS).toContain(IN_4_ONE_WINDOW)
    expect(REQUIREMENTS).toContain(IN_4_FOCUS_OUTSIDE)
    expect(REQUIREMENTS).toContain(IN_4_PANEL_FOCUS_FIRST)
  })

  it.each(['delayDiagnosisReport', 'helpWindow'] as const)('the focused %s closes before the front-most window', (window) => {
    expect(escapeTarget({ ...everyWindow, focusedWindow: window })).toBe(window)
  })

  it('a focused window that does not stand gives way to the front-most one', () => {
    expect(escapeTarget({ ...on('isHelpStanding'), focusedWindow: 'searchWindow' })).toBe('helpWindow')
  })

  it('RW-5: the report window opened after the search panel is in front of it', () => {
    expect(escapeTarget({ ...everyWindow, isDelayDiagnosisReportInFront: true })).toBe('delayDiagnosisReport')
    expect(escapeTarget({ ...everyWindow, isDelayDiagnosisReportInFront: false })).toBe('searchWindow')
  })

  it(`${IN_4_FOCUS_OUTSIDE} -- the panel open with the focus elsewhere, the window still goes first`, () => {
    expect(escapeTarget(on('isSearchWindowStanding', 'isPropertiesPanelOpen'))).toBe('searchWindow')
  })

  it(`${IN_4_PANEL_FOCUS_FIRST} -- the next Esc, focus out of the panel, closes the window`, () => {
    const panelFocused = { ...on('isSearchWindowStanding', 'isPropertiesPanelOpen'), isFocusInPropertiesPanel: true }
    expect(escapeTarget(panelFocused)).toBe('propertiesPanel')
    expect(escapeTarget(on('isSearchWindowStanding'))).toBe('searchWindow')
  })
})
