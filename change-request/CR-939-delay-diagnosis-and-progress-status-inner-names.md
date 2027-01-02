# CR-939 —— 中の名を裁定にそろえる: 遅延診断（DelayDiagnostics → DelayDiagnosis）と進捗ステータス（planActualState → progressStatus）（計画の仕事 13 と 12）

> 状態: ⭐ **対応表と当てる道具と当てる順を書いた（仕様もコードも替えていない）。** 当てるのは Implementer で、仕様の名とコードの名を 1 本の PR で一緒に替える（`CR-936` と同じ形。理由は 0 節の ③-1）。  
> —— 2026-12-27、Projects の Designer のスレッド「UseCase 12 個の名を仕様にそろえる」（`CR-936` と同じスレッド。BOSS-Coordinator の頼み）。  
> 枝: `claude/project-thread-sdfujp`（PR 281 に、`CR-936` の後の別の commit で載せる。本 CR の commit は `CR-936` のファイルに触れない）。  
> 当てる答え: `JDG-3512`（遅延診断の機能の名は `delayDiagnosis`。派生の名もそろえる）、`JDG-3698`（用語集の `documentModelDelayDiagnosisReport` の改名の根拠）、`JDG-3461`（予実の状態の名は `progressStatus`。「予実の状態」と `planActualState` は使わない）、`JDG-3735`（進捗ステータスの値の名は `suspendedWithResumeDate`・`suspendedWithoutResumeDate` ほか）、`JDG-4160`（同じ物は同じ名でよい）。  
> 新しい ID: `CR-939` だけ。  
> `CR-939` は、2026-12-27 15:31 UTC に、`search/issues` の `is:pull-request "CR-939"` と `is:issue "CR-939"` が 0 件、開いている 55 本の PR の変更ファイルに `CR-939` の名が 0 件、`origin/develop` と本枝の木（`git grep -l CR-939`）で 0 件だった。  
> 外に出る名（画面の言葉、GRS JSON のキーと値、コマンド、Agent API・MCP の名と説明、書き出すファイル名）は 1 つも変えない（2 節と 9 節で確かめた）。  
> 動きは変えない。識別子・ファイル名・中の文字の値だけを替える。  
> 残る問い: 0。決めずに進めたことが 2 つある（0 節の ③）。どちらも中の名だけで、外には出ない。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-007` —— 1 つの物を 1 つの名で呼ぶ。遅延診断の機能の綴りが、AI 向けの名（`readDelayDiagnosis`・`runDelayDiagnosis`・`DelayDiagnosisReport`）と、コードの中の名（`DelayDiagnosticsReport`・`showDelayDiagnostics`・`delay-diagnostics.ts` ほか）とで 2 つに割れている。進捗ステータスも、コマンドと Agent API では `progressStatus`、コードの中では `planActualState` と、2 つの名で呼んでいる。

### ② レビュー観点のどの条項を当て、何が出たか

| 観点 | 当てた所 | 出たこと |
| --- | --- | --- |
| R4 命名 | 対応表の 65 行の新しい名と、今の `src/`・`tests/`・`docs/spec/`・`tools/` の名 | 新しい名が今ある名とぶつかる所を、道具の検査 1〜4 で全部数えた（3 節）。本当にぶつかったのは 1 つ（`delayDiagnosticsOf` → `delayDiagnosisOf` は、同じファイルが import する UseCase の関数と同じ名になる）。その行は `heldDelayDiagnosisOf` にした |
| 外に出る名（プロジェクトの決め） | GRS JSON のスキーマ・コマンドのスキーマ・Agent API の名の原稿・MCP の説明・画像から GRS JSON への指示・α の変換器・画面の言葉・書き出すファイル名 | 当てた後の木で、これらの原稿と生成物の差は 0 行（9 節）。`display-words.json` は鍵の名 `planActualStates` → `progressStatuses` だけが替わり、値（画面の字）は 1 字も替わらない |
| R2 の OKPN（1 つの名前に 1 種類の値） | 本 CR が替えるデータの要素: 画面の値の名 `delayDiagnosticsShown`・`delayDiagnosticsReportShown`（`settings.json` の `S-445`・`S-451`）、画面の語の鍵 `planActualStates`（`display-words.json`）、公開エントリの名（`published-entries.json`）、進捗ステータスの値 | 今は `progressStatus` の名が、中（`planActualState` が返す値）と外（コマンドと Agent API の値）とで、綴りの違う 2 組の値を取る形になっている。`P12V` を当てると 1 組になる（0 節の ③-2）。`DelayDiagnosisReport` の綴りは用語集が 2 つの物に与えている（下の行）。ほかの要素は名だけが替わり、取る値は同じ |
| R2 の OMPV（1 つの値に 1 つの意味） | 同じ要素 | 反する値は出なかった。`suspendedWithResumeDate`・`suspendedWithoutResumeDate` は、中でも外でも `PS-4`・`PS-3` の 1 つの意味である |
| 同じ綴りの 2 つの物 | `DelayDiagnosisReport` | 用語集は、遅延診断の結果（`documentModelDelayDiagnosisReport`、改名前 `DelayDiagnosticsReport`、`JDG-3698`）と、Agent API の値の型（`delayDiagnosisReport`、`AV-9`）の 2 つに、同じ見出し `DelayDiagnosisReport` を与えている。本 CR は用語集に従う。2 つを同じファイルで名指す所は、今の `src/`・`tests/` に 0 件（3 節の命令） |

### ③ 問わずに決めたこと（推奨と根拠）

1. **本 PR は `docs/spec` を直さない。** 仕様の名（表 T-075 のファイル名、`S-445`・`S-451` の画面の値の名、公開エントリの名）とコードの名を別の PR で替えると、間の develop で検査 18（表 T-075 と `src/` のパス）と検査 26b（表 T-064 と出す名）が赤になる。`CR-936` と同じく、Implementer が 1 本の PR で、道具で一緒に当てる。
2. **進捗ステータスの値の 2 つも、名と一緒に替える（組 `P12V`、推奨）。** 中の値 `suspendedResumePlanned`・`suspendedResumeUnknown` を、用語集とコマンドと Agent API の値 `suspendedWithResumeDate`・`suspendedWithoutResumeDate`（`JDG-3735`）にそろえる。替えないと、`progressStatus` という 1 つの名が、中では古い綴り、外では新しい綴りの値を持ち、`search-answer.ts:39` と `search-table-filters.ts:306` が訳し続ける。⚠️ 替えると、検査 69 が、中の型 `ProgressStatus` と `search-panel.ts` の `STATES_IN_TABLE_ORDER` を「生成した値の並びの書き写し」と 2 件告げる（今は綴りが違うので見えていないだけで、書き写しは前からある）。Entity の層は Adapter の生成物を読めないので、すぐには消せない。基準線に 2 行を足すのは統合役の仕事になる（8 節）。値の 2 行は別の組にしたので、替えないと決めるなら `--group P12V` を当てなければよい。
3. **`task-plan-actual.ts` の名は替えない。** 計画（`remaining-1228.md` の 2 節の順 3）は「`task-plan-actual.ts` の改名」と書くが、このファイルの中身は「タスクの予定と実績の日を置く」（1 行目の注、表 T-245・T-019・T-021a）で、状態ではない。`JDG-3461` が退けたのは「予実の状態」と `planActualState` だけで、「予定と実績」（plan and actual）の語は退けていない。同じ理由で `PlacedPlanActual`・`CycledPlanActual`・`planActualGuide*` も替えない。
4. **書き出すファイル名の語 `delay-diagnostics` は替えない。** `RW-7` が決めた外に出る名（`<文書名>_delay-diagnostics_<基準日>.md`）で、`spec-ch4-07.md:63` が「辞書の語ではない」と書いている。替えるなら外の名の裁定が要る。対応表の `delay-diagnostics` の行は、`keep` の正規表現でこの名の行だけを残す。
5. **読むだけの設定の行の鍵 `tableViews.delayDiagnosticsReport.*` は替える。** `read-only-settings-fields.ts:190` の行の鍵は、DOM の属性の値（`properties-panel-drawing.ts:576`）と行の ID にだけ使い、画面の字には出ない（`settingsWordOf` は `tableViews` の語を持たない）。試験もこの鍵を名指さない。

---

## 1. 何を替えるか

対応表: `docs/review/cr-939-rename-map.tsv`（65 行）。残す名: `docs/review/cr-939-related.tsv`（34 行）。道具: `tools/rename/cr939_rename.py`（`cr933_rename.py` の形をそのまま使い、表と `--group` と検査 4 の相手だけを替える）。

| 組 | 仕事 | 行 | 当てた数（試しの木） | 主な名 |
| --- | --- | ---: | ---: | --- |
| `D13` | 13 遅延診断 | 54 | 123 ファイル・1,028 か所 | `DelayDiagnosticsReport` → `DelayDiagnosisReport`、`DelayDiagnosticsReportWindow` → `DelayDiagnosisReportWindow`、`OPENED_DELAY_DIAGNOSTICS_REPORT` → `OPENED_DELAY_DIAGNOSIS_REPORT`、`showDelayDiagnostics` → `showDelayDiagnosis`、`delayDiagnosticsReportFromWindow` → `delayDiagnosisReportFromWindow`、`HeldDelayDiagnostics` → `HeldDelayDiagnosis`、`delayDiagnosticsShown`（`S-445` の画面の値）→ `delayDiagnosisShown`、ファイル名の `delay-diagnostics*` → `delay-diagnosis*` |
| `P12` | 12 進捗ステータスの名 | 9 | 52 ファイル・159 か所 | `planActualState` → `progressStatus`、`PlanActualState` → `ProgressStatus`、`cycleTaskPlanActualState` → `cycleTaskProgressStatus`、`planActualStates`（画面の語の鍵）→ `progressStatuses`、`plan-actual-state` → `progress-status` |
| `P12V` | 12 進捗ステータスの値 | 2 | 41 か所 | `suspendedResumePlanned` → `suspendedWithResumeDate`、`suspendedResumeUnknown` → `suspendedWithoutResumeDate` |

### 1.1 動かすファイル（道具は動かさない。`git mv` を先に打つ）

| 組 | 今 | 後 | 単位 |
| --- | --- | --- | --- |
| `D13` | `src/entity/document-model/schedule/delay-diagnostics.ts` | `…/delay-diagnosis.ts` | `UF-184` |
| `D13` | `src/entity/document-model/schedule/delay-diagnostics-report-table.ts` | `…/delay-diagnosis-report-table.ts` | `UF-192` |
| `D13` | `src/adapter/screen-renderer/delay-diagnostics-report.ts` | `…/delay-diagnosis-report.ts` | `UF-194` |
| `D13` | `src/framework/single-html-shell/delay-diagnostics-hold.ts` | `…/delay-diagnosis-hold.ts` | `UF-233` |
| `D13` | `src/framework/single-html-shell/delay-diagnostics-report-window.ts` | `…/delay-diagnosis-report-window.ts` | `UF-195` |
| `D13` | `tests/unit/uf-233-delay-diagnostics-hold.test.ts` | `tests/unit/uf-233-delay-diagnosis-hold.test.ts` | — |
| `P12` | `src/entity/document-model/schedule/plan-actual-state.ts` | `…/progress-status.ts` | `UF-127` |

表 T-075 の行（`spec-ch5-01.md` の `UF-127`・`UF-184`・`UF-192`・`UF-194`・`UF-195`・`UF-233`）と 表 T-063 の `UT-6`・`UT-13` のファイル名の欄は、道具が `delay-diagnostics*` と `plan-actual-state` の行で一緒に替える（`.ts` の前で 1 つの名として読むため）。公開エントリの原稿 `published-entries.json` の `PI-1`（`Schedule`）・`PI-9`（`EditDocument`）・`PI-37`（`ScreenRenderer`）の名も道具が替え、`npm run gen` が 表 T-064 を刷り直す。

### 1.2 行ごとの注で、検査 1 を外した行

道具の検査 1（新しい名が、そのファイルに別の物の名としてすでにある）は、注に `same thing as` と書いた行だけを外す。外した行と、外してよい理由:

| 旧 | 新 | すでにある所 | 同じ物と言える理由 |
| --- | --- | --- | --- |
| `readDelayDiagnostics` | `readDelayDiagnosis` | 試験 5 本 | Agent API の `AM-19` の今の名。古い名は試験の題と注にだけ残っている |
| `runDelayDiagnostics` | `runDelayDiagnosis` | `agent-api-members.ts`・試験 1 本 | `AgentApiWiring` の欄（`agent-api-members.ts:553`、`frame-loop.ts:569`）は `AM-31` の `runDelayDiagnosis` が呼ぶ画面の動きそのもの。型が別（`AgentApiWiring` と `AgentApi`）なので、同じ名で衝突しない |
| `delayDiagnosticsReport` | `delayDiagnosisReport` | `tool-window-arrangement.ts`・`tool-windows-hold.ts`・`dom-screen-surface.ts` | 同じ窓の欄。保持している窓の記録はすでに `delayDiagnosisReport` と呼び、`ScreenView`・`InputContext` の欄だけが古い |
| `DelayDiagnosticsReport` | `DelayDiagnosisReport` | Agent API の値の型（`AV-9`） | 0 節の ② の最後の行。用語集の決め。2 つを同じファイルで名指す所は 0 件 |
| `delayDiagnosticsReportRows` | `delayDiagnosisReportRows` | （用語集だけ） | 用語集の `delayDiagnosisReportRows`（改名前の名が `renames.from`） |
| `planActualState` | `progressStatus` | 8 ファイル | 8 ファイルの `progressStatus` は全部オブジェクトの鍵（コマンドの欄、Agent API の答えの欄、`DelayedProgressStatus` の欄）で、同じ名の変数や引数は 0 件。中の関数が返す物は、その鍵に入る物と同じ |
| `cycleTaskPlanActualState` | `cycleTaskProgressStatus` | `src` 4 本・試験 2 本 | コマンド `cycleTaskProgressStatus`（`CM-15`。用語集の `renames.from` が `cycleTaskPlanActualState`）と同じ動き。`setTaskProgressStatus` も関数とコマンドが同じ名である |
| `setTaskPlanActualState` | `setTaskProgressStatus` | 試験 1 本 | コマンド `CM-13` の今の名。古い名は試験の題に残っている |
| `suspendedResumePlanned`・`suspendedResumeUnknown` | `suspendedWithResumeDate`・`suspendedWithoutResumeDate` | 6 ファイル | コマンドと Agent API と `hiddenValues` の値（`JDG-3735`）。今は `search-answer.ts:39` と `search-table-filters.ts:306` が中の値を外の値に訳している |

---

## 2. 替えない名（`docs/review/cr-939-related.tsv` と `scope`・`keep` の欄）

| 何 | 数 | 理由 |
| --- | ---: | --- |
| 済んだ CR の題を持つ名（`CR-561-delay-diagnostics-…`・試験のファイル名 `cr-617-the-delay-diagnostics-report-window` ほか） | 15 | 記録の名。履歴は語を変えない |
| 用語集の `renames.from` にだけある名（`delayDiagnosticsReportWindow*Column` ほか） | 11 | 古い名の記録。どの行も `scope` から `docs/spec/_source/glossary.json` を外した |
| 書き出すファイル名（`delay-diagnostics_`・`Plan_delay-diagnostics_2026-01-02` ほか）と、`delay-diagnostics` の行の `keep` | 5 と 5 行 | `RW-7` の外に出る名（0 節の ③-4） |
| `RunDelayDiagnostics`・`run-delay-diagnostics`・`n_RunDelayDiagnostics` | 3 | `CR-936`（仕事 9）が `DiagnoseDelay`・`diagnose-delay` へ先に替える |
| α の文書の鍵 `delayDiagnosticsReport`（`tools/grs-json-converter/`・`tests/fixtures/alpha/`・`tests/unit/grs-json-converter/`・`docs/grs-json-converter/`） | `scope` で外した | α の GRS JSON の鍵。変換器が読む外の名 |
| `.claude/` の行 | `scope` で外した | 今ある当たりは、基準線の日付つきの注の行（`# PRUNED`・`# RAISED` ほか）だけで、記録である。パスを持つデータの行は 8 節（統合役） |
| `task-plan-actual.ts`・`PlacedPlanActual`・`CycledPlanActual`・`planActualGuide*` | — | 0 節の ③-3 |

