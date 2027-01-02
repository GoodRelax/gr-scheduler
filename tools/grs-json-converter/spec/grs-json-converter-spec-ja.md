# GRS JSON バージョンコンバーター —— 仕様書

- 版: 0.6（2027-01-02。0.5 は 2027-01-01、0.4 は 2026-12-31、0.3 は 2026-12-28、0.2 は 2026-12-20、0.1 は 2026-12-04）
- 書き手: GRS JSON バージョンコンバーターの見本と仕様の子セッション（計画 C3）
- 拠り所: オーナーの指示（2026-12-03）と BGQA18 の答え（2026-12-04、`docs/development-records/rulings.md` の `JDG-4330`〜`JDG-4336`）。0.2 は `CR-906`（`change-request/CR-906-the-converter-takes-alpha-and-pre-release-beta-files-and-writes-grs-json-1-0-0.md`）と BGQA76 の答え（2026-12-20、`docs/development-records/owner-qa/goodrelax-qa-b76-converter-version-names.md`）。0.3 は `CR-943`（`GRS JSON` の `2.0.0`、スロープを夜も休日も含めた分で持つ、`JDG-4929`）。0.4 は `CR-955`（実績と中断の鍵の換算と補い、BGQA135 の問 4-14-5）。見本は `studies/85-grs-json-converter-page/sample.html`。0.5 は `CR-989`（コマンドが入力と前の出力を守る、BGQA170 の問 3）。0.6 は `CR-1001`（出力を置き換えられないときの文、BGQA171 の問 2・問 7）
- 読む人: 実装の子セッション（計画 C4）と試験の子セッション（計画 C5）。**この 2 つの子セッションは本書だけを読んで作り、試す。** 見本は構成の参考で、本書と食い違うときは本書が勝つ

⭐ 本書は GRS 本体の仕様書（`docs/spec/`）と分けてある（オーナーの指示「変換スクリプトの仕様書はGRS本体の仕様書と分ける」）。GRS 本体の検査も行 ID の登録簿も本書を読まない。本書の行 ID は本書の中だけで意味を持つ。

## 0. 目的と範囲

GRS（GoodRelax Scheduler）は、自分が作られた版の GRS JSON だけを開く。β の GRS は α と先行 β の GRS が保存したファイルと、メジャーが 1 の GRS JSON のファイルを開かず、変換へ案内する。コンバーターは、GRS JSON のファイルを新しい版の形に変える道具で、次の 2 つの入口を持つ。

| 入口 | 使う人 | 節 |
|---|---|---|
| ページ（GitHub Pages に置く 1 つの HTML） | ファイルを 1 つずつ変換する人 | 4 節 |
| バッチのコマンド（Node.js で PC で動かす） | たくさんのファイルをまとめて変換する人 | 5 節 |

2 つは同じ変換（3 節の段）を使い、同じ入力から同じ出力を作る（`JCR-1`）。

範囲の外: 古い版への変換（β → α。`JDG-4335`）、変換の中身の決まり（段ごとの対応表が持つ。`JCS-1` なら `MAPPING.md`）、GRS 本体の画面。

### 0.1 本書の行 ID

| 接頭辞 | 意味 | 置き場 |
|---|---|---|
| `JCV` | 版（表 1） | 2 節 |
| `JCS` | 変換の段（表 2） | 3 節 |
| `JCP` | ページの部品（表 3） | 4 節 |
| `JCW` | ページの語（表 4） | 4 節 |
| `JCB` | バッチのコマンドのオプションと終了コード（表 5・表 6） | 5 節 |
| `JCA` | 足りない実績の補い（表 7） | 3 節 |
| `JCR` | 要求 | 各節 |

行を消すときは番号を欠番にし、使い回さない。

### 0.2 ファイル

| ファイル | 役目 | 今 |
|---|---|---|
| `tools/grs-json-converter/alpha-to-beta.mjs` | 段 `JCS-1` の変換。純粋な関数 `convertAlphaToBeta(alpha, betaSchemaVersionUtc)`。第 2 引数は `JCV-2` の判じる値（先行 β の時刻） | ある |
| `tools/grs-json-converter/early-beta-to-semver.mjs` | 段 `JCS-2` の変換（`JCR-29`）。純粋な関数 `convertEarlyBetaToSemver(earlyBeta, earlyBetaSchemaVersionUtc, grsJsonVersion)`。第 2 引数は `JCV-2` の判じる値、第 3 引数は書く `grsJsonVersion`（`JCV-3` の判じる値） | ある（`CR-906` で足した） |
| `tools/grs-json-converter/semver-1-to-2.mjs` | 段 `JCS-3` の変換（`JCR-32`〜`JCR-43`）。純粋な関数 `convertSemver1ToSemver2(document, grsJsonVersion)`。第 2 引数は書く `grsJsonVersion`（`JCV-4` の判じる値） | ある |
| `tools/grs-json-converter/relocate-settings-in-2.mjs` | 段 `JCS-4` の変換（`JCR-54`〜`JCR-58`・`JCR-60`）。純粋な関数 `relocateSettingsInSemver2(document)` | ある |
| `tools/grs-json-converter/MAPPING.md` | 段 `JCS-1` のキーごとの対応 | ある |
| `tools/grs-json-converter/grs-json-versions.json` | 表 1 の機械が読む写し（`JCR-3`） | ある |
| `tools/grs-json-converter/grs-json-versions.mjs` | 版を判じ（`JCR-4`）、段をつないで変換する（`JCR-6`）。ページとコマンドが共に使う | ある |
| `tools/grs-json-converter/grs-json-convert.mjs` | バッチのコマンド（5 節） | ある |
| `tools/grs-json-converter/build_converter_page.py` | ページと `grs-json-versions.json` を書く。`--check` で食い違いを見つける（`JCR-21`）。表 1・表 4 は本書から読む | ある（`build_converter_html.py` に代わる） |
| `tools/grs-json-converter/converter-page-template.html` | ページの元（部品の並び・見た目・画面の動き）。語は表 4 の行 ID で差し込む | ある |
| `docs/grs-json-converter/index.html` | ページ（生成物。手で直さない） | ある |
| `tools/grs-json-converter/README.md` | 目的、ページの使い方、バッチの使い方 | ある（本書と同時に書いた） |
| `tools/grs-json-converter/spec/grs-json-converter-spec-ja.md` | 本書 | ある |

## 1. 用語

| 語 | 意味 |
|---|---|
| GRS JSON | GRS が保存し開く、スケジュールの文書の JSON ファイル |
| 版 | GRS JSON の形の世代。表 1 の 1 行 |
| 版の名 | 版を指す短い名。英小文字の名（`alpha`、`beta`）か、semver の版（`1.0.0`・`2.0.0`）。出力のファイル名（`JCR-8`）とコマンドの `--to`（`JCB-1`）に使う |
| 判じるキー・値 | 文書の一番上のキーと、その値。版を見分ける（`JCR-4`）。`grsJsonVersion` の行は、同じメジャーの新しい値も判じる（`JCR-28`） |
| 段 | 隣り合う 2 つの版の間の変換（表 2 の 1 行） |
| 実績開始日・実績最終日・実績終了日 | `GRS JSON` `2.0.0` のタスクのキー `actualStart`・`actualStop`・`actualFinish` の値。1.x の `stop` は実績最終日を指す |
| 実績の終わり | 1.x のタスクの `actualFinish` の値。`actualFinish` が無ければ `stop` の値 |
| 着手済み | 実績開始日を持つこと（`JCR-37` が補った実績開始日を含む） |
| 変換の注 | 段が出す英語の文の並び。意味を変えた値や、新しい版に置き場の無い値を知らせる |

## 2. 版

**表 1 —— 版**（古い順）

| ID | 版の名 | 画面の名（英） | 画面の名（日） | 判じるキー | 判じる値 |
|---|---|---|---|---|---|
| `JCV-1` | `alpha` | alpha | α 版 | `schemaVersion` | `2026-10-19T00:35:37Z`（`alpha-to-beta.mjs` の `ALPHA_SCHEMA_VERSION`） |
| `JCV-2` | `beta` | early beta | 先行 β 版 | `schemaVersionUtc` | 刷ったスキーマ `docs/spec/_source/grs-document.schema.json` の `x-grsChanges` の行のうち、`grsJsonVersion` が UTC の時刻の形（`YYYY-MM-DDTHH:MM:SSZ`）である唯一の行の値（2026-12-20 現在 `2026-11-29T06:07:34Z`。`CR-905` の 1.3 節） |
| `JCV-3` | `1.0.0` | GRS JSON 1.x | GRS JSON 1.x | `grsJsonVersion` | 同じ `x-grsChanges` の行のうち、`grsJsonVersion` が semver（`MAJOR.MINOR.PATCH`）である最初の行の値（`1.0.0`） |
| `JCV-4` | `2.0.0` | GRS JSON 2.x | GRS JSON 2.x | `grsJsonVersion` | 同じ `x-grsChanges` の行のうち、`grsJsonVersion` のメジャーが 2 である最初の行の値（`2.0.0`） |

- `JCR-2` 表 1 の行の順が版の新旧である。下の行ほど新しい。最後の行を「最新の版」と呼ぶ。
- `JCR-3` 表 1 は `grs-json-versions.json` に写し、ページとコマンドはその写しだけを読む。写しは `build_converter_page.py` が書く。写しのキーは今のまま（`id`・`name`・`label`・`key`・`value`）とする。`JCV-2`・`JCV-3`・`JCV-4` の判じる値は、写しを書くときに刷ったスキーマの `x-grsChanges` から読む。⛔ 判じる値を手で書き写さない。<br>もし `x-grsChanges` に、`grsJsonVersion` が UTC の時刻の形である行がちょうど 1 つでない場合、`build_converter_page.py` は、写しを書かずに理由を出して止まること。<br>もし `x-grsChanges` に、`grsJsonVersion` が semver である行が無い場合、`build_converter_page.py` は、写しを書かずに理由を出して止まること。<br>もし `grsJsonVersion` が semver である行のメジャーのどれかに、同じメジャーの semver の行が表 1 に無い場合、`build_converter_page.py` は、写しを書かずに、「メジャーを上げた版の行と段を表 1・表 2 に足す」旨の理由を出して止まること（`CR-906` の 0 節 ③ の 4）。
- `JCR-4` 版は次の順で判じる。
  1. 文書が JSON のオブジェクトでなければ「GRS JSON でない」（`JCW-22`）。
  2. 表 1 を新しい行から順に見て、判じるキーの値が判じる値と等しい最初の行が、その文書の版である。
  3. どの行にも当たらなければ、`JCR-28` を当てる。
  4. `JCR-28` にも当たらず、文書が `grsJsonVersion`・`schemaVersionUtc`・`schemaVersion` のどれかを持つなら「知らない版」（`JCW-21`。持つキーとキーの値を語に入れる。2 つ以上あれば、`grsJsonVersion`・`schemaVersionUtc`・`schemaVersion` の並びで前のキー）。
  5. どのキーも持たなければ「GRS JSON でない」（`JCW-22`）。
