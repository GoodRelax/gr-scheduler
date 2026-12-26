# CR-921 —— 業務の規則を内の層へ移し、1,000 行を超えるファイルを割る（仕様）

> 状態: ⭐ **仕様（Designer の PR）を当てた。** 手で書いた src の移しと割りは 8 節の波 1a〜3b の Implementer が行う。2026-12-26、Projects の Designer のスレッド。
> 枝: `claude/project-thread-aapmjk`。PR 195（`CR-919`、頭 `61ee792e`）の上に切った。develop `4771f1b4` を含む。
> 決まり: `JDG-695`（手書きの行が 1,000 を超える src のファイルは割る。検査 100）、`JDG-4153`（コードの大きさと層の負債は β の前に直す）、`JDG-4775`（BGQA86 の問 1 の a: 1,000 行を超える 14 ファイルは全部 β の前に割る）、`JDG-4294`（内の名は席が決めてよい）、`JDG-4777`（検査の基準線を問わずに上げる決まりは 2026-12-26 で終える）。**残る問いは 0。** 席が決めたことは 0 の ③（覆してよい）。
> 新しい ID: 表 T-075 の `UF-258`〜`UF-293`、表 T-063 の `UT-20`、表 T-276 の `UD-6`。当てる前（`61ee792e` の木と、開いている PR 172〜196 の枝）に、どの ID も docs・src・tests・tools に書かれていないことを `grep -rn` で確かめた。
> 材料: `/mnt/project-files/b-layer-name-audit/beta-remaining-work.md` の 1.2（RVF-49）・1.3（A-2・A-3・A-5）・1.4（S-0〜S-4）、`/mnt/project-files/b-layer-name-audit/layer-name-audit.md`。

**触ってよいファイル（本 PR。ほかは読むだけ）**: 本 CR、`docs/spec/spec-ch5-01.md`、`docs/development-records/changelog.md`、`npm run gen` の出力（`docs/spec/_assets/tbl-row-id-prefixes.md`・`docs/spec/_source/source-relations.json`）、生成器が書いた空のユニット 36、生成器の雛形 `tools/generate_unit_tree.py`、検査 33 の数 `.claude/skills/spec-graph-check/audit-ch5.py`、検査 24 が読む開発の記録 `docs/development-records/history/W4-adapter.md`・`W5-framework.md`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の照らし合わせ（1 件 1 行）

