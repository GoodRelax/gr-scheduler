# CR-928 —— 状態の動きの全部の領域を、表を引く 1 つの関数で進める（`RVF-69`、ADR-002）

> 状態: ⭐ **仕様を当てた（コードは変えない）**。Reviewer の所見（H1・H2、M1〜M7、L1〜L7）を当てた（14 節）。 —— 2026-12-27、Projects の Designer のスレッド「状態の動きを表で動かす全体設計をする」（枝 `claude/project-thread-ai8tuk`、`integ/batch-4` の頭 `b3e30d29` から）。
> 設計の案: `/mnt/project-files/b-beta-plan/state-table-design.md`（段 1。BOSS-Coordinator が 2026-12-27 に見て、問 1・3・4 を推奨どおりに決めた）。診断: `/mnt/project-files/b-beta-plan/state-areas-diagnosis.md`。
> 新しい ID: 表 T-249 の行 `SF-12`〜`SF-18`。当てる直前（2026-12-27、木 `b3e30d29` と、GitHub の全部の枝の頭）に、`SF-12`〜`SF-19` をどの枝の `docs/`・`change-request/` も使っていないことを測った（13 節の命令）。CR の番号 `CR-928` も同じ時に測った（`CR-927` まで使われている）。
> 段 1 の案は CR を 3 本に分けると書いたが、1 本にまとめた。ファイルの流れの「問うか」は、原稿が既に `QN-5` に狭めていて仕様の直しが要らない（5.1 の違い 3）。画面の値の 5 つのファイルは、表 T-075 の行をファイルと同じコミットで足す（表 T-285 の `RA-3`）ので、本 CR は S0 が足す文を 5.3 節に置くだけになる。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の照らし合わせ（1 件 1 行）

| 裁定・指摘 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `RVF-69`（`docs/review/b14-whole-spec-review-2026-11-28.md`） | 手書きの遷移の分岐が、原稿の状態遷移表と同じ遷移をもう一度書いている | 本 CR を起こした。`SF-12` が 2 か所に書く道を閉じる |
| `JDG-4154`（BGQA14 の問 1 の行 16） | ステートマシンは β の前に綺麗にする。ややこしい仕組みは後で保守する人のために今きれいにする | 本 CR の向き |
| `JDG-4781`（BGQA87 の問 2） | 期限切れの SHOULD 13 件を β の前に直す | 本 CR の時期 |
| `JDG-139` | 生成器は、ほかのファイルが読む生成定数にだけ `export` を付ける | 変えない。169〜173 行の「定数を読むコードがあるユニットにだけ生成する」は残した |
| `JDG-695` | 手書き 1,000 行を超える `src` のファイルは割る | 画面の値の 5 つのファイルの CR（本 CR の後）が当てる |
| オーナーの指示（2026-12-27 15:16 JST、本スレッドの始まり） | 技術的負債を無くしたい。絡まっている 2 つ（ファイルの流れ・画面の値）を先に整理設計し、その後でほかも見直す | 本 CR は 9 領域の全部に共通の形を決める |
| オーナーの指示（2026-12-27 15:18 JST） | 並行でできることは並行でやる。Sonnet が向く仕事は Sonnet に | 共通の部分を本 CR 1 本に集め、後の PR が別々のファイルで走れる形にした（6 節） |
| BOSS-Coordinator の決め（2026-12-27 15:26 JST、段 1 の問 1・3・4） | 画面の値の領域は割らない／最初の PR の枝の上に積んでよい／速さの測りは束ごと | 問 4 を ADR-002 の Consequences に当てた（8 節に前の決めと変える理由） |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- **どの `CH-` も `GL-` も前へ進めない** —— 保守のための基盤の直しである（外から見える動きは 1 つも変えない）。`CH-3`（軽快に動かす）は後退させない（8 節の速さの測り）。
- 保守の目標: 状態の動きを直す人は、原稿の表を直して `npm run gen` を打てば、コードの遷移も変わる。手書きの分岐を表に合わせて直す仕事が無くなる（`RVF-69`）。

### ② レビュー観点のどの条項を当て、何が出たか

規則 07 の **R4**（状態遷移: 複数のステートマシン・グリッチ・レースコンディション）、**R1b**（指示語を使わない・受け身と否定は範囲がはっきりするときだけ）、規則 02 の 1 節の 2（`impact.py` と `induced.py`、3 節に結果）。

出たこと（今のコードとの違い）: 2 つ。どれも 5 節に書いた。

1. ⚠️ ファイルの流れの `isAskedNow`（`file-flow-values.ts:346`）は、原稿の表に無い「問いの行の表示が `ask` なら問う」の枝を持つ。原稿は 3 つの出来事の運ぶ値 `question` を `QN-5`（表示は `askOnlyWithUnsavedEdits`）に狭めていて、今の呼び手も `QN-5` しか渡さない（`outcome-notices-and-questions.ts:36` の `DISCARD_QUESTION`）。利用者に見える動きは表と同じで、仕様は直さない。F1 がコードの枝を消す（5.1 の違い 3）。
2. ⚠️ 今の契約試験は副作用の名を並べ替えてから比べる（`state-machine-gesture.contract.test.ts:221`）ので、副作用の並びのずれを止めない。`SF-16` が並びを 1 つに決めたので、各 PR は前と後を比べる試験で並びも確かめる（7 節）。

出たこと（外に出る名）: 画面の語・`GRS JSON` のキーと値・スキーマの説明・`Agent API`・MCP の名を作らず、変えない。足した名は表 T-249 の行 ID だけである。状態の形・出来事の形・領域の `step` の形も変えない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **共通の関数の約束を、新しい表ではなく表 T-249 の 7 行（`SF-12`〜`SF-18`）にした。** 表 T-249 は「ステートマシンの形」の条を持ち、遷移の決め方は形の一部である。新しい表にすると、新しい行の接頭辞の登録が要る（規則 02 の 2.5）。
2. ⭐ **共通の関数のユニット（表 T-075 の `UF` の行）と、表 T-284 の名の行と、表 T-063 の `UT-11` のファイルの欄は、本 CR で足さず、最初の PR（P1）が同じコミットで足す。** 表 T-285 の `RA-3` が「同じコミットで 表 T-075 に `UF` の行を足す」と決め、検査 18 が「表 T-075 の行とファイルの組」を突き合わせるので、ファイルの無い行を本 CR で足すと検査 18 が赤になる。P1 が足す文は 5.2 節に字のまま置いた。
3. ⭐ **原稿 `state-machines.json` の頭の注（「遷移表の定数は今は `task-group-folding.ts` だけ」）は、本 CR では直さず、P1 が生成器と同じコミットで直す。** 注は生成器の今の動きを述べている。生成器より先に注を直すと、注が嘘になる。
4. ⭐ **`unhandled` の `error` の扱いは `SF-18` に書かなかった。** 今の原稿の `unhandled` 260 件は全部 `ignore` で、`error` は 0 件である（13 節の命令）。`error` の組を足す CR が、その時に扱いを決める。
5. ⭐ **速さの測り（ADR-002 の Consequences）を、領域ごとから取り込みの束ごとに変えた。** 8 節。
6. ⭐ **共有の関数へまだ移していない領域がある間の書き方を、169〜176 行の ⚠️ の 1 文にした。** 領域が全部移った後、その 1 文を消すのは最後の PR（画面の値の仕上げ）の後の CR の仕事である（12 節）。
7. ⭐ **1 段の副作用の並びを「根の升 → ステートマシン → 続けて当てた出来事」にした**（Reviewer の H1）。根の升と升の両方に副作用を持つ出来事は原稿に 2 つだけで、`agentApiEntryPressed` は今の並びを保ち、`guideCursorEntryPressed` は並びが入れ替わるが、2 つの副作用を実行する手がどちらも何もしないので利用者に見える違いは無い（5.1 の違い 5）。
8. ⭐ **立つ升が 2 つあるときは原稿の順で最初の升を取る、と決めた**（Reviewer の M3）。今の木の `SHOW_MODE_TRANSITIONS.find` と同じ決め方である。条件の式が排他かは検査が確かめていない。
9. ⭐ **画面の値の 2 つ以上の組に升を持つ出来事は、組の順（面とパネル → 構えとカーソル → 下書き → ウィンドウ → 表示）で置く、と決めた**（Reviewer の M6。5.3 節）。
10. ⭐ **根の値を書く出来事には、どれも根の升を置く、と決めた。あるステートマシンの状態にいる間だけ値を持つ `dualCursor` は、根の値から `dualCursorModeStateMachine.on` の運ぶ値へ移す**（P1 の確かめの高 1 件。5.5 節）。根の升を 3 つ足して升の動きを写す案は、同じ遷移を根と升の 2 か所に書くことになり（`R4`）、取らなかった。
11. ⭐ **共通の関数を、`UseCase` 層の新しいコンポーネント `StepByTable` に置く、と決めた**（T1 が当たった `LR-2`・`LR-3`。5.6 節）。`Entity` に置く案は、読む物が無いので形の上では置けるが、表 T-060 の `LY-3` が「出来事から次の状態と副作用を決める遷移」を `UseCase` に割り、`LY-1` の `documentModel` は文書と実行時の値を持つ層なので、取らなかった。

