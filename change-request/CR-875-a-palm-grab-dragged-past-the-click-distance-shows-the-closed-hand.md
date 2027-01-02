# CR-875 —— てのひらの掴み代を `S-208` を超えて引いたら、離すまで握った手（`PK-19`）にする

> 状態: ⭐ **仕様とコードと試験を当てた** —— 2026-12-06、Projects の Designer＋Implementer のスレッド「タスクを引いている間グーにする」（枝 `claude/project-thread-yo0tm1`、起点 develop `948796eb`）。
> 当てる裁定: `JDG-4528`（BGQA30 の問 1 の答え **a**、持ち主 2026-12-06）。原因の調べは study 86（PR 23、`studies/86-bug-rootcause-drag-cursor/README.md`）の 4 節・5 節の C3。
> ⭐ **名は BGQA32 の問 2 の a（`JDG-4546`）で決まった**（持ち主 2026-12-06）: `PK-19` は 日本語「握った手」、英語「Closed Hand」。表 T-269 の名と形の欄は、その裁定のとおりである（`JDG-4546` の「仕様の名は変えない」にも合う）。`PK-19` の名は画面にも `GRS JSON` にも出ない。
> 新しい ID: `PK-19`（表 T-269）、`IMPS-2023`（表 T-441）、`SCN-98`（8.1 節の `UC-003` の Feature）。2026-12-06 に develop `948796eb` と、開いているすべての枝（`git fetch origin '+refs/heads/*:refs/remotes/origin/*'` の後、`git grep -ohE "IMPS-[0-9]+" <枝> -- docs/spec change-request`、SCN も同じ形）で測った: IMPS の最大は `IMPS-2021`（develop と PR 27〜34 の枝）、SCN の最大は `SCN-97`（`claude/project-thread-2vv3ya` と `claude/project-thread-8pe50a`）、`PK` の最大は `PK-18`（develop）。CR の番号は BOSS が `CR-875` を渡した。
> ⚠️ 2026-12-06 の直し（PR 35 の Verifier の指摘 1）: 初めは `IMPS-2022` を振ったが、develop に入った `CR-870`（commit `74a97848`）が同じ番号を表 T-646 の行に使っていた。develop `efc28001` と開いている 9 枝を測り直し（`git grep -ohE "IMPS-[0-9]+" origin/<枝> -- docs/spec change-request | sort -t- -k2 -n | tail -1`）、最大が `IMPS-2022`（develop と PR 32）だったので、BOSS が渡した `IMPS-2023` に付け替えた。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「IMPS-1628」「IMPS-1270」「IMPS-1258」「PK-8」「握った手」「てのひら」「IN-2」「DFC-3854」で引いた）