- `JCR-28` 同じメジャーの新しい版 —— 文書の `grsJsonVersion` が semver で、判じるキーが `grsJsonVersion` の行と同じメジャーで、`grsJsonVersion` の行の判じる値より新しいとき、変換器は、文書の版を `grsJsonVersion` の行の版とすること。<br>変換器は、版の大小を `CR-905` の `IMPS-1012` の比べ方（メジャー・マイナー・パッチの順に整数として比べる）で決めること。<br>変換器は、版を文字列の大小で比べないこと。<br>semver の書式（`IMPS-1012`）に合わない `grsJsonVersion`（`1.0`・`01.0.0`・`1.0.0-beta`・時刻の形）は、`JCR-28` に当たらず、`JCR-4` の手順 4 の「知らない版」とする（`CR-906` の 0 節 ③ の 9）。
- `JCR-5` 版を足すときは、表 1 に行を、表 2 に段を 1 つずつ足す。ページとコマンドのほかの所は変えない。⭐ semver の版は、メジャーを上げたときだけ行を足す。マイナーとパッチは行を足さない（`JCR-28`）。

## 3. 変換の段

**表 2 —— 段**

| ID | 元の版 | 先の版 | 変換 | 決まり |
|---|---|---|---|---|
| `JCS-1` | `JCV-1` | `JCV-2` | `alpha-to-beta.mjs` の `convertAlphaToBeta(alpha, betaSchemaVersionUtc)`。第 2 引数は `JCV-2` の判じる値 | `MAPPING.md` |
| `JCS-2` | `JCV-2` | `JCV-3` | `JCR-29` | `JCR-29` |
| `JCS-3` | `JCV-3` | `JCV-4`（置き場を換える前の形） | `JCR-32` | `JCR-32`〜`JCR-43`・`JCR-51` |
| `JCS-4` | `JCV-4`（置き場を換える前の形） | `JCV-4` | `JCR-54` | `JCR-54`〜`JCR-58`・`JCR-60` |

- MSPDI の旧インポート記録（`FR-073`）—— `JCS-1`・`JCS-2`・`JCS-3`・`JCS-4` は、入力の `scheduleData.lastMspdiImport` を見つけたとき、鍵ごと除くこと。`JCS-1` は、入力の `schedule.lastMspdiImport` にも同じ規則を当てること。対象の鍵を除いた段は、変換の注「DATA LOSS: The converter dropped ScheduleData.lastMspdiImport」を 1 件出すこと。
- `JCR-29` 先行 β → `1.0.0` —— 段 `JCS-2` は、文書のルートの `schemaVersionUtc` を、同じ位置のキー `grsJsonVersion` に替えること。<br>段 `JCS-2` は、`grsJsonVersion` の値を `JCV-3` の判じる値（`1.0.0`）にすること。<br>段 `JCS-2` は、ルートの `buildVersionUtc` を消し、`writerBuiltAt` を書かないこと（`CR-906` の 0 節 ③ の 3）。<br>段 `JCS-2` は、本行と MSPDI の旧インポート記録の規則が扱う鍵を除き、ほかのキーの名・値・並びを保つこと。<br>もし文書のルートの `schemaVersionUtc` が `JCV-2` の判じる値でない場合、段 `JCS-2` は、英語の理由「The file is not an early beta GRS JSON file: schemaVersionUtc is not {JCV-2 の値}.」 で断ること（`JCR-6` が段の前に版を判じるので、通常は起きない。`JCS-1` の `notAlphaDocument` と同じ守り）。