---

## 3. 衝突の確かめ（本 CR の Designer が走らせた）

```
PYTHONIOENCODING=utf-8 python tools/rename/cr939_rename.py --check
  Rows: 65. Problems: 0
  Against docs/review/cr-933-rename-map.tsv: problems 0
  （--group D13 / P12 / P12V を付けても、それぞれ Problems: 0）
PYTHONIOENCODING=utf-8 python tools/rename/cr939_rename.py --survey
  Undecided: 0
```

- 検査 4 の相手は `CR-930` と `CR-933` の 2 つの表（どちらも先に当たった）。重なりは 0。
- AI 向けの `DelayDiagnosis*` の名との重なり: `git grep -ohE "[A-Za-z_]*[Dd]elay[-_]?[Dd]iagnosis[A-Za-z_-]*|[A-Za-z_]*DELAY_DIAGNOSIS[A-Z_]*" -- src tests` は 34 種の名を返した（`git grep -ho 'DelayDiagnosis[A-Za-z]*' -- src tests` は 166 か所。計画が数えた「96 行」は数え方が違うので、この数を使う）。`D13` の新しい名 54 のうち、すでにある名と同じ綴りは 4 つ（`DelayDiagnosisReport`・`delayDiagnosisReport`・`readDelayDiagnosis`・`runDelayDiagnosis`）で、4 つとも 1.2 の表の「同じ物」の行である。
- `DelayDiagnosisReport` の 2 つの物を同じファイルで名指す所: `git grep -l "\bDelayDiagnosticsReport\b" -- src tests | xargs grep -l "\bDelayDiagnosisReport\b"` は 0 件。
- 唯一の本当の衝突: `delay-diagnostics-hold.ts:49` の `delayDiagnosticsOf`（報告と修正の記録を組にして `HeldDelayDiagnostics` を返す）を機械的に替えると、同じファイルが 16 行目で import する UseCase の関数 `delayDiagnosisOf` と同じ名になる。新しい名を `heldDelayDiagnosisOf`（返す型 `HeldDelayDiagnosis` の名）にした。

