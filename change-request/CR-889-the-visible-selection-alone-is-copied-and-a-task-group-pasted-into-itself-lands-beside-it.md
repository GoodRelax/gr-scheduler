# CR-889 —— コピーは画面に見えている選択だけを写し、自分の中へ貼ったタスクグループの写しはコピー元の隣に着く

> 状態: ⭐ **仕様を当てた（コードはまだ）**。 —— 2026-12-13、Projects の Designer のスレッド「コピーと貼り付けの動きを仕様に書く」（枝 `claude/project-thread-gt5lil`、develop `8110d2cc` から）。
> 当てる方針: オーナーの裁定 `JDG-4639`（BGQA57 の問 1 の「a」）と `JDG-4651`（BGQA57 の問 2 の「a」）。どちらも develop の `docs/development-records/rulings.md` に在る。
> 調べ: 調査のスレッド「コピーで別のタスクが貼られる不具合を調べる」の報告（UAT 2026-12-13 の U-06、develop `fbfc46c4`）。原因は、タスクグループパネルで前に選んだタスクグループが、バーを押した後も選ばれたまま残り、`Ctrl` ＋ `C` がタスクグループを先に写すことだった。
> 新しい ID: 要求の行 `IMPS-2044`、場面 `SCN-115`・`SCN-116`、ガード `hasChosenTaskGroups`。2026-12-13 に、当てる前の develop `8110d2cc` と、リモートの枝 `claude/*` 79 本と、開いている PR（#70・#82・#84・#88〜#91）で引いた —— `IMPS-` は `IMPS-2043`（PR #90）まで、`SCN-` は `SCN-114`（PR #89）までが使われ、`IMPS-2044`・`SCN-115`・`SCN-116`・`hasChosenTaskGroups` を使う所は 0 件だった。CR の番号は、develop の最大が `CR-883`、開いている PR が `CR-884`〜`CR-888` を使うので `CR-889`。
> 測った命令: `git grep -hoE "\b(SCN-1[1-9][0-9]|IMPS-20[3-9][0-9])\b" <枝> -- docs/spec change-request`（枝ごと）と、`gh api repos/GoodRelax/gr-scheduler/pulls/<n>/files` の patch の追加行。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「JDG-4639」「JDG-4651」「IMPS-300」「選択」「貼り付け」で引いた）

