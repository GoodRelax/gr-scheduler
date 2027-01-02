// File: cr-722-tv-1-tv-2-tv-13-the-drawn-set-is-the-product-of-the-tables.contract.test: CR-722 spec-only contract: the schedule draws the product of the tables whose Schedule Filter is on (TV-1, TV-2), the Resource List judges by any checked assignee and the (Unassigned) row (TV-13), and a task made while filtering stays drawn (TV-7, JDG-1775). CR-798: a table draws only its checked rows, and every row starts unchecked.

import { describe, expect, it } from 'vitest'

import {
  ALL_TASKS,
  ALPHA,
  BRAVO,
  CHARLIE,
  DELTA,
  ECHO,
  IDLE,
  REQUIREMENTS,
  SATO,
  TANAKA,
  drawn,
  scheduleWith,
  visibility,
} from './cr-722-stage'
import { specTable, unbroken } from './spec-table'

const cellOf = (id: string): string => unbroken(specTable('T-353').rows.find((one) => one.id === id)?.by['定め'] ?? '')

const TV_1_PRODUCT = '日程抽出した表が 1 つ以上ある間、`GRS` は、`Task Group Lanes` に、日程抽出した表のどれもが「表示」とするタスク（積）だけを描くこと。'
const TV_1_TOOLS_ONLY = '`GRS` は、列のフィルターと語を `Task Group Lanes` に効かせないこと。'
const TV_2_CHECKED_SHOW = '`GRS` は、チェックの入った行を「表示」とすること。'
const TV_2_FIRST_UNCHECKED = '`GRS` は、初めはどの表のどの行のチェックも外しておくこと（「非表示」）。'
const TV_2_REPORT_ONLY = '`GRS` は、タスクがレポートに載り、レポートの表のタスクの行が「表示」のときだけ、レポートの表がタスクを「表示」とすると判じること（レポートに載らないタスクは描かない）。'
const TV_2_INDEPENDENT = '`GRS` は、表の行を、ほかの表の表示の列と日程抽出によらずに作ること。'
const TV_7_CREATED = 'どれかの表で日程抽出している間に、タスク・貼り付けたコピー・`Ctrl` で引いて作ったコピーができたとき、`GRS` は、できたものを、次の診断でレポートに載るまでレポートの表の判定から外すこと（描く）。'
const TV_13_ANY_ONE = '`GRS` は、タスクの担当（`Assignment` が指す `Resource`）のうち 1 人でも担当リストの表の行が「表示」のときだけ、担当リストの表がタスクを「表示」とすると判じること。'
const TV_13_CREATED = '`GRS` は、どれかの表で日程抽出している間にできたタスクとコピー（`TV-7`）を、担当が付くまで担当リストの表の判定から外すこと（描く）。'
const TV_13_AFTER = 'できたタスクかコピーに担当が付いたとき、`GRS` は、担当リストの表の判定を担当の行に従わせること。'
const TV_13_UNASSIGNED_UNCHECKED = '`GRS` は、（担当なし）の行のチェックも、初めは外しておくこと（`TV-2`）。'

describe('CR-722 the manuscript these cases are driven by', () => {
  it.each([
    ['TV-1', TV_1_PRODUCT],
    ['TV-1', TV_1_TOOLS_ONLY],
    ['TV-2', TV_2_CHECKED_SHOW],
    ['TV-2', TV_2_FIRST_UNCHECKED],
    ['TV-2', TV_2_REPORT_ONLY],
    ['TV-2', TV_2_INDEPENDENT],
    ['TV-7', TV_7_CREATED],
    ['TV-13', TV_13_ANY_ONE],
    ['TV-13', TV_13_CREATED],
    ['TV-13', TV_13_AFTER],
    ['TV-13', TV_13_UNASSIGNED_UNCHECKED],
  ] as const)('T-353 %s still says it, word for word', (id, clause) => {
    expect(cellOf(id)).toContain(clause)
  })

  it('FR-151 still names table T-353 for the three tables and their entrance IC-143', () => {
    expect(REQUIREMENTS).toContain('表 T-353')
  })
})

