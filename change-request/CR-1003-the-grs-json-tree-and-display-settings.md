# CR-1003 —— GRS JSON にタスクグループの木を書き、行の見え方を日程のデータから分ける

> 土台は develop の `3827438d9`。オーナーの答えは BGQA185 の問 1（案B）・問 2（案J）・問 6（U）。
> 合流の記録・タスクの記録・ハッシュ・足した計画の番号（BGQA185 の問 3〜5）は、この CR に入れない。`importOrigin` の決まりは変えない。

## 0. 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-010`（AI との連携）。AI と人がファイルを読むとき、タスクグループの上下と順番を、番号を突き合わせずに読める。日程のデータと、行の見え方の設定を、ファイルの 2 つの群に分ける。

### ② レビュー観点のどの条項を当て、何が出たか

- Null Trap。「指定が無い」を、値の無いキーだけで表す。`showMode` の `automatic`、`null`、空の `children`、ID だけの行をファイルに書かない。
- OMPV（1 つの値に 1 つの意味）。`taskGroupDisplaySettings` の行は「指定がある」だけを表し、行が無いことは「初めの状態」だけを表す。「指定が空の行」という 3 つ目の状態は作れない。
- OKPN（1 つの名前に 1 種類の値）。順番は、木と配列に書いた順だけが持つ。`siblingIndex` と配列の順が食い違うファイルは作れなくなる。
- R1a（完全性）。合流の決まりに 2 つの穴があった。別の計画のタスクグループの `id` が同じとき、別の計画のタスクが今のタスクグループに混ざる。合流の後の木が 5 段を超えると、GRS は保存したファイルを開けない。`MG-22` と `MG-23` で塞いだ。

### ③ 持ち主に問わずに決めたこと（覆してよい）

決定 1。`GRS` の中の形（メモリ）は変えない。読むときに木から親と順番を作り、書くときに木を作る。コマンドの名と引数も変えない。

決定 2。`id` が同じ 2 つのタスクグループを「同じ」とみなす条件は、載るタスクが同じ・代表のタスクが同じ・名前と親が同じ・配下に同じタスクグループがある、のどれか 1 つとする（`MG-22`）。名前だけで決めると、名前を変えたタスクグループが 2 つに増える。

決定 3。`MG-22` で `id` を付け替えたことを、作成者に告げない。足したタスクグループは名前とタスクで見分けられ、`id` は画面に出ない。

決定 4。深さの上限を超える合流は、MSPDI でも断る（`MG-23`）。上限を超える木は、どのファイルから来ても保存した後に開けない。

決定 5。公開する前の `2.0.0` の形は、`scheduleData.taskGroupTree` が無いことで見分け、変換のページとコマンドが換える。`GRS` の中では換えない。`GRS` が開くファイルの形は 1 つだけになる。コマンドは、ほかの注の件数によらず、変換したことを 1 行告げる（`IMPS-2244`）—— `taskGroupTree` を書き忘れたファイルも同じ道を通り、入れ子を失うからである。`taskGroupTree` の値が null のファイルは、変換せずに断る。

決定 6。変換で、値の合わない `showMode` と `minHeightPx` は除き、変換の注を出す。木を作れない文書は断る。

決定 7。`Agent API` の `readDocument` は、ファイルと同じ形で答える（`IMPS-2438`）。AI が刊行したスキーマと答えを照らせる。命令の名・引数・値（`automatic` を含む）は変えない。

決定 8。ファイルの形と `GRS` の中の形の違いは、原稿の印 `onlyIn`（`file`・`memory`）だけで表す。同じ設定を 2 つの原稿に書かない（`ADR-007`）。

決定 9。`taskGroupDisplaySettings` の要素の `taskGroupId` が無いか UUID の形でないとき、`OP-6` で全部の指定を捨てずに、`IV-28` で断る。

決定 10。`taskGroupTree` の無い `2.0.0` の文書は、続けて開くかを問わずに `IV-26` で断り、変換のページへのリンクを付けて案内する（`IMPS-2380`）。`GRS` の中では換えない（決定 5）。

## 1. 触ってよいファイルと編集計画

