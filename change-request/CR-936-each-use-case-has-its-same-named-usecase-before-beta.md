# CR-936 —— 仕様のユースケース 12 個に、同じ名の UseCase をそろえる（OPQ-26、DFC-3749・DFC-3771。計画の仕事 9）

> 状態: ⭐ **対応表と当てる順を書いた（仕様もコードも替えていない）。** 仕様の直しとコードの直しは、Implementer が 1 本の PR で一緒に当てる（理由は 0 節の ③-1）。  
> —— 2026-12-27、Projects の Designer のスレッド「UseCase 12 個の名を仕様にそろえる」。  
> 枝: `claude/project-thread-sdfujp`。  
> PR 277（CR-935）の頭 `8a2aaefe` から切った（`8a2aaefe` は develop の頭 `0686563a` の上の 1 コミット）。develop への draft。  
> 当てる答え: `JDG-4143`（`UC-015` は `DiagnoseDelay`）、`JDG-4149`（`UC-018`〜`UC-022` の名と、ほかの 20 の名）、`JDG-4161`（BGQA14 の問 8 の 7 行。行 5 = `DFC-3749`、行 7 = `DFC-3771`）。  
> 新しい ID: `CR-936` だけ。  
> `CR-936` は、2026-12-27 14:35 UTC に、開いている PR（`search/issues` の `is:pull-request CR-936` は閉じた PR 152 の数字の一部だけを返した）と、`origin/develop`・PR 277・PR 278 の木（`git grep -l CR-936`）で 0 件だった。  
> 本 CR が使う予定の ID（Implementer が当てる直前に空きを確かめる）: `CP-58`〜`CP-66`、`PI-58`〜`PI-66`、`UF-304`〜`UF-311`。  
> 2026-12-27 14:40 UTC に、`origin/develop`・PR 277・PR 278 の `docs/spec/spec-ch5-01.md` で、`CP-` の最大は `CP-57`、`UF-` の最大は `UF-303` だった。  
> 外に出る名（画面の言葉、GRS JSON のキーと値、コマンド、AI 向けの名と説明、書き出すファイル名）は 1 つも変えない。  
> 動きは変えない。コードの中身は 1 行も書き換えず、置き場と import の行だけを替える（`colorCommandsOf` の引数 1 つを除く。2 節の UC-016 の行）。  
> 改訂 1（2026-12-27 15:10 UTC）: PR 281 の確かめの所見 3 件と低い所見 1 件を当てた（BOSS-Coordinator の決め）。`SearchTasks` は `EditDocument` の公開エントリだけを読み、外へ出る名を増やさない（2 節・対応表）。`ArrangeTaskGroups` が `FoldTaskGroups` を読む（2 節・3.5 節）。用語集 `glossary.json` の直しを 3.6 節に足した。試験 9 本（検索の 8 本と `cr-755`・`cr-757` の 2 本のうち名を読む物）を対応表に足し、`settledColor` を整えた字を受け取る形と書いた。  
> 残る問い: 0（1 節の 3 つの名は、持ち主の言葉で綴りを確かめた記録が無い。今の名のままを勧め、問うかは BOSS-Coordinator が決める）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-007` —— 1 つの物を 1 つの名で呼ぶ。仕様のユースケースの名と、コードの UseCase の名が同じになる。

### ② レビュー観点のどの条項を当て、何が出たか

| 観点 | 当てた所 | 出たこと |
| --- | --- | --- |
| R1c ユースケース品質（MUST） | 3.2 の 24 のユースケースと 表 T-062 の UseCase の行 | 12 のユースケースが同じ名の UseCase を持たない（`OPQ-26`）。本 CR の 2 節が 12 を埋める |
| R4 命名 | 新しい 12 のコンポーネント名と、コードの今の名 | 12 の名は `src/`・`tests/`・`tools/` に PascalCase で 0 件（下の命令）。同じ綴りの camelCase は 2 つ（`openDocument` の入口の名、`diagnoseDelay` の関数）で、どちらも同じ行い（`IC-1` で文書を開く、遅延診断を求める）を指すので、`JDG-4160`（考えが同じ物は同じ名でよい）に合う |
| 依存の向き（LR-1〜LR-5） | 移す処理が読む物 | 移す処理は Entity と UseCase だけを読む。UseCase の中で輪を作らない（`EditDocument` は `AdvanceScreenSession` を読まず、新しい 9 つを読まない） |
| JF-2 | `image-to-grs-json-prompt.json` | JSON は、中身を責務に持つコンポーネント（`ImportScheduleFromImage`）のフォルダへ移す |

```bash
# R4 の数え方（8a2aaefe で測った）
for n in ImportFromWbsMaster WriteBackToWbsMaster SaveDocument DiagnoseDelay AdjustDisplay ShareScheduleImage \
         OpenDocument DefineCalendar ShiftWholeSchedule SearchTasks ImportScheduleFromImage FoldTaskGroups; do
  git grep -wc "$n" -- src tests tools | awk -F: -v n=$n '{s+=$2} END{print n, s+0}'
