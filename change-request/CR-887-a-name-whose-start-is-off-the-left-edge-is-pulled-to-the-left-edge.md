# CR-887 —— 拡大して開始が左の外に出たタスクの名前を、`Task Group Lanes` の左端に寄せる

> 状態: ⭐ **仕様を当てた（コードはまだ）。表示の細部 5 つはオーナーが BGQA61 で全部「a」と答えた（2026-12-13 05:05Z）。問 2〜5 は本 CR の行のまま、問 1 の印は `CR-888` が足した**。 —— 2026-12-13、Projects の Designer のスレッド「拡大で消えるタスク名を左端に出す仕様を書く」（枝 `claude/project-thread-kqprnt`、develop `5feda695` から）。
> 当てる方針: オーナーの裁定 BGQA57 の問 3「a」（`DFC-3397` を β に入れる）と、`JDG-3006`・`JDG-3078`・`JDG-3079`・`JDG-3080`。
> 答え待ち: 表示の細部 5 つを GQA（`docs/development-records/owner-qa/goodrelax-qa-b<番号>-zoom-name-left-edge.md`、番号は調整役が配る）で問う。問 2〜5 は推奨の案 a で仕様に書いた。問 1（寄せた名前の印）は設定値の行と描く物が要るので、答えを受けてから別の CR で足す。答えが a でない問は、本 CR の行を新しい CR で書き直す。
> 新しい ID: `IMPS-2034`〜`IMPS-2042` だけ。2026-12-13 に develop `5feda695` とリモートの枝 `claude/*` 73 本で `git grep -E 'IMPS-20(3[4-9]|4[0-2])' -- docs/spec change-request` した —— 仕様で使う所は無く、`docs/spec` の `IMPS-` は `IMPS-2033` までだった（`CR-848` の頭書きが「使ってよい帯は `IMPS-2040` 以降。使わなかった」と書くだけ）。CR の番号は、2026-12-13 04:25Z に開いている PR #82〜#90 と枝を `git grep -E 'CR-88[5-9]'` で引き、#84 が `CR-884`、#88 と #89 が `CR-885` を使うので、#89 の振り直しに `CR-886` を残して `CR-887`（最初は `CR-885` と振り、調整役の知らせで振り直した）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「DFC-3397」「左端」「LF-19」で引いた）

