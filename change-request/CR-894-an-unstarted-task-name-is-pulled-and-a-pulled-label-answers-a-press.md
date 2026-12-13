# CR-894 —— まだ始まっていないタスクの名前も左端に寄せ、寄せた札を押せばタスクが応え、担当の札を寄せ始める所で跳ばせない

> 状態: ⭐ **仕様を当てた（コードはまだ。PR 104 が直す）**。 —— 2026-12-13、Projects の Designer のスレッド「寄せたタスク名の残りを決める」（枝 `claude/project-thread-3gvizj`、develop `73e9609b` から）。
> 当てる方針: オーナーの答え BGQA68 の問 1「a」と問 2「a」（2026-12-13 15:04Z に調整役が伝えた。JDG の番号は Integrator が付ける）。PR 104 の確かめ（Verifier、`/mnt/project-files/pr104-verifier/pr104-verifier-findings.md`）の F-1 を、調整役の頼み（15:07Z）で同じ CR に入れた。
> PR 106 の確かめ（Reviewer、`/mnt/project-files/pr106-reviewer/pr106-reviewer-findings.md`）の F-1〜F-8 を、同じ枝で当てた（10 節）。
> 新しい ID: 行 `IMPS-2072` だけ。2026-12-13 15:10Z に develop `73e9609b` とリモートの枝 `claude/*` を `git grep -o 'IMPS-20[5-9][0-9]'` で引いた —— develop の `docs/spec` は `IMPS-2065` まで、ほかの枝は `IMPS-2071` まで使う。CR の番号は、develop の `change-request/` が `CR-892` まで、開いている PR #102 が `CR-893` を使い、`git grep 'CR-89[4-9]'` は develop とリモートの枝で 0 件だったので `CR-894`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖

| 裁定 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| BGQA68 の問 1「a」 | 予定の棒か実績の棒のどちらかが左端より右に見えている間は、名前を寄せる。まだ始まっていないタスクと、実績の棒が先に左の外へ出たタスクも、予定の棒が見えている間は寄せる | `IMPS-2034`・`IMPS-2037` |
| BGQA68 の問 2「a」 | 寄せた札のどこを押しても札のタスクが応える。◀・担当の札・名前を 1 回押すと選び、ダブルクリックは今の札と同じ、マーカーは状態が 1 つ進む、引いても棒は動かない | `IMPS-2072`（新） |
| `JDG-4661`（BGQA61 の問 3） | 寄せた札は 担当 : 進捗 → マーカー → 名前。棒の始まりが見えてきたとき、札は跳ばずに今の位置へ戻る | `IMPS-2035`（PR 104 の確かめ F-1） |
| `JDG-3078` | 開始が左の外で名前が見えていなければ、終了がどこでも寄せる | `IMPS-2034` の目的の注 |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-001` と `GL-002`。まだ始まっていないタスクは、予定の棒が見えているのに名前が左の外へ消え、どのタスクの棒か読めなかった。寄せた札を押しても札のタスクが応えなければ、読めた名前から操作へ進めない。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・仕様の重複・食い違い）。
出たこと（食い違い）: `CR-887` の 0.③-3「右に出した名前（`LP-2`・`LP-4`）は寄せない」は、BGQA68 の問 1 の a で覆った。まだ始まっていないタスクの名前は、ダミーが数 px の幅しかないので `LP-2` に立つ。`IMPS-2034` に「名前を置く端」を足し、`LP-2`・`LP-4` では基準の終了で寄せを始める。名前は寄せ始める所で寄せる前の位置に等しいので跳ばない。
出たこと（食い違い、PR 104 の確かめ F-1）: 旧 `IMPS-2035` は、基準の開始と担当と進捗のラベルの開始（`IMPS-1715` の、描いている予定と実績のうち早いほうの開始）を同じ位置に置き換えた。実績の開始が予定の開始より遅いと、寄せ始めるフレームで担当と進捗のラベルが 2 つの開始の差だけ跳ぶ（Verifier の試しで 119.5 px）。`JDG-4661` の「跳ばない」に合わない。担当と進捗のラベルを、マーカーと名前とは別の条件で寄せ始める形に直した（`IMPS-2034` の 2 つの条件、`IMPS-2035`）。担当と進捗のラベルの開始と基準の開始が等しいときは、2 つの条件が同じフレームで成り立ち、旧 `IMPS-2035` と同じ位置になる。
出たこと（食い違い）: `IMPS-1521`（名称ラベルと担当ラベルを素の押下では掴みにしない）と、BGQA68 の問 2 の a（寄せた札を 1 回押すと選ぶ）は食い違う。`IMPS-2072` に `IMPS-1521` の例外と書いた。`IMPS-1521` の理由（名前が形の中に在ると形に手が届かない）は寄せた札にも当たるが、オーナーは札で選べることを選んだ（問 2 の a の「引いても棒は動かない」）。
出たこと（食い違い）: 寄せたマーカーを `PE-8` のまま引かせると、マーカーが実績の終了から離れて立つので、実績の終了が左端の近くへ飛ぶ。`IMPS-2072` で、寄せたマーカーは押して離すときだけ `PE-8`・`PE-10` に従い、引いても実績の終了を動かさないとした。
出たこと（重複）: 寄せの規則は表 T-444 の行だけが持つ（`CR-887` の形を保つ）。当たりの行（`G2 回目の指摘 10`・`G2 回目の指摘 11`・`GA-18`・`PE-8`・`PE-10`・`MK-13`）は書き換えず、`IMPS-2072` から指すだけにした。
出たこと（食い違い、PR 106 の確かめ F-1）: 寄せたラベルの箱の下に、予定の端・実績の端・依存線・本体の掴み代が在りうる。寄せたラベルは名称ラベル（`G2 回目の指摘 10`）と担当ラベル（`G2 回目の指摘 11`）なので、表 T-023d の順（`IMPS-1520`）に入れた。`G2 回目の指摘 10` は日程の形（`G2 回目の指摘 23`）より先に並ぶので、寄せたラベルの箱の上では寄せたラベルが応える。表 T-266 と表 T-268 に行を足す案は退けた —— 表 T-267・表 T-268 は日程の形の中の順だけを持ち（表 T-267 の前文）、ラベルは日程の形ではない。表 T-268 に行を足すと 9 行の順の数を振り直すことにもなる。
出たこと（食い違い、PR 106 の確かめ F-2）: ポインターの形を表 T-266 の外で決めるので、依存線の道具を構えている間（`IMPS-1644`）を除いた。`IMPS-1629` の「表 T-266 のポインターの欄」に代わって `IMPS-2072` が形を持つと書いた。
出たこと（食い違い、PR 106 の確かめ F-3）: `IMPS-1521` と `IMPS-1523` の側に、`IMPS-2072` を指す ⭐ の文を足した（規則は `IMPS-2072` だけが持つ）。
出たこと（食い違い）: ポインターを止めたときの説明（`IMPS-1526`）は、素の押下で成立する行を順に見る。寄せたラベルを素の押下で成立させると、下の `Task` の説明が出なくなる。`IMPS-1527`（説明を持つ行は 3 つ）を保つため、説明では寄せたラベルを素通しにした。
出たこと（文の決まり）: 足した文と書き直した文は主語（`GRS`）と動詞を持ち、代名詞を使わない。旧 `IMPS-2034` の「そのタスクのラベル」は「`Task` のラベル」にした。
出たこと（外に出る名）: 画面の語・`GRS JSON`・`Agent API`・MCP の名は作らず、変えない。「名前を置く端」「左端寄せの位置」「担当と進捗の幅」「描いている形の終了」「寄せたラベルの箱」は仕様の中だけの語である。旧 `IMPS-2034` の「寄せの幅」は、2 つの条件に分けたので「左端寄せの位置」と「担当と進捗の幅」に置き換えた（`docs/spec` に「寄せの幅」の語は残らない。`grep -rn 寄せの幅 docs/spec` で 0 件）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **担当と進捗のラベルは、マーカーと名前より先に寄せ始めることがある**（PR 104 の確かめ F-1 の直し）。遅れて始めたタスクでは、担当と進捗のラベルが先に左端に留まり、マーカーと名前が後から寄って並ぶ。最後の並びは `JDG-4661` のとおりで、どの札も跳ばない。別の直し方（担当と進捗のラベルを、マーカーと名前と同じ量だけ動かす）は、寄せた後も 2 つの開始の差の隙間が残り、担当と進捗のラベルが左の外に残ることがあるので退けた。
2. ⭐ **寄せた札のポインターの形は指（`PK-7`）。** 押すと選ぶか状態が進む物なので、進捗ステータスマーク（`GA-18`）とハイパーリンクのアイコン（`IMPS-2031`）と同じ指にした。
3. ⭐ **寄せたマーカーを引いても何もしない。** 押して離せば状態が 1 つ進む（`PE-8`・`PE-10` の「押して離す」）。
4. ⭐ **依存線を結ぶ道具も、寄せた札の位置で当たる**（`IMPS-1528`）。札のどこを押しても札のタスクが応える（問 2 の a）の続きである。
5. ⭐ **予定も実績も描かない間（`IMPS-1709`）は、基準の終了で寄せをやめる。** 形が無いので「見えている棒」が無く、旧 `IMPS-2037` のままにした。
6. ⭐ **寄せたラベルの箱は、描いた字の箱と、マーカーに `S-284` を足した箱と、並んだ 2 つのあいだの横の隙間を合わせた所。** 新しい余白の値を作らない。マーカーの外側は `GA-18` と同じにした。
7. ⭐ **寄せたラベルの箱は、実際に寄せた部分だけ。** 担当と進捗のラベルだけを寄せている間、寄せていないマーカーと名前は今の当たり（`IMPS-1521`・`PE-8`・`PE-10`）のままで、担当と進捗のラベルとマーカーのあいだの隙間も箱に入らない（PR 106 の確かめ 2 回目の指摘 1）。右隣に届く間に全部を隠すための「全部」は、「寄せたラベルの組」と呼び分けた。
8. ⭐ **寄せたラベルより手前に描く掴み代が重なる所では、手前の掴み代が応える。** コメントボックス（`ZO-9`）、選んでいるタスクのスロープハンドルと選んでいるハイライトボックスの掴み点（`ZO-10`）である。奥のハイライトボックスの枠と基準日線（`ZO-8`）の上では寄せたラベルが応える（PR 106 の確かめ 2 回目の指摘 2）。
9. ⭐ **ポインターを止めたときの説明では、寄せたラベルを素通しにする。** 説明を持つ行を増やさない（`IMPS-1527`）。
10. ⭐ **右隣に届く間（`IMPS-2039`）は、寄せたラベルの全部（印・担当と進捗のラベル・マーカー・名前）を描かない。** 寄せたラベルの右端は名前の右端とした。担当と進捗のラベルだけを寄せている間も、名前の右端で測る（BGQA61 の問 5 の「寄せた札（担当 : 進捗・マーカー・名前）を描かない」）。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 寄せる条件を、描いている形の終了と名前を置く端で書き直し、担当と進捗のラベルを別の条件にする | 表 T-444 の `IMPS-2034` | `docs/spec/spec-ch4-09.md` |
| 2 | マーカーと名前、担当と進捗のラベルの置き方を分け、跳ばない理由を書く | 表 T-444 の `IMPS-2035` | `docs/spec/spec-ch4-09.md` |
| 3 | 寄せをやめるときを、描いている形の終了で書く | 表 T-444 の `IMPS-2037` | `docs/spec/spec-ch4-09.md` |
| 4 | 寄せた札を押したときの当たり | 表 T-444 の `IMPS-2072`（新） | `docs/spec/spec-ch4-09.md` |
| 5 | 表 T-273 の注から `IMPS-2072` も指す | 表 T-273 の注 | `docs/spec/spec-ch4-09.md` |
| 5a | 右隣に届く間に描かない物と、寄せたラベルの右端 | 表 T-444 の `IMPS-2039` | `docs/spec/spec-ch4-09.md` |
| 5b | 寄せたラベルの素の押下と、手前の掴み代との順を `IMPS-2072` が持つと指す | 表 T-434 の `IMPS-1520`・`IMPS-1521`・`IMPS-1523` | `docs/spec/spec-ch4-08.md` |
| 5c | 右隣に届く間に印を描かない文を「寄せたラベルの組」で書く | 表 T-444 の `IMPS-2043` | `docs/spec/spec-ch4-09.md` |
| 6 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

```
誘導部分グラフ（T-444 T-273 T-272 F2 回目の指摘 109 T-023d G2 回目の指摘 10 G2 回目の指摘 11 G2 回目の指摘 14 G2 回目の指摘 23 T-434 T-266 GA-18 T-268 T-270 PE-1 PE-8 PE-10 MK-13 T-269 PK-7 FR-098 T-743 T-020）:
  種 23 / 23、種の間の辺 35、閉路 1（PR 106 の確かめを当てた後に測り直した。当てる前の 18 種でも同じ閉路 1 つ）
  大きさ 4 : F2 回目の指摘 109 G2 回目の指摘 10 G2 回目の指摘 11 MK-13
  → 本 CR が書いたのは F2 回目の指摘 109 の表 T-444・表 T-273 の注と、FR-016 の表 T-434 の IMPS-1521・IMPS-1523 だけで、G2 回目の指摘 10・G2 回目の指摘 11・MK-13 の行は読んだだけで変えていない（閉路の 2 つ以上を書いていない）
