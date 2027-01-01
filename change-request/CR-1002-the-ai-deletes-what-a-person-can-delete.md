# CR-1002 —— AI にも人と同じ削除を許し、消す前に AI に聞かせる

> 土台は CR-998（PR 400）の `46baefd18`。オーナーの答えは BGQA178 の 3 問（どれも a）。
> タスクグループの移動（BGQA176 の問 1）、前回予定を写す命令（CR-998 が持つ）、β の後でそろえる 3 つの操作は、この CR に入れない。

## 0. 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-010`（AI との連携）。人は画面で、編集できる人を限ったタスクグループを丸ごと消せる。AI が同じ事をすると、GRS は断っていた。人と AI の決まりを 1 つにそろえる。

### ② レビュー観点のどの条項を当て、何が出たか

- R1a（完全性）。「AI に断ったままにする」決まりは `FR-065`・`FR-401`・`FR-020` に散っていて、訳を 1 か所で読めなかった。表 T-035 の `AG-16` に 3 つと訳をまとめた。
- R2 の DRY。AI だけを断る分かれ目を消し、削除の判定を人と AI で 1 つにした。使わなくなった関数 `hasReadOnlyDeletion` も消した。印の値は原稿 `agent-api-members.json` だけが持ち、表 T-775 と MCP の道具の一覧は原稿から刷る。
- OKPN（1 つの名前に 1 種類の値）。原稿の `purity` は、関数の純粋性だけを表す。書き出しの 6 つは `purity` では読むだけだが、取次がファイルを書くので、印を `purity` から作らず、別の鍵 `toolEffect` に持たせた。
- OMPV（1 つの値に 1 つの意味）。`toolEffect` の 3 つの値は、どの道具にも 1 つだけ当たる。
- R6（網羅）。道具 34 個の印を、原稿を読まずに試験に書き写した。道具を足すと、印が無ければ生成器が止まり、印を付けても試験の表に行が無ければ赤になる。

### ③ 持ち主に問わずに決めたこと（覆してよい）

決定 1。AI への説明文は、`applyCommands` の道具の説明に置く。削除の命令は `applyCommands` だけを通るので、AI は消す直前に読む。初期化の案内には重ねて書かない。

決定 2。読むだけの道具には `readOnlyHint` だけを載せ、`destructiveHint` を載せない。MCP は、読むだけの道具の `destructiveHint` を読まない。

決定 3。`undoEdit` と `redoEdit` は「消すかもしれない」とする。やり直しは削除をもう一度行い、元に戻すと、足したものが消える。

決定 4。`Agent API` の版は上げない。道具の名・引数・戻り値は変わらない。印は、今ある道具の説明に足す情報である。

## 1. 触ってよいファイルと編集計画

触ってよいファイル: `docs/spec` の 4 章（`FR-111`・表 T-275・表 T-035）・8 章、`agent-api-members.json` とスキーマと生成器 2 本、`_assets/design-mcp-relay.md`、`edit-task-group.ts`、`mcp-tool-translator.ts`、関わる試験。台帳・`dist/`・版・検査の基準線は読むだけにする。

| 直す所 | 変更 |
| --- | --- |
| 表 T-275 の `GP-7` と `FR-111` の理由 | AI の削除を断る 4 文を外し、画面からの削除と同じ決まりを当てる |
| 表 T-035 | `AG-16`（AI に渡さない 3 つの操作と訳）、`AG-17`（消す前に聞く決まりを説明に書く）、`AG-18`（道具の印）を足す |
| 表 T-775（新しい表） | 印の 3 つの区分と、34 の道具の割り当て。行は `IMPS-2430`〜`IMPS-2432` |
| 表 T-107 の `AM-7` | 道具の説明に、BGQA178 の問 1 の英語の文を字のまま足す |
| 8 章 | `SCN-922` を「1 つだけ消そうとすると断る」に直す。`SCN-970`〜`SCN-974` を足す |

予測は、表が 1 増、表の行が 6 増（`AG-16`〜`AG-18`・`IMPS-2430`〜`IMPS-2432`）、場面が 5 増、要求と図の増減が各 0。

