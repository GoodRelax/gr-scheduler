# CR-955 —— 古いファイルを 2.0.0 へ変換するとき、足りない実績の日付を補う

> 状態: 仕様だけを当てた。コードは、`CR-949` のコードと同じ束で書く（5 節）。  
> —— 2026-12-31 JST、Projects の Designer のスレッド。枝: `claude/project-thread-ier6jm`。PR 315（`CR-949`）の頭 `37e3329a` から切った。PR 315 の後に develop へ入れる。  
> 当てる裁定: BGQA135 の問 4-14-5（MSPDI の読み込みで、足りない実績をどう補うか）、BGQA98 の問 1（終わりだけのタスクの開始日）、BGQA137 の問 1 の b（`GRS` は 1.x の名を読み替えず、変換のページへ案内する）、`JDG-4335`（新しい版への変換だけを行う）。  
> 新しい ID: `CR-955`、`IMPS-2290`・`IMPS-2291`、`SCN-460`〜`SCN-471`、変換の仕様の `JCR-36`〜`JCR-40`。2026-12-30 に、develop `4f9d26c0` と開いている PR 13 本（298・304・306・309・310・311・313・314・316〜320）の頭の `docs`・`change-request` で 0 件だった（そのときの最大は `IMPS-2277`・`SCN-452`・`JCR-35`。他の PR と当たらないよう間を空けた）。  
> 残る問い: 1。BGQA144 の問 1（変換の注の英語の文 N1〜N5）。`JCR-40` は推す案の文で書いた。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-12`（バージョンの違う `GRS`・文書を組み合わせても保存した文書を保つ）。`CR-949` の表 T-019 は、着手したタスクに `actualStop` を必ず求める。`1.x` の `GRS` は `actualStop` にあたる `stop` が無いタスクも保存できた。今の変換は古いキーを写すだけなので、変換した文書を `GRS` が `RS-120` で断る。
- `CH-11`（ファイルを開く・保存する）。作成者は、自分で保存したファイルを次の β で開ける。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **NDD**（用語集・既存の名との衝突）、**R1b**（文の決まり・食い違い・網羅）、**R2** の **DRY**（補い方の正を 1 か所に置く）、**R6**（境界値の試験）、規則 02 の 1 節（`impact.py`・`induced.py`）、規則 07 の文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）。

- R1b の網羅: 1.x のスキーマが許す実績のキーの組み合わせを全部数えた（1.1）。β の `GRS` が断る形は、表 T-019 に合わない形だけだった。
- R1b の食い違い: PR 315 は台帳の `percentComplete` を `removed`（捨てて読み告げない）とした。本 CR は `percentComplete` を実績最終日の補いに使うので、種別を `converted` に改めた。`IMPS-1389` の「`renamed`・`removed` の行は」も「`renamed`・`converted` の行は」に改めた。
- DRY: 補い方の正は表 T-762 の `MR-5`〜`MR-7` に置き、`IMPS-2290` は `MR-5`〜`MR-7` を指す。変換の仕様は GRS 本体の仕様と別に読まれるので、`JCR-37`・`JCR-38` に同じ値を書き、元の行 ID を添えた。
- R6 の境界: 予定開始日が実績の終わりより後のタスク（`SCN-466`）、完了率だけのマイルストーン（`SCN-463`）、補わない文書（`SCN-471`）を場面に入れた。
- 規則 07 の文の決まり: 注 N1〜N5 と本 CR の文を読み直した。注の主語は `The converter` で、代名詞と受け身を使っていない。

**NDD の合否の表**:

| 名 | 種類 | NEIM | OKPN | OMPV | 用語集・既存の名との衝突 | 命名する人 | 合否 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 変換の注 N1〜N5 | 外の文（変換のページと `grs-json-convert` の注） | 合 —— 画面の英語の名（Actual Start・Actual Stop・Actual Finish・Planned Start・Planned Resume）と、いまの β の名（% Complete・Resume）だけを使う | 合 | 合 | 合 —— N1 は制限事項の文「If a task has progress but no Actual Start, …」と、`DATA LOSS:` は `alpha-to-beta.mjs` の注と同じ語 | オーナー（BGQA144 の問 1） | 答え待ち |
| 実績の終わり | 変換の仕様の語（外に出ない） | 合 —— `actualFinish`、無ければ `stop` を指すと `JCR-37` に書いた | 合 | 合 | 合 —— 表 T-762 の `MR-14` が同じ語を同じ意味で使う | 既存 | 合 |

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1: 補い方は MSPDI の読み込みと同じにする。オーナーは同じ欠け方の補い方を BGQA135 の問 4-14-5 で決めている。
- 決定 2: 補う実績開始日が実績の終わりより後になるタスクを、変換は捨てない。実績の終わりの日時を実績開始日にする。MSPDI の読み込み（`MR-14`）は除くが、作成者が自分で保存したタスクは消さない。値は BGQA98 の問 1 が決めた候補と同じである。
- 決定 3: 完了率だけのマイルストーンは未着手のまま残し、完了率を外して注を出す。マイルストーンの予定の期間は 0 分なので、完了率から日付を求められない。
- 決定 4: 再開日未定の中断（`resumeValid` が `false`）に残る再開日は外し、注を出す。表 T-019 は `PA-4` に `plannedResume` を許さない。1.x の `GRS` も、対象のタスクを「中断・再開日未定」と示していた。
- 決定 5: 日付と完了率が食い違うとき、日付を信じ、完了率を告げずに外す（BGQA135 の問 4-14-5 の「日付を信じ、完了率を使わない」）。
- 決定 6: 規則は全部を段 `JCS-3`（1.x → 2.0.0）に置き、`JCS-1`・`JCS-2` を変えない。α 版と先行 β のファイルも段 `JCS-3` を通るので、1 か所で足りる。
- 決定 7: `GRS` の画面は変えない。値を補ったことは、変換のページと `grs-json-convert` の注だけで知らせる。変換は元のファイルを書き換えない。

---

## 1. 対応

### 1.1 断られる形の洗い出し

1.1.0 と PR 315 のスキーマの差は、キーの改名（`stop`・`resume`・`resumeValid`・`isPercentCompleteLabelVisible`、列の値 `percentComplete`）、`percentComplete` の削除、スロープ、表 T-019 の条件、`dayWidthPx` の上限（900 → 1440、広がるだけ）である。`CR-951` はスキーマを変えない（文の長さは `JCR-35` が扱う）。`CR-950`・`CR-954` は省ける項目を足すだけである。

| 測ったもの | 今の変換 | 本 CR の規則（試作） |
| --- | --- | --- |
| `actualStart`・`stop`・`actualFinish`・`resume`・`resumeValid`・`milestone`・`percentComplete` の組み合わせ 810 通り | β が 806 通りを断る | 断る形は 0 |
| `tests/unit/grs-json-converter`（試作の木） | `CR-949` のコードの枝で 63 件が赤（引き継ぎの数） | 3 件が赤。3 件とも `JCR-21`（変換のページを刷り直していない） |
| `alpha-beta-differential.mts --n 150` の `--seed 1`・`--seed 2` | — | α が開いた 1,318 件と 1,294 件を、β が全部開いた |

試作は `CR-949` のコードの枝 `e7926fc5` の上で動かした（commit していない）。`tests/unit/grs-json-converter` の行だけは、完了率から日付を求める前の試作で測った。

### 1.2 リポジトリのファイル

| ファイル | 補う値 |
| --- | --- |
| `plan/gr-scheduler-plan.json`・`plan/gr-scheduler-plan-previous.json` | 0 件（名の換算だけ） |
| `plan/snapshots/gr-scheduler-plan-2026-12-03T0602.json` | 実績開始日だけの 3 件（uid 621・622・639）に N2 |
| `demo/server-sync/schedule-data` の 2 つ、`docs/about/samples` の 2 つ、`tests/fixtures/alpha` の 2 つ | 完了率だけのタスクが 1 件ずつ（uid 128・44・243）に N1 と N2 |
| `sample-schedule/Three-Year Product Plan.json`・`startup-template.json`・`tests/fixtures` の残り 3 つ・`studies/85-grs-json-converter-page/alpha-sample.json` | 0 件 |

⚠️ 見本の完了率だけのタスクは、変換すると進行中になる。BGQA140 の答えが a（完了率を 0 にする）なら、見本から補いは消える。

### 1.3 作成者に見える差

2026-12-30 に、10 個のタスクを持つ 1.1.0 の文書を、公開の β（main の `docs/grs-beta.html`）と、試作で変換して `CR-949` のコードの枝を組み立てた `GRS` で開いて比べた（基準日 12/16、予定 12/14〜12/18）。絵は BGQA144 に添えた。

| 前の値 | 公開の β | 変換した後 |
| --- | --- | --- |
| 実績開始日だけ | 進行中・帯なし | 進行中・0%・1 日の帯 |
| 実績開始日と完了率 40 | 進行中・0%（開くときに数え直す） | 進行中・40% |
| 実績終了日 12/17 だけ | 遅れ（未着手） | 完了・80% |
| `stop` 12/16 だけ | 遅れ（未着手） | 進行中・60% |
| 完了率 10 だけ | 遅れ・0%（未着手） | 進行中・10% |
| 中断で `stop` が無い | 中断・再開日未定・帯なし | 中断・再開日未定・0%・1 日の帯 |
| 再開日未定の中断に残る再開日 | 中断・再開日未定・薄い再開マーク | 中断・再開日未定。再開日の所の薄い再開マークは消える |
| 日付のそろったタスク | — | 変わらない |

### 1.4 `plan/gr-scheduler-plan.json` の直し方（PMO へ）

`plan/gr-scheduler-plan.json` は `grsJsonVersion` に 2.0.0 を持つが、キーは 1.x の名である（公開の前の develop の `GRS` が書いた）。変換は 2.0.0 の文書を「変換済み」として飛ばすので、次の順で直す。

1. コードの束が develop に入った後、`plan/gr-scheduler-plan.json` の写しを作り、写しのルートの `grsJsonVersion` だけを `"1.1.0"` に書き換える。
2. `node tools/grs-json-converter/grs-json-convert.mjs --to 2.0.0 --out <フォルダ> <写し>` を打つ。注は 0 件になる（1.2）。スロープのキーは既に分の名なので変わらない。
3. 出力を `GRS` で開き、断られないことを確かめてから、`plan/gr-scheduler-plan.json` に置き換える。

develop の `GRS` で保存した別の 2.0.0 のファイルも、同じ順で直せる。

### 1.5 数の見込み

| 物 | 前 | 後 |
| --- | --- | --- |
| 台帳の `2.0.0` の要素 | 5 | 8（`percentComplete` の種別を改め、`resumeValid`・`scheduleCanvasElements`・`tableWindows` を足す） |
| 表 T-738 の行 | 9 | 11 |
| 変換の仕様の `JCR` の行 | `JCR-34` まで（`CR-951` が `JCR-35`） | `JCR-40` まで |
| 場面 | — | ＋12（`SCN-460`〜`SCN-471`） |

---

## 2. 影響（`impact.py`・`induced.py`、2026-12-30、PR 315 の頭の上）

- `impact.py T-738 FR-073`: 表 T-738 を指す要求は 1（`FR-057`）、2 次は 5（`FR-046`・`FR-015`・`FR-054`・`FR-021`・`FR-096`）。どれも日時の書式を引き、換算の行を引かないので、直す要求は無い。
- `induced.py T-738 T-019 T-762 FR-073 FR-024`: 種 5、辺 3、輪 1（`FR-024`・`FR-073`）。本 CR は 2 つの要求の本文を変えず、表 T-738 の行と台帳を 1 度の編集で書いた。
- 表 T-019 と表 T-762 は指すだけで変えない。

---

## 3. 変えない範囲

- 表 T-019・表 T-762・`RS-91`・`RS-120`。`GRS` は 1.x の文書を今のとおり断り、変換のページへ案内する。
- 段 `JCS-1`（`alpha-to-beta.mjs`、`MAPPING.md` の対応）と段 `JCS-2`。
- 変換のページの部品と語（表 3・表 4）。注を出す場所は今のままである。
- GRS JSON のスキーマの形と形式の版。変わるのは注釈の `x-grsChanges` だけである。

---

## 4. 編集の計画

- `docs/spec/_source/grs-json-changes.json` と `docs/spec/spec-ch6-7.md` の表 T-738・`IMPS-1389` を 1 度で書いた。
- `tools/grs-json-converter/spec/grs-json-converter-spec-ja.md` の `JCR-32` の最後の文、表 2、0.2 の表、`JCR-36`〜`JCR-40` を 1 度で書いた。
- `docs/spec/08-10-test.md` に `SCN-460`〜`SCN-471` を `SCN-195` の後に足した。
- 生成物は `grs-document.schema.json`・`source-relations.json`・`tbl-row-id-prefixes.md` だけを刷り直した。`src/` の生成物は、PR 315 と同じくコードの束で刷る。

---

## 5. コードの席が触る見込みのファイル

| ファイル | すること |
| --- | --- |
| `tools/grs-json-converter/semver-1-to-2.mjs`（と `.d.mts`） | `JCR-36`〜`JCR-40` を入れる。頭の注釈の行 ID の範囲も直す。ファイルは import を持たない 1 つのモジュールのままにする（`build_converter_page.py` が埋め込む） |
| 稼働時間の計算の置き場（コードの席が決める） | `JCR-38` は `working-calendar.ts` の `actualMinutesOf`・`instantAfterWorkingMinutes` と同じ値を要る。変換は `src/` を読めない（`JCR-22`）。⭐ 変換の中に小さく書き、単体試験で `working-calendar.ts` の 2 つの関数と値を比べることを推す |
| `docs/grs-json-converter/index.html`・`grs-json-versions.json` | `build_converter_page.py` で刷り直す（`JCR-21`） |
| `tools/grs-json-converter/README.md` | 注の例を足すなら直す |
| `tests/unit/grs-json-converter/semver-1-to-2.test.ts`・`alpha-to-beta.test.ts`・`grs-json-convert.test.ts`、`tests/system/grs-json-converter-page.test.ts`、`tests/contract/cr-943-slope-converter.contract.test.ts` | 場面 `SCN-460`〜`SCN-471` と、1.1 の 810 通りを β の読む路に当てる試験を足す。期待の値が変わる試験を直す |
| `tools/generate_startup_template.py` の入力、`demo/`・`docs/about/samples` の見本 | 1.x の名を持つ見本を、段 `JCS-3` で刷り直す |
| `src/` の生成物（`grs-json-schema.ts`・`image-to-grs-json-prompt.json`） | `x-grsChanges` の差で `npm run gen` が書き直す |

`JCR-40` の N1〜N5 は、BGQA144 の答えが出るまで推す案の文で書く。

---

## 6. 試験（Gherkin は `docs/spec/08-10-test.md`）

| 場面 | 何を確かめるか |
| --- | --- |
| `SCN-460` | 実績開始日だけ → 実績最終日は実績開始日と同じ |
| `SCN-461`・`SCN-462` | 完了率 40・10 から実績最終日を求める |
| `SCN-463` | 完了率だけのマイルストーンは未着手のまま |
| `SCN-464`・`SCN-465` | 実績終了日だけ・`stop` だけ → 予定開始日を実績開始日にする |
| `SCN-466` | 予定開始日が実績の終わりより後 → 実績の終わりを使い、タスクを捨てない |
| `SCN-467`・`SCN-468` | 中断の 2 通り |
| `SCN-469` | 完了したタスクの中断の跡 |
| `SCN-470` | 設定と列の名 |
| `SCN-471` | 日付のそろった文書は注が 0 件 |

---

## 7. 裁定と台帳（統合役へ）

- BGQA144 の問 1 の答えが出たら、`JCR-40` の最後の ⚠️ の行を外し、違う文が選ばれれば表の文を直す。
- `rulings.md` に書いてほしい文: 「古いファイルの変換が足りない実績の日付を補う規則は、MSPDI の読み込みの規則（BGQA135 の問 4-14-5）と同じにする。補う開始が終わりより後になるタスクは捨てず、終わりの日時を使う（`CR-955`、`IMPS-2290`、`JCR-37`・`JCR-38`）」。

---

## 8. 他の PR との重なり

| PR | 当たるファイル | 解き方 |
| --- | --- | --- |
| PR 315（`CR-949`） | 全部 | 本 PR は PR 315 の頭から切った。PR 315 の後に入れる |
| PR 316・318（`CR-951`） | `grs-json-converter-spec-ja.md` の 0.2 の表・表 2・`JCR-32` の最後の文、`semver-1-to-2.mjs`、`changelog.md` | `JCR` の範囲を `JCR-32`〜`JCR-40` にし、`JCR-32` の最後の文を「`JCR-34`〜`JCR-39` のキーと値を除き」にする。`JCR-35` は `JCR-34` の次に置く。注の順は `JCR-33`、`JCR-35`、`JCR-40` とする |
| PR 319（`CR-954`） | `spec-ch6-7.md`・`08-10-test.md`・`tbl-row-id-prefixes.md` | 足す行だけで中身は食い違わない。生成物を刷り直す |

---

## 9. この PR の木で走らせた検査（2026-12-30）

| 検査 | 前（PR 315 の頭 `37e3329a`） | 後 |
| --- | --- | --- |
| `bash .claude/skills/spec-graph-check/check.sh` | `red: 11 23 24 18 20 27 26b 37 44 58 60 66 69 85 97` | 同じ 15 個 |
| 検査 97 の `below-unbuilt` | 431 | 433（`IMPS-2290`・`IMPS-2291` にコードがまだ無い） |
| `npm run gen:check` の 41 個の検査を 1 つずつ | 13 個が赤 | 同じ 13 個（どれも PR 315 のコードを待つ `src/` の生成物と、辞書の検査） |
| 仕様・台帳・変換の仕様を読む試験（`npx vitest run` に 29 ファイルを渡し、19 が走った） | 8 ファイル・20 件が赤 | 同じ 20 件 |
| `npm run typecheck` | 同じ 1 件 | `tools/grs-cli/grs-cli-core.ts(201,88)` の 1 件（PR 315 のスキーマが `percentComplete` を持たないため。`CR-949` のコードを待つ） |
| `npm run build` | — | 成功（`dist/` は commit に入れない） |

- 検査 83 が、台帳の古いキーの名を「どこにも無い列」と数えるので、`.claude/skills/spec-graph-check/source-references-exempt.txt` に 4 行を理由つきで足し、`percentComplete` の行の理由を改めた（PR 315 と同じ扱い）。
- 前と後の赤は、すべて PR 315 が既に出している。本 CR が足した赤は無い。