---

## 1. 何を決めたか

領域の `step` は、領域の遷移表の定数を、全領域が共有する 1 つの関数で引いて進める。手で書くのは 3 つの表（運ぶ値を組む関数・副作用の引数を組む関数・根の値を書く関数）と、ガードの式が呼ぶ名の付いた関数だけとする。共有の関数が守る約束は 7 つ（`SF-12`〜`SF-18`）である。

| 行 | 約束 | 今の手書きのどこに当たるか |
| --- | --- | --- |
| `SF-12` | 表を共有の関数で引く。手で書くのは 3 つの表と名の付いた関数だけ。要る関数が無ければ型の検査で止める。根の値を書く出来事は、どれも根の升を持つ。状態にいる間だけ持つ値は、その状態が運ぶ値にする | 各領域の `HANDLERS` と `onX` の関数の全部 |
| `SF-13` | すべてのステートマシンの升と根の升を、出来事を受ける前の状態で選ぶ。原稿の順に回す。立つ升が 2 つあれば原稿の順で最初 | `onConfirmationAnswered`（`file-flow-values.ts:492`）、木の `SHOW_MODE_TRANSITIONS.find` |
| `SF-14` | ガードは項の論理積。ほかのステートマシンがいる状態も前の状態で読む | `isQuestionAsked` を読む 6 か所 |
| `SF-15` | 運ぶ値は、出来事から、無ければ元の状態から写す。子を持つ状態の運ぶ値も、先の葉までの道の上で同じ決まりで写すか組む | `fixBundle`（`file-flow-values.ts:416`）、`required`（`screen-values.ts:1024`） |
| `SF-16` | 副作用の既定と引数の欄、引数を組む関数が受ける物（前の状態・出来事・移った後の状態）、1 段の副作用の並び（根の升 → ステートマシン → 続けて当てた出来事） | `refused`、`tellFlowSurfaceClosed` の引数（前の状態から）、`startRelayRetryTimer` の `delayMs`（移った後の状態から）、`onAgentApiEntryPressed` の並び |
| `SF-17` | exit と entry の UML の順。子を持つ先は初期の子まで下りる。exit・entry が起こす出来事を同じ 1 段で続けて当てる | `EXIT_EFFECTS_OF_SHOWN`（`screen-values.ts:989`）、`withDocumentSettingsLeft`（`screen-values.ts:1465`） |
| `SF-18` | 変わらない物は受け取った参照を保つ。運ぶ値の無い状態は凍結した 1 つの値 | 参照を保つ if 13 個（`combined`・`unsavedEditsMoved` ほか） |

---

## 2. 本 PR が当てたもの

| ファイル | 直した所 |
| --- | --- |
| `docs/spec/spec-ch5-02.md` | 5.5 の原稿の段の文（169〜176 行）、表 T-250 の `SD-3` の「持たないもの」、ADR-002 の Decision と Consequences、表 T-249 に `SF-12`〜`SF-18`、表 T-285 の `RA-3` |
| `docs/spec/_assets/tbl-row-id-prefixes.md` | `SF` の行の数 11 → 18（`row_id_prefixes_json_to_md.py` が刷った） |
| `docs/spec/_source/source-relations.json` | `SF` の数 11 → 18（`npm run gen:relations` が刷った） |
| `docs/development-records/changelog.md` | 1 行 |
| `change-request/CR-928-…md` | 本書 |

### 2.1 数の予測と実測

| 種 | 予測 | 実測（check.sh の 5〜10 の行） |
| --- | --- | --- |
| tables | 0（413 のまま） | 413 |
| figures | 0（33 のまま） | 33 |
| rows | +7（3862 → 3869） | 3869（`b3e30d29` の木は 3862） |
| uids | 0（239 のまま） | 239 |

---

## 3. 影響（`impact.py` と `induced.py`。本枝の木）

- `impact.py T-249`: 表 T-249 を指す要求は 0 件。要求以外から指す所は 5.2・5.3・5.5・5.6 の節と Chapter 11（`08-10-test.md` の `DPC-27` —— 「遷移は `step(state, event)` の純粋な関数」。`SF-12` の後も正しい）。
- `impact.py SD-3`: 指す所は 5.3（`UT-11`）・5.5・5.6 の節と `tbl-state-machines.md`・`tbl-verification.md` の頭の文。どれも「原稿が升を持つ」ことを述べ、本 CR の後も正しい。
- `impact.py SF-12`（当てた後）: 指す所は 5.5 の原稿の段の文（2 か所）、表 T-250 の `SD-3`、ADR-002、表 T-285 の `RA-3`。
- `induced.py T-249 T-250 T-285`: 種 3 のうち 3 が解決し、種の間の辺 0・閉路 0。1 つずつ書いてよい（`ADR-002` は行 ID ではないので種にしなかった）。
- 届いた行で `rulings.md` を grep した裁定は 0.1 節の表のとおりで、ぶつかる裁定は無い。

---

## 4. 足した約束の EARS の形（Implementer と Verifier の照らす文）

- **SF-12** —— The `step` of every state-machine region shall determine the next state and the effect list by looking up the region's generated transition table through the one shared table-step function.
- **SF-12（根の値）** —— When an event has no root cell that stands, the shared table-step function shall leave every root value unchanged.
- **SF-13** —— When an event arrives, the shared table-step function shall select the cell of every state machine of the region and the root cell from the state before the event, in manuscript order, taking the first standing cell in manuscript order.
- **SF-14** —— When a cell's guard names another state machine's state, the shared table-step function shall hold the term true if that state machine was in that state or a state below it before the event.
- **SF-15** —— When a cell moves a state machine to a state that carries values, the shared table-step function shall copy each carried value from the event's value of the same name, and otherwise from the source state, and shall pass the state before the event and the event to a carried-value builder for any value it cannot copy.
- **SF-15（親の運ぶ値）** —— When a cell moves a state machine to a leaf below a state that carries values, the shared table-step function shall build the carried values of every state on the path to that leaf by the same rule, including a parent the transition does not leave.
- **SF-16** —— The shared table-step function shall order the effects of one step as the root cell's effect, then by state machine in manuscript order (exit, cell effect, entry), then the effects of events raised by an exit or an entry, and shall pass the state before the event, the event and the state after the state machines moved to an effect-argument builder.
- **SF-17** —— When a cell moves a state machine to a state that has children, the shared table-step function shall descend to the child the initial transition names and apply the entries along that path.
- **SF-17（続けて当てる出来事）** —— When an exit or an entry raises an event of the same region, the shared table-step function shall apply that event within the same step to the state after every state machine has moved.
- **SF-18** —— When no state machine, carried value or root value changes and no effect is produced, the shared table-step function shall return the received state and the shared empty effect list.

---

## 5. 今のコードとの違い（Implementer へ）

### 5.1 違い

| # | 違い | 直す PR |
| --- | --- | --- |
| 1 | 8 領域の `step` が遷移を手で分岐している（`SF-12`） | 設計の案の 10.1 節の P1・A1〜A4・F1・S0〜S6 |
| 2 | 共有の関数が無い（`SF-12`〜`SF-18`） | P1 |
| 3 | ファイルの流れの `isAskedNow` の `ask` の枝（② の 1）。⭐ 原稿は既に 3 つの出来事（`documentFileRead`・`openChoiceAnswered`・`newDocumentEntryPressed`）の運ぶ値 `question` を `rows: ["QN-5"]` に狭めている。違いはコードの共有の型 `FileFlowQuestion`（14 行を許す）と、表に無い `ask` の枝だけである。仕様は直さない | F1（`isAskedNow` と `QUESTION_DISPLAY_OF_ROW` の import を消す。表どおりの動きになり、今の呼び手 `QN-5` での動きは変わらない） |
| 4 | 副作用の並びを試験が確かめない（② の 2） | 各 PR の前と後を比べる試験（7 節） |
| 5 | ⚠️ **副作用の並びが入れ替わる組が 1 つある**: 画面の値の `guideCursorEntryPressed`（二重カーソルが `on` のとき）。今は `[storeClearedDualCursor（exit）, storeGuideCursorMode（根の升）]`、`SF-16` の後は `[storeGuideCursorMode, storeClearedDualCursor]`。⭐ 利用者に見える違いは無い —— 2 つの副作用を実行する手はどちらも何もしない（`session-effects.ts:195`・`:200` の `() => undefined`）。根の升と升の両方に副作用を持つ出来事は、原稿にこの組と `agentApiEntryPressed` の 2 つだけである（13 節の命令）。`agentApiEntryPressed` は `SF-16` の後も今と同じ `[storeAgentApiEnabling, raiseNotice RS-20]` の並びになる（14 節の H1） | S4 の前と後を比べる試験は、この 1 組だけ副作用の列を並べ替えてから比べてよい。ほかの組は並びまで比べる |
| 6 | 運ぶ値を写さずに組む遷移（足す・除く・決まった値を書くもの、断る自分への遷移が出来事の同じ名の値より元の値を保つもの）を、原稿は注にしか書いていなかった。そのため、出来事か元の状態が同じ名を持つと、生成器は部品を求めず、表が黙って写していた（`SF-15`）。⭐ 遷移の欄 `xBuiltCarries`（組む運ぶ値の名の列。`xEffectArgument` と同じく遷移に置く）で示し、生成器は印のある値を、先の状態の運ぶ値を組む関数に必ず求める。今の手書きと表の既定を全部の試験の入力で突き合わせ、29 の遷移に付けた | P1（原稿・読み手・スキーマ・生成器）。A1〜A4・F1・S1〜S5 は、印の付いた値を組む関数を書く |

