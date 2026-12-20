# CR-895 —— 担当リストの表は 1 つであり、固定の区画は 1 つの表の部分である

> 状態: ⭐ **仕様を当てた（コードは PR 100 の中にある）**。 —— 2026-12-13、Projects の Designer のスレッド「担当リストの表の数の食い違いを解く」（枝 `claude/project-thread-ylw65k`、develop `73e9609b` から）。
> きっかけ: PR 100（`CR-892` 第 1 波）は表のウィンドウの表を区画ごとに描き（`IMPS-2060`）、担当リストのウィンドウに `table` の要素が 4 つ立つ。試験 `t-683` の「IMPS-280: the Resource List window holds one table」が `table` の要素を数えて赤になった（GT-2 #93、資料 `cr-892-wave1/ledger-proposals.md` の「追記（685220f6）」）。
> 新しい ID: 無い（要求・表・行・場面を足さない）。CR の番号は、2026-12-13 15:33Z に開いている PR と、リモートの枝 `claude/*` の 94 本の `change-request/` を引いて、`CR-894` まで使われていたので `CR-895`。⛔ 当てる直前に測り直すこと（規則 02 の 2.5）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「担当者名簿」「担当リスト」「表を 1 つ」「基本構成」で引いた）

| 裁定 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-1800` | 担当者一覧も、ほかの表と基本構成を合わせる | `IMPS-279`。本 CR は変えない |
| `JDG-1809` | 担当者名簿を表 T-335 の窓にし、表を列（選択・担当者名・担当タスク数・担当タスク）にする。タスクを見出しの無いセルで横に並べる形は退く | `IMPS-280` の出どころ（`CR-722` の E-06「ウィンドウには表を 1 つ置き、表の列は 表 T-371 に従うこと」）。本 CR は意図を書き出しただけで、変えない |
| `JDG-4667` | 表のウィンドウは見えている行だけを作るやり方に変える | `IMPS-2060` の出どころ（`CR-892`）。本 CR は変えない |
| `JDG-2071` | 仕様書が正 | 食い違いは仕様の側で解く（本 CR） |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-003`（ぬるサク）。`IMPS-2060` の区画で表のウィンドウを速くしたまま、`IMPS-280` との食い違いを解く。食い違いが残ると、`t-683` の赤が GT-2 を止め、`CR-892` 第 1 波が develop に入らない。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（EARS・文の決まり・重複・食い違い）と **R6**（Gherkin）。