done
```

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. **本 PR は `docs/spec` を直さない。** 契約の試験 `tests/contract/usecase-one-to-one.contract.test.ts` は 3.2 の見出しと 表 T-062 と `src/use-case/` を照らし、検査 18（表 T-075 と `src/` のパス）・検査 19（層の向き）・検査 26b（表 T-064 と公開エントリ）も表とコードを照らす。表だけを先に直すと、`it.fails` の場面が通って赤になり、develop が `GT-2` で止まる。そこで、仕様の直し（3 節）を対応表に書き、Implementer がコードと同じ PR で当てる。
2. **9 つの新しい入口は、どれも今ある処理を移して持つ。** 中身の無い入口と、名をそろえるためだけの写しは作らない（2 節）。新しい処理も書かない。
3. **移す処理の選び方は B12（コミット `9fc19ef4`）と同じにした。** そのユースケースの要求（`ORIGIN` がそのユースケースを指す要求）を満たす純粋な処理を、Adapter・Framework か、別の UseCase から移す。`EditDocument` が命令の振り分けで呼ぶユニット（`whole-schedule-shift.ts`・`edit-calendar.ts`・`task-appearance.ts`・`task-group-folding.ts`）は移さない —— 移すと `EditDocument` と新しいコンポーネントが互いを読み、層の中の輪（LR-3）になる。
4. **`UC-024` は `ArrangeTaskGroups` から木の状態の書き込みを移して作る。** `DFC-3749` が `UC-002` を「組み立てる」と「折りたたむ」に分けたので、`CP-43` の責務の前半（木の状態の書き込み）が `UC-024` へ移る。`UC-010` を分けて `UC-023` を作った分け方（`holdsWorkValues` を移す）と同じである。

---

## 1. 12 の名は決まっているか

**決まっている。** 3.2 の見出しの括弧が 24 の名を持ち、付録 A.3 の `OPQ-26` が「見出しの括弧の 24 の名は決まった」と書く。  
コードの名が見出しに追いついていないことだけが残りである。

| UC | 見出しの名（新しい UseCase の名） | 今のコード | 名の出どころ |
| --- | --- | --- | --- |
| UC-010 | `ImportFromWbsMaster` | `ExchangeWithWbsMaster`（改名） | `JDG-4161` の行 5（`DFC-3749`）で `UC-010` を分けたときに仕様の席が綴った |
| UC-011 | `SaveDocument` | `SaveAndShareDocument`（改名） | `JDG-4149`（ほかの 20 の名は 3 回目の案のまま） |
| UC-015 | `DiagnoseDelay` | `RunDelayDiagnostics`（改名） | `JDG-4143`（持ち主の言葉: 「RunDelayDiagnostics は DiagnoseDelay かな？ スペルがあってれば。」） |
| UC-016 | `AdjustDisplay` | 無い | `JDG-4149` |
| UC-017 | `ShareScheduleImage` | 無い | `JDG-4149` |
| UC-018 | `OpenDocument` | 無い | `JDG-4149` |
| UC-019 | `DefineCalendar` | 無い | `JDG-4149` |
| UC-020 | `ShiftWholeSchedule` | 無い | `JDG-4149` |
| UC-021 | `SearchTasks` | 無い | `JDG-4149` |
| UC-022 | `ImportScheduleFromImage` | 無い | `JDG-4149`（問 5-3 の a） |
| UC-023 | `WriteBackToWbsMaster` | 無い | `JDG-4161` の行 5 で仕様の席が綴った |
| UC-024 | `FoldTaskGroups` | 無い | `JDG-4161` の行 5 で仕様の席が綴った |

⚠️ `ImportFromWbsMaster`・`WriteBackToWbsMaster`・`FoldTaskGroups` の 3 つは、持ち主が「分ける」案に a と答えた（`JDG-4161`）後に仕様の席が綴った名であり、持ち主が綴りそのものを見た記録が台帳に無い（`rulings.md` と `studies/82-anms-ndd-apply-plan/` の BGQA14 に 3 つの名は 0 件）。  
**勧め: 今の名のまま当てる。** 理由: 3 つとも見出しの日本語（インポートする・書き戻す・折りたたむ）を英語の動詞 1 つ＋目的語で写しており、隣の名（`ImportScheduleFromImage`・`MergeSchedules`・`ArrangeTaskGroups`）と同じ形である。コードにも同じ綴りの名が 0 件で、衝突しない。  
内側の名（コンポーネント名）であり外に出ないので、β の後に持ち主が替えても利用者の物は壊れない。

---

## 2. 9 つの新しい入口 —— 何を移して持つか

選び方は 0 節の ③-3。行の「作らない案」は、`OPQ-26` を β の後へ残し、契約の試験の `it.fails` を残す案である。  
作らない案は R1c（MUST）を β で破ったまま出すことになり、計画（`plan.md` の仕事 9 は「β 前」）とも合わない。  
**9 つとも、作る案を勧める。** どの入口も中身を持ち（移す処理）、写しを作らない。

| UC | 新しい UseCase | 移す処理（今の置き場） | 大きさ | 移したあと誰が呼ぶか | 作らない案と比べて |
| --- | --- | --- | --- | --- | --- |
| UC-016 | `AdjustDisplay` | `colorCommandsOf`・`settledColor`・`TRANSPARENT_NAME`（`adapter/input-command-translator/field-commit.ts`、`UF-100`）—— 色の欄の答えを、色を書く命令か透明にする命令へ変える（`FR-007`・`CV-5`） | 約 25 行 | `field-commit.ts` の 7 か所 | 作る。⚠️ `settledText` は `field-commit.ts` のほかの欄も使うので残し、`settledColor` と `colorCommandsOf` は整えた字（`string \| null`）を受け取る形にする。7 か所は `settledText(text)` を渡す。写しを作らないための引数の替えであり、答えは変わらない |
| UC-017 | `ShareScheduleImage` | `pictureSessionOf`（`framework/single-html-shell/export-scene.ts`、`UF-241`）—— 絵を描くときの画面の値を、言語とテーマだけを残した空の値にする（`FR-080`、`EP-11`〜`EP-25`） | 12 行 | `export-scene.ts` | 作る。`UC-017` の結果「同じ文書から同じ絵」を守る処理そのものである |
| UC-018 | `OpenDocument` | `documentWithIdsRenewed` と下の 7 つの関数・型 `IdRenewal`（`framework/single-html-shell/single-html-shell.ts`、`UF-47`）—— 起動の雛形の文書の ID を新しくし、ID を指す値を同じ新しい ID へそろえる（`FR-027`・`FR-023`・`IMPS-2107`） | 約 70 行 | `single-html-shell.ts` の `startupTemplateDocument` | 作る。`UC-018` の「新しい空の文書を画面に出す」の純粋な部分である。殻（`single-html-shell.ts`）の行も減る |
| UC-019 | `DefineCalendar` | `baseChangeCommandsOfDraft`（`framework/single-html-shell/field-entry.ts`、`UF-164`）—— タイムゾーンの下書きから、文書のタイムゾーンを替える命令を作る（`FR-156`） | 11 行 | `framework/single-html-shell/session-effects.ts`、試験 `cr-755-the-base-zone-field-asks-three-answers` | 作る。`UC-019` の手順 3 の処理である |
| UC-020 | `ShiftWholeSchedule` | `isWholeScheduleShiftWrite`（`field-entry.ts`、`UF-164`）—— 書き込みの束が全体日程シフトかを答える（`FR-159`） | 4 行 | `framework/single-html-shell/action-carry-out.ts`、試験 `cr-757-fo-17-the-settings-row-asks-then-moves` | 作る。小さいが、`FindDelays`（1 つの関数）と同じ大きさの前例がある。⚠️ 全体日程シフトの本体 `whole-schedule-shift.ts` は `EditDocument` が振り分けで呼ぶので移さない（0 節の ③-3） |
| UC-021 | `SearchTasks` | ユニット `search-jump.ts`（`UF-179`）を丸ごと —— 飛ぶ先のタスクグループと祖先を展開し、表示を寄せる書き込み（表 T-332） | 313 行（ファイルを移すだけ） | `search-hit-jump.ts`・`shown-tasks-hold.ts`・`frame-loop.ts`・`snapshot-source.ts`・`agent-api-members.ts`・`screen-values.ts` と、試験 8 本（`cr-571`・`cr-728`・`cr-786`・`cr-862`・`dfc-1282`・`dfc-2968`・`cr-919-the-ai-zooms-the-vertical-axis-like-a-person`・`cr-919-every-screen-vertical-zoom-write-is-cm-120`） | 作る。`EditDocument` の中では `edit-document.ts` が名を出し直すだけで、振り分けでは呼ばないので、輪にならない。⚠️ `search-tasks.ts` は `EditDocument` を公開エントリ（`edit-document.ts`）からだけ読む。`DocumentSettingsCommand` の import をやめ、`SettingsEdit` を `Extract<DocumentCommand, { readonly type: 'editDocumentSettings' }>` と書く。`EditDocument` から外へ出る名は増えない |
| UC-022 | `ImportScheduleFromImage` | `imageToJsonPromptText`・`imageToJsonSchemaFile`（`adapter/screen-renderer/app-header-items.ts`、`UF-62`）と `image-to-grs-json-prompt.json` —— プロンプトの文と添えるスキーマのファイルを組む（`FR-068`） | 約 15 行と JSON | `action-carry-out.ts` | 作る。⚠️ 触る所が 9 つと多い（生成器 1・試験 3・検査 1・JSON・2 つの入口）。言語の型は Adapter の `DisplayLanguage` を読めないので `'ja' \| 'en'` と書く（`screen-values.ts` の型と同じ 2 値） |
| UC-023 | `WriteBackToWbsMaster` | `holdsWorkValues`・`WORK_COLUMN`（今の `ExchangeWithWbsMaster`）—— 作業量の値を持つ文書を見分ける（表 T-033 の `EX-3`、`FR-057`） | 5 行 | `document-file-flow.ts` | 作る。`FR-057` の `ORIGIN` は `UC-023` であり、`UC-010` を分けた残りがここへ来る |
| UC-024 | `FoldTaskGroups` | `taskGroupTreeWrites`（`ArrangeTaskGroups`）—— タスクグループの木の状態の書き込み（表 T-328） | 4 行 | `adapter/input-command-translator/task-group-tree-entrances.ts` と、`ArrangeTaskGroups` の `taskGroupStandUpWrites`（`arrange-task-groups.ts:50`） | 作る。0 節の ③-4。⚠️ `ArrangeTaskGroups` は新しい子のタスクグループを立てる書き込みの中で木の状態の書き込みを呼ぶので、`FoldTaskGroups` の公開エントリを読む（辺 `ArrangeTaskGroups → FoldTaskGroups`）。`FoldTaskGroups` は `EditDocument` と `Document` だけを読むので、輪にならない |

⚠️ `taskGroupTreeWrites` は `EditDocument` の `showModeWritesFor` を呼ぶだけの関数である。B12 はこの形を `ArrangeTaskGroups` に置いて通した（名を出し直すだけの入口ではなく、ユースケースの言葉で名を付けた関数）。本 CR はその関数の置き場を替えるだけで、形は替えない。

---

## 3. 仕様の直し（Implementer がコードと同じ PR で当てる）

**正は本節の升の文。** 当てる時点の行に CR-934 の直しが入っていたら、その直しを残して本節の差だけを当てる。

### 3.1 `docs/spec/spec-ch5-01.md` の 表 T-062

| 行 | 升 | 前 | 後 |
| --- | --- | --- | --- |
| CP-43 | 責務 | `UC-002` の UseCase。<br>タスクグループの木の状態の書き込みと、親の下に新しいタスクグループを立てる書き込みを作る | `UC-002` の UseCase。<br>親の下に新しいタスクグループを立てる書き込みを作る |
| CP-43 | traces | UC-002, FR-004, FR-018 | UC-002, FR-004 |
| CP-51 | コンポーネント | `ExchangeWithWbsMaster` | `ImportFromWbsMaster` |
| CP-51 | 責務 | `UC-010` の UseCase。<br>使えない日付のために落とすタスクを選び、作業量の値を持つ文書を見分ける | `UC-010` の UseCase。<br>使えない日付のために落とすタスクを選ぶ |
| CP-51 | 正 | `UC-010` / `FR-023` / 表 T-033 の `EX-3` | `UC-010` / `FR-023` |
| CP-51 | traces | UC-010, FR-023, FR-057, FR-341 | UC-010, FR-023, FR-341 |
| CP-52 | コンポーネント | `SaveAndShareDocument` | `SaveDocument` |
| CP-55 | コンポーネント | `RunDelayDiagnostics` | `DiagnoseDelay` |

足す 9 行（`CP-57` の行の後に、この順で）:

```text
| CP-58 | `UseCase` | `AdjustDisplay` | `UC-016` の UseCase。<br>色の欄の答えを、色を書く命令か透明にする命令へ変える | 表 T-064 の `PI-58` | `UC-016` / `FR-007` / `CV-5` | UC-016, FR-007 |
| CP-59 | `UseCase` | `ShareScheduleImage` | `UC-017` の UseCase。<br>エクスポートの絵を描くときの画面の値を、画面の言語・ヘルプの言語・テーマだけを残した空の値にする | 表 T-064 の `PI-59` | `UC-017` / `FR-080` | UC-017, FR-080 |
| CP-60 | `UseCase` | `OpenDocument` | `UC-018` の UseCase。<br>起動の雛形の文書の ID を新しい ID へ替え、ID を指す値を同じ新しい ID へそろえる | 表 T-064 の `PI-60` | `UC-018` / `FR-027` / `IMPS-2107` | UC-018, FR-023, FR-027 |
| CP-61 | `UseCase` | `DefineCalendar` | `UC-019` の UseCase。<br>タイムゾーンの下書きから、文書のタイムゾーンを替える命令を作る | 表 T-064 の `PI-61` | `UC-019` / `FR-156` | UC-019, FR-156 |
| CP-62 | `UseCase` | `ShiftWholeSchedule` | `UC-020` の UseCase。<br>書き込みの束が全体日程シフトかを答える | 表 T-064 の `PI-62` | `UC-020` / `FR-159` | UC-020, FR-159 |
| CP-63 | `UseCase` | `SearchTasks` | `UC-021` の UseCase。<br>飛ぶ先のタスクグループと祖先を展開し、表示を寄せる書き込みを、表 T-332 に従って作る | 表 T-064 の `PI-63` | `UC-021` / 表 T-332 / `FR-151` | UC-021, FR-151 |
| CP-64 | `UseCase` | `ImportScheduleFromImage` | `UC-022` の UseCase。<br>スケジュールの画像から `GRS JSON` を作らせるプロンプトの文と、添えるスキーマのファイルを組む | 表 T-064 の `PI-64` | `UC-022` / `FR-068` | UC-022, FR-068 |
| CP-65 | `UseCase` | `WriteBackToWbsMaster` | `UC-023` の UseCase。<br>作業量の値を持つ文書を見分ける | 表 T-064 の `PI-65` | `UC-023` / 表 T-033 の `EX-3` | UC-023, FR-057 |
| CP-66 | `UseCase` | `FoldTaskGroups` | `UC-024` の UseCase。<br>タスクグループの木の状態の書き込みを作る | 表 T-064 の `PI-66` | `UC-024` / 表 T-328 | UC-024, FR-004, FR-018 |
```

⚠️ 行の最後の `|` の前の空白を残す（SKILL.md の「Leave the space before a row's closing `|`」）。

表の下の文:

| 前 | 後 |
| --- | --- |
| `` `CP-42`〜`CP-56` は、Chapter 3.2 のユースケースと同じ名の UseCase である（規則 07 の R1c）。 `` | `` `CP-42`〜`CP-56` と `CP-58`〜`CP-66` は、Chapter 3.2 のユースケースと同じ名の UseCase である（規則 07 の R1c）。 `` |
| `` ⚠️ `CP-51`（`UC-010`）・`CP-52`（`UC-011`）・`CP-55`（`UC-015`）は改名の前の名のままであり、`UC-016`〜`UC-024` は同じ名の UseCase をまだ持たない（仮: OPQ-26）。 `` | 行ごと消す |

### 3.2 同じファイルのほかの所

| 所 | 前 | 後 |
| --- | --- | --- |
| 5.1 のフォルダの木（`use-case/` の段） | `exchange-with-wbs-master/`・`save-and-share-document/`・`run-delay-diagnostics/` | `import-from-wbs-master/`・`save-document/`・`diagnose-delay/`。`consult-ai-on-schedule/` の後に `adjust-display/` · `share-schedule-image/` · `open-document/` · `define-calendar/` · `shift-whole-schedule/` · `search-tasks/` · `import-schedule-from-image/` · `write-back-to-wbs-master/` · `fold-task-groups/` を足す（1 行 3 つまで、今の段の書き方に合わせる） |
| 「53 のフォルダは 表 T-062 の 53 コンポーネントと 1 対 1 である。」 | 53・53 | 62・62 |
| 「…ユニットの全数を 表 T-075 に、53 コンポーネントの公開インターフェースを…」 | 53 | 62 |
| 表 T-063 の `UT-2`（`EditDocument`） | `` ／ `search-jump.ts` `` と「12 とも同じ」 | `search-jump.ts` を消し、「11 とも同じ」 |
| 表 T-063 の `UT-21` | `` `RunDelayDiagnostics` `` / `` `run-delay-diagnostics.ts` `` | `` `DiagnoseDelay` `` / `` `diagnose-delay.ts` `` |

⚠️ 62 は、今の 表 T-062 の 53 行（`grep -c '^| CP-' docs/spec/spec-ch5-01.md`）に 9 を足した数である。当てた後に同じ命令で 62 を確かめる。

### 3.3 表 T-075（同じファイル）

| 行 | 前 | 後 |
| --- | --- | --- |
| UF-179 | `` | UF-179 | `EditDocument` | `search-jump.ts` | `pure` | 飛ぶ先のタスクグループと祖先を展開し、表示を寄せる書き込みを、表 T-332 に従って作る | — | `` | `` | UF-179 | `SearchTasks` | `search-tasks.ts` | `pure` | `CP-63` | — | `` |
| UF-217 | `ExchangeWithWbsMaster` / `exchange-with-wbs-master.ts` | `ImportFromWbsMaster` / `import-from-wbs-master.ts` |
| UF-218 | `SaveAndShareDocument` / `save-and-share-document.ts` | `SaveDocument` / `save-document.ts` |
| UF-221 | `RunDelayDiagnostics` / `run-delay-diagnostics.ts` | `DiagnoseDelay` / `diagnose-delay.ts` |
| UF-287 | `RunDelayDiagnostics` | `DiagnoseDelay`（ファイル名 `held-delay-diagnosis.ts` は替えない） |

足す 8 行（UseCase の公開エントリの行の並び、`UF-221`・`UF-287` の近くに、表の並べ方の規則（`CP-n` の順）に従って置く）:

```text
| UF-304 | `AdjustDisplay` | `adjust-display.ts` | `pure` | `CP-58` | — |
| UF-305 | `ShareScheduleImage` | `share-schedule-image.ts` | `pure` | `CP-59` | — |
| UF-306 | `OpenDocument` | `open-document.ts` | `pure` | `CP-60` | — |
| UF-307 | `DefineCalendar` | `define-calendar.ts` | `pure` | `CP-61` | — |
| UF-308 | `ShiftWholeSchedule` | `shift-whole-schedule.ts` | `pure` | `CP-62` | — |
| UF-309 | `ImportScheduleFromImage` | `import-schedule-from-image.ts` | `pure` | `CP-64` | — |
| UF-310 | `WriteBackToWbsMaster` | `write-back-to-wbs-master.ts` | `pure` | `CP-65` | — |
| UF-311 | `FoldTaskGroups` | `fold-task-groups.ts` | `pure` | `CP-66` | — |
```

移す元のユニットの行（`UF-47`・`UF-62`・`UF-100`・`UF-164`・`UF-209`・`UF-241`）の責務の升は、移す処理を名指していない（2026-12-27 に 6 行を `grep` で読んだ）ので替えない。

### 3.4 `docs/spec/_source/published-entries.json`（表 T-064 の原稿。直した後に `npm run gen`）

| 行 | すること |
| --- | --- |
| PI-51 | `component` を `ImportFromWbsMaster` へ。メンバ `holdsWorkValues` を `PI-65` へ移す |
| PI-52 | `component` を `SaveDocument` へ |
| PI-55 | `component` を `DiagnoseDelay` へ |
| PI-43 | メンバ `taskGroupTreeWrites` を `PI-66` へ移す |
| PI-9 | メンバ `searchJumpWrites`・`SearchJumpTarget`・`SearchJumpPlan`・`searchJumpCommands`・`searchJumpReachOf`・`shownTasksRevealWrites` の 6 つを `PI-63` へ移す（PR 277 が足した名。`ShowModeEvent` と `wholeScheduleShiftPreviewOf` は `PI-9` に残す） |
| PI-37 | メンバ `imageToJsonPromptText`・`imageToJsonSchemaFile` を `PI-64` へ移す |
| PI-58〜PI-62 | 足す。メンバはそれぞれ `colorCommandsOf`・`pictureSessionOf`・`documentWithIdsRenewed`・`baseChangeCommandsOfDraft`・`isWholeScheduleShiftWrite` の 1 つ。`note.ja` は 3.1 の責務の 2 文目を写す |
| PI-63〜PI-66 | 足す。メンバは上で移した名。移した名の `note` はそのまま運ぶ |

⚠️ `UnstoredZoom` は今の 表 T-064 に無い。検査 26b の基準線（`crossing-names-baseline.txt`）の行の持ち主が `EditDocument` から `SearchTasks` へ替わるなら、基準線は Integrator の持ち物なので、PR の報告に書いて Integrator に頼む。

### 3.5 そのほか

| ファイル | すること |
| --- | --- |
| `docs/spec/_source/components.json` | 3 つの節の名と、その名を持つ辺（`source`・`target`・`description`）を替える。9 つの節を足す（`description` は 3.1 の責務を英語 1 文で、`remark` は `UC-0nn`）。辺は `build.py` の検算（`EG-5`）が足りない辺と余った辺を挙げるので、挙がったとおりに足し引きする |
| `docs/spec/A-appendix.md` | `OPQ-26` の行を消す（付録 A.3 の「答えが出た後の閉じ方」） |
| `docs/spec/_source/glossary.json` | 3.6 節。PR 278（CR-934）が入った後に当てる（部品の語は PR 278 が足した） |
| `tests/contract/usecase-one-to-one.contract.test.ts` | `AWAITING_RENAMED_OR_NEW` を空にし、`// Provisional: OPQ-26` の行を消す（すべての場面が `it` になる。試験を強める向きであり、飛ばす場面は無い） |