- `JCR-32` `1.x` → `2.0.0` —— 段 `JCS-3` は、GRS 本体の仕様の `IMPS-2121`（`docs/spec/spec-ch6-7.md` の 表 T-738）の換算を行うこと。<br>段 `JCS-3` は、`scheduleData.tasks[].grs` の `startSlopeCalendarDays` を、同じ位置のキー `startSlopeElapsedMinutes` に替え、値を 1440 倍にすること。<br>段 `JCS-3` は、`finishSlopeCalendarDays` を、同じ位置のキー `finishSlopeElapsedMinutes` に替え、値を 1440 倍にすること。<br>段 `JCS-3` は、値 `0` を `0` のまま書き、キーの無いタスクにキーを足さないこと。<br>段 `JCS-3` は、`grsJsonVersion` の値を `JCV-4` の判じる値（`2.0.0`）にすること。<br>段 `JCS-3` は、`scheduleData.mspdiImportCount` を `documentMergeCount` に、`scheduleData.tasks[].grs.importOrigin.mspdiImportCountWhenLastIncluded` を `documentMergeCountWhenLastIncluded` に、値と位置を保って改名すること。<br>改名前後のキーが同じ入れ物にあるとき、段 `JCS-3` は、新しいキーの値と位置を保ち、古いキーを除くこと。<br>段 `JCS-3` は、両方の改名を変換の注に出さないこと。<br>段 `JCS-3` は、原稿 `docs/spec/_source/mspdi-read-omissions.json` が指定する旧タスク列を除き、除いた列を変換の注に記録すること。<br>段 `JCS-3` は、同じ原稿が範囲ごとに指定する値を GRS が列を持つ行と持ち回りの行から除き、値を除いた実体の種類ごとに変換の注を 1 件出すこと。<br>文書が割当のタスクと担当の両方を持ち、担当が材料資源か費用資源のとき、段 `JCS-3` は、原稿が `isKeptForNonWorkResource` を付けた項目を残すこと（`IMPS-878`）。<br>段 `JCS-3` は、同じ原稿の `omittedRows` が指定する行を通過の一覧から除き、除いた行を同じ変換の注の件数に数えること（`IMPS-878`）。<br>段 `JCS-3` は、プロジェクトの `grs.passthrough` の `xmlns` を `#xmlns` に改名すること（`EX-19`・`GK-1`）。<br>段 `JCS-3` は、`scheduleData.lastMspdiImport` に本節の旧インポート記録の規則を当てること。<br>段 `JCS-3` は、本行と `JCR-34`〜`JCR-39`・`JCR-42`・`JCR-43`・`JCR-51` が変えるキーと値を除き、ほかのキーの名・値・並びを変えないこと。
- `JCR-33` 期間に入らないスロープ —— もし換算した 2 つの値の和が、タスクの `start` から `finish` までの分（期間。0 分より短いときは 0 分と数える）を超える場合、段 `JCS-3` は、開始のスロープを `min(開始のスロープ, 期間)` に、終了のスロープを `min(終了のスロープ, 期間 − 短くした後の開始のスロープ)` にすること。<br>値を短くしたとき、段 `JCS-3` は、変換の注「The converter shortened the slopes of a task, because the start slope plus the finish slope was longer than the time from the start to the finish of the task. The converter kept as much of the start slope as fits, and then as much of the finish slope as fits」を、短くしたタスクの uid を添えて出すこと（uid の添え方は `JCS-1` の注と同じ）。<br>段 `JCS-3` は、期間を、`JCR-41` で読んだ `start` と `finish` の瞬間から数えること —— 時差・小数秒・前後の空白を持つ字と、日付だけの字も数える。<br>もし `start` か `finish` を `JCR-41` で読めない場合、段 `JCS-3` は、値を短くせずに 1440 倍だけを行い、スロープについての注を出さないこと —— `GRS` は、読めない日時を持つタスクを除く（`FR-341` の 表 T-647）。
- `JCR-34` MSPDI の枠の見出し —— 段 `JCS-3` は、`scheduleData.project.grs.passthrough.ExtendedAttributes.ExtendedAttribute` の要素（1 つの物か、物の並び）のうち、`FieldID` が `188743767` か `188743768` の要素の `Alias` の値 `startSlopeCalendarDays` を `startSlopeElapsedMinutes` に、`finishSlopeCalendarDays` を `finishSlopeElapsedMinutes` に替えること。<br>替えないと、GRS は枠をほかの道具の枠と読み（GRS 本体の仕様の `EX-6`）、MSPDI へ書き出すときにスロープを書けない。
- `JCR-35` 上限を超えた文 —— 段 `JCS-3` は、`scheduleData` の文字の列（GRS 本体の仕様の 表 T-768 の `IMPS-2220`。`JCV-4` の版のスキーマが `maxLength` を持つ列のうち、識別子の列 `Project.uid`・`ImportOrigin.sourceProjectUid` を除く列）の値のうち、字の数（Unicode の符号位置の数。同表の `IMPS-2221`）が列の `maxLength` を超える値を、頭から `maxLength` の字の数以下で最も後ろの書記素の境まで残して後ろを切ること（`CR-951`、DFC-4142）。<br>値を切ったとき、段 `JCS-3` は、変換の注「{所} had {元の字の数} characters, more than GRS JSON 2.0.0 allows, and was cut to the first {残した字の数}; the full text was: {元の全文}」を出すこと（段 `JCS-1`（`alpha-to-beta.mjs`）が上限を超えた文に出す注と同じ形。{所} は JSON Pointer）。<br>段 `JCS-3` は、上限を超えたハイパーリンクの URL（`hyperlinkAddress`）を切らず、鍵ごと除き、変換の注「{所} had {元の字の数} characters, more than GRS JSON 2.0.0 allows, and was left out, because a cut URL points to another page; the full URL was: {元の全文}」を出すこと。<br>URL の上限は、`JCV-4` の版のスキーマの `hyperlinkAddress` の `maxLength` である（2,048 字、BGQA146 の答え a）。<br>段 `JCS-3` は、1.x の文書の 513 字から 2,048 字までの URL を変えないこと —— 1.x のスキーマの上限は 512 字だったが、書く版の上限に収まる。<br>段 `JCS-3` は、識別子の列を切らず、変えないこと（上限を超えれば、GRS が開くときに断る）。<br>⭐ 公開の β（GRS JSON 1.x）は、上限を超えた文を保存したが、開くときに断った。段 `JCS-3` が切らないと、変換した文書も GRS 2.x が開けない（2026-12-30 に、513 字のタスク名を持つ 1.1.0 の文書を今の `semver-1-to-2.mjs` で変換し、結果を GRS が断ることを確かめた）。
- `JCR-36` 実績と中断のキー —— 段 `JCS-3` は、`scheduleData.tasks[]` の 6 つの古いキー `actualStart`・`stop`・`resume`・`resumeValid`・`actualFinish`・`percentComplete` を、GRS 本体の仕様の 表 T-019（`PA-1`〜`PA-5`）の 5 つのキー `actualStart`・`actualStop`・`isSuspended`・`plannedResume`・`actualFinish` に換えること（GRS 本体の仕様の `IMPS-2290`、`docs/spec/spec-ch6-7.md` の 表 T-738）。<br>段 `JCS-3` は、値が `null` の古いキーを、無いキーとして扱うこと。<br>段 `JCS-3` は、`actualStart`・`actualStop`・`actualFinish` を `JCR-37` で決めること。<br>着手済みで実績終了日の無いタスクの `resumeValid` が `false` であるとき、段 `JCS-3` は、`isSuspended` に `true` を書き、`plannedResume` を書かないこと（`PA-4`）。<br>着手済みで実績終了日の無いタスクが `resume` を持ち、`resumeValid` が `false` でないとき、段 `JCS-3` は、`isSuspended` に `true`、`plannedResume` に `resume` の値を書くこと（`PA-3`）。<br>段 `JCS-3` は、補った実績最終日が `resume` の日より後になるタスクも、中断中のまま残すこと。<br>段 `JCS-3` は、ほかのタスクに `isSuspended` と `plannedResume` を書かないこと。<br>段 `JCS-3` は、古いキーから同じ側のキーへ写す日時の字を、`JCR-42` が時刻を書く字を除いて変えないこと。<br>段 `JCS-3` は、5 つのキーのうち書くものを、`actualStart`・`actualStop`・`isSuspended`・`plannedResume`・`actualFinish` の順で、6 つの古いキーのうちタスクの中で最初に現れるキーの位置に続けて書くこと。
- `JCR-51` 編集できる組の名 —— 段 `JCS-3` は、`scheduleData.taskGroups[]` の `allowedEditorGroupName` を鍵ごと除くこと。<br>段 `JCS-3` は、除いた組の名から `allowedEditorIds` を作らないこと —— 組の名は ID ではない（BGQA177）。<br>もし段 `JCS-3` が `allowedEditorGroupName` を 1 つ以上除いた場合、段 `JCS-3` は、変換の注「DATA LOSS: The converter dropped TaskGroup.allowedEditorGroupName. Everyone can edit the task groups that had an allowedEditorGroupName」を 1 件出すこと。<br>アルファの文書の `editPermission` は、段 `JCS-1` が `allowedEditorGroupName` に写し、段 `JCS-3` が除く。
- `JCR-54` 置き場の換算の段 —— 段 `JCS-4` は、GRS 本体の仕様の `IMPS-2434`（`docs/spec/spec-ch6-7.md` の 表 T-738）の換算を行うこと。<br>変換器は、段 `JCS-3` の結果に、段 `JCS-4` を必ず続けること。<br>もし入力の `grsJsonVersion` が `JCV-4` の版で、`scheduleData.taskGroups` があり、`scheduleData.taskGroupTree` が無い場合、変換器は、入力を「置き場を換える前の形」とし、段 `JCS-4` だけを行うこと —— `2.0.0` を公開する前の造りが書いたファイル（今の計画・見本・試験のデータ）の形である。<br>`scheduleData.taskGroupTree` を持つ `JCV-4` の版の入力を、変換器は、換えるもののない最新の文書とすること。<br>ページは、「置き場を換える前の形」の入力に、先の版として `JCV-4` を出すこと —— ファイルの版の値は、ほかの `JCV-4` の版の入力と同じに出す。<br>コマンドは、「置き場を換える前の形」の入力を `skipped` にせずに変換すること（`JCR-26`・`JCR-30` は当てない）。<br>もし「置き場を換える前の形」の入力の `grsJsonVersion` が `JCV-4` の判じる値より新しい場合（`JCR-28`）、段 `JCS-4` は、`grsJsonVersion` の値を変えないこと。<br>段 `JCS-4` は、値が `null` の古いキーを、無いキーとして扱うこと。ただし、`taskGroupTree` は、値が null でもファイルが持つと数える（`IMPS-2434`）。<br>段 `JCS-4` は、`scheduleData.tasks[].grs.importOrigin` を変えないこと。<br>段 `JCS-4` は、`JCR-55`〜`JCR-58` が変えるキーと並びを除き、ほかのキーの名・値・並びを変えないこと。<br>段 `JCS-4` は、足すキー（`scheduleData` の `delayDiagnosisSettings`・`taskGroupTree` と、`documentSettings` の `taskGroupDisplaySettings`）を、`grs-document.schema.json` の `properties` の並びで後に来るキーのうち、入力が持つ最初のキーのすぐ前に書くこと。<br>もし後に来るキーを入力が 1 つも持たない場合、段 `JCS-4` は、足すキーを群の最後に書くこと。<br>段 `JCS-4` は、置き場を換えたことを変換の注に出さないこと —— 値も見え方も変わらない。
- `JCR-55` タスクグループの木 —— 段 `JCS-4` は、`scheduleData.taskGroupTree` を `scheduleData.taskGroups` のすぐ前に書くこと。<br>段 `JCS-4` は、`parentTaskGroupId` の無いタスクグループを木の一番上に、`parentTaskGroupId` を持つタスクグループを親の `children` に、1 つのタスクグループにつき 1 度だけ `{ "taskGroupId": … }` で書くこと。<br>段 `JCS-4` は、兄弟を `siblingIndex` の小さい順に並べ、`siblingIndex` が同じ兄弟を `taskGroups` の順に、`siblingIndex` の無い兄弟を最後に `taskGroups` の順に並べること —— 換える前の GRS が見せた順と同じになる。<br>もし `siblingIndex` が 0 以上の整数でない場合、段 `JCS-4` は、タスクグループを `siblingIndex` の無い兄弟と同じに並べ、変換の注「DATA LOSS: The converter dropped siblingIndex of the task group {id}, because the value was not valid」を 1 件出すこと。<br>段 `JCS-4` は、子の無いタスクグループに `children` を書かないこと。<br>段 `JCS-4` は、`taskGroups[]` から `parentTaskGroupId` と `siblingIndex` を除き、`taskGroups` の並びを変えないこと。<br>もし次の ①〜④ のどれかがある場合、段 `JCS-4` は、英語の理由で変換を断ること —— GRS は、換える前の形でも 4 つを断っていた。<br>① 同じ `id` のタスクグループが 2 つある: 「Two task groups have the same id: {id}.」<br>② `parentTaskGroupId` の指すタスクグループが無い: 「The parent of the task group {id} does not exist.」<br>③ 親をたどると元のタスクグループへ戻る: 「The parents of the task group {id} lead back to the task group {id}.」<br>④ 深さ 6 のタスクグループがある: 「The task group {id} is deeper than level 5.」<br>①〜④ の 2 つ以上があるとき、段 `JCS-4` は、番号の小さい理由を告げ、`taskGroups` の順で最初に当たったタスクグループの `id` を書くこと。<br>`scheduleData.taskGroups` が無いか空のとき、段 `JCS-4` は、`taskGroupTree` を書かないこと —— GRS が、タスクグループの無い文書を `IV-20` で断る。
- `JCR-56` タスクの順番 —— 段 `JCS-4` は、`scheduleData.tasks` を、親タスクの後に子タスクを続ける順（木を上からたどる順）に並べ直すこと。<br>段 `JCS-4` は、親タスクが同じタスクを、`siblingIndex` の小さい順に並べ、`siblingIndex` が同じタスクを `tasks` の元の順に、`siblingIndex` の無いタスクを最後に `tasks` の元の順に並べること。<br>もし `siblingIndex` が 0 以上の整数でない場合、段 `JCS-4` は、タスクを `siblingIndex` の無いタスクと同じに並べ、変換の注「DATA LOSS: The converter dropped siblingIndex of the task {uid}, because the value was not valid」を 1 件出すこと。<br>もし `parentTaskUid` の指すタスクが無い場合、段 `JCS-4` は、タスクを、親タスクを持たないタスクの兄弟として、`siblingIndex` の順の所に並べること —— 換える前の GRS が画面に出した順と同じになる。<br>もし親をたどると元のタスクへ戻る場合、段 `JCS-4` は、木を一番上からたどって届かないタスクを、`tasks` の後ろに元の順で置くこと。<br>どちらの場合も、段 `JCS-4` は、`parentTaskUid` を変えないこと —— GRS が、開くときに人に問うか断る（GRS 本体の仕様の `IV-2`・`IV-4`）。<br>段 `JCS-4` は、タスクから `siblingIndex` を除くこと。
- `JCR-57` 行の見え方とピン止め —— 段 `JCS-4` は、`taskGroups[]` の `minHeightPx` と `showMode` を除き、`documentSettings.taskGroupDisplaySettings` の、`taskGroupId` がタスクグループの `id` と同じ 1 つの行へ移すこと。<br>段 `JCS-4` は、値が `automatic` の `showMode` を移さずに除くこと —— `showMode` が無いことが同じ意味である。<br>段 `JCS-4` は、移す値の無いタスクグループの行を書かず、行が 1 つも無いとき `taskGroupDisplaySettings` を書かないこと。<br>段 `JCS-4` は、行を `taskGroupTree` を上からたどる順に並べること。<br>もし入力が配列の `documentSettings.taskGroupDisplaySettings` を既に持つ場合、段 `JCS-4` は、既にある行を変えずに残し、既にある行が指さないタスクグループの行だけを後ろに足すこと。<br>もし `minHeightPx` が 1 以上の整数でないか、`showMode` が `shown`・`hidden`・`automatic`・`hiddenUntilZoomIn` のどれでもない場合、段 `JCS-4` は、値を移さずに除き、変換の注「DATA LOSS: The converter dropped {key} of the task group {id}, because the value was not valid」を 1 つの値につき 1 件出すこと。<br>段 `JCS-4` は、`documentSettings.pinnedTaskGroupIds` から、同じ ID の 2 度目からを除き、残した ID の順を変えないこと —— 換える前の GRS は 2 度目を無視した。
- `JCR-58` 遅延診断の設定 —— 段 `JCS-4` は、`documentSettings.delayDiagnosisSettings` を、値を変えずに `scheduleData.delayDiagnosisSettings` へ移すこと。<br>もし `parentTaskProgressToleranceWorkingDays` が 0 より小さい整数である場合、段 `JCS-4` は 0 を書くこと —— 換える前の GRS は、0 に収めて読んだ。<br>もし `parentTaskProgressToleranceWorkingDays` が整数でないか、`delayDiagnosisSettings` が `parentTaskProgressToleranceWorkingDays` を持たない場合、段 `JCS-4` は、`scheduleData.delayDiagnosisSettings` を書かないこと —— 換える前の GRS は、既定の 1 で読んだ。<br>入力が `scheduleData.delayDiagnosisSettings` を既に持つとき、段 `JCS-4` は、`scheduleData` の値を保ち、`documentSettings` の値を除くこと。
- `JCR-60` MS Project の `GUID` —— 段 `JCS-4` は、`scheduleData` の `project`・`tasks`・`resources`・`assignments`・`calendars` の `grs.passthrough` と、`passthroughTasks`・`passthroughResources`・`passthroughAssignments`・`passthroughCalendars` の行から、`GUID` と、GRS 本体の仕様の `IMPS-2451` が名指す `ActiveDirectoryGUID`・`AssnOwnerGuid`・`SecondaryGuid` を除くこと。<br>除外で入れ物が空になるとき、段 `JCS-4` は、空になった `passthrough` または `grs` を省くこと。<br>通過の一覧の行が `GUID` だけを持つとき、段 `JCS-4` は、行を除くこと。<br>段 `JCS-4` は、`GUID` を除いたことで変換の注を出さないこと。
- `JCR-41` 日時の読み方 —— `JCR-37`・`JCR-38`・`JCR-40` で日時を比べるときと数えるとき、段 `JCS-3` は、時刻を持つ字を、今の `GRS` が読む瞬間と同じ瞬間として読むこと（GRS 本体の仕様の `IMPS-764`・`IMPS-765`）。<br>段 `JCS-3` は、日付だけの字を、`1.x` の `GRS`（公開中の β 版）が読んだ瞬間と同じ瞬間として読むこと（側は GRS 本体の仕様の 表 T-350）。<br>段 `JCS-3` は、字の前後の空白（全角の空白と改行を含む）を無視すること。<br>段 `JCS-3` は、`YYYY-MM-DDTHH:MM` と `YYYY-MM-DDTHH:MM:SS` の字（`T` の代わりに空白 1 つでもよい）を、字の日付と時刻と読み、秒を切り捨てること。<br>もし時刻を持つ字が時差で終わる場合、段 `JCS-3` は、時差の付いた字が指す瞬間を、文書の `scheduleData.scheduleDataTimeZone` の時刻に換算して読むこと（GRS 本体の仕様の `IMPS-764`）。<br>もし文書の `scheduleData.scheduleDataTimeZone.utcOffset` が無いか、`JCV-4` の版のスキーマの一覧に無い場合、段 `JCS-3` は、時刻を持ち時差で終わる字を、読めない字とすること —— 変換した文書を `GRS` は開かずに断るので、段 `JCS-3` は時差を推測しない。<br>段 `JCS-3` は、小数秒を捨てて読むこと（`IMPS-764`）。<br>もし日付だけの字が時差で終わる場合、段 `JCS-3` は、時差を外し、同じ日の日付だけの字として読むこと（`IMPS-764`）。<br>段 `JCS-3` は、日付だけの字（`YYYY-MM-DD`）を、開始の側（`start`・`actualStart`）ではその日の最初の稼働時間帯の始まり、終わりの側（`finish`・`stop`・`actualFinish` と、`milestone` が `true` のタスクの開始の側）ではその日の最後の稼働時間帯の終わりと読むこと。<br>その日が非稼働日のとき、段 `JCS-3` は、`GRS` と同じ 1 組の稼働時間帯を使うこと（表 T-344 の `WC-8`）。<br>日付だけの字の終わりの側では、今の `GRS` が読む瞬間（その日と既定の終了時刻）は、`1.x` の `GRS` が読んだ瞬間と違うことがある —— 違う字には `JCR-42` が時刻を書くので、段 `JCS-3` が数える瞬間と、変換した後の文書を `GRS` が読む瞬間は同じになる。<br>文書のタイムゾーンを使えないときのほかは、段 `JCS-3` は、GRS 本体の仕様の `IMPS-764`・`IMPS-765`・`IV-14` で読めない字だけを、読めない字とすること —— 例は、14:00 を超える時差の付いた字、小文字の `z` で終わる字、秒の無い時刻に時差の付いた字、時を 1 桁で書いた字、空文字、暦に無い日（`2026-02-30`）である。`GRS` は、読めない日時を持つタスクを除いて文書を開く（`FR-341` の 表 T-647）。<br>段 `JCS-3` は、日付だけの字と読む字を反対の側に写すとき（表 7 の下の規則）と、`JCR-42` が時刻を書くときを除き、読むために換算した値を文書に書かず、時差・小数秒・前後の空白を持つ字を元の字のまま残すか写すこと。<br>時差か小数秒を持つ字は、開くときに `GRS` が換算して知らせる（`IMPS-2110`）。<br>前後の空白だけを持つ字は、`GRS` が空白を無視して読み、知らせない。
- `JCR-42` 日付だけの終わりの日 —— 本行は、古いファイルの変換だけの決まりである。変換のページと変換のコマンドのほかに、同じ変換のコードを使う `GoodRelax Scheduler Command Line Interface` の変換（GRS 本体の仕様の `IMPS-2244`）にも当たる。<br>`GRS` と `GoodRelax Scheduler Relay` は、古いファイルを変換しない。`GRS` は、新しい版のファイルの日付だけの字を、GRS 本体の仕様の `IMPS-767` に従って読む。<br>もし終わりの側の列の値が、`JCR-41` で日付だけの字と読む字（時差か前後の空白を持つ字を含む）で、`JCR-41` で読んだ瞬間が、同じ日の既定の終了時刻（GRS 本体の仕様の `IMPS-909`）の瞬間と違う場合、段 `JCS-3` は、元の字の代わりに、`JCR-41` で読んだ瞬間を `YYYY-MM-DDTHH:MM:SS` で書くこと（BGQA151 の問 2 の a —— 長さを守る。マイルストーン・期限・基準日も同じにするのは、BGQA152 の問 2 の a）。<br>終わりの側の列は、`Task` の `finish`・`stop`・`actualFinish`・`deadline`、`BaselineTask` の `finish`、`Project` の `statusDate`、`milestone` が `true` の `Task` の `start`・`actualStart`・`resume` と `BaselineTask` の `start` である（GRS 本体の仕様の 表 T-350 の `WT-2`・`WT-4`・`WT-5`）。<br>もし `JCR-41` で読んだ瞬間が同じ日の既定の終了時刻の瞬間と同じである場合、段 `JCS-3` は、元の字を変えず、注を出さないこと。<br>例: 1 日の稼働が 0:00 から 24:00 までで既定の終了時刻が `00:00:00` の文書の `2027-01-08` は `2027-01-09T00:00:00`、稼働が 18:00 まで続き既定の終了時刻が `17:00:00` の文書の `2027-01-08` は `2027-01-08T18:00:00`、稼働が 17:00 までで既定の終了時刻が `17:00:00` の文書の `2027-01-08` は `2027-01-08` のままである。<br>段 `JCS-3` は、時刻を持つ字を、`00:00:00` も含めて変えないこと。<br>段 `JCS-3` は、`JCR-33` の期間と `JCR-37`・`JCR-38`・`JCR-40` の値を、本行が書いた値から数えること。<br>時刻を書いたとき、段 `JCS-3` は、`JCR-40` の注 N7 か N8 を出すこと。
- `JCR-43` 範囲の最後の日の 24:00 —— もし段 `JCS-3` が書く日時（`JCR-37`・`JCR-38`・`JCR-42`）が `2150-01-01T00:00:00` である場合、段 `JCS-3` は、`2149-12-31T23:59:00` を書くこと —— `2150-01-01` は GRS 本体の仕様の 表 T-214 の範囲の外で、`GRS` は範囲の外の日時を持つタスクを除く（DFC-4152）。1 分短くなるが、タスクは残る。
- `JCR-37` 足りない実績の補い —— 段 `JCS-3` は、タスクごとに、表 7 の行を上から見て、条件の全部に最初に当たる 1 行だけを使い、行が示す実績開始日と、実績最終日か実績終了日を書くこと。<br>段 `JCS-3` は、表 7 の「無い」のキーを書かないこと。<br>段 `JCS-3` は、`grs.passthrough` の値（例 `ActualDuration`）を補いに使わないこと。

  **表 7 —— 足りない実績の補い**（条件の「—」は、どの値でもよい）

  | ID | `actualStart` | `actualFinish` | `stop` | ほかの条件 | 書く `actualStart` | 書く `actualStop` | 書く `actualFinish` |
  |---|---|---|---|---|---|---|---|
  | `JCA-1` | ある | ある | — | — | `actualStart` の値 | 無い | `actualFinish` の値 |
  | `JCA-2` | ある | 無い | ある | — | `actualStart` の値 | `stop` の値 | 無い |
  | `JCA-3` | ある | 無い | 無い | 完了率を使える | `actualStart` の値 | `JCR-38` の値 | 無い |
  | `JCA-4` | ある | 無い | 無い | — | `actualStart` の値 | `actualStart` の値 | 無い |
  | `JCA-5` | 無い | ある | — | マイルストーンでなく、`start` が `actualFinish` より後でない | `start` の値 | 無い | `actualFinish` の値 |
  | `JCA-6` | 無い | ある | — | — | `actualFinish` の値 | 無い | `actualFinish` の値 |
  | `JCA-7` | 無い | 無い | ある | マイルストーンでなく、`start` が `stop` より後でない | `start` の値 | `stop` の値 | 無い |
  | `JCA-8` | 無い | 無い | ある | — | `stop` の値 | `stop` の値 | 無い |
  | `JCA-9` | 無い | 無い | 無い | 完了率を使える | `start` の値 | `JCR-38` の値 | 無い |
  | `JCA-10` | 無い | 無い | 無い | — | 無い | 無い | 無い |

  - 表 7 の「マイルストーン」は、`milestone` が `true` のタスクのうち、期間のあるマイルストーンを除いたものである。
  - 「期間のあるマイルストーン」は、`milestone` が `true` で、`start` と `finish` がどちらも `JCR-41` で読め、`finish` の瞬間が `start` の瞬間より後のタスクである。段 `JCS-3` は、期間のあるマイルストーンを、マイルストーンでないタスクと同じに補う —— MSPDI の読み込みも、`Start` と `Finish` が異なるマイルストーンの実績を、マイルストーンでないタスクと同じく読む（表 T-762 の `MR-14`）。
  - 「完了率を使える」は、マイルストーンでなく、`percentComplete` が 1 から 100 までの整数であることである。
  - 「より後でない」は、2 つの値がどちらも `JCR-41` で読め、`start` の瞬間が、比べる値の瞬間と同じか前にあることである。
  - `JCA-3`・`JCA-4`・`JCA-9` で実績開始日を `actualStop` に書くときと、`JCA-6`・`JCA-8` で実績の終わりを `actualStart` に書くとき、写す値が、`JCR-41` で日付だけの字と読む字（時差か前後の空白を持つ字を含む）なら、段 `JCS-3` は、写す値の代わりに、`JCR-41` で読んだ瞬間を `YYYY-MM-DDTHH:MM:SS` で書くこと。読み手は、日付だけの値を開始の側ではその日の稼働の始まり、終わりの側ではその日の稼働の終わりと読むので、字を写すと、長さ 0 分のはずの実績が 1 日の長さになる。
  - 根拠: `JCA-1`〜`JCA-5`・`JCA-7`・`JCA-9` の値と、マイルストーンの `JCA-6` の値は、GRS 本体の仕様の 表 T-762 の `MR-5`〜`MR-7`（MSPDI の読み込みの補い。BGQA135 の問 4-14-5）と同じである。ただし、マイルストーンの実績開始日が実績終了日より前の日にあるとき、`MR-6` は実績開始日を実績終了日に置き換え、`JCA-1` は実績開始日を書き換えない —— 変換は、ファイルに既にある実績の日付を書き換えない（`IMPS-2290`）。時刻が 0:00 のタスクの補いも `MR-7` と同じ値にする —— 長さが 0 分の実績を画面でどう見せるかは、GRS 本体の仕様が決める。
  - 表 T-762 の `MR-14` が除くタスクを、変換は残す（`CR-955` の決定 2。BGQA144 の問 1 の a、`JDG-5045`）。残す形は 4 つある: `start` が実績の終わりより後のタスク（`JCA-6`・`JCA-8`）、完了率だけのマイルストーン（`JCA-10`）、実績終了日の無い着手済みのマイルストーン（`JCA-2`・`JCA-4`・`JCA-8`）、`actualFinish` か `stop` が `actualStart` より前のタスク（`JCA-1`・`JCA-2`）。