describe(`FR-151 T-353 TV-1 -- ${TV_1_PRODUCT.slice(0, 40)}`, () => {
  it('no table has its Schedule Filter on: nothing narrows (null), whatever rows are checked', () => {
    expect(drawn({})).toBeNull()
    expect(drawn({ search: visibility({ checkedTaskUids: [ALPHA] }), resourceList: visibility({ checkedResourceUids: [TANAKA] }) })).toBeNull()
  })

  it('a table with its Schedule Filter on and every row checked still narrows to nothing less: every task is drawn, not null', () => {
    expect(drawn({ search: visibility({ checkedTaskUids: ALL_TASKS, isScheduleFilteredByChecks: true }) })).toEqual(ALL_TASKS)
  })

  it('CR-798 TV-2: a table with its Schedule Filter on and no row checked draws nothing: an empty set, not null', () => {
    expect(drawn({ search: visibility({ isScheduleFilteredByChecks: true }) })).toEqual([])
  })

  it('the Search table alone draws its checked rows', () => {
    expect(drawn({ search: visibility({ checkedTaskUids: [BRAVO, CHARLIE, DELTA, ECHO], isScheduleFilteredByChecks: true }) })).toEqual([BRAVO, CHARLIE, DELTA, ECHO])
  })

  it('JDG-1814: Alpha unchecked in the search table and only Sato checked in the Resource List, both on -- neither Alpha nor the task only Tanaka carries is drawn', () => {
    const both = drawn({
      search: visibility({ checkedTaskUids: [BRAVO, CHARLIE, DELTA, ECHO], isScheduleFilteredByChecks: true }),
      resourceList: visibility({ checkedResourceUids: [SATO], isUnassignedChecked: true, isScheduleFilteredByChecks: true }),
    })
    expect(both).toEqual([CHARLIE, DELTA, ECHO])
  })

  it('JDG-1814: turning the search table off brings Alpha back; only the Resource List narrows', () => {
    const one = drawn({
      search: visibility({ checkedTaskUids: [BRAVO, CHARLIE, DELTA, ECHO], isScheduleFilteredByChecks: false }),
      resourceList: visibility({ checkedResourceUids: [SATO], isUnassignedChecked: true, isScheduleFilteredByChecks: true }),
    })
    expect(one).toEqual([ALPHA, CHARLIE, DELTA, ECHO])
  })

  it('TV-5: the checked rows of a table whose Schedule Filter is off do not narrow', () => {
    expect(
      drawn({
        search: visibility({ checkedTaskUids: [ALPHA] }),
        report: visibility({ checkedTaskUids: [BRAVO, CHARLIE, DELTA, ECHO], isScheduleFilteredByChecks: true }),
        reportTaskUids: ALL_TASKS,
      }),
    ).toEqual([BRAVO, CHARLIE, DELTA, ECHO])
  })
})

describe(`FR-151 T-353 TV-2 -- ${TV_2_REPORT_ONLY.slice(0, 40)}`, () => {
  it('the report table on draws only the tasks the report lists, however many rows are checked', () => {
    expect(drawn({ report: visibility({ checkedTaskUids: ALL_TASKS, isScheduleFilteredByChecks: true }), reportTaskUids: [ALPHA, BRAVO] })).toEqual([ALPHA, BRAVO])
  })

  it('and of those, only the rows that are checked', () => {
    expect(drawn({ report: visibility({ checkedTaskUids: [ALPHA], isScheduleFilteredByChecks: true }), reportTaskUids: [ALPHA, BRAVO] })).toEqual([ALPHA])
  })

  it('the report table on with no row checked draws nothing, although the report lists tasks', () => {
    expect(drawn({ report: visibility({ isScheduleFilteredByChecks: true }), reportTaskUids: [ALPHA, BRAVO] })).toEqual([])
  })

  // Spec: IMPS-1862
  it('the three tables on together draw the intersection', () => {
    const three = drawn({
      search: visibility({ checkedTaskUids: [ALPHA, BRAVO, CHARLIE, ECHO], isScheduleFilteredByChecks: true }),
      report: visibility({ checkedTaskUids: ALL_TASKS, isScheduleFilteredByChecks: true }),
      reportTaskUids: [ALPHA, BRAVO, CHARLIE, DELTA],
      resourceList: visibility({ checkedResourceUids: [TANAKA], isScheduleFilteredByChecks: true }),
    })
    expect(three).toEqual([BRAVO, CHARLIE])
  })
})

