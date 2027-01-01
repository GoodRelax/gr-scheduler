# CR-985 —— 検索ウィンドウも、診断結果と進捗ステータスを別の列で示す

> 状態　仕様だけを直した。コードは、`CR-980` のコードが入った後に別の席が直す。画面の言葉と保存の形の原稿（5 節）は、コードと同じ PR に入れる。
>
> 根拠　持ち主の答え（2027-01-01、BGQA166 の問 4）: 「β版に間に合えばb  間に合わなければ、一旦a  あとでb.」。b は「検索ウィンドウも 2 列に分ける」である。
>
> 土台　PR 368 の枝の `d02da3a6b`（`CR-980` の仕様）。
>
> 絵　`studies/91-cr985-search-window-columns/` の `CR-985-columns-ja.png` と `CR-985-columns-en.png`。同じフォルダの台本が、`dist/index.html` の検索ウィンドウの行を書き換えて撮った。製品のコードの絵ではない。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-009` —— 閲覧者は、検索ウィンドウの表だけで、ボトルネックが進行中か中断中かを読める。
- `GL-006` —— 作成者は、2 つの窓の同じ見出しの列に、同じ値を読める。

### ② レビュー観点のどの条項を当て、何が出たか

- NDD の OKPN（1 つの名前に 1 種類の値）—— 保存の列の名 `progressStatus` は、検索ウィンドウでだけ、進捗ステータスのほかに遅れと診断の状態も持っていた。2 列に分けると、`progressStatus` はどの窓でも 5 つの進捗ステータスだけを持つ。
- NDD の OMPV（1 つの値に 1 つの意味）—— 保存の値 `delay` は、列 `progressStatus` の中で「進捗の 1 つ」と「遅れの印」の 2 つの意味を載せていた。直した後の `delay` は、列 `diagnosisStatus` の「遅れ」だけを表す。診断結果の空は「どの診断結果にも当たらない」だけを表す。診断を出していない間も空は同じ字になるので、診断を出しているかは `IC-107` の見た目で読む。
- R1b（食い違い）—— `TL-8`（タスクの説明の状態の語）は `SQ-5` の判定順を借りていた。`SQ-5` が進捗だけになると `TL-8` の語が変わってしまうので、`TL-8` に判定の順を直に書いた。タスクの説明に出る語は変わらない。
- R1a（要求の完全さ）—— 左に固定する列が窓より広いときの決まりが、検索ウィンドウには無かった（決定 5）。
- R2 の互換性 —— 1 列の時に保存したフィルターを値ごとに分けるだけでは、「遅れだけを見る」フィルターが全部の行を隠す。`IMPS-2390` の ② で防いだ。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— 診断結果の列（`SQ-15`）は、遅延診断レポートの `DT-1` と同じ 7 つの値を出す。今の検索ウィンドウは `Task Group Lanes` に描いた印に従うので、疑義・記載漏れ・遅延確定を出さず、予定の開始が基準日より後のタスクの診断も出さない。描いた印に合わせたままだと、2 つの窓の同じ見出しの列に違う値が出て、持ち主が b を選んだ訳に合わない。
- 決定 2 —— 診断を出していない間も列を置き、遅れだけを出す。ほかの行は空にする。
- 決定 3 —— 遅れは診断結果の列だけに出す。進捗ステータスの列は 5 つの進捗ステータスだけを出す。
- 決定 4 —— 列の順は、表示・診断結果・進捗ステータス・予実期間比・タスク種別・タスク。レポートの左の 6 列と同じである。
- 決定 5 —— 左の 6 列を固定する。残りの幅が担当名の列の既定の幅（`S-467`、190px）より狭い間は、固定を外す。レポートの `RW-10` と同じ形である。コメントボックスの表は変えない。
- 決定 6 —— 診断結果の列の幅は、設定値を持たせず、7 つの値の語で測る。窓を開いたまま診断を始めても、語が切れない。
- 決定 7 —— 切れた文字の全文を、レポートと同じツールチップで出す（`SV-19`）。コメントボックスの表にも当てる。
- 決定 8 —— 1 列の時の並べ替えは、進捗ステータスの列に残す。`2.0.0` のファイルでは、1 列の時の並べ替えと 2 列の並べ替えが同じ字になり、見分けられない。並べ替えは行を隠さないので、失う行は無い。
- 決定 9 —— `readSearchRows` の行に `diagnosisStatus` を足さない。診断の値を AI へ渡す道は `readDelayDiagnosis` の 1 つのままにする（`FR-134`）。問いの 2 つ目に出した。

### 扱わないこと

- 遅延診断レポートの窓。`CR-980` が持つ。
- 用語集の `searchWindowStatusColumn` の名。外に出ない名であり、持ち主が `BGQA9` で見出しを決めた項目なので、`CR-980` の改名とそろえるかは別に決める。
- 担当リストの窓。状態の列の意味が違う。

---

## 1. 対応

| 何を | 変えた所 |
| --- | --- |
| 2 列に分ける | 表 T-331 の `SQ-15`（新しい行）・`SQ-5`、`IMPS-622`、表 T-774 の前書き |
| 固定・並べ替え・幅・全文 | `SV-6`・`SV-8`・`SV-18`・`SV-19`（新しい行） |
| 前の形のファイル | `IMPS-2390`（新しい行）、`IMPS-2291`。変換の仕様の `JCR-39` は 5 節の原稿に入れた |
| タスクの説明の語を変えない | `TL-8` |

ほかに直した所: `_source/published-entries.json` の説明 4 つ、`_source/settings.json` の `S-470` の説明、`_source/glossary.json` の `searchWindowDiagnosisColumn`（新しい項目）、`08-10-test.md` の `SCN-820`〜`SCN-832`。

### 1.1 測った数（2027-01-01、develop の `dist/index.html`、Chromium、書体は IPAGothic、字の段は 9px）

| 言語 | 診断結果 | 進捗ステータス（今） | 進捗ステータス（直した後） | 左の固定の和（今、5 列） | 左の固定の和（直した後、6 列） |
| --- | --- | --- | --- | --- | --- |
| ja | 107 | 107 | 98 | 535 | 633 |
| en | 116 | 134 | 134 | 629 | 745 |

幅 1280px の画面の既定の窓は 640px なので、直した後は、既定の窓で固定を外す。Windows の書体では測っていない。

### 1.2 数の見込み

要求 0、表 0、図 0、表の行 3（`SQ-15`・`SV-19`・`IMPS-2390`。検査の `rows` は `IMPS` の行を数えないので 2 増える: 4037 → 4039）、場面 13。命令 0。`Agent API` の道具 0。この PR は `src/` を変えない。

### 1.3 新しい ID が空いていること（2027-01-01、`d02da3a6b`、開いている PR 362・366・372・373）

- `SQ-15`・`SV-19` —— 今の最大は `SQ-14`・`SV-18`。
- `IMPS-2390` —— 今の最大は `IMPS-2374`。PR 366 は `IMPS-2383` まで使う。
- `SCN-820`〜`SCN-832` —— 統括の席が `SCN-820` からと指定した。PR 372 は `SCN-819` まで使う。

## 2. 影響（`impact.py`・`induced.py`、2027-01-01）

- `impact.py` —— `SQ-5` は要求 3 件・11 箇所、`SV-6` は 4 件・6 箇所、`SV-8` は 4 件・20 箇所。
- `induced.py`（20 対象）—— 閉路は 1 つ、13 対象（`DT-1`・`DT-11`・`FR-133`・`FR-134`・`FR-151`・`RW-10`・`RW-21`・`SQ-10`・`SQ-5`・`SV-17`・`SV-18`・`SV-6`・`SV-8`）。同じ回で書いた。
- GRS JSON —— 新しい名は無い。`searchWindow` の列の名が受け取る値に、レポートが前から使う `diagnosisStatus` を足す。形を広げるので、持ち主の答えを待つ（9 節）。

### 2.1 保存済みのファイル

| ファイル | 扱い |
| --- | --- |
| α 版、先行 β 版、`1.x`（公開中の `docs/grs-beta.html` は `1.1.0` を書く） | 変換のページを必ず通る。1 列の時の形だと分かっているので、フィルターを漏れなく分ける |
| `2.0.0`（main に出していない develop の版） | 診断結果の 4 つの値を 1 つでも持つフィルターは、`GRS` が開くときに分ける |
| `2.0.0` で、進捗ステータスの値だけを外したフィルター | 2 列の形と見分けられない。⚠️ 診断を出さずに「遅れだけ」を見ていたファイルは、開くと一覧が空になる。見出しは緑になり、`IC-153` で戻る。当たるのは develop の版で保存したファイルだけである |

フィルターを 2 つの列に分けると、進捗ステータスの一部だけを外していたとき（例: 未着手だけ）、診断結果を持つ同じ進捗の行も一覧から消える。1 列の時は、遅れた未着手の行は「遅れ」として残っていた。2 列のフィルターは「両方を満たす行」だけを残すので、同じ一覧は作れない。

### 2.2 Agent API・MCP・GRS Relay

- `readSearchRows` —— 列の一覧に `diagnosisStatus` が 1 つ増える。行の形は変わらない。人の画面のフィルターと並べ替えに従うとき、`GRS` は診断結果の列を、診断を出していないときの値（遅れか空）で判じる。画面が診断を出している間に行がずれることは、前からの動きである。
- `editTableWindow` —— 検索の表で `diagnosisStatus` を受け付けるようになる。命令のスキーマは原稿から作る。
- `readTasks`・`showOnlyTasks`・`readDelayDiagnosis` —— 変わらない。
- GRS Relay・GoodRelax Scheduler Command Line Interface —— 道具も引数も増えない。説明の文とスキーマが変わるので、コードの PR の後に組み直す。

### 2.3 この PR で赤のままになる検査（コードの PR で緑に戻る）

土台の赤は 5-10・27・58・97 である（土台の枝で走らせて確かめた）。この PR の後も同じ 4 つだけが赤で、増えた中身は次の 2 つである。

- 検査 27 の `words` —— 辞書に `SQ-15` の語が無い。辞書の原稿は `src/` の生成物になるので、コードと同じ PR に入れる（規則 02 の 3.5）。
- 検査 97 の `below-unbuilt` —— 401 から 404 に増える。足した 3 行にコードが無い。基準線は上げない。

## 3. 名の対応（NDD）

| 所 | 今 | 直した後 | 根拠 |
| --- | --- | --- | --- |
| 検索ウィンドウの列 `SQ-15` | （無い） | 診断結果 / Diagnosis | 持ち主が `CR-980` で承認した `DT-1` の見出しと同じ語 |
| 検索ウィンドウの列 `SQ-5` | 進捗ステータス / Progress Status | 変えない | `DT-11` と同じ語 |
| 保存の列の名（`searchWindow`） | `progressStatus` | `diagnosisStatus` と `progressStatus` | レポートの窓と同じ名 |
| 用語集の中の名 | （無い） | `searchWindowDiagnosisColumn` | 外に出ない名 |

## 4. 場面と試験

| 場面 | 要る試験 |
| --- | --- |
| `SCN-820`〜`SCN-824` | contract: 7 つの診断結果と空、5 つの進捗、並べ替えの向き（ja と en） |
| `SCN-825`〜`SCN-828` | contract: 見え方を持つ 2.0.0 の GRS JSON を開き、フィルター・並べ替え・未保存・書いた値を見る |
| `SCN-829` | contract: 変換のページの 1.x から 2.0.0 |
| `SCN-830`〜`SCN-832` | system: 境目の前後の固定、ツールチップ、`Tab` |

## 5. コードの席に渡す原稿（この PR には入れていない）

`studies/91-cr985-search-window-columns/code-seat-manuscripts.patch`。`CR-980` の `code-seat-manuscripts.patch` の後に `git apply` で当てる。写しの木で 2 つを順に当て、設定値・スキーマ・Agent API の生成器が通ることを確かめた。

1. `_source/display-words.json` の `searchColumns` —— `SQ-5` の前に `SQ-15`（診断結果 / Diagnosis）を足す。
2. `_source/settings.json` の `S-635` —— `columnFilters` と `columnSort` の `column` の `enum` に `"diagnosisStatus"` を足す（2 箇所）。
3. 同じファイルの `hiddenValues` の `schemaNote` —— `progressStatus` の値を 5 つだけにし、検索ウィンドウで診断を出していない間の診断結果の値を 1 文足す。外に出る説明なので、確かめの席が見る。
4. `_source/agent-api-members.json` の `readSearchRows` の説明。外に出る説明なので、確かめの席が見る。
5. `tools/grs-json-converter/spec/grs-json-converter-spec-ja.md` の `JCR-39`。`tools/grs-json-converter` は GRS Relay の版の入力なので、この PR に入れると検査 85 が赤になる。版は統合役が上げるので、変換のコードと同じ PR に入れる。

### 5.1 コードの所

- `src/entity/document-model/schedule/delay-diagnosis-report-table.ts` —— `Task` ごとの診断結果を決める今の関数を公開し、検索の行からも呼ぶ。写しを作らない。
- `src/entity/document-model/schedule/schedule-search.ts` —— 検索の行に診断結果を持たせる。
- `src/adapter/screen-renderer/search-table-filters.ts` —— 列、2 つの並べ替えの順、保存の名の対応。
- `src/adapter/screen-renderer/search-window.ts` —— セル、印、幅を測る語、固定。`taskStateWordOf` は描いた印を読むまま残す（`TL-8`）。
- `src/adapter/screen-renderer/table-window.ts` —— `COLUMNS_OF_TABLE.searchWindow` と、`IMPS-2390` の分け方。分け方は、知らない列を捨てる `tableViewsOnTheirColumns` より先に当てる。
- `src/framework/single-html-shell/tool-windows-hold.ts` —— 検索ウィンドウへ、印の表だけでなく診断の結果を渡す。
- `src/framework/dom-screen-surface/table-window-grid-drawing.ts`・`search-window-drawing.ts`・`tooltips-drawing.ts` —— `CR-980` が作る 2 つの印の列・固定を外す判定・セルのツールチップを、検索ウィンドウにも使う。
- `src/adapter/agent-api-endpoint/search-answer.ts` —— 列の一覧だけが増える。
- `tools/grs-json-converter/semver-1-to-2.mjs` —— `IMPS-2291` の分け方。

## 6. 統合役に書いてほしい台帳の文

- `changelog.md` —— 検索ウィンドウのタスクの表に「診断結果」の列（`SQ-15`）を足し、「進捗ステータス」の列（`SQ-5`）を 5 つの進捗ステータスだけにした。1 列の時に保存したフィルターを、開くときと変換のページで 2 つの列に分ける（`IMPS-2390`・`IMPS-2291`）。狭い窓では横の固定を外し（`SV-6`）、切れた文字の全文をツールチップで出す（`SV-19`）。場面は `SCN-820`〜`SCN-832`（`CR-985`）。
- `rulings.md` —— BGQA166 の問 4 の持ち主の答え（上の根拠）。

## 7. 仕様だけを当てたときに落ちる試験

2027-01-01 に試験の全体を走らせた: `Test Files 21 failed | 1005 passed (1026)`、`Tests 87 failed | 89554 passed | 28 expected fail | 27 skipped | 10 todo (89706)`。

87 件のうち 1 件（`cr-793`、`TL-8` の文の引用）は、動きが変わらないので、この PR で引用を直して緑にした（`58 passed`）。残る 86 件のうち 25 件は `CR-980` の仕様だけで前から落ちる。61 件が、この CR で増えた分である。

| ファイル | 件数 | うち `CR-980` から |
| --- | --- | --- |
| `tests/contract/cr-571-search-panel-view` | 13 | 0 |
| `tests/contract/cr-571-search-rows` | 1 | 0 |
| `tests/contract/cr-571-search-table-filters` | 1 | 0 |
| `tests/contract/cr-660-the-two-tables-lead-with-status-and-filter-like-excel` | 11 | 4 |
| `tests/contract/cr-670-the-report-joins-dates-with-a-dash-and-speaks-reasons-in-words` | 10 | 10 |
| `tests/contract/cr-721-sv-18-rw-9-the-measured-widths-and-their-floor` | 1 | 0 |
| `tests/contract/cr-721-sv-7-sq-10-the-filtered-mark-and-the-visibility-column` | 1 | 0 |
| `tests/contract/cr-760-b-the-status-column-follows-the-marker` | 2 | 0 |
| `tests/contract/cr-760-c-the-task-type-column-in-four-tables` | 2 | 1 |
| `tests/contract/cr-761-sv-7-the-value-list-follows-the-sort-and-keeps-unchecked-values` | 1 | 0 |
| `tests/contract/cr-768-the-hand-copies-are-generated-and-drift-is-caught` | 1 | 1 |
| `tests/contract/cr-796-s4-the-ai-reads-in-small-pieces` | 1 | 0 |
| `tests/contract/cr-796-s4b-the-ai-reads-the-report-and-the-resource-list` | 1 | 1 |
| `tests/contract/cr-856-c-the-report-shows-the-estimated-finish` | 2 | 2 |
| `tests/contract/cr-919-the-ai-reads-the-names-the-manuscript-gives` | 1 | 1 |
| `tests/contract/dfc-1361-the-search-table-header-stays-on-top` | 4 | 0 |
| `tests/contract/dfc-1362-search-column-filter` | 27 | 0 |
| `tests/contract/t-735-the-word-manuscript-and-its-generator` | 1 | 1 |
| `tests/unit/cr-648-the-delay-diagnostics-report-window-fixes` | 4 | 4 |
| `tests/unit/cr-655-nd-5-tl-10-sq-5-sv-8-the-four-digit-year-and-the-bottleneck-state` | 1 | 0 |

- 列の数と並びを比べる試験は、コードと 5 節の原稿を直すと緑に戻る。
- 1 列の時の動きを見る試験は、コードの席が新しい仕様に合わせて書き直す: `cr-760-b`（`SQ-5` が描いた印に従う）、`cr-760-clauses`、`cr-571` の 3 本、`cr-660`、`cr-655`、`cr-721` の 2 本、`cr-761`、`dfc-1361`、`dfc-1362`。
- 出荷ビルドで走る試験は走らせていない。中身から見て 4 本が当たる: `tests/system/t-425-the-diagnosis-marks-a-folded-ancestor-and-the-search-reads-the-drawn-mark`（`IMPS-622`）、`tests/system/cr-660-the-two-table-windows-on-the-shipped-build`、`tests/system/cr-721-sv-18-the-default-widths-are-measured-once-and-a-drag-stops-at-the-floor`、`tests/system/press/press-c2-search-window`。

## 9. 記録

- 調べと下書きは Claude が直に行った —— クラウドの席に Codex の道具が無い。
- ❓ 持ち主への問い 2 つ（`searchWindow` の列の名に `diagnosisStatus` を足すことと前のフィルターの移し方、`readSearchRows` の行）。文は共有フォルダの `b-bgqa168/q-search-columns.md` にある。仕様は推奨の案で書いた。