| 裁定 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| BGQA57 の問 3「a」 | `DFC-3397` を β に入れる | 本 CR が当てる |
| `JDG-3006` | 両端が外に出て名前の見えないタスクは、キャンバスの左端の近くに名前を出す。担当・進捗・マーカーも表示の設定に従ってそこから出す。細部は別に協議する | `IMPS-2034`・`IMPS-2035` |
| `JDG-3078` | 開始が左の外で名前が見えていなければ、終了がどこでも寄せる | `IMPS-2034` の条件 |
| `JDG-3079` | 長さのある 4 つの形（`SH-1`〜`SH-4`）。矢印と端点スパンは 1 段目のまま寄せる。マイルストーンは寄せない | `IMPS-2034`・`IMPS-2042` |
| `JDG-3080` | 書き出す絵（`IO-3`・`IO-4`・`IO-6`）も絵の左端に寄せる | `IMPS-2041` |
| `JDG-1831` | 時間軸の見出しを左端に寄せたとき、次のラベルに届く間は描かない。押し出して切らない | `IMPS-2039`（問 5 の推奨の根拠） |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-001`（1 つのタスクグループに複数のタスクを置いて俯瞰できる）と `GL-002`（全体日程を 1 画面で見られる）。`FR-109` の親である。横に拡大すると、開始が左の外に出た形の名前が形と一緒に消え、どのタスクの棒か読めなくなる（develop `fbfc46c4` の見本で 69 個のラベルのうち 7 個が左の外。`/mnt/project-files/dfc-3397-zoom-name/repro.cjs`）。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・仕様の重複・食い違い）。
出たこと（食い違い）: `IMPS-1727`（右に出したラベルが干渉しても表 T-273 でずらさない）と寄せは食い違わない —— 寄せは「入る」ときと線だけの形にだけ当たり、右に出したラベル（`LP-2`・`LP-4`）は寄せない。右に出した名前は形の右端の右に在るので、形が見えている間は見えている。
出たこと（食い違い）: 段割当（`IMPS-1686`・表 T-038 の `OC-1`）は寄せる前の位置で数える（`IMPS-2038`）。そのため、寄せた名前は同じ段の次のタスクに掛かりうる。掛かる間の扱いを `IMPS-2039` に書いた。
出たこと（重複）: 寄せの規則は表 T-444 の行だけが持ち、`FR-109` の RATIONALE と表 T-273 の注は行を指すだけにした。
出たこと（文の決まり）: 足した文は主語（`GRS`）と動詞を持ち、代名詞を使わない。
出たこと（外に出る名）: 画面の語・`GRS JSON`・`Agent API`・MCP の名は作らず、変えない。「寄せの左端」「寄せの幅」は仕様の中だけの語である。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **寄せは、開始を置き換えて表 T-273 をそのまま当てる形で書いた（`IMPS-2035`）。** 置き換えた開始は、元の開始が寄せの左端に寄せの幅を足した位置に来た瞬間に元の開始と等しいので、スクロールでラベルが跳ばない。マーカーと名前の間・担当と進捗のラベルと形の間の隙間は今の設定（`S-584`・`S-32`・`S-31`・`S-302`）のままで、新しい設定値は要らない。
2. ⭐ **寄せは段割当に数えない（`IMPS-2038`）。** 寄せは見えている範囲で決まるので、数えると横にスクロールするだけで段が組み替わる。レイアウトは純粋な関数のまま（`UD-3`）にでき、寄せは描く側で見えている範囲を受けて当てられる。
3. ⭐ **右に出した名前（`LP-2`・`LP-4`）は寄せない。** 形が見えている間、右に出した名前は形の右に見えている（`JDG-3078` の「名前が見えていない」に当たらない）。
4. ⭐ **「入る」と寄せの条件は、表 T-272 の基準（実績を表示していれば実績）で測る。** 予定の開始が見えていても、基準の実績の開始が左の外なら寄せる。名前は基準に付くからである。
5. ⭐ **`JDG-3006` の「期間の表示」は、仕様に名前で引ける別のラベルが無い**（`docs/spec` を「期間ラベル」「期間を表示」で引いて、時間軸の行の 1 件だけ）ので、担当と進捗のラベル・マーカー・名前の 3 つを寄せる。期間のラベルが要るなら別の CR である。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 寄せる条件・置き方・「入る」の数え方・寄せをやめるとき・段割当・掛かるとき・ピン止めした帯・書き出す絵・マイルストーン | 表 T-444 の `IMPS-2034`〜`IMPS-2042`（新） | `docs/spec/spec-ch4-09.md` |
| 2 | 寄せる理由と、段割当に数えない理由 | `FR-109` の RATIONALE（段落の終わりに 2 行） | `docs/spec/spec-ch4-09.md` |
| 3 | 表 T-273 から寄せの行を指す | 表 T-273 の注（段落の終わりに 1 行） | `docs/spec/spec-ch4-09.md` |
| 4 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

```
誘導部分グラフ（T-273 LP-1 LP-2 LP-3 LP-4 LP-5 LP-6 FR-109 T-444 T-272 IX-12 IO-3 IO-4 IO-6 FR-098 OC-1 ST-3 LF-19）:
  種 18 / 18、種の間の辺 11、閉路 0
  → 1 つずつ書いてよい。本 CR が書いたのは FR-109（RATIONALE）・T-444（行を足す）・T-273（注）の 3 つで、ほかは読んだだけで変えていない