`components.json` で増える見込みの辺（`build.py` の検算が正）: `WriteBackToWbsMaster → Document`、`ArrangeTaskGroups → FoldTaskGroups`、`SingleHtmlShell → WriteBackToWbsMaster`、`FoldTaskGroups → EditDocument`、`InputCommandTranslator → FoldTaskGroups`、`SearchTasks → EditDocument`・`Document`・`DocumentSettings`・`Schedule`・`ScheduleLayout`・`ScreenRegions`、`SingleHtmlShell → SearchTasks`、`AgentApiEndpoint → SearchTasks`、`AdvanceScreenSession → SearchTasks`、`AdjustDisplay → Schedule`・`EditDocument`、`InputCommandTranslator → AdjustDisplay`、`ShareScheduleImage → AdvanceScreenSession`、`SingleHtmlShell → ShareScheduleImage`、`OpenDocument → Document`・`DocumentSettings`・`Schedule`、`SingleHtmlShell → OpenDocument`、`DefineCalendar → Document`・`Schedule`・`EditDocument`、`SingleHtmlShell → DefineCalendar`、`ShiftWholeSchedule → EditDocument`、`SingleHtmlShell → ShiftWholeSchedule`、`SingleHtmlShell → ImportScheduleFromImage`。  
消える見込みの辺: `ImportFromWbsMaster → Document`（`Document` を読むのは `holdsWorkValues` だけだった）。