describe(`FR-151 T-353 TV-13 -- ${TV_13_ANY_ONE.slice(0, 40)}`, () => {
  it('a task with two assignees is drawn while one of them is checked', () => {
    expect(drawn({ resourceList: visibility({ checkedResourceUids: [SATO], isScheduleFilteredByChecks: true }) })).toContain(CHARLIE)
    expect(drawn({ resourceList: visibility({ checkedResourceUids: [TANAKA], isScheduleFilteredByChecks: true }) })).toContain(CHARLIE)
  })

  it('and is not drawn when none of its assignees is checked', () => {
    expect(drawn({ resourceList: visibility({ checkedResourceUids: [IDLE], isUnassignedChecked: true, isScheduleFilteredByChecks: true }) })).toEqual([DELTA, ECHO])
  })

  it('a task with no assignee follows the (Unassigned) row', () => {
    expect(drawn({ resourceList: visibility({ checkedResourceUids: [SATO, TANAKA, IDLE], isUnassignedChecked: true, isScheduleFilteredByChecks: true }) })).toEqual(ALL_TASKS)
    expect(drawn({ resourceList: visibility({ checkedResourceUids: [SATO, TANAKA, IDLE], isScheduleFilteredByChecks: true }) })).toEqual([ALPHA, BRAVO, CHARLIE])
  })

  it('CR-798 TV-13: with nothing checked at all, (Unassigned) included, the Resource List on draws nothing', () => {
    expect(drawn({ resourceList: visibility({ isScheduleFilteredByChecks: true }) })).toEqual([])
  })

  it('the (Unassigned) row checked narrows nothing while the Resource List is off', () => {
    expect(drawn({ resourceList: visibility({ isUnassignedChecked: true }) })).toBeNull()
  })
})

describe(`FR-151 T-353 TV-7 and TV-13 -- JDG-1775: ${TV_13_CREATED.slice(0, 40)}`, () => {
  it('a task made while filtering, with no assignee, is drawn although (Unassigned) is unchecked', () => {
    expect(
      drawn({ resourceList: visibility({ checkedResourceUids: [SATO, TANAKA, IDLE], isScheduleFilteredByChecks: true }), created: [ECHO] }),
    ).toEqual([ALPHA, BRAVO, CHARLIE, ECHO])
  })

  it('a task made while filtering is drawn although the report does not list it yet', () => {
    expect(drawn({ report: visibility({ checkedTaskUids: [ALPHA], isScheduleFilteredByChecks: true }), reportTaskUids: [ALPHA], created: [ECHO] })).toEqual([ALPHA, ECHO])
  })

  it('a task made while filtering is drawn by the search table although its row is not in the checked list', () => {
    expect(drawn({ search: visibility({ checkedTaskUids: [BRAVO], isScheduleFilteredByChecks: true }), created: [ECHO] })).toEqual([BRAVO, ECHO])
  })

  it(`${TV_13_AFTER} -- once Tanaka (unchecked) is assigned to it, it is not drawn`, () => {
    const assigned = scheduleWith([
      [ALPHA, SATO],
      [BRAVO, TANAKA],
      [CHARLIE, SATO],
      [CHARLIE, TANAKA],
      [ECHO, TANAKA],
    ])
    const narrowed = drawn({ resourceList: visibility({ checkedResourceUids: [SATO], isScheduleFilteredByChecks: true }), created: [ECHO] }, assigned)
    expect(narrowed).toEqual([ALPHA, CHARLIE])
  })

  it('once Sato (checked) is assigned to it, it stays drawn', () => {
    const assigned = scheduleWith([
      [ALPHA, SATO],
      [BRAVO, TANAKA],
      [ECHO, SATO],
    ])
    const narrowed = drawn({ resourceList: visibility({ checkedResourceUids: [SATO], isScheduleFilteredByChecks: true }), created: [ECHO] }, assigned)
    expect(narrowed).toEqual([ALPHA, ECHO])
  })
})
