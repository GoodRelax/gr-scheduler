BGQA76
# 変換のページとコマンドに出す、GRS JSON 1.0.0 と先行 β の名

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

🔄 *残 0（❓ で検索）。閉じた*

作成 2026-12-20（JST 夕方）。同じ日の JST 18 時ごろ、PR 138 の Reviewer の指摘から問 4 と問 3 の表の 5 行を足した（答えをもらう前なので、変えた印は付けない）。番号は Integrator が確かめた BGQA76。`CR-905` の波 2（変換器が α と先行 β のファイルを受けて GRS JSON 1.0.0 を書く）で、変換のページとコマンドに出る名と文を問う。答えは波 2 の変換器の仕様に当てる。
🔄 *2 回目（2026-12-20 JST 17 時 59 分〜18 時 11 分）: オーナーが iPhone から、プロジェクトのチャットで問 1〜4 と問 3 の追加の 2 つに答えた（BOSS-Coordinator が聞いた）。すべて推奨の a。入手のページの節だけ「推奨どおりで良いがバージョン表示の下に小さく書くだけで良いよ。大多数の人には関係ないし。旧版使いの人には変換ページが出るし。」と添えた。答えは `CR-906` に当て、裁定の行は Integrator が `rulings.md` に写す（番号は Integrator が付ける）。*
材料は develop の `3a375877` の `tools/grs-json-converter/spec/grs-json-converter-spec-ja.md`（表 1 の版、表 4 のページの語）と `tools/grs-json-converter/README.md`、main の `docs/grs-json-converter/index.html`（公開中の変換のページ）、`docs/spec/_source/display-words.json`（ヘルプの版の行）、`docs/development-rules/user-wording.md`、規則 07 の「外に出る文にも当てる指示代名詞の決まり」。

## 決まったこと

| 問 | 決まったこと |
|:---|:---|
| BGQA72 の問 7（`JDG-4699`） | 変換器が α と先行 β（`schemaVersionUtc` が `2026-11-29T06:07:34Z` のファイル）の両方を受けて、β の GRS が開く形式を書く。β の GRS は先行 β のファイルを断り、変換のページへ案内する |
| BGQA72 の問 6（`JDG-4698`） | β の GRS JSON の版は `1.0.0` から始める（ファイルの根のキーは `grsJsonVersion`。`JDG-4705`） |
| BGQA74 の問 5（`JDG-4711`） | GRS が古い文書を断る文は「この文書は古い形式で書かれており、この版では開けません」。断る文に α・先行 β の名を並べない |
| BGQA18 の問 4（`JDG-4334`） | 変換したファイルの名は「元の名から `.json` を除いた物」＋「`.`」＋「変換先の版の名」＋「`.json`」 |

**Designer が問わずに決めたこと（覆してよい。覆すときは自由欄に書いてください）**

| # | 決めたこと | 理由 |
|:---|:---|:---|
| 1 | 変換先は GRS JSON 1.0.0 だけにする。先行 β は読むだけで、変換先に並べない。コマンドの `--to beta` と `--to alpha` は、使い方の誤りとして何も書かずに止まる（問 3 の表の最後の行の文を出す）。公開中の変換のページと README の例 `--to beta` は、問 3 の例に替える | β の公開の後、先行 β のファイルを開く GRS は無い。α のファイルを先行 β に変換しても、どの GRS でも開けないファイルができるだけになる |
| 2 | α のファイルは、今の「α → 先行 β」の変換に「先行 β → 1.0.0」の変換をつないで 1.0.0 にする | 今の α の変換をそのまま使える。出力は 1 つの変換で書くのと同じになる |
| 3 | 先行 β の `buildVersionUtc`（ファイルを書いた GRS のビルドの時刻）は、`writerBuiltAt` に移さずに消す | `writerBuiltAt` は書いた GRS のビルドの時刻で、変換器は GRS ではない。今の α の変換もビルドの時刻を書かない |

## 🔄 *✅ 問 1. GRS JSON 1.0.0 を、変換のページとコマンドで何と呼びますか？*