---

## 4. 当て方（Implementer、Opus 5.5 high。命名に触る）

順は `CR-936`（PR 283）→ `D13` → `P12`（→ `P12V`）。1 本の PR でも、組ごとの PR でもよい。どの組も、当てる前の木で `--check` と `--survey` を打ち直す（`CR-936` の後は、動いたコードの名を道具が読み直す）。

1. `CR-939` の対応表の `CR-936` の名（`RunDelayDiagnostics`・`run-delay-diagnostics`）が、当てる前の木から消えていることを確かめる。
2. `PYTHONIOENCODING=utf-8 python tools/rename/cr939_rename.py --check --group D13` と `--survey --group D13` が 0 であること。
3. 1.1 の `D13` の 6 本を `git mv` する。
4. `PYTHONIOENCODING=utf-8 python tools/rename/cr939_rename.py --apply --group D13`。
5. 手で直す 2 つのファイル（道具は履歴として読まない）: `docs/development-records/history/W4-adapter.md:810` の `delay-diagnostics-report.ts` → `delay-diagnosis-report.ts`、`docs/development-records/history/W5-framework.md:1198`・`:1211` の `delay-diagnostics-report-window.ts`・`delay-diagnostics-hold.ts` → `delay-diagnosis-*`（検査 24 が単位の行を読む。行の中の注の文は替えない）。
6. `npm run gen`（クラウドでは `gen:components` と `gen:relations` が drawio の道具が無くて止まる。そのときは残りの生成を 1 つずつ打つ）。`dist/` は統合役の仕事なので、`npm run build` が書いた `dist/` の差は commit しない。
7. `P12` で 2〜6 を繰り返す（`git mv` は 1.1 の最後の行、手で直すファイルは無い）。`P12V` は `git mv` も手の直しも無い。
8. `P12V` を当てたら、訳すだけになった 2 か所を手で畳んでよい（動きは変わらない）: `search-answer.ts` の `progressStatusOf` は引数をそのまま返す。`search-table-filters.ts:306` の 2 つの対は鍵と値が同じになる。