impact.py T-444: 指す要求 5 件（FR-004・F2 回目の指摘 109・F2 回目の指摘 340・FR-097・NFR-002）/ 2 次 29 件
  書き直した行は表 T-444 の中の IMPS- の行だけで、表 T-444 を指す要求の文は偽にならない
外部契約（GRS JSON・Agent API・MCP）: 変わらない
画面の語: 変わらない
```

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| `IMPS-2034` の「名前が表 T-273 の `LP-1`・`LP-3`・`LP-5`・`LP-6` のどれかで置かれ、基準（表 T-272）の開始が寄せの左端に寄せの幅を足した位置より左に在り、基準の終了が寄せの左端より右に在る間」 | 描いている形の終了が寄せの左端より右に在る間。マーカーと名前は名前を置く端（`LP-2`・`LP-4` は基準の終了）で、担当と進捗のラベルは自分の左端で、別に寄せ始める |
| `IMPS-2034` の「寄せの幅」 | 「左端寄せの位置」（寄せの左端 ＋ `S-31` ＋ 印の幅 ＋ `S-32`）と「担当と進捗の幅」（担当と進捗のラベルの幅 ＋ `S-302`）。PR 106 の確かめ F-7 で「寄せの位置」「担当の幅」から改めた —— 「寄せ」は `F2 回目の指摘 103` の表 T-378 で日付を刻みへ揃える意味にも使う |
| `IMPS-2035` の「表 T-273 と `IMPS-1715`・`IMPS-1717` が使う開始（…）を、寄せの左端に寄せの幅を足した位置に置き換えて」 | 名前を置く端を左端寄せの位置 ＋ 担当と進捗の幅に置き換え、担当と進捗のラベルの左端を左端寄せの位置に置く |
| `IMPS-2037` の「基準の終了が寄せの左端より左へ出たとき」 | 描いている形の終了が寄せの左端より左へ出たとき |

## 4. 数（予測 → 実測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数を、当てる前（develop `73e9609b`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 403 | 403 | 当たり |
| rows | 変わらない（表 T-444 の `IMPS-` の行は rows に入らない —— `CR-887` の 4 節） | 3630 | 3630 | 当たり |
| uids | 変わらない | 235 | 235 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |

## 5. 試験（Implementer が PR 104 に足す場面）

```gherkin
Feature: The rest of the pulled label (BGQA68)

  Scenario: the name of a task not started yet is pulled while its plan bar shows
    Given actuals are shown
    And a rectangle task "開発フェーズ" planned from 2026-11-20 to 2026-12-20 with no actual
    And the view is zoomed so the left edge of the Task Group Lanes is 2026-11-28
    When the schedule is drawn
    Then the name label's left edge is at or right of the Task Group Lanes left edge
    And a left-pointing mark is drawn in front of the name

  Scenario: a name is still pulled after a short actual has left the left edge
    Given actuals are shown
    And a rectangle task planned from 2026-11-20 to 2026-12-20 with an actual from 2026-11-20 to 2026-11-24
    And the view is zoomed so the left edge of the Task Group Lanes is 2026-11-28
    When the schedule is drawn
    Then the name label is drawn inside the Task Group Lanes

  Scenario: the pull stops when every drawn bar has left the left edge
    Given actuals are shown and one day is 30 px wide
    And a rectangle task planned from 2026-11-20 to 2026-11-25 with no actual
    And the view is zoomed so the left edge of the Task Group Lanes is 2026-11-28
    When the schedule is drawn
    Then the name label is not drawn inside the Task Group Lanes

  Scenario: the assignee label does not jump for a task that started late
    Given actuals and the assignee label are shown
    And a rectangle task planned from 2026-03-10 to 2026-03-31 with an actual from 2026-03-14 to 2026-03-20
    And one day is 30 px wide
    When the view scrolls right one pixel at a time from before the plan start until the actual start is left of the lanes
    Then the assignee label, the marker and the name each move by at most one pixel between two frames
    And at the end the labels read, from the left, the mark, the assignee label, the marker and the name

  Scenario: pressing a pulled name selects the task
    Given an arrow task whose name is pulled to the left edge
    When the user presses and releases on the pulled name
    Then the task is selected

  Scenario: pressing the mark of a pulled name selects the task
    Given a rectangle task whose name is pulled to the left edge
    When the user presses and releases on the left-pointing mark
    Then the task is selected

  Scenario: dragging a pulled name does not move the bar
    Given a rectangle task whose name is pulled to the left edge
    When the user drags the pulled name 50 px to the right
    Then the task's plan and actual dates do not change

  Scenario: double-clicking a pulled name opens the name field
    Given a rectangle task whose name is pulled to the left edge
    When the user double-clicks the pulled name
    Then the properties panel shows the name field ready to edit

  Scenario: pressing a pulled marker advances the progress state
    Given a rectangle task with a progress marker, whose name is pulled to the left edge
    When the user presses and releases on the pulled marker
    Then the progress state advances by one step

  Scenario: a pulled label answers before the plan end beneath it
    Given a rectangle task whose name is pulled to the left edge
    And the visible bar is shorter than the name, so the plan end grab lies under the pulled name
    When the user drags the pulled name 50 px to the right
    Then the task's plan end does not change

  Scenario: pressing a pulled assignee label selects the task
    Given actuals and the assignee label are shown
    And a rectangle task whose labels are pulled to the left edge
    When the user presses and releases on the pulled assignee label
    Then the task is selected

  Scenario: double-clicking a pulled assignee label goes where the assignee label goes
    Given a rectangle task whose labels are pulled to the left edge, with the assignee label shown
    When the user double-clicks the pulled assignee label
    Then GRS answers as table T-225 row AS-1 says for an assignee label

  Scenario: a pulled label in the pinned band answers a press
    Given a pinned task group whose task's name is pulled to the left edge
    When the user presses and releases on the pulled name in the pinned band
    Then the task is selected

  Scenario: a hidden pulled label has no hit
    Given a pulled label that reaches the next task in its row, so the pulled label is not drawn
    When the user presses and releases where the pulled name would be
    Then the pulled label's task is not selected through the hidden label

  Scenario: the dependency tool lands on a pulled label
    Given the tool that draws a dependency line is held
    And a task whose name is pulled to the left edge
    When the user releases the tool on the pulled name
    Then the dependency line ends at the pulled label's task

  Scenario: the pointer over a pulled label
    Given a task whose name is pulled to the left edge
    When the pointer rests on the pulled name while the dependency tool is not held
    Then the pointer is the finger (table T-269 row PK-7)
    When the dependency tool is held and the pointer rests on the pulled name
    Then the pointer follows IMPS-1644, not the finger

  Scenario: a marker not pulled yet keeps its drag while only the assignee label is pulled
    Given actuals and the assignee label are shown
    And a rectangle task planned from 2026-03-10 to 2026-03-31 with an actual from 2026-03-14 to 2026-03-20, one day 30 px wide
    And the view is scrolled so only the assignee label is pulled
    When the user drags the marker, standing right of the actual end, 30 px to the right
    Then the task's actual end moves by one day

  Scenario: a slope handle drawn over a pulled name answers first
    Given a selected rectangle task whose name is pulled to the left edge
    And the end slope handle is drawn over the pulled name
    When the user drags the slope handle
    Then the end slope days change

  Scenario: dragging a pulled marker does not move the actual end
    Given a rectangle task with a progress marker, whose name is pulled to the left edge
    When the user drags the pulled marker 50 px to the right
    Then the task's actual end does not change
