# CR-950 —— タスクのプロパティパネルに AI Usage Note を足す

> 状態: 仕様・コード・試験を当てた（PR 313）。5 節と 6 節は、コードを書く前の指示の控えである。  
> —— 2026-12-30、develop `4f9d26c0` の写しを読んで作成。  
> 当てる裁定: 2026-12-30 のオーナーの答え。β に入れる。  
> 新しい ID: `CR-950`、`AT-244`、`PR-58`、`P-24`、`IMPS-2195`〜`IMPS-2199`、`SCN-360`〜`SCN-371`。  
> 残る問い: 無い。`PR-58` は、オーナーの答えのとおり備考（`PR-2`）のすぐ下に置いた。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-8`・`GL-010`（AI との連携）—— 人と AI エージェントが、タスクごとに AI の使用量と料金を書いて残せる。
- β に入れる理由は「GRS は AI のトークンの管理にも使える」と言えるようになるからである。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の R1b（文の決まり・食い違い）、R2 の OKPN・OMPV、NDD、`docs/development-rules/10-versions.md` の 1 節・2 節を当てた。

- `FR-006` は、表 T-016 の読み取り専用でない項目を編集できるようにすることを既に求めている。`FR-006` の実装仕様を足す。要求の UID は増やさない。
- `Task.notes` は MSPDI と交換する備考である。AI Usage Note は `scheduleData.tasks[].grs.aiUsageNote` に持つ。
- 2026-12-30 のオーナーの答えで `aiUsageNote` に決まった。GRS JSON の名の規則の優先 9 で、許す略に Ai を足す。語の頭に来たときは `ai` と書く。
- 画面の語は日本語も英語も「AI Usage Note」にする。
- 料金、トークン数、使用量の割合、見積もり、実績を別々のキーに分けない。担当ごとの単価から求める将来の「費用」とは別に扱う。
- `DU-1` は実績を複製しない。AI Usage Note は見積もりと実績を分けて読めないので、実績を二重に残さないために欄ごと複製から除く。
- `MG-8` で保つ値を足す。`MG-8a` ではインポート元にキーが無い場合も明記する。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 — 字の数は JSON Schema の `minLength`・`maxLength` と同じく Unicode の符号位置で数える。改行も数える。空の文字列か、空白と改行だけの文字列をプロパティパネルで確定すればキーを消す。ほかの文では、前後の空白を取り除かない。
- 決定 2 — `editTask` で消すときは `clear` を使う。`set` で空の文字列を渡したときは、列の下限を外れるので命令を断る。`set` で空白と改行だけの文字列を渡したときは、字数に収まれば渡された文をそのまま書く。
- 決定 3 — `GRS JSON` の変更の台帳は `Task` の `grs` を `converted` として 1 行足す。読む規則は 表 T-738 の `IMPS-2199` に置く。理由は 2.1 節に書いた。
- 決定 4 — `Agent API` の改訂の台帳は、取次が古い向きとページが古い向きの両方で `recommendUpdate` とする。
- 決定 5 — 表 T-102 のプロパティの名に、写しで空いている `P-24` を使う。用語集の新しい語に、裁定番号が決まる前の `checkedBasis` を書かない。

---

## 1. 対応（仕様の文）

| 所 | 変えたこと |
| --- | --- |
| `docs/spec/_source/erd.json` | `Task.grs` の `columns` に `AT-244` を足す |
| `docs/spec/_source/property-items.json` | 表 T-016 に `PR-58` を足す。並びは表の順だけで決める |
| `docs/spec/_source/display-words.json` | `PR-58` の日本語と英語を足す |
| `docs/spec/_source/glossary.json` | `aiUsageNote`・`taskAiUsageNoteField` を足し、`descriptiveNames` の日英の略の一覧に Ai を足す |
| `docs/spec/_source/glossary-tables.json` | 表 T-102 に `P-24` を足す |
| `docs/spec/_source/document-commands.json` | `CM-105` の `set`・`clear`・日英の説明・根拠を直す |
| `docs/spec/_source/grs-json-changes.json` | `2.1.0` の行を末尾に足す |
| `docs/spec/_source/agent-api-members.json` | `version` を `4.2.0` にする |
| `docs/spec/_source/agent-api-revisions.json` | `4.2.0` の行を末尾に足す |
| `docs/spec/_source/image-to-grs-json-prompt.ja.md`・`.en.md` | AI の使用量と料金を画像から推測して書かないようにする |
| `docs/spec/spec-ch4-03.md` | 表 T-381 に `IMPS-2195`〜`IMPS-2198` を足す |
| `docs/spec/spec-ch4-04.md` | 表 T-223 の `DU-1` の複製から除く |
| `docs/spec/spec-ch4-10.md` | `IMPS-1860` の検索する語の対象から除く |
| `docs/spec/spec-ch4-13.md` | 表 T-032 の `MG-8`・`MG-8a`・`MG-12` を直す |
| `docs/spec/spec-ch6-7.md` | 表 T-738 に `IMPS-2199` を足す |
| `docs/spec/08-10-test.md` | `SCN-360`〜`SCN-371` を足す |

### 1.1 数の見込み

| 数 | 増える数 |
| --- | --- |
| 要求（uid） | 0 |
| 表 | 0 |
| 表の行 | 8（`AT-` 1・`PR-` 1・`P-` 1・`IMPS-` 5） |
| 場面 | 12 |
| 画面の言葉 | 1 |
| 用語 | 2 |
| 設定値・命令・`Agent API` のメンバー | 0 |

---

## 2. 影響（develop `4f9d26c0` を読んで確かめた所）

- 画面の選択と編集は `FR-006`、画面の語は `FR-038` が持つ。項目の順は `IMPS-20`・`IMPS-26`、複数行の幅と折り返しは `IMPS-55`〜`IMPS-59` に従う。
- 文書の読み書きは `FR-023`・`FR-024`、形式の版と旧版の読み方は `FR-073`、命令の受け付けは `FR-064` に関わる。
- 複製は `FR-033`、合流は `FR-056`、検索は `FR-151` に関わる。
- 画像から文書を作らせるプロンプトは `FR-068` に関わる。
- タスクの説明（表 T-348）、表の窓、検索と絞り込み、差分確認の表示項目は増やさない。
- `impact.py` の結果（仕様を直した後に測った）: `AT-244` は `FR-006`・`FR-033`・`FR-056`・`FR-151` の 4 件が指す。`PR-58` は `FR-006` の 1 件が指す。
- `impact.py` は `IMPS-` の行を索引に持たず、`IMPS-2195`〜`IMPS-2199` の影響を出せない（前からある `IMPS-2`・`IMPS-1860` も同じ）。
- `induced.py` の結果: 14 個の種の間に辺が 21 本、環が 3 つある。環は `FR-056`・`MG-12`・`MG-8a`、`CM-105`・`FR-006`、`DU-1`・`FR-033` で、どの環も本 CR の中で一緒に書いた。
- 仕様を直す前の影響は測っていない。

### 2.1 変更の台帳と旧版の読み方

- `docs/development-rules/manuscript-schemas/grs-json-changes.schema.json` は `added` に `default` を求める。表 T-738 の `IMPS-1389` は `added` の行の既定値で補って読むことを求める。`AT-244` は既定値を持たない。空の文字列は `minLength`、`null` は `type` に外れる。
- 同じ原稿スキーマは `column` を英字で始まる英数字の名に限る。`grs.aiUsageNote` は書けない。`.claude/skills/spec-graph-check/check-grs-json-ledger.py` の `columns_now` は、実体の直下の列を集め、入れ子の列を集めない。`added` の `Task` の `aiUsageNote` は `column_problems` に外れる。
- 台帳は変更前の名を書く。変更前からある `Task` の `grs` の中に任意のキーを 1 つ足すので、`Task` の `grs` を `converted` とし、読む規則を `IMPS-2199` とする。`default` は書かない。`S-541` は `1.0.0` である。
- `docs/spec/_source/erd_json_to_schema.py` の `change_ledger` は台帳の行をそのまま `x-grsChanges` に渡す。`tools/generate_startup_template.py` の `ledger_version` は最後の行の `grsJsonVersion` を読む。
- `src/adapter/document-codec/json-codec.ts` の `versionReading` は同じメジャーの古いマイナーを読める。`withOwnRootKeys` は文書の根の版を読み手の版にする。読み込みで `Task.grs` の任意のキーを補う処理は要らない。`x-grsChanges` の `rule` を名前で呼び出す処理も要らない。
- `GRS JSON` は `2.0.0` から `2.1.0` へ、`Agent API` は `4.1.0` から `4.2.0` へ上げる（規則 10）。接続を断る下限は両方向とも `4.0.0`、更新を勧める下限は両方向とも `4.2.0` になる。

---

## 3. 変えない範囲

- 備考の値と交換先。`Task.notes` に AI Usage Note を混ぜない。
- 進捗の列と規則、MSPDI の読み書きと拡張領域。AI Usage Note を MSPDI に書かない。
- 担当ごとの単価から求める将来の「費用」。
- AI の使用量と料金を読み取る処理、計算、合計、換算を足さない。
- タスクのツールチップ、表の窓、検索、絞り込み、差分確認に表示項目を足さない。
- `createTask`、`Agent API` のメンバーの数、文書の命令の数、文書設定。
- 今回は生成物、開発記録、配布物、計画を直さない。

---

## 5. Implementer が直す所

1. `src/adapter/screen-renderer/properties-panel.ts` — `PR-58` の持ち主を `task` とし、`MULTILINE_COLUMNS` に `grs.aiUsageNote` を足す。表 T-016 の並びを使う。行の位置をコードに書かない。`src/adapter/screen-renderer/task-fields.ts` の `textOfTaskColumn` から `panelValueOf` を通して入れ子の値が読めることを確かめる。
2. `src/adapter/input-command-translator/field-commit.ts` — `commandFromTaskColumn` で `grs.aiUsageNote` の確定を `editTask` の `set.grs.aiUsageNote` と `clear` の `/grs/aiUsageNote` に分ける。直下の列を扱う `taskEditOf` に点を含む列名をそのまま渡さない。改行と空白を保つ。
3. `src/use-case/edit-document/edit-task.ts` — `editTaskFields` で書いた後の `grs.aiUsageNote` が、キーがあるときだけ `AT-244` の字数に収まることを確かめる。`edit-change-log.ts` の字数の数え方も見る。`tools/generate_document_commands.py` の `SHAPE_NOT_JUDGED` は命令の形の検査から `minLength`・`maxLength` を外している。画面と `Agent API` の両方で範囲を外れた書き込みを断る。`EDIT_TASK_GROUPS` は `/grs` を既に持つ。
4. `src/use-case/edit-document/task-paste.ts` — `copiedTask` で `importOrigin` と一緒に `aiUsageNote` を除く。`src/use-case/edit-document/edit-task-group.ts` の `copiedTasksOf` も `copiedTask` を使う。タスクグループ側に同じ処理をもう 1 つ書かない。
5. `src/use-case/import-document/merged-objects.ts` — `mergedGrsOf` の MSPDI で対応するタスクを上書きする道で、今の文書の `grs.aiUsageNote` を保つ。キーが無ければ足さない。`grsJson` の道はインポート元の `task.grs` を使うので、キーの無い場合も試験で確かめる。MSPDI の読み書きのコードは直さない。
6. `.claude/skills/spec-graph-check/check-language-dictionary.py` — 検査 23 の `EXEMPT` のうち、`erd.json` の `/entities[]/columns[]/columns[]/type` を 15 から 16、`property-items.json` の `/items[]/inputKinds[]` を 51 から 52 にする。`CR-950` の列の型と複数行の分類が 1 つずつ増えた理由を添える。文章の例外は増やさない。
7. 生成 — `npm run gen` と `npm run gen:check` を回す。文書の型、命令の型と許すキー、文書と命令のスキーマ、表、画面の語、プロパティ項目、画像用プロンプト、テンプレート、ページと取次の版を確かめる。生成部分は手で直さない。
8. 版の試験 — `tests/contract/dfc-2950-fr-073-a-shape-change-raises-the-format-version.contract.test.ts` に `2.1.0` の版と指紋の対、`tests/contract/cr-822-a-call-shape-change-raises-the-agent-api-version.contract.test.ts` に `4.2.0` の版と指紋の対を足す。指紋は生成後に測る。`tests/contract/cr-765-t-107-the-printed-call-shapes.contract.test.ts`・`cr-765-the-agent-api-type-and-the-relayed-params.contract.test.ts`・`cr-882-a-page-without-a-relay-key-connects-to-grs-relay-afterwards.contract.test.ts`・`cr-919-the-ai-reads-the-names-the-manuscript-gives.contract.test.ts` の今の版を指す期待値を直す。`tests/contract/relay-page-versions.ts` と改訂台帳の試験で両方向の下限を確かめる。
9. `GRS CLI`・GRS Relay — `editTask` の同じ命令を渡して、読み返した値と消した結果を確かめる。画像のプロンプトは日英とも生成後の文で確かめる。

⚠️ 仕様とコードをそろえて合流する。画面の列の持ち主、入れ子の確定、字数の検査、複製と上書きがそろう前に新しい欄を公開しない。

---

## 6. 試験（Gherkin は `docs/spec/08-10-test.md`）

| 場面 | 見ること |
| --- | --- |
| `SCN-360` | タスクで見積もりと実績を複数行で書き、保存して開き直す |
| `SCN-361` | マイルストーンで言語を切り替え、空にして確定する |
| `SCN-362` | 1 字・1024 字を受け取り、1025 字を断る |
| `SCN-363` | ツールチップ・表の窓・検索・絞り込み・差分確認に出ない |
| `SCN-364` | `editTask` で書き、ほかの列だけを直し、消す |
| `SCN-365` | 空の文字列・長すぎる文字列・型の違う値・同じキーの指定の重なりを断る |
| `SCN-366` | タスクとタスクグループの複製で写さない |
| `SCN-367` | MSPDI に書かず、備考は従来どおり書く |
| `SCN-368` | MSPDI の上書きで今の文書の値を保つ |
| `SCN-369` | GRS JSON の上書きでインポート元の値とキーの有無を採る |
| `SCN-370` | `2.0.0` の文書にキーを補わずに読み、`2.1.0` で保存する |
| `SCN-371` | 画像用のプロンプトの日英に、推測せずキーを省く指示がある |

次の回に書く試験と、合わせて走らせる試験。

- `tests/use-case/uc-003-edit-task-attributes.test.ts` と `tests/contract/dfc-130-pr-1-pr-2-reach-the-document.test.ts` を手掛かりに、画面から文書に届く道、言語、改行、空、取り消しとやり直しを確かめる。並びは表 T-016 の原稿から対象を絞って比べる。固定の前後の行を期待値に書かない。
- `tests/unit/` に、字数、複製、上書き、キーの有無の試験を足す。補助平面の文字を含む 1024 字も受け取れることを確かめる。
- `tests/contract/` に、文書と命令のスキーマ、旧版、`readSchema`、`applyCommands`、`readDocument`、画像用のプロンプトの試験を足す。`set` と `clear` が同じキーを名指したときと、失敗したバッチが文書を変えないことも確かめる。
- `tests/system/` に、画面からの編集、複製、保存と開き直し、合流、表示しない所の試験を足す。`CM-8`・`CM-28`、貼り付け、`Ctrl` ドラッグで複製した結果を比べる。
- 版の試験は 5 節の 8。検査 23・76・83、型検査、生成のずれ、既存のプロパティパネルと交換の試験も確かめる。

---

## 7. 外に出る文

画面の語は日本語と英語で「AI Usage Note」。書き方の例は `AT-244` の `schemaNote.en` と `CM-105` の `carries.en` に置く。

> Estimate: 5% of the weekly limit. Actual: 7% of the weekly limit, 340,000 tokens, USD 1.20.

GRS は例の文の形を求めない。

---

## 8. 原稿を確かめた範囲

- 読み取り専用の写しで、変更する原稿の位置と置き換える行の一致を調べた。
- 原稿案をメモリー上で組み立て、原稿の JSON Schema、用語集と用語表の点検、表 T-016 の印字、文書と命令のスキーマの生成、検査 76 の `ledger_problems`、`generate_agent_api.py` の `lower_bounds` を確かめた。
- 検査 23 の対象の文字列を数え、増える 2 か所を 5 節の 6 に書いた。
- ファイルへの書き込み、生成物の更新、`check.sh` 全体、型検査、ビルド、製品の試験は行っていない。
