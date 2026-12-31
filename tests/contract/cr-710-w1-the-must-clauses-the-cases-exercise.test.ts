// File: cr-710-w1-the-must-clauses-the-cases-exercise.test: CR-710 wave 1 (spec-only): the MUST clauses of FR-011, FR-012, FR-054 and FR-088 that the cr-710-w1 cases exercise, held as the manuscript writes them.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const MANUSCRIPT = readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8')

// Spec: IMPS-755, IMPS-767
const CLAUSES: readonly (readonly [string, string])[] = [
  ["FR-011", "`GRS` は、間にある非稼働日を、実績の長さに数えないこと。"],
  // Spec: IMPS-417, IMPS-418, IMPS-419, MR-6, MR-7
  ["FR-011", "`GRS` は、実績の長さを `GRS JSON` に書かないこと。"],
  ["FR-011", "`GRS` は、`actualFinish` を表 T-762 に従って置くこと。"],
  ["FR-011", "`ActualFinish` があるとき、`GRS` は `Stop` と `Resume` の有無を問わず `ActualFinish` を実績終了日とすること（`PA-5`）。"],
  ["FR-011", "`GRS` は、表 T-762 の `MR-7` に従って `Stop` から `actualStop` を決めること。"],
  ["FR-011", "着手済みで未完了のタスクが `Stop` を持つとき、`GRS` は `Stop` を実績最終日として読むこと。"],
  // Why: retired by JDG-3306 (CR-851): the beta GRS opens no alpha file, so IMPS-424 (actualDuration read as stop) left.
  ["FR-011", "実績の開始と終わりが同じ日の 08:00 〜 17:00 であるとき、`GRS` は、実績を 480 分（1d）とすること（`IMPS-412` の数え方、既定の時間帯のカレンダー）。"],
  // Spec: IMPS-459, IMPS-485, IMPS-486
  ["FR-012", "`GRS` は、予実期間比の直接入力を受け付けないこと。"],
  ["FR-012", "`GRS` は、予定の期間が 0 の `Task` で割り算を行わないこと。"],
  ["FR-012", "予定の期間が 0 分でタスクが完了している間、`GRS` は予実期間比を 100% とすること。<br>予定の期間が 0 分でタスクが未完了の間、`GRS` は予実期間比を 0% とすること。"],
  // Spec: IMPS-464, IMPS-465, IMPS-467
  ["FR-012", "プロジェクトカレンダーが変わったとき、`GRS` は変更後の稼働時間から予実期間比を求めること。"],
  ["FR-012", "作成者がプロジェクトカレンダーを編集して予実期間比が変わったとき、`GRS` は値が変わったタスクの件数を表 T-233 の `RS-52` で知らせること（表 T-037 の `NT-3`）。"],
  ["FR-012", "`GRS` は、予実期間比の計算を編集履歴に加えないこと。"],
  // Spec: IMPS-466, IMPS-468, IMPS-469
  ["FR-012", "`GRS` は、タスクの予実期間比の値を `GRS JSON` に書かないこと。"],
  ["FR-012", "`GRS` が `GRS JSON` を読んだとき、`GRS` は文書の日付とプロジェクトカレンダーから予実期間比を求めること（`GRS HTML` の `IO-7` と `Agent API` の `AM-8` を含む）。"],
  ["FR-012", "`GRS` は、文書を開いたときの計算を `RS-52` で知らせないこと。"],
  ["FR-012", "`GRS` が MSPDI を読んだとき、`GRS` は表 T-762 に従って決めた日付から予実期間比を求めること。"],
  ["FR-012", "`GRS` は、MSPDI の `PercentComplete` の値を予実期間比に転記しないこと。"],
  // Spec: IMPS-473, IMPS-474
  ["FR-012", "`GRS` は、予実期間比を百分率の整数で表すこと（`round` は小数第 1 位を四捨五入する）。"],
  ["FR-012", "`GRS` は、予実期間比に 100% の上限を設けないこと。"],
  ["FR-054", "時間も、非稼働日を描くのと同じカレンダーに従わせること。<br>`GRS` は、1 日を何時間と決め打ちしないこと。"],
  ["FR-054", "`GRS` は、交換相手の期間（時間の量）を分のまま読み、日へ丸めないこと"],
  ["FR-054", "`GRS` は、所要（タスクの長さ）を列に持たず、開始から終了までの、プロジェクトカレンダーの稼働時間の合計（分）とすること"],
  ["FR-054", "`GRS` は、所要を `d` で見せ、`d` で打たせるときの 1d を `Project.minutesPerDay`（空なら `S-128`）分とすること"],
  ["FR-054", "`GRS` は、時差を持たない日時の字を換算しないこと"],
  ["FR-054", "`GRS` は、保存する日時の最小単位を 1 分とすること。"],
  ["FR-054", "りに終わる（利用者の判断）。<br>`GRS` は、終了の側の `00:00:00` を類推で終業の時刻へ補わないこと。"],
  ["FR-054", " ／ `AT-159`、交換相手の `WorkingTimes`）とすること。"],
  ["FR-054", "`GRS` は、稼働日で時間帯を持たない日を、`_assets/tbl-settings.md` の 表 T-209 の `S-580` の時間帯を持つものとして読むこと。"],
  // Spec: IMPS-766
  ["FR-054", "`GRS` は、日時の一致と前後を、日付と時刻の組が表す瞬間で判定すること。"],
  ["FR-054", "要求が日での比較を指定するとき、`GRS` は、比較する日時を「瞬間が落ちる日」に直して日付を比べること。"],
  ["FR-054", "インポートした終了の側の値が `00:00:00` のとき、`GRS` は、その値を字面どおりの瞬間と読むこと"],
  ["FR-054", "`GRS` は、開始の側（表 T-350 の `WT-1`・`WT-3`）では開始の瞬間の日を使うこと。"],
  ["FR-054", "`GRS` は、終了の側（`WT-2`・`WT-4`）で、2 つの日を使い分けること。"],
  ["FR-054", "覆う最後の日は、終了の瞬間の 1 分前の日とする"],
  ["FR-054", "見せる日は、終了の瞬間の日とする"],
  ["FR-054", "`GRS` は、進行中と中断中の `Task.actualStop` と完了時の `Task.actualFinish` を終了の側、中断中の `Task.plannedResume` を開始の側として扱うこと。"],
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