---

## 5. 当てる順と、ほかの仕事とのぶつかり

- `CR-936`（PR 283）と同じファイルを通る: `delay-diagnostics-hold.ts`（`run-delay-diagnostics` の import の行）、`agent-api-answers.ts`・`agent-api-members.ts`（同）、`field-commit.ts`（`CR-936` は `colorCommandsOf` を動かす。`planActualState` は 27・269・276 行で別の行）、`spec-ch5-01.md` の 表 T-075 と 表 T-063（`CR-936` は `UT-2`・`UT-21` と新しい行、本 CR は `UT-6`・`UT-13` と `UF-127`・`UF-184`・`UF-192`・`UF-194`・`UF-195`・`UF-233` の行）。同じ行は 2 度替えない。`CR-936` を先に入れれば、本 CR の道具はその後の木を読み直すだけで済む。
- `D13` と `P12` は同じファイルを 1 本も同じ行で替えない（`delay-diagnostics.ts` の 270・275 行の `planActualState` は `P12` の行で、`D13` はそのファイルの別の名とファイル名を替える）。
- `CR-937`（PR 280、面の名）とは重ならない。

---

## 6. 試しに当てて確かめた（捨ての作業木。本 PR には入れない）

捨ての作業木 3 つで、4 節の手順を当てた。試し 1・2 は本枝の頭（`574b263e`、`CR-936` のコードの前）、試し 3 は `CR-936` のコードの PR 283 の頭（`f1e3197b`）から作った。