- `JCR-38` 完了率からの実績最終日 —— 段 `JCS-3` は、`JCA-3`・`JCA-9` の `actualStop` を、表 7 で決めた実績開始日から `round(予定の期間（分） × percentComplete ÷ 100)` 分の稼働時間を進めた瞬間とすること（GRS 本体の仕様の `MR-7`。`round` は小数第 1 位を四捨五入する、`IMPS-473`）。<br>段 `JCS-3` は、予定の期間を、`start` から `finish` までの稼働時間とすること。端の日が非稼働日なら、段 `JCS-3` は、端の日を稼働日の時間帯で稼働したものとして数え、間の非稼働日を数えないこと（`IMPS-460`・`IMPS-413`）。<br>段 `JCS-3` は、稼働時間を、GRS 本体の仕様の `IMPS-762` が選ぶ 1 つのプロジェクトカレンダー（`Project.calendarUid` が指すカレンダー。指す先が無ければ `isBaseCalendar` が `true` で `ordinal` が最小のカレンダー。どちらも無ければ 表 T-209 の既定）で数えること。<br>同じ稼働時間に当たる瞬間が複数あるとき、段 `JCS-3` は、最も早い瞬間を使うこと（`IMPS-421`）。<br>段 `JCS-3` は、計算した瞬間を `YYYY-MM-DDTHH:MM:SS` で書くこと。<br>もし次のどれかである場合、段 `JCS-3` は、`JCA-3`・`JCA-9` の `actualStop` に、書く実績開始日と同じ瞬間を書くこと: 計算した分が 0 である。`start`・`finish`・実績開始日のどれかを `JCR-41` で読めない。カレンダーに稼働時間が無い。計算した瞬間が GRS 本体の仕様の 表 T-214 の範囲を外れる（`JCR-43` が書き換える `2150-01-01T00:00:00` を除く）。<br>段 `JCS-3` は、GRS が `IMPS-412` に従って実績開始日と書いた `actualStop` から数える実績の長さが、進めた分と等しくなる `actualStop` を書くこと。
- `JCR-39` 設定と列の名 —— 段 `JCS-3` は、`documentSettings.scheduleCanvasElements` の `isPercentCompleteLabelVisible` を、同じ位置のキー `isActualToPlannedDurationLabelVisible` に替え、値を変えないこと（GRS 本体の仕様の `IMPS-2291`）。<br>段 `JCS-3` は、`documentSettings.tableWindows` のすべての窓の `columnFilters[].column` と `columnSort.column` の値 `percentComplete` を、`actualToPlannedDurationPercent` に替えること。<br>段 `JCS-3` は、`documentSettings.tableWindows.searchWindow` の `columnFilters` から、`column` が `progressStatus` のフィルターを外すこと。
- `JCR-40` 実績の換算の注 —— 段 `JCS-3` は、次のときに変換の注を出し、当たったタスクの uid を添えること（uid の添え方は `JCS-1` の注と同じ。1 つの注に当たったタスクは 1 行にまとめる）。段 `JCS-3` は、変換の注を、`JCR-33` と `JCR-35` の注の後に、下の表の行の順で並べること。<br>段 `JCS-3` は、キーの名だけを換えたとき、`JCR-39` の換算をしたとき、`resumeValid` を外したとき、変換した後の予実期間比と同じ `percentComplete` を外したとき、未着手のタスクの `percentComplete` の値 `0` を外したとき、対象の換算についての注を出さないこと。<br>進捗の値が変わるとき、段 `JCS-3` は、N3 か N6 を必ず出すこと —— `1.x` の `GRS` も、開くときに完了率を日付から数え直し、値が変わったタスクの件数を知らせていた。

  | 注 | 出すとき | 文 |
  |---|---|---|
  | N1 | `JCA-5`〜`JCA-9` を使った | `A task had progress but no Actual Start. The converter set the Actual Start to the Planned Start. For a milestone without a duration, or if the Planned Start was later than the Actual Finish (or than the Actual Stop, if the task had no Actual Finish), the converter set the Actual Start to the Actual Finish or the Actual Stop` |
  | N2 | `JCA-3`・`JCA-4`・`JCA-9` を使った | `A started task had no Actual Stop. The converter calculated the Actual Stop from the % Complete. If the % Complete was missing or 0, or if the converter could not calculate the Actual Stop from the % Complete, the converter set the Actual Stop to the Actual Start` |
  | N3 | `JCA-10` を使ったタスクの、0 より大きい `percentComplete` を外した | `DATA LOSS: A task had a % Complete but no actual dates, and the converter could not calculate dates from the % Complete, because the task is a milestone without a duration or the % Complete is over 100. The converter removed the % Complete and kept the task as not started` |
  | N4 | `resume` を `plannedResume` に書かずに外した（未着手・完了のタスクと、`resumeValid` が `false` のタスク） | `DATA LOSS: The converter removed the Resume Date of a task, because only a suspended task with a confirmed Resume Date can have a Planned Resume` |
  | N5 | `JCA-1`・`JCA-5`・`JCA-6` を使ったタスクの、`actualFinish` と違う瞬間の `stop` を外した（瞬間は `JCR-41` で読む。どちらかを読めないときは、字が違えば違う瞬間とする） | `DATA LOSS: The converter removed the Actual Stop of a finished task, because a finished task has only an Actual Start and an Actual Finish` |
  | N6 | 着手済みのタスクの、変換した後の予実期間比と違う `percentComplete` を外した | `DATA LOSS: The converter removed the % Complete of a started task, because the % Complete was different from the Actual to Planned Duration. GRS calculates the Actual to Planned Duration from the dates of the task` |
  | N7 | `JCR-42` でタスクか前回予定の終わりの側の列に時刻を書いた | `The finish or another end date of a task, or a date of a milestone, had no time. The converter wrote the time when the published beta ended the day, so the length of the task stays the same. If the written time is 00:00 of the next day, GRS shows the next day as the date` |
  | N8 | `JCR-42` で `statusDate` に時刻を書いた（uid は添えない） | `The status date had no time. The converter wrote the time when the published beta ended the day. If the written time is 00:00 of the next day, GRS shows the next day as the date` |

  N6 の「予実期間比」は、変換した後の日付から GRS 本体の仕様の `FR-012`（`IMPS-460`〜`IMPS-462`・`IMPS-473`・`IMPS-474`・`IMPS-486`）が求める値である。`milestone` が `true` のタスクの予定の期間は、期間のあるマイルストーンでも 0 分である（`IMPS-461`）。

  N1〜N6 の文は、オーナーが決めた文である（BGQA144 の問 2 の a、`JDG-5046`）。

  N7・N8 の文は、オーナーが決めた文である（BGQA152 の問 3 の a）。前回予定に時刻を書いたとき、N7 は、前回予定が指すタスクの uid を添える。

