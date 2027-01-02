# CR-921 —— 業務の規則を内の層へ移し、1,000 行を超えるファイルを割る（仕様）

> 状態: ⭐ **仕様（Designer の PR）を当て、PR 198 のレビュー（波 1 と残り）を当てた。** PR 198 の 2 回目のレビュー（R1〜R6）も当てた。手で書いた src の移しと割りは 8 節の 9 つの波（1a・1b・1c・2a・2b・2c・3a・3b・3c）の Implementer が行う。2026-12-26、Projects の Designer のスレッド。
> 枝: `claude/project-thread-aapmjk`。PR 195（`CR-919`、頭 `61ee792e`）の上に切り、レビューを受けて PR 195（`da8ef674`）・PR 193（`98c39cbc`）・PR 187（`bc20cdce`）を合わせた。波 1 を切る頭は本 PR の頭 1 つである（8 節）。develop `4771f1b4` を含む。
> 決まり: BGQA102 の問 1 の a（内へ出せない純粋な関数は今のファイルに残し、名と理由を仕様に書く）、`JDG-695`（手書きの行が 1,000 を超える src のファイルは割る。検査 100）、`JDG-4153`（コードの大きさと層の負債は β の前に直す）、`JDG-4775`（BGQA86 の問 1 の a: 1,000 行を超える 14 ファイルは全部 β の前に割る）、BGQA86 の問 4（期限切れの SHOULD 13 件は全部 β の前に直す。RVF-49 を含む）、`JDG-4294`（内の名は席が決めてよい）、`JDG-4777`（検査の基準線を問わずに上げる決まりは 2026-12-26 で終える）。**残る問いは 0。** 席が決めたことは 0 の ③（覆してよい）。
> 新しい ID: 表 T-075 の `UF-258`〜`UF-294`（37 行）、表 T-063 の `UT-20`〜`UT-22`。当てる前（`61ee792e` の木と、開いている PR 172〜199 の枝）に、どの ID も docs・src・tests・tools に書かれていないことを `grep -rn` で確かめた。最初の版が足した `UD-6` は、レビューを受けて取り下げ、BGQA102 の問 1 の a（2026-12-26）を受けて「内へ出せない純粋な関数」の例外として書き直した（表 T-276 は 6 行。`UD-6` は develop に入っていない ID なので、同じ ID を使う）。
> 材料: `/mnt/project-files/b-layer-name-audit/beta-remaining-work.md` の 1.2（RVF-49）・1.3（A-2・A-3・A-5）・1.4（S-0〜S-4）、`/mnt/project-files/b-layer-name-audit/layer-name-audit.md`、レビュー `/mnt/project-files/b-pr198-review/`、本 CR の数え方の道具と出力 `/mnt/project-files/b-cr921/`。

**触ってよいファイル（本 PR。ほかは読むだけ）**: 本 CR、`docs/spec/spec-ch5-01.md`、`docs/spec/_source/components.json`（辺 1 本）、`docs/development-records/changelog.md`、`npm run gen` の出力（`tbl-row-id-prefixes.md`・`source-relations.json`・`test-inventory.md`・`public-entry-index.md`）、生成器が書いた空のユニット 37、生成器の雛形 `tools/generate_unit_tree.py`、検査 33 の数 `.claude/skills/spec-graph-check/audit-ch5.py`、検査 24 が読む開発の記録 `docs/development-records/history/W4-adapter.md`・`W5-framework.md`、合わせた PR 195・193・187 の差分（取り込みだけ）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の照らし合わせ（1 件 1 行）

