# CR-968 —— GRS CLI の知らせは、古い形式を別名でなく番号で言う

> 状態　仕様・コード・試験を同じ PR で直した。確かめと統合役の取り込みを待つ。
>
> 根拠　BGQA162 の問 1 への持ち主の答え（2027-01-01）: 「GRS JSON 1.*.* で始まる 古い形式  とかで でいいんじゃない？  わざわざバージョンの別名を言わんでもいいやろ。」
>
> 土台　develop `4d4c4b6cb`（束 20、`CR-965` を含む）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-013` —— 互換の目標。どの `GRS` が書いたファイルを開けないかを、取り違えない言葉で告げる。

### ② レビュー観点のどの条項を当て、何が出たか

- R1a（要求の完全さ）—— `IMPS-2244` は「前のメジャーの版だけを知る `GRS`」と書いていた。α 版と先行 β 版のファイルは `grsJsonVersion` を持たず、メジャーの番号が無い。`GRS CLI` は、番号の代わりに形式の別名（`alpha`・`beta`）を出していた。
- 規則 07 の文の決まり —— 新しい文は、指す物を名で書き、代名詞を使わない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— 「1.x」だけでなく「1.x か、それより古い形式」と書く。測った事実: α 版の見本 2 つは `schemaVersion` が `2026-10-19T00:35:37Z`、先行 β 版の文書は `schemaVersionUtc` が `2026-11-29T06:07:34Z` で、どちらも `1.x` の版を持たない。
- 決定 2 —— α 版・先行 β 版・`GRS JSON` 1.x の 3 つの場面を、同じ 1 文にする。
- 決定 3 —— 番号は、`GRS CLI` が知る最新の版の、1 つ前のメジャーから作る。次にメジャーが上がっても、文を書き直さずに済む。
- 決定 4 —— 答えの JSON の `grsJsonVersion.before` に入る値（`alpha`・`beta`）は変えない。プログラムが読む値である。

---

## 1. 対応

| 所 | 変えたこと |
| --- | --- |
| `spec-ch4-15.md` の `IMPS-2244` | 告げる相手を「1 つ前のメジャーか、それより古い形式しか知らない `GRS`」にし、別名を書かないことを足す |
| `08-10-test.md` の `SCN-435` | 知らせの全文を書く |
| `gr-scheduler-cli-core.ts` の `upgradeLineOf` | 1 文にする |
| `tools/gr-scheduler-cli/README.md` | 知らせの形を直す |

### 1.1 文

| | 英語（画面に出る文） | 日本語の意味 |
| --- | --- | --- |
| 前（先行 β 版） | GoodRelax Scheduler Command Line Interface saves plan.json as GRS JSON 2.0.0; a GRS that knows only the beta format cannot open the file. | β 版の形式しか知らない GRS は、ファイルを開けません。 |
| 後（3 つの場面とも） | GoodRelax Scheduler Command Line Interface saves plan.json as GRS JSON 2.0.0; a GRS that knows only GRS JSON 1.x or an older format cannot open the file. | GoodRelax Scheduler Command Line Interface は plan.json を GRS JSON 2.0.0 で保存します。GRS JSON 1.x か、それより古い形式しか知らない GRS は、このファイルを開けません。 |

### 1.2 数の見込み

要求 0、表 0、図 0、表の行 0、場面 0（`SCN-435` の 1 行だけを直す）。外に出る文 1。設定値・命令・`Agent API`・GRS JSON のキーと型の変更は 0。

## 2. 名の対応（NDD）

外に出る名は足さない。

## 3. 場面と試験

| 場面 | 試験 |
| --- | --- |
| `SCN-435`（α 版・先行 β 版・`GRS JSON` 1.0.0） | `tests/contract/cr-954-gr-scheduler-cli-writes-a-schedule.contract.test.ts` —— 知らせの全文を比べる形に強めた |
| `IMPS-2244` | `tests/unit/gr-scheduler-cli/gr-scheduler-cli-core.test.ts` |