### 3.6 `docs/spec/_source/glossary.json`（PR 278 の後。直した後に `npm run gen`）

PR 278 は、use-case の層の部品の語（`xGroup` が `usecaseComponents`、`xTags` が `useCase`）を足した。本 CR はそのうち 3 語の名と 1 語の定義を替え、9 語を足し、検索の 4 語の親を替える。  
定義の文は 3.1 の責務を写す。`definition` の末尾の `（src/use-case/<フォルダ>）` は新しいフォルダ名にする。  
名を替える 3 語には、既にある `renames` の形（`from`・`version`・`reason`・`basis`）で古い key を残す（`basis` は 1 節の表の名の出どころ）。

| 今の key | 後の key | `label` | `definition.ja` の 1 文目 |
| --- | --- | --- | --- |
| `exchangeWithWbsMaster` | `importFromWbsMaster` | `ImportFromWbsMaster` | UC-010 のユースケース。使えない日付のために落とすタスクを選ぶ（CP-51）。 |
| `saveAndShareDocument` | `saveDocument` | `SaveDocument` | UC-011 のユースケース。保存する文書に、書いた時刻の刻印を押す（CP-52）。 |
| `runDelayDiagnostics` | `diagnoseDelayType` | `DiagnoseDelay` | UC-015 のユースケース。プロジェクトカレンダーで遅延診断を求める（CP-55）。 |
| `arrangeTaskGroups` | （替えない） | `ArrangeTaskGroups` | UC-002 のユースケース。親の下に新しいタスクグループを立てる書き込みを作る（CP-43）。 |
| — | `adjustDisplay` | `AdjustDisplay` | UC-016 のユースケース。色の欄の答えを、色を書く命令か透明にする命令へ変える（CP-58）。 |
| — | `shareScheduleImage` | `ShareScheduleImage` | UC-017 のユースケース。エクスポートの絵を描くときの画面の値を、画面の言語・ヘルプの言語・テーマだけを残した空の値にする（CP-59）。 |
| — | `openDocument` | `OpenDocument` | UC-018 のユースケース。起動の雛形の文書の ID を新しい ID へ替え、ID を指す値を同じ新しい ID へそろえる（CP-60）。 |
| — | `defineCalendar` | `DefineCalendar` | UC-019 のユースケース。タイムゾーンの下書きから、文書のタイムゾーンを替える命令を作る（CP-61）。 |
| — | `shiftWholeSchedule` | `ShiftWholeSchedule` | UC-020 のユースケース。書き込みの束が全体日程シフトかを答える（CP-62）。 |
| — | `searchTasks` | `SearchTasks` | UC-021 のユースケース。飛ぶ先のタスクグループと祖先を展開し、表示を寄せる書き込みを、表 T-332 に従って作る（CP-63）。 |
| — | `importScheduleFromImage` | `ImportScheduleFromImage` | UC-022 のユースケース。スケジュールの画像から GRS JSON を作らせるプロンプトの文と、添えるスキーマのファイルを組む（CP-64）。 |
| — | `writeBackToWbsMaster` | `WriteBackToWbsMaster` | UC-023 のユースケース。作業量の値を持つ文書を見分ける（CP-65）。 |
| — | `foldTaskGroups` | `FoldTaskGroups` | UC-024 のユースケース。タスクグループの木の状態の書き込みを作る（CP-66）。 |