| # | 裁定・指摘 | 決めたこと | 当てた所（本 PR） | 波 |
|---:|:---|:---|:---|:---|
| 1 | `JDG-695`・`JDG-4775` | 1,000 行を超える src のファイルは全部 β の前に割る | 表 T-075 に割った先の行（6 節）。`mcp-relay-server.ts` は `CR-916` が 979 行に割ったので、残りは 13 本 | 1b・1c・2a・3a・3b |
| 2 | `JDG-4153`（行 12「コードの大きさと層」） | 画面の側の規則と純粋さの印を β の前に直す | 殻の 8 ユニットと `UF-226` の規則の行き先（5 節） | 1a・2a・2b・3a・3b |
| 3 | 点検 A-2 | 4 ユニット（日程抽出で描くタスク・ウィンドウの置き場・表示の場所・遅延診断の保持）の規則を内の層へ移す | `UF-284`・`UF-285`・`UF-286`・`UF-287`、`UF-194`。検査 105 の名簿が A-2 に数える `UF-226` も同じ巡で移す（`UF-292`）。外の名の解き方は 5.1 | 1a・2b・3b |
| 4 | 点検 A-3 | 4 ユニット（ファイルの流れ・開くときの取り込み・告げる理由・取次がページを受ける判定）の規則を移す | `UF-288`・`UF-289`・`UF-293`・`UF-290`、`UF-11` の WBS の部分木の落とし（`CD-1`） | 2a・3a |
| 5 | 点検 A-4 | `Framework` に `pure` のユニットを置かない（表 T-060 の `LY-5`） | `UF-226`・`UF-243`・`UF-245` が退くと、検査 105 の名簿の 4 行のうち 3 行が消え、残る `UF-225` は `non-pure` になる | 1a・2a・3a |
| 6 | 点検 A-5 | `CP-25` の責務の欄を 1 文にし、並べた仕事を表 T-075 へ移す | `CP-25` の欄（4 節）、`UF-240` にフレームの先頭の計算を移した | 無し |
| 7 | RVF-49・BGQA86 の問 4 | pure と non-pure を別のファイルに分ける。全部直す | 両方を持つ 61 ファイルの全部を波に入れた（7 節）。内へ出せない純粋な関数は、ファイルと数と理由を 7 節に書いた | 全部 |
| 7a | BGQA102 の問 1 の a | 内へ出せない純粋な関数は今のファイルに残し、名と理由を仕様に書く | 表 T-276 の `UD-6`、表 T-075 の 7 行の注（7 節） | 全部 |
| 8 | `JDG-4294` | 内の名は席が決めてよい。名だけを見せた別の AI で確かめる | 新しいファイル名 37。レビューが名だけを見せた確かめを行い、通じない 6 つと「place」の 2 つの意味を出した。14 節のとおり付け直した | 全部 |
| 9 | `JDG-4777` | 検査の基準線を問わずに上げない | 本 PR は基準線を 1 つも上げていない。検査 55 の赤は雛形を直して 0 に戻した（② の 4 つ目） | 無し |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-3`（軽快に動かす）—— 画面のどの動きも、殻（`SingleHtmlShell`）に散った規則でなく、内の層の 1 か所の規則で決まる。β の後に動きを直す人は、1,000 行を超えるファイルを読まずに、規則を持つ 1 ユニットを読む。
- `CH-11`（日程管理の基本の機能を備える）と `CH-8`（人の画面と同じ操作を AI へ開く）—— ファイルを開く・保存するの規則（`UF-289`・`UF-293`）と、取次がページを受ける判じ（`UF-290`）を、試験が殻を起こさずに確かめられる純粋なユニットに置く。
- ⚠️ 画面・GRS JSON・Agent API の名と振る舞いは変えない。本 CR が前へ進めるのは、上の課題を β の後も壊さずに保つ力である。

### ② レビュー観点のどの条項を当て、何が出たか

規則 07 の R2（SRP・在り処が 1 つ・層ごとの名前）、R7（純粋性・構造。`LY-5`・`UD-1`〜`UD-5`）、表 T-061 の `LR-1`〜`LR-6`、NDD（命名する人・名だけを見せた確かめ）、規則 02 の 1 節と 3.5、規則 04 の 5 節と 6 節、規則 07 の文の決まり。

- R2（SRP）: `CP-25` の欄が仕事を 7 つ並べていた（A-5）。欄を 1 文にし、ユニットごとの持ち分は表 T-075 の各行が持つ。
- R7（`LY-5`）と RVF-49 の食い違い: `Framework` の純粋な側を別のファイルにすると、`Framework` に `pure` のユニットができて `LY-5` に背く。2 つを両方満たすのは、純粋な関数を内の層へ出すことだけである。ブラウザーと殻の値を読む純粋な関数は、殻の型を写さずには内へ出せない。最初の版は内へ出せない関数を `UD-6` の例外にしたが、レビュー（H4・H5）とオーナーの「全部直す」を受けて取り下げた。内へ出せない関数は、7 節でファイルと数と理由を書き、持ち主に問うた。持ち主は BGQA102 の問 1 で a（今のファイルに残し、名と理由を仕様に書く）を選んだので、表 T-276 に `UD-6` を書き、残す関数の名と理由を表 T-075 の行に書いた。
- `LR-1`〜`LR-6`: 外の名の解き方を 5.1 の表に全部載せた。内から外を読む形は 1 つも選ばない。⭐ 辺は 1 本だけ足す: `AdvanceScreenSession` → `ApplyDocumentChange`（書き込みの断り `PlanRefusal`・`ReplacementRefusal` を告げる理由へ写す。UseCase の間で、`ApplyDocumentChange` から `AdvanceScreenSession` へ届く道は無く、循環しない）。最初の版の「辺を足さない」は誤りだったので直した。ほかの移しは、今ある辺と引数と定義の移しで足りる。
- 出たこと（生成器）: `tools/generate_unit_tree.py` の雛形が、役の行のあとに 6 行の説明を書いていた。検査 55（裁定 17、`JDG-62`）は説明の行を形の違反に数え、空のユニット 36 で 252 件、木の注の割合で 218 件が赤になった。雛形から説明の 6 行を除き、役の行と 3 つの札だけを書くようにした。検査 24 が「手を付けていない」を雛形と 1 字ずつ比べるので、手で削る道は使えない。
- 出たこと（検査 33）: `audit-ch5.py` は表 T-063 の行の数を自分で持つ。19 → 22 にし、変更の記録の「2 つより多いユニットを持つ」の文の数も表 T-075 に合わせた。
- 規則 02 の 3.5: 本 PR が src に足すのは空のユニット 37 だけで、手で書いた src は合わせた PR の差分のほかに 1 行も変えない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

画面と AI から見て何も変わらない。変わるのは src の置き場だけである。

1. ⭐ **取次がページを受ける判定（`UF-245`）の行き先を `McpToolTranslator`（`Adapter`）にした（`UF-290`）。** 取次のプロセスに UseCase は無く、`McpRelayServer` → `McpToolTranslator` の辺は今ある。時間で一定の鍵の比べ `isSameKey`（`node:crypto`）とログの行は `mcp-relay-server.ts` に残し、`UF-290` は鍵が合ったかを引数で受ける（5 節の M8）。MCP の初期化とスキーマの答えの形も `UF-291` へ移す。
2. ⭐ **ウィンドウの置き場（`UF-285`）を `ScreenRenderer` に置いた。** 置き場の型（窓の状態）は `ScreenRenderer` が持つ。`EscapeTarget` は `AdvanceScreenSession` の入口が `WindowName` と同じ形で出し直す（5.1）。
3. ⭐ **表示の場所の選び（`UF-286`）を `InputCommandTranslator`（`Adapter`）に置いた。** 範囲が使う名（ズームの段と上下限・深さを当てた設定・`InputContext`）の持ち主であり、`ShowRange`・`ScheduleLayout`・`ScreenRegions`・`Document`・`EditDocument` への辺を既に持つ。`AdvanceScreenSession` にも `ShowRange` にも、辺を 4 本以上足さずには置けない（レビューの H1）。点検 A-2 の言う UseCase ではないが、`Framework` から出す目的（`LY-5`）は満たす。
4. ⭐ **遅延診断の保持（M4）を 2 つに分けた。** 結果を文書から組んで移す側は `RunDelayDiagnostics` の `UF-287`（`delayDiagnosisOf` の持ち主で、`Document`・`Schedule` への辺を持つ）、窓と入口の側は `ScreenRenderer` の `UF-194`（`DelayDiagnosticsReportWindow`・`IconId` の持ち主）へ。`AdvanceScreenSession` に置くと、`Adapter` の型を読むことになる（レビューの表の ⛔）。
5. ⭐ **辺は 1 本だけ足す**（② の 3 つ目）。値を引数で受ければ足りる所は引数にした。表に無い外の名が波の途中で出て辺が要るときは、波の席が止まって頼む。
6. ⭐ 退くユニット（`UF-226`・`UF-243`・`UF-245`）の行は、本 PR では消さず「退く」の注だけを書いた。行と名簿の行は、中身を移す波が同じ commit で消し、ID を `retired.py` に入れる。先に消すと、検査 18 が src と表 T-075 の食い違いで赤になる。
7. ⭐ 新しいファイル名 37 は席が決めた内の名である（`JDG-4294`）。14 節の付け直しも席が決めた。

---

## 1. 版

| 何 | 今 | 後 | 理由 |
|:---|:---|:---|:---|
| Agent API | 2.0.0（`CR-919`） | 変えない | 名と形を変えない |
| GRS JSON | 1.1.0 | 変えない | キーと値を変えない |
| `grsApp`・`grsRelay` の BuiltAt | — | 波ごとに Integrator が上げる | 中身の移しで出力の JavaScript が変わる |

## 2. 本 PR が当てたもの

| ファイル | 中身 |
|:---|:---|
| `docs/spec/spec-ch5-01.md` | 表 T-075 に `UF-258`〜`UF-294` の 37 行と、移す先と退く注（`UF-11`・`UF-19`・`UF-25`・`UF-28`・`UF-30`・`UF-36`・`UF-64`・`UF-67`・`UF-71`・`UF-81`・`UF-98`・`UF-106`・`UF-161`・`UF-165`・`UF-182`・`UF-184`・`UF-187`・`UF-194`・`UF-198`・`UF-225`・`UF-226`・`UF-227`・`UF-233`・`UF-240`・`UF-243`・`UF-245`・`UF-280`）。表 T-063 の `UT-4`〜`UT-8`・`UT-10`〜`UT-13`・`UT-17`〜`UT-19` に割った理由、`UT-20`〜`UT-22`。表 T-074 の `SU-3`（235 → 272）。`CP-25` の責務の欄。表 T-276 の `UD-6`（BGQA102 の問 1 の a で書き直した）。7 ファイルの行に残す関数の名と理由 |
| `docs/spec/_source/components.json` | 辺 `AdvanceScreenSession` → `ApplyDocumentChange`（1 本） |
| `docs/development-records/changelog.md` | 1 行（版 `20261226T065546Z`）と、0.29 の行の「2 つより多いユニット」の数 |
| `tools/generate_unit_tree.py` | 雛形を役の行と 3 つの札だけにした |
| `.claude/skills/spec-graph-check/audit-ch5.py` | 表 T-063 の行の数 19 → 22 |
| `docs/development-records/history/W4-adapter.md`・`W5-framework.md` | 空のユニットの行（`⬜ 未着手`、波と元のファイル） |
| 生成物 | 空のユニット 37、`tbl-row-id-prefixes.md`（`UF` 235 → 272、`UT` 19 → 22）、`test-inventory.md`・`public-entry-index.md`（合わせた PR の分） |

⚠️ 図（`fig-components` と `view-*`）は draw.io の道具が要るので、クラウドでは作り直していない。辺を 1 本足したので、Integrator が手元で `npm run gen:components` を走らせる（11 節）。

## 3. 影響（`impact.py` と `induced.py`。本枝の木）

| 表 | 指す要求（前 → 後） | 2 次 |
|:---|---:|---:|
| 表 T-062 | 1 → 1 | 28 → 28 |
| 表 T-075 | 4 → 4（`FR-071`・`FR-153`・`FR-039`・`NFR-002`） | 36 → 36 |
| 表 T-063・T-074・T-276 | 0 → 0 | 0 |

`induced.py T-062 T-063 T-074 T-075 T-276 CP-25`: 種 6 / 6、種の間の辺 0 → 1（`CP-25` の欄が表 T-075 を指す）、循環 0。要求の文は 1 つも変えていない。数（予測 → 実測）は 10 節。

## 4. 数え直し（`61ee792e` の木。材料の表は `e2f13ed7`）

| 何 | 材料の表 | 測り直し | 命令 |
|:---|:---|:---|:---|
| 手書きの行が 1,000 を超えるファイル | 14 | **13**（`mcp-relay-server.ts` は `CR-916` で 979） | `check.sh` の検査 100 |
| pure と non-pure の両方を持つファイル | 64 | **61**（`Framework` 57・`Adapter` 3・UseCase 1。本 PR の頭でも 61） | 13 節の `both.py`。レビューの `mixed.mjs` は 62（前置きの注のどこかに `@purity` があれば数える）。最初の版の 65 は、`semi-pure` と組むファイルも数えていた |
| 検査 105 の名簿（`Framework` の `pure`） | 4 | 4 | `framework-pure-units-roster.txt` |

`CP-25` の責務の欄（A-5）:

| 前 | 後 |
|:---|:---|
| 起動・結線・フレーム・画面の矩形とレイアウトと幾何の計算・保存しない値の保持・`SnapshotSource` と `AppShellSource` の実装を並べた欄 | ページを起動して結線し、保存しない画面とセッションの現在値を保持してフレームを回し、`SnapshotSource` と `AppShellSource` を実装する（ユニットごとの持ち分は 表 T-075 の `UF-47`・`UF-48`・`UF-123`・`UF-240` ほか）。画面の矩形とレイアウトと幾何の 1 回の計算は `UF-240` へ移した |

開いている PR と波のファイルの重なり（`gh api repos/goodrelax/gr-scheduler/pulls/<n>/files`、2026-12-26）:

| PR | 重なるファイル | 波 |
|:---|:---|:---|
| 185 | `agent-api-members.ts` | 3a |
| 187・193・195（`da8ef674`、188・190・196 を含む） | 本 PR の枝に合わせた | — |
| 197（JDG-320、頭 `b978473b`） | `item-grab.ts` の `commentBoxShiftWrite`（1b が `annotation-grab.ts` へ移す範囲 586–662 の中）、`edit-task.ts`・`edit-document.ts`（2a の M6 の行き先） | 1b・2a（PR 197 を PR 195 の上へ載せ直して先に入れる） |
| 199（用語） | `spec-ch5-01.md` の表 T-063（`UT-4`〜`UT-22`）、遅延診断の契約試験 4 本の引用 | 本 PR（後に入る側が解く）、3b |
| `CR-919` の波 A・B（未着手） | 波 A: `delay-diagnostics.ts`・`delay-diagnostics-report.ts`・`delay-diagnostics-hold.ts`。波 B: `agent-api-members.ts`・`mcp-relay-server.ts`・`relayed-call.ts` | 3a・3b |
| 201（`CR-919` の波 A、頭 `3d734d68`） | `delay-diagnostics.ts`・`delay-diagnostics-report.ts`・`delay-diagnostics-hold.ts` ほか。波 A は `UF-272` `implied-parent-derivation.ts` と `UF-258` `delay-fix-tables.ts` へ一部を先に出す見込み（頭 `3d734d68` の説明と差分には、先に出した関数はまだ無い）。`tools/generate_entity_types.py` の `FINDING_LAYERS` を広げる | 2b・3b（8 節） |

## 5. 規則の行き先（A-2・A-3、`UD-4` の範囲は `61ee792e` の行）

| # | 元（ユニット） | 範囲 | 行き先 | 波 |
|:---|:---|:---|:---|:---|
| M1 | `shown-tasks-hold.ts`（`UF-198`） | 44–231 | `UF-284` `AdvanceScreenSession` `schedule-filter.ts` | 1a |
| M2 | `tool-windows-hold.ts`（`UF-227`） | 59–234、263–393、415–496 | `UF-285` `ScreenRenderer` `tool-window-arrangement.ts` | 1a |
| — | `screen-session-queries.ts`（`UF-226`） | 25–181（全部） | 読み手は `UF-292` `AdvanceScreenSession` `session-readings.ts`。残りは 5.1 の表。`UF-226` は退く | 1a |
| M3 | `view-place.ts`（`UF-161`） | 33–228、268–275 | `UF-286` `InputCommandTranslator` `view-place-choice.ts` | 2b |
| M4 | `delay-diagnostics-hold.ts`（`UF-233`） | 45–119 | 48–74 → `UF-287` `RunDelayDiagnostics` `held-delay-diagnosis.ts`。78–118 → `UF-194` `ScreenRenderer` `delay-diagnostics-report.ts` | 3b |
| M5 | `document-file-flow.ts`（`UF-165`） | 書く字 226–236、272–285、332–338 → `UF-289` `DocumentCodec` `saved-file-encoding.ts`。文書の設定の既定 194–215 → `DocumentSettings` の既定の値を持つユニット（`SETTINGS_DEFAULTS` を持つ `document-settings.ts`）。直しの束が立っているかの判じ `isFixBundleStanding`（428–431）→ `UF-4` `EditHistory` `edit-history.ts`（5.1）。束の形 `LandedFixBundle`（419–423）と `HeldNow`（425）は殻に残す。436–450 → 5.1 の表。開く流れ 627–982 → `UF-277` `SingleHtmlShell` `document-open-flow.ts`。2 つの `Adapter` の語を結ぶ `extensionOfForm`・`saveFormOfExportFormat`（183–190）と、`suggestedFileNameOf`・`chosenFileSave`・`isOverwritableOpenedFile`・`importedFormatOf`・`incomingFileOf`・`documentAsOpened` は殻に残す | 左 | 2a |
| M6 | `document-intake.ts`（`UF-243`） | 57–122、155–162 → `UF-293` `DocumentCodec` `opened-file-decoding.ts`。136–154（WBS の部分木の落とし `CD-1`）→ `UF-11` `edit-task.ts`（`DEFAULT_TASK_GROUP_NAME` は殻が引数で渡す）。`withUnusableDatesDropped` は殻が組む。`UF-243` は退く | 左 | 2a |
| M7 | `outcome-notices-and-questions.ts`（`UF-225`） | 94–249 | `UF-288` `AdvanceScreenSession` `outcome-notice-reasons.ts`（5.1 の表）。`overwriteQuestionAskersOf` は残り、`UF-225` は `non-pure` になる | 2a |
| M8 | `page-admission.ts`（`UF-245`） | 51–132、160–179、185–252 | `UF-290` `McpToolTranslator` `relay-page-admission.ts`。⛔ `isSameKey`（180–184、`timingSafeEqual`）は範囲の外 —— `mcp-relay-server.ts` へ移し、`pageAdmissionOf` は鍵が合ったか（真偽）を引数で受ける。ログも `mcp-relay-server.ts` へ。`UF-245` は退く | 3a |
| — | `mcp-relay-server.ts`（`UF-187`）の MCP の答え | 95–116、214–225、738–845 | `UF-291` `McpToolTranslator` `mcp-protocol-answers.ts` | 3a |

### 5.1 外の名の解き方（レビューの H1・H3 への答え）

`perdecl.mjs`（`/mnt/project-files/b-cr921/`。TypeScript 6 の構文木で、範囲の中の頂の段の宣言ごとに、import した名と範囲の外の宣言の名を出す）で数えた。`61ee792e` の行。

解き方は 3 つだけを使う。**引数**＝外の値を殻が渡し、移した関数は引数で受ける。**定義を移す**＝外の名の定義（型・定数）を移す先か名の持ち主へ移すか、移す先の語彙の型で書き直す（殻は読み返すか、自分の別名を残す）。**殻に残す**＝関数を殻に残す（7 節の「内へ出せない」に数える）。⛔ 内から外を読む形（UseCase から Adapter・Framework、Adapter から Framework）と、同じ層の循環（`FileGateway` ↔ `DocumentCodec` ほか）は選ばない。

| 移す物 | 外の名 | 名の持ち主（層） | 解き方 |
|:---|:---|:---|:---|
| M1 | `Schedule`（`Document['scheduleData']` の別名） | 殻の別名 | 定義を移す —— `UF-284` は `Schedule` の `ScheduleData` で書く（辺は今ある） |
| M1 | `TableViewsHeld`・`TableViewChanges`・`NO_UIDS` | 殻（`shown-tasks-hold.ts` の 26–42 行） | 定義を移す —— `UF-284` に置き、殻と `tool-windows-hold.ts` は読み返す |
| M1 | `tableViewWrites` の `Document`・`settingsOf(document)`・`shownTasksRevealWrites(document, …)` | `Document`（Entity、辺が無い） | 引数 —— `UF-284` は窓の書き込み（`tableWindowEditOf` の並び）と表示に戻ったタスクの UID（`tasksShownAgain`）を、`DocumentSettings` と `ScheduleData` を引数に受けて返す。`shownTasksRevealWrites` と 2 つの並びをつなぐ 2 行は殻に残す。`DocumentCommand` は `EditDocument` から読む |
| M1 | `scheduleFilterLetGoOf`（`viewWithFilterOff` が使う） | 殻（`resource-list-window.ts`） | 引数 —— `viewWithFilterOff` は離した後の日程抽出の値を引数で受ける |
| M2 | `WindowName`・`EscapeTarget` | `ScreenState`（Entity） | 定義を移す —— `AdvanceScreenSession` の入口が出し直した名を読む（`WindowName` は `screen-renderer.ts:150` の前例。`EscapeTarget` は表 T-064 の `PI-39` に 1 名を足す。`CR-581` の例外） |
| M2 | `ResourceListWindow`・`WindowGrab`・`DisplayKey`・`DelayFixTables` | 殻の別名（元は `ScreenRenderer` と `AdvanceScreenSession` の型） | 定義を移す —— `UF-285` は元の型で書く |
| M2 | `TableViewsHeld` | M1 で `UF-284` へ | 定義を移す（M1） |
| M2 | 4 つの面の名（`SEARCH_PANEL_SURFACE` ほか） | 殻（`screen-session-queries.ts`） | 定義を移す —— `UF-285` に置く（`UI_PART_NAMES` は `ScreenRenderer` の名） |
| M2 | `SEARCH_FILTER_ENTRY`（`isFilterPressedOutside`） | 殻（`shell-answers-on-entry-release.ts`） | 引数 —— 入口の ID を殻が渡す |
| M2 | `ScreenWiring` の入力の形・`HeldDelayDiagnostics`（`reportWithInput`・`resourceListWithInput`・`windowReadingsOf`） | 殻（`frame-loop.ts`・`delay-diagnostics-hold.ts`） | 殻に残す —— 3 つの関数は殻の届いた入力の形を読む。7 節に数える |
| `UF-292` | `RaisedNotice`（`raisedNoticesOf`） | `ScreenRenderer` | 定義を移す —— `raisedNoticesOf` を `UF-67` `notices.ts` へ（辺 `ScreenRenderer` → `AdvanceScreenSession` は今ある） |
| `UF-292` | `KEY`（`FIELD_FOCUS_WITHDRAWING_KEYS`） | `InputCommandTranslator` | 殻に残す —— ブラウザーが届ける鍵の綴りの集合。`field-entry.ts` へ移す |
| `UF-292` | `ScreenLink`（型） | 殻 | 殻に残す（型だけで関数でない）—— `frame-loop.ts` へ移す |
| `UF-292` | `ScreenViewReadingsTaken`（`mergeReviewIn`）・`pointerWalkOf`（`landedLinkIn`） | 殻・`ItemHitArea` | 定義を移す —— 戻り値をセッションの型（`FileOperationState` の欄、`currentLandingMarkDisplayState` の `landedLink`）で書く |
| `UF-292` | ほかの 21 の読み手 | `AdvanceScreenSession`・`ScreenState`・`Selection` だけ | 変えずに移す |
| M3 | `settingsAtDepth`・`NOT_STORED_ZOOM_STEP`・`InputContext` | `InputCommandTranslator` | 行き先が名の持ち主 |
| M3 | `isPlaceNamed`・`timeAxisOf`・`dateAtX`・`fitZoom`・`ScreenRegions`・`Document`・`listsOf`・`settingsOf` | `ShowRange`・`ScheduleLayout`・`ScreenRegions`・`Document`・`EditDocument` | 変えずに移す（辺は今ある） |
| M3 | `isSameData`・`FrameEnvironment`・`isSameEnvironment`（`withViewPlace`・`heldFitViewOf`） | 殻 | 殻に残す —— 前と同じ値かを比べて作り直しを省く関数 |
| M3 | `ScrollPlace`・`ViewPlace`・`ViewSettings`・`NOT_STORED_ZOOM`・`NOT_STORED_FIT_BOUNDS` | 殻（範囲の外） | 定義を移す —— `UF-286` に置く |
| M3 | `NOT_STORED_STARTUP_MARGIN_TERMS`（`startupMarginPx`） | 生成器 `tools/generate_entity_types.py`（3983 行）が `view-place.ts` に書く定数 | 定義を移す —— 波 2b が生成器の書き先を `view-place-choice.ts` に変え、`npm run gen` で書き直す。手で写さない |
| M4 | `delayDiagnosisOf`・`Document`・`FixLogRow`・`HeldDelayDiagnostics`（48–74） | `RunDelayDiagnostics`・`Document`・`Schedule`・殻 | 行き先が名の持ち主 —— `UF-287` は `RunDelayDiagnostics`。`HeldDelayDiagnostics` の定義も `UF-287` へ |
| M4 | `DelayDiagnosticsReportWindow`・`IconId`・`DisplayLanguage`・`DelayFixTables`・`DELAY_DIAGNOSTICS_REPORT_SURFACE`（78–118） | `ScreenRenderer`・殻の別名 | 行き先が名の持ち主 —— `UF-194` へ。入口の ID 2 つ（`RE_DIAGNOSE_ENTRY`・`DELAY_DIAGNOSTICS_ENTRY`）の定義も移す |
| M4 | `reportHeldOf` の `settingsOf(document)` | `EditDocument`・`Document`（`ScreenRenderer` から辺が無い） | 引数 —— 文書の設定を殻が渡す |
| M5 | `documentStampedAt`（`savedDocumentText`） | `SaveAndShareDocument`（辺が無い） | 引数 —— 殻が `PI-52` で刻印を押した文書を渡す |
| M5 | `SaveFileForm`（`exportedText`）・`ProjectIdentity`（`projectIdentityFromText`） | `FileGateway`（`FileGateway` → `DocumentCodec` の辺があり、逆は循環） | 引数と定義を移す —— `UF-289` は `DocumentCodec` の形式の名で受け、殻が保存の形を形式の名へ写す。`projectIdentityFromText` は `DocumentCodec` の語で `{ projectName, projectId }` を返し、`FileGateway` の型は形が同じなので受け取れる |
| M5 | `PAGE_BUILT_AT`・`GREATEST_KNOWN_SCHEMA_VERSION`（`writtenVersions`） | 殻の定数 | 引数 |
| M5 | `ExportFormatId`（`saveFormOfExportFormat`）・`SaveFileForm`（`extensionOfForm`） | `ScreenRenderer`・`FileGateway`（同じ層、辺が無い） | 殻に残す —— 2 つの `Adapter` の語を結ぶ写し（7 節に数える） |
| M5 | `firstRefusedFixRow` の `editDocument`・`delayFixCommands`・`DelayFixTelling`・`DEFAULT_TASK_GROUP_NAME`・`noticeReasonOfRefusals` | `EditDocument`・`Schedule`・`ScreenRenderer` | 引数 —— `UF-288` は断られた行と断り（`Refusal`、`EditDocument` の型）から告げる理由を返す。`editDocument` で当てて最初に断られる行を探す 8 行は殻に残す（文書と画面の語の両方を読む結線） |
| M5 | `isFixBundleStanding` の `HeldNow`（`DocumentFileFlowHands['readHeld']`）・`Document`・`LandedFixBundle` | 殻の手の形・`Document`（`AdvanceScreenSession` から辺が無く、`EditDocument` も `Document` の型を公開しない） | 引数 —— 取り消しの履歴の判じ（`RW-16`）は告げる理由を選ぶ `UF-288` の役でない（`UD-1`）。行き先は `UF-4` `EditHistory`（Entity、`edit-history.ts`）とし、手の型に依らない形（済んだ手の並び・今の値・前の値・後の値・手から値を読む関数）で受ける。殻は `held.history` と `held.document` と束の 2 つの文書を渡す（辺 `SingleHtmlShell` → `EditHistory` は今ある）。`LandedFixBundle` は殻の保持の形なので残す |
| M5 | `WriteMoment`・`ExportedText`（`exportedText`） | 殻（`document-file-flow.ts` の 259–268 行、範囲の外） | 定義を移す —— 欄だけの形なので `UF-289` に置き、殻は読み返す |
| M5 | `GREATEST_KNOWN_SCHEMA_VERSION`（`projectIdentityFromText`） | 殻の定数 | 引数 —— `writtenVersions` と同じく殻が渡す |
| M6 | `DEFAULT_TASK_GROUP_NAME` | `ScreenRenderer` | 引数 —— `UF-11` は名を引数で受ける |
| M7 | `Refusal` | `EditDocument` | 変えずに移す（辺は今ある） |
| M7 | `PlanRefusal`・`ReplacementRefusal`（`reasonOfWriteRefusal`） | `ApplyDocumentChange` | ⭐ 辺を足す —— `AdvanceScreenSession` → `ApplyDocumentChange`（本 PR の `components.json`） |
| M7 | `ImportRefusalRow`・`StartupNoticeReason`（`NoticeReason` の部分の型） | 殻（`frame-loop.ts`） | 定義を移す —— `UF-288` に置き、殻は読み返す |
| M7 | `noWorkingWeekdayReason` の `Document`・`hasNoWorkingWeekday` | `Document`・`ValidateImportedDocument`（辺が無い） | 引数 —— 殻が `hasNoWorkingWeekday(document)` の真偽を渡す |
| M7 | `grsResetEntryPressedOf`・`discardQuestionOf` の `Document` | `Document`（辺が無い） | 引数 —— 2 つが文書から読むのはプロジェクトの題（`scheduleData.project?.title`）だけなので、殻が題（字か `null`）を渡す |
| M7 | `SpentEntranceSituation`（`NOTICE_REASON_OF_SPENT_ENTRANCE`）・`InputAction`（`changeQuestionRaisedBy`） | `InputCommandTranslator` | 定義を移す —— 2 つは `InputCommandTranslator` の `UF-259` `icon-entry-commands.ts` へ（辺 `InputCommandTranslator` → `AdvanceScreenSession`・`EditDocument`・`Document` は今ある）。2a は 1b の後 |
| M7 | `changeQuestionRaisedBy` の `Document`・`confirmationOwedBy` | `Document`・`EditDocument` | 変えずに移す —— 行き先の `InputCommandTranslator`（`UF-259`）は `Document`・`EditDocument` への辺を持つので、文書を受けて `confirmationOwedBy` を呼ぶ形を保つ |
| M7 | 範囲の外（1–93 行）の `CONFIRMATION_MANNER`・`ConfirmationQuestion`・`DISCARD_QUESTION`・`GRS_RESET_QUESTION`・`NOTICE_REASON_OF_WRITE_REFUSAL`・`RefusalSituation` | 殻 | 定義を移す —— 範囲と一緒に `UF-288` へ移す。殻のほかのファイルが読む `CONFIRMATION_MANNER` は、`AdvanceScreenSession` の入口から読み直す。`UF-259` の `changeQuestionRaisedBy` も同じ入口から読む（辺 `InputCommandTranslator` → `AdvanceScreenSession` は今ある）。`NOTICE_REASON_OF_FILE_FAULT`（`FileGateway` の失敗の理由が鍵）は範囲が読まないので殻に残す |
| M7 | `RasterFaultReason`（`NOTICE_REASON_OF_RASTER_FAULT`） | `ImageExporter`（`AdvanceScreenSession` から読めない。`ImageExporter` → `AdvanceScreenSession` の辺も無い） | 殻に残す —— 鍵と値が別の層の語の 5 行の表（7 節に数える） |
| M7 | `MergeCandidateLine`（`mergeCandidateLineOf`）・`MappingRefusal` | 殻の別名（元は `ScreenRenderer` の `ScreenViewReadings`・`ImportDocument`） | 殻に残す —— `mergeCandidateLineOf` は `ScreenRenderer` の型を返すので `AdvanceScreenSession` へ出せない。`MappingRefusal` は型の別名で関数でない |
| M8 | `isSameKey`（`timingSafeEqual`） | `node:crypto` | 殻に残す —— `mcp-relay-server.ts` へ。`pageAdmissionOf` は真偽を引数で受ける |

- `screen-session-queries.ts` を読む src は 22 ファイルある。波 1a は 22 ファイルの import の行だけを直す。22 ファイルのうち `delay-diagnostics-hold.ts` は 3b のファイルなので、3b は 2a の後に切る（8 節）。
- 表に無い外の名が波の途中で見つかったときは、波の席は 3 つの解き方のどれかを選び、選んだ物を報告に書く。辺が要るときは止まり、BOSS-Coordinator に頼む（Designer が `components.json` に辺を足し、Integrator が手元で図を作り直す）。

## 6. 1,000 行を超える 13 ファイルの割り方（S-0、`UD-4` の範囲）

| 元（手書きの行） | 範囲 → 行き先 | 波 |
|:---|:---|:---|
| `delay-diagnostics-report.ts`（1,640） | 883–1641 → `UF-258` `delay-fix-tables.ts` | 3b |
| `input-command-translator.ts`（1,461） | 793–933、1166–1318、1515–1536 → `UF-259` `icon-entry-commands.ts`。961–1165 → `UF-260` `pointer-commands.ts`。504–697 → `UF-261` `scroll-anchors.ts` | 1b |
| `properties-panel.ts`（2,592） | 2 つ以上の欄のファイルが読む手伝い（713–727、832–836、1426–1433、1713–1715 ほか）は残す（8 節の波 1c の指示）。430–473、629–880 → `UF-262` `task-fields.ts`。886–1105 → `UF-263` `dependency-fields.ts`。1339–1696、1932–1991 → `UF-264` `document-settings-fields.ts`。1697–1931 → `UF-265` `time-zone-fields.ts`。1992–2272 → `UF-266` `read-only-settings-fields.ts`（全部の欄を並べる `settingsFields`（2273–2304）は残す）。2305–2509 → `UF-267` `color-fields.ts` | 1c |
| `dom-screen-surface.ts`（1,531） | 136–669 → `UF-268` `shared-styles-drawing.ts`。1383–1531 → `UF-269` `transient-cues-drawing.ts` | 1c |
| `delay-diagnostics.ts`（1,440） | 721–1007 → `UF-270` `progress-validity-checks.ts`。1008–1290 → `UF-271` `bottleneck-detection.ts`。413–474、1376–1440 → `UF-272` `implied-parent-derivation.ts` | 3b |
| `mspdi-codec.ts`（1,316） | 575–765、1076–1238 → `UF-273` `mspdi-tasks.ts`。766–892、1261–1317 → `UF-274` `mspdi-calendars.ts` | 1b |
| `search-panel-drawing.ts`（1,295） | 262–331、400–688 → `UF-275` `table-window-grid-drawing.ts`。838–1128 → `UF-276` `table-window-reading.ts`。1129–1219 は表 T-071a のキャッシュの持ち主なので残す | 1c |
| `document-file-flow.ts`（1,268） | 5 節の M5 | 2a |
| `properties-panel-drawing.ts`（1,211） | 483–757 → `UF-278` `assignee-choice-drawing.ts`。900–1035 → `UF-279` `two-line-choice-drawing.ts` | 1c |
| `agent-api-members.ts`（1,120） | 純粋な側 489–576、579–638、667–709、721–759、828–937、955–963、1014–1036、1068–1076、1102–1111、1171–1183、1220–1239、1261–1269、1360–1390 → `UF-280` `agent-api-answers.ts` ⚠️ `UF-280` の役は選択と検索のほかの答えの形である。選択の答えと検索の答えは PR 195 が足した `UF-295` `selection-answer.ts`・`UF-296` `search-answer.ts`（`AgentApiEndpoint`、`pure`）が持ち、3a は移さない | 3a |
| `import-document.ts`（1,111） | 702–1112 → `UF-281` `merged-objects.ts` | 1b |
| `item-grab.ts`（1,081） | 586–662、870–1008 → `UF-282` `annotation-grab.ts` | 1b |
| `schedule-task-figures.ts`（1,001） | 217–386 → `UF-283` `progress-mark-figures.ts` | 1b |

⚠️ 範囲は `61ee792e` の行である。前の PR が入ると行がずれるので、波の席は関数の名で範囲を引き直す。

## 7. RVF-49: pure と non-pure を分ける（61 ファイルの全部）

オーナーは期限切れの SHOULD を全部直すと決めた（BGQA86 の問 4）。61 ファイルの全部を波に入れる。内へ出せない純粋な関数は、BGQA102 の問 1 の a で今のファイルに残すと決まり、表 T-276 の `UD-6` に書いた（最初の版の `UD-6` は、レビューの H4・H5 で一度取り下げ、BGQA102 の答えで書き直した）。

- 数え方: 13 節の `both.py` が両方を持つ 61 ファイルを出し、`purefw.mjs`（`/mnt/project-files/b-cr921/`）が `Framework` の 57 ファイルの純粋な関数 515 を 1 つずつ見る。関数が `Framework` の名・`node:` の名・ブラウザーの型（`HTMLElement`・`KeyboardEvent`・`WebSocket` ほか）か、3 種の名を読む同じファイルの宣言を読めば「内へ出せない」、読まなければ「内へ出せる」とした。出力は `purefw-head.tsv`。
- ⚠️ 機械の見立ては「内へ出せる」の下限である。殻の別名（`ResourceListWindow` ほか）を読むだけの関数は「内へ出せない」に数えたが、5.1 のとおり元の型で書けば出せる。波の席は関数ごとに 5.1 の 3 つの解き方を当て直す。

| まとまり（層） | ファイル | 内へ出せる関数 / 行 | 内へ出せない関数 / 行 | 行き先（出せる側） | 波 |
|:---|---:|:---|:---|:---|:---|
| A-2・A-3・S-3 の殻のファイル（`shown-tasks-hold`・`tool-windows-hold`・`view-place`・`delay-diagnostics-hold`・`document-file-flow`・`outcome-notices-and-questions`・`mcp-relay-server`） | 7 | 45 / 305 | 67 / 548 | 5 節と 5.1 | 1a・2a・2b・3a・3b |
| `DomScreenSurface`（Framework） | 16 | 103 / 513 | 111 / 703 | ファイルごとに 8 節の「波 2c の行き先」の表 | 2c |
| `DomInputSource`・`DomSvgSurface`（Framework） | 2 | 13 / 104 | 1 / 9 | `input-source.ts`・`svg-surface.ts`（8 節の表） | 2c |
| `SingleHtmlShell` の残り（Framework） | 29 | 100 / 683 | 60 / 567 | 関数が読む名の持ち主のうち、今ある辺で全部の名を読めるコンポーネント（`AdvanceScreenSession`・`EditDocument`・`InputCommandTranslator`・`ScreenRenderer` ほか） | 3c |
| `McpRelayServer` の残り（`default-browser`・`web-socket-link`、Framework） | 2 | 0 / 0 | 4 / 54 | 残す（`UD-6`、BGQA102 の a） | 無し |
| `FileSystemAccessFileStore`（Framework） | 1 | 11 / 54 | 0 / 0 | `FileGateway` の `UF-294` | 2b |
| `FileGateway`・`AgentApiEndpoint` の `relayed-call`（Adapter）、`NotifyChangeWatchers`（UseCase） | 3 | 14 / 118 | 0 / 0 | `file-gateway.ts` → `UF-294` `file-gateway-results.ts`（新しい行）。`relayed-call.ts` → `UF-280`。`notify-change-watchers.ts` → `UF-25` `change-notice.ts` | 2b・3a |
| `AgentApiEndpoint` の `agent-api-members`（Adapter） | 1 | 6 節（純粋な側 458 行） | 0 / 0 | `UF-280` | 3a |

`Framework` の合計: 57 ファイル、内へ出せる 272 関数・1,659 行、内へ出せない 243 関数・1,881 行（`purefw-head.tsv` を足した数）。

**内へ出せない純粋な関数（持ち主に告げる。黙って例外にしない）**

- 数: 機械の見立てで 243 関数・1,881 行（上の表の「内へ出せない」の合計）。波が 5.1 の解き方を当てると減る。各波は、残した関数の名と行と理由を報告に書く。Designer が表 T-075 の行に名と理由を書き足す（`UD-6`）。
- 理由: 関数がブラウザーか取次のプロセスの値（DOM の要素と寸法・CSS の字・届いた鍵の綴り・`WebSocket`・`node:crypto`）か、殻の値（`FrameEnvironment`・届いた入力の形）を読む。内の層へ出すと、内の層が外の型を読むことになる（`LR-1` に背く）。殻の中で別のファイルにすると、`Framework` に `pure` のユニットができる（`LY-5` に背く）。
- 純粋な関数が 1 つも内へ出せないファイル（7）: `dom-screen-surface/notices-drawing.ts`・`mcp-relay-server/default-browser.ts`・`mcp-relay-server/web-socket-link.ts`・`single-html-shell/beneath-picture-hold.ts`・`single-html-shell/input-context-collection.ts`・`single-html-shell/task-group-band-ceiling-cache.ts`・`single-html-shell/task-group-grab-scroll.ts`。
- ⭐ **決まった（BGQA102 の問 1 の a）**: 内へ出せない純粋な関数は今のファイルに残し、名と理由を仕様に書く。`Framework` の中で別のファイルに割らず（`LY-5`）、外の型を内の層に写さない（`R2` の在り処が 1 つ）。仕様は表 T-276 の `UD-6`。
- 本 PR が表 T-075 に名と理由を書いた 7 ファイル（純粋な関数が 1 つも内へ出せないファイル）:

| ユニット | ファイル | 残す関数 | 理由 |
|:---|:---|:---|:---|
| `UF-110` | `notices-drawing.ts` | `confirmationRuleStyle` | `DomScreenSurface` の CSS の塗りと寸法を読む |
| `UF-244` | `default-browser.ts` | `browserToolOf` | Node の OS の名とファイルの道のつなぎ方を読む |
| `UF-257` | `web-socket-link.ts` | `payloadLengthOf`・`frameOf`・`encodedFrameOf` | Node のバイト列（`Buffer`）を読む |
| `UF-206` | `beneath-picture-hold.ts` | `keysOf`・`stillChangeOf`・`isSameFrameKey` | 殻の比べの関数で作り直しを省く |
| `UF-236` | `input-context-collection.ts` | `zoomContextOf` | 殻のフレームの値（`FrameValues`）を読む |
| `UF-167` | `task-group-band-ceiling-cache.ts` | `isSameBandSettings`・`isSameBand`・`heldCeilingOf` | 殻が保持する帯の値を比べる |
| `UF-229` | `task-group-grab-scroll.ts` | `turnedGrabScrollPlace` | 殻の書き込みの門（`placeWithTop`）を読む |

- ⚠️ 上の表の `isSameBandSettings`（引数は `DocumentSettings` だけ）と `turnedGrabScrollPlace`（読む `placeWithTop` も純粋な関数で、引数は `DocumentSettings` と表示の位置）は、`UD-6` の条件（内へ出すと内の層が外の言葉を読む）に当たらない見込みがある（レビューの M6）。波 3c は 2 つに 5.1 の解き方を当て直し、内へ出せるなら出して、Designer が表 T-075 の 2 行から名を消す。
- ほかの 39 ファイルの内へ出せない関数は、波 2a・2b・2c・3a・3b・3c が 5.1 の解き方を当てた後に決まる。各波の報告の名と理由を、Designer が表 T-075 の行に書き足す。

## 8. 波（3 本の Implementer が並べて直せる形）

3 本の筋は 1a → 2a → 3b、1b → 2b → 3a、1c → 2c → 3c である。筋の間で同じ時期に同じコードのファイルを直さない（下の ⚠️ の共有のファイルを除く）。
⭐ 取り込みの順は PR 199 → PR 195 と `CR-919` の波 A・B → 本 PR → PR 200 である。波 1 は本 PR の頭から切る。本 PR の枝は PR 195（`da8ef674`、PR 188・190・196 を含む）・PR 193・PR 187 を合わせてある。develop に入った後は develop から切る。

| 波 | 中身 | 触るファイル（ほかは読むだけ） | 前に入っているべき物 | 見積もり（推測、I の時間） |
|:---|:---|:---|:---|:---|
| 1a | A-2: M1・M2 と `UF-226` → `UF-292`（5.1） | `shown-tasks-hold.ts`・`tool-windows-hold.ts`・`screen-session-queries.ts`（消す）、`UF-284`・`UF-285`・`UF-292`、`notices.ts`、`field-entry.ts`・`frame-loop.ts`（移ってくる 2 つの名）、`advance-screen-session.ts`・`screen-renderer.ts` の入口、`screen-session-queries.ts` を読む 22 ファイルの import の行、`published-entries.json`（自分の名だけ）、表 T-075 の `UF-226` の行、検査 105 の名簿の 1 行、試験 | 本 PR の頭 | 7 時間 |
| 1b | S-1・S-3 の一部: `input-command-translator.ts`・`item-grab.ts`・`import-document.ts`・`mspdi-codec.ts`・`schedule-task-figures.ts` | 左の 5 ファイル、`UF-259`〜`UF-261`・`UF-273`・`UF-274`・`UF-281`・`UF-282`・`UF-283`、試験 | 本 PR の頭、PR 197（PR 195 の上へ載せ直して先に入れる） | 7 時間 |
| 1c | S-2: `properties-panel.ts`・`dom-screen-surface.ts`・`search-panel-drawing.ts`・`properties-panel-drawing.ts`（`settingsFields` は残す） | 左の 4 ファイル、`UF-262`〜`UF-269`・`UF-275`・`UF-276`・`UF-278`・`UF-279`、試験 | 本 PR の頭、規則 04 の 5 節の表に `src/framework/dom-screen-surface/**`（11 節） | 8 時間 |
| 2a | A-3 の殻の側: M5・M6・M7、`document-file-flow.ts` の S-3 | `document-file-flow.ts`・`document-intake.ts`（消す）・`outcome-notices-and-questions.ts`、`UF-277`・`UF-288`・`UF-289`・`UF-293`、`edit-task.ts`、`edit-history.ts`（M5 の束の判じ）、`document-settings.ts`（既定の値）、`icon-entry-commands.ts`（M7 の 2 つ）、`document-codec.ts`・`advance-screen-session.ts`・`input-command-translator.ts` の入口、`published-entries.json`（自分の名だけ）、表 T-075 の `UF-243` の行と `UF-225` の純粋性の欄、検査 105 の名簿の 2 行、試験 | 1a（入口 `advance-screen-session.ts`）、1b（`icon-entry-commands.ts`）、PR 197（`edit-task.ts`・`edit-document.ts`） | 9 時間 |
| 2b | A-2 の残り: M3。RVF-49 の `file-system-access-file-store.ts`・`file-gateway.ts`・`notify-change-watchers.ts` | `view-place.ts`、`UF-286`、`tools/generate_entity_types.py`（`NOT_STORED_STARTUP_MARGIN_TERMS` の書き先）と生成物、`file-system-access-file-store.ts`・`file-gateway.ts`・`UF-294`、`notify-change-watchers.ts`・`change-notice.ts`、`input-command-translator.ts` の入口（自分の名だけ）、`published-entries.json`（自分の名だけ）、試験 | 1b（入口 `input-command-translator.ts`）、`CR-919` の波 A（PR 201。同じ生成器の `FINDING_LAYERS` を広げる） | 5 時間 |
| 2c | RVF-49 の `DomScreenSurface` 16・`DomInputSource`・`DomSvgSurface`（7 節） | 左の 18 ファイルと、下の「波 2c の行き先」の表のファイル、試験 | 1c（同じ描き手）、1b（`InputCommandTranslator`） | 7 時間 |
| 3a | 取次と Agent API: M8、MCP の答え、`agent-api-members.ts` の S-3 と RVF-49、`relayed-call.ts` の RVF-49 | `page-admission.ts`（消す）・`mcp-relay-server.ts`・`agent-api-members.ts`・`relayed-call.ts`、`UF-280`・`UF-290`・`UF-291`、`mcp-tool-translator.ts` の入口、表 T-075 の `UF-245` の行、検査 105 の名簿の 1 行、試験 | 2b、`CR-919` の波 B、PR 185 | 6 時間 |
| 3b | 遅延診断: M4、`delay-diagnostics.ts` の S-4、`delay-diagnostics-report.ts` の S-1 | `delay-diagnostics-hold.ts`・`delay-diagnostics.ts`・`delay-diagnostics-report.ts`、`UF-258`・`UF-270`〜`UF-272`・`UF-287`、`run-delay-diagnostics.ts` の入口、試験 | 2a、`CR-919` の波 A（PR 201。先に出した分を範囲から引く） | 6 時間 |
| 3c | RVF-49 の `SingleHtmlShell` の残り 29 ファイル（7 節） | 左の 29 ファイルと、行き先のユニット、試験 | 2a・2b・2c（同じ入口と殻のファイル） | 9 時間 |

見積もりの合計は約 64 時間（筋ごとに 1a → 2a → 3b が 22 時間、1b → 2b → 3a が 18 時間、1c → 2c → 3c が 24 時間）。最初の版の 42 時間から、RVF-49 の 61 ファイル（波 2c・3c と 2b の一部）で約 22 時間増えた。3 本を並べると、終わりは最も長い筋の 24 時間に Integrator の取り込みを足した時になる。

**波 1b の指示**（レビューの M1・M2）:

- ⛔ 読み込むときに評価する値（`KEY`・`ENTRY` を読む表）は、読む側と同じファイルへ移すか、どのファイルも読み返さない葉のファイルに置く。`FIELD_CTRL_KEYS`（`input-command-translator.ts:921`）は `KEY` と同じ `input-command-translator.ts` に残す。`VIEW_SCALE_ENTRIES`（`:1103`）は `ENTRY` と同じ `icon-entry-commands.ts` に置く。
- ⛔ `icon-entry-commands.ts` と `pointer-commands.ts` は互いを読まない。2 つが互いに読む関数（`followingTravel`・`commandFromEntry` ほか）は、どちらか一方へ寄せるか、`input-command-translator.ts` に残す。
- ⭐ 移した公開の名は、元のファイル（`input-command-translator.ts`）から公開し直す。呼び手（`zoom-and-fit.ts`・`item-grab.ts`・`wheel-input.ts`・`display-scale-steps.ts`・`armed-placement.ts`・`frame-drags.ts`・`field-commit.ts`・`screen-state-input.ts`）の import は変えない。

**波 1c の指示**（レビューの M2・M3）:

- ⭐ 2 つ以上の欄のファイル（`UF-262`〜`UF-267`）が読む手伝いは `properties-panel.ts` に残す。少なくとも `NO_ROOM_FLOOR`・`dateEntryWidthOf`・`widthOf`（713–727）、`controlInTime`（832–836）、`settingsControl`（1426–1433）、`readoutLines`（1713–1715）である。波の席は、ほかに 2 つ以上の欄のファイルが読む名を数え、残した名の一覧を報告に書く。
- ⭐ 全部の欄を並べる `settingsFields`（2273–2304）は `properties-panel.ts` に残す（文書の設定の欄の関数 15 とタイムゾーンの欄の関数 3 を呼ぶ）。
- ⭐ ほかの欄のファイル 1 つだけが読む名（レビューの数え方で 25）は、読み手の欄のファイルへ移す。2 つ以上が読む名は `properties-panel.ts` に残す。
- ⛔ 欄のファイル同士は互いを読まない。欄のファイルの頂の段の初期化は、`properties-panel.ts` の名を読まない。
- ⭐ 移した公開の名は `properties-panel.ts` から公開し直す。`dateEntryWidthOf` は残るので、`screen-renderer.ts:58` の公開と `holiday-settings.ts:22` の import は変わらない。

**波 2c の行き先**（レビューの R5。内へ出せる関数の行き先のファイル）:

| 元（Framework） | 行き先 |
|:---|:---|
| `app-header-drawing.ts` | `ScreenRenderer` `app-header-items.ts` |
| `color-field-drawing.ts` | `ScreenRenderer` `color-fields.ts`（1c が作る） |
| `command-palette-drawing.ts` | `ScreenRenderer` `command-palette.ts` |
| `dom-screen-surface.ts`・`shared-styles-drawing.ts`・`transient-cues-drawing.ts` | `ScreenRenderer` `screen-surface.ts` |
| `field-editing.ts`・`properties-panel-drawing.ts`・`assignee-choice-drawing.ts`・`two-line-choice-drawing.ts` | `ScreenRenderer` `properties-panel.ts` |
| `holiday-settings-drawing.ts` | `ScreenRenderer` `holiday-settings.ts` |
| `open-modals-drawing.ts` | `ScreenRenderer` `open-modals.ts` |
| `screen-frame-drawing.ts` | `ScreenRenderer` `screen-frame.ts` |
| `search-panel-drawing.ts`・`table-window-grid-drawing.ts`・`table-window-reading.ts` | `ScreenRenderer` `search-panel.ts` |
| `table-filter-menu-drawing.ts` | `ScreenRenderer` `search-table-filters.ts` |
| `table-row-window.ts` | `ScreenRenderer` `table-window.ts` |
| `task-group-panel-drawing.ts` | `ScreenRenderer` `task-group-panel.ts` |
| `tooltips-drawing.ts` | `ScreenRenderer` `tooltips.ts` |
| `window-frame-drawing.ts` | `ScreenRenderer` `window-box.ts` |
| `dom-input-source.ts` | `InputCommandTranslator` `input-source.ts` |
| `dom-svg-surface.ts` | `SvgRenderer` `svg-surface.ts` |

- ⛔ 波 2c は、3b のファイル（`delay-diagnostics-report.ts`・`delay-fix-tables.ts`）と 1a のファイル（`tool-window-arrangement.ts`・`notices.ts`）に書かない。上の表の行き先より 3b か 1a のファイルが合う関数は、元のファイルに残し、名と理由を報告に書く（3c の席か Designer が行き先を決め直す）。
- ⭐ 行き先の関数が `ScheduleLayout`・`ScreenRegions` の名を読むときも、行き先は上の表のとおりにする（辺 `ScreenRenderer` → `ScheduleLayout`・`ScreenRegions` は今ある）。

**取次の 2 ファイル**（`default-browser.ts`・`web-socket-link.ts`、BGQA102 に名を載せた）: 内へ出せる関数が 0 で、BGQA102 の答えは a だった。どの波も 2 つのファイルに触らない。残す関数の名と理由は、本 PR が表 T-075 の `UF-244`・`UF-257` に書いた。

**波 3b の範囲の引き直し**: `CR-919` の波 A（PR 201）は、`UF-272` `implied-parent-derivation.ts` と `UF-258` `delay-fix-tables.ts` へ一部を先に出す。3b の席は、PR 201 が入った木で 6 節の `delay-diagnostics.ts`・`delay-diagnostics-report.ts` の範囲を関数の名で引き直し、`UF-272`・`UF-258` に既にある関数を範囲から引く。先に出した関数の名は PR 201 の本文か波 A の報告から写す（本 CR を書いた頭 `3d734d68` では、PR 201 の説明にも差分にも、先に出した関数はまだ無い）。

**波 2c・3c の指示**: 関数ごとに 5.1 の 3 つの解き方を当てる。行き先に合うユニットが表 T-075 に無いときは、新しいファイルを作らずに止まり、BOSS-Coordinator に頼む（表 T-075 の行は Designer が足す）。内へ出せない関数は名と行と理由を報告に書く。3c は、`UD-6` で残した `isSameBandSettings`・`turnedGrabScrollPlace` にも解き方を当て直す（7 節の ⚠️）。⚠️ 移した関数に注を足して木の注の割合（検査 55、今 6,653 行で許す上限は 6,687 行）を超えるときは、基準線を上げずに BOSS-Coordinator に問う（`JDG-4777`）。

⚠️ **どの筋も同じ時期に触る共有のファイル**（レビューの M5）: `file-size-baseline.txt`（1 ファイル 1 行）、`W4-adapter.md`・`W5-framework.md`、`spec-ch5-01.md` の表 T-075（1a・2a・3a が行を消す）、`retired.py`、`framework-pure-units-roster.txt`、`published-entries.json`、`test-inventory.md`、各コンポーネントの入口（`advance-screen-session.ts`・`screen-renderer.ts`・`input-command-translator.ts`・`document-codec.ts`・`mcp-tool-translator.ts`・`run-delay-diagnostics.ts`）。どの波も、共有のファイルには自分の行だけを足すか消す。行が隣り合って衝突したら、**後に入る波の席か Integrator が取り込みで解く**（どちらの行も残す）。生成物（`test-inventory.md`・`public-entry-index.md` ほか）は Integrator が作り直す。

- ⭐ `published-entries.json`（表 T-064）への足しは `CR-581` の例外に当たる（新しい辺が無く、振る舞いが変わらない）。2a の `ApplyDocumentChange` の読みは本 PR が足した辺を通る。
- ⭐ 各波は、移した後に元のファイルの行を検査 100 の基準線から消すか下げる（同じ commit）。
- ⭐ 各波は、空のユニットに中身を入れたら、`W4-adapter.md`・`W5-framework.md` の行を `🔧 実装済` にする（検査 24）。

**各波の終わりの条件**（レビューの M8・M9）:

1. 試験の件数を、波の前の木と後の木で `npx vitest run --reporter=json` で取り、ファイルごとの件数を比べる（規則 04 の 6 節）。試験のファイルの名を変えたときは、元と先の件数の和が同じであること。
2. `npm run typecheck`・`npm run build`・`check.sh` の要約の行を貼る。検査 18・24・100・105 は緑。
3. `npm run build` の後、e2e の起動の 1 本（ビルドした 1 枚の HTML を開いて最初のフレームを描く試験）を走らせる。読み込みの順の欠陥は、1 枚にまとめた後にだけ出ることがある。
4. 毎フレームの経路（規則 04 の 5 節の表と、11 節で足す `dom-screen-surface/**`）に触れた波（1a・1b・1c・2c・3b・3c）は、Integrator が取り込みで `PW-3` の A/B を測る。波の席は PR の本文に「`PW-3` 待ち」と書く。

## 9. 場面（Gherkin。波の試験と Verifier が照らす場面）

```gherkin
Feature: Moving a rule inward or splitting a file leaves every behavior unchanged

  Scenario: A wave moves code and the test count holds per file
    Given develop holds the wave's prerequisites
    When the Implementer moves the ranges of sections 5 and 6 into the units table T-075 names
    Then vitest with the json reporter counts the same tests per file before and after the wave
    And no test is deleted, skipped or weakened
    And npm run typecheck reports no error that develop did not report
    And check 100 names none of the wave's source files over 1,000 hand-written lines
    And check 18 finds src holding exactly the units of table T-075

  Scenario: Each new file of a split loads on its own
    Given wave 1b or 1c split a file into new units
    When a test imports one new unit before any other file of its component
    Then the import throws no ReferenceError
    And no new unit reads a name from a sibling while the module loads

  Scenario: The built page still starts
    Given the wave's branch is built with npm run build
    When the startup e2e test opens the built single HTML file
    Then the first frame is drawn without an error in the console

  Scenario: A wave on a per-frame path is measured
    Given the wave touched a per-frame path of rule 04 section 5 or src/framework/dom-screen-surface
    When the Integrator lands the wave
    Then the Integrator measures PW-3 A/B against stage 0 on a quiet machine
    And the frame time is not worse than stage 0 beyond its spread

  Scenario: A rule moved inward takes its values as arguments
    Given a function moved out of a Framework unit into an Adapter or UseCase unit
    Then the moved function imports nothing from the Framework layer
    And tools/check_layer_rules.py reports no edge that components.json does not hold

  Scenario: A unit retires with its rows
    Given the wave empties UF-226, UF-243 or UF-245
    When the wave deletes the file
    Then the same commit removes the unit's row from table T-075 and its line from framework-pure-units-roster.txt
    And retired.py holds the unit's ID
    And check 105 passes

  Scenario Outline: The screen behaves as before each wave
    Given a document with tasks, resources and a delay diagnosis
    When the person <does>
    Then the screen shows <the same result> as on develop before the wave

    Examples:
      | wave | does                                                          | the same result                                |
      | 1a   | unchecks a resource in the Resource List Window                | the same tasks drawn in the Task Group Lanes   |
      | 1a   | drags the Search Window by its title bar and presses Esc       | the same window place and the same window shut |
      | 2b   | opens a saved document with a stored view place                | the same scroll and zoom                       |
      | 2a   | saves as GRS JSON, exports MSPDI and opens the saved file      | the same file text and the same notices        |
      | 3b   | runs the delay diagnosis and presses a progress status mark    | the same report rows and the same marks        |

  Scenario: The relay still admits and refuses pages as before
    Given wave 3a moved the page admission into McpToolTranslator
    When a page connects with a wrong key, an old version or a second connection
    Then GRS Relay refuses the page with the same close code as before the wave
    And the key comparison still runs in constant time inside mcp-relay-server.ts
```

## 10. 検査（本 PR の頭）

要約の行は PR の本文と、Designer の終わりの報告に貼る。

- `npm run gen:check`、`npm run typecheck`、`npm run build`、`bash .claude/skills/spec-graph-check/check.sh` を本 PR の頭で走らせた。
- 型検査は PR 195（`da8ef674`）と合わせた後の木と同じ数を保つ。本 PR は 0 件足す。
- 数（予測 → 実測）: `rows` 3753 → 予測 3793（`UF` 37・`UT-20`〜`UT-22`）、実測 3796（BGQA102 で `UD-6` を足す前は 3795）。予測との差の 3 は、`UD-6` の 1 行と、合わせた PR 195（`da8ef674`）が Agent API の表に足した `AV-42`（`DocumentPartName`）と `AV-43`（`DelayDiagnosisPartName`）である（`md-checks.py` の行の ID を `61ee792e`・`0f3b0a41`・本 PR の頭で並べて比べた）。`tables`・`figures`・`uids` は動かない。

## 11. 台帳に写す文（Integrator へ）

| 台帳・規則 | 写す文 |
|:---|:---|
| `perf-pending.md` | `CR-921`（仕様の PR）は src に空のユニット 37 を足しただけで、フレームごとの道を変えない。測りは各波の取り込みで行う（8 節の終わりの条件の 4） |
| 規則 04 の 5 節の表 | 「描画」の行に `src/framework/dom-screen-surface/**` を足す（波 1c の前）。毎フレーム DOM を描き、表 T-071a のキャッシュの持ち主も含むのに、検査 66 の対象に入っていない（レビューの M8） |
| 名簿（CR の一覧） | `CR-921` を open で足す。9 つの波が当てる |
| `handoff.md` | 波 1a・1b・1c は本 PR の頭から並べて始められる（1b は PR 197 の後）。2a は 1a と 1b と PR 197 の後、2b は 1b と `CR-919` の波 A（PR 201）の後、2c は 1c と 1b の後、3a は 2b と `CR-919` の波 B の後、3b は 2a と `CR-919` の波 A の後、3c は 2a・2b・2c の後。図は手元で `npm run gen:components` を走らせて作り直す（辺 `AdvanceScreenSession` → `ApplyDocumentChange`） |
| `pending-decisions.md` | ③ の 1〜5 と 14 節の名は席が決めた（覆してよい）。7 節の「内へ出せない純粋な関数」は BGQA102 の問 1 の a で決まった（今のファイルに残し、名と理由を仕様に書く。表 T-276 の `UD-6`）。`rulings.md` に写す |

## 12. 本 CR の持ち物でない物

- `CR-920`（別の Designer の仕事）。
- RVF-48（純粋さの順に並べる）: 本 CR の後、ほかのコードの行を全部取り込んでから行う。
- RVF-43・RVF-44・RVF-51: PR 188・190・187 が持つ（本 PR の枝に合わせた）。

## 13. 測った命令

```bash
bash .claude/skills/spec-graph-check/check.sh                    # 検査 100（13 本）、数の行
python tools/generate_unit_tree.py --check                       # OK src/ holds exactly the 272 units
python .claude/skills/spec-graph-check/check-comment-rules.py    # 0 = ... which is the baseline
python .claude/skills/spec-graph-check/check-development-record.py
python .claude/skills/spec-graph-check/audit-ch5.py              # RESULT: PASS
python .claude/skills/spec-graph-check/impact.py T-062 T-063 T-074 T-075 T-276
python .claude/skills/spec-graph-check/induced.py T-062 T-063 T-074 T-075 T-276 CP-25
grep -rnE "UF-2(5[89]|[6-8][0-9]|9[0-4])\b|UT-2[0-2]\b" docs src tests tools   # 当てる前に 0 件
python3 both.py > both-head.tsv                                  # 61 files（下の道具）
grep '^src/framework' both-head.tsv | cut -f1 | node purefw.mjs > purefw-head.tsv   # 515 関数（TypeScript 6）
node perdecl.mjs <file> <a-b>[,<c-d>]                            # 5.1 の表
```

`both.py`（両方を持つファイルを数える。`/mnt/project-files/b-cr921/` にも置いた）:

```python
import re, os, sys, collections
# Files under src whose top-level `/** @purity X */` lines name both `pure` and `non-pure`.
rows = []
for dp, dn, fn in os.walk('src'):
    for f in sorted(fn):
        if not f.endswith('.ts'):
            continue
        p = os.path.join(dp, f)
        L = open(p, encoding='utf-8').read().split('\n')
        tags = [(i, m.group(1)) for i, l in enumerate(L) if (m := re.match(r'^/\*\* @purity ([\w-]+) \*/', l))]
        if not {'pure', 'non-pure'} <= {t for _, t in tags}:
            continue
        n = collections.Counter()
        for k, (i, t) in enumerate(tags):
            n[t] += (tags[k + 1][0] if k + 1 < len(tags) else len(L)) - i
        rows.append((p, p.split('/')[1], n['pure'], n['non-pure']))
for r in sorted(rows):
    print(*r, sep='\t')
print('files', len(rows), file=sys.stderr)
```