名が出る所は 3 つある。コマンドで変換先を選ぶ `--to <版の名>`、変換したファイルの名（例 `plan.<版の名>.json`）、変換のページの「ファイルの版」と「変換先の版」の表示。

今の名: 版の名 `beta` と画面の名「β 版」「beta」は、先行 β（2026-11-29 の形式）を指す。公開中の変換のページ（`https://goodrelax.github.io/gr-scheduler/grs-json-converter/`）は、コマンドの例 `--to beta` を 1 か所に出し（main の `docs/grs-json-converter/index.html` を `grep -c -- "--to beta"` で数えて 1）、ファイルを読んだ後に変換したファイルの名（例 `plan.beta.json`）を出す。

| 選択肢 | 版の名（`--to`） | 変換したファイルの名 | 画面の名（日・英） | 中身 |
|:---|:---|:---|:---|:---|
| **a ★推奨** | `1.0.0` | `plan.1.0.0.json` | GRS JSON 1.0.0（日英とも） | ファイルの中の `grsJsonVersion` の値をそのまま名にする。先行 β の版の名 `beta` は変えない（先行 β は変換先に並ばないので、`--to` と変換したファイルの名には出ない）。今の変換のページが書いた `plan.beta.json` は `plan.beta.1.0.0.json` になる |
| b | `v1` | `plan.v1.json` | GRS JSON v1（日英とも） | 変換が要るのはメジャーが変わったときだけ（`JDG-4702`）なので、メジャーだけで呼ぶ。`v1` の書き方は GRS のほかの所に無い |
| c | `beta` | `plan.beta.json` | β 版／beta | 今の版の名を 1.0.0 に移す。先行 β には新しい版の名が要る。今の変換のページが書いた `plan.beta.json`（中身は先行 β）を変換すると `plan.beta.beta.json` になる |

a の理由: 名を新しく作らず、ファイルの中の値と同じ綴りで呼べる。一度出した `beta` の意味を変えない。次にメジャーを上げたときも `2.0.0` で続く。GRS のヘルプの版の行「GRS JSON スキーマ バージョン 1.0.0」とも数が合う。c は、GRS が正式版になった後も、形式を「β 版」と呼び続けることになる。

🔄 *回答:a（チャットで「推奨どおり」）*

## 🔄 *✅ 問 2. 先行 β を、変換のページで何と呼びますか？*

名が出る所は 2 つある。変換のページの「ファイルの版」（例「{名}（schemaVersionUtc 2026-11-29T06:07:34Z）」）と、ページの頭の説明（問 3 の `JCW-4`）。GRS の画面（古い文書を断る文）には出ない（`JDG-4711`）。

今の名: 「β 版」「beta」。先行 β のファイルは、github.io の `grs-beta.html` で保存したファイルと、今の変換のページが α から変換したファイルである。

| 選択肢 | 日 | 英 | 中身 |
|:---|:---|:---|:---|
| **a ★推奨** | 先行 β 版 | early beta | 開発の記録と GQA が使ってきた呼び名「先行 β」に「版」を付ける。英の early beta は「先に出した β」をそのまま言う |
| b | 旧 β 版 | old beta | β の後に正式版が出ると、β 版そのものも古くなり、「旧 β 版」と紛れる |
| c | β 版 | beta | 今のまま。β の GRS が開けないファイルを「β 版」と呼ぶことになる |

a の理由: BGQA74 の問 5 で b（断る文に「α 版か先行 β 版」を並べる）を選ばなかったのは、GRS の断る文に版の名を並べないためで、名そのものは問うていない。変換のページは、ファイルの版を名で示す所である。

🔄 *回答:a（チャットで「推奨どおり」）*

## 🔄 *✅ 問 3. 変換のページの文とコマンドの例を、次にしますか？*