- `JCR-6` 元の版から先の版へは、表 2 の段を古い順に 1 つずつ当てる。1 つの段が断れば、そこで止めて変換全体を断る（断った段の英語の理由を出す）。変換の注は段の順につないで 1 つの並びにする。
- `JCR-7` 変換器は、先の版に、最新の版だけを選ばせること（`JDG-4335`、`CR-906` の 0 節 ③ の 1、`CR-943`） —— 最新でない `grsJsonVersion` の版（`1.0.0`）へ変換しても、今の GRS は開けない。<br>もし元の版が最新の版である場合、変換器は、変換せずに `JCW-20` を出すこと（コマンドは `skipped`）。
- `JCR-1` ページとコマンドは、同じ入力ファイルと同じ先の版から、バイト単位で同じ出力を作る。
- `JCR-8` 出力のファイル名は「元の名から末尾の `.json` を除いたもの」＋「`.`」＋「先の版の名」＋「`.json`」である（`JDG-4334`）。末尾の `.json` は大文字小文字を問わず除く。<br>`.json` を除いた名の末尾が「`.`」＋「表 1 の版の名」のとき、末尾の「`.`」と版の名も除く（先の版の名が元の版の名に代わる）。末尾が `.json` でなければ元の名をそのまま使う。例:

  | 元の名 | 先の版 | 出力の名 |
  |---|---|---|
  | `plan.json` | `2.0.0` | `plan.2.0.0.json` |
  | `Plan.JSON` | `2.0.0` | `Plan.2.0.0.json` |
  | `plan.1.0.0.json` | `2.0.0` | `plan.2.0.0.json`（前の変換のページが書いた `1.0.0` の文書） |
  | `plan` | `2.0.0` | `plan.2.0.0.json` |