| 試し | 当てた組 | 型検査 | build | 単体試験 |
| --- | --- | --- | --- | --- |
| 1 | `D13` → `P12` → `P12V` | 通った（`npm run typecheck`、エラー 0） | `✓ built in 425ms` | `Test Files  927 passed (927)`・`Tests  72302 passed \| 52 expected fail \| 24 skipped \| 10 todo (72388)`（`npx vitest run`、430 秒） |
| 2 | `D13` → `P12`（値は替えない） | 通った | — | `Test Files  927 passed (927)`・`Tests  72302 passed \| 52 expected fail \| 24 skipped \| 10 todo (72388)`（495 秒） |
| 3（PR 283 の上） | `D13` → `P12` → `P12V` | 通った | `✓ built in 494ms` | 替わった試験 85 ファイル: `Test Files  85 passed (85)`・`Tests  5385 passed \| 1 todo (5386)`。当てる前の `--check` は `Problems: 0`、`--survey` は `Undecided: 0`、`RunDelayDiagnostics`・`run-delay-diagnostics` は `src`・`tests` に 0 件 |

試し 1 の木で `bash .claude/skills/spec-graph-check/check.sh` を打った: `red: 24 27 26b 58 69 71 85 91 107`。本枝の頭の赤 `26b 58 91` を除くと、当てたことで新しく赤くなるのは 6 つで、全部を仕分けた:

| 検査 | 出たこと | 誰が何をすれば消えるか |
| --- | --- | --- |
| 24 | 履歴 `W4-adapter.md`・`W5-framework.md` が古いファイル名を持つ | Implementer（4 節の手順 5） |
| 27 | `docs/review/public-entry-index.md` が古い | Implementer（`P12` の後にも `npm run gen` を打つ。試し 1 は `P12` の後に打ち忘れた） |
| 69 | `ProgressStatus` と `STATES_IN_TABLE_ORDER` が生成した値の並びの書き写し（2 件） | `P12V` を当てたときだけ出る。統合役が基準線に 2 行を足す（8 節）。替えないなら `P12V` を当てない |
| 71 | `test-inventory.md` が古い | Implementer（`npm run gen:tests`。`npm run gen` に入っている） |
| 85 | 出す物の版の時刻が入力と一緒に動いていない | 統合役（`src/` を替えた PR はどれもこうなる。版の bump） |
| 107 | 基準線の 2 行がファイルの古いパスを持つ | 統合役（8 節） |

`26b` の問題の行は、本枝の頭と試し 1 で同じ 112 行（`check-published-members.py` の `PROBLEM` の数）だった。

---

## 7. 影響

- 画面・GRS JSON・Agent API・MCP・書き出すファイル名: 変わらない（9 節）。
- e2e（playwright）の試験 5 本が替わる: `planActualStates` の鍵を読む 4 本（`tests/system/cr-660-the-two-table-windows-on-the-shipped-build`・`press/press-a6-tooltips`・`press/press-c2-search-panel`・`t-425-the-diagnosis-marks-a-folded-ancestor-…`）と、注に `readDelayDiagnostics` を持つ 1 本（`cr-716-a-vs-6-parent-is-dg-1-on-the-built-page`）。`press-b7-handed-over` は書き出すファイル名 `delay-diagnostics_` だけを持ち、替わらない。e2e の全体を走らせるのは統合役。
- 性能: 毎フレームの仕事は変わらない（名だけ）。