- ⚠️ `UC-015` の key を `diagnoseDelayType` にするのは、key `diagnoseDelay` を Entity の関数（`entityComponents`）が既に使うからである。部品と同じ名の関数を持つ部品の key に `Type` を付ける形は、`applyDocumentChangeType`・`editDocumentType` と同じである。
- `searchJumpCommands`・`searchJumpReachOf`・`searchJumpWrites`・`shownTasksRevealWrites` の 4 語は、`xParent` を `editDocumentType` から `searchTasks` へ替える。
- 新しい 9 語の key は、PR 278 の `glossary.json` で 9 つとも空いていた（2026-12-27 15:05 UTC に key の一覧で測った）。
- `definition.en` は `definition.ja` と同じ中身を、今ある語（`placeTask`・`findDelays`）の英語の形（`The use case UC-0nn: ... (CP-nn). (src/use-case/<folder>)`）で書く。

---

## 4. 当てる順と道具

**正は `docs/review/cr-936-usecase-map.tsv`**（30 行。列 `step`・`kind`・`uc`・`old`・`new`・`files`・`action`・`note`）。  
Implementer は 1 本の PR で、`step` の順に当てる。Opus 5.5 high（命名とコンポーネントの境に触る）。

### 4.1 段

| 段 | 中身 | 道具 |
| --- | --- | --- |
| 1 | フォルダとファイルを動かす（3 つの改名と `search-jump.ts`） | `git mv` |
| 2 | 古い名の字を新しい名へ替える（`replace` の 10 行。`files` の列に並べたファイルだけ）。`search-tasks.ts` の読み先を `EditDocument` の公開エントリへ替える（`reread` の 1 行） | 下の 4.2 の替え方。`reread` と UC-021 の `replace` は手で |
| 3 | 処理を新しい入口へ移す（`move-code` の 8 行と JSON 1 つ） | 手で。中身の行は替えず、切って貼り、`export` を付け、呼ぶ側の import を替える |
| 4 | 12 の公開エントリの頭の 5 行と、`// Provisional: OPQ-26` の 20 行（15 ファイル）を消す | 手で |
| 5 | 3 節の仕様の直し（3.6 節の用語集は PR 278 の後）と契約の試験 | 手で |
| 6 | 生成物を刷る | `npm run gen`（クラウドでは CR-933 の 5.2 のとおり段を 1 つずつ） |