- `JCR-9` 出力の中身は、変換した文書を `JSON.stringify(doc, null, 2)` で書き、最後に改行 1 つ（`\n`）を付けたもの。文字コードは UTF-8、BOM を付けない。
- `JCR-10` 入力の先頭の BOM（U+FEFF）は読む前に外す。入力ファイルは決して書き換えない。

## 4. ページ

- `JCR-11` ページは `docs/grs-json-converter/index.html` の 1 ファイルで、`https://goodrelax.github.io/gr-scheduler/grs-json-converter/` に出る（`JDG-4331`。`docs/` は Pages の作業が丸ごと写す）。
- `JCR-12` ページはどこにも通信しない。`Content-Security-Policy` は `default-src 'none'` で、ページ自身の style と script だけをハッシュで許し、`base-uri 'none'`・`form-action 'none'` を付ける。外のフォント・画像・スクリプトを読まない。GitHub と Node.js への案内は普通のリンク（新しいタブ、`rel="noreferrer noopener"`）で、ファイルの中身を運ばない。
- `JCR-13` ページは保存して PC から（`file://` で）開いても同じに動く。
- `JCR-14` ページはファイルを一度に 1 つだけ読む（`JDG-4336`）。複数を落とされたら最初の 1 つだけを読む。ページの外（落とし場所の外）にファイルを落としても、ブラウザがそのファイルを開いてページを離れることはない。
- `JCR-15` 字は本文 16px・行間 1.7。字の書体の並びは、日本語の字を日本語の書体で出すために、表 T-206 の `S-246` の 5 番目から 9 番目の書体を含む。どの字も 12px より小さくしない。明るい配色と暗い配色（`prefers-color-scheme`）の両方を持つ。

**表 3 —— ページの部品**（上から順）

| ID | 部品 | 中身 |
|---|---|---|
| `JCP-1` | 上の帯 | 左に「GoodRelax Scheduler」とページの名（`JCW-1`）。右上に言語のタブ「English」「日本語」（`JCR-16`） |
| `JCP-2` | 見出しと目的 | 見出し `JCW-2`、目的の 2 段落 `JCW-3`・`JCW-4` |
| `JCP-3` | アップロードしない旨 | 盾の印と `JCW-5`。目立つ枠に置く |
| `JCP-4` | 手順 1: ファイルを落とす | 見出し `JCW-6`。落とし場所（`JCW-7`）と、ファイルを選ぶボタン（`JCW-8`、`.json` を選ばせる） |
| `JCP-5` | 手順 2: 版を確かめ、先の版を選ぶ | 見出し `JCW-9`。ファイルを読む前は `JCW-10`。読んだ後は、ファイル名（札 `JCW-11`）、ファイルの版（札 `JCW-12`、値 `JCW-15` か `JCW-18`）、先の版の選択（札 `JCW-13`、選択肢は `JCR-7` の版、各々 `JCW-15` か `JCW-18` の形、既定は最新の版）。変換できないときは、その理由の語（`JCW-20`〜`JCW-24`） |
| `JCP-6` | 手順 3: ダウンロード | 見出し `JCW-14`。ボタン `JCW-16`。その下に出力のファイル名（札 `JCW-17`、値 `JCR-8`）。押した後に結果の語（`JCW-25` か `JCW-26`）と変換の注（`JCR-19`） |
| `JCP-7` | 詳しく知りたいとき | 見出し `JCW-30`、`JCW-31`。GitHub の変換スクリプトのフォルダの README.md（`https://github.com/GoodRelax/gr-scheduler/blob/main/tools/grs-json-converter/README.md`）と、フォルダ（`https://github.com/GoodRelax/gr-scheduler/tree/main/tools/grs-json-converter`）へのリンク |
| `JCP-8` | PC でまとめて変換する | 見出し `JCW-32`、`JCW-33`。手順 3 つ（`JCW-34`〜`JCW-36`）と、コマンドの例 `node tools/grs-json-converter/grs-json-convert.mjs --to 2.0.0 --out converted old-files`、その説明 `JCW-37`、`JCW-38` |
| `JCP-9` | 末尾 | `JCW-39` |

- `JCR-16` 言語は英語と日本語。右上のタブで切り替え、選んだ言語をブラウザに覚える（`localStorage` の鍵 `grs-converter-lang`。覚えられなくてもページは使える）。開いたときの言語は、URL の `?lang=en` か `?lang=ja` があればそれ、無ければ覚えた言語、それも無ければ英語。切り替えると、表 4 のすべての語（手順 2・3 の、ファイルを読んだ後に出る語を含む）がその言語になる。ページの題（`<title>`）も `JCW-2` に替わる。
- `JCP-5` のファイルの版と先の版の値は、判じるキーが `grsJsonVersion` の版なら `JCW-18`（ファイルの版ではファイルの `grsJsonVersion` の値を、先の版の選択肢では表 1 の判じる値を差し込む）、ほかの版なら `JCW-15` とする。⭐ 表 1 の `JCV-3`・`JCV-4` の画面の名（「GRS JSON 1.x」・「GRS JSON 2.x」）は、`JCW-18` を使うのでページには出ない。`JCR-31` の文が使う。写しの `label` を空にしない（`checkVersionTable` が空を拒む）ために持つ。
- `JCR-17` 手順 2・3 は、変換できるファイルを読むまで押せない見た目にし、ダウンロードのボタンは押せない。
- `JCR-18` ダウンロードのボタンを押すと、`JCR-6` で変換し、通れば `JCR-8` の名・`JCR-9` の中身のファイルをダウンロードさせて `JCW-25` を出す。断られれば何もダウンロードさせず、`JCW-26` に段の英語の理由をつないで出す。先の版を選び直すと、前の結果の語と注は消える。
- `JCR-19` 変換の注は英語のまま並べる。1 件以上あれば、件数を入れた見出し `JCW-27` の、開け閉めできる並びにする（初めは閉じる）。0 件なら `JCW-28` を 1 行出す。
- `JCR-20` 新しいファイルを読むと、前のファイルの状態（版・選択・結果・注）はすべて消える。

**表 4 —— ページの語**（`{ }` はページが差し込む値）