impact.py（深さ 2）: T-273 は要求 11 件 / 2 次 55 件。足した行は T-273 の行の文を変えないので、指している要求は偽にならない
外部契約（GRS JSON・Agent API・MCP）: 変わらない
画面の語: 変わらない
```

## 3. 消すもの（旧 → 新）

無い。行を足すだけである。

## 4. 数（予測 → 実測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数を、当てる前（develop `5feda695`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| rows | ＋9 | 3617 | 3617 | 外れ —— 検査は表 T-444 を「行 ID なし」の表として数える（`impact.py T-444` が「71 行（行 ID なし）」と答える）。`IMPS-` の行は rows に入らない。数え落としではない |
| uids | 変わらない | 232 | 232 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |

## 5. 試験（Implementer が足す場面）

```gherkin
Feature: The name of a bar whose start is left of the lanes is pulled to the left edge

  Scenario: the name of a bar whose start is left of the lanes shows at the left edge
    Given a rectangle task "開発フェーズ" from 2026-11-20 to 2026-12-20
    And the view is zoomed so the left edge of the Task Group Lanes is 2026-11-28
    When the schedule is drawn
    Then the name label's left edge is at or right of the Task Group Lanes left edge
    And the name label is on the same row as the bar

  Scenario: the pull does not jump while scrolling
    Given the same task and zoom
    When the view scrolls left one pixel at a time until the bar's start is visible
    Then the name label's left edge never moves by more than one pixel between two frames

  Scenario: the pull does not change the rows
    Given a task group with three tasks on two rows
    When the view scrolls right so the first task's start leaves the left edge
    Then every task keeps its row

  Scenario: a pulled name that reaches the next task in the row is not drawn
    Given a task "開発フェーズ" whose start is left of the lanes and whose end is 5 px right of the left edge
    And a task "結合試験" on the same row starting 12 px right of the left edge
    When the schedule is drawn
    Then the label of "開発フェーズ" is not drawn
    And the label of "結合試験" is drawn

  Scenario: a milestone is not pulled
    Given a milestone left of the lanes
    When the schedule is drawn
    Then the milestone's label is not drawn inside the Task Group Lanes

  Scenario: an exported picture pulls the name to its own left edge
    Given the fixed export period starts on 2026-11-28
    And a rectangle task from 2026-11-20 to 2026-12-20
    When the picture is exported as PNG
    Then the name label is drawn at the picture's Task Group Lanes left edge
```

⭐ 場面の番号（`SCN-`）は、`docs/spec/08-10-test.md` を触れる波で振る（本 CR の持ち場の外）。

## 6. 検査の赤と、統合役に頼む基準線

当てる前は `58` だけ（クラウドに `msedge` が無い）。
当てた後は `58` と `97`。`97` は below-unbuilt が 387 → 396 で、増えた 9 は本 CR が足した `IMPS-2034`〜`IMPS-2042`（コードと試験がまだ無い）。Integrator に、本 CR を develop に入れるときに基準線を 396 へ上げるよう頼む。コードの波が入れば 387 へ戻る。
`npm run gen` は接頭辞の名簿 `docs/spec/_assets/tbl-row-id-prefixes.md` の `IMPS` の数を書き直した。部品図を描く段（drawio-uml の `draw.py`）はクラウドに無いので止まった（部品図は本 CR で動かない）。

## 7. 再現の手順

```bash
python .claude/skills/spec-graph-check/induced.py T-273 LP-1 LP-2 LP-3 LP-4 LP-5 LP-6 FR-109 T-444 T-272 IX-12 IO-3 IO-4 IO-6 FR-098 OC-1 ST-3 LF-19
python .claude/skills/spec-graph-check/impact.py T-273 FR-109 T-444
bash .claude/skills/spec-graph-check/check.sh
```

## 8. 残すもの（本 CR の外）

- コード: `src/entity/layout-engine/schedule-layout/label-placement.ts` の `labelLayoutOf` は文書の座標だけで名前の位置を決め、見えている範囲の左端を受け取らない。レイアウトは純粋（`UD-3`）なので、Implementer は寄せを描く側（`Task Group Lanes` の左端と書き出す絵の左端を知る所）で当てる。段割当は今の位置のまま（`IMPS-2038`）。
- 寄せた名前の印（GQA の問 1）。答えを受けて、設定値の行（印の大きさ）と描く物を新しい CR で足す。
- `SCN-` の番号と `08-10-test.md` の場面（5 節）。
- 台帳: `DFC-3397` の状態を「仕様待ち」から「仕様済み・コード待ち」へ。書くのは Integrator。