- 出たこと（食い違い）: `IMPS-280`「担当リストのウィンドウに表を 1 つ置く」と `IMPS-2060`「見出し行と固定する列を、固定の区画に分けて描く」。`IMPS-280` の意図を `CR-722` と `JDG-1809` までたどると、`IMPS-280` は描き方ではなく作成者に見える表の数を定めている —— `IMPS-279` で検索ウィンドウの見せ方に従う担当リストが、検索ウィンドウの 2 つの表（タスクの表とコメントボックスの表、`SV-1` の `IC-118`・`IC-119`）を引き継がないための行である。⇒ `IMPS-280` を「作成者が見て使う表は 1 つ、区画は 1 つの表の部分」と書き直し、`IMPS-2060` に「区画は 1 つの表の部分」と、1 つの表に見えるための並び（見出し行と行の高さと縦の位置、列の幅と横の位置）を足した。
- 出たこと（穴）: `IMPS-2060` は区画に分けることだけを書き、区画のあいだで行と列がそろうことを書いていなかった。1 つの `table` の要素なら閲覧環境が黙ってそろえていた並びである。区画に分けた描き方では、そろうことを仕様が書かないと、試験が確かめる相手が無い。
- 出たこと（穴）: `IMPS-2060` は区画を 3 つ（見出し行・固定する列・残り）と書き、固定する列の見出し（角）がどれにも名指されていなかった。角を見出し行の区画に数えると、横の送りで角も動き、`RO-7` に合わない。⇒ 区画を 4 つ（角・見出し行・固定する列・残り）と名指し、横の送りで角を動かさないと書いた。
- 出たこと（重複）: 「区画は表の数に数えない」を 1 か所だけに書く —— 定めの持ち主は `IMPS-280`（表の数）で、`IMPS-2060` は ⭐ の注で指すだけにした。`FR-099` の RATIONALE には書かない。
- 出たこと（EARS と文の決まり）: 足した文は主語 `GRS` と動詞を持ち、代名詞を使わない。否定（「切り替えないこと」）は範囲（担当リストのウィンドウで、出す表を）を書いた。
- 出たこと（外に出る名）: 画面の語・`GRS JSON`・`Agent API`・MCP の名は作らず、変えない。「区画」「表の数」は仕様の中の語で、画面に出ない。⇒ オーナーの裁定は要らない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **区画を `table` 以外で描く案を退け、`IMPS-280` を読み直した。** 理由: (a) `IMPS-280` の意図は作成者に見える表の数である（上の ②）。(b) 区画は 3 つの表のウィンドウ（検索・遅延診断レポート・担当リスト）が同じ描き方を使い、担当リストだけ要素を変えると描き方が 2 つになる。(c) 支援技術の読み上げは対象外（表 T-004 の `LM-2`）で、`table` の要素の数が作成者に見える違いを生まない。
2. ⭐ **区画のあいだの並びの定めを、担当リストだけでなく 3 つの表のウィンドウ（`IMPS-2060`）に置いた。** 区画は 3 つのウィンドウが共に使い、並びが崩れたときの見え方も同じだからである。PR 100 のコードは既に行の高さを区画のあいだでそろえている（`search-panel-drawing.ts` の「a row is two lines, one per pane; once read, both take the taller one's height」）。
3. ⭐ **固定する列の見出しを「角の区画」と名付けた。** 仕様の中の語で、画面に出ない。PR 100 のコードの `corner` に当たる。
---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 表の数を作成者に見える表の数として書き直す | 表 T-390 の `IMPS-280`、`FR-099` の RATIONALE に 1 行 | `docs/spec/spec-ch4-04.md` |
| 2 | 区画を 4 つと名指す・区画は 1 つの表の部分・行の集まりと並びは表に 1 つ・見出し行と行と列の並びをそろえる・横の送りで角を動かさない | 表 T-744 の `IMPS-2060`、`NFR-014` の RATIONALE に 1 行 | `docs/spec/spec-ch4-17.md` |
| 3 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

外から見える動き（選択 `RQ-3`・並べ替え `SV-8`・固定 `RO-7`・見出し `SV-6`）は変えない。本 CR が足すのは、区画に分けた描き方が 1 つの表と同じに見えることの定めだけである。

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