## 14. 名の付け直し（レビューの 3 節。`JDG-4294` の内の名）

| 前の案 | 新しい案 | 理由 |
|:---|:---|:---|
| `parent-task-resolution.ts` | `implied-parent-derivation.ts` | 親を明記していない `Task` の親を表 T-318 の規則で導く。1 回目の確かめで出した `unstated-parent-diagnosis.ts` は、名だけの読み手が遅延診断の判じと読み違えうると答え、確かさが低かったので付け直した |
| `table-window-watches.ts` | `table-window-reading.ts` | 中身は描いた表から読むこと（点の位置・列の縁・フィルタと打った語・描き直す範囲）。描かないので `-drawing` を付けない |
| `screen-cues-drawing.ts` | `transient-cues-drawing.ts` | 4 つ（倍率の告げ・押せない入口の語・ドロップの合図・飛んだ先の波紋）は一時の合図である。用語集の「Interaction Cues」（操作や選択のあいだだけ描き、押せない印）には、押せない入口の語と飛んだ後の波紋が当たらないので使わない |
| `assignee-list-drawing.ts` | `assignee-choice-drawing.ts` | `Properties Panel` の担当の欄の選びであり、Resource List のウィンドウと読み違えない |
| `entry-commands.ts` | `icon-entry-commands.ts` | 入口（表 T-109 のアイコン）の答えであり、打つ欄と読み違えない |
| `saved-file-text.ts` | `saved-file-encoding.ts` | `opened-file-decoding.ts` と対にする |
| `tool-window-places.ts` | `tool-window-arrangement.ts` | 「place」は表示の場所（`OP-10`、`view-place.ts`・`view-place-choice.ts`）にだけ使う |
| `surface-look.ts` | `shared-styles-drawing.ts` | 兄弟の描き手が共有する色・入口の寸法・見た目の表・重ね順。`DomScreenSurface` のファイルは `-drawing` で終わる慣わし（Low）。1 回目の確かめで出した `surface-look-drawing.ts` は「look」が曖昧で確かさが低かったので付け直した |
| `table-window-grid.ts` | `table-window-grid-drawing.ts` | 同上（Low） |
| （新しい行） | `file-gateway-results.ts` | `file-gateway.ts` の純粋な側（書き出しと開くことの結果と断りの形） |