### 5.2 P1 が同じコミットで足す仕様の文（字のまま）

`UF-<次>` は、P1 が当てる直前に表 T-075 の最大の次を測って取る（規則 02 の 2.5）。ユニットの名 `step-by-table.ts` と関数の名 `stepByTable`・`transitionCellOf`、型の名 `TableParts` は、P1 の Opus の確かめで直してよい。直したときは下の文を同じ名にそろえる。`cellOf` は手元の関数の名として既に 3 ファイルにある（`holiday-settings.ts:182`・`delay-diagnostics-report.ts:561`・`svg-renderer.ts:450`）ので使わない。

**表 T-075（`docs/spec/spec-ch5-01.md`）に 1 行**

```
| UF-<次> | `AdvanceScreenSession` | `step-by-table.ts` | `pure` | 全領域が共有する、遷移表を引いて 1 段を進める関数（`transitionCellOf` ・ `stepByTable`）と、領域が手で書く 3 つの表の型（`TableParts`） | — |
```

⚠️ **この行のコンポーネントの欄と、下の `UT-11` の直しは、5.6 節が置き換える**（P1 は `UF-298` として当てた。5.6 節で `StepByTable` へ移す）。

**表 T-284（`docs/spec/spec-ch5-02.md`）に 3 行（`SS-7`〜`SS-9`）**

```
| SS-7 | `transitionCellOf` | `step-by-table.ts`（`UF-<次>`） | 1 つのステートマシンの表と、いまの葉の状態と、出来事の名と、ガードが立つかを答える関数を受け、葉から外側の親へ升を探して、立つ升のうち原稿の順で最初の 1 つを返す。<br>無ければ無しを返す | 表 T-249 の `SF-13` ・ `SF-14`、表 T-250 の `SD-3` |
| SS-8 | `stepByTable` | `step-by-table.ts`（`UF-<次>`） | 領域の遷移表の定数と、領域が手で書く 3 つの表と、いまの状態と、出来事を受け、`Step` を返す | 表 T-249 の `SF-12` 〜 `SF-18` |
| SS-9 | `TableParts` | `step-by-table.ts`（`UF-<次>`） | 領域が手で書く 3 つの表 —— 運ぶ値を組む関数（状態の名で引き、出来事を受ける前の状態と出来事を受ける）・副作用の引数を組む関数（副作用の名で引き、出来事を受ける前の状態と出来事とステートマシンが移った後の状態を受ける）・根の値を書く関数（出来事の名で引き、立った根の升と、出来事を受ける前の状態と出来事とステートマシンが移った後の状態を受ける） —— と、ガードの判定の表を 1 つの値で運ぶ | `SF-12` 、`SF-15` 、`SF-16` |
```

**表 T-063 の `UT-11`（`docs/spec/spec-ch5-01.md`）のユニットの欄**: `session-step.ts` の後に ` ／ `step-by-table.ts`` を足し、理由の欄の「`session-step.ts` は全領域が共有する 1 段の形を負い」を「`session-step.ts` と `step-by-table.ts` は全領域が共有する 1 段の形と、遷移表を引いて 1 段を進める手順を負い（`step-by-table.ts` は 表 T-249 の `SF-12` 〜 `SF-18`）」にする。

**表 T-074 の `SU-3`（`docs/spec/spec-ch5-01.md`）**: ユニットの数を 1 足す（`audit-ch5.py` が表 T-075 の行の数と比べる）。S0 も同じ欄を 5 足し、`UT-11` の同じ行も直すので、P1 と S0 のぶつかりは Integrator が取り込みで解く（数は取り込んだ後の表 T-075 の行の数に合わせる）。

**原稿 `docs/spec/_source/state-machines.json` の頭の注**: 「today task-group-folding.ts alone (TREE_STATE_TRANSITIONS, table T-328); CR-573 removed the tests that were the only readers of the others」を、生成器の名簿が実際に名指すユニットの並びに合わせて書き直す。P1 の後の各 PR が名簿に領域を足すときも、同じ注を直す。

### 5.3 S0 が同じコミットで足す仕様の文（画面の値の手書きを 5 つのファイルに分ける）

画面の値の領域は割らない（BOSS-Coordinator、段 1 の問 1）。原稿・状態の形・出来事・`stepScreenValues` は変えない。S0 は手書きの関数を中身を変えずに動かす。`UF-<次>` は S0 が当てる直前に測って取る。

**import の輪を作らない形**（今の `text-entry-surfaces.ts` と同じ形。`screen-values.ts:1048`）:

- 5 つのファイルは、それぞれ「道具を引数で受けて、自分の出来事の関数の表を返す関数」を 1 つ出す（`textEntrySurfaceHandlersOf({ guards, moved, stayed, surfaceOpenedOver })` と同じ形）。
- 5 つのファイルが `screen-values.ts` から読んでよいのは型だけ（`import type`）とする。値（ガードの判定の表 `SCREEN_VALUES_GUARDS`・生成した初期値・共有の関数）は引数で受ける。型だけの import は実行の時に読み込まれないので、輪にならない。
- `screen-values.ts` が 5 つのファイルと `text-entry-surfaces.ts` の 6 つの表を合わせて `HANDLERS` を組む。
- 共有の関数（S6 まで `screen-values.ts` に残し、引数で渡す）: `moved` ・ `stayed` ・ `surfaceOpenedOver` ・ `windowHidden`（と、`windowHidden` が読む `EXIT_EFFECTS_OF_SHOWN`）。`windowHidden` はウィンドウの段（`searchPanelClosePressed` ほか）と面の段（`onSurfaceCloseAsked`・`windowRungConsumed`）の両方が呼ぶ。`escapePressed` が呼ぶ `windowRungConsumed`（と、それが読む `isWindowStandingIn`）・`disarmed` ・ `dualCursorCleared`（構えとカーソルの段の `dualCursorEntryPressed` も呼ぶ）・`tooltipDismissed` も、面のファイルが他の組の関数を読まないよう、`screen-values.ts` に残して引数で渡す。`withDocumentSettingsLeft` も S6 まで `screen-values.ts` に残す。
- 外へ出している読む関数（`isWindowStandingIn`・`isHelpStandingIn` ほか、`screen-values.ts` の `export`）は `screen-values.ts` に残す。外から読む所を変えない。

**表 T-075（`docs/spec/spec-ch5-01.md`）に 5 行**

```
| UF-<次> | `AdvanceScreenSession` | `screen-windows.ts` | `pure` | 画面の値の領域（表 T-280）のうち、ウィンドウの 6 つのステートマシン（`searchPanelDisplayStateMachine` ・ `helpDisplayStateMachine` ・ `delayDiagnosisDisplayStateMachine` ・ `delayDiagnosisReportWindowDisplayStateMachine` ・ `resourceListWindowDisplayStateMachine` ・ `holidaySettingsWindowDisplayStateMachine`）が受ける出来事の段 | — |
| UF-<次+1> | `AdvanceScreenSession` | `screen-surfaces.ts` | `pure` | 画面の値の領域（表 T-280）のうち、面・透かし・プロパティパネルの 3 つのステートマシン（`openSurfaceStateMachine` ・ `watermarkDisplayStateMachine` ・ `propertiesPanelContentStateMachine`）が受ける出来事の段と、`escapePressed` ・ `surfaceCloseAsked` の段。<br>文字を照らす 2 つの面（`U-60` ・ `U-69`）の 9 つの出来事の段は `text-entry-surfaces.ts` が持つ | — |
| UF-<次+2> | `AdvanceScreenSession` | `screen-drafts.ts` | `pure` | 画面の値の領域（表 T-280）のうち、4 つの下書きのステートマシン（`baseTimeZoneDraftStateMachine` ・ `timeShiftDraftStateMachine` ・ `wholeScheduleShiftDraftStateMachine` ・ `calendarDraftStateMachine`）が受ける出来事の段と、`holidaySettingsWindowClosed` の段 | — |
| UF-<次+3> | `AdvanceScreenSession` | `screen-arming-and-cursors.ts` | `pure` | 画面の値の領域（表 T-280）のうち、構え・二重カーソル・着いた印・落とす印の 4 つのステートマシン（`armModeStateMachine` ・ `dualCursorModeStateMachine` ・ `landingMarkDisplayStateMachine` ・ `dropCueDisplayStateMachine`）が受ける出来事の段と、根の値 `dualCursor` ・ `guideCursorMode` を書く段 | — |
| UF-<次+4> | `AdvanceScreenSession` | `screen-display.ts` | `pure` | 画面の値の領域（表 T-280）のうち、表示の 6 つのステートマシン（`paletteDisplayStateMachine` ・ `milestoneListDisplayStateMachine` ・ `fullScreenModeStateMachine` ・ `scaleMessageDisplayStateMachine` ・ `tooltipDisplayStateMachine` ・ `parentTaskLinksDisplayStateMachine`）が受ける出来事の段と、根の値 `screenLanguage` ・ `helpLanguage` ・ `themePreference` ・ `propertyPanelWidth` ・ `rememberedActuals` を書く段 | — |
```

