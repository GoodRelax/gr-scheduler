// File: cr-712-the-words-and-the-hidden-rows.contract.test: CR-712 wave 2 spec-only cases: the words the review chose (E-08, E-09), MG-10, and the sentences the hidden rows rewrote (E-03).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { specTable, unbroken } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')

const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))

interface Words {
  readonly ja: string
  readonly en: string
}

interface RowWords {
  readonly specTableRowId: string
  readonly text: Words
  readonly nextStep?: Words
}

interface PartWords {
  readonly part: string
  readonly text: Words
}

const DICTIONARY = JSON.parse(readRepoFile(join(SPEC, '_source', 'display-words.json'), 'utf8')) as {
  readonly reasons: readonly RowWords[]
  readonly invariants: readonly RowWords[]
  readonly delayReportReasons: readonly PartWords[]
  readonly differenceReview?: readonly PartWords[]
}

const MG_10_ALWAYS_ON_U_61 =
  '`GRS` は、「別のものとしてインポートする」を選ばせる面（`_assets/tbl-glossary.md` の `U-61`）に、別のものとしてインポートするタスクが元の外部 WBS マスタへ戻せなくなることを、選ぶ前から常に示すこと'
const MG_10_NOT_A_NOTIFICATION = '`GRS` は、戻せなくなることを通知では告げないこと —— 選ぶ人が選ぶ前に読むものであり、`OK` を押させるものではない'
// Spec: IMPS-1134
const T_233_REFUSAL_CARRIES_THE_ROW =
  '`GRS` が `FR-023` の検証で表 T-220 の違反を理由に文書を断るとき、`GRS` は、`NT-1` の通知と `Agent API` の拒否（表 T-035 の `AG-9a`）に違反した行の ID を使うこと。'
const FR_029_CARRY_THE_REASON = '利用者が薄く描いた入口を押したときに限り、`GRS` は行えない理由を通知の仕組みへ運ぶこと'
const FR_029_THE_COLUMN_DECIDES =
  '行えない理由を画面に出すかどうかは 表 T-233 の表示の仕方の欄が決める —— 薄さが行えないことを既に示しているので、多くの行は出さない'
// Spec: IMPS-1113
const FR_029_FALLBACK_HIDDEN = 'もし押された入口の場面に当たる行が 表 T-233 に無い場合、`GRS` は落ち先の `RS-27`（出さない）を運ぶこと。'
const FR_029_OLD_TELL = '行えない理由を通知すること（MUST）'
const NT_7_DROPPED_AS_RS_27 =
  '問いが立っている間、`GRS` は、画面からの書き込み（「元に戻す」・やり直しを含む）を 表 T-233 の `RS-27` として捨てること —— 同行は出さない行であり、問いが画面に立っているので、受けなかったことは見える。問いが立っている間、`GRS` は、`Agent API` の書き込みを 表 T-035 の `AG-9` のとおり拒むこと'
const HF_14_NO_TASK_GROUP_WHEN_FAINT = 'もし薄い配下に足すボタンを押した場合、`GRS` は、押したタスクグループの配下に新しいタスクグループを立てないこと。'
const HF_14_CARRIES_RS_46 = 'もし薄い配下に足すボタンを押した場合、`GRS` は、運ぶ理由を 表 T-233 の `RS-46` とすること。'
const FR_019_NOT_MADE = 'もし作成者が、指す `TaskGroup` が無い縦位置で注記を置こうとした場合、`GRS` は、注記を作らないこと。'
const FR_019_CARRIES_RS_44 =
  'もし作成者が、指す `TaskGroup` が無い縦位置で注記を置こうとした場合、`GRS` は、表 T-233 の `RS-44` を理由として運ぶこと。'
// Spec: IMPS-843
const FR_019_SEEN_ON_SCREEN = '`GRS` は、`RS-44` の理由を出さないこと。'
const WL_9_CARRIES_RS_55 = '`GRS` は、表 T-233 の `RS-55`（Chapter 6.1 の 表 T-220 の `IV-4`）を理由として運ぶこと。'