当てない物（理由）:

- `delay-fix-tables.ts`（用語集の語は Fix Proposal）: コードの語彙 `delay-fixes.ts`・`DelayFixTables` に合わせた。コードの語彙を用語集にそろえるのは `CR-919` の波 C（綴り）と同じ巡の仕事であり、本 CR だけで変えると 2 つの語が混ざる。
- `task-fields.ts`: 共有の寸法の手伝いは `properties-panel.ts` に残す（波 1c の指示）ので、名と中身が合う。
- 名だけを見せた確かめ（2026-12-26、別の AI。ファイルの道と層の説明と用語集の語だけを見せ、中身を当てさせた）:
  - 1 回目、新しい名 10: 8 つは中身を当てた（確かさは高 1・中から高 3・中 4）。`unstated-parent-diagnosis.ts` と `surface-look-drawing.ts` は確かさが低く、上の 2 つに付け直した。
  - 2 回目、付け直した 2 つ: `implied-parent-derivation.ts` は中、`shared-styles-drawing.ts` は中から高で、どちらも中身を当てた。
  - 読み違えの見込みとして残る物: `implied-parent-derivation.ts` は「親の値を子から導く」とも読める。`saved-file-encoding.ts` は「字の符号化」とも読める。`table-window-reading.ts` は「読み上げ」とも読める。各ファイルの頭の役の行（生成器の雛形）が意味を決めるので、名は変えない。