**表 T-075 の `UF-86`（`screen-values.ts`）の説明の欄**: 「画面の値の領域の遷移（表 T-280）と、そこから生成した型と初期値の区画」を「画面の値の領域の入口 `stepScreenValues`（5 つのファイルの段を合わせて引く）と、表 T-280 から生成した型と初期値と遷移表の定数の区画」にする。

**表 T-063 の `UT-11` のユニットの欄**: 「画面の値の下書きの規則（いまは `calendar-draft.ts`）」の前に「画面の値の段を分けたファイル（いまは `screen-windows.ts` ／ `screen-surfaces.ts` ／ `screen-drafts.ts` ／ `screen-arming-and-cursors.ts` ／ `screen-display.ts`）」を足す。理由の欄の「文字を照らす面の段のファイルは」の文の後に「画面の値の段を分けたファイルは、画面の値のファイルと変更の理由が同じであり、遷移を表で引いた後も手で書く 3 つの表（表 T-249 の `SF-12`）を、ステートマシンの組ごとに置く（`CR-928`）」を足す。

**出来事の受け持ち**（原稿の画面の値の出来事 78 個。どの出来事も 6 つのファイルのどれか 1 つだけが持つ）

⭐ **2 つ以上の組に升を持つ出来事の置き方**: 升を持つ組のうち、面とパネル → 構えとカーソル → 下書き → ウィンドウ → 表示 の順で先の組に置く。面とパネル・構えとカーソルは Opus の PR（S2・S4）が受け持ち、殻との往復・exit・行き先を運ぶ値で決める升のような難しい物をそこへ寄せる。下書きは運ぶ値を持つので、ウィンドウより先に置く。

| ファイル | 出来事の数 | 決め方 |
| --- | ---: | --- |
| `screen-windows.ts` | 21 | 行を持つステートマシンがウィンドウの 6 つだけの出来事 |
| `screen-surfaces.ts` | 10 | 行を持つステートマシンが面・透かし・パネルだけの 17 から下の 9 を除いた 8 と、ほかの組にも行を持つ `escapePressed`（4 つの組の 9 つのステートマシン）・`surfaceCloseAsked`（面とウィンドウの 3 つのステートマシン） |
| `text-entry-surfaces.ts`（今あるファイル、`UF-246`） | 9 | 文字を照らす 2 つの面の出来事 —— `watermarkEntryPressed` ・ `watermarkUnlockAnswered` ・ `watermarkUnlockMatched` ・ `watermarkUnlockMismatched` ・ `relayConnectionAsked` ・ `relayConnectionAnswered` ・ `relayAddressMatched` ・ `relayAddressMismatched` ・ `relayConnectionWithdrawn`。表で動かすのは S2 |
| `screen-drafts.ts` | 14 | 行を持つステートマシンが下書きだけの 13 と、`holidaySettingsWindowClosed`（ウィンドウと暦の下書き） |
| `screen-arming-and-cursors.ts` | 9 | 行を持つステートマシンが構え・二重カーソル・着いた印・落とす印だけの出来事（4 ＋ `continuationMarkClicked` ・ `landingMarkClearAsked` ・ `searchJumpLanded` ・ `fileDragEntered` ・ `fileDragLeft`。`guideCursorEntryPressed` は根の升も持つ）。設計の 3.2 節に合わせた |
| `screen-display.ts` | 15 | 行を持つステートマシンが表示の 6 つだけの 10 と、根の升だけを持つ 5（`screenLanguageChosen` ・ `helpLanguageChosen` ・ `themePreferenceChosen` ・ `propertyPanelWidthSettled` ・ `progressMarkerPressed`） |

数は 13 節の命令で数えた（21 ＋ 10 ＋ 9 ＋ 14 ＋ 9 ＋ 15 ＝ 78）。

**表 T-074 の `SU-3`**: ユニットの数を 5 足す（P1 との合わせ方は 5.2 節）。

### 5.5 根の升の無い出来事で根の値を書く 4 か所（S4 と S1 が同じコミットで当てる。P1 の確かめの高 1 件）

**数えた結果**: 根の値を持つ領域は 3 つ（画面の値 7 つ、ファイル操作と問い 4 つ、選択 3 つ）。手書きの `step` が根の値を書く出来事のうち、根の升の無い出来事は画面の値の 4 つだけだった。ファイル操作と問いと選択は 0（13 節の命令）。

| 出来事 | 今の手書きが書く根の値 | 直し | 当てる PR |
| --- | --- | --- | --- |
| `dualCursorEntryPressed` | `dualCursor`（置く日付を 2 つ）・`guideCursorMode`（`'none'`）。`on` で押せば `dualCursor` を `null` | `dualCursor` は運ぶ値へ移す（下の 1）。`guideCursorMode` は根の升を足す（下の 2） | S4 |
| `dualCursorPlaced` | `dualCursor` の A か B の日付 | 運ぶ値へ移す（下の 1） | S4 |
| `escapePressed`（`on` の exit） | `dualCursor` を `null` | 運ぶ値へ移すと、`on` を出れば値が消える。手書きは要らない | 原稿は S4。`escapePressed` を表で動かすのは S6（下の「順の決め」） |
| `helpEntryPressed`（`hidden` から） | `helpLanguage` に `screenLanguage` を写す（`onHelpEntryPressed`、`screen-values.ts:1311`） | 根の升を足す（下の 3） | S1 |

⛔ **順の決め（Reviewer の H3）**: `on` を出る出来事（`escapePressed`・`dualCursorEntryPressed`・`guideCursorEntryPressed`）を表で動かす PR は、下の原稿の直し 1 と読む所の付け替えと同じ PR か、その後に入る。直し 1 より先に `escapePressed` だけを表で動かすと、根に残った `dualCursor` を消す升が無く、モードを出た後も 2 本のカーソルと読み出しが描かれ続ける（`DC-7` に反する）。
- `dualCursorEntryPressed` と `guideCursorEntryPressed` は構えとカーソルの組なので、S4 が直し 1 と同じ PR で動かす。
- ⭐ **`escapePressed` は、S0 が置くファイル（`screen-surfaces.ts`）はそのままに、表で動かす持ち分を S2 から S6 へ移す。** S6 は S1〜S5 の後に入るので、S4 の直し 1 の後になる。S2 と S4 は順を気にせず並べて進められる。S2 の間、`escapePressed` は手書きのまま残り、動きは今と同じである。S6 の重さは出来事 1 つ分増える（`escapePressed` は 9 つのステートマシンに升と exit を持つ、段の出来事である）。
- 取らなかった案: S4 に `escapePressed` を持たせる案は、S4 が S2 のファイル（`screen-surfaces.ts`）を直すことになり、並べた 2 本がぶつかる。直し 1 だけを小さい PR で先に出す案は、直し 1 が生成した型を変えて手書きの 4 つの関数と読む所を同時に直させるので、S4 の半分を前へ出すことになり、PR が 1 本増える。

⭐ `guideCursorEntryPressed` は既に根の升を持つ。今の手書きは `on` のときに `dualCursor` も `null` にするが、下の 1 の後は `on` を出れば値が消えるので、根の値を書く関数は `guideCursorMode` だけを書く。

**原稿 `docs/spec/_source/state-machines.json` の直し（字のまま）**:

1. 領域 `screen` の `root.carries` から `{"name": "dualCursor"}` を消し、`root.evidence` から `"S-65"` を消す。`dualCursorModeStateMachine` の `xStates.on` を `{"carries": [{"name": "dualCursor"}], "evidence": ["DC-1", "PTD-2", "S-65"], "exit": …今のまま…}` にする。
2. 領域 `screen` の `root.transitions` に、次の根の升を足す:
   `"dualCursorEntryPressed": {"guard": [{"in": "dualCursorModeStateMachine.off"}, {"name": "hasDaysToPlace"}], "evidence": ["DC-9", "S-66"], "note": {"ja": "`guideCursorMode` を `'none'` に書き換える —— 本モードに入るとき、ガイドカーソルを消す。残すのは升の副作用 `storePlacedDualCursorClearingGuide`"}}`
3. 同じく、次の根の升を足す（S1）:
   `"helpEntryPressed": {"guard": [{"in": "helpDisplayStateMachine.hidden"}], "evidence": ["FR-036", "FR-038", "S-434"], "note": {"ja": "`helpLanguage` に `screenLanguage` を写す —— ヘルプを開くたびに、画面の言語から始める。残すのは升の副作用 `seedHelpLanguage`"}}`