| 裁定 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-4639` | 人がバーを選ぶと、GRS はタスクグループの選択を外す。人がタスクグループを選ぶと、GRS はバーの選択を外す。画面に見える選択は、いつも 1 種類になる | 本 CR が `FR-085` の `IMPS-2044` と表 T-293 に当てる |
| `JDG-4651` | 貼り先がコピー元かコピー元の配下のとき、GRS は写しをコピー元の直後に、同じ親の子（兄弟）として置く | 本 CR が `IMPS-300` に例外の 1 文として当てる |
| `CR-541` の 11 節 8 行目（2026-09-22 の前に立つ者の判断） | タスクグループと `Task` が両方選ばれたとき、行（タスクグループ）を写す振る舞いを、いまのまま残し、何も書かない | `JDG-4639` が覆した。⛔ 着地した `CR-541` には追補を書かない（規則 02 の 2.5）。本 CR の `FR-033` の RATIONALE が「起こらなくなった」と書く |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`CH-4` / `GL-006`（説明を読まずに使える）。画面で見えている選択と、`Ctrl` ＋ `C` が写すものが食い違うと、人は何が写ったかを貼るまで知らない。UAT では「try1」を写したつもりの人に、タスクグループ「リリース」の部分木が貼られた。自分の中へ貼った写しが同じ名前の入れ子になる件も、人の意図と違う置き場である。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・仕様の重複・食い違い）。
出たこと（重複）: 2 つの選択の関係は `FR-085` の `IMPS-2044` だけが持つ。`SL-1` の RATIONALE と `FR-033` の RATIONALE は `IMPS-2044` を指すだけにした。表 T-023c に行を足さなかった —— `SL-` の行は `generate_help_roster.py` がヘルプへ刷るので、選択の操作でない規則を行にすると画面に出る（`CR-300` の 2 行目と同じ判断）。
出たこと（食い違い）: `FR-085` の RATIONALE の「タスクグループの選択は、描画領域の選択とは別の集合である」は、別の集合のまま正しい。同時に立たないことを次の行に足した。
出たこと（食い違い）: `IMPS-290` の RATIONALE（兄弟として着けるなら深さは変わらない）は、`IMPS-300` の例外と合う。例外の RATIONALE がそれを指す。
出たこと（文の決まり）: 足した文は主語（`GRS`・作成者）と動詞を持ち、代名詞を使わない。条件は「もし … 場合」「… とき」で始めた（EARS）。
出たこと（外に出る名）: 画面の語・`GRS JSON`・`Agent API`・MCP の名・文書の命令（表 T-108）は作らず、変えない。表 T-293 のガード `hasChosenTaskGroups` は内部の名である（生成した型に載るが、外には出ない）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **人の選ぶ操作だけでなく、作ったタスク・置いたコメントボックス・足したタスクグループを GRS が選ぶときも、もう片方の選択を解く。** `JDG-4639` の「画面に見える選択は、いつも 1 種類になる」を不変の条として読んだ。たとえば、タスクグループを選んだままタスクを作ると、GRS は作ったタスクを選び、タスクグループの選択を解く。
2. ⭐ **タスクグループの選択を減らして空にする操作（`Ctrl` ＋クリックで最後の 1 つを外す）では、描画領域の選択に触れない。** ガード `hasChosenTaskGroups` がそれを分ける。不変の条により、そのとき描画領域の選択はもともと空である。
3. ⭐ **`IMPS-300` の例外は、タスクグループを貼るときだけに当てた。** `Task` を単独で貼るときは `IMPS-286` が置き場を決めるので、自分の中へ入れ子になる形が無い。
4. ⭐ **「コピー元の配下」はタスクグループの木の配下（`parentTaskGroupId` をたどって着く子・孫……）とした。** WBS の配下のタスク（`parentTaskUid`）では数えない。
5. ⭐ **写しの写しも同じに扱う。** 2 回目の貼り付けで「準備」を選んだときも、写しは最上位の「リリース」の直後に着く（`SCN-116`）。1 つ目の写しは 1 つ下へ下がる。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 2 つの選択を同時に立てない（人が選んだ側だけが残る） | 表 T-460 の `IMPS-2044`（新）、`FR-085` の RATIONALE | `docs/spec/spec-ch4-01.md` |
| 2 | 状態遷移に、もう片方の選択を解く升を足す | 表 T-293 の根の升 3 つ（`objectsPicked`・`createdTaskSelected`・`createdCommentBoxSelected`）、`selectionStateMachine` の升 2 つ（`taskGroupsPicked`・`createdTaskGroupSelected`）、ガード `hasChosenTaskGroups`（新） | `docs/spec/_source/state-machines.json` → `docs/spec/_assets/tbl-state-machines.md`（生成） |
| 3 | 自分の中へ貼ったタスクグループの写しを、コピー元の直後に兄弟として置く | 表 T-391 の `IMPS-300`、`FR-033` の RATIONALE | `docs/spec/spec-ch4-04.md` |
| 4 | `Ctrl` ＋ `C` は見えている選択だけを写す（`CR-541` の 11 節 8 行目が起こらなくなった） | `FR-033` の RATIONALE | `docs/spec/spec-ch4-04.md` |
| 5 | 描画領域の選択の側から `IMPS-2044` を指す | 表 T-023c の `SL-1` の RATIONALE | `docs/spec/spec-ch4-04.md` |
| 6 | 場面（Gherkin） | `SCN-115`・`SCN-116`（新） | `docs/spec/08-10-test.md` |
| 7 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

### 1.1 足した要求（EARS）

| 行 | 文 |
| --- | --- |
| `IMPS-2044` | 作成者がタスクグループパネルでタスクグループを選んだとき、`GRS` は、描画領域の選択（`FR-081` の 表 T-023c）を解除すること。<br>作成者が描画領域で対象を選んだとき（表 T-023c の `SL-2` 〜 `SL-5`・`SL-7a`、`Ctrl` ドラッグのコピーを離したときの 表 T-308 の `CY-8` を含む）、`GRS` は、タスクグループの選択を解除すること。<br>`GRS` は、タスクグループの選択と描画領域の選択の両方に、同時に何かを含めないこと（作ったタスク・置いたコメントボックス・足したタスクグループを選ぶときも同じ —— 表 T-293）。 |
| `IMPS-300`（足した 2 文目） | 選んでいるタスクグループが複製元のタスクグループそのものか複製元の配下である間、タスクグループを貼り付けたとき、`GRS` は、複製したタスクグループの根を、複製元と同じ親の子（複製元が最上位なら最上位）とし、兄弟の並びで複製元の直後に置くこと（`IMPS-300` のただ 1 つの例外）。 |

### 1.2 表 T-293 に足した升

| どこ | 出来事 | 升 |
| --- | --- | --- |
| 根 `selection` | `selection/objectsPicked` | → 自己 [`hasPickedObjects`]（`chosenTaskGroups` を空にする）<br>それ以外 → — |
| 根 `selection` | `selection/createdTaskSelected` | → 自己（`chosenTaskGroups` を空にする） |
| 根 `selection` | `selection/createdCommentBoxSelected` | → 自己（`chosenTaskGroups` を空にする） |
| `selectionStateMachine` の `objectsSelected` | `selection/taskGroupsPicked` | → `nothingSelected` [`hasChosenTaskGroups`（`event.chosenTaskGroups.length > 0`）]<br>それ以外 → — |
| `selectionStateMachine` の `objectsSelected` | `selection/createdTaskGroupSelected` | → `nothingSelected` |
| `selectionStateMachine` の `nothingSelected` | `selection/taskGroupsPicked`・`selection/createdTaskGroupSelected` | 扱わない（`unhandled` に `ignore` で足した） |

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

```
誘導部分グラフ（FR-033 FR-085 FR-081 T-293 T-391 T-460 T-023c SL-1 HF-14 CM-28 DU-2）:
  種 11 / 11、種の間の辺 15、閉路 2
    大きさ 2 : DU-2 FR-033
    大きさ 3 : FR-081 FR-085 SL-1
  → 閉路 FR-081・FR-085・SL-1 のうち、本 CR が書いたのは FR-085（表 T-460 と RATIONALE）と SL-1 の RATIONALE で、1 度の走査で書いた
  → DU-2 は読んだだけで変えていない