```

⭐ 場面の番号（`SCN-`）は、`docs/spec/08-10-test.md` を触れる波で振る（本 CR の持ち場の外）。

## 6. 検査の赤

当てる前の `check.sh` の赤は `58` だけ（クラウドに `msedge` が無い）。
当てた後の赤は `58` と `97`。`97` は below-unbuilt が 416 → 417 で、増えた 1 は本 CR が足した `IMPS-2072`（コードと試験がまだ無い）。PR 104 が `IMPS-2072` を作れば 416 へ戻る。Integrator に、本 CR を PR 104 より先に develop に入れるなら基準線を 417 へ上げるよう頼む。
途中で `7`（仕様の中で `JDG-4661` を引いた —— 仕様は `JDG-` を行として持たない）と `46`（表の升の中の 2 つの文を `<br>` で分けていなかった）が赤になり、直した。

## 7. 再現の手順

```bash
python .claude/skills/spec-graph-check/induced.py T-444 T-273 T-272 F2 回目の指摘 109 T-023d G2 回目の指摘 10 G2 回目の指摘 11 G2 回目の指摘 14 G2 回目の指摘 23 T-434 T-266 GA-18 T-268 T-270 PE-1 PE-8 PE-10 MK-13 T-269 PK-7 FR-098 T-743 T-020
python .claude/skills/spec-graph-check/impact.py T-444
bash .claude/skills/spec-graph-check/check.sh
grep -rn 寄せの幅 docs/spec
```

## 8. 残すもの（本 CR の外）

- コード: PR 104（`src/adapter/svg-renderer/pulled-labels.ts` と `src/entity/layout-engine/item-hit-area/item-hit-area.ts`）が `IMPS-2034`・`IMPS-2035`・`IMPS-2037`・`IMPS-2072` を当てる。当たりは表示位置で変わるので、`ScheduleGeometry` の外（描く側か、見えている範囲を知る所）で求める（`IMPS-2051`・`IMPS-2052`）。
- PR 104 の確かめ F-2〜F-4 は試験とコードの指摘なので、本 CR は扱わない。
- 台帳: BGQA68 の答えの行（`JDG-` の番号）。BGQA68 の問 1 の a は、`CR-887` の 0.③-3（右に出した名前を寄せない）と、0.③-4 の終了の側（寄せをやめる条件を基準の終了で測る）を覆した（PR 106 の確かめ F-6）。書くのは Integrator。
- GQA の置き場: 答えた BGQA68 を `docs/development-records/owner-qa/` に commit するのは、答えた版を持つ Integrator に頼む。

## 10. PR 106 の確かめ（Reviewer、2026-12-13 15:37Z に調整役が伝えた）への対応

| 指摘 | 対応 |
| --- | --- |
| 重い F-1 寄せたラベルと下の掴み代の順・箱の大きさ | 寄せたラベルの箱を `G2 回目の指摘 10` の当たりとして表 T-023d の順に置いた（`IMPS-1520` で `G2 回目の指摘 23` より先）。箱の幾何と、箱の中の担当ラベル・マーカー・名称ラベルの分け方を `IMPS-2072` に書いた。表 T-266・表 T-268 に行を足さなかった理由は 0.② |
| 中 F-2 ポインターと `IMPS-1644` | 依存線の道具を構えていない間だけ指にした。`IMPS-1629` に代わって `IMPS-2072` が形を持つと書いた |
| 中 F-3 `IMPS-1521` の側 | `IMPS-1521`・`IMPS-1523` に ⭐ の 1 文ずつを足し、`IMPS-2072` を指した |
| 軽い F-4 2 つの文の前提・⭐ の決めごと | 1 文目を「次の 2 つの文を当てる間」の文にした。⭐ の注は理由の文に書き直した |
| 軽い F-5 途中の扱い | 「寄せたラベル」を全部（印・担当と進捗のラベル・マーカー・名前）と定め、`IMPS-2039` で右端を名前の右端とした。印を描かない間は印の箱が無いので箱に入らない。担当と進捗のラベルだけを寄せている間の隙間は箱に含めない。箱の中の分け方を書いた |
| 軽い F-6 0.③-4 の終了の側 | 8 節の台帳の行に足した |
| 軽い F-7 語 | 「寄せの位置」→「左端寄せの位置」、「担当の幅」→「担当と進捗の幅」 |
| 軽い F-8 Gherkin | 1 日の幅・[実績を表示]・終了の日を Given に足し、担当ラベルの押下とダブルクリック・ピン止めの帯・隠した間の当たり・依存線の道具・ポインター・下の予定の端より先に応える場面を足した |

## 11. PR 106 の確かめ 2 回目（Reviewer、2026-12-13 15:48Z に調整役が伝えた）への対応

| 指摘 | 対応 |
| --- | --- |
| 重い 2 回目の指摘 1 寄せていないマーカーと名前の操作が変わる | `IMPS-2034` で「寄せたラベル」を実際に寄せた部分（印と、2 つの文で寄せた部分）に絞り、全部は「寄せたラベルの組」と呼び分けた。`IMPS-2072` の箱は寄せた部分だけで、寄せていないマーカーと名前は `IMPS-1521`・`PE-8`・`PE-10` のままと書いた。`IMPS-2039`・`IMPS-2043`・`IMPS-2035` の注は「寄せたラベルの組」で書いた |
| 中 2 回目の指摘 2 手前の物 | 表 T-020 で `ZO-5` より手前の掴み代（`ZO-9` のコメントボックス、`ZO-10` のスロープハンドルとハイライトボックスの掴み点）をまとめて先に応えさせ、奥の `ZO-8`（ハイライトボックスの枠・基準日線）の上では寄せたラベルが応えると書き分けた |
| 軽い 2 回目の指摘 3 `IMPS-1520` の側 | `IMPS-1520` に ⭐ の 1 文を足し、`IMPS-2072` を指した |
| 軽い 2 回目の指摘 4 場面の Then | 引く場面から「選ぶ」の行を外した（本文は引いたときに選ぶかを決めない） |
| 軽い 2 回目の指摘 5 箱の縦 | 印は三角の外接矩形、字は字の大きさ f の行の箱、マーカーは `S-284` を足した箱、隙間の縦は並んだ 2 つのうち高いほうの縦の範囲と書いた |