```
check.sh（当てる前、develop 73e9609b）: tables=403 figures=30 rows=3630 uids=235、赤 58 だけ（3.4 の環境の赤）

induced.py（FR-099 T-390 T-370 T-371 T-744 NFR-014 NFR-015 FR-151 FR-134 T-330 T-346 SV-1 SV-6 RO-7 RW-10）:
  種 15 / 15、辺 30、閉路 2
    大きさ 4 : FR-099 FR-151 RO-7 SV-6
    大きさ 2 : FR-134 RW-10
  → 本 CR が書いたのは FR-099（表 T-390 の IMPS-280 と RATIONALE）と NFR-014（表 T-744 の IMPS-2060 と RATIONALE）で、
    それぞれ 1 度の走査で書いた。FR-151・RO-7・SV-6・FR-134・RW-10 は読んだだけで変えていない

induced.py（当てた後、同じ種）: 種 15 / 15、辺 33、閉路 2
    大きさ 5 : FR-099 FR-151 RO-7 SV-1 SV-6
    大きさ 2 : FR-134 RW-10
  → IMPS-280 が SV-1 を指したので、SV-1 が FR-099 と FR-151 の作法の閉路に入った（値の行が規則の持ち主を指す形）。
    閉路の中で本 CR が書いたのは FR-099 だけで、1 度の走査で書いた

impact.py（深さ 2）:
  表 T-390 —— 要求 1 件（FR-099）、2 次 9 件（FR-008 FR-031 FR-032 FR-016 FR-151 FR-088 FR-076 FR-036 NFR-014）
  表 T-744 —— 要求 2 件（NFR-015 NFR-016）、2 次 1 件（NFR-014）
  （IMPS- の行は行 ID として数えられないので、表で測った）
外部契約（GRS JSON・Agent API・MCP）: 変わらない
画面の語: 変わらない
裁定との突き合わせ: 届いた行を rulings.md で引いた —— JDG-1809（表を列にする）と JDG-4667（見えている行だけを作る）。本 CR はどちらも変えない
```

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| `IMPS-280` の「`GRS` は、担当リストのウィンドウに表を 1 つ置くこと。」 | 出す表を、表 T-371 の列を持つ 1 つの表とする。出す表を切り替えない。表の数は作成者が見て使う表の数で、`IMPS-2060` の区画は数えない |
| `IMPS-2060` の「固定の区画（見出し行の区画・固定する列の区画・残りの区画）」 | 区画は 4 つ —— 角の区画（固定する列の見出し）・見出し行の区画（残りの列の見出し）・固定する列の区画・残りの区画。区画は 1 つの表の部分。行の集まりと並びは表に 1 つ。見出し行は角と見出し行の区画で、同じ行は固定する列と残りの区画で、同じ高さと縦の位置。同じ列は見出しと行で同じ幅と横の位置。横に送っても角は動かない |

## 4. 数（予測 → 実測）

| 数 | 予測 | 当てる前（develop `73e9609b`） | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 403 | 403 | 当たり |
| rows | 変わらない（`IMPS-` は数えない） | 3630 | 3630 | 当たり |
| uids | 変わらない | 235 | 235 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |

## 5. 試験（`t-683` の確かめ方を、弱めずに新しい読みへ移す）

今の `t-683` は `[data-role="Resource List"] table` の数が 1 であることを確かめる。新しい読みでは `table` の要素の数は表の数ではないので、この 1 行は偽の赤を出す。⛔ 1 行を消して緑にしない。次の 3 つの場面で置き換える —— 確かめる中身は「作成者が見る表は 1 つで、表 T-371 の列を持ち、区画に分けても 1 つの表に見える」で、前より強い（列の数と順、行の重複、区画のあいだの並び、横の送りまで見る）。

文書は今の `t-683` の `DOCUMENT` をそのまま使う（タスクグループ「Row A」「Row B」、タスク「Key」「Drag」、担当「Anna」）。担当リストの行は「Anna」と（担当なし）の 2 行（`RO-5`）で、どちらも作られる。横にはみ出させるのは文書ではなく窓の幅である —— 列の幅は既定の値（`RO-9`）で決まり、名前を長くしても列は広がらない（`SV-17` で省略記号で切る）。

```gherkin
Scenario: IMPS-280 the Resource List window shows one table with the columns of table T-371
  Given the document of t-683 with the resource "Anna"
  When the author presses IC-62
  Then the Resource List window shows exactly one table
  And the title bar of the Resource List holds neither IC-118 nor IC-119
  And the heading cells of the corner region and the heading region, read left to right, are the headings of RQ-1, RQ-3, RQ-2, RQ-4 and RQ-5, each once
  And the corner region holds the headings of RQ-1, RQ-3 and RQ-2 (RO-7)
  And each drawn row appears once in the fixed-column region and once in the rest region

Scenario: IMPS-2060 the heading row and each row stand level across the regions
  Given the Resource List window of the scenario above
  When the rows are drawn
  Then the heading row has the same top and the same height in the corner region and in the heading region
  And each drawn row has the same top and the same height in the fixed-column region and in the rest region

Scenario: IMPS-2060 a sideways scroll moves the heading region and the rest region and keeps every column aligned
  Given the Resource List window of the scenario above
  And the author has made the Resource List window narrower than the total width of its columns
  When the author scrolls the list sideways to its right end
  Then the rest region has moved to the left
  And the heading region has moved to the left by the same amount
  And the corner region and the fixed-column region have not moved
  And for each column, the heading cell and the cells of the drawn rows have the same left and the same width
```

