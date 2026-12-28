# CR-945 —— 命令を 2 つ足す（変更履歴に 1 件足す `createChangeLogEntry`、今の予定を前回予定に写す `copyPlanToBaselineTasks`）

> 状態: 仕様だけを当てた。コードは、本 CR の後に別のスレッドが書く（5 節）。  
> —— 2026-12-29、Projects の Designer のスレッド。枝: `claude/project-thread-logmi2`。PR 303（`CR-944`）の頭 `572f3a120` から切り、`68ba11f71` を取り込んだ。PR 303 が先に入ることを前提にする。  
> 当てる裁定: `JDG-4955`（2 つの命令の名と中身、BGQA134 の問 2 の a）・`JDG-4956`（β に入れる）。オーナーは 2026-12-29 に、`copyPlanToBaselineTasks` の説明に「上書きすること」「正式に計画を変えたときだけ使うのを勧めること」「変更前のファイルを控えること」を書くと決めた（`JDG-` の番号は統合役が振る）。  
> 新しい ID: `CR-945`、`FR-384`・`FR-385`、表 T-754・表 T-755、`IMPS-2125`〜`IMPS-2135`、`UN-22`・`UN-23`、`CM-121`・`CM-122`、`SCN-207`〜`SCN-215`。`FR-384`・`FR-385`・`T-754`・`T-755`・`IMPS-2125`・`UN-22`・`UN-23`・`CM-121`・`CM-122`・`SCN-207`・`CR-945` は、2026-12-29 に、新しい順の 40 の枝（手元と remote）の `docs/spec`・`change-request`・`tests` で 0 件だった。続きの番号（`IMPS-2126` 以降・`SCN-208` 以降）は、木 `572f3a120` で使う最大の番号の次から続けて取った。  
> 残る問い: 1（7 節の英文を、この文でよいか）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-8`・`GL-010`（AI との連携）—— AI エージェントが、変更の理由を文書に残し、計画を直す前の予定を前回予定に残せる。どちらも、人の手も自作の台本も要らない。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・食い違い）、**R2** の **OKPN**・**OMPV**、`NDD`、規則 02 の 1 節（`impact.py`・`induced.py`）、規則 07 の文の決まり。

- 同じ働きの道を先に探した。変更履歴に足す道は、画面にも `Agent API` にも無かった（`changeLogEntries` を書くのは、ファイルを読むときと変換のページだけ）。前回予定を書く道は、別のファイルを重ねて開く `OP-9` だけで、人の選択が要る。よって 2 つの命令は二重にならない。
- R1b の食い違い: `UC-013` の注は「変更の理由を残す道は β の後に決める」と書いていた。裁定が新しいので書き換えた。`SCN-52` の題は「会話も変更の理由も保存しない」と言い切っていたので、AI エージェントが変更履歴に足さないときの場面だと分かる題にした。
- R1b の食い違い（直していない）: `AT-132`（`changeDescription`）の説明は「なぜそう変えたか」だが、用語集は「何が変わったか」であり、「なぜ」は `AT-229`（`reason`）が持つ。本 CR の命令の説明は用語集に合わせた。`AT-132` の説明を直すかは、台帳の `DFC-` の行で決める。
- OKPN・NDD: 運ぶ値の名は新しく作らない。`changeDescription`・`affectedArea`・`reason`・`remarks` は GRS JSON の `ChangeLogEntry` の鍵と同じ名、`taskUids` は `readDocument`（`AM-3`）の引数と同じ名である。ただし `readDocument` は空の並びも全部と読み、本命令は空の並びを断る（決定 2）。
- 指示の言葉「変更記録」「基準線」は、仕様の確定した語「変更履歴」「前回予定」で書いた。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1: `createChangeLogEntry` の `changeDescription` だけを必須にする。GRS JSON のスキーマは `changedAt` のほかをどれも省けるが、中身の無い 1 件は何も伝えない。
- 決定 2: `taskUids` を省いた `copyPlanToBaselineTasks` は、前回予定の全部を置き換える（`OP-9` と同じ）。空の並びは断る —— 呼び手がタスクを絞って 0 件になったとき、残したい前回予定が全部消える。名指したときは、ほかの行を保つ。
- 決定 3: 文書に無い `uid` が 1 つでもあれば断る。飛ばして写すと、呼び手は写し漏れに気づけない。
- 決定 4: `copyPlanToBaselineTasks` は、前回予定を重ねるかの設定（`S-69`）を変えない。見せたい呼び手は、同じバッチで `editDocumentSettings` を渡す。
- 決定 5: 2 つの命令とも「元に戻す」の対象にする（`UN-22`・`UN-23`）。変更と同じバッチで渡せば、1 度の「元に戻す」で両方が戻る。
- 決定 6: 変更履歴だけの書き込みは、スケジュールデータの群の刻を動かさない（表 T-052 の `DR-4` で、変更履歴はどちらの群にも入らない）。
- 決定 7: バッチの中では、先に並ぶ命令を当てた後の予定を写す（`IMPS-2134`）。今の書き込みの道が命令を順に当てるのと同じである。全体をずらす 2 つの命令（`CM-98`・`CM-99`）は前回予定も一緒に動かす（表 T-377 の `BS-1`、表 T-379 の `WH-7`）ので、先に写しても、ずらす前の日付は残らない。本 CR は、ずらす命令の決まりを変えない。
- 決定 8: 使い方の勧め（正式に承認したときだけ使う・先にファイルを控える・理由を変更履歴に残す）は、説明に書くだけで、`GRS` は確かめない。`GRS` は、計画が承認されたかも、ファイルを控えたかも知る手段を持たない。
- 決定 9: 画面に入口を足さない。裁定は、`Agent API`・GRS Relay・GRS CLI の命令だけを言う。

---

## 1. 対応（仕様の文）

| 所 | 変えたこと |
| --- | --- |
| `spec-ch4-15.md` | `FR-384` と 表 T-754（`IMPS-2125`〜`IMPS-2128`）を足した |
| `spec-ch4-07.md` | `FR-385` と 表 T-755（`IMPS-2129`〜`IMPS-2135`）を足した |
| `spec-ch4-04.md` 表 T-027 | `UN-22`・`UN-23` を足した |
| `spec-ch1-3.md` `UC-013` | 変更の理由についての注を書き換えた |
| `_source/document-commands.json` | `CM-121`・`CM-122` を足した（`union` は `UnimplementedDocumentCommand`。5 節で変える） |
| `_source/glossary.json` | 2 つの命令の名を足した |
| `08-10-test.md` | `SCN-207`〜`SCN-215` を足し、`SCN-52` の題を直した |
| `.claude/skills/spec-graph-check/source_refs.py` | 検査 83 の表に、まだ実装していない命令が書くエンティティ 2 つを足した |

### 1.1 数の見込み

| 数 | 増える数 |
| --- | --- |
| 要求（uid） | 2 |
| 表 | 2 |
| 表の行 | 15（`IMPS-` 11・`UN-` 2・`CM-` 2） |
| 場面 | 9 |
| 図・設定値・画面の言葉 | 0 |

---

## 2. 影響（`impact.py`・`induced.py`、2026-12-29、木 `572f3a120` に本 CR を当てた後）

- `induced.py`（種 `FR-384` `FR-385` `FR-015` `FR-031` `FR-063` `UC-013` `UN-22` `UN-23` `CM-121` `CM-122`）: 種 10、辺 15、輪 2 つ（`CM-121`・`FR-031`・`FR-063`・`FR-384`・`UC-013` ／ `CM-122`・`FR-385`）。輪ごとに 1 度で書いた。
- `FR-015`・`FR-031`・`FR-063` の今ある文と行は変えない。

---

## 3. 変えない範囲

- GRS JSON のスキーマと形式の版。命令は、今ある鍵だけを書く。
- 表 T-107（メンバー）。命令は `applyCommands`（`AM-7`）の中で運ぶ。
- 重ねて開く道（`OP-9`）と `S-69` の規則。
- `Agent API` の版。命令が動くコードと同じ PR で上げる（5 節の 6）。

---

## 5. Implementer が直す所

触るファイル（どれも `68ba11f71` の木の名）:

1. `src/use-case/edit-document/edit-change-log.ts`（新しいユニット）: `ChangeLogCommand` を扱い、`changeLogEntries` の末尾に 1 件足す。字の数の範囲（`IMPS-2125`）もここで確かめて断る —— 生成した `grs-json-schema.ts` の命令の形は、文字列の長さを持たない。範囲を外れた値を書くと、`GRS` は保存した文書を読み直せない。
2. `src/use-case/edit-document/edit-baseline-task.ts`（新しいユニット）: `BaselineTaskCommand` を扱い、表 T-755 を当てる。5 列の写しは `import-document.ts` の `baselineTaskOf`（公開していない）が既に持つ。`Schedule` へ移して両方から呼び、2 つ書かない（`published-entries.json` に名を足す）。タスクが 1 つも無く、`taskUids` も無いときは、`baselineTasks` の鍵ごと消す（`IMPS-2130`）。空の並びは断る（`IMPS-2132`）。断る理由の名は `RefusalReason`（`AV-4`）と命令の拒否の、今ある名から選ぶ —— 新しい名が要ると分かったら、足さずにオーナーに問う。`IMPS-2135` の断りは `document-change-plan.ts` の今の点検（`scheduleBreachesOf`）が既に行うので、新しく書かずに試験で確かめる。写した結果が今と同じなら、受け取った文書をそのまま返す（`IMPS-1999`）。
3. `src/use-case/edit-document/edit-document.ts`: `ROUTE_TABLE` に 2 つの組を足す（`COMMAND_KINDS_BY_UNION` は 5 の生成器が刷る）。`editDocument` は今、時刻と書き手を受け取らない —— `createChangeLogEntry` のために渡す道を、省ける引数で足す。省いて呼ばれた `createChangeLogEntry` は断る。
4. `src/use-case/apply-document-change/document-change-plan.ts`: `editDocument` に `updatedAt` と `editorOf(editedBy)` を渡す。文書刻印に書く値と同じ値を使う（`IMPS-2126`・`IMPS-2127`）。`Editor` の鍵は `type`、`changedBy` の鍵は `editorType` で、名が違う。`editDocument` を呼ぶほかの 5 か所（`edit-task.ts`・`link-tasks.ts`・`copy-and-paste.ts`・`document-file-flow.ts`・`held-press-preview.ts`）は `createChangeLogEntry` を渡さないので、引数を省いたまま変えない。
5. 原稿と生成器: `document-commands.json` の `CM-121` の `union` を `ChangeLogCommand`、`CM-122` の `union` を `BaselineTaskCommand` に変える。`tools/generate_document_commands.py` の `UNITS` と `source_refs.py` の表に 2 つの組を足し、`source_refs.py` の `UnimplementedDocumentCommand` を `{'TaskGroup'}` に戻す。`components.json` の `EditDocument` の説明に 2 つの集約を足し、新しい import が要る辺（`DocumentStamp` への辺）を足す。`spec-ch5-01.md` の 表 T-075 に 2 つのユニットの行（どちらも `pure`、負う要求は `FR-384`（`OW-1`）と `FR-385`（`OW-1`））を足し、表 T-063 の `UT-2` と `UF-10` のファイルの数と、ユニットの総数を直す。
6. `Agent API` の版: `agent-api-members.json` の `version` を `4.0.0` から `4.1.0` に上げる（足す変更なのでマイナー、規則 10 の 1 節）。`agent-api-revisions.json` に `{"agentApiVersion": "4.1.0", "whenRelayIsOlder": "recommendUpdate", "whenPageIsOlder": "recommendUpdate"}` を足す。断る下限は `4.0.0` のまま、勧める下限は `4.1.0` になる。
7. 版の試験: `cr-822-a-call-shape-change-raises-the-agent-api-version.contract.test.ts` に `4.1.0` の対を足す（命令は指紋に入らないので、指紋は `4.0.0` と同じ見込み。走らせて確かめる）。版を字で書いた `cr-765-the-agent-api-type-and-the-relayed-params.contract.test.ts`（62〜65 行）と `cr-882-a-page-without-a-relay-key-connects-to-grs-relay-afterwards.contract.test.ts`（314 行）、2 つの下限を今の版と等しいと置く `tests/contract/relay-page-versions.ts` を直す。どれも `tests/contract/`。
8. 命令の数や並びを数える試験: `tests/contract/cr-766-*`・`cr-919-*`・`dfc-2642-*`、`tests/unit/uf-297-planned-batch.test.ts` を走らせ、赤になった所だけを見る。`cr-435-every-requirement-names-a-unit` は、`FR-384`・`FR-385` を負うユニットが 表 T-075 に無い間は赤になる（5 の行を足せば戻る）。

⚠️ 本 PR だけを develop に入れない。コードの PR と一緒に入れる。理由は 2 つ:

- 型検査が赤になる見込みである。`edit-document.ts` の生成した型が `ChangeLogEntry` を使うが、手で書く import がまだ無く、`ROUTE_TABLE` も 2 つの命令の道を持たない。
- `grs-commands.schema.json` と `applyCommands` の説明は、2 つの命令をもう載せている。コードが無い間、AI エージェントが送ると `GRS` は断る。

今からある振る舞い（本 CR では変えない）: 前回予定が今の予定と同じときに、`copyPlanToBaselineTasks` と、`S-69` を真にする `editDocumentSettings` を 1 つのバッチで渡すと、`document-change-plan.ts` は、命令の種類と文書の全体の変化だけを見るので、戻しても何も変わらない段を 1 つ積む。ほかの「元に戻す」の対象の命令でも同じことが起きる。

GRS CLI（PR 298）: `tools/grs-cli/grs-cli-core.ts` は `applyCommands` の束を `Agent API` と同じ道へ渡すので、命令ごとの直しは要らない見込み。凍結の後に、CLI を新しい木で組み直し、`--writerName` の名が `changedBy.name` に入ることと、2 つの命令が通ることを試験で確かめる。

---

## 6. 試験（Gherkin は `docs/spec/08-10-test.md`）

| 場面 | 見ること |
| --- | --- |
| `SCN-207` | 時刻と書いた者を GRS が入れ、末尾に足す。スケジュールデータの群の刻は動かない |
| `SCN-208` | 変更と変更履歴が、1 度の「元に戻す」で戻る |
| `SCN-209` | 名指さなければ全部を置き換える |
| `SCN-210` | 名指せば、名指した行だけを書く |
| `SCN-211` | 無いタスクを名指せば断り、何も変えない |
| `SCN-212` | 写す命令を先に並べれば、直す前の予定が残る |
| `SCN-213` | 空の `changeDescription` を断る |
| `SCN-214` | 写してからずらすと、前回予定も動く |
| `SCN-215` | 空の `taskUids` を断る |

---

## 7. 外に出る文（❓ オーナーの答え待ち）

`grs-commands.schema.json` と `applyCommands` の説明に出る、AI が読む英文。名と、受け取る値の名は決まっている。

`createChangeLogEntry`:

> Adds one entry at the end of `changeLogEntries`, the Change Log of the document.  
> `changeDescription` says what changed, `affectedArea` names the part of the document that the change affected, `reason` gives the reason for the change, and `remarks` holds anything else about the change.  
> GRS fills in `changedAt` with the time of the write and `changedBy` with the editor that sends the command.  
> Send `createChangeLogEntry` in the same batch as the commands that change the schedule, so that one undo reverses the schedule change and removes the new entry.

`copyPlanToBaselineTasks`:

> Copies `uid`, `name`, `start`, `finish` and `milestone` of tasks into `scheduleData.baselineTasks`, the earlier plan that GRS draws as Baseline Outlines.  
> `copyPlanToBaselineTasks` overwrites the baseline. Use `copyPlanToBaselineTasks` only when the project officially approves the first plan or a change of the plan, not to follow daily delays. Back up the file before the command. Send `createChangeLogEntry` in the same batch to record the reason.  
> GRS copies the plan after applying the earlier commands of the same batch. To make an approved change the new baseline, put `copyPlanToBaselineTasks` after the commands that edit the tasks. To keep the plan from before the edit, put `copyPlanToBaselineTasks` before the commands that edit the tasks. `shiftScheduleByMinutes` and `shiftScheduleToStartDay` also move `baselineTasks`, so a copy does not keep the dates from before a shift.  
> When `taskUids` is absent, GRS copies every task and replaces all rows of `baselineTasks`. When `taskUids` names tasks, GRS writes only the rows of the named tasks and keeps the other rows.  
> When `taskUids` is empty or a uid in `taskUids` names no task, GRS refuses the command.  
> `copyPlanToBaselineTasks` changes no task and leaves `/scheduleCanvasElements/isBaselineOutlineVisible` unchanged. To show the Baseline Outlines, set `/scheduleCanvasElements/isBaselineOutlineVisible` to true with `editDocumentSettings`.

---

## 8. この PR の木で走らせた検査

`check.sh` は、最初のコミット `b684ba75f` で測った。その後の直し（PR 303 の `68ba11f71` の取り込みと、確かめの指摘）の木では、生成と `gen:check`、検査 46・83 だけを走らせた。残りは、確かめの席が新しい頭で走らせる。

PC の速さを別のチームが測っている間なので、node を使う検査と試験は走らせていない。型検査・build・`vitest` は、この PR では測っていない。

| 命令 | 結果 |
| --- | --- |
| `npm run gen` と `npm run gen:check` の中の Python の命令を、直に 1 つずつ | 赤 0 |
| `bash .claude/skills/spec-graph-check/check.sh`（`node`・`npx`・`npm` を、何もせず失敗する物に差し替えた） | `FAILURES ABOVE -- red: 58 66 85 86 95 96 97 98`（下の注） |

- 検査 58・85・86・95・96・98 は node が要るので、測っていない（赤は差し替えのため）。
- 検査 66 は、PR 303 のコミット 2 つ（`CR-944`）が性能の測り待ちの一覧に無いためで、本 CR の前からある。本 CR も `src/` の生成物を変えるので、統合役は `CR-945` の行も書く。
- 検査 97 は、`b684ba75f` で、実装の無い要求が 5 > 3（`FR-384`・`FR-385`）、実装の無い行が 402 > 390（本 CR の分は 11）。その後に `IMPS-2134`・`IMPS-2135` を足したので、行は 2 つ増える見込み。コードの PR で戻る。
- 書いた後に、別の Codex（読むだけ、`gpt-6.3-astra` high）に差分を読ませた。指摘 15 件を 1 件ずつ確かめ、13 件を仕様・場面・英文・5 節に反映した。残る 2 件は変えない: 段が空になる件（上の「今からある振る舞い」）と、`AT-132` の説明の件（0 節 ②）。
