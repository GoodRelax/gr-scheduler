// File: cr-710-w1-the-must-clauses-the-cases-exercise.test: CR-710 wave 1 (spec-only): the MUST clauses of FR-011, FR-012, FR-054 and FR-088 that the cr-710-w1 cases exercise, held as the manuscript writes them.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const MANUSCRIPT = readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8')

// Spec: IMPS-755, IMPS-767
const CLAUSES: readonly (readonly [string, string])[] = [
  ["FR-011", "`GRS` は、間にある非稼働日を、実績の長さに数えないこと。"],
  ["FR-011", "`GRS` は、実績の長さを文書の列に持たないこと。"],
  ["FR-011", "`GRS` は、交換相手からインポートするとき、`ActualFinish` を `actualFinish` へ置くこと。"],
  ["FR-011", "`GRS` は、交換相手からインポートするとき、`Stop` を `stop` へ置くこと。"],
  // Why: retired by JDG-3306 (CR-851): the beta GRS opens no alpha file, so IMPS-424 (actualDuration read as stop) left.
  ["FR-011", "実績の開始と終わりが同じ日の 08:00 〜 17:00 であるとき、`GRS` は、実績を 480 分（1d）とすること（`IMPS-412` の数え方、既定の時間帯のカレンダー）。"],
  ["FR-012", "`GRS` は、完了率を人に直接入力させないこと。"],
  ["FR-012", "`GRS` は、予定の期間が 0 の `Task` で割り算を行わないこと。"],
  ["FR-012", "予定の期間が 0 の `Task` が `actualFinish` を持つとき、`GRS` は、完了率に 100 を格納すること。<br>予定の期間が 0 の `Task` が `actualFinish` を持たないとき、`GRS` は、完了率に 0 を格納すること。"],
  ["FR-012", "稼働日のカレンダーが変わったとき、`GRS` は、完了率の数え直しをカレンダーの変更と同じ書き込みの中で行うこと。"],
  ["FR-012", "`GRS` が `GRS JSON` を読んだとき、`GRS` は、格納済みの完了率を日付から数え直すこと。"],
  ["FR-012", "`GRS` は、`MSPDI` を読んだときに完了率を数え直さないこと。"],
  ["FR-012", "`GRS` は、完了率の型を整数とすること。"],
  ["FR-012", "`GRS` は、完了率を 0 〜 100 に丸めないこと。"],
  ["FR-054", "時間も、非稼働日を描くのと同じカレンダーに従わせること。<br>`GRS` は、1 日を何時間と決め打ちしないこと。"],
  ["FR-054", "`GRS` は、交換相手の期間（時間の量）を分のまま読み、日へ丸めないこと"],
  ["FR-054", "`GRS` は、所要（タスクの長さ）を列に持たず、開始から終了までの、プロジェクトカレンダーの稼働時間の合計（分）とすること"],
  ["FR-054", "`GRS` は、所要を `d` で見せ、`d` で打たせるときの 1d を `Project.minutesPerDay`（空なら `S-128`）分とすること"],
  ["FR-054", "`GRS` は、時差を持たない日時の字を換算しないこと"],
  ["FR-054", "`GRS` は、保存する日時の最小単位を 1 分とすること。"],
  ["FR-054", "りに終わる（利用者の判断）。<br>`GRS` は、終了の側の `00:00:00` を類推で終業の時刻へ補わないこと。"],
  ["FR-054", " ／ `AT-159`、交換相手の `WorkingTimes`）とすること。"],
  ["FR-054", "`GRS` は、稼働日で時間帯を持たない日を、`_assets/tbl-settings.md` の 表 T-209 の `S-580` の時間帯を持つものとして読むこと。"],
  ["FR-054", "`GRS` は、日時どうしが同じか・どちらが先かを、日付と時刻の対（瞬間）で比べること。"],
  ["FR-054", "インポートした終了の側の値が `00:00:00` のとき、`GRS` は、その値を字面どおりの瞬間と読むこと"],
  ["FR-054", "58`）を、開始の側はその瞬間の日、終了の側は 1 分前の瞬間の日とすること"],
  ["FR-054", "を開いたとき、`GRS` は、表 T-233 の `RS-89` を 1 度だけ告げること。"],
  ["FR-088", "う組を持つ曜日（交換相手からインポートしたもの）を、面で直させないこと"],
  ["FR-088", "roject` の両方に及ぶときも、`GRS` は編集をまとめて 1 回の書き込みで確定すること"],
  ["FR-088", "を持たない稼働の曜日、新しく稼働にした曜日、面で足した稼働の例外日に書くこと。"],
  ["FR-088", "`GRS` は、`CM-39` の同じ書き込みの中で、`Project.calendarUid` に指させた後に曜日と例外日を書くこと。"],
  ["FR-088", " 1 つも持たないカレンダーを、プロジェクトカレンダー（`FR-054`）にしないこと。"],
  ["FR-088", "もし稼働する曜日を 1 つも持たないカレンダーをプロジェクトカレンダーにする編集が届いた場合、`GRS` は、編集を受け付けなかったことを通知すること"],
  ["FR-088", "カレンダーが変わったとき、`GRS` は、影響する `Task` の件数を通知すること。"],
]

describe('the clauses the cr-710-w1 cases are built from', () => {
  it.each(CLAUSES)('%s: %s', (_requirement, clause) => {
    expect(MANUSCRIPT).toContain(clause)
  })
})