ガードの項 `in` は根の升にも書ける（原稿の頭の注「a guard term is … or {in: <state id>} of ANOTHER machine of the region」。根にとってはどのステートマシンもほか）。P1 の `stepByTable` は根の升のガードも同じ判定で読む。

**手で書く物（S4）**:

- 運ぶ値を組む関数 `dualCursorModeStateMachine.on` —— 前の状態と出来事を受け、`dualCursorEntryPressed` では `{ cursorADate: date, cursorBDate: date }`、`dualCursorPlaced` では前の状態の `on` が運ぶ `dualCursor` の、前の子が `placingCursorA` なら `cursorADate`、`placingCursorB` なら `cursorBDate` を、出来事の `date` に替えた値を返す。今の `values.dualCursor ?? { … }` の逃げ道は要らない —— `on` は必ず `dualCursor` を運ぶ。
- 手で書いた型 `ScreenValuesStateCarried` の `dualCursor`（`screen-values.ts:117`、今は `DualCursorDates | null`）を `DualCursorDates` に狭める（Reviewer の M12）。狭めて初めて、`on` が `dualCursor: null` を運ぶ形が型の上で作れなくなる。
- 根の値を書く関数 `dualCursorEntryPressed` —— `{ guideCursorMode: 'none' }` を返す。`guideCursorEntryPressed` の関数は `dualCursor` を書かない。
- `session-readings.ts`（`UF-292`。責務の欄が既に「デュアルカーソル」を持つので、仕様の行は直さない）に `dualCursorDatesIn(session): DualCursorDates | null` を足す。`currentDualCursorModeState` が `on` なら運ぶ `dualCursor` を写さず同じ参照で、`off` なら `null` を返す —— `drawn-picture-hold.ts:132` が `a.dualCursor === b.dualCursor` で絵を使い回すかを決めるので、写しを返すと毎回描き直す（Reviewer の L13）。`dualCursorFollowingIn` の隣に置く。

**表 T-064 の `PI-39`（`docs/spec/_source/published-entries.json`。S4 が同じコミットで直す）**:
- `ScreenSession` の注「⭐ 画面の値の領域の根は、文書に保存しない読む人の 4 つの値 —— `themePreference` ・ `guideCursorMode` ・ `dualCursor` ・ `propertyPanelWidth` —— を運ぶ（…）」を、「⭐ 画面の値の領域は、文書に保存しない読む人の 4 つの値 —— `themePreference` ・ `guideCursorMode` ・ `dualCursor` ・ `propertyPanelWidth` —— を運ぶ（`dualCursor` は `dualCursorModeStateMachine.on` が運び、ほかの 3 つは根が運ぶ。…以下今のまま）」にする。⛔ の文（4 つとも書かない）は変えない。
- `dualCursorFollowingIn` の後に、名 `dualCursorDatesIn`、注「デュアルカーソルが置いた 2 つの日付（`_assets/tbl-settings.md` の `S-65`）、切っていれば `null`」「⭐ `SingleHtmlShell` と `ScreenRenderer` が読むために公開した（CR-928）」を足す。

**外の部品が読む所（S4 が同じコミットで `dualCursorDatesIn` に替える）**: コードは 3 か所 —— `src/framework/single-html-shell/export-scene.ts:146`、`src/framework/single-html-shell/frame-run.ts:475`、`src/adapter/screen-renderer/tooltips.ts:670`。型の参照は `export-scene.ts:58`・`:68` の 2 つ（`ScreenSession['screen']['dualCursor']` を `DualCursorDates | null` にする）。試験は 7 ファイル 10 か所 —— `tests/contract/dfc-295-entering-the-dual-cursor-drops-the-arm.test.ts:201`・`:270`・`:375`、`tests/integration/cr-572-viewer-values-stay-off-the-document.test.ts:553`・`:562`、`tests/unit/uf-241-export-scene.test.ts:56`、`tests/unit/cr-550-dual-cursor-readout.test.ts:169`〜`:170`、`tests/unit/cr-850-stage.ts:447`〜`:448`（この 2 つは日付を `on` の運ぶ値へ移す）、`tests/unit/uf-235-input-reception.test.ts:66`、`tests/unit/uf-236-input-context-collection.test.ts:63`（この 2 つは `{ kind: 'on', child }` に `dualCursor` を足す。`Loose` の型なので型の検査は止めない）（Reviewer の M11）。期待する値は変えず、値の置き場所だけを替える。
⭐ 文書に保存しない値の試験（`cr-572-the-file-holds-tables-t-202-and-t-203-only` の 98 行、`cr-572-viewer-values-stay-off-the-document` の 354 行・577 行）は、ファイルに `dualCursor` の鍵が無いことを見ており、直さない。表 T-206 の `S-65`（`_assets/tbl-settings.md`）と `DC-7` の文「`dualCursor` を `null` へ戻す」も直さない —— `<machine>.<carry>` は運ばない状態で `null` を読む（原稿の `xGuardLanguage`）ので、値の意味は同じである。

**選んだ理由**: 根の升を足して升の動きを写す案は、根の升が 5 つ（`dualCursorEntryPressed` の 2 つ、`dualCursorPlaced` の 2 つ、`escapePressed` の 1 つ）と、`guideCursorEntryPressed` の書き足しが要り、`on` を出る 3 つの道（`DC-7` の「どの出方でも」）を根の側にもう一度書くことになる（`R4`）。運ぶ値へ移す案は、外の部品の読む所 3 か所と試験 6 か所を替えるが、「`on` なのに `dualCursor` が無い」「`off` なのに日付が残る」形が型の上で作れなくなり、P1 の比べで食い違った 128 件（`dualCursorEntryPressed` 126 件・`dualCursorPlaced` 2 件）の元が消える。動きと、保存するデータの形は変わらない —— `dualCursor` は今も文書にも保存の場所にも書かない（`session-effects.ts:197`〜`:200` の 4 つの手は何もしない）。

**契約試験の見本（Reviewer の M9）**: 直し 1 の後、`tests/contract/state-machine-screen-values.contract.test.ts` は `STATE_CARRIED_VARIANTS`（179 行）に `dualCursor` の見本が無いので、読み込みで落ちる（`no sample for carried value dualCursor`）。表 T-285 の `RA-6` に従い、見本は S4 を書かない席（S4 の Verifier か、コーディネーターが割る別の席）が、仕様（表 T-206 の `S-65`）だけを読んで足す。足すのは S4 の枝の、直し 1 より前の commit とし、見本だけを先に足しても今の試験が通ることを、足す席が走らせて確かめる。見本の例: `dualCursor: [{ cursorADate: '2026-03-02', cursorBDate: '2026-03-05' }]`。

**`helpEntryPressed` の確かめ（S1。Reviewer の L12）**: 今の試験はどれも `helpLanguage` と `screenLanguage` が同じ値で始まるので、根の升を足しても足さなくても答えが同じになる。S1 の前と後を比べる試験の状態に、`helpLanguage` と `screenLanguage` が違い、ヘルプが `hidden` の組を入れる。

**前と後を比べる試験（S4）**: 手書きの `values.dualCursor` と、表の `dualCursorDatesIn` を突き合わせて比べる。`dualCursorPlaced` の 2 件は、手書きが `on` で `dualCursor` が `null` の形（今の型では作れるが、どの出来事の列でも届かない）から来る。比べる状態の組からその形を外してよい —— 外した組の数を試験の名に書く。

### 5.4 P1 が決めてよいこと（仕様は縛らない）

- 移す途中（S1〜S5 のあいだと、A1〜A4・F1 が 1 つずつ移るあいだ）は、`SF-12` の「要る名に関数が無ければ型の検査で止める」を、表で動かす出来事が要る名だけに当ててよい。1 つの出来事を表で動かすと、その出来事が升を持つ全部のステートマシンが表で動く（例: S6 が `escapePressed` を移すと、ウィンドウの exit の `letDelayDiagnosisReportScheduleFilterGo` も表が出す。`escapePressed` を S6 が持つ理由は 5.5 節の「順の決め」）。その出来事が要る関数は、出来事を受け持つ PR が書く。S6 と各領域の最後の PR で、型の検査を領域の全部に当てる。

- 遷移表の定数の形（配列か、出来事 → ステートマシン → 升の索引か）と、生成器の名簿 `TRANSITIONS_READ` の持ち方。`JDG-139` を守る限り、名簿を手で書かずに「ユニットの手書きの部分が定数の名を読むか」で決めてもよい。後の PR が名簿の同じ行の並びを直さずに済む形を勧める（並べて走る PR のぶつかりを減らす）。
- ガードの判定の呼び方のそろえ方（設計の案は、今の判定の表を変えずに `(values, event)` で呼ぶ包みを足す形を勧める）。

### 5.6 共通の関数の置き場（P1 が同じコミットで当てる。T1 が当たった `LR-2`・`LR-3`）