---

## 8. 統合役に頼む行（本 CR からは書かない）

当てる PR が入るときに、統合役が書く:

- `.claude/skills/spec-graph-check/ruling-application-decided-names.tsv` の 7・14・17・21 行のパスの `delay-diagnostics.ts`・`delay-diagnostics-report-table.ts`・`delay-diagnostics-report.ts` → `delay-diagnosis*.ts`（直さないと、検査 107 がその 3 ファイルを黙って読まなくなる）。
- `.claude/skills/spec-graph-check/unapplied-rulings-baseline.tsv` の 948・955・956・957 行のパスを同じく替える（試し 1 で 2 行が「新しい」と出た）。
- `P12V` を当てたときだけ: 検査 69 の基準線に `ProgressStatus | union | …progress-status.ts` と `STATES_IN_TABLE_ORDER | array | …search-panel.ts` の 2 行を、「Entity の層は Adapter の生成したコマンドのスキーマを読めない。値は用語集の 5 つ（`JDG-3735`）」の理由で足す。
- 版の bump（検査 85）と `dist/` の組み直し。
- `docs/development-records/changelog.md` に 1 行（本 CR の commit は `CR-936` のファイルに触れないので、本 PR からは足さない）: 「仕事 13・12 の中の名の対応表と道具を書いた（`CR-939`、`docs/review/cr-939-rename-map.tsv` 65 行、`tools/rename/cr939_rename.py`）。外に出る名は変えない」。

---

## 9. 確かめ（本 CR の Designer が走らせた）

- 外に出る原稿と生成物の差（試し 1 の木、`git diff --numstat`）: `docs/spec/_source/grs-document.schema.json`・`grs-commands.schema.json`・`agent-api-members.json`・`document-commands.json`、`docs/spec/_assets/tbl-agent-api-members.md`、`src/adapter/document-codec/grs-json-schema.ts`、`src/adapter/mcp-tool-translator/mcp-tool-descriptions.json`、`src/adapter/screen-renderer/image-to-grs-json-prompt.json`、`tools/grs-json-converter/alpha-to-beta.mjs` は、どれも 0 行。`display-words.json`（原稿と生成物）は鍵の 1 行ずつだけ。
- 本 PR の木の `spec-graph-check`（`bash .claude/skills/spec-graph-check/check.sh`）: 本 CR を書く前（`574b263e`）は `red: 26b 58 91`。書いた後の 1 回目は `red: 22 26b 58 91`（検査 22: ② の節に OKPN・OMPV が無い）。② の節に 2 行を足し、`check-cr-discipline.py` は `OK       all 639 change request(s) from CR-175 on answer rules ①, ② and ⑧`。残る `26b 58 91` は前からの赤（`26b` は基準線に残る払い済みの行、`58` はクラウドに `msedge` が無い、`91` は `CR-935` の古い番号 1 つ）。
- 本 CR は `docs/spec` を直さないので、`impact.py`・`induced.py` の測りは当てる PR で、表 T-075・表 T-063 の `UT-6`・`UT-13`・`S-445`・`S-451`・表 T-064 の `PI-1`・`PI-9`・`PI-37` を種にして走らせる。