下の表の a は、問 1 と問 2 が a のときの文である。ほかの答えのときは、名だけを差し替える。変換器の README の例と説明は、`JCW-4`・`JCW-37` と同じ文と名に直す。入手のページ（`docs/download/index.html` の節「α 版の GRS が保存したファイルを開く」）はまだ公開していない（main に節が無い）ので、直しても一度出した文を壊さない。入手のページは β の造りを配るページなので、造りを「β 版の GRS」と呼ぶ。変換のページは造りの段階より長く使うので「今の GRS」と呼ぶ。

| 行 | 今の文（日／英） | a ★推奨（日／英） |
|:---|:---|:---|
| `JCW-4` ページの頭の説明 | GRS は、自分の版の GRS JSON だけを開きます。β 版の GRS は、α 版の GRS が保存したファイルを開けません。ここで β 版に変換してから、β 版の GRS で開いてください。／A GRS opens only the GRS JSON version the GRS was made for. The beta GRS does not open a file saved by the alpha GRS: convert the file here to the beta version first, then open the converted file in the beta GRS. | GRS は、GRS が読める形式の GRS JSON のファイルだけを開きます。今の GRS は、α 版と先行 β 版の GRS が保存したファイルを開けません。変換ページで GRS JSON 1.0.0 に変換してから、変換したファイルを GRS で開いてください。／A GRS opens only a GRS JSON file in a format that the GRS can read. The current GRS does not open a file saved by the alpha GRS or by the early beta GRS: convert the file to GRS JSON 1.0.0 on the converter page first, and then open the converted file in the GRS. |
| `JCW-22` GRS JSON でないとき | ファイルは GRS JSON ではありません（schemaVersion も schemaVersionUtc もありません）。／The file is not a GRS JSON file: the file has neither schemaVersion nor schemaVersionUtc. | ファイルは GRS JSON ではありません（grsJsonVersion も schemaVersionUtc も schemaVersion もありません）。／The file is not a GRS JSON file: the file has none of grsJsonVersion, schemaVersionUtc, or schemaVersion. |
| `JCP-8` コマンドの例 | `node tools/grs-json-converter/grs-json-convert.mjs --to beta --out converted old-files` | `node tools/grs-json-converter/grs-json-convert.mjs --to 1.0.0 --out converted old-files` |
| `JCW-37` コマンドの例の説明 | old-files の中のすべての .json を β 版に変換し、converted に書きます。元のファイルは変えません。／Every .json in old-files is converted to the beta version and written into converted. The original files are not changed. | コマンドは、old-files の中のすべての .json を GRS JSON 1.0.0 に変換し、converted に書きます。コマンドは元のファイルを変えません。／The command converts every .json in old-files to GRS JSON 1.0.0 and writes the converted files into converted. The command does not change the original files. |
| ファイルの版と変換先の版の表示（1.0.0 のとき） | （無い。今は「β 版（schemaVersionUtc 2026-11-29T06:07:34Z）」の形） | GRS JSON 1.0.0（画面の名だけを出す。キーと値を後ろに付けると「GRS JSON 1.0.0（grsJsonVersion 1.0.0）」と同じ数が 2 度出るため） |
| コマンドが `--to beta`・`--to alpha` で止まるときの理由（コマンドは英語だけ） | （無い。今は `--to beta` で先行 β に変換する） | --to beta: the converter only reads beta files and writes no beta files. Use --to 1.0.0.（`alpha` のときは `beta` を `alpha` に替える） |
| 入手のページの節（英の見出し） | Open a file saved by the alpha GRS | Open a file saved by the alpha GRS or by the early beta GRS |
| 入手のページの節（英の本文の 1・2 文目） | The beta GRS does not open a GRS JSON file saved by the alpha GRS. Convert the file to the beta version first on the GRS JSON Version Converter page, then open the converted file. | The beta GRS does not open a GRS JSON file saved by the alpha GRS or by the early beta GRS. Convert the file to GRS JSON 1.0.0 first on the GRS JSON Version Converter page, and then open the converted file. |
| 入手のページの節（日の見出し） | α 版の GRS が保存したファイルを開く | α 版と先行 β 版の GRS が保存したファイルを開く |
| 入手のページの節（日の本文の 1・2 文目） | β 版の GRS は、α 版の GRS が保存した GRS JSON のファイルを開けません。先に GRS JSON バージョンコンバーターのページで β 版に変換してから、変換したファイルを開いてください。 | β 版の GRS は、α 版と先行 β 版の GRS が保存した GRS JSON のファイルを開けません。先に GRS JSON バージョンコンバーターのページで GRS JSON 1.0.0 に変換してから、変換したファイルを開いてください。 |