| 裁定・記録 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-4528`（BGQA30 の問 1 の a） | 掴み代の形が `PK-8` の所から `S-208` を超えて引いたら、離すまで `PK-19`（握った手）にする。押しただけは `PK-8` のまま | 本 CR が当てる |
| `JDG-4529`（BGQA30 の問 2 の a） | 画面のカーソルを読む試験はクラウドの CI（Linux）で回し、Windows は版の前に 1 回 | 生かす —— 本 CR は画面のカーソルを読む試験を持たない（`pr-checks.yml` の Xvfb の段が先に要る）。5 節 |
| `JDG-4546`（BGQA32 の問 2 の a） | 指・てのひら・握った手／Pointing Hand・Open Hand・Closed Hand（表 T-269 の `PK-7`・`PK-8`・`PK-19`）。仕様の名は変えない | 合う —— 本 CR の `PK-19` の名「握った手」と形の欄がその着地先の 1 つ |
| `JDG-522` | `Ctrl` ドラッグで写している間は `PK-16`（`copy`） | 変えない —— 写しの押下は押した時に `PK-16` で、`PK-8` ではないので、`IMPS-2023` は当たらない |

`rulings.md` に `IMPS-1628`・`IMPS-1270`・`IMPS-1258` を名指す裁定は無い（`grep -c "IMPS-1628\|IMPS-1270\|IMPS-1258" docs/development-records/rulings.md` で 0）。

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`CH-4`（説明を読まずに操作できる）と `GL-008`（描いた形を直接掴んで動かす）。タスクの本体を引いている間もてのひらのままだと、掴んで運んでいるのか、まだ押しただけなのかが形から分からない。同じ画面の `Ctrl` のパンは握った手で、タスクの本体だけが揃っていなかった（study 86 の 4 節）。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1**（要求品質）と **NDD**（名前を最初に決める・NEIM）。
出たこと（NDD）: 握った手は仕様に行 ID が無く、`IN-2` の散文だけが持ち、コードは文字 `'grabbing'` を直に返していた（`pointer-shape.ts` の `pointerShapeUnder`）。⇒ 表 T-269 に `PK-19` を足し、コードは `pointerImageOf('PK-19')` で引く。ほかの形と同じく、行から形を引く。
出たこと（R1、一貫性）: `IMPS-1628` と `IMPS-1270` は「押している間は押した時の形を保つ」と言う。新しい `IMPS-2023` はその例外なので、`IMPS-2023` の文に「`S-208` を超えるまでは `IMPS-1628` のとおり」を書き、`IMPS-1270` に `IMPS-2023` への 1 文を足した。`IMPS-1628` の文は変えない（4 つの試験が逐語で引く）。
出たこと（R1、検証可能性）: 「引いたら」の境目は `S-208` と、測り方（横か縦のどちらかで超える）は `IMPS-1657` と同じにした —— 押して離すか引くかを分ける所と、形が変わる所が同じ点になる。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **押したまま押した点のそばへ戻しても、握った手のまま保つ。** 裁定の「離すまで」の読み。戻したら てのひらへ返す形は、引いている最中に形が行き来するので採らなかった。
2. ⭐ **超えたかの測り方は `IMPS-1657`（横か縦のどちらかで `S-208` を超える）と同じにする。** コードは翻訳器の `hasDraggedPastThreshold` を公開して 1 本で読む（表 T-064 の `PI-18` に名を足した。`CR-581` の 6 節の形）。
3. ⭐ **`PK-8` の掴み代の 3 つ（タスクの本体 `GA-9`・線だけの形の本体 `GA-14`・コメントボックスの本体と引出し線 `IMPS-1632`）すべてに当てる。** BGQA30 の問 1 の表のとおり。コードは「押した時の形が `PK-8` か」で決めるので、3 つとも同じ道を通る。
4. ⭐ **タスクグループパネルの行のつまみ（`task-group-panel-drawing.ts` が `'grabbing'` を直に書く所）は本 CR で直さない。** 表 T-269 の掴み代ではなく、別の描き手が持つ。`PK-19` の行から引くよう直すのは、名前の直し（study 86 の R3）か BGQA32 の後の仕事に回す。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 握った手の行を足す（閲覧環境の `grabbing`、環境のまま） | 表 T-269 の `PK-19` | `docs/spec/spec-ch4-09.md` |
| 2 | `PK-8` の掴み代を押して `S-208` を超えて動かしたら、離すまで `PK-19` にする（EARS）。超えるまでは `IMPS-1628` のとおり `PK-8`、測り方は `IMPS-1657` | 表 T-441 の `IMPS-2023`（`IMPS-1628` の次の行） | 同 |
| 3 | `IMPS-2023` の理由を足す | `FR-106` の RATIONALE（`IMPS-1644` の行の後） | 同 |
| 4 | `IN-2` の「`Ctrl` 併用と中ボタンのパン中は握った手」を `PK-19` で名指す | 表 T-028 の `IN-2` | `docs/spec/spec-ch4-17.md` |
| 5 | `IMPS-1270` に「`PK-8` の掴み代を引き始めた後の形は `IMPS-2023` に従う」を足す | 表 T-028 の `IMPS-1270` | 同 |
| 6 | 直接操作の原則の覆う行に `PK-19` を足す（表 T-274 の結びの MUST NOT が、名の無い行を 表 T-269 に足すことを禁じる） | 表 T-274 の `PP-6` | `docs/spec/spec-ch1-3.md` |
| 7 | ユニット `pointer-shape.ts` の説明に「`PK-8` の掴み代を引き始めた後は `PK-19`」を添える | 表 T-075 の `UF-157` | `docs/spec/spec-ch5-01.md` |
| 8 | 翻訳器の `hasDraggedPastThreshold` を公開の名に足す | 表 T-064 の `PI-18` | `docs/spec/_source/published-entries.json`（`npm run gen` で `_assets/tbl-published-entries.md`・`docs/review/public-entry-index.md`） |
| 9 | 図 F-025 に `PK-19` の行を足す（環境の形なので、語だけの行） | 図 F-025 | `tools/probe/grab-figures.mjs` の `NATIVE` に 1 行足し、`node tools/probe/grab-figures.mjs` の出力から `fig-pointer-shapes.svg` だけを取った（ほかの 5 枚はクラウドの描画で差が出るので書き換えない） |
| 10 | 受け入れの場面 1 つ | 8.1 節の `UC-003` の Feature に `SCN-98` | `docs/spec/08-10-test.md` |

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

```
表 T-269 を指す要求       8 件: FR-135 FR-016 FR-104 FR-106 FR-051 FR-052 FR-151 FR-040
2 次                      39 件 —— 読むだけで足りる（行を足すだけで、既存の行の意味は変えない）
表 T-441 を指す要求       1 件: FR-106（2 次 6 件: FR-046 FR-016 FR-051 FR-052 FR-151 FR-040）
行 IN-2 を指す所          FR-106（2 か所）、5.3 の UF-157
表 T-274 を指す要求       1 件: FR-134（2 次 10 件）—— PP-6 の覆う行が 1 つ増えるだけ
誘導部分グラフの閉路      0（種 T-269 T-441 FR-106 FR-040 T-274 T-028 T-206、7 of 7 が解けた）
IMPS-1628 の文を逐語で引く試験  4 ファイル —— 文を変えないので、どれも直さない
外部契約（GRS JSON・Agent API・画面の語） 変わらない（PK の名は外に出ない）
```

## 3. 消すもの（旧 → 新）

| 消す文 | 置き場 | 後継 |
| --- | --- | --- |
| （無い。行と文を足すだけ） | | |

## 4. 数（予測 → 実測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数と、検査 12・13・14・27 の数を、当てる前（develop `948796eb`）と後で比べた。当てた後の赤は 58（クラウドに `msedge` が無い、既知）と 85（`grsApp`・`grsRelay` の版が動いていない —— 版の bump は統合役の仕事）の 2 つで、当てる前は 58 だけだった。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |
| rows | ＋1 か ＋2（`PK-19` と `IMPS-2023`） | 3556 | 3557 | 当たり（＋1。この数は行 ID の列を持つ表だけを数え、表 T-441 は「行 ID なし」と数えられるので `IMPS-2023` は入らない） |
| uids | 変わらない | 232 | 232 | 当たり |
| 検査 27 の `prefixes/rows walked: spec` | 行は ＋2（`PK-19`・`IMPS-2023`。SCN は登録簿が数えない） | 219/5451 | 219/5453 | 当たり |
| 検査 12 | 0 のまま | 0 | 0 | 当たり |
| 検査 13（助言） | 変わらない | 3 | 3 | 当たり |
| 検査 14（助言） | 変わらない | 105 | 105 | 当たり |

## 5. 継ぎ目（コード）と試験

| 置き場 | 直したこと |
| --- | --- |
| `src/framework/single-html-shell/pointer-shape.ts` | `PointerRow` に `PK-19`、`NATIVE_POINTER_BY_ROW` に `'PK-19': 'grabbing'` を足した。名のある定数 `PALM_POINTER`（`PK-8`）と `CLOSED_HAND_POINTER`（`PK-19`）を行から引く。`pointerShapeAt` は、押した時の形が `PALM_POINTER` で、`hasDraggedPastThreshold(押下, 今の点)` が真になったら、押下の記録の形を `CLOSED_HAND_POINTER` に替え、離すまで保つ。パンの押下（`PTD-1`）の文字 `'grabbing'` も `CLOSED_HAND_POINTER` に替えた |

足した試験（古いコードで赤、新しいコードで緑。古い `pointer-shape.ts` を develop から戻して走らせ、4 件が赤になるのを確かめた）:

- `tests/unit/in-2-pointer-shape.test.ts` の `FR-106 IMPS-2023: a palm grab dragged past S-208 shows the closed hand until the release` —— 本体（`GA-9`）を押して `S-208` まで（横と縦）はてのひら、`S-208` を 1 超えたら握った手（`Ctrl` のパンと同じ形）、押した点へ戻しても・何も無い所へ出ても握った手、離せばポインターの下の形、次の押下はまたてのひら、端の掴み代（`GA-2`）は超えても箱の矢印のまま。期待値は表 T-269 の `PK-19` の形の欄と 表 T-206 の `S-208` から読む。
- 同ファイルの `IMPS-1270` の場面 —— 「本体の押下は何も無い所へ引いても `grab` を保つ」を、「何も無い所の形にはならず、握った手になる」に改めた（仕様が変わったため。弱めていない）。
- `tests/contract/dfc-2951-…-shows-the-palm.test.ts` —— コメントボックスの本体（`IMPS-1632`）でも同じに動くこと。
- `tests/contract/cr-441-t-274-…` —— 表 T-274 の数の主張を 100/96/4 から 101/97/4 へ（`PK-19` を表 T-269 と `PP-6` に足したため）。

⚠️ 本 CR の試験は、ポインターの形として GRS が宿主へ渡す値を読む。**画面に本当に出ているカーソルは読まない。** 画面のカーソルを読む試験（study 86 の 5.1 の Gherkin、Xvfb と XFixes）は `JDG-4529` の仕事で、`pr-checks.yml` に段を足してから `tests/system/` に足す。`SCN-98` の e2e も、そのときに画面のカーソルで書く。

## 6. 台帳（統合役に頼む文）

| 台帳 | 行 |
| --- | --- |
| `rulings.md` | `JDG-4528` —— 状態を「指示 —— 後の CR が当てる」から「適用済 —— 仕様・コード・試験は `CR-875`（PR の commit）」へ。`JDG-4546` の着地先のうち、表 T-269 の `PK-19` は `CR-875` で適用済と書く |
| `defects.md` | study 86 の報告 1（タスクを引いても握った手にならない）を行にするなら、状態「直した（`CR-875`）、画面の確かめは `JDG-4529` の試験が入るまで実測待ち」で |
| 性能 | 押している間のポインターの形に比べを 1 つ足しただけ。測り直しは要らないと見るが、`perf-pending` に入れるかは統合役が決める |
| 版 | `dist/` の組み直しと版の bump は統合役（規則 10） |

## 7. 測り方の再現

```bash
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-269 T-441 IN-2 FR-106 T-274
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py T-269 T-441 FR-106 FR-040 T-274 T-028 T-206
grep -rn "押している間、\`GRS\` は、掴んだときの形を保つこと。" tests
npx vitest run tests/unit/in-2-pointer-shape.test.ts tests/contract/dfc-2951-a-placed-comment-box-sticks-out-takes-text-and-shows-the-palm.test.ts
```