| # | 裁定・指摘 | 決めたこと | 当てた所（本 PR） | 波 |
|---:|:---|:---|:---|:---|
| 1 | `JDG-695`・`JDG-4775` | 1,000 行を超える src のファイルは全部 β の前に割る | 表 T-075 に割った先の 31 行（6 節）。`mcp-relay-server.ts` は `CR-916` が 979 行に割ったので、残りは 13 本 | 1b・1c・2a・3a・3b |
| 2 | `JDG-4153`（行 12「コードの大きさと層」） | 画面の側の規則と純粋さの印を β の前に直す | 殻の 8 ユニットと `UF-226` の規則の行き先（5 節）、`UD-6`（7 節） | 1a・2a・3a・3b |
| 3 | 点検 A-2 | 4 ユニット（日程抽出で描くタスク・ウィンドウの置き場・表示の場所・遅延診断の保持）の規則を内の層へ移す | `UF-284`・`UF-285`・`UF-286`・`UF-287`。検査 105 の名簿が A-2 に数える `UF-226` も同じ巡で移す（`UF-292`） | 1a・3b |
| 4 | 点検 A-3 | 4 ユニット（ファイルの流れ・開くときの取り込み・告げる理由・取次がページを受ける判定）の規則を移す | `UF-288`・`UF-289`・`UF-293`・`UF-290`、`UF-11` の WBS の部分木の落とし（`CD-1`） | 2a・3a |
| 5 | 点検 A-4 | `Framework` に `pure` のユニットを置かない（表 T-060 の `LY-5`） | `UF-226`・`UF-243`・`UF-245` が退くと、検査 105 の名簿の 4 行のうち 3 行が消え、残る `UF-225` は `non-pure` になる | 1a・2a・3a |
| 6 | 点検 A-5 | `CP-25` の責務の欄を 1 文にし、並べた仕事を表 T-075 へ移す | `CP-25` の欄（4 節の表）、`UF-240` にフレームの先頭の計算を移した | 無し |
| 7 | RVF-49 | pure と non-pure を別のファイルに分ける | 分ける 8 ファイルと、理由を書いて残す 57 ファイル（7 節）。残す決まりは `UD-6` | 1a・2a・3a・3b |
| 8 | `JDG-4294` | 内の名は席が決めてよい。名だけを見せた別の AI で確かめる | 新しいファイル名 36。⚠️ 名だけを見せた確かめは本 PR では行っていない。Reviewer か波 1a の席が、波の前に行う | 全部 |
| 9 | `JDG-4777` | 検査の基準線を問わずに上げない | 本 PR は基準線を 1 つも上げていない。検査 55 の赤は雛形を直して 0 に戻した（② の 3 つ目） | 無し |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-3`（軽快に動かす）—— 画面のどの動きも、殻（`SingleHtmlShell`）に散った規則でなく、内の層の 1 か所の規則で決まる。β の後に動きを直す人は、1,000 行を超えるファイルを読まずに、規則を持つ 1 ユニットを読む。
- `CH-11`（日程管理の基本の機能を備える）と `CH-8`（人の画面と同じ操作を AI へ開く）—— ファイルを開く・保存するの規則（`UF-289`・`UF-293`）と、取次がページを受ける判じ（`UF-290`）を、試験が殻を起こさずに確かめられる純粋なユニットに置く。
- ⚠️ 画面・GRS JSON・Agent API の名と振る舞いは変えない。本 CR が前へ進めるのは、上の課題を β の後も壊さずに保つ力である。

### ② レビュー観点のどの条項を当て、何が出たか

規則 07 の R2（SRP・在り処が 1 つ・層ごとの名前）、R7（純粋性・構造。`LY-5`・`UD-1`〜`UD-5`）、表 T-061 の `LR-1`〜`LR-6`、規則 02 の 1 節（仕様が正）と 3.5、規則 07 の文の決まり。

- R2（SRP）: `CP-25` の欄が仕事を 7 つ並べていた（A-5）。欄を 1 文にし、ユニットごとの持ち分は表 T-075 の各行が持つ。
- R7（`LY-5`）: 検査 105 の名簿の 4 ユニットは `Framework` にあって `pure` である。5 節の移しで 3 つが退き、1 つは `non-pure` になる。
- `LR-1`〜`LR-6`: ⭐ 本 CR は `components.json` に辺を 1 本も足さない。移した関数は、行き先のコンポーネントの語彙の型で値を引数に受け、殻が今ある辺を通して呼ぶ。型を写さずには移せない関数は殻に残し、波が殻に残した関数の名を報告に書く（③ の 4）。
- 出たこと（生成器）: `tools/generate_unit_tree.py` の雛形が、役の行のあとに 6 行の説明を書いていた。検査 55（裁定 17、`JDG-62`）は説明の行を形の違反に数え、本 PR の 36 ユニットで 252 件、木の注の割合で 218 件が赤になった。`CR-882` は生成したユニットを手で削って通していた。雛形から説明の 6 行を除き、役の行と 3 つの札だけを書くようにした。検査 24 が「手を付けていない」を雛形と 1 字ずつ比べるので、手で削る道は使えない。
- 出たこと（検査 33）: `audit-ch5.py` は表 T-063 の行の数（19）を自分で持つ。`UT-20` を足したので 20 にし、変更の記録の「2 つより多いユニットを持つ」の文の数も表 T-075 に合わせた。
- 規則 02 の 3.5: 本 PR が src に足すのは空のユニット 36 だけで、手で書いた src は 1 行も変えない。型検査の数は PR 195 の頭と同じ（6 節の表）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

画面と AI から見て何も変わらない。変わるのは src の置き場だけである。

1. ⭐ **取次がページを受ける判定（`UF-245`）の行き先を `McpToolTranslator`（`Adapter`）にした（`UF-290`）。** 取次のプロセスに UseCase は無く、`McpRelayServer` と `McpToolTranslator` の辺は今ある。新しいコンポーネントを作ると、辺と図の作り直し（手元の draw.io）が要る。時間で一定の鍵の比べ（`node:crypto`）とログの行は、ブラウザーで動かない取次の手なので `mcp-relay-server.ts` に残す。あわせて、MCP の初期化とスキーマの答えの形も `UF-291` へ移す（`mcp-relay-server.ts` の純粋な側）。
2. ⭐ **ウィンドウの置き場の計算（`UF-285`）を `ScreenRenderer` に置いた。** 置き場の型（窓の状態）は `ScreenRenderer` が持つので、`AdvanceScreenSession` に置くと型を写すか辺を足すことになる。
3. ⭐ **表示の場所の選び（`UF-286`）を `ShowRange` でなく `AdvanceScreenSession` に置いた。** `ShowRange` に置くと、殻と `ShowRange` の間に辺が 3 本要る。
4. ⭐ **新しい辺を足さない。** 移した関数は行き先の語彙の型で値を受ける。型を写さずに移せない関数は殻に残し、波の報告に名を書く。Designer が辺を足す CR を別に起こすかを、報告を見て BOSS-Coordinator が決める。
5. ⭐ **RVF-49 は 65 ファイルの全部を割らない。** 8 ファイルを割り、57 ファイルは `UD-6` の理由で残す（7 節）。残す側の小さいほうは中央値 23〜83 行で、割るとファイルが 57 増え、`Framework` に `pure` のユニットが増えて `LY-5` に背く。`UD-6` の ② の閾値 100 行は席が決めた。
6. ⭐ 退くユニット（`UF-226`・`UF-243`・`UF-245`）の行は、本 PR では消さず「退く」の注だけを書いた。行と名簿の行は、中身を移す波が同じ commit で消し、ID を `retired.py` に入れる。先に消すと、検査 18 が src と表 T-075 の食い違いで赤になる。
7. ⭐ 新しいファイル名 36 は席が決めた内の名である（`JDG-4294`、0.1 の #8）。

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
| `docs/spec/spec-ch5-01.md` | 表 T-075 に `UF-258`〜`UF-293` の 36 行。`UF-11`・`UF-19`・`UF-28`・`UF-30`・`UF-36`・`UF-64`・`UF-71`・`UF-81`・`UF-98`・`UF-106`・`UF-161`・`UF-165`・`UF-182`・`UF-184`・`UF-187`・`UF-194`・`UF-198`・`UF-225`・`UF-226`・`UF-227`・`UF-233`・`UF-240`・`UF-243`・`UF-245` の欄に、移す先と退く注。表 T-063 の `UT-4`〜`UT-8`・`UT-10`〜`UT-13`・`UT-17`〜`UT-19` に割った理由、`UT-20`。表 T-074 の `SU-3`（235 → 271）。表 T-276 の `UD-2` の例外と `UD-6`。`CP-25` の責務の欄 |
| `docs/development-records/changelog.md` | 1 行（版 `20261226T065546Z`）と、0.29 の行の「2 つより多いユニット」の数 |
| `tools/generate_unit_tree.py` | 雛形を役の行と 3 つの札だけにした（② の 3 つ目） |
| `.claude/skills/spec-graph-check/audit-ch5.py` | 表 T-063 の行の数 19 → 20 |
| `docs/development-records/history/W4-adapter.md`・`W5-framework.md` | 空のユニット 27 の行（`⬜ 未着手`、波と元のファイル） |
| 生成物 | 空のユニット 36（`python tools/generate_unit_tree.py`）、`tbl-row-id-prefixes.md`（`UD` 5 → 6、`UF` 235 → 271、`UT` 19 → 20）、`source-relations.json` |

## 3. 影響（`impact.py` と `induced.py`。本枝の木）

| 表 | 指す要求（前 → 後） | 2 次 |
|:---|---:|---:|
| 表 T-062 | 1 → 1 | 28 → 28 |
| 表 T-075 | 4 → 4（`FR-071`・`FR-153`・`FR-039`・`NFR-002`） | 36 → 36 |
| 表 T-063・T-074・T-276 | 0 → 0 | 0 |

`induced.py T-062 T-063 T-074 T-075 T-276 CP-25`: 種 6 / 6、種の間の辺 0 → 1（`CP-25` の欄が表 T-075 を指す）、循環 0。要求の文は 1 つも変えていない。

数（予測 → 実測、`check.sh` の数の行）: `rows` 3753 → 予測 3791（`UF` 36・`UD-6`・`UT-20`）→ 実測 **3791**。`tables` 408・`figures` 33・`uids` 238 は予測どおり動かない。

## 4. 数え直し（`61ee792e` の木。材料の表は `e2f13ed7`）

| 何 | 材料の表 | 測り直し | 命令 |
|:---|:---|:---|:---|
| 手書きの行が 1,000 を超えるファイル | 14 | **13**（`mcp-relay-server.ts` は `CR-916` で 979） | `check.sh` の検査 100 |
| 純粋さの札が 2 種以上のファイル | 64 | **66**（pure と non-pure の両方を持つのは 65。`delay-fix-cells-drawing.ts` は semi と non だけ） | 6 節の末の `mixed.py` |
| 検査 105 の名簿（`Framework` の `pure`） | 4 | 4 | `framework-pure-units-roster.txt` |

`CP-25` の責務の欄（A-5）:

| 前 | 後 |
|:---|:---|
| 起動・結線・フレーム・画面の矩形とレイアウトと幾何の計算・保存しない値の保持・`SnapshotSource` と `AppShellSource` の実装を並べた欄 | ページを起動して結線し、保存しない画面とセッションの現在値を保持してフレームを回し、`SnapshotSource` と `AppShellSource` を実装する（ユニットごとの持ち分は 表 T-075 の `UF-47`・`UF-48`・`UF-123`・`UF-240` ほか）。画面の矩形とレイアウトと幾何の 1 回の計算は `UF-240` へ移した |

開いている PR と波のファイルの重なり（`gh api repos/goodrelax/gr-scheduler/pulls/<n>/files`、2026-12-26）:

| PR | 重なるファイル | 波 |
|:---|:---|:---|
| 185 | `agent-api-members.ts` | 3a |
| 187 | `dom-screen-surface.ts`・`properties-panel-drawing.ts` | 1c |
| 188 | `agent-api-members.ts`・`shown-tasks-hold.ts` | 1a・3a |
| 190 | `input-command-translator.ts`・`item-grab.ts` | 1b |
| 193 | `mspdi-codec.ts` | 1b |
| 195（`CR-919` の仕様）と波 A・B | 波 A: `delay-diagnostics.ts`・`delay-diagnostics-report.ts`・`delay-diagnostics-hold.ts`。波 B: `agent-api-members.ts`・`mcp-relay-server.ts`、選択の名の付け替え（`input-command-translator.ts`・`item-grab.ts`・`properties-panel.ts`、各 3〜5 行） | 3a・3b（1b・1c は付け替えだけが重なる） |
| 196（`CR-918` の W5、名の付け替え） | `agent-api-members.ts`・`input-command-translator.ts`・`item-grab.ts` | 1b・3a |

## 5. 規則の行き先（A-2・A-3、`UD-4` の範囲は `61ee792e` の行）

| # | 元（ユニット） | 範囲 | 行き先 | 波 |
|:---|:---|:---|:---|:---|
| M1 | `shown-tasks-hold.ts`（`UF-184`） | 44–231 | `UF-284` `AdvanceScreenSession` `schedule-filter.ts` | 1a |
| M2 | `tool-windows-hold.ts`（`UF-194`） | 59–234、263–393、415–496 | `UF-285` `ScreenRenderer` `tool-window-places.ts` | 1a |
| M3 | `view-place.ts`（`UF-161`） | 33–228、268–275 | `UF-286` `AdvanceScreenSession` `view-place-choice.ts` | 1a |
| — | `screen-session-queries.ts`（`UF-226`） | 25–181（全部） | `UF-292` `AdvanceScreenSession` `session-readings.ts`。`UF-226` は退く | 1a |
| M4 | `delay-diagnostics-hold.ts`（`UF-198`） | 45–119 | `UF-287` `AdvanceScreenSession` `held-delay-diagnosis.ts` | 3b |
| M5 | `document-file-flow.ts`（`UF-165`） | 符号化 182–216、223–237、270–286、330–339 → `UF-289` `DocumentCodec` `saved-file-text.ts`（殻が `PI-52` で刻印を押してから呼ぶ）。直しの束 409–451 → `UF-288`。開く流れ 627–982 → `UF-277` `SingleHtmlShell` `document-open-flow.ts`。2 つの `Adapter` を組む `suggestedFileNameOf`・`chosenFileSave`・`isOverwritableOpenedFile`・`importedFormatOf`・`incomingFileOf`・`documentAsOpened`・`defaultDocumentSettings` は殻に残す（約 110 行） | 左 | 2a |
| M6 | `document-intake.ts`（`UF-243`） | 57–122、155–162 → `UF-293` `DocumentCodec` `opened-file-decoding.ts`。136–154（WBS の部分木の落とし `CD-1`）→ `UF-11` `edit-task.ts`。`withUnusableDatesDropped` は殻が組む。`UF-243` は退く | 左 | 2a |
| M7 | `outcome-notices-and-questions.ts`（`UF-225`） | 94–249 | `UF-288` `AdvanceScreenSession` `outcome-notice-reasons.ts`。`overwriteQuestionAskersOf` は残り、`UF-225` は `non-pure` になる | 2a |
| M8 | `page-admission.ts`（`UF-245`） | 51–132、160–252 | `UF-290` `McpToolTranslator` `relay-page-admission.ts`。鍵の比べ（`node:crypto`）とログは `mcp-relay-server.ts` へ。`UF-245` は退く | 3a |
| — | `mcp-relay-server.ts`（`UF-187`）の MCP の答え | 95–116、214–225、738–845 | `UF-291` `McpToolTranslator` `mcp-protocol-answers.ts` | 3a |

## 6. 1,000 行を超える 13 ファイルの割り方（S-0、`UD-4` の範囲）

| 元（手書きの行） | 範囲 → 行き先 | 波 |
|:---|:---|:---|
| `delay-diagnostics-report.ts`（1,640） | 883–1641 → `UF-258` `delay-fix-tables.ts` | 3b |
| `input-command-translator.ts`（1,461） | 793–933、1166–1318、1515–1536 → `UF-259` `entry-commands.ts`。961–1165 → `UF-260` `pointer-commands.ts`。504–697 → `UF-261` `scroll-anchors.ts` | 1b |
| `properties-panel.ts`（2,592） | 430–473、629–880 → `UF-262` `task-fields.ts`。886–1105 → `UF-263` `dependency-fields.ts`。1339–1696、1932–1991 → `UF-264` `document-settings-fields.ts`。1697–1931 → `UF-265` `time-zone-fields.ts`。1992–2304 → `UF-266` `read-only-settings-fields.ts`。2305–2509 → `UF-267` `color-fields.ts` | 1c |
| `dom-screen-surface.ts`（1,531） | 136–669 → `UF-268` `surface-look.ts`。1383–1531 → `UF-269` `screen-cues-drawing.ts` | 1c |
| `delay-diagnostics.ts`（1,440） | 721–1007 → `UF-270` `progress-validity-checks.ts`。1008–1290 → `UF-271` `bottleneck-detection.ts`。413–474、1376–1440 → `UF-272` `parent-task-resolution.ts` | 3b |
| `mspdi-codec.ts`（1,316） | 575–765、1076–1238 → `UF-273` `mspdi-tasks.ts`。766–892、1261–1317 → `UF-274` `mspdi-calendars.ts` | 1b |
| `search-panel-drawing.ts`（1,295） | 262–331、400–688 → `UF-275` `table-window-grid.ts`。838–1128 → `UF-276` `table-window-watches.ts`。1129–1219 は表 T-071a のキャッシュの持ち主なので残す | 1c |
| `document-file-flow.ts`（1,268） | 5 節の M5 | 2a |
| `properties-panel-drawing.ts`（1,211） | 483–757 → `UF-278` `assignee-list-drawing.ts`。900–1035 → `UF-279` `two-line-choice-drawing.ts` | 1c |
| `agent-api-members.ts`（1,120） | 純粋な側 489–576、579–638、667–709、721–759、828–937、955–963、1014–1036、1068–1076、1102–1111、1171–1183、1220–1239、1261–1269、1360–1390 → `UF-280` `agent-api-answers.ts` | 3a |
| `import-document.ts`（1,111） | 702–1112 → `UF-281` `merged-objects.ts` | 1b |
| `item-grab.ts`（1,081） | 586–662、870–1008 → `UF-282` `annotation-grab.ts` | 1b |
| `schedule-task-figures.ts`（1,001） | 217–386 → `UF-283` `progress-mark-figures.ts` | 1b |

⚠️ 範囲は `61ee792e` の行である。前の PR が入ると行がずれるので、波の席は関数の名で範囲を引き直す。

## 7. RVF-49: 分ける物と、理由を書いて残す物

pure と non-pure の両方を持つ 65 ファイルを 3 つに分けた（`/tmp` の `mixed.py` が各ファイルの頂の段の `@purity` の札を数え、札ごとの行を足した）。

| 組 | 数 | 小さいほうの側の行（中央値 / 最大） | 扱い | 理由 |
|:---|---:|:---|:---|:---|
| 分ける | 8 | — | 割る | `shown-tasks-hold.ts`・`tool-windows-hold.ts`・`view-place.ts`・`delay-diagnostics-hold.ts`・`document-file-flow.ts`（約 110 行の結線は残る）・`outcome-notices-and-questions.ts`・`agent-api-members.ts`・`mcp-relay-server.ts`。純粋な側が規則の値を決めるので、`UD-6` のどちらにも当たらない |
| K1 `Framework` の描き手と実装 | 22 | 83 / 584（純粋な関数 249） | 残す（`UD-6` の ①） | `dom-screen-surface/*` の 17、`dom-svg-surface.ts`・`dom-input-source.ts`・`canvas-rasterizer.ts`・`file-system-access-file-store.ts`・`web-socket-link.ts`・`default-browser.ts`。純粋な側は CSS の字・DOM の寸法・届いた文の読みを作る。別のファイルにしても `LY-5` で `pure` のユニットにできず、割るほどファイルが増えるだけである |
| K2 `SingleHtmlShell` の結線 | 30 | 46.5 / 196（純粋な関数 165） | 残す（`UD-6` の ①） | 前と同じ値かを比べて作り直しを省く関数と、手の束の組み立て。呼ぶ規則は内の層にある |
| K3 `Adapter`・UseCase | 5 | 23 / 72 | 残す（`UD-6` の ②） | `relayed-call.ts`・`file-gateway.ts`・`image-exporter.ts`・`embedded-html-codec.ts`・`notify-change-watchers.ts`。小さいほうが 100 行に満たず、大きいほうだけに仕える |

⭐ 全部を割ると、ファイルが 57 増え、各ファイルに頭の注（5 行）と import が足される。検査 55 の木の注の割合は今 10.0%（`6653` 行、許す上限 `6687` 行）で、余りは 34 行しかない。57 ファイルの頭の注だけで約 285 行が増え、基準線を上げずには通らない（`JDG-4777`）。

## 8. 波（3 本の Implementer が並べて直せる形）

3 本の筋（1a → 2a、1b → 3a、1c → 3b）は、触るファイルが重ならない。どの波も本 PR の後に develop から切る。

| 波 | 中身 | 触るファイル（ほかは読むだけ） | 前に入っているべき物 | 見積もり（推測、I の時間） |
|:---|:---|:---|:---|:---|
| 1a | A-2: M1・M2・M3 と `UF-226` → `UF-292`。4 ファイルの RVF-49 | `shown-tasks-hold.ts`・`tool-windows-hold.ts`・`view-place.ts`・`screen-session-queries.ts`（消す）、`UF-284`・`UF-285`・`UF-286`・`UF-292`、`advance-screen-session.ts`・`screen-renderer.ts` の入口、殻の呼び手、`published-entries.json`（自分の名だけ）、表 T-075 の `UF-226` の行、検査 105 の名簿の 1 行、試験 | 本 PR、PR 188 | 6 時間 |
| 1b | S-1・S-3 の一部: `input-command-translator.ts`・`item-grab.ts`・`import-document.ts`・`mspdi-codec.ts`・`schedule-task-figures.ts` | 左の 5 ファイル、`UF-259`〜`UF-261`・`UF-273`・`UF-274`・`UF-281`・`UF-282`・`UF-283`、試験 | 本 PR、PR 190、PR 193。⚠️ PR 196 と `CR-919` の波 B の名の付け替えは、後に入るほうが develop を取り込んで `grep -nE "isOrdered\|[sS]election\w*\.items\b"` を引き直す | 7 時間 |
| 1c | S-2: `properties-panel.ts`・`dom-screen-surface.ts`・`search-panel-drawing.ts`・`properties-panel-drawing.ts` | 左の 4 ファイル、`UF-262`〜`UF-269`・`UF-275`・`UF-276`・`UF-278`・`UF-279`、試験 | 本 PR、PR 187。⚠️ `properties-panel.ts` の付け替えは 1b と同じ扱い | 8 時間 |
| 2a | A-3 の殻の側: M5・M6・M7、`document-file-flow.ts` の S-3 | `document-file-flow.ts`・`document-intake.ts`（消す）・`outcome-notices-and-questions.ts`、`UF-277`・`UF-288`・`UF-289`・`UF-293`、`edit-task.ts`、`document-codec.ts`・`advance-screen-session.ts` の入口、`published-entries.json`（自分の名だけ）、表 T-075 の `UF-243` の行と `UF-225` の純粋性の欄、検査 105 の名簿の 2 行、試験 | 1a（同じ入口 `advance-screen-session.ts`） | 8 時間 |
| 3a | 取次と Agent API: M8、MCP の答え、`agent-api-members.ts` の S-3 と RVF-49 | `page-admission.ts`（消す）・`mcp-relay-server.ts`・`agent-api-members.ts`、`UF-280`・`UF-290`・`UF-291`、`mcp-tool-translator.ts` の入口、表 T-075 の `UF-245` の行、検査 105 の名簿の 1 行、試験 | 1b、`CR-919` の波 B、PR 185・188・196 | 5 時間 |
| 3b | 遅延診断: M4、`delay-diagnostics.ts` の S-4、`delay-diagnostics-report.ts` の S-1 | `delay-diagnostics-hold.ts`・`delay-diagnostics.ts`・`delay-diagnostics-report.ts`、`UF-258`・`UF-270`〜`UF-272`・`UF-287`、試験 | 1c、`CR-919` の波 A | 5 時間 |

- ⭐ `published-entries.json`（表 T-064）と各コンポーネントの入口は、どの波も自分の名の行だけを足す（`CR-581` の例外: 新しい辺が無く、振る舞いが変わらない）。後に入る波が develop を取り込み、行の衝突を解く。生成物は Integrator が取り込みで作り直す。
- ⭐ 各波は、移した後に元のファイルの行を検査 100 の基準線から消すか下げる（同じ commit）。
- ⭐ 各波は、空のユニットに中身を入れたら、`W4-adapter.md`・`W5-framework.md` の行を `🔧 実装済` にする（検査 24）。

## 9. 場面（Gherkin。波の試験と Verifier が照らす場面）

```gherkin
Feature: Moving a rule inward or splitting a file leaves every behavior unchanged

  Scenario: A wave moves code and nothing the person or the AI sees changes
    Given develop holds the wave's prerequisites
    When the Implementer moves the ranges of sections 5 and 6 into the units table T-075 names
    Then npm test passes the same tests as before the wave, and no test is deleted, skipped or weakened
    And npm run typecheck reports no error that develop did not report
    And check 100 names none of the wave's source files over 1,000 hand-written lines
    And check 18 finds src holding exactly the units of table T-075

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

  Scenario: The relay still admits and refuses pages as before
    Given wave 3a moved the page admission into McpToolTranslator
    When a page connects with a wrong key, an old version or a second connection
    Then GRS Relay refuses the page with the same close code as before the wave
    And the key comparison still runs in constant time inside mcp-relay-server.ts
```

## 10. 検査（本 PR の頭）

要約の行は PR の本文に貼る。

- `npm run gen:check`、`npm run typecheck`、`bash .claude/skills/spec-graph-check/check.sh` を本 PR の頭で走らせた（PR の本文に行）。
- 型検査は PR 195 の頭と同じ数（`error TS` 92 と `tsconfig.entity.json` の 4）。本 PR は 0 件足した。PR 195 の赤は `CR-919` の波 A・B が 0 にする。
- `check.sh` の赤は PR 195 の頭の赤（37・58・66・85・97）から増えない。66 は本 PR の commit が src を触るので `CR-921` の 1 行を求める（11 節の台帳の文）。

## 11. 台帳に写す文（Integrator へ）

| 台帳 | 写す文 |
|:---|:---|
| `perf-pending.md` | `CR-921`（仕様の PR）は src に空のユニット 36 を足しただけで、フレームごとの道を変えない。測りは各波の取り込みで行う |
| 名簿（CR の一覧） | `CR-921` を open で足す。波 1a〜3b が当てる |
| `handoff.md` | 波 1a・1b・1c は本 PR の後すぐに並べて始められる。3a は `CR-919` の波 B の後、3b は波 A の後 |
| `pending-decisions.md` | ③ の 1〜5 は席が決めた（覆してよい）。オーナーが覆すときは、行き先の表（5 節）の 1 行を直す CR を起こす |

## 12. 本 CR の持ち物でない物

- `CR-920`（別の Designer の仕事）。
- RVF-48（純粋さの順に並べる）: 本 CR の後、ほかのコードの行を全部取り込んでから行う。
- RVF-43・RVF-44・RVF-51: 開いている PR 188・190・187 が持つ。
- 辺の足し: ③ の 4。波が報告した関数を見て、BOSS-Coordinator が決める。

## 13. 測った命令

```bash
bash .claude/skills/spec-graph-check/check.sh                    # 検査 100（13 本）、数の行 rows=3791
python tools/generate_unit_tree.py --check                       # OK src/ holds exactly the 271 units
python .claude/skills/spec-graph-check/check-comment-rules.py    # 0 = ... which is the baseline
python .claude/skills/spec-graph-check/check-development-record.py
python .claude/skills/spec-graph-check/audit-ch5.py              # RESULT: PASS
python .claude/skills/spec-graph-check/impact.py T-062 T-063 T-074 T-075 T-276
python .claude/skills/spec-graph-check/induced.py T-062 T-063 T-074 T-075 T-276 CP-25
grep -rnE "UF-2(5[89]|[6-8][0-9]|9[0-3])\b|UT-20\b|UD-6\b" docs src tests tools   # 当てる前に 0 件
```