| 選択肢 | 中身 |
|:---|:---|
| **a ★推奨** | 上の表の a の文にする。理由: 今の `JCW-4` の「ここで」と「自分の」は、規則 07 の指示代名詞の決まりに当たる（2026-12-08 の裁定より前に書いた文）。`JCW-37` の英の受け身を、主語と動詞の文に直す。`JCW-22` は、新しいキー `grsJsonVersion` を持つファイルも GRS JSON と見る。`JCW-4` の日の「変換ページ」は、表 4 のほかの 3 つの語（`JCW-21`・`JCW-33`・`JCW-39`）と同じ語にそろえる |
| b | 今の文のまま、版の名だけを差し替える（`JCW-4` は「β 版の GRS は、α 版と先行 β 版の GRS が保存したファイルを開けません。ここで GRS JSON 1.0.0 に変換してから…」）。規則 07 に当たる語は残る |

🔄 *回答:a（チャットで「推奨どおり」）。入手のページの 4 行は「入手ページだよね？　推奨どおりで良いがバージョン表示の下に小さく書くだけで良いよ。　大多数の人には関係ないし。　旧版使いの人には変換ページが出るし。」—— 節（見出しと段落）をやめ、入手のページの版の表示の下に小さな 1 行で書く。文は a の組み立てを 1 文に縮めた物（`CR-906` の 1.1 節の ⑨）。`--to beta` の文は a（チャットで「推奨どおり」）*

## 🔄 *✅ 問 4. α のファイルを変換したときに出る英語の注で、変換先を何と呼びますか？*

α のファイルを変換すると、変換のページは「変換で変えたこと」に英語の注を並べ、変換できないときは英語の理由を出す（変換のページの `JCR-19`・`JCW-26`。コマンドも同じ文を出す）。注と理由のうち 30 か所が、変換先を「the beta」か「the beta shape」と呼ぶ（develop の `tools/grs-json-converter/alpha-to-beta.mjs` を `grep -nE "(notes\.add|Refusal\()" … | grep -ci beta` で数えて 30）。例: `… had 300 characters, more than the beta allows, and was cut to the first 255`、`… holds the time "25:00", which the beta shape cannot hold`。

問 1 と問 2 が a になると、「beta」は先行 β を指し、変換先は「GRS JSON 1.0.0」になる。変換した人は「GRS JSON 1.0.0 に変換した」のすぐ下で「the beta が許さない」と読む。GRS JSON 1.0.0 の形は、ファイルの根の 2 つのキーのほかは先行 β と同じなので、注の中身はどちらの呼び方でも正しい。

| 選択肢 | 中身 |
|:---|:---|
| **a ★推奨** | 30 か所の「the beta」を「GRS JSON 1.0.0」に、「the beta shape」を「the GRS JSON 1.0.0 shape」に替える。例: `… more than GRS JSON 1.0.0 allows …`。α のファイルの変換先はいつも GRS JSON 1.0.0 なので、利用者が見る出力と注の名がそろう。変換器の試験と `MAPPING.md` の文も合わせて直す |
| b | 今の文のまま残す。注の「the beta」は先行 β の形を指し、GRS JSON 1.0.0 の形と根の 2 つのキーのほかは同じだと、変換器の仕様に書く。利用者は、出力の名と注の名が違って見える |

a の理由: 変換のページを使う人は、先行 β を知らないことが多い（α から来た人）。注は 1 件ずつ英語のまま出るので、名が食い違うと「別の形に変換された」と読める。

🔄 *回答:a（チャットで「推奨どおり」）*

## 自由欄

🔄 *回答:（なし）*