**何が起きたか**: 木（`EditDocument` の `task-group-folding.ts`）が `advance-screen-session/step-by-table.ts` を読むと、2 つの決まりに当たる。表 T-061 の `LR-2`（ほかのコンポーネントは公開エントリからだけ読む）と、`LR-3`（`AdvanceScreenSession` が既に `EditDocument` を読むので、輪になる）である。差分は `/mnt/project-files/b-state-table-a1-t1/t1-blocked-by-layer-check.patch`。

**決め**: `UseCase` 層に新しいコンポーネント `StepByTable` を立て、共通の関数と、全領域が共有する 1 段の形を置く。

| 項 | 決め |
| --- | --- |
| 層 | `UseCase`（表 T-060 の `LY-3` の「遷移（出来事から次の状態と副作用を決める）」。`pure`） |
| コンポーネント | `StepByTable`（`CP-57`）。⭐ `UseCase` の公開する操作は、コンポーネント名を camelCase にした名とする決まり（5.2 の「`UseCase` のコンポーネント名は動詞句であり」）に、操作 `stepByTable` がそのまま当たる |
| フォルダと公開エントリ | `src/use-case/step-by-table/`、公開エントリ `step-by-table.ts` |
| ユニット | `step-by-table.ts`（`UF-298` をそのまま残し、コンポーネントの欄を `StepByTable` にする。公開エントリとして `session-step.ts` の名も束ねて公開する）と、`session-step.ts`（`UF-85` をそのまま残し、コンポーネントの欄を `StepByTable` にする）。表 T-074 の `SU-3` は変わらない —— ユニットは移るだけである |
| 依存の向き | `AdvanceScreenSession` → `StepByTable`、`EditDocument` → `StepByTable`。`StepByTable` はほかのコンポーネントを読まない。今の `AdvanceScreenSession` → `EditDocument` と合わせても輪にならない |
| 生成した表の型 | 表の型（`RegionTable` ほか）と `TableParts` は `step-by-table.ts` が持つ。生成器が各ユニットへ刷る `REGION_TABLE` の型は `../step-by-table/step-by-table` から読む（`advance-screen-session/` と `edit-document/` のどちらからも同じ道） |
| 木の状態の持ち主 | `EditDocument` のまま。`TaskGroup.showMode` は文書に保存する値（表 T-250 の `SD-5`）であり、`task-group-folding.ts`（`UF-79`）は共通の関数を読むだけである |

⭐ `session-step.ts` を一緒に移すのは、`step-by-table.ts` が `Step`・`NO_EFFECTS`・`unchanged` を読むからである。`session-step.ts` を `AdvanceScreenSession` に残すと、`StepByTable` → `AdvanceScreenSession` → `EditDocument` → `StepByTable` の輪が残る。`NO_EFFECTS` は全領域と共通の関数が同じ参照を返す（表 T-249 の `SF-3`・`SF-18`）ので、写しは作らない。

**直すコード（P1）**: `step-by-table.ts` と `session-step.ts` を `src/use-case/step-by-table/` へ移す。`./session-step` を読む 20 ファイル（`src` 11・`tests` 9）と `./step-by-table` を読むファイルを、`src` は公開エントリ `../step-by-table/step-by-table` に、`tests` は移った先のパスに替える。生成器が刷る import の道も替える。

**同じコミットで足す・直す仕様の文（字のまま。番号は当てる直前に表ごとの最大の次を測って取る）**:

1. 表 T-062（`docs/spec/spec-ch5-01.md`）に 1 行（`CP-56` の後）:
   `| CP-57 | `UseCase` | `StepByTable` | ステートマシンの領域の遷移表を引いて、1 段を進める共有の手順と、全領域が共有する 1 段の形。<br>領域の意味を知らず、副作用を実行しない | 表 T-064 の `PI-57` | 5.6 の ADR-002 / 表 T-249 の `SF-2` 〜 `SF-4` ・ `SF-12` 〜 `SF-18` / 表 T-284 | NFR-010 |`
   （traces の欄は `CP-39` の 1 つ目にそろえた。P1 の確かめで、遷移の要求を持つ行が別にあれば直してよい）
2. 表 T-064（`docs/spec/_source/published-entries.json` から生成）に `PI-57`（層 `UseCase`、コンポーネント `StepByTable`）を足す。公開する名: `stepByTable`（1 段進める。表 T-284 の `SS-8`）／ `transitionCellOf`（`SS-7`）／ `TableParts`（`SS-9`）／ 生成した表の型 ／ `Step` ・ `NO_EFFECTS` ・ `unchanged` ・ `assertNever`（`SS-1` 〜 `SS-4`）。
3. 表 T-075 の `UF-85` と `UF-298` の行の、コンポーネントの欄を `StepByTable` にする。
4. 表 T-063 の `UT-11` のユニットの欄から `session-step.ts` と `step-by-table.ts` を外し、理由の欄から `session-step.ts` の句（「`session-step.ts` は全領域が共有する 1 段の形を負い（…）」）と、P1 が足した `step-by-table.ts` の句を外す。理由の数（「変更の理由が 4 つある」）は外した後に数え直す。`UT-<次>` を 1 行足す:
   `| UT-<次> | `StepByTable` | `step-by-table.ts` ／ `session-step.ts` | **変更の理由が 2 つある**（表 T-276 の `UD-1`）—— `session-step.ts` は全領域と手書きの領域が返す 1 段の形を負い（表 T-249 の `SF-2` ・ `SF-3` ・ `SF-4`）、公開エントリは遷移表を引いて 1 段を進める手順を負う（表 T-249 の `SF-12` 〜 `SF-18`）。<br>**純粋性ではない** —— 2 つとも `pure` である（`UD-3`） |`
5. 表 T-074 の `SU-1` の数 `52` を `53` に、5.2 の「52 のフォルダは 表 T-062 の 52 コンポーネントと 1 対 1 である。」を 53 に、「52 コンポーネントの公開インターフェース」を 53 にする。ディレクトリの図の `use-case/` の並びに `step-by-table/` を足す（`advance-screen-session/` の後）。
6. `docs/spec/_source/components.json` にノード `{"name": "StepByTable", "shape": "component", "description": "Steps a state-machine region by one event through its generated transition table, and holds the one-step shape every region shares; it knows no region and runs no effect.", "remark": "ADR-002 / T-249 / T-284"}` を `use-case` の束に足し、辺を 2 本足す: `AdvanceScreenSession → StepByTable`（label `steps regions`）、`EditDocument → StepByTable`（label `tree cells`）。⚠️ `build.py` は draw.io の CLI が要る。クラウドの席に無ければ、`components.json` までを直し、図の組み直しは Integrator に頼む（報告に書く）。
7. 表 T-284 の `SS` 行は直さない —— ユニットの欄はファイルの名だけで、ファイルの名は変わらない。

---

## 6. 波（設計の案の 10 節が正。ここには並べ方の要点だけ置く）

| 段 | PR | 待つ物 | モデル |
| --- | --- | --- | --- |
| 1 | P1（共有の関数・生成器・身振りの領域を見本に） | 本 CR の draft | Opus |
| 1 と並べる | S0（画面の値の手書きを 5 つのファイルへ動かす。5.3 節の文を足す） | 本 CR の draft | Sonnet |
| 1 の続き | P1 が 5.6 節（共通の関数を `StepByTable` へ移す）を当てる。T1・A1〜A4・S0 は、その後の頭に積み直す | — | — |
| 2（P1 の枝の上に積む） | T1（木）・A1（選択）・A2（操作の記録と欄の編集）・A3（AI の接続）・S1（窓）・S3（下書き）・S5（表示と好み） | P1（S1〜S5 は S0 も） | Sonnet |
| 2 | S2（面とパネル。`escapePressed` は S6 へ）・S4（構えとカーソル） | P1・S0 | Opus |
| 3 | S6（画面の値の仕上げと `escapePressed`） | S1〜S5 | Opus |
| 5 回目の積みの後 | A4（通知）・F1（ファイルの流れ） | P1、PR 218 | A4 Sonnet・F1 Opus |

---

## 7. 場面（Gherkin。P1 と各 PR の試験と Verifier が照らす場面）

