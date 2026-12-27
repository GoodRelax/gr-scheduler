# CR-935 —— 部品の外へ出る名を、すべて表 T-064 に載せる（名前の問題 N7、DFC-2648）

> 状態: ⭐ **仕様を当てた（表 T-064 に 111 の名を足した）。コードの直しは 5 節の 4 ファイルで、Implementer が当てる。**  
> —— 2026-12-27、Projects の Designer のスレッド「部品の外へ出る名を表にそろえる」。  
> 枝: `claude/project-thread-lj5a24`。  
> develop の頭 `0686563a` から切った。develop への draft。  
> 当てる答え: BGQA122 の問 1 = a（N1〜N7 を凍結の前に入れる）。  
> `CR-933` は使用量のために N7 を 1/4 の後へ回したが、BOSS-Coordinator が凍結の前へ戻した（2026-12-27 13:58 UTC の指示）。  
> 新しい ID: `CR-935` だけ。  
> `CR-935` は、2026-12-27 14:10 UTC に、開いているすべての PR（46 本）の変わったファイルの名と、develop の木（`git grep`）で 0 件だった。  
> 表・行・要求・設定値・知らせの行は 1 つも足さない。表 T-064 の行（`PI-n`）も足さない —— 既にある行にメンバを足すだけである。  
> 新しい名は 1 つも作らない。足すのは、コードが既に公開エントリから出している名だけである。  
> 外に出る名（画面の言葉、`GRS JSON` のキーと値、コマンド、AI 向けの名と説明、書き出すファイル名）は 1 つも変えない。  
> 基準線のファイル（`crossing-names-baseline.txt`）は Integrator が直す（9 節に消す行を挙げた）。  
> 残る問い: 0（`DFC-2640` の呼び方の進め方は 7 節に問いの案だけを書く。オーナーへ問うかは BOSS-Coordinator が決める）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-001`〜`GL-013` のどれも直には進めない。  
本 CR は、仕様書が自ら定める規則（5.3 節「本節が宣言するのは公開インターフェースである —— コンポーネントの外から呼んでよい名前の全数」）を、外へ出る名の全部に当てる。  
公開の後に `GRS` のコードを読む人が、表 T-064 だけで「どの名が部品の外から呼ばれるか」を読み切れるようになる。  
いまは 114 の名が表に無いまま外へ出ており、表の「全数」が嘘だった（`DFC-2648`）。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R2 の「コンポーネント境界」**（各コンポーネントの公開面を 5.3 節に置く）、**R1b**（文の決まり。規則 07 の文の決まり —— 代名詞を使わず指す物の名を書く・主語と動詞・受け身 —— を、足した 111 の注に当てた）、**R1 の「曖昧性の排除」**（一意に読める）、規則 02 の 1 節（`impact.py`・`induced.py`、2 節に結果）。  
出たこと:

- 114 の名はどれも、いま `src/` の別の部品が import している（`tsconfig.json` の `noUnusedLocals` が、使わない import を型検査で落とす）。  
外で使われていない名は 0 だった。  
したがって「使われていない名は内へ戻す」に当たる名は無い。
- 114 の名はどれも、その部品の公開エントリが既に export しており、外の読み手はどれも公開エントリから読んでいた（公開エントリ以外のファイルを読む名は 0）。  
表に足すだけで、検査 26b の前向きの歩き（表の名が公開エントリから出るか）は緑のままである（実測は 10 節）。
- 3 つの名は、持ち主ではない `ApplyDocumentChange` の公開エントリが出し直していた（`HeldDocument`・`Refusal`・`SettingsLimits`）。  
`Refusal` と `SettingsLimits` は持ち主の `EditDocument` が既に `PI-9` で公開しており、外の読み手（それぞれ 1 ファイル）は `EditDocument` も既に読んでいる。  
2 つ目の扉を表に足す理由が無いので、読み手を持ち主の扉へ戻す（4 節）。
- `ItemHitArea` の `Item` は、ポインターが当たった対象の型で、選択の対象を指す `ItemRef`（`PI-32`）とは形が違う（`Item` は依存を先行と後続の uid で指し、`ItemRef` は後続の uid と順で指す）。  
外で読むのは `selection-input.ts` の 1 ファイルだけで、`Item` は公開した `Hit` の欄 `item` の型である。  
`Hit['item']` で読めば名が外へ出ないので、表に足さずに内へ戻す（PR 277 の確かめの所見 2）。
- 表 T-064 の 2 つの片が、名を載せずに散文で名を指していた —— `PI-2` の「原稿を刷った 3 つの定数（既定値・単独の下限と上限・他の鍵の式で書かれた既定値）」と、`PI-38` の「`ScreenSurface` の実装 1 つ」。  
検査 26b はこの 2 片を読み飛ばしていた（`--skips`）。  
本 CR は 2 片を、指していた名（`SETTINGS_DEFAULTS`・`SETTINGS_BOUNDS`・`SETTINGS_DERIVED`、`domScreenSurface`）に置き換えた。  
意味は変えていない。
- 5.3 節の文「入力の文脈は `PI-18` の `InputContext` が」（表 T-063 の `UT-6`）は、`PI-18` に `InputContext` が無いので偽だった。  
本 CR が `InputContext` を `PI-18` に足したので、文が真になる。
- R2 の OKPN（1 つの名前に 1 種類の値）と OMPV（1 つの値に 1 つの意味）: 本 CR はデータの要素（`GRS JSON` のキー、設定の名、命令の欄）を 1 つも足さず、変えない。  
表 T-064 に足した名は型と関数と定数の名で、値の意味は変えない。  
OKPN と OMPV に反する物は出なかった。
- 足した注は、呼び方（引数の名と型・戻り値）を書いていない。  
5.3 節は「呼び方をまだ書いていない名は、書くときに、いまのコードの形を正とするか別の形を正とするかを再検討してから書く」と定める。  
呼び方は `DFC-2640` が持ち、本 CR は閉じない（7 節）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. **外で使われている名は、`Item` のほかはすべて持ち主の行に足した。** 読み手のコードを書き換えて畳む道は、`Item`（読み手 1 ファイル、型の書き方 2 か所）だけに使った。  
内へ戻すには、読み手のコードを書き換えて別の名を読ませる設計が要り、凍結の前に入れる量ではない。  
畳むほうが良い名が後で見つかったときは、その名を表から消す CR を別に立てる。
2. **持ち主でない扉は、持ち主の扉が同じ名を公開し、読み手が持ち主を既に読んでいるときだけ閉じた**（`Refusal`・`SettingsLimits`）。  
`HeldDocument` は閉じず、`PI-8` と `PI-11` の両方に載せた —— `PI-8` の `DocumentHolder` の `read` と `replace` が `HeldDocument` を受け渡すので、`ApplyDocumentChange` の型の一部である。  
読み手の `SingleHtmlShell` は今 `UndoEdit` を読んでおらず、持ち主の扉へ戻すと部品の辺が 1 本増える。  
`PI-8` が既に `DocumentCommand`（持ち主は `EditDocument`）を出し直している前例に合わせた。
3. **`DocumentCommand` は持ち主の `PI-9` にも載せた。** `PI-8` の出し直しは残した。  
`ApplyDocumentChange` の公開エントリ自身が `EditDocument` から `DocumentCommand` を読んで出し直すので、`EditDocument` から外へ出ることは消せない。
4. **注は「何を担うか」と「どの部品が読むか」だけを書いた。** 読む部品は、2026-12-27 の develop `0686563a` で import を数えた結果である。  
読む部品の名は、名替えや分割で変わりうる。注は `⭐ … が読むために公開した（CR-935）` の形にし、既存の行（`PI-7` の `DependencyEnd` ほか）と同じにした。
5. **新しいメンバは、行の末尾に足した。** `PI-2` と `PI-38` の散文の片だけは、その片のあった位置で名に置き換えた。

---

## 1. 対応（本 CR が当てたもの）

### 1.1 仕様（`docs/spec/_source/published-entries.json`）

| 行 | 部品 | 足した名 |
| --- | --- | --- |
| `PI-1` | `Schedule` | `Project`・`Task`・`TaskGroup`・`Calendar`・`WeekDay`・`Exception`・`Resource`・`Assignment`・`CommentBox`・`HighlightBox`・`BaselineTask`・`COLUMN_SHAPES`・`COLUMN_DEFAULTS`・`DEFAULT_CALENDAR_VALUES`・`CalendarDay`・`WorkingCalendar`（16） |
| `PI-2` | `DocumentSettings` | 散文の片を `SETTINGS_DEFAULTS`・`SETTINGS_BOUNDS`・`SETTINGS_DERIVED` に置き換えた。`SettingsBoundToken` を足した（4） |
| `PI-3` | `DocumentStamp` | `ChangeLogEntry`（1） |
| `PI-4` | `EditHistory` | `emptyHistory`・`HistoryLimits`・`NOT_STORED_LIMITS`（3） |
| `PI-5` | `ScheduleLayout` | `TaskGroupPlacement`・`TaskPlacement`・`ShapeKind`・`MilestoneGlyph`（4） |
| `PI-6` | `ScheduleGeometry` | `Point`・`Path`・`TaskGeometry`・`BarGeometry`・`MarkerGeometry`（5） |
| `PI-7` | `ItemHitArea` | `Hit`（1） |
| `PI-8` | `ApplyDocumentChange` | `DocumentHolder`・`HeldDocument`（出し直し）・`ChangeAudience`・`WriteMoment`・`PlanInput`・`PlanRefusal`・`ReplacementCall`・`ReplacementRefusal`（8） |
| `PI-9` | `EditDocument` | `DocumentCommand`・`NOT_STORED_ZOOM_BOUNDS`（2） |
| `PI-10` | `ImportDocument` | `OpenChoice`・`ImportRequest`・`ImportRefusal`（3） |
| `PI-11` | `UndoEdit` | `HeldDocument`・`ChangeStep`（2） |
| `PI-18` | `InputCommandTranslator` | `HumanInput`・`InputWatcher`・`PointerInput`・`PointerButton`・`InputModifiers`・`PointerPress`・`InputContext`・`InputAction`（8） |
| `PI-20` | `DocumentCodec` | `ExchangeFormat`・`FormatMismatch`（2） |
| `PI-21` | `ImageExporter` | `ExportScene`・`RasterSizePx`・`Rastering`・`RasterFaultReason`（4） |
| `PI-22` | `FileGateway` | `OpenRoute`・`OpenedFileState`・`FileReading`・`FileWriting`・`FileStoreFault`・`FileStoreFaultReason`・`ChosenFileWrite`・`ChosenWriteDestination`・`ChosenFileSaveRequest`・`DocumentFileSaving`・`DocumentFileFault`・`DocumentFileFaultReason`・`SaveFileForm`（13） |
| `PI-24` | `ClipboardGateway` | `ClipboardContent`・`ClipboardFault`（2） |
| `PI-28` | `FileSystemAccessFileStore` | `FileSystemAccessEnvironment`・`OpenFilePicker`・`SaveFilePicker`・`DropSurface`・`DropEvent`（5） |
| `PI-32` | `Selection` | `ItemRef`・`lastPicked`・`selectionOfAll`（3） |
| `PI-35` | `ScreenRegions` | `ScreenEnvironment`（1） |
| `PI-37` | `ScreenRenderer` | `ScreenPart`・`FieldCommit`・`ScreenFrame`・`AppHeaderItems`・`TaskGroupPanel`・`TaskGroupTitle`・`PropertiesPanel`・`PropertyField`・`PropertyControl`・`PropertyControlKind`・`PropertyFieldKey`・`CommandPalette`・`CommandItem`・`IconId`・`ExportFormatId`・`DisplayLanguage`・`OpenModal`・`RaisedNotice`・`Notice`・`RaisedConfirmation`・`Confirmation`・`Tooltip`・`TooltipAnchor`（23） |
| `PI-38` | `DomScreenSurface` | 散文の片「`ScreenSurface` の実装 1 つ」を `domScreenSurface` に置き換えた（1） |

計 111 の名（`HeldDocument` は 2 行に載るので、名の綴りは 110 種）。  
名ごとの注の全文は `_assets/tbl-published-entries.md` が持つ。

### 1.2 生成物（`npm run gen:entries`・`npm run gen:index`・`npm run gen:relations` が刷った）

- `docs/spec/_assets/tbl-published-entries.md`（表 T-064）
- `docs/review/public-entry-index.md`（公開エントリの索引の目的の欄）
- `docs/spec/_source/source-relations.json`（原稿から仕様への参照の数）

### 1.3 試験の写し（`tests/unit/uf-39-40.test.ts`）

`PI-21` の名の並びを写していた試験を、本 CR の表に合わせた。確かめ方は弱めていない。

- 写しの並びに、足した 4 つの型（`ExportScene`・`RasterSizePx`・`Rastering`・`RasterFaultReason`）を足した。
- 型の見分け方に「注が『型』で始まる片」を足した。前は「表 T-065 を指す片」だけを型とみなし、ほかの片をすべて実行時の関数として数えていた。  
`exportSvg`・`exportPng` が公開エントリの関数であることと、公開エントリの関数がこの 2 つだけであることは、前と同じく確かめる。
- 3 つの場面が赤だった（`npm test` の要約: `Test Files 1 failed | 926 passed (927)`、`Tests 3 failed | 72299 passed`）。直した後は `npx vitest run tests/unit/uf-39-40.test.ts` が `Tests 77 passed (77)`。

### 1.4 対応表（`docs/review/cr-935-crossing-names.tsv`）

基準線の 114 行の 1 行ずつに、部品・名・決め方（`add` か `inward`）・載せた行・定義のファイル・読むファイル・コードですること・消す基準線の行を書いた。  
Implementer と Integrator は、この表を正とする。

---

## 2. 影響（`impact.py` と `induced.py`。2026-12-27、develop `0686563a`）

- `impact.py T-064`: 表 T-064 を指す要求は 9（`FR-003`・`FR-009`・`FR-045`・`FR-016`・`FR-052`・`FR-054`・`FR-098`・`FR-039`・`NFR-002`）、2 次は 67、要求以外から指す箇所は 10。  
本 CR はどの要求の文も変えない。表 T-064 の行は 53 のままで、どの行 ID も消さない。
- `induced.py`（種: T-064・T-065・T-056・T-074 と、触る 21 行 `PI-1`〜`PI-11`・`PI-18`・`PI-20`〜`PI-22`・`PI-24`・`PI-28`・`PI-32`・`PI-35`・`PI-37`・`PI-38`）: 種 25 のうち 25 が仕様にあり、種の中の辺は 18、閉路は 1（`PI-2` と `PI-35`、大きさ 2）。  
本 CR は `PI-2` と `PI-35` を 1 度の書き込みで直した。
- 前後の `spec-graph-check` の要約行は 10 節。

---

## 3. 変えない範囲

- `DFC-4055`・`DFC-3780`・`DFC-3734`（N6）—— `CR-934` が持つ。
- N5 の語（`searchPanel`・`fade`・`notice` ほか）—— BGQA123 の答え待ち。
- 外に出る名と文、`GRS JSON` の形、`Agent API` の名と型。
- 基準線のファイル `crossing-names-baseline.txt` —— 数を下げるのは Integrator（9 節）。
- コード —— 5 節の 4 ファイルは Implementer が当てる。
- 表 T-064 の既存のメンバの名と注 —— 散文の 2 片を名に置き換えたほかは触らない。
- 呼び方（引数と戻り値）—— `DFC-2640`（7 節）。

---

## 4. 名ごとの決め方

| 決め方 | 数 | 理由 |
| --- | --- | --- |
| 表に足す（`add`） | 111 | 外の部品が import して使っている（`noUnusedLocals` が使わない import を落とす）。公開エントリが既に export している |
| 内へ戻す（`inward`） | 3 | `ApplyDocumentChange` の扉から読む `Refusal`・`SettingsLimits`。持ち主の `EditDocument` が `PI-9` で既に公開し、読み手の部品も `EditDocument` を既に読む。2 つ目の扉を表に足さず、読み手を持ち主の扉へ移す。`ItemHitArea` の `Item` は、公開した `Hit` の欄の型として `Hit['item']` で読む |
| 計 | 114 | 基準線の行の数（2026-12-27、`0686563a`） |

部品ごとの数（`add`）: `ScreenRenderer` 23・`Schedule` 16・`FileGateway` 13・`ApplyDocumentChange` 8・`InputCommandTranslator` 8・`FileSystemAccessFileStore` 5・`ScheduleGeometry` 5・`DocumentSettings` 4・`ImageExporter` 4・`ScheduleLayout` 4・`EditHistory` 3・`ImportDocument` 3・`Selection` 3・`ClipboardGateway` 2・`DocumentCodec` 2・`EditDocument` 2・`UndoEdit` 2・`DocumentStamp` 1・`DomScreenSurface` 1・`ItemHitArea` 1・`ScreenRegions` 1。  
数え方: `cut -f1,3 docs/review/cr-935-crossing-names.tsv | sort | uniq -c`。

---

## 5. コードの直し（Implementer。定型なので Sonnet 5.5 medium で足りる）

### 5.0 量と時間

4 ファイル・型の import と書き方だけである。振る舞いは変わらない。  
目安は Implementer 20 分、Verifier 15 分。  
`Refusal` と `SettingsLimits` の 2 か所は PR 279 が当てた（2026-12-27、頭 `e07a8cb9`）。PR 277 の確かめで足した 3 と 4 は、PR 279 に足すか次の PR で当てる。

### 5.1 直す 4 か所（正は `docs/review/cr-935-crossing-names.tsv` の `inward` の 3 行）

| # | ファイル | 前 | 後 |
| --- | --- | --- | --- |
| 1 | `src/use-case/advance-screen-session/outcome-notice-reasons.ts` | `import type { PlanRefusal, Refusal, ReplacementRefusal } from '../apply-document-change/apply-document-change'` | `import type { PlanRefusal, ReplacementRefusal } from '../apply-document-change/apply-document-change'` と `import type { Refusal } from '../edit-document/edit-document'` の 2 行 |
| 2 | `src/adapter/agent-api-endpoint/snapshot-source.ts` | `import type { PlanInput, SettingsLimits } from '../../use-case/apply-document-change/apply-document-change'` と `import type { searchJumpCommands } from '../../use-case/edit-document/edit-document'` | `import type { PlanInput } from '../../use-case/apply-document-change/apply-document-change'` と `import type { SettingsLimits, searchJumpCommands } from '../../use-case/edit-document/edit-document'` |
| 3 | `src/use-case/apply-document-change/apply-document-change.ts` | `export type { DocumentCommand, EditReport, Refusal, SettingsLimits } from '../edit-document/edit-document'`（4 行に割って書いてある） | 同じ出し直しから `Refusal` だけを除く |
| 4 | `src/adapter/input-command-translator/selection-input.ts` | `item-hit-area` からの import の `type Item`、`itemRefOf` と `pickableRefOf` の引数 `item: Item` | import を `type Hit` に替え、2 つの引数を `item: Hit['item']` にする |

- `Refusal` の出し直しは消す（3）—— 1 を当てた後、`ApplyDocumentChange` の扉から `Refusal` を読むファイルは `src/` にも `tests/` にも無い。
- `SettingsLimits` の出し直しは残す —— `PI-8` に足した `PlanInput` の欄 `settingsLimits` の型であり、`PlanInput` を組む読み手が同じ扉から型を読めるようにする。  
`ApplyDocumentChange` の扉から `SettingsLimits` を読む試験は 42 ファイルある（複数行の import も数えた。`src/` は 2 を当てる前の `snapshot-source.ts` の 1 ファイル）。  
検査 26b は `src/` だけを数えるので、試験の読みは外へ出る名に数えない。
- 数え方: `import … from '…apply-document-change/apply-document-change'` の `{ }` の中（改行を含む）に名がある `tests/` と `src/` の `.ts` を数えた。  
`SettingsLimits` 43（`tests/` 42・`src/` 1）、`Refusal` 1（`src/` 1、1 を当てると 0）。
- 当てたあと、基準線の 3 行（`ApplyDocumentChange | Refusal`・`ApplyDocumentChange | SettingsLimits`・`ItemHitArea | Item`）を消さないと、検査 26b が「基準線が払い済みの借りを持つ」で赤になる。  
基準線は Integrator が直すので、Implementer の PR の報告に「消す行」を添える。

### 5.2 確かめ（Designer が写しの木で当てて測った、2026-12-27）

本 CR の木（PR 277 の確かめの所見を当てた後）で 5.1 の 4 か所を当て、基準線から 114 行を消して測り、どちらも元へ戻した。

```
npm run typecheck                         -> 0 errors (tsc --noEmit && tsc -p tsconfig.entity.json --noEmit)
python tools/check_layer_rules.py         -> OK  src/ obeys table T-061 (LR-1 / LR-2 / LR-3 / LR-4 / LR-5) over all 1871 import specifier(s)
python .claude/skills/spec-graph-check/check-published-members.py
  -> NOTE 974 member(s) read from table T-064, 13 piece(s) not covered
  -> NOTE 901 name(s) cross a component folder in src/; 0 of them table T-064 does not name