impact.py（深さ 2）: FR-033 は要求 7 件 / 参照 64 箇所、FR-085 は要求 17 件 / 参照 70 箇所、
  表 T-293 は指す要求 3 件・2 次 16 件・要求以外 5 件、表 T-391 と表 T-460 は指す要求 0 件
⚠️ IMPS の行はグラフの対象ではない（induced.py が「not objects of the specification」と答えた）
外部契約（GRS JSON・Agent API・MCP・文書の命令 CM-28）: 変わらない
画面の語: 変わらない
```

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| （書かれていない振る舞い）タスクグループと `Task` が両方選ばれたとき、`Ctrl` ＋ `C` はタスクグループを写す（`CR-541` の 11 節 8 行目） | 両方は選ばれない（`IMPS-2044`）。`Ctrl` ＋ `C` は見えている側だけを写す |
| （書かれていない振る舞い）コピー元を選んだまま貼ると、写しはコピー元の子になる | 写しはコピー元の直後の兄弟になる（`IMPS-300` の例外） |

## 4. 数（予測 → 実測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数を、当てる前（develop `8110d2cc`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| rows | ＋1（`IMPS-2044`） | 3617 | 3617 | 外れ —— `md-checks.py` の `rows=` は `IMPS-` の行を数えない（`IMPS-2044` を足しても動かなかった）。数え落としではない |
| uids | 変わらない | 232 | 232 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |

## 5. 試験

`SCN-115`（先に選んだタスクグループは、後でバーを選ぶと外れ、コピーされない。逆向きも）と `SCN-116`（コピー元の中へ貼ると、写しはコピー元の直後に着く。配下を選んだときも）を足した。

⚠️ 本 CR は試験のコードを変えない。Implementer が直す試験と足す試験:

- `tests/unit/h4-several-copied-tasks-paste-back.test.ts:106` の「CR-541 section 11 row 8: one task group and two Tasks chosen -> the task group is copied」は、`IMPS-2044` で起こらない形を固定している。`copiedForPasteOf` の単体としては入力が組めてしまうので、題を `IMPS-2044` に合わせて改め、「2 つの選択は同時に立たない」ことを選択の状態遷移の側で確かめる試験に置き換える（`JDG-4639` の「試験 h4 の 106 行目を改める」）。⛔ 消して緑にしない。
- 調査のスレッドの再現の試験（`/mnt/project-files/copy-pastes-other-task/zz-repro-copy-picks-stale-task-group.test.ts`、いまは赤 1）を `SCN-115` の試験として tests/ に入れ、緑にする。
- `IMPS-300` の例外: コピー元を選んで貼る・コピー元の配下を選んで貼る・コピー元が最上位のとき・コピー元と無関係のタスクグループを選んで貼る（原則どおり子になる）の 4 つ。

## 6. 検査の赤と、統合役に頼む基準線

- 当てる前の `check.sh` は `58` だけが赤（クラウドに `msedge` が無い）。
- ⚠️ 当てた後は、表 T-293 の原稿を変えたので、次の 2 つが赤になる。どちらもクラウドでは直せない:
  1. `docs/spec/_assets/fig-sm-selectionStateMachine.svg` の図が古い（`npm run machines`）。図を描き直すには `drawio-uml` のスキルと Graphviz と draw.io が要り、クラウドに無い。⇒ **Integrator が手元の PC で `npm run machines` を打って描き直す。**
  2. `src/use-case/advance-screen-session/selection-values.ts`（生成した型）が原稿と違う（`npm run machines:types:check`）。Designer はコードを変えないので、生成し直していない。⇒ **Implementer が `npm run machines:types` で生成し直し、同じ波で状態遷移の実装を当てる**（規則 02 の 3.5「原稿の行は、それを読むコードと同じ巡で着地させろ」）。
- 当てた後の `check.sh` の赤は `27 46 58 60 69 97`（2026-12-13 に測った。下の 46 は直した後に `check-line-breaks.py` だけを走らせ直して緑）:
  - `27`: 上の 1 と 2。
  - `60`・`69`: 2 の続き。生成した型が原稿と違う間は、`screen-values.ts` ほかの生成した囲いが「証明された生成物」と数えられず、手書きとして測られる（`isSameArm` の枝 23・`ZOOM_END_BY_ENTRY`）。develop `8110d2cc` の木では、同じ 2 つの検査が緑だった。Implementer が `npm run machines:types` を打てば消える見込みである。
  - `97`: `below-unbuilt` が 387 → 388。`IMPS-2044` を実装する所がまだ無いため。Implementer の波で 387 に戻る。
  - `58`: クラウドに `msedge` が無い（いつもの赤）。
- 単体試験（`npm test`、2026-12-13 に当てた木で）: `Tests  53 failed | 63663 passed | 53 expected fail | 24 skipped | 10 todo (63803)`。赤の 53 はすべて、原稿の表 T-293 とコードを突き合わせる契約の試験である —— `tests/contract/state-machine-selection.contract.test.ts` 48、`tests/contract/cr-767-wave-3-generated-judgments.contract.test.ts` 3（`hasChosenTaskGroups` の場面と `SELECTION_GUARDS`）、`tests/contract/cr-767-wave-2-composites-and-the-panel-rung.contract.test.ts` 2（ガードの名の和と、ガードの総数 72 → 73）。原稿が先に進み、コードがまだ追っていない赤であり、Implementer が状態遷移を実装し、型を生成し直すと緑になる。総数 72 を 73 に改めるのも Implementer の波である。⛔ 消す・飛ばす・弱めることで緑にしない。
- ⇒ 本 CR の PR は、Implementer の PR（本 CR の枝から切る）と一緒に develop へ入れる。本 CR の PR だけを先に入れると、`gen:check` が赤になる。

## 7. 再現の手順

```bash
export PYTHONIOENCODING=utf-8
python .claude/skills/spec-graph-check/induced.py FR-033 FR-085 FR-081 T-293 T-391 T-460 T-023c SL-1 HF-14 CM-28 DU-2
python .claude/skills/spec-graph-check/impact.py FR-033
python .claude/skills/spec-graph-check/impact.py FR-085
python .claude/skills/spec-graph-check/impact.py T-293
bash .claude/skills/spec-graph-check/check.sh
npm run gen:check
```

## 8. 残すもの（本 CR の外）

- コード（Implementer、新しい DFC の行で追う）:
  - `src/use-case/advance-screen-session/selection-values.ts:176` の `onObjectsPicked` が、対象を選んでも `chosenTaskGroups` を空にしない。`createdTaskSelected`・`createdCommentBoxSelected` も同じ。
  - `src/framework/single-html-shell/action-carry-out.ts:292` の `chooseTaskGroup` が、描画領域の選択を外さない。`createdTaskGroupSelected` も同じ。
  - `src/framework/single-html-shell/copy-and-paste.ts:143` が、`chosenTaskGroups[0]` を `parentTaskGroupId` にそのまま入れる。コピー元かその配下のときは、コピー元の親を入れ（最上位なら省き）、写しの根をコピー元の直後に並べる。
- ⚠️ 兄弟の並び: いまの `CM-28` は、写しの根に複製元の `siblingIndex` をそのまま写し、`AT-55` は同じ値の並べ方を決めていない（コードは配列の順で並べ、写しは配列の後ろに足されるので、いまはコピー元の直後に出る）。`IMPS-300` の例外の「直後」が並べ方の偶然に頼らないよう、Implementer は貼り付けの書き込みで後ろの兄弟の `siblingIndex` を 1 つずつ送るか、`AT-55` に `AT-26` と同じ「同じ値なら配列の順を保つ」を足す CR を別に立てるかを選ぶ。後者は `GRS JSON` のスキーマの説明（外に出る文）を変えるので、オーナーの裁定が要る。
- `IMPS-301`（何も選んでいない間の貼り付け先）は、「描画領域の対象だけを選んでいる間」にタスクグループを貼るときを名指していない（コードは最上位に置く）。`IMPS-2044` で、タスクグループを写してからバーを選ぶと、この形がふつうに起こる。文を「タスクグループを 1 つも選んでいない間」に直すかどうかは、次の CR に回す。
- タスクグループを 2 つ以上選んでコピーしたときの扱い（コードは `copiedForPasteOf` が null を返して `RS-27` で断る）が、仕様の文に無い（PR #92 のレビューの「ついで」）。
- 写しのタスクグループにハイパーリンク（`AT-214`・`AT-215`）を写すことを `DU-2` に書く件（BGQA57 の問 2 の注）。オーナーの裁定の行がまだ無いので、本 CR では書かない。

## 9. PR #92 のレビュー（スレッド「PR 92 の仕様を確かめる」）への対応

| 指摘 | 対応 |
| --- | --- |
| 1 用語（表 T-391 は「複製元」） | `IMPS-300` の例外と RATIONALE を「複製元」「複製したタスクグループ」に揃えた |
| 2 EARS（When と If が混ざる） | 「選んでいるタスクグループが … である間（While）、タスクグループを貼り付けたとき（When）」の形にした |
| 3 `IMPS-2044` の列挙に `CY-8` が無い | 列挙に 表 T-308 の `CY-8` を足した（表 T-293 の `objectsPicked` の出どころと揃う） |
| 4 `SCN-116` の 2 回目の並び | 「1 つ目の写しの前」と、最上位の 5 つの並びを Then に書いた。`@FR-085` の札は足さない —— `SCN-116` が確かめるのは貼り付けの置き場（`FR-033`）だけで、選択の規則（`FR-085`）は `SCN-115` が確かめる |
| ついで（2 つ以上のタスクグループを選んだコピーが仕様の文に無い） | 本 CR の外。8 節に残す |