### 道具の印

| 印 | 数 | 道具 |
| --- | --- | --- |
| 読むだけ | 15 | `pageAgentApiVersion`・`newestKnownGrsJsonVersion`・`readPageUrl`・`readSchema`・`readHowToConvertScheduleToGrsJson`・`readDocument`・`readStamp`・`readSelection`・`readSearchRows`・`readTasks`・`validateDocument`・`readTableRows`・`readDrawnTasks`・`readDelayDiagnosis`・`watchChanges` |
| 見せ方だけを変える | 7 | `openPageInBrowser`・`requestOpenFile`・`focusTask`・`showOnlyTasks`・`runDelayDiagnosis`・`closeWindow`・`closePropertiesPanel` |
| 消すか上書きすることがある | 12 | `applyCommands`・`importDocument`・`reopenFile`・`applyFixProposals`・`undoEdit`・`redoEdit`・`exportJson`・`exportMspdi`・`exportSvg`・`exportPng`・`exportEmbeddedHtml`・`exportFixLogTsv` |

削除の命令（`deleteTask`・`deleteTaskGroup` ほか、名が `delete` で始まる命令）を運ぶ道具は `applyCommands` だけであり、「消すかもしれない」の印を持つことを試験が確かめる。

### 変わらない断り

- 編集できる人を限ったタスクグループのタスクを 1 つだけ選んで消す事と、名前・日付などの中身の編集は、人にも AI にも断る（`GP-1`）。
- AI の `moveTaskGroup` が、編集できる人を限ったタスクグループのタスクの親を変える事は断る（答え待ち）。
- つなぐスイッチ・保存先と許しの設定・透かしは、動きを変えていない。

## 2. 影響と閉路

`spec-graph-check` の `impact.py` と `induced.py` を、変更の前（`46baefd18`）と後で使った。対象は `AG-5 AG-10 AG-12 FR-064 FR-150 FR-111 FR-032 GP-1 GP-7 AM-7`。後は `AG-16`〜`AG-18` を加えた。

| 対象 | 参照（前） | 参照（後） |
| --- | --- | --- |
| `AG-5` | 6 | 7 |
| `AG-10` | 6 | 7 |
| `AG-12` | 159 | 161 |
| `FR-064` | 85 | 90 |
| `FR-150` | 29 | 38 |
| `FR-111` | 41 | 43 |
| `FR-032` | 69 | 72 |
| `GP-1` | 17 | 17 |
| `GP-7` | 10 | 11 |
| `AM-7` | 10 | 11 |
| `AG-16`・`AG-17`・`AG-18` | — | 0・3・2 |

閉路は前も後も 2 つである。`AG-12 FR-150` は変わらない。`FR-032 FR-111 GP-1 GP-7` に `AG-17` と `AM-7` が加わり、4 から 6 になった。`GP-7` が「消す前に聞く決まり」を `AG-17` に指し、`AG-17` が `FR-032` の確認を指すからである。6 つは 1 つの計画で 1 度に書いた。規則の持ち主は 1 つずつのままである。

表・行・場面の増え方は予測どおり。

## 3. 確かめ

@@CHECKS@@

## 4. 台帳への追記案

| 台帳 | 文案 |
| --- | --- |
| `rulings.md` | BGQA178 の問 1〜3 の答え（どれも a）を、統合時に採る番号で足す。JDG-503 の問 3 の③（AI は編集権限の無いタスクグループを消せない）を、BGQA178 の問 1 が置き換える。人と AI の差として残すのは、つなぐスイッチ・保存先と許しの設定・透かしを消す事の 3 つと、GRS のリセットである |
| `defects.md` の `DFC-730` | CR-1002 で、編集できる人を限ったタスクグループの削除と、親のタスクと一緒に子が消える削除を、AI にも許した |
| `changelog.md` | 編集できる人を限ったタスクグループを、AI も人と同じに消せるようにした。AI への説明文に、消す前に名前を挙げて 1 回聞く決まりを足した。MCP の道具 34 個に、読むだけか書き換えるかの印を付けた（`AG-16`〜`AG-18`、表 T-775、CR-1002） |