python .claude/skills/spec-graph-check/check-comment-rules.py --file <4 files>  -> 0 0 0 0 for each
npx vitest run tests/unit/uf-39-40.test.ts <15 test files that name the 3 changed src files>
  -> Test Files 16 passed (16); Tests 443 passed (443)
```

5.1 を当てる前（本 CR の仕様だけ、基準線から 111 行を消したとき）は、表に無い名が 3 で緑になる。

---

## 6. 数（実測と予測）

| 何 | 前（`0686563a`） | 後（本 CR の仕様） | 後（5.1 のコードも） | 数え方 |
| --- | --- | --- | --- | --- |
| 表 T-064 が読むメンバ | 863 | 974 | 974 | 検査 26b の 1 行目の NOTE |
| 読み飛ばす片 | 15 | 13 | 13 | 同（`--skips`） |
| 部品の外へ出る名 | 904 | 904 | 901 | 検査 26b の 2 行目の NOTE |
| 表に無いのに外へ出る名 | 114 | 3 | 0 | 同 |
| 基準線の行 | 114 | 3 にする（Integrator） | 0 にする（Integrator） | `grep -v '^#' crossing-names-baseline.txt \| grep -c '|'` |

5.1 の 1 と 2 だけを当てた PR 279 の木では、外へ出る名は 902 である（BOSS-Coordinator の測り。3 と 4 を当てると 901）。  
予測（凍らせる）: 表・行・要求・図は 0 足す。表 T-064 のメンバは +111（散文の片 2 を名 4 に置き換えた分を含む）。

⚠️ 開いている PR（CR-921 の波 2a・2b・3a、CR-928 の S0〜S6 ほか）が `src/` の import を動かすと、外へ出る名の数と顔ぶれが変わる。  
取り込みの後に検査 26b を打てば、足りない名（新しく外へ出た名）は `PROBLEM … crosses out of its folder` で、要らなくなった名は基準線の `still holds` で名指される。  
新しく外へ出た名は、その PR が表 T-064 に足す（`JDG-3113`: 外へ出る名は表 T-064 が名指し、基準線を上げない）。  
表に足した名が外へ出なくなっても、検査 26b は赤にならない（前向きの歩きは「表の名が公開エントリから出るか」だけを見る）。

---

## 7. `DFC-2640`（表 T-064 の呼び方）は本 CR に入れない —— 1/4 の後に回す案

`DFC-2640` は、表 T-064 の名ごとに呼び方（関数なら引数の名と型・戻り値、型なら欄の名と意味）を仕様に書くことである。  
本 CR の後、呼び方を持たない名は 974 のうち約 970 である（`DFC-2640` の 2026-10-24 の数え方で呼び方を持つ名は 8）。

- 凍結（12/30 12:00）の前に入れない理由: 5.3 節は「いまのコードの形を正とするか別の形を正とするかを再検討してから書く」と定める。  
名ごとに再検討すると、1 名 3 分としても約 50 時間かかる。  
コードの形を写すだけなら道具で 1 日だが、写すかどうかがオーナーの判断である（下の問いの案）。
- 1/4 の後の分け方の案: 表 T-064 の行ごと（53 行）に CR を分ける（`DFC-2640` のトリアージ triage-72 の案のとおり）。  
最初の CR で、呼び方を `src/` の型から刷る道具の案を出す（表 T-107・表 T-108 と同じ形）。  
目安: 道具 1 日、行ごとの確かめ 3〜4 日（Designer 1 本と Reviewer 1 本）。

オーナーへの問いの案（GQA は作らない。出すかは BOSS-Coordinator が決める。PR 277 の確かめの後に普段の言葉へ書き直した）:

> ❓ 部品の外から呼べる名（974 個）について、「何を渡すと何が返るか」を仕様書に書き足す仕事を、いつ・どうやりますか。  
> 例: ファイルを開く `openDocumentFile` という名について、仕様書はいま名と「`semi-pure-mutable`」しか書いていません。「ファイルの置き場と開いた道（選ばせる面・落とす・開き直す・基準）を渡すと、開いたファイルの中身か、開けなかった理由が返る」という中身は、コードにだけ書いてあります。974 個のうち約 970 個がこの状態です。  
> a（推奨）: 凍結の前に、コードの書き方を道具で写して仕様書に載せる。道具を作って写すのに約 1 日（Implementer 1 本）、写した表を Reviewer が読むのに約半日かかります。凍結の前に、仕様書とコードが食い違ったら検査が見つける状態になります。写した中身が正しいかを名ごとに見直す仕事は、1/4 の後に表の行ごとに行います。12/29 の夜までに終わらなければ、凍結の前は入れません。  
> b: 全部を 1/4 の後に回し、名ごとに見直しながら手で書く。約 50 時間（974 個 × 1 個 3 分）かかります。凍結の前は今のままで、渡す物と返る物はコードにだけ書いてあります。  
> 推奨の理由: コードの書き方は型検査が毎回確かめています。写せば 1 日で仕様書が全部の名を持ち、後の見直しは食い違いを機械が指す所から始められます。

---

## 8. ほかの PR との関わり

- `CR-933`（PR 265、内側の名の対応表）: 名替えの表 `docs/review/cr-933-rename-map.tsv` は、本 CR が足した 111 の名のどれも替えない（2026-12-27、PR 265 の頭 `a17ab914` で照らした）。  
`CR-933` の名替え（`ScheduleLayout` の型を `LayoutInView` へ）は `published-entries.json` の既存のメンバを書き換え、本 CR は行の末尾に足すので、同じ行を 2 度書かない。  
取り込みで JSON の近い行がぶつかったときは、両方の変更を残して `npm run gen:entries` で刷り直す。
- `CR-934`（N6）: 本 CR は N6 の 3 件に触れない。
- CR-921 の波・CR-928 の S0〜S6: 6 節の ⚠️ のとおり、取り込みの後に検査 26b で差を読む。

---

## 9. 台帳の候補（Integrator が書く）

1. **基準線** `.claude/skills/spec-graph-check/crossing-names-baseline.txt`:  
本 CR を取り込むとき、`docs/review/cr-935-crossing-names.tsv` で決め方が `add` の 111 行の 8 列目の行を消す（残るのは `ApplyDocumentChange | Refusal`・`ApplyDocumentChange | SettingsLimits`・`ItemHitArea | Item` の 3 行）。  
5.1 のコードの PR を取り込むとき、当てた分の行を消す（1 と 2 で `ApplyDocumentChange` の 2 行、4 で `ItemHitArea | Item`）。  
消す行を出す命令: `awk -F'\t' 'NR>1 && $3=="add" {print $8}' docs/review/cr-935-crossing-names.tsv`。  
本 CR だけを取り込んで基準線を直さないと、検査 26b は `still holds … no longer true` を 111 行出して赤になる。
2. **defects.md の `DFC-2648`**: 5.1 のコードと基準線の 0 行が develop に入ったとき、`修正済み` にして fixed-defects.md へ移す。  
書いてほしい文: 「2026-12-27 `CR-935` が当てた。外へ出る名 114 のうち 111 を表 T-064 に足し、3 を内へ戻した（2 は持ち主の扉へ、`Item` は `Hit['item']` で読む）。基準線 `crossing-names-baseline.txt` は 0 行。数え方: `check-published-members.py` の 2 行目の NOTE が `0 of them table T-064 does not name`」。
3. **defects.md の `DFC-2640`**: 状態は変えない。書き足してほしい文: 「2026-12-27 `CR-935` が表 T-064 に 111 の名を足した（974 の名）。足した名も呼び方を持たない。1/4 の後に行ごとの CR で進める案と問いの案は `CR-935` の 7 節」。
4. **handoff.md**: 「N7（`CR-935`）の仕様は PR で出た。コードは 4 ファイルの型の import と書き方（`CR-935` の 5.1）」。
5. 検査 26b の SKILL.md の数（「Today it checks 97 members and skips 9 pieces」）は古い。直すかは Integrator の判断に任せる（本 CR は触らない）。

---

## 10. 確かめ（本 CR の Designer が走らせた、2026-12-27）

前（develop `0686563a`、仕様を直す前）:

```
bash .claude/skills/spec-graph-check/check.sh  -> FAILURES ABOVE -- red: 58   (CLAUDE.md 3.4: msedge is missing in the cloud)
check-published-members.py -> OK 863 published member(s) ... 15 piece(s) not covered
                              OK 904 name(s) cross a component folder in src/; 114 unlisted crossing(s) held ... (new 0)