// Why: the E-08 words copied from CR-712 section 4, so a word changed in the dictionary alone goes red.
// Why: CR-770 (JDG-2251) rewrote the English to the UI writing convention (a final period, try again); the ja stay CR-712's.
const REASON_WORDS: readonly (readonly [string, string, string, string | null, string | null])[] = [
  ['RS-6', 'いまは変更を受け付けられなかったので、行っていません', 'GRS could not accept the change just now, so GRS did not make the change.', 'もう一度行ってください', 'Try again.'],
  ['RS-8', 'いまは変更を受け付けられなかったので、行っていません', 'GRS could not accept the change just now, so GRS did not make the change.', '先に [Enter] で編集を確定するか、[Esc] で取りやめてください', 'First press Enter to commit the edit, or press Esc to cancel the edit.'],
  // Spec: RS-11, IMPS-2414
  ['RS-11', 'このファイルは GRS が読める形式（GRS JSON・MSPDI XML・GRS の .html）ではありません', 'The file is not in a format GRS can read (GRS JSON, MSPDI XML, or a GRS .html).', '形式とファイルが壊れていないかを確かめてください。AI の返事を保存したファイルは、最初の { から最後の } までの JSON だけを残し、名前の終わりを .json にしてください', 'Check the format, and whether the file is intact. If the file holds the answer of an AI, keep only the JSON, from the first { to the last }, and end the file name with .json.'],
  ['RS-69', 'マイルストーンは期間を持たないので、親タスクにはできません', 'A milestone has no span, so a milestone cannot be a parent task.', null, null],
  // Spec: RS-120, IMPS-388
  ['RS-120', '実績と中断の組み合わせが合わないタスクがあるので、このファイルは開けません', 'A task has actual dates and suspension fields that do not match, so GRS cannot open the file.', '元のファイルで、タスクの進捗の状態に合うように実績と中断を直してから開いてください', 'Correct the actual dates and suspension fields in the source file to match the progress status of the task, then open the file.'],
]