⭐ 試験の手がかり（PR 100 の印。仕様ではない）: 「exactly one table」は表の箱 `[data-table-box]` の数を 1 と数える。区画は `[data-table-pane]` で、角の区画が `corner`、見出し行の区画が `headingRest`、固定する列の区画が `fixedRows`、残りの区画が `restRows`。作った行は `tr[data-row-at]`。
⭐ 3 つ目の場面の「Then the rest region has moved to the left」は前提の確かめである（`expect(..., 'premise: ...')` の形）。窓が横にはみ出していなければ送っても何も動かず、後の比べが送る前の並びしか見ないので、この行で落とす。窓を狭くする手は、窓の縁を引く（表 T-335）。
⭐ 2 つ目と 3 つ目の場面は 3 つの表のウィンドウに当たる。担当リストで確かめれば `t-683` の持ち場に収まり、検索ウィンドウと遅延診断レポートでも確かめるかは Implementer が決める。

## 6. 検査の赤

当てた後の `check.sh` の赤は `58` だけ（基準のブラウザ `msedge` がクラウドに無い。CLAUDE.md の 3.4）。当てる前と同じで、本 CR が増やした赤は無い。基準線の変更も要らない（`IMPS-` の行を足していない）。

## 7. 再現の手順

```bash
python .claude/skills/spec-graph-check/induced.py FR-099 T-390 T-370 T-371 T-744 NFR-014 NFR-015 FR-151 FR-134 T-330 T-346 SV-1 SV-6 RO-7 RW-10
python .claude/skills/spec-graph-check/impact.py T-390 T-744
bash .claude/skills/spec-graph-check/check.sh
```

## 8. 残すもの（本 CR の外）

- 試験: `t-683` の `IMPS-280` の試験を 5 節の場面に置き換えるのは PR 100 の Implementer（`tests/system/t-683-the-help-and-the-windows-on-the-shipped-build.test.ts`）。本 CR は試験を書かない。
- コード: PR 100 の区画は、行の高さを区画のあいだでそろえている。列の幅と横の位置がそろうかは、5 節の 3 つ目の場面で確かめる。
- 台帳: 文案は PR の本文に添える。書くのは Integrator。

## 9. PR 107 の確かめ（資料 `pr107-reviewer/pr107-reviewer-findings.md`、2026-12-13）への対応

| 指摘 | 対応 |
| --- | --- |
| P-1（中）角の区画が 3 つの区画のどれにも名指されない・見出し行の高さをそろえる文が無い | `IMPS-2060` の区画を 4 つ（角・見出し行・固定する列・残り）と名指し、横の送りで角を動かさない文と、見出し行を角と見出し行の区画で同じ高さと縦の位置に描く文を足した。列をそろえる文の「見出しを描く区画」に角を入れた |
| P-2（中）3 つ目の場面が横に送れることを確かめていない | Given に「窓を列の幅の合計より狭くした」を足し、Then の頭に前提の行（残りの区画が左へ動いた）と、見出し行の区画が同じ量だけ動き、角と固定する列の区画が動かないことを足した |
| P-3（軽）「区画は表の数に数えない」が 3 か所 | `FR-099` の RATIONALE の 2 行目を消し、`IMPS-2060` の ⭐ は `IMPS-280` を指すだけにした。`IMPS-280` の「表の数は作成者が見て使う表の数」は ⭐ の注をやめて本文の定めにした |
| P-4（軽）場面の語と前提 | 「table box」を仕様の語「one table」に替え、表の箱は ⭐ の手がかりに移した。「each listed row」を「each drawn row」にした（`IMPS-2059`）。文書は今の `t-683` の `DOCUMENT` を使うと書いた |