| ID | 英 | 日 |
|---|---|---|
| `JCW-1` | GRS JSON Version Converter | GRS JSON バージョンコンバーター |
| `JCW-2` | GRS JSON Version Converter | GRS JSON バージョンコンバーター |
| `JCW-3` | Converts a GRS JSON file of GoodRelax Scheduler (GRS) into the format of another version. | GoodRelax Scheduler（GRS）の GRS JSON のファイルを、別のバージョンの形式に変換します。 |
| `JCW-4` | A GRS opens only a GRS JSON file in a format that the GRS can read. The current GRS does not open a file saved by the alpha GRS, a file saved by the early beta GRS, or a file saved by a beta GRS before GRS JSON 2.0.0 (a GRS JSON 1.x file): convert the file to GRS JSON 2.0.0 on the converter page first, and then open the converted file in the GRS. | GRS は、GRS が読める形式の GRS JSON のファイルだけを開きます。今の GRS は、α 版と先行 β 版の GRS が保存したファイルと、GRS JSON 2.0.0 より前の β 版の GRS が保存したファイル（GRS JSON 1.x）を開けません。変換ページで GRS JSON 2.0.0 に変換してから、変換したファイルを GRS で開いてください。 |
| `JCW-5` | **Your file is not uploaded.** The conversion runs only inside your browser. The page sends nothing to any server, and the file stays on your PC. | **ファイルはサーバーにアップロードしません。**変換はすべてあなたのブラウザーの中で行います。ページはどのサーバーにも何も送らず、ファイルはあなたの PC から出ません。 |
| `JCW-6` | Drop your GRS JSON file | GRS JSON のファイルをドロップする |
| `JCW-7` | Drop a GRS JSON file (.json) here, or pick the file with the button. | GRS JSON のファイル（.json）をここにドロップするか、ボタンで選んでください。 |
| `JCW-8` | Pick a file | ファイルを選ぶ |
| `JCW-9` | Check the version and choose the target | バージョンを確かめて、変換先のバージョンを選ぶ |
| `JCW-10` | The versions appear here when you drop a file. | ファイルをドロップすると、ここにバージョンが出ます。 |
| `JCW-11` | File | ファイル |
| `JCW-12` | Version of the file | ファイルのバージョン |
| `JCW-13` | Convert to | 変換先のバージョン |
| `JCW-14` | Download the converted file | 変換したファイルをダウンロードする |
| `JCW-15` | {画面の名（英）} ({判じるキー} {判じる値}) | {画面の名（日）}（{判じるキー} {判じる値}） |
| `JCW-16` | Convert and download | 変換してダウンロード |
| `JCW-17` | File name: | ファイル名: |
| `JCW-18` | GRS JSON {ファイルの grsJsonVersion の値} | GRS JSON {ファイルの grsJsonVersion の値} |
| `JCW-20` | The file is already the newest version. The file needs no conversion: open the file in the GRS unchanged. | ファイルはもう最新のバージョンです。変換は要りません。そのまま GRS で開いてください。 |
| `JCW-21` | The converter page does not know the version of the file ({キー} {値}). The version may be newer than the converter page: use the newest converter page. | 変換ページはファイルのバージョンを知りません（{キー} {値}）。変換ページより新しいバージョンかもしれません。最新の変換ページを使ってください。 |
| `JCW-22` | The file is not a GRS JSON file: the file has none of grsJsonVersion, schemaVersionUtc, or schemaVersion. | ファイルは GRS JSON ではありません（grsJsonVersion も schemaVersionUtc も schemaVersion もありません）。 |
| `JCW-23` | The file is not JSON: {ブラウザの英語の理由} | ファイルは JSON ではありません: {ブラウザの英語の理由} |
| `JCW-24` | The file could not be read. | ファイルを読めませんでした。 |
| `JCW-25` | Converted and downloaded. Open the downloaded file in the GRS. | 変換してダウンロードしました。ダウンロードしたファイルを GRS で開いてください。 |
| `JCW-26` | The file could not be converted. The reason (in English): {理由} | 変換できませんでした。理由（英語）: {理由} |
| `JCW-27` | What the conversion changed ({件数}, in English) | 変換で変えたこと（{件数} 件、英語） |
| `JCW-28` | The conversion changed nothing beyond the format. | 形式のほかに変えたことはありません。 |
| `JCW-30` | Details | 詳しく知りたいとき |
| `JCW-31` | The conversion scripts, the rules of each conversion and how to report a problem are in the converter folder of the GoodRelax Scheduler repository on GitHub. Read README.md in the converter folder first. | 変換スクリプト、変換ごとの決まり、不具合の知らせ方は、GitHub の GoodRelax Scheduler のリポジトリの、変換スクリプトのフォルダにあります。まず変換スクリプトのフォルダの README.md を読んでください。 |
| `JCW-32` | Convert many files at once on your PC | たくさんのファイルを PC でまとめて変換する |
| `JCW-33` | If you have many files, you can run the same conversion on your own PC for a whole folder. The PC conversion works without the converter page and without a network. | ファイルが多いときは、同じ変換をあなたの PC で、フォルダごとまとめて実行できます。変換ページもネットワークも要りません。 |
| `JCW-34` | Install Node.js (version 20 or later). | Node.js（バージョン 20 以上）をインストールします。 |
| `JCW-35` | On the GitHub page of the repository, press **Code** and then **Download ZIP**, and unpack the ZIP. You need no git. | GitHub のリポジトリのページで **Code** → **Download ZIP** を押し、ZIP を展開します。git は要りません。 |
| `JCW-36` | Open a terminal in the unpacked folder and run: | 展開したフォルダでターミナルを開き、次を実行します: |
| `JCW-37` | The command converts every .json in old-files to GRS JSON 2.0.0 and writes the converted files into converted. The command does not change the original files. | コマンドは、old-files の中のすべての .json を GRS JSON 2.0.0 に変換し、converted に書きます。コマンドは元のファイルを変えません。 |
| `JCW-38` | The options and the messages are described in the README.md of the converter folder. | オプションとメッセージの説明は、変換スクリプトのフォルダの README.md にあります。 |
| `JCW-39` | GRS JSON Version Converter. The converter page works offline: you can also save the converter page and open the saved page from your PC. | GRS JSON バージョンコンバーター。変換ページは通信しません。保存して PC から開いても使えます。 |

`JCW-34` の「Node.js」は `https://nodejs.org/` へのリンク、`JCW-31` の「README.md」は `JCP-7` の README.md へのリンクにする。`JCW-26` の理由と変換の注は、段が出した英語をそのまま入れる。段が断らずに例外で止まったときの理由は `The converter stopped on an unexpected value: {例外の文}` とする。

- `JCR-21` ページは `build_converter_page.py` が書く生成物で、手で直さない。スクリプトは `alpha-to-beta.mjs`（ほかの段も足せば同じく）と `grs-json-versions.mjs` から `export` を外して 1 つの普通のスクリプトに入れ、`grs-json-versions.json` の中身を差し込み、CSP のハッシュを数える。`python tools/grs-json-converter/build_converter_page.py --check` は、ページか `grs-json-versions.json` が今の元から書いたものと 1 バイトでも違えば、その名を出して終了コード 1 で終わる。

## 5. バッチのコマンド

```
node tools/grs-json-converter/grs-json-convert.mjs [--to <版の名>] --out <フォルダ> [--overwrite] <入力>...
node tools/grs-json-converter/grs-json-convert.mjs --help
```

- `JCR-22` コマンドは Node.js 20 以上で動き、`npm install` を要さない（Node.js の標準の部品だけを使う）。通信しない。中身を読むのは `tools/grs-json-converter/` の中のファイルと入力だけで、このフォルダだけを取り出して置いても動く。出力の名のファイルは、中身を読まず、番号・所有者・権限だけを読む（`JCR-44`・`JCR-48`・`JCR-49`）。
- `JCR-23` 画面に出す文は英語だけ（端末の文字コードに依らないよう ASCII）。

**表 5 —— オプションと入力**

| ID | 書き方 | 意味 |
|---|---|---|
| `JCB-1` | `--to <版の名>` | 先の版。最新の版の名（`2.0.0`）。省けば最新の版。表 1 に無い名と、変換先でない版の名（`JCR-31`）は使い方の誤り |
| `JCB-2` | `--out <フォルダ>` | 出力を書くフォルダ。必ず要る。無ければ作る |
| `JCB-3` | `--overwrite` | 出力の名のファイルが既にあれば置き換える。無ければ、既にあるファイルは置き換えず、その入力を `failed` にする |
| `JCB-4` | `<入力>...` | 1 つ以上のファイルかフォルダ。フォルダなら、その直下の名が `.json` で終わる（大文字小文字を問わない）ファイル（下のフォルダには入らない）。入力の順に、フォルダの中は名の順に処理する。同じ道が 2 度出たら 1 度だけ処理する。1 つのファイルを指す 2 つの名（リンク）は、名ごとに 1 つずつ変換する（`CR-989`） |
| `JCB-5` | `--help` | 使い方を出して終了コード 0 で終わる。ほかのオプションは見ない |