### 4.2 替え方と確かめ

```bash
# 段 2: 字の置き換え（語の境は要らない。6 つの古い名は src/ tests/ tools/ docs/spec に別の意味で現れない）
python3 - <<'EOF'
import csv
for r in csv.DictReader(open('docs/review/cr-936-usecase-map.tsv', encoding='utf-8'), delimiter='\t'):
    if r['kind'] != 'replace' or r['uc'] == 'UC-021':
        continue
    for path in r['files'].split(';'):
        text = open(path, encoding='utf-8').read()
        assert r['old'] in text, (r['old'], path)
        open(path, 'w', encoding='utf-8', newline='').write(text.replace(r['old'], r['new']))
EOF
# UC-021 の行は import の名の束を edit-document から search-tasks へ分けるので、手で当てる

# 確かめ（生きているファイルに古い名が 0 件。履歴は 4.3）
git grep -nE "ExchangeWithWbsMaster|exchange-with-wbs-master|SaveAndShareDocument|save-and-share-document|RunDelayDiagnostics|run-delay-diagnostics" \
  -- src tests tools docs/spec docs/review/components docs/review/public-entry-index.md
git grep -n "Provisional: OPQ-26" -- src tests          # 0 件
grep -c '^| CP-' docs/spec/spec-ch5-01.md                # 62
ls src/use-case | wc -l                                  # 34（今の 25 に 9 を足す）
npm run typecheck
npm run gen:check
npx vitest run tests/contract/usecase-one-to-one.contract.test.ts
npm test
bash .claude/skills/spec-graph-check/check.sh
python .claude/skills/spec-graph-check/audit-ch5.py
```

### 4.3 替えない物（履歴）

`change-request/` の CR-919・CR-921、`studies/82-anms-ndd-apply-plan/` の 2 ファイル、`docs/review/b14-whole-spec-review-2026-11-28.md`、`docs/review/cr-935-crossing-names.tsv`、`docs/development-records/rulings.md`、`.claude/skills/spec-graph-check/audit-ch5.py` の 99 行目の注（2026-12-26 の数の記録）は、出来事の記録なので古い名のまま残す。

---

## 5. 仕事 12・13 と同じ所を二度替えない順

**順: 本 CR（仕事 9）→ 仕事 13（遅延診断の名）→ 仕事 12（予実の状態の名）。** `remaining-1228.md` の 2 節の順 1〜3 と同じである。