```

### 10.1 後（本 CR の最初の頭 `8a2aaefe`。11 節で所見を当てる前）

```
bash .claude/skills/spec-graph-check/check.sh  -> FAILURES ABOVE -- red: 26b 58
  58  : msedge is missing in the cloud (CLAUDE.md 3.4), the same as before
  26b : 112 PROBLEM lines, every one "crossing-names-baseline.txt still holds <component> `<name>` ...
        no longer true" -- the 112 lines of 9 節 1; 0 other PROBLEM lines
        NOTE 975 member(s) read from table T-064, 13 piece(s) not covered
        NOTE 904 name(s) cross a component folder in src/; 2 of them table T-064 does not name
npm run gen:check                -> exit 0 (last line: OK docs/development-records/test-inventory.md is current)
npm run typecheck                -> 0 errors
npm test (before 1.3)            -> Test Files 1 failed | 926 passed (927); Tests 3 failed | 72299 passed | 52 expected fail | 24 skipped | 10 todo (72388)
npx vitest run tests/unit/uf-39-40.test.ts (after 1.3) -> Tests 77 passed (77)
npm run build                    -> built (dist/ put back; dist is the Integrator's)
check-cr-discipline.py           -> OK all 637 change request(s) from CR-175 on answer rules ①, ② and ⑧
check-changelog-versions.py      -> OK 632 revision row(s), 632 distinct version number(s)
impact.py T-064                  -> 9 requirements point at the table, 67 at depth 2, 10 other places (unchanged)
```

⚠️ 検査 26b の赤は、基準線を Integrator が直す（9 節の 1）まで残る。基準線の 112 行を消した写しの木では緑だった（当時の 5.2）。

---

## 11. PR 277 の確かめの所見を当てた（2026-12-27、BOSS-Coordinator の伝え）

| 所見 | 当てたこと |
| --- | --- |
| 中 1: 検査 91 が赤（0 節 ② が規則 07 の旧い番号を使った） | 旧い番号 2 つを、章と観点の名（R2 の「コンポーネント境界」、R1 の「曖昧性の排除」）に直した |
| 中 2: `PI-7` の `Item` の注が中身と合わない | `Item` を表から外し、`Hit['item']` で読んで内へ戻す形にした（0 節 ②、4 節、5.1 の 4）。`Hit` の注に、当たった対象の形が `ItemRef` と別であることを書いた |
| 中 3: 5.1 節の出し直しの理由が測りと合わない | 複数行の import も数え直した（`SettingsLimits` を読む試験 42 ファイル）。`SettingsLimits` の出し直しは `PlanInput` の欄の型として残し、`Refusal` の出し直しは読む物が無くなるので消す（5.1 の 3） |
| 低: 外へ出る名の数 | 5.2 節と 6 節を、当てた後の数（901）に直した |
| `DFC-2640` の問い | 7 節の問いの案を普段の言葉にし、時間と例を付けた |

確かめ（本 CR の頭、所見を当てた後）:

```
bash .claude/skills/spec-graph-check/check.sh  -> FAILURES ABOVE -- red: 26b 58
  58  : msedge is missing in the cloud (CLAUDE.md 3.4)
  26b : 111 PROBLEM lines, every one "crossing-names-baseline.txt still holds ... no longer true"; 0 other PROBLEM lines
check-old-review-numbers.py      -> OK check 91: no new old rule-07 item numbers
npm run gen:check                -> exit 0 after npm run gen:index
npx vitest run <23 test files that name T-064>  -> Test Files 23 passed (23); Tests 879 passed (879)
check-cr-discipline.py           -> OK all 637 change request(s) from CR-175 on answer rules ①, ② and ⑧
check-changelog-versions.py      -> OK 632 revision row(s), 632 distinct version number(s)
```