触ってよいファイル: `docs/spec` の 2 章〜8 章と付録、`docs/spec/_source` の原稿と生成器、`docs/spec/_assets`（生成）、`docs/development-rules/manuscript-schemas/`、`docs/guides/schedule-to-grs-json/`、`docs/review/`（生成）、`tools/grs-json-converter/spec/`、`tools/generate_entity_types.py`・`tools/generate_document_commands.py`・`tools/generate_json_schema_validator.py`（印 `onlyIn` を読むため）、`.claude/skills/spec-graph-check/` の `source-references-exempt.txt` と `check-language-dictionary.py` の件数、`studies/82-anms-ndd-apply-plan/glossary-review/`（生成）、`docs/development-records/test-inventory.md`（生成）、本書。`src/`・`tests/`・`dist/`・変換器のコード・ほかの台帳・検査の基準線は読むだけにする。

切れ目は 4 つである。実装の席は、切れ目ごとに始められる。

| 切れ目 | 直す所 | 実装が触る所の見込み |
| --- | --- | --- |
| A 合流の不具合 | 表 T-032 の `MG-12`・`MG-22`〜`MG-24`、`RS-149`、`SCN-985`〜`SCN-988` | 合流のユースケースと断りの文 |
| B 古いファイルの変換 | `IMPS-2434`、変換の仕様の `JCS-4`・`JCR-54`〜`JCR-58`、`IMPS-2244`、`SCN-989`〜`SCN-993`、`SCN-1006`、`SCN-1007` | `tools/grs-json-converter/` |
| C 木と行の見え方 | `erd.json`、`settings.json`、読み書きの決まり、`showMode` の `automatic` をファイルに書かない直し | GRS JSON の読み書き、スキーマ、型 |
| D 遅延診断の設定の移動 | `settings.json`、`erd.json`、遅延診断の決まり | GRS JSON の読み書きの 1 つの群 |

## 2. 影響と閉路

`impact.py` と `induced.py` を、変更の前（`3827438d9`）と全部の切れ目の後で使った。

| 対象 | 参照（前） | 参照（後） |
| --- | --- | --- |
| `FR-024` | 123 | 134 |
| `FR-042` | 52 | 55 |
| `FR-056` | 92 | 99 |
| `FR-073` | 125 | 131 |
| `IV-5` | 0 | 3 |
| `MG-12` | 8 | 9 |
| `MG-18` | 1 | 2 |
| `MG-19` | 6 | 7 |
| `MG-21` | 9 | 11 |
| `MG-22` | 無い | 1 |

閉路は前も後も 2 つで、増えていない。1 つ目は `FR-024`・`FR-073` で、変わらない。2 つ目は `FR-056`・`MG-12`・`MG-19`・`MG-21` に、新しい `MG-22` が加わった。2 つ目の 5 行は 1 度にまとめて書いた。

## 3. 初見 AI レビュー

オーナーの条件（BGQA185 の問 1 の答え）に従い、この仕様を知らない AI に 2 段で見せた。1 段目は名前と値だけを載せたファイルの一部、2 段目は説明文と命令の説明である。読み手は 1 回につき 4 人（Sonnet 2、Haiku 2）で、2 回目は別の 4 人である。答えは、この CR を書いた席が仕様と照らして採点した。

### 3.1 名前だけから意味が分かるか

| 名前 | 正しく読んだ人 | 読み手が残した迷い |
| --- | --- | --- |
| `taskGroupTree` | 4 / 4 | 無い |
| `children` | 4 / 4 | 無い |
| `taskGroupId`（木の中） | 4 / 4 | 無い |
| `taskGroupDisplaySettings` | 4 / 4 | 印刷にも効くか |
| `showMode` | 4 / 4 | 行そのものか、行の中身か |
| `shown`・`hidden`・`hiddenUntilZoomIn` | 4 / 4 | どのズームか |
| `minHeightPx` | 4 / 4 | 倍率で変わるか |
| `pinnedTaskGroupIds` | 4 / 4 | 元の場所にも残るか |
| `delayDiagnosisSettings` | 4 / 4 | 無い |
| `parentTaskProgressToleranceWorkingDays` | 1 / 4 | 3 人が「親タスクの進捗が遅れてよい日数」と読んだ |

`parentTaskProgressToleranceWorkingDays` は、オーナーが `JDG-3738` で選んだ名である。別の 4 人に `parentChildTaskProgressGapToleranceWorkingDays` だけを見せると、4 人とも「親と子の進捗の差を許す日数」と読んだ。改名はオーナーに問う。答えが出るまで今の名を使う。

### 3.2 説明を見て処理方法が分かるか