| 所 | 本 CR が替える物 | 仕事 13 が替える物 | 仕事 12 が替える物 |
| --- | --- | --- | --- |
| `src/use-case/run-delay-diagnostics/` | フォルダ名、ファイル名 `diagnose-delay.ts`、頭の `RunDelayDiagnostics` | `diagnose-delay.ts` の中の型 `DelayDiagnosticsReport` | — |
| `delay-diagnostics-hold.ts`・`agent-api-answers.ts`・`agent-api-members.ts`・`tests/unit/uf-233-delay-diagnostics-hold.test.ts` | import の道 `run-delay-diagnostics` だけ | ファイル名と、ほかの行の `DelayDiagnostics*` | — |
| 表 T-075 | `UF-221`・`UF-287` のコンポーネントとファイル | `UF-233`（`delay-diagnostics-hold.ts`）ほかのファイル名 | `task-plan-actual.ts`・`plan-actual-state.ts` の行 |
| 表 T-063 | `UT-2`・`UT-21` | — | — |

⚠️ 仕事 13 の対応表は、`DelayDiagnostics` を語の一部として替える前に、`RunDelayDiagnostics`・`run-delay-diagnostics` が 0 件であることを確かめる（本 CR が先に入っていれば 0 件）。  
本 CR より先に仕事 13 を当てると、`RunDelayDiagnostics` が `RunDelayDiagnosis` へ替わり、本 CR がもう一度替えることになる。  
⚠️ 関数 `diagnoseDelay`（Entity）と新しい名 `DiagnoseDelay` は同じ行い（遅延診断を求める）の名であり、仕事 13 の替える物（`DelayDiagnostics*`）にも入らない。  
仕事 12 の名（`planActualState`）は、本 CR が移す処理には 0 件である。
本 CR が触るファイルのうち `field-commit.ts` だけが `planActualState` を持つ（27・269・276 行）が、本 CR が替えるのは同じファイルの別の行（`settledColor`・`colorCommandsOf` と、`colorCommandsOf` を呼ぶ 7 か所）であり、同じ行を二度替えない（`git grep -n planActualState` を本 CR の `files` の列の全ファイルにかけて測った）。

---

## 6. DFC-3749・DFC-3771 の残り

2026-12-27 に `8a2aaefe` で測った（命令は節の末尾）。

| 指摘 | 今 | 本 CR で閉じる分 | 残り（席） |
| --- | --- | --- | --- |
| `DFC-3749` の「UseCase の名をそろえる」（`UC-010`・`UC-023`・`UC-024`） | 3 つとも同じ名の UseCase が無い | 閉じる（2 節） | — |
| `DFC-3749` の `SCN-89`・`SCN-90` の試験 | `SCN-89` は `tests/use-case/uc-002-build-task-groups-as-a-hierarchy.test.ts`、`SCN-90` は `uc-010-exchange-with-an-external-wbs-master.test.ts` が名指す | 済み | 試験の置き場を `uc-024-*`・`uc-023-*` へ分ける（下の行） |
| `DFC-3771` の「22 のうち 10 が同じ名の UseCase を持たない」 | 24 のうち 12 | 閉じる（2 節） | — |
| `DFC-3771` の `SCN-9`・`SCN-40` が 2 つの道を持つ | `SCN-9` は `@UC-003.OK @UC-016.OK`、`SCN-40` は `@UC-011.OK @UC-017.OK` のまま | 分け方の案を下に書く | ⭐ 2026-12-27 に分けた（下の「当てた形」）。残りは無い |
| `DFC-3771` の自動の試験の無いシナリオ | 181 のうち 6（そのうち `@manual` 2）。`@manual` でない 4 つは `SCN-32`・`SCN-118`・`SCN-121`・`SCN-123` | — | `SCN-32` は計画の仕事 24。残り 3 つは試験の席 |
| `DFC-3771` の `tests/use-case` にファイルの無いユースケース | `UC-017`〜`UC-020`・`UC-022`〜`UC-024` の 7 つ（`UC-016`・`UC-021` は `*-scenarios.test.ts` だけ） | — | 試験の席。今ある試験の場面を、そのユースケースの名のファイルへ移す |

2 つのシナリオの分け方の案（下の Gherkin）。今の 2 つは元の ID のまま 1 つの道に絞り、もう 1 つの道に新しい ID を付ける。
新しい ID の候補は `SCN-188`・`SCN-189` である（2026-12-27 14:40 UTC に、develop と PR 278 の `08-10-test.md` の最大は `SCN-187`。当てる直前に測り直す）:

```gherkin
  @UC-003.OK @FR-006 @FR-072 @FR-083
  Scenario: SCN-9 作成者はタスクの属性を編集する
    Given タスク「基本設計」（2027-01-04 から 2027-01-08）がある
    When 作成者は「基本設計」の終了日を 2027-01-11 に替える
    Then GRS は終了日 2027-01-11 を文書に記録する
    And GRS は属性の項目名を画面の言語で示す

  @UC-016.OK @FR-007 @FR-039
  Scenario: SCN-188 作成者はタスクの塗りとスケジュールのテーマを整える
    Given タスク「基本設計」の塗りは青である
    When 作成者は「基本設計」の塗りを緑に替え、スケジュールのテーマを暗いテーマに替える
    Then GRS は塗りの緑を文書に記録する
    And GRS は暗いテーマでスケジュールを描き直す

  @UC-011.OK @FR-024
  Scenario: SCN-40 作成者はスケジュールを同じ見た目を再現できる形で保存する
    Given 文書はタスクグループ 5 つとタスク 12 を持つ
    When 作成者は JSON で保存する
    Then GRS は同じ見た目を再現できるだけの情報を JSON に書く

  @UC-017.OK @FR-025 @FR-080
  Scenario: SCN-189 作成者はスケジュールを画像で配る
    Given 文書はタスクグループ 5 つとタスク 12 を持つ
    When 作成者は PNG でエクスポートする
    Then GRS は同じ文書から同じ絵になる画像をエクスポートする
```

`SCN-188` は `Feature: UC-016` の下へ、`SCN-189` は `Feature: UC-017` の下へ置く。  
試験は `tests/use-case/uc-003-edit-task-attributes.test.ts` の `SCN-9` の段（塗りとテーマの段）と、`uc-011-save-and-hand-out-the-document.test.ts` の `SCN-40` の段（画像の段）を、新しい ID の名で `uc-016-*`・`uc-017-*` のファイルへ移す。  
試験のファイル名の古い名（`uc-010-exchange-with-an-external-wbs-master`・`uc-011-save-and-hand-out-the-document`）を見出しの名へ替えるのも、同じ試験の席の仕事にする。