```gherkin
Feature: 表を引く 1 つの関数で、領域の状態を進める（表 T-249 の SF-12〜SF-18）

  Scenario: 表で動く step が、書き換える前の step と同じ答えを返す（各 PR）
    Given 書き換える前の step を写した "legacy" の関数がある
    And 契約試験が作る状態と出来事の組が全部ある
    When 1 つの組を "legacy" と表で動く step の両方に通す
    Then 次の状態が深く等しい
    And 副作用の列が、並びも中身も等しい
    And "legacy" が受け取った参照を返した組では、表で動く step も受け取った参照を返す

  Scenario: 2 つのステートマシンの升を、出来事を受ける前の状態で選ぶ（SF-13・SF-14）
    Given ステートマシン A の升が "in: B.x" をガードの項に持つ
    And 同じ出来事でステートマシン B が x から y へ移る
    When ステートマシン B が x のときに出来事を当てる
    Then ステートマシン A も移る

  Scenario: 運ぶ値を出来事から写す（SF-15）
    Given 先の状態が値 "pressRow" を運ぶ
    And 出来事が同じ名の値 "pressRow" を運ぶ
    When 升を当てる
    Then 先の状態の "pressRow" は出来事の "pressRow" と等しい

  Scenario: exit が起こす出来事を、同じ 1 段の中で続けて当てる（SF-17）
    Given 状態 p の exit が同じ領域の出来事 e2 を起こす
    And ステートマシン C が e2 で d から untouched へ移る
    When 状態 p を出る出来事を当てる
    Then 返った 1 つの Step の中で、ステートマシン C は untouched である
    And 副作用の列は、p を出る出来事の分の後に e2 の分が並ぶ

  Scenario: 子を持つ状態へ移ると、初期の子まで下りる（SF-17）
    Given ステートマシン taskGroupGrabStateMachine が notGrabbed にいる
    And 升が notGrabbed から子を持つ grabbed へ移る
    When その升の出来事を当てる
    Then ステートマシンは grabbed.grabPressed にいる

  Scenario: 根の升の副作用を、ステートマシンの副作用より先に並べる（SF-16）
    Given agentApiEnablingStateMachine が enabled にいる
    When 出来事 agentApiEntryPressed を当てる
    Then 副作用の列は storeAgentApiEnabling、raiseNotice RS-20 の順である

  Scenario: 立つ升が 2 つあれば、原稿の順で最初の升を取る（SF-13）
    Given 同じ元の状態と同じ出来事の升が 2 つあり、どちらのガードも立つ
    When 出来事を当てる
    Then 原稿の順で先の升の行き先へ移る

  Scenario: 自分への遷移では exit と entry を当てない（SF-17）
    Given 状態 q が exit の副作用と entry の副作用を持つ
    When q から q への升を当てる
    Then 副作用の列に q の exit と entry の副作用は無い

  Scenario: 根の升の無い出来事では、根の値は変わらない（SF-12）
    Given 画面の値の根の guideCursorMode が crosshair である
    And dualCursorModeStateMachine が on.placingCursorA にいる
    When 出来事 dualCursorPlaced を当てる
    Then 根の guideCursorMode は crosshair のままである

  Scenario: 状態にいる間だけ持つ値は、その状態を出ると消える（SF-12・SF-15）
    Given dualCursorModeStateMachine が on.placingCursorB にいて、dualCursor を運ぶ
    When 出来事 escapePressed を段 dualCursorMode で当てる
    Then dualCursorModeStateMachine は off にいる
    And dualCursorDatesIn は null を返す

  Scenario: 子から子へ移るときも、親の運ぶ値を組む（SF-15）
    Given dualCursorModeStateMachine が on.placingCursorA にいて、dualCursor の cursorBDate が 2026-03-05 である
    When 出来事 dualCursorPlaced を日付 2026-03-02 で当てる
    Then dualCursorModeStateMachine は on.placingCursorB にいる
    And dualCursor は cursorADate 2026-03-02、cursorBDate 2026-03-05 である

  Scenario: 何も変わらない出来事は、受け取った参照と共有の空の列を返す（SF-18）
    Given どのステートマシンにも、その出来事の升が無い
    And 根の升も無い
    When 出来事を当てる
    Then 受け取った状態と同じ参照が返る
    And 副作用の列は NO_EFFECTS である
```

前と後を比べる試験の置き方: 各 PR は commit を 2 つ重ねる。1 つ目で `legacy` の写しと比べる試験を足して緑を確かめ、2 つ目で写しと試験を消す。Verifier は 1 つ目の commit を取り出して走らせ直す。

---

## 8. ADR-002 の Consequences の変更（前の決めと変える理由）

- **前の決め**: 「性能は、領域を移すたびに `LM-19` の手順で測る」（ADR-002 の Consequences。表 T-285 の `RA-8` も同じ）。
- **今の決め**: 「性能は、既にある領域を共有の関数へ移すとき、`develop` への 1 回の push（`04-verification.md` の GT-2 を 1 回通す束）ごとに `LM-19` の手順で測る —— 1 つの束に移した領域が複数あっても 1 回とする（CR-928 で、領域を移すたびに測る決めから変えた）」。ADR の文の中に前の決めを残し、ADR だけを読む人にも分かるようにした（Reviewer の L5）。
- **変える理由**: (1) 本 CR の後、9 領域が 14 本の PR で表で動く形へ移る。領域ごとに測ると、手元の PC での測りが 9 回増える。(2) 取り込みは Integrator が束で行い、測りも束の頭で行う。束の中の 2 つの PR を別々に測っても、利用者に届く木は束の頭だけである。(3) 共有の関数は、出来事を受けたときだけ動き（表 T-249 の `SF-5`）、毎フレームの道に乗らない。束の中のどの PR が遅くしたかは、束の測りが悪くなったときに分けて測れば足りる。
- **決めた者**: BOSS-Coordinator（2026-12-27 15:26 JST、段 1 の問 4。コードの内側の決めとして選んだ）。オーナーが覆したら、Consequences の文を前の決めに戻す。
- 表 T-285 の `RA-8`（領域を 1 つ足すときの段）は、新しく足す領域は足すたびに測る、と残し、既にある領域を移すときは束ごと、と 1 文足した（Reviewer の L5）。

---

## 9. 開いている PR とのぶつかり

| PR | 触る所 | ぶつかり |
| --- | --- | --- |
| PR 218・219・226 | `state-machines.json`（運ぶ値と説明の文） | 本 CR は原稿に触らない。ぶつからない |
| CR-921 の波 2a | `advance-screen-session.ts` の入口・表 T-075 | 本 CR は表 T-075 に触らない。P1 が足す 1 行は Integrator が取り込みで解く |
| CR-925〜CR-927 の枝 | 4 章・用語集・取り込み | `spec-ch5-02.md` の 5.5・5.6 には触らない（`git diff` で確かめた。13 節） |

---

## 10. 検査（本 PR の頭）

check.sh と `npm run test` の要約の行は PR の本文に貼る。

---

## 11. 台帳に写す文（Integrator へ）

- `RVF-69` の行の「状態」の欄: 「`CR-928` で仕様を当てた —— 領域の `step` は遷移表を共有の関数で引く（表 T-249 の `SF-12`〜`SF-18`）。コードは設計の案の P1・A1〜A4・F1・S0〜S6 が移す。移すまでは、表と手書きの一致を領域ごとの契約試験が止める」。
- handoff: 「`CR-928` を当てた。P1（Opus）を始めてよい。後の PR は P1 の枝の上に積んでよい（BOSS-Coordinator、2026-12-27）」。

---

## 12. 本 CR の持ち物でない物

- コード（P1 ほか）。
- 画面の値の 5 つのファイルの表 T-075 の行（S0 が 5.3 節の文を同じコミットで足す）。
- 169〜176 行の ⚠️ の 1 文を消すこと（全部の領域が移った後の CR）。
- `escapeTarget`（`src/entity/document-model/screen-state/screen-state.ts:109`）が表 T-283 の段を手で書き写していること（設計の案の 7 節。β の後の候補）。

---

## 13. 測った命令