// Why: the E-09 words copied from CR-712 section 4 without its annotations; IV-17 rides on RS-21 and has none.
// Why: CR-770 (JDG-2251) rewrote the English to the UI writing convention (a final period, try again); the ja stay CR-712's.
const IMPORT_REFUSAL_WORDS: readonly (readonly [string, string, string, string, string])[] = [
  ["IV-1", "同じ ID のものが 2 つ以上あるので、このファイルは開けません", "元のファイルの ID の重なりを直してから開いてください", "Two or more items share one ID, so GRS cannot open the file.", "Fix the repeated IDs in the original file, then open the file."],
  ["IV-2", "存在しないものを指している参照があるので、このファイルは開けません", "保存したときのファイルをそのまま開いてください", "A reference points at something that does not exist, so GRS cannot open the file.", "Open the file as it was saved."],
  ["IV-3", "ピン止めの記録が存在しないタスクグループを指しているので、このファイルは開けません", "保存したときのファイルをそのまま開いてください", "A pin record points at a task group that does not exist, so GRS cannot open the file.", "Open the file as it was saved."],
  ["IV-4", "親タスクと子タスクの関係が循環しているので、このファイルは開けません", "元のファイルで親タスクと子タスクの関係の循環を解いてから開いてください", "The parents and children of the tasks form a loop, so GRS cannot open the file.", "Break the loop in the original file, then open the file."],
  ["IV-5", "タスクグループの入れ子が段の上限より深いので、このファイルは開けません", "元のファイルで入れ子を浅くしてから開いてください", "Task groups are nested deeper than the level limit, so GRS cannot open the file.", "Make the nesting shallower in the original file, then open the file."],
  ["IV-6", "どのタスクグループにも載っていないタスクがあるので、このファイルは開けません", "保存したときのファイルをそのまま開いてください", "A task sits on no task group, so GRS cannot open the file.", "Open the file as it was saved."],
  ["IV-7", "カレンダーが 1 つも無いので、このファイルは開けません", "保存したときのファイルをそのまま開いてください", "The file has no calendar, so GRS cannot open the file.", "Open the file as it was saved."],
  // Why: retired by JDG-3315 (CR-851): the unnamed task group row left table T-220 and the dictionary, so it went.
  ["IV-9", "塗りと線の両方が透明なものがあるので、このファイルは開けません", "どちらかに色を付けてください", "An item has both a transparent fill and a transparent line, so GRS cannot open the file.", "Give the fill or the line a color."],
  ["IV-10", "終了の日が、開始の日より前になっているタスクがあるので、このファイルは開けません", "元のファイルで、終了が開始より前のタスクの日付を直してから開いてください", "A task finishes before the task starts, so GRS cannot open the file.", "In the original file, fix the dates of the task that finishes before the task starts, then open the file."],
  // Why: DFC-4037 (JDG-3913, JDG-4550) renamed the slope to the slope in the IV-11 and IV-12 words; the sentences are otherwise CR-712's.
  ["IV-11", "スロープが付いているのに終了日の無いタスクがあるので、このファイルは開けません", "元のファイルで終了日を入れるかスロープを外してから開いてください", "A task has a slope but no finish date, so GRS cannot open the file.", "In the original file, enter a finish date or remove the slope, then open the file."],
  // Why: CR-943 counts the slopes in elapsed minutes from start to finish, so the IV-12 sentence names both rows and that time.
  ["IV-12", "開始スロープと終了スロープの和がタスクの開始から終了までの時間より長いタスクがあるので、このファイルは開けません", "元のファイルでスロープを短くするか期間を延ばしてから開いてください", "The start slope plus the finish slope of a task is longer than the time from the task's start to the task's finish, so GRS cannot open the file.", "In the original file, shorten the slopes or lengthen the span, then open the file."],
  ["IV-14", "日付として読めない値か、扱える範囲の外の日付です", "正しい日付を入れてください", "The value is not a date, or the date is outside the range that can be handled.", "Enter a valid date."],
  ["IV-15", "ファイルの中のインポートの記録が食い違っているので、このファイルは開けません", "保存したときのファイルをそのまま開いてください", "The import records in the file disagree, so GRS cannot open the file.", "Open the file as it was saved."],
  ["IV-16", "設定値の上限と下限が逆になっているので、このファイルは開けません", "元のファイルの設定値を直してから開いてください", "A setting's upper and lower limits are reversed, so GRS cannot open the file.", "Fix the settings in the original file, then open the file."],
  ["IV-18", "タスクグループの親子が循環しているので、このファイルは開けません", "保存したときのファイルをそのまま開いてください", "The parents and children of the task groups form a loop, so GRS cannot open the file.", "Open the file as it was saved."],
  ["IV-19", "始まりと終わり（または上と下）が逆のハイライトボックスがあるので、このファイルは開けません", "元のファイルでハイライトボックスの向きを直してから開いてください", "A highlight box has the start and end (or top and bottom) reversed, so GRS cannot open the file.", "Put the highlight box's ends in order in the original file, then open the file."],
  ["IV-20", "タスクグループが 1 つも無いので、このファイルは開けません", "保存したときのファイルをそのまま開いてください", "The file has no task group, so GRS cannot open the file.", "Open the file as it was saved."],
  ["IV-21", "実績の終了が実績の開始より前のタスクがあるので、このファイルは開けません", "元のファイルで実績の日付を直してから開いてください", "The actual finish of a task is before the actual start of the task, so GRS cannot open the file.", "Fix the actual dates in the original file, then open the file."],
  ["IV-22", "マイルストーンの形なのにマイルストーンでない（またはマイルストーンなのにマイルストーンの形でない）タスクがあるので、このファイルは開けません", "元のファイルで、形とマイルストーンの印が食い違うタスクの形と印を揃えてから開いてください", "A task drawn as a milestone is not a milestone (or a milestone is not drawn as a milestone), so GRS cannot open the file.", "In the original file, make the shape and the milestone flag of the task agree, then open the file."],
  ["IV-23", "タスクの見た目の記録が欠けているか重なっているので、このファイルは開けません", "保存したときのファイルをそのまま開いてください", "A task's appearance record is missing or repeated, so GRS cannot open the file.", "Open the file as it was saved."],
]

/** @purity pure */
function rowWords(list: readonly RowWords[], id: string): RowWords {
  const found = list.find((one) => one.specTableRowId === id)
  if (found === undefined) throw new Error(`display-words.json holds no ${id}`)
  return found
}