**当てた形（2026-12-27、develop `d898865bd` の上。上の案から 1 つ変えた）。**

- `SCN-9` は `@UC-003.OK @FR-006 @FR-072 @FR-083` の 1 つの道に絞った（上の案のとおり）。
- ⚠️ `UC-016` の道には新しい番号を足さなかった。`Feature: UC-016` には `SCN-82`「作成者はタスクの色とスケジュールのテーマを整える」が前からあり、`SCN-9` から外した塗りとテーマの道と同じ Given・When・Then である。同じ場面を 2 つの番号で持たない。`SCN-82` の試験は `tests/use-case/uc-016-arrange-the-look-and-format-scenarios.test.ts` にある。`uc-003-edit-task-attributes.test.ts` も塗りとテーマの段を歩くので、その試験の頭の行に `SCN-82` を足した。
- `SCN-40` は `@UC-011.OK @FR-024` の 1 つの道に絞り、画像の道は `SCN-188`（`@UC-017.OK @FR-025 @FR-080`、`Feature: UC-017` の頭）にした。`SCN-188` は、全体表示期間を固定した場面（`SCN-45`・`SCN-187`）と違い、固定しない文書の画像の場面である。`uc-011-save-and-hand-out-the-document.test.ts` の画像の 2 段がこの場面を歩くので、その試験の頭の行に `SCN-188` を足した。
- `SCN-188` は、2026-12-27 18:15 UTC ごろに、develop の `08-10-test.md` の最大が `SCN-187` で、開いている PR の足す行に `SCN-188` が本 CR の案のほか 0 件だった。`SCN-189` は使わない。
- 試験は頭の行（`test(...)` の題）だけを直した。段の題（`test.step` の `SCN-9 UC-003.OK: …` の塗りとテーマの 2 段、`SCN-40 UC-011.OK: …` の画像の 2 段）は、今の番号のまま残る。段を新しい番号へ書き替えるか、段を `uc-016-*`・`uc-017-*` へ移すかは、上の行の試験の席の仕事に残す（同じ時期に PR 288 と `CR-941` が試験を触るため、本 PR は頭の行のほかを変えない）。

```bash
# 6 節の数え方
git grep -n "SCN-9\b\|SCN-40\b\|SCN-89\b\|SCN-90\b" -- docs/spec/08-10-test.md tests
ls tests/use-case/
# シナリオのうち、tests/ のどこにも ID が現れない物（08-10-test.md の Scenario 行と git grep -ho 'SCN-[0-9]\+' -- tests の差）
```

---

## 7. 影響とぶつかり

- **動き**: 変わらない。移す処理の中身の行は替えない。答えが変わる所は無い（`colorCommandsOf` の引数は、呼ぶ側が先に整える形へ替えるだけ）。
- **外に出る名**: 変わらない。新しい 12 の名は内側の名（表 T-062 のコンポーネント名と `src/use-case/` のフォルダ名）である。
- **PR 277（CR-935）**: 本枝の土台。`published-entries.json` の `PI-9` の 6 つの名は PR 277 が足した名なので、PR 277 が入った後に当てる。
- **PR 278（CR-934）**: `spec-ch1-3.md`・`08-10-test.md`・`glossary.json` を直している。本 CR の 3.6 節は PR 278 が足した部品の語を直すので、PR 278 が入った後に当てる。3.1〜3.5 節は PR 278 と同じファイルに触らない。
- **計画の仕事 5（波 2a）・仕事 7（波 3a）**: `document-file-flow.ts`・`agent-api-members.ts` を割る。本 CR はその 2 ファイルの import の行だけを替えるので、後から入る側が 1〜2 行を合わせる。
- **検査の基準線**: 段 6 の後に検査 26b・関数の大きさの基準線の行の持ち主が動くなら、Integrator に頼む。

---

## 8. 台帳の候補（Integrator が書く）

- `defects.md` の `DFC-3749` の対応の欄に足す: 「⭐ 2026-12-27 CR-936: `UC-010`・`UC-023`・`UC-024` を含む 12 のユースケースに、同じ名の UseCase をそろえる対応表を書いた（`docs/review/cr-936-usecase-map.tsv`）。Implementer の PR が当てると、残りは試験の置き場（`uc-023-*`・`uc-024-*`）だけになる」
- `defects.md` の `DFC-3771` の対応の欄に足す: 「⭐ 2026-12-27 CR-936: UseCase の名と置き場は CR-936 の対応表で閉じる。`SCN-9`・`SCN-40` の分け方の案を CR-936 の 6 節に書いた（仕様の文の席が当てる）。自動の試験の無いシナリオは 4（`SCN-32`・`SCN-118`・`SCN-121`・`SCN-123`）、`tests/use-case` にファイルの無いユースケースは 7」
- 付録 A.3 の `OPQ-26` を閉じた記録（Implementer の PR が入った後）。

---

## 9. 確かめ（本 CR の Designer が走らせた）

| 検査 | 前（`8a2aaefe`、本 CR を書く前） | 後（本 CR を書いた後） |
| --- | --- | --- |
| `bash .claude/skills/spec-graph-check/check.sh` | `FAILURES ABOVE -- red: 26b 58 91` | `FAILURES ABOVE -- red: 26b 58 91`（前と同じ 3 つ。検査 62 は本 CR の ID の主張を 0 件読み、OK） |

- 前の 3 つの赤は、どれも本 CR より前からある。`26b` は `crossing-names-baseline.txt` に PR 277 で払った 4 つの名（`ChangeAudience`・`DocumentHolder`・`HeldDocument`・`PlanInput`）が残っている。`58` は基準のブラウザ `msedge` がクラウドに無い（CLAUDE.md の 3.4）。`91` は `change-request/CR-935-*.md` が規則 07 の旧番号を 1 つ持つ。
- 本 CR は `docs/spec` を直さないので、`impact.py`・`induced.py` の影響の測りは Implementer の PR で、3 節の物（`CP-43`・`CP-51`・`CP-52`・`CP-55`・`CP-58`〜`CP-66`・`T-075`・`T-064`・`OPQ-26`）を種にして走らせる。