- `JCR-24` 使い方の誤り（`--out` が無い、入力が無い、知らないオプション、`--to` の名が表 1 に無い、`--to` の名が表 1 にあるが変換先でない版の名（`alpha`・`beta`・`1.0.0`）、入力の道が無い）は、どのファイルも書く前に見つけ、理由と使い方を標準エラーに出して終了コード 2 で終わる。
- `JCR-31` もし `--to` の名が表 1 にあり、変換先でない版の名である場合、コマンドは、どのファイルも書かずに、標準エラーに `--to {名}: the converter only reads {画面の名（英語）} files and writes no {画面の名（英語）} files. Use --to {最新の版の名}.` と使い方を出し、終了コード 2 で終わること（例 `--to 1.0.0: the converter only reads GRS JSON 1.x files and writes no GRS JSON 1.x files. Use --to 2.0.0.`）。
- `JCR-25` 入力ごとに、版を判じ（`JCR-4`）、`JCR-6`・`JCR-7` で変換し、`--out` の中に `JCR-8` の名・`JCR-9` の中身で書く。次のときはその入力を `failed` にして書かず、次の入力へ進む: JSON でない・読めない・GRS JSON でない・知らない版・先の版より新しい版（古い版へは変換しない）・段が断った・出力の名が既にあり `--overwrite` が無い・同じ実行の中で別の入力が同じ出力の名を使った・出力の名のファイルが入力のどれかと同じファイル（`JCR-44`）・書けない（`JCR-46`・`JCR-49`・`JCR-50`。理由の文は `JCR-51`〜`JCR-53`）。
- `JCR-44` 入力を守る —— もし出力の名のファイルが、コマンドに渡した入力のどれかと同じファイルである場合、コマンドは、変換中の入力を `failed` にすること。<br>もし出力の名のファイルが、コマンドに渡した入力のどれかと同じファイルである場合、コマンドは、出力の名のファイルを元のまま残すこと。<br>コマンドは、次のどちらかに当たる 2 つを同じファイルと見る: 2 つの道が同じ。リンクをたどった先の 2 つのファイルの、デバイス番号とファイル番号の組が同じ（ファイル番号が 0 のファイルでは、リンクをたどった先の道が同じ）。<br>コマンドは、処理を終えた入力と、まだ処理していない入力の両方と照らす。<br>`--overwrite` がある場合、出力の名のファイルが、入力と無関係なファイルを指すリンクであるとき、コマンドは、リンクを新しい出力に置き換えること（リンクの先のファイルは変わらない。リンクの先がフォルダのときは `JCR-50`）。
- `JCR-45` 全体を書いてから置き換える —— `--overwrite` がある場合、変換した文書を書くとき、コマンドは、出力と同じフォルダの一時ファイルに文書の全体を書くこと。<br>一時ファイルに文書の全体を書き終えたとき、コマンドは、一時ファイルの名を出力の名に替えること。
- `JCR-46` 前の出力を残す —— `--overwrite` がある場合、もし一時ファイルを作るか、書くか、閉じるか、一時ファイルの名を替えるところで失敗した場合、コマンドは、前の出力を元のまま残すこと。<br>`--overwrite` がある場合、もし一時ファイルを作るか、書くか、閉じるか、一時ファイルの名を替えるところで失敗した場合、コマンドは、変換中の入力を `failed` にすること。<br>失敗は、ディスクの容量が足りないときと、Windows でほかのプログラムが前の出力を開いているときを含む。
- `JCR-47` 書きかけを残さない —— もし出力を書くか、閉じるか、一時ファイルの名を替えるところで失敗した場合、コマンドは、書きかけのファイル（`--overwrite` があれば一時ファイル、無ければ新しい出力）を消すこと。<br>一時ファイルの名は `.grs-<乱数>.tmp` である。コマンドが強制終了や停電で止まると一時ファイルが残りうるが、名が `.json` で終わらないので、後の実行は一時ファイルを入力に取らない（`JCB-4`）。<br>`--overwrite` の無い実行が強制終了や停電で止まると、書きかけの出力が出力の名のまま残りうる。後の実行は、書きかけの出力を既にある出力として断る。人は、書きかけの出力を消すか `--overwrite` を付けて、変換し直せる。
- `JCR-48` 所有者と権限を引き継ぐ —— `--overwrite` がある場合、前の出力を置き換えるとき、コマンドは、前の出力の所有者・グループ・権限（読み・書き・実行の 9 ビット）を新しい出力に付けること。<br>所有者かグループを付けられないときは、`JCR-46` の失敗として扱う。Windows では、新しい出力はフォルダのアクセス権に従う。
- `JCR-49` 読み取り専用の出力 —— `--overwrite` がある場合、もしコマンドを動かす人が前の出力に書き込めない場合、コマンドは、前の出力を元のまま残すこと。<br>`--overwrite` がある場合、もしコマンドを動かす人が前の出力に書き込めない場合、コマンドは、変換中の入力を `failed` にすること。
- `JCR-50` 出力の名のフォルダ —— `--overwrite` がある場合、もし出力の名にフォルダか、フォルダを指すリンクがある場合、コマンドは、フォルダとリンクを元のまま残すこと。<br>`--overwrite` がある場合、もし出力の名にフォルダか、フォルダを指すリンクがある場合、コマンドは、変換中の入力を `failed` にすること。
- `JCR-51` ほかのプログラムが開いている出力の理由 —— `--overwrite` がある場合、OS が Windows の場合、もし一時ファイルの名を前の出力の名に替えるところで `EPERM`・`EACCES`・`EBUSY` の失敗が起きた場合、コマンドは、`failed` の行の理由に `the output {出力の道} could not be replaced; another program may have the file open. Close the file and run the command again. The previous output is unchanged. ({OS が返した訳})` を書くこと。
- `JCR-52` ほかの利用者が所有する出力の理由 —— `--overwrite` がある場合、前の出力の所有者が別の利用者である間、もし新しい出力に前の出力の所有者を付けるところで `EPERM` の失敗が起きた場合、コマンドは、`failed` の行の理由に `the output {出力の道} could not be replaced; another user owns the file. Choose another folder with --out, or delete the file, then run the command again. The previous output is unchanged. ({OS が返した訳})` を書くこと。
- `JCR-53` ほかの訳の理由 —— もし出力を書けない訳が `JCR-51` と `JCR-52` のどちらにも当たらない場合、コマンドは、`failed` の行の理由に `the output {出力の道} could not be written: {OS が返した訳}` を書くこと。

  ```gherkin
  Feature: バッチのコマンドは入力と前の出力を守る（CR-989）

    Background:
      Given 人は、古い版の plan.json と later.json をこの順に入力に渡す

    @JCR-44
    Scenario: SCN-900 出力の名が変換中の入力へのハードリンクなら断る
      Given 出力の名のファイルは、plan.json へのハードリンクである
      When 人は `--overwrite` を付けてコマンドを動かす
      Then コマンドは plan.json を `failed` にし、plan.json の中身は変わらない
      And コマンドは later.json を変換する

    @JCR-44
    Scenario: SCN-901 出力の名が後の入力と同じファイルなら断る
      Given plan.json の出力の名のファイルは、later.json と同じファイルである
      When 人は `--overwrite` を付けてコマンドを動かす
      Then コマンドは plan.json を `failed` にし、later.json の中身は変わらない
      And コマンドは later.json を、元の中身から変換する

    @JCR-46 @JCR-47
    Scenario: SCN-902 書く途中で失敗したら前の出力を残す
      Given plan.json の前の出力がある
      And ディスクの容量は、plan.json の出力を 1 バイト書いたところで尽きる
      When 人は `--overwrite` を付けてコマンドを動かす
      Then コマンドは plan.json を `failed` にし、前の出力の中身は変わらない
      And フォルダに一時ファイルは無い
      And コマンドは later.json を変換する

    @JCR-46 @JCR-47
    Scenario: SCN-903 名を替えられなければ前の出力を残す
      Given plan.json の前の出力を、ほかのプログラムが開いていて、名を替えられない
      When 人は `--overwrite` を付けてコマンドを動かす
      Then コマンドは plan.json を `failed` にし、前の出力の中身は変わらない
      And フォルダに一時ファイルは無い
      And コマンドは later.json を変換する

    @JCR-45 @JCR-48
    Scenario: SCN-904 前の出力を新しい出力の全体で置き換える
      Given plan.json の前の出力があり、前の出力の権限は既定の権限と違う
      When 人は `--overwrite` を付けてコマンドを動かす
      Then コマンドは plan.json を `converted` にし、出力は plan.json を変換した中身の全体である
      And 出力の権限は前の出力の権限と同じである
      And フォルダに一時ファイルは無い

    @JCR-47
    Scenario: SCN-930 --overwrite の無い書き込みが途中で失敗したら、書きかけの出力を消す
      Given plan.json の前の出力は無い
      And ディスクの容量は、plan.json の出力を 1 バイト書いたところで尽きる
      When 人は `--overwrite` を付けずにコマンドを動かす
      Then コマンドは plan.json を `failed` にし、フォルダに plan.json の出力は無い
      And コマンドは later.json を変換する

    @JCR-46 @JCR-48
    Scenario: SCN-931 前の出力の所有者を付けられなければ前の出力を残す
      Given plan.json の前の出力は別の人が所有し、人は新しい出力に別の人を所有者として付けられない
      When 人は `--overwrite` を付けてコマンドを動かす
      Then コマンドは plan.json を `failed` にし、前の出力の中身は変わらない
      And フォルダに一時ファイルは無い

    @JCR-49
    Scenario: SCN-932 読み取り専用の前の出力は置き換えない
      Given plan.json の前の出力は読み取り専用である
      When 人は `--overwrite` を付けてコマンドを動かす
      Then コマンドは plan.json を `failed` にし、前の出力の中身は変わらない
      And コマンドは later.json を変換する

    @JCR-50
    Scenario: SCN-933 出力の名がフォルダを指すリンクなら断る
      Given plan.json の出力の名に、フォルダを指すリンクがある
      And later.json の道は、フォルダを指すリンクを通る
      When 人は `--overwrite` を付けてコマンドを動かす
      Then コマンドは plan.json を `failed` にし、リンクはフォルダを指したままである
      And コマンドは later.json を変換する

    @JCR-51
    Scenario: SCN-953 Windows でほかのプログラムが前の出力を開いているときは、閉じてやり直すように伝える
      Given コマンドは Windows で動く
      And plan.json の前の出力を、ほかのプログラムが開いていて、名を替えられない
      When 人は `--overwrite` を付けてコマンドを動かす
      Then plan.json の `failed` の行は、ほかのプログラムがファイルを開いているかもしれないことと、閉じてやり直すことと、前の出力が変わっていないことを伝える
      And 前の出力の中身は変わらない

    @JCR-52
    Scenario: SCN-954 ほかの利用者が前の出力の所有者であるときは、別のフォルダか削除を伝える
      Given コマンドは Linux で動く
      And plan.json の前の出力は別の人が所有し、人は新しい出力に別の人を所有者として付けられない
      When 人は `--overwrite` を付けてコマンドを動かす
      Then plan.json の `failed` の行は、ほかの利用者がファイルの所有者であることと、`--out` で別のフォルダを選ぶかファイルを削除することと、前の出力が変わっていないことを伝える
      And 前の出力の中身は変わらない

    @JCR-53
    Scenario: SCN-955 ほかの訳で書けないときは、OS の訳を書けなかった文で伝える
      Given コマンドは Windows で動く
      And plan.json の前の出力がある
      And ディスクの容量は、plan.json の出力を 1 バイト書いたところで尽きる
      When 人は `--overwrite` を付けてコマンドを動かす
      Then plan.json の `failed` の行は `the output {出力の道} could not be written:` と OS の訳を持つ
      And 前の出力の中身は変わらない
  ```

- `JCR-26` 入力が既に先の版なら、書かずに `skipped` にする。
- `JCR-30` 入力の版が `JCR-28` で `JCV-4` の版と見た文書であるとき、コマンドは、`skipped` の行の版の名に、文書の `grsJsonVersion` の値を書くこと（例 `skipped   plan.json: already 2.1.0`）。
- `JCR-27` 入力ごとに標準出力へ 1 行出す。変換した入力には、その下に変換の注を 1 件 1 行で、行頭に空白 4 つを付けて出す。最後に集計を 1 行出す。

  ```
  converted <入力の道> -> <出力の道> (<注の件数> notes)
  skipped   <入力の道>: already <版の名>
  failed    <入力の道>: <英語の理由>
  <n> converted, <n> skipped, <n> failed
  ```

**表 6 —— 終了コード**

| ID | コード | とき |
|---|---|---|
| `JCB-6` | 0 | どの入力も `converted` か `skipped` だった |
| `JCB-7` | 1 | `failed` の入力が 1 つ以上あった（ほかの入力は変換して書いてある） |
| `JCB-8` | 2 | 使い方の誤り（`JCR-24`）。何も書いていない |

## 6. 前のページからの移し替え（`JDG-4332`）

| 物 | すること | 誰が |
|---|---|---|
| `docs/download/grs-json-alpha-to-beta-converter.html`（α → β だけのページ。Pages にまだ出ていない） | 消す | 実装の子セッション |
| `tools/grs-json-converter/build_converter_html.py` | 消す（`build_converter_page.py` に代わる） | 実装の子セッション |
| `tests/unit/grs-json-converter/alpha-to-beta.test.ts` の、前のページを読む試験 | 新しいページと `build_converter_page.py --check` を読むように替える | 試験の子セッション |
| `alpha-to-beta.mjs` の頭の注釈の、前のページと前のスクリプトの名 | 新しい名に替える（変換の中身は変えない） | 実装の子セッション |
| 入手のページ `docs/download/index.html` の節 `#alpha-files`（英）・`#alpha-files-ja`（日） | リンクを `https://goodrelax.github.io/gr-scheduler/grs-json-converter/` に替え、文を「GRS JSON バージョンコンバーター」のページへの案内にする | 実装の子セッション |
| GRS 本体の仕様の `S-638`（`docs/spec/_source/settings.json`。α の文書を断るときの案内 `RS-91` が指す URL） | 値を `https://goodrelax.github.io/gr-scheduler/grs-json-converter/` に替える。⚠️ 新しいページが無いうちに案内を向けると行き先が無いので、ページを入れるのと同じ変更で当てる。仕様の文を引く試験を grep して合わせる | 実装の子セッション（C4） |

**外への依存**: `S-638` を C4 で新しい URL へ替える（上の表の最後の行）。`S-638` は GRS 本体の仕様にあり、本書はその値を持たない。