describe('E-08 -- the words of the reasons the review rewrote', () => {
  it.each(REASON_WORDS)('%s says what CR-712 chose', (id, textJa, textEn, nextJa, nextEn) => {
    const words = rowWords(DICTIONARY.reasons, id)
    expect(words.text).toEqual({ ja: textJa, en: textEn })
    if (nextJa !== null && nextEn !== null) expect(words.nextStep).toEqual({ ja: nextJa, en: nextEn })
  })

  it('milestoneAchieved in delayReportReasons says what CR-712 chose', () => {
    const words = DICTIONARY.delayReportReasons.find((one) => one.part === 'milestoneAchieved')
    expect(words?.text).toEqual({
      ja: '先行がすべて完了しているので、このマイルストーンは達成済みかもしれない',
      en: 'Every predecessor is complete, so the milestone may already be achieved',
    })
  })

  // Why: DFC-3773 added originMatchNote (MG-3) and CR-865 the broken-spots words (FR-382); separateNote stays first.
  it('differenceReview is a part list led by separateNote', () => {
    expect(DICTIONARY.differenceReview?.map((one) => one.part)).toEqual([
      'separateNote',
      'originMatchNote',
      'brokenSpotsText',
      'brokenSpotsNextStep',
      'leftOutColumnsHeading',
      'leftOutTasksHeading',
      'brokenSpotsCutNextStep',
      'cutTextsHeading',
      'leftOutHyperlinkUrlsHeading',
      'cutTextRow',
      'namedHolder',
      'numberedHolder',
      'resource',
    ])
    expect(DICTIONARY.differenceReview?.[0]?.text).toEqual({
      ja: '別のものとしてインポートすると、このタスクは元の WBS の台帳とつながらなくなり、相手側へ戻せなくなります',
      en: 'Taken in as a separate task, the task loses the link to the original WBS ledger and cannot be written back to the other side',
    })
  })
})

describe(`E-09 -- ${T_233_REFUSAL_CARRIES_THE_ROW}`, () => {
  it('the closing of table T-233 still says so', () => {
    expect(REQUIREMENTS).toContain(T_233_REFUSAL_CARRIES_THE_ROW)
  })

  it('every row of the import refusals the review worded has its words', () => {
    // Why: 20, not 21 -- the unnamed task group row was retired by JDG-3315 (CR-851).
    expect(IMPORT_REFUSAL_WORDS).toHaveLength(20)
  })

  it.each(IMPORT_REFUSAL_WORDS)('%s says what CR-712 chose', (id, textJa, nextJa, textEn, nextEn) => {
    const words = rowWords(DICTIONARY.invariants, id)
    expect(words.text).toEqual({ ja: textJa, en: textEn })
    expect(words.nextStep).toEqual({ ja: nextJa, en: nextEn })
  })
})

describe(`MG-10 -- ${MG_10_ALWAYS_ON_U_61}`, () => {
  it('table T-032 MG-10 reads as CR-712 E-08 wrote it', () => {
    const mg10 = specTable('T-032').rows.find((one) => one.id === 'MG-10')
    const said = (mg10?.cells ?? []).join(' ').replace(/\*\*/g, '')
    expect(said).toContain(MG_10_ALWAYS_ON_U_61)
    expect(said).toContain(MG_10_NOT_A_NOTIFICATION)
  })
})

describe('E-03 -- the sentences a hidden row would break are rewritten to carry, not tell', () => {
  it('FR-029 carries the reason and lets the display column decide; the old tell is gone everywhere', () => {
    expect(REQUIREMENTS).toContain(FR_029_CARRY_THE_REASON)
    expect(REQUIREMENTS).toContain(FR_029_THE_COLUMN_DECIDES)
    expect(REQUIREMENTS).toContain(FR_029_FALLBACK_HIDDEN)
    expect(REQUIREMENTS).not.toContain(FR_029_OLD_TELL)
    expect(REQUIREMENTS).toMatch(/押されたときに限り、行えない理由を通知の仕組みへ運ぶ[」』]と両立しない/)
  })

  it('NT-7 drops a screen write as RS-27 without showing it', () => {
    expect(REQUIREMENTS).toContain(NT_7_DROPPED_AS_RS_27)
  })

  it('HF-14 stands no task group when faint, carrying RS-46', () => {
    expect(REQUIREMENTS).toContain(HF_14_NO_TASK_GROUP_WHEN_FAINT)
    expect(REQUIREMENTS).toContain(HF_14_CARRIES_RS_46)
  })

  it('FR-019 makes nothing and carries RS-44 without showing it', () => {
    expect(REQUIREMENTS).toContain(FR_019_NOT_MADE)
    expect(REQUIREMENTS).toContain(FR_019_CARRIES_RS_44)
    expect(REQUIREMENTS).toContain(FR_019_SEEN_ON_SCREEN)
  })

  it('FR-016 and HB-3 carry RS-44 and no longer tell it', () => {
    expect(REQUIREMENTS).toContain('`RS-44` を運ぶ')
    expect(REQUIREMENTS).not.toContain('`RS-44` を告げる')
  })

  it('PTL-9 carries RS-55', () => {
    expect(REQUIREMENTS).toContain(WL_9_CARRIES_RS_55)
    expect(REQUIREMENTS).not.toContain('`RS-55` を告げる')
  })
})