## 15. レビューの指摘の扱い（PR 198、波 1 と残り）

| 指摘 | 扱い | 当てた所 |
|:---|:---|:---|
| H1（波 1a の外の名） | 当てた | 5.1、③ の 3 |
| H2（`isSameKey` の範囲） | 当てた | 5 節の M8、③ の 1 |
| H3（M1〜M5・M7・`UF-292` の解き方、辺の主張） | 当てた。辺は 1 本足す | 5.1、② の 3 つ目、`components.json` |
| H4・H5（`UD-6` と 8 ファイル） | `UD-6` を取り下げ、61 ファイルの全部を波に入れた。8 ファイル（`copy-and-paste`・`field-entry`・`search-hit-jump`・`input-reception`・`parent-task-hold`・`export-scene`・`command-palette-drawing`・`frame-run`）は波 2c・3c の割る側にある。内へ出せない関数は名と数と理由を書いた | 7 節、8 節の 2c・3c |
| M1（読み込みの順） | 当てた | 8 節の波 1b の指示、9 節 |
| M2（移した名の公開し直し） | 当てた | 8 節の波 1b・1c の指示 |
| M3（`task-fields.ts` の共有の手伝い） | 当てた | 8 節の波 1c の指示、6 節 |
| M4（ID と記録の波） | 当てた | 5 節、`W4-adapter.md` |
| M5（共有のファイル） | 当てた | 8 節の ⚠️ |
| M6（検査の基準線を割る理由にしていた） | 当てた。7 節から基準線の文を外した。波 2c・3c で木の注の割合を超えるときは、基準線を上げずに問う | 7 節、8 節 |
| M7（数を作り直せない） | 当てた。数え方を 13 節に書き、道具を `/mnt/project-files/b-cr921/` に置いた。61 と 62 の違いも書いた | 4 節、13 節 |
| M8（速さの場面、`DomScreenSurface`） | 当てた | 8 節の終わりの条件の 4、9 節、11 節 |
| M9（件数の比べ） | 当てた | 8 節の終わりの条件の 1、9 節 |
| e2e の起動の 1 本、画面の場面 | 当てた | 8 節の終わりの条件の 3、9 節 |
| 名（3 節） | 当てた（7 つ）。Low の `-drawing` 2 つも当てた。`delay-fix-tables.ts` は当てない | 14 節 |
| 切る頭 | 当てた。PR 195・193・187 を合わせた | 8 節 |
| PR 197・PR 199 | 1b の前提に PR 197。PR 199 は後に入る側が表 T-063 の衝突を解く | 4 節、8 節 |
| 2 回目 R1（`isFixBundleStanding`） | 当てた。行き先は `UF-4` `EditHistory`、引数で受ける | 5 節の M5、5.1、表 T-075 の `UF-4`・`UF-165` |
| 2 回目 R2（M7・M5 の漏れた外の名） | 当てた | 5.1 の M5・M7 の行 |
| 2 回目 R3（`NOT_STORED_STARTUP_MARGIN_TERMS` の生成器） | 当てた。2b の触るファイルに生成器、前提に波 A | 5.1 の M3、8 節の 2b |
| 2 回目 R4（`settingsFields` と読み手 1 つの名） | 当てた | 6 節、8 節の波 1c の指示 |
| 2 回目 R5（2c の行き先） | 当てた。ファイルごとに行き先を名指し、3b と 1a のファイルに書かない | 8 節の「波 2c の行き先」 |
| 2 回目 R6（`W4-adapter.md` の `UF-294`） | 当てた。波 2b | `W4-adapter.md` |
| 取次の 2 ファイル | BGQA102 の答え a で、どの波も触らない | 7 節、8 節 |
| BGQA102 の答え（問 1 の a） | 表 T-276 に `UD-6` を書き、7 ファイルの残す関数の名と理由を表 T-075 に書いた | 0 の ②、7 節、表 T-276・T-075 |
| 3 回目 M6（`UD-6` に当たらない見込みの 2 関数） | 当てた。波 3c が解き方を当て直し、出せれば表 T-075 から名を消す | 7 節 |
| 3 回目 L4（7 節の頭の文） | 当てた | 7 節 |
| PR 197（`edit-task.ts`）・PR 201 | 2a の前提に PR 197。3b は PR 201 が先に出した分を引く | 4 節、8 節 |