```bash
# CR の番号と SF の行 ID（2026-12-27、全部の枝）
git fetch -q origin 'refs/heads/*:refs/remotes/origin/*'
for b in $(git branch -r | grep -v HEAD); do git ls-tree --name-only $b change-request/ | grep -E "CR-92[5-9]|CR-93"; done | sort -u
for b in $(git branch -r | grep -v HEAD); do git grep -lE "\bSF-1[2-9]\b" $b -- docs change-request; done   # 0 件

# unhandled の扱い（260 件が全部 ignore）
python3 -c "import json;from collections import Counter;d=json.load(open('docs/spec/_source/state-machines.json'));print(Counter(u.get('handling') for m in d['stateMachines'] for u in m.get('unhandled',[])))"

# 画面の値の出来事の受け持ち（5.3 節。21・19・14・4・20）
#   原稿の screen の stateMachines を 5 つの組に分け、出来事ごとに行を持つ組の集合を数えた（state-table-design.md の 3.2 節の組）

# 3 つの出来事が運ぶ question の行（QN-5）と呼び手
python3 -c "import json;d=json.load(open('docs/spec/_source/state-machines.json'));r=[x for x in d['xRegions'] if x['region']=='fileFlow'][0];print([(e['key'],[c['rows'] for c in e['carries'] if c['name']=='question']) for e in r['events'] if e['key'] in ('documentFileRead','openChoiceAnswered','newDocumentEntryPressed')])"
grep -n "DISCARD_QUESTION" src/framework/single-html-shell/outcome-notices-and-questions.ts

# 根の升と升の両方に副作用を持つ出来事（guideCursorEntryPressed と agentApiEntryPressed の 2 つ）
#   state-machines.json の xRegions[].root.transitions のうち effect を持つ出来事ごとに、同じ出来事の升の effect と、
#   その升が出入りする状態の exit・entry を並べた
grep -n "storeGuideCursorMode\|storeClearedDualCursor" src/framework/single-html-shell/session-effects.ts   # 195・200 行、() => undefined
sed -n 135,147p src/use-case/advance-screen-session/agent-api-values.ts                                     # [storeAgentApiEnabling, raiseNotice RS-20]
grep -n "storeAgentApiEnabling\|'raiseNotice'" src/framework/single-html-shell/session-effects.ts          # どちらも番として積む（TURN_TAKING_EFFECTS）

# 根の升の無い出来事で根の値を書く所（5.5 節）—— 領域ごとに根の値の名を原稿から取り、手書きの HANDLERS から
#   出来事の関数をたどって、根の値の名を書く関数に届く出来事のうち、原稿の root.transitions に無い物を出した
#   （画面の値は text-entry-surfaces.ts の 9 つを下の grep で別に見た: 根の値を書く所は 0）
python3 - <<'PY'
import json,re
d=json.load(open('docs/spec/_source/state-machines.json',encoding='utf-8'))
for r in d['xRegions']:
    carries=[c['name'] for c in r['root']['carries']]
    if not carries: continue
    src=open(r['unit'],encoding='utf-8').read()
    heads=list(re.finditer(r'^(?:export )?function (\w+)\(',src,re.M))
    funcs={m.group(1):src[m.start():(heads[i+1].start() if i+1<len(heads) else len(src))] for i,m in enumerate(heads)}
    def writes(f,seen):
        if f in seen or f not in funcs: return set()
        seen.add(f); out={c for c in carries if re.search(r'[{,]\s*'+c+r'\s*[:,}]',funcs[f])}
        for g in re.findall(r'\b(\w+)\(',funcs[f]): out|=writes(g,seen)
        return out
    for e in [x['key'] for x in r['events']]:
        entry=' '.join(re.findall(r'^\s+'+e+r': (.+)$',src,re.M))
        w=set().union(*[writes(n,set()) for n in re.findall(r'\b(\w+)\b',entry)]) if entry else set()
        if w and e not in r['root']['transitions']: print(r['region'],e,sorted(w))
PY
#   結果: screen escapePressed [dualCursor] / dualCursorEntryPressed [dualCursor, guideCursorMode] /
#         dualCursorPlaced [dualCursor] / helpEntryPressed [helpLanguage]。fileFlow 0、selection 0
grep -nE "\b(screenLanguage|helpLanguage|rememberedActuals|themePreference|guideCursorMode|dualCursor|propertyPanelWidth)\b" src/use-case/advance-screen-session/text-entry-surfaces.ts   # 0 行
grep -rnE "screen\.dualCursor|ScreenSession\['screen'\]\['dualCursor'\]" src            # 外の部品の読む所
grep -rnE "screen\.dualCursor|screen: \{[^}]*dualCursor|after\.dualCursor" tests          # 試験の読む所（dfc-295 の 201・270 行は別に読んだ）

# 影響
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-249
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py SD-3
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py SF-12
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py T-249 T-250 T-285

# 当てる前の行の数（3862）
git worktree add /tmp/wt origin/integ/batch-4 && (cd /tmp/wt && PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/md-checks.py | grep '^tables=')

# 刷り直し
PYTHONIOENCODING=utf-8 python docs/spec/_source/row_id_prefixes_json_to_md.py
npm run gen:relations

# 検査
bash .claude/skills/spec-graph-check/check.sh
npm run test
```

---

## 14. Reviewer の所見と直し（2026-12-27、頭 `65afb728` の所見。所見の全文は `/mnt/project-files/b-pr237-review/review.md`）

| 所見 | 直し |
| --- | --- |
| H1 `SF-16` の並びが `agentApiEntryPressed` で今と逆になる | `session-effects.ts` を読んで確かめた。`storeAgentApiEnabling` と `raiseNotice` はどちらも番として積む副作用で、並びが実行の順になる。`storeAgentApiEnabling` は保存を断られると、その番の中で断りの通知を上げる（`frame-loop.ts` の 746〜750 行、`writeBrowserStored` の 3 つ目の引数）。並びが逆になると、保存を断られたときに立つ 2 枚の通知の順が入れ替わる。⇒ 利用者に見える違いが出るので、`SF-16` を「根の升 → ステートマシン → 続けて当てた出来事」に変え、今の並びを保った。根の升と升の両方に副作用を持つ出来事はほかに `guideCursorEntryPressed` だけで、その並びは入れ替わるが、2 つの手はどちらも何もしない（5.1 の違い 5） |
| H2 引数を組む関数・運ぶ値を組む関数の受ける物 | `SF-15`・`SF-16` と 5.2 の `SS-9` に書いた（引数: 前の状態・出来事・移った後の状態。運ぶ値: 前の状態・出来事） |
| M1 初期の子へ下りる | `SF-17` に書いた（下りた道の entry も当てる） |
| M2 根の升のガードと根の値を書く関数 | `SF-13`（根の升も前の状態で選ぶ）と `SF-12`（立った根の升があるときだけ呼び、立った升を渡す）に書いた |
| M3 升が 2 つ立つとき・「根の側」 | `SF-13` と `SS-7` に「原稿の順で最初」を書いた。`SS-7` は「葉から外側の親へ」にした |
| M4 `text-entry-surfaces.ts` の 9 個 | 5.3 の表を `screen-surfaces.ts` 10 個と `text-entry-surfaces.ts` 9 個に分け、6 つの表を `screen-values.ts` が合わせると書いた |
| M5 import の輪・`windowHidden` | 5.3 に「道具を引数で受ける関数を出す・`screen-values.ts` から読むのは型だけ」と書き、共有の関数に `windowHidden` と `EXIT_EFFECTS_OF_SHOWN` を足した |
| M6 置き方の決まり・移す途中の型の検査 | 5.3 に組の順の決まりを、5.4 に「移す途中は表で動かす出来事が要る名だけに型の検査を当ててよい」を書いた |
| M7 `SU-3` | 5.2（1 足す）と 5.3（5 足す）に書いた。P1 と S0 のぶつかりは Integrator が解く |
| L1 `in` は下の状態も | `SF-14` に書いた |
| L2 entry が起こす出来事・続けて起こす出来事 | `SF-17` に「exit か entry が起こす」「続けて当てた出来事がまた起こすときも同じ 1 段の中で」を書いた |
| L3 `RA-3` の「だけ」 | 「3 つの表と、ガードの式が呼ぶ名の付いた関数である」にした。試験が字のまま読む次の文は残した |
| L4 `SD-3` の ⭐ | 頭に「共有の関数へ移した領域では」を足した |
| L5 ADR の前の決め・「束」・`RA-8` | ADR の文に前の決めと「束」の中身（`develop` への 1 回の push、GT-2 を 1 回通す単位）を書き、`RA-8` に足すときと移すときの違いを書いた |
| L6 EARS の形 | 4 節の `SF-14` を `When`、`SF-18` を `When` にした |
| L7 `cellOf` | `transitionCellOf` にした（5.2） |
| H3（3 回目）`escapePressed` と直し 1 の順 | 5.5 節に「順の決め」を書いた。`escapePressed` を表で動かす持ち分を S2 から S6 へ移し、S2 と S4 を並べて進められるようにした |
| M9 契約試験の見本 | 5.5 節に、`RA-6` に従って S4 を書かない席が、直し 1 より前の commit で見本を足す、と書いた |
| M10 `ScreenSession` の注の「根の 4 つの値」 | 5.5 節の「表 T-064 の `PI-39`」に、直す文を字のまま置いた |
| M11 直す試験 | 5.5 節の並べを 7 ファイル 10 か所にした |
| M12 手で書いた型 | 5.5 節の手で書く物に、`screen-values.ts:117` を `DualCursorDates` に狭める、を足した |
| L12 `helpEntryPressed` の確かめ | 5.5 節に、S1 の比べに `helpLanguage` と `screenLanguage` が違う組を入れる、と書いた |
| L13 同じ参照 | 5.5 節の `dualCursorDatesIn` に「写さず同じ参照で返す」と理由を書いた |
| L14 EARS の 2 つの要求 | 4 節の `SF-15` と `SF-17` を、それぞれ 2 つの文に分けた |
| F1 で見つかった原稿の抜け（2026-12-27） | 壊れた所を捨てて開く途中（`fileOperationStateMachine.leavingOutBrokenSpots`）に `documentFileRead` が来て、落とすか読み直しの道で保存していない編集があるとき、手書きは `QN-5` を問うが、`confirmationStateMachine` の升は `readingDocumentFile` しか見ていなかった。手書きが正しい（`IMPS-2015` の「開く手順の残り」に `OP-4` の確認が入り、ファイル操作の升は既に `awaitingDiscardAnswer` へ移る）。`in fileOperationStateMachine.leavingOutBrokenSpots` をガードに持つ升を 2 本足した（F1 の枝 `claude/project-thread-63tcjn` の `9ab0304f`）。同じ形の抜け（一方のステートマシンだけが状態を見る所）を、`in` の項を持つ升の全部で探し、ほかに無いことを確かめた |