| 問い | 1 回目 | 直した所 | 2 回目 |
| --- | --- | --- | --- |
| タスクグループを木の中で動かす書き方 | 4 / 4 | ピン止めしたタスクグループも動かせることを書いた（2 人が迷った） | 4 / 4 |
| 空の `children`、ID だけの行、同じ ID の 2 行 | 4 / 4 | — | — |
| 木に載っていないタスクグループがあるファイル | 4 / 4 | — | — |
| 見え方を初めの状態に戻す | 4 / 4 | — | 4 / 4 |
| `hiddenUntilZoomIn` の後に残る物 | 2 / 4（`showMode` が消えることは 4 / 4） | 行も消えることを書いた | 4 / 4 |
| 行の高さの下限 | 4 / 4 | — | — |
| ピン止めしたタスクグループを描く場所 | 問わなかった | 上端に描き、元の場所に描かないことを書いた | 4 / 4 |
| 遅延診断の設定が無いとき | 2 / 4 | 既定値を使うことを書いた | 4 / 4 |
| 許す日数の数え方 | 4 / 4 | 比べる日付と範囲を書いた | 4 / 4 |
| タスクの順番 | 4 / 4 | — | — |
| `moveTaskGroup` の書き方 | 4 / 4 | `siblingIndex` を、動かす物を抜いた並びで数えることを書いた | 4 / 4 |
| ファイルに無い `showMode` と命令の `automatic` の対応 | 2 / 4（2 人は推測と断った） | `readDocument` の説明に対応を書いた | 4 / 4 |

2 回目の後に、`siblingIndex` の数え方、`orderedTaskGroupIds` に兄弟を全部挙げること、行が無いとき `taskGroupDisplaySettings` を書かないこと、許す日数の言い方、遅延診断の設定を読む所と書く命令の対応を直した。3 回目は、直した説明だけを別の 4 人（Sonnet 2、Haiku 2）に見せた。

| 問い | 3 回目 | 直した所 |
| --- | --- | --- |
| 兄弟の欠けた並べ直しを断ること | 4 / 4 | — |
| 最後の行を消した後の `documentSettings` | 4 / 4 | — |
| 遅延診断の許す日数を変える命令と、読む所 | 4 / 4 | — |
| 許す日数で比べる相手が、子を持たない配下のタスクだけであること | 4 / 4（3 人は推測と断った） | 「どの深さでも」と書いた |
| `siblingIndex` の数え方 | 4 / 4（問いの「below」を 3 人が「子」、1 人が「兄弟の後」と読み、どちらの読みでも正しい番号を書いた） | — |

3 回目の問いの答えは、PR を読む席が採点し直せるように `/mnt/project-files/b-cr1003-first-look/` に置いた。3 回目の後に、許す日数の説明を直した —— 1 文目と 2 文目を「子タスクを持たない、親タスクの下のどの深さのタスク」を言う形に書き換え、「Delay Diagnosis leaves out the tasks below that have child tasks.」を消した。3 回目に見せた文と今の文は違い、今の文はもう 1 度見せていない。

## 4. 確かめ

Codex はクラウドに無いので（`which codex` は空）、仕様の下書きと 1 回目の見直しも Claude が直に行った。検査の要約は PR に載せる。

## 5. 統合役に書いてほしい文

- `rulings.md`: BGQA185 の答え。問 1 は案B（「推奨通りB案。これがデータ構造として綺麗。」と、名前・説明の初見 AI レビューの条件）。問 2 は案J。問 6 は U。
- `defects.md`: 合流の不具合 2 つ（別の計画の同じ `id` のタスクグループにタスクが混ざる。合流の後の木が 5 段を超えると、保存したファイルを開けない）。`MG-22` の穴 2 つは、BGQA186 の答えの後に書く。
- `changelog.md`: この CR の行と、表 T-075 の `DocumentCodec` のユニットの数（17 を 21 に。検査 33 が読む）。
- `dictionary-table-pairing.txt`: `IV-5`・`IV-18`・`IV-26`〜`IV-29` の基準線。表の行と辞書の文は読み合わせた。
- 用語集の `checkedBasis`: 新しい語 `taskGroupTree`・`taskGroupTreeNode`・`children`・`taskGroupDisplaySettings` に、BGQA185 の裁定の番号を入れる。
- 版の bump: `grSchedulerRelay` と `serverSyncDemo`。
