# CR-945 —— 命令を 2 つ足す（変更履歴に 1 件足す `createChangeLogEntry`、今の予定を前回予定に写す `copyPlanToBaselineTasks`）

> 状態: 仕様だけを当てた。コードは、本 CR の後に別のスレッドが書く（5 節）。  
> —— 2026-12-29、Projects の Designer のスレッド。枝: `claude/project-thread-logmi2`。PR 303（`CR-944`）の頭 `572f3a120` から切った。PR 303 が先に入ることを前提にする。  
> 当てる裁定: `JDG-4955`（2 つの命令の名と中身、BGQA134 の問 2 の a）・`JDG-4956`（β に入れる）。  
> 新しい ID: `CR-945`、`FR-384`・`FR-385`、表 T-754・表 T-755、`IMPS-2125`〜`IMPS-2133`、`UN-22`・`UN-23`、`CM-121`・`CM-122`、`SCN-207`〜`SCN-211`。`FR-384`・`FR-385`・`T-754`・`T-755`・`IMPS-2125`・`UN-22`・`UN-23`・`CM-121`・`CM-122`・`SCN-207`・`CR-945` は、2026-12-29 に、新しい順の 40 の枝（手元と remote）の `docs/spec`・`change-request`・`tests` で 0 件だった。続きの番号（`IMPS-2126` 以降・`SCN-208` 以降）は、木 `572f3a120` で使う最大の番号の次から続けて取った。  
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
- OKPN・NDD: 運ぶ値の名は新しく作らない。`changeDescription`・`affectedArea`・`reason`・`remarks` は GRS JSON の `ChangeLogEntry` の鍵と同じ名、`taskUids` は `readDocument`（`AM-3`）の引数と同じ名と同じ読み方（空か省けば全部）である。
- 指示の言葉「変更記録」「基準線」は、仕様の確定した語「変更履歴」「前回予定」で書いた。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1: `createChangeLogEntry` の `changeDescription` だけを必須にする。GRS JSON のスキーマは `changedAt` のほかをどれも省けるが、中身の無い 1 件は何も伝えない。
- 決定 2: `taskUids` を名指さない `copyPlanToBaselineTasks` は、前回予定の全部を置き換える（`OP-9` と同じ）。名指したときは、ほかの行を保つ。
- 決定 3: 文書に無い `uid` が 1 つでもあれば断る。飛ばして写すと、呼び手は写し漏れに気づけない。
- 決定 4: `copyPlanToBaselineTasks` は、前回予定を重ねるかの設定（`S-69`）を変えない。見せたい呼び手は、同じバッチで `editDocumentSettings` を渡す。
- 決定 5: 2 つの命令とも「元に戻す」の対象にする（`UN-22`・`UN-23`）。変更と同じバッチで渡せば、1 度の「元に戻す」で両方が戻る。
- 決定 6: 変更履歴だけの書き込みは、スケジュールデータの群の刻を動かさない（表 T-052 の `DR-4` で、変更履歴はどちらの群にも入らない）。
- 決定 7: 画面に入口を足さない。裁定は、`Agent API`・GRS Relay・GRS CLI の命令だけを言う。

---

## 1. 対応（仕様の文）

| 所 | 変えたこと |
| --- | --- |
| `spec-ch4-15.md` | `FR-384` と 表 T-754（`IMPS-2125`〜`IMPS-2128`）を足した |
| `spec-ch4-07.md` | `FR-385` と 表 T-755（`IMPS-2129`〜`IMPS-2133`）を足した |
| `spec-ch4-04.md` 表 T-027 | `UN-22`・`UN-23` を足した |
| `spec-ch1-3.md` `UC-013` | 変更の理由についての注を書き換えた |
| `_source/document-commands.json` | `CM-121`・`CM-122` を足した（`union` は `UnimplementedDocumentCommand`。5 節で変える） |
| `_source/glossary.json` | 2 つの命令の名を足した |
| `08-10-test.md` | `SCN-207`〜`SCN-211` を足し、`SCN-52` の題を直した |
| `.claude/skills/spec-graph-check/source_refs.py` | 検査 83 の表に、まだ実装していない命令が書くエンティティ 2 つを足した |

### 1.1 数の見込み

| 数 | 増える数 |
| --- | --- |
| 要求（uid） | 2 |
| 表 | 2 |
| 表の行 | 13（`IMPS-` 9・`UN-` 2・`CM-` 2） |
| 場面 | 5 |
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

触るファイル（どれも `572f3a120` の木の名）:

1. `src/use-case/edit-document/edit-change-log.ts`（新しいユニット）: `ChangeLogCommand` を宣言し、`changeLogEntries` の末尾に 1 件足す。
2. `src/use-case/edit-document/edit-baseline-task.ts`（新しいユニット）: `BaselineTaskCommand` を宣言し、表 T-755 を当てる。`import-document.ts` の `baselineTaskOf` が同じ 5 列を既に写すので、写しを作らず 1 つにする。写した結果が今と同じなら、受け取った文書をそのまま返す（`IMPS-1999`）。
3. `src/use-case/edit-document/edit-document.ts`: `COMMAND_KINDS_BY_UNION` と `ROUTE_TABLE` に 2 つの組を足す。`editDocument` は今、時刻と書き手を受け取らない —— `createChangeLogEntry` のために渡す道を足す。
4. `src/use-case/apply-document-change/document-change-plan.ts`: `editDocument` に `updatedAt` と `editorOf(editedBy)` を渡す。文書刻印に書く値と同じ値を使う（`IMPS-2126`・`IMPS-2127`）。`Editor` の鍵は `type`、`changedBy` の鍵は `editorType` で、名が違う。
5. 原稿と生成器: `document-commands.json` の `CM-121` の `union` を `ChangeLogCommand`、`CM-122` の `union` を `BaselineTaskCommand` に変える。`tools/generate_document_commands.py` の `UNITS` と `source_refs.py` の表に 2 つの組を足し、`source_refs.py` の `UnimplementedDocumentCommand` を `{'TaskGroup'}` に戻す。`spec-ch5-01.md` の 表 T-075 に 2 つのユニットの行（どちらも `pure`、負う要求は `FR-384`（`OW-1`）と `FR-385`（`OW-1`））を足し、表 T-063 の `UT-2` と `UF-10` のファイルの数と、ユニットの総数を直す。
6. `Agent API` の版: `agent-api-members.json` の `version` を `4.0.0` から `4.1.0` に上げる（足す変更なのでマイナー、規則 10 の 1 節）。`agent-api-revisions.json` に `{"agentApiVersion": "4.1.0", "whenRelayIsOlder": "recommendUpdate", "whenPageIsOlder": "recommendUpdate"}` を足す。`tests/contract/cr-822-a-call-shape-change-raises-the-agent-api-version.contract.test.ts` に `4.1.0` の対を足す（命令は指紋に入らないので、指紋は `4.0.0` と同じ見込み。走らせて確かめる）。
7. 命令の数や並びを数える試験: `tests/contract/cr-766-*`・`cr-919-*`・`dfc-2642-*`、`tests/unit/uf-297-planned-batch.test.ts` を走らせ、赤になった所だけを見る。

⚠️ コードが入るまで、型検査は赤になる見込みである。`edit-document.ts` の生成した型が `ChangeLogEntry` を使うが、手で書く import がまだ無く、`ROUTE_TABLE` も 2 つの命令の道を持たない。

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

---

## 7. 外に出る文（❓ オーナーの答え待ち）

`grs-commands.schema.json` と `applyCommands` の説明に出る、AI が読む英文。名と、受け取る値の名は決まっている。

`createChangeLogEntry`:

> Adds one entry at the end of `changeLogEntries`, the Change Log of the document.  
> `changeDescription` says what changed, `affectedArea` names the part of the document that the change affected, and `reason` says why the change was made.  
> GRS fills in `changedAt` with the time of the write and `changedBy` with the editor that sends the command.  
> Send `createChangeLogEntry` in the same batch as the commands that make the change, so that one undo takes back both.

`copyPlanToBaselineTasks`:

> Copies the current plan of tasks (`name`, `start`, `finish` and `milestone`) into `scheduleData.baselineTasks`, the earlier plan that GRS draws as Baseline Outlines.  
> When `taskUids` is absent or empty, GRS copies every task and replaces all rows of `baselineTasks`. When `taskUids` names tasks, GRS writes only the rows of the named tasks and keeps the other rows.  
> When a uid in `taskUids` names no task, GRS refuses the command.  
> `copyPlanToBaselineTasks` changes no task and does not show or hide the Baseline Outlines. To show the Baseline Outlines, set `/scheduleCanvasElements/isBaselineOutlineVisible` to true with `editDocumentSettings`.

---

## 8. この PR の木で走らせた検査

PC の速さを別のチームが測っている間なので、node を使う検査と試験は走らせていない。型検査・build・`vitest` は、この PR では測っていない。

| 命令 | 結果 |
| --- | --- |
| `npm run gen` と `npm run gen:check` の中の Python の命令を、直に 1 つずつ | 赤 0 |
| `bash .claude/skills/spec-graph-check/check.sh`（`node`・`npx`・`npm` を、何もせず失敗する物に差し替えた） | `FAILURES ABOVE -- red: 58 66 85 86 95 96 97 98`（下の注） |

- 検査 58・85・86・95・96・98 は node が要るので、測っていない（赤は差し替えのため）。
- 検査 66 は、PR 303 のコミット 2 つ（`CR-944`）が性能の測り待ちの一覧に無いためで、本 CR の前からある。本 CR も `src/` の生成物を変えるので、統合役は `CR-945` の行も書く。
- 検査 97 は、実装の無い要求が 5 > 3（`FR-384`・`FR-385`）、実装の無い行が 402 > 390（本 CR の分は `IMPS-` 9 と `UN-` 2 の 11）。コードの PR で戻る。
