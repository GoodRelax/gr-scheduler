# GRS JSON バージョンコンバーター —— 仕様書

- 版: 0.1（2026-12-04）
- 書き手: GRS JSON バージョンコンバーターの見本と仕様の子セッション（計画 C3）
- 拠り所: オーナーの指示（2026-12-03）と BGQA18 の答え（2026-12-04、`docs/development-records/rulings.md` の `JDG-4330`〜`JDG-4336`）。見本は `studies/85-grs-json-converter-page/sample.html`
- 読む人: 実装の子セッション（計画 C4）と試験の子セッション（計画 C5）。**この 2 つの子セッションは本書だけを読んで作り、試す。** 見本は構成の参考で、本書と食い違うときは本書が勝つ

⭐ 本書は GRS 本体の仕様書（`docs/spec/`）と分けてある（オーナーの指示「変換スクリプトの仕様書はGRS本体の仕様書と分ける」）。GRS 本体の検査も行 ID の登録簿も本書を読まない。本書の行 ID は本書の中だけで意味を持つ。

## 0. 目的と範囲

GRS（GoodRelax Scheduler）は、自分が作られた版の GRS JSON だけを開く。β 版の GRS は α 版の GRS が保存したファイルを開かず、変換へ案内する。コンバーターは、GRS JSON のファイルを新しい版の形に変える道具で、次の 2 つの入口を持つ。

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
| `JCR` | 要求 | 各節 |

行を消すときは番号を欠番にし、使い回さない。

### 0.2 ファイル

| ファイル | 役目 | 今 |
|---|---|---|
| `tools/grs-json-converter/alpha-to-beta.mjs` | 段 `JCS-1` の変換。純粋な関数 `convertAlphaToBeta(alpha, betaSchemaVersionUtc)` | ある |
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
| 版の名 | 版を指す英小文字の短い名（`alpha`、`beta`）。出力のファイル名（`JCR-8`）とコマンドの `--to`（`JCB-1`）に使う |
| 判じるキー・値 | 文書の一番上のキーと、その値。版を見分ける（`JCR-4`） |
| 段 | 隣り合う 2 つの版の間の変換（表 2 の 1 行） |
| 変換の注 | 段が出す英語の文の並び。意味を変えた値や、新しい版に置き場の無い値を知らせる |

## 2. 版

**表 1 —— 版**（古い順）

| ID | 版の名 | 画面の名（英） | 画面の名（日） | 判じるキー | 判じる値 |
|---|---|---|---|---|---|
| `JCV-1` | `alpha` | alpha | α 版 | `schemaVersion` | `2026-10-19T00:35:37Z`（`alpha-to-beta.mjs` の `ALPHA_SCHEMA_VERSION`） |
| `JCV-2` | `beta` | beta | β 版 | `schemaVersionUtc` | `docs/spec/_source/grs-document.schema.json` の `x-grsChanges` の最後の行の `version`（2026-12-04 現在 `2026-11-29T06:07:34Z`） |

- `JCR-2` 表 1 の行の順が版の新旧である。下の行ほど新しい。最後の行を「最新の版」と呼ぶ。
- `JCR-3` 表 1 は `grs-json-versions.json` に写し、ページとコマンドはその写しだけを読む。写しは `build_converter_page.py` が書き、`JCV-2` の判じる値はそのとき `grs-document.schema.json` から読む。⛔ 判じる値を手で書き写さない。`x-grsChanges` が空のときは、写しを書かずに理由を出して止まる。
- `JCR-4` 版は次の順で判じる。
  1. 文書が JSON のオブジェクトでなければ「GRS JSON でない」（`JCW-22`）。
  2. 表 1 を新しい行から順に見て、判じるキーの値が判じる値と等しい最初の行が、その文書の版である。
  3. どの行にも当たらず、文書が `schemaVersionUtc` か `schemaVersion` を持つなら「知らない版」（`JCW-21`。持つキーとその値を語に入れる。両方あれば `schemaVersionUtc`）。
  4. どちらのキーも持たなければ「GRS JSON でない」（`JCW-22`）。
- `JCR-5` 版を足すときは、表 1 に行を、表 2 に段を 1 つずつ足す。ページとコマンドのほかの所は変えない。

## 3. 変換の段

**表 2 —— 段**

| ID | 元の版 | 先の版 | 変換 | 決まり |
|---|---|---|---|---|
| `JCS-1` | `JCV-1` | `JCV-2` | `alpha-to-beta.mjs` の `convertAlphaToBeta(alpha, betaSchemaVersionUtc)`。第 2 引数は `JCV-2` の判じる値 | `MAPPING.md` |

- `JCR-6` 元の版から先の版へは、表 2 の段を古い順に 1 つずつ当てる。1 つの段が断れば、そこで止めて変換全体を断る（断った段の英語の理由を出す）。変換の注は段の順につないで 1 つの並びにする。
- `JCR-7` 先の版には、元の版より新しい版だけを選べる（`JDG-4335`）。元の版が最新の版なら変換はしない（`JCW-20`、`JCB` の `skipped`）。
- `JCR-1` ページとコマンドは、同じ入力ファイルと同じ先の版から、バイト単位で同じ出力を作る。
- `JCR-8` 出力のファイル名は「元の名から末尾の `.json` を除いたもの」＋「`.`」＋「先の版の名」＋「`.json`」である（`JDG-4334`）。末尾の `.json` は大文字小文字を問わず除く。末尾が `.json` でなければ元の名をそのまま使う。例:

  | 元の名 | 先の版 | 出力の名 |
  |---|---|---|
  | `plan.json` | `beta` | `plan.beta.json` |
  | `Plan.JSON` | `beta` | `Plan.beta.json` |
  | `plan.alpha.json` | `beta` | `plan.alpha.beta.json` |
  | `plan` | `beta` | `plan.beta.json` |

- `JCR-9` 出力の中身は、変換した文書を `JSON.stringify(doc, null, 2)` で書き、最後に改行 1 つ（`\n`）を付けたもの。文字コードは UTF-8、BOM を付けない。
- `JCR-10` 入力の先頭の BOM（U+FEFF）は読む前に外す。入力ファイルは決して書き換えない。

## 4. ページ

- `JCR-11` ページは `docs/grs-json-converter/index.html` の 1 ファイルで、`https://goodrelax.github.io/gr-scheduler/grs-json-converter/` に出る（`JDG-4331`。`docs/` は Pages の作業が丸ごと写す）。
- `JCR-12` ページはどこにも通信しない。`Content-Security-Policy` は `default-src 'none'` で、ページ自身の style と script だけをハッシュで許し、`base-uri 'none'`・`form-action 'none'` を付ける。外のフォント・画像・スクリプトを読まない。GitHub と Node.js への案内は普通のリンク（新しいタブ、`rel="noreferrer noopener"`）で、ファイルの中身を運ばない。
- `JCR-13` ページは保存して PC から（`file://` で）開いても同じに動く。
- `JCR-14` ページはファイルを一度に 1 つだけ読む（`JDG-4336`）。複数を落とされたら最初の 1 つだけを読む。ページの外（落とし場所の外）にファイルを落としても、ブラウザがそのファイルを開いてページを離れることはない。
- `JCR-15` 字は本文 16px・行間 1.7。どの字も 12px より小さくしない。明るい配色と暗い配色（`prefers-color-scheme`）の両方を持つ。

**表 3 —— ページの部品**（上から順）

| ID | 部品 | 中身 |
|---|---|---|
| `JCP-1` | 上の帯 | 左に「GoodRelax Scheduler」とページの名（`JCW-1`）。右上に言語のタブ「English」「日本語」（`JCR-16`） |
| `JCP-2` | 見出しと目的 | 見出し `JCW-2`、目的の 2 段落 `JCW-3`・`JCW-4` |
| `JCP-3` | アップロードしない旨 | 盾の印と `JCW-5`。目立つ枠に置く |
| `JCP-4` | 手順 1: ファイルを落とす | 見出し `JCW-6`。落とし場所（`JCW-7`）と、ファイルを選ぶボタン（`JCW-8`、`.json` を選ばせる） |
| `JCP-5` | 手順 2: 版を確かめ、先の版を選ぶ | 見出し `JCW-9`。ファイルを読む前は `JCW-10`。読んだ後は、ファイル名（札 `JCW-11`）、ファイルの版（札 `JCW-12`、値 `JCW-15`）、先の版の選択（札 `JCW-13`、選択肢は `JCR-7` の版、各々 `JCW-15` の形、既定は最新の版）。変換できないときは、その理由の語（`JCW-20`〜`JCW-24`） |
| `JCP-6` | 手順 3: ダウンロード | 見出し `JCW-14`。ボタン `JCW-16`。その下に出力のファイル名（札 `JCW-17`、値 `JCR-8`）。押した後に結果の語（`JCW-25` か `JCW-26`）と変換の注（`JCR-19`） |
| `JCP-7` | 詳しく知りたいとき | 見出し `JCW-30`、`JCW-31`。GitHub の変換スクリプトのフォルダの README.md（`https://github.com/GoodRelax/gr-scheduler/blob/main/tools/grs-json-converter/README.md`）と、フォルダ（`https://github.com/GoodRelax/gr-scheduler/tree/main/tools/grs-json-converter`）へのリンク |
| `JCP-8` | PC でまとめて変換する | 見出し `JCW-32`、`JCW-33`。手順 3 つ（`JCW-34`〜`JCW-36`）と、コマンドの例 `node tools/grs-json-converter/grs-json-convert.mjs --to beta --out converted old-files`、その説明 `JCW-37`、`JCW-38` |
| `JCP-9` | 末尾 | `JCW-39` |

- `JCR-16` 言語は英語と日本語。右上のタブで切り替え、選んだ言語をブラウザに覚える（`localStorage` の鍵 `grs-converter-lang`。覚えられなくてもページは使える）。開いたときの言語は、URL の `?lang=en` か `?lang=ja` があればそれ、無ければ覚えた言語、それも無ければ英語。切り替えると、表 4 のすべての語（手順 2・3 の、ファイルを読んだ後に出る語を含む）がその言語になる。ページの題（`<title>`）も `JCW-2` に替わる。
- `JCR-17` 手順 2・3 は、変換できるファイルを読むまで押せない見た目にし、ダウンロードのボタンは押せない。
- `JCR-18` ダウンロードのボタンを押すと、`JCR-6` で変換し、通れば `JCR-8` の名・`JCR-9` の中身のファイルをダウンロードさせて `JCW-25` を出す。断られれば何もダウンロードさせず、`JCW-26` に段の英語の理由をつないで出す。先の版を選び直すと、前の結果の語と注は消える。
- `JCR-19` 変換の注は英語のまま並べる。1 件以上あれば、件数を入れた見出し `JCW-27` の、開け閉めできる並びにする（初めは閉じる）。0 件なら `JCW-28` を 1 行出す。
- `JCR-20` 新しいファイルを読むと、前のファイルの状態（版・選択・結果・注）はすべて消える。

**表 4 —— ページの語**（`{ }` はページが差し込む値）

| ID | 英 | 日 |
|---|---|---|
| `JCW-1` | GRS JSON Version Converter | GRS JSON バージョンコンバーター |
| `JCW-2` | GRS JSON Version Converter | GRS JSON バージョンコンバーター |
| `JCW-3` | Converts a GRS JSON file of GoodRelax Scheduler (GRS) into the format of another version. | GoodRelax Scheduler（GRS）の GRS JSON のファイルを、別の版の形式に変換します。 |
| `JCW-4` | A GRS opens only the GRS JSON version the GRS was made for. The beta GRS does not open a file saved by the alpha GRS: convert the file here to the beta version first, then open the converted file in the beta GRS. | GRS は、自分の版の GRS JSON だけを開きます。β 版の GRS は、α 版の GRS が保存したファイルを開けません。ここで β 版に変換してから、β 版の GRS で開いてください。 |
| `JCW-5` | **Your file is not uploaded.** The conversion runs only inside your browser. The page sends nothing to any server, and the file stays on your PC. | **ファイルはサーバーにアップロードしません。**変換はすべてあなたのブラウザの中で行います。ページはどのサーバーにも何も送らず、ファイルはあなたの PC から出ません。 |
| `JCW-6` | Drop your GRS JSON file | GRS JSON のファイルをドロップする |
| `JCW-7` | Drop a GRS JSON file (.json) here, or pick the file with the button. | GRS JSON のファイル（.json）をここにドロップするか、ボタンで選んでください。 |
| `JCW-8` | Pick a file | ファイルを選ぶ |
| `JCW-9` | Check the version and choose the target | 版を確かめて、変換先の版を選ぶ |
| `JCW-10` | The versions appear here when you drop a file. | ファイルをドロップすると、ここに版が出ます。 |
| `JCW-11` | File | ファイル |
| `JCW-12` | Version of the file | ファイルの版 |
| `JCW-13` | Convert to | 変換先の版 |
| `JCW-14` | Download the converted file | 変換したファイルをダウンロードする |
| `JCW-15` | {画面の名（英）} ({判じるキー} {判じる値}) | {画面の名（日）}（{判じるキー} {判じる値}） |
| `JCW-16` | Convert and download | 変換してダウンロード |
| `JCW-17` | File name: | ファイル名: |
| `JCW-20` | The file is already the newest version. The file needs no conversion: open the file in the GRS unchanged. | ファイルはもう最新の版です。変換は要りません。そのまま GRS で開いてください。 |
| `JCW-21` | The converter page does not know the version of the file ({キー} {値}). The version may be newer than the converter page: use the newest converter page. | 変換ページはファイルの版を知りません（{キー} {値}）。変換ページより新しい版かもしれません。最新の変換ページを使ってください。 |
| `JCW-22` | The file is not a GRS JSON file: the file has neither schemaVersion nor schemaVersionUtc. | ファイルは GRS JSON ではありません（schemaVersion も schemaVersionUtc もありません）。 |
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
| `JCW-34` | Install Node.js (version 20 or later). | Node.js（版 20 以上）をインストールします。 |
| `JCW-35` | On the GitHub page of the repository, press **Code** and then **Download ZIP**, and unpack the ZIP. You need no git. | GitHub のリポジトリのページで **Code** → **Download ZIP** を押し、ZIP を展開します。git は要りません。 |
| `JCW-36` | Open a terminal in the unpacked folder and run: | 展開したフォルダでターミナルを開き、次を実行します: |
| `JCW-37` | Every .json in old-files is converted to the beta version and written into converted. The original files are not changed. | old-files の中のすべての .json を β 版に変換し、converted に書きます。元のファイルは変えません。 |
| `JCW-38` | The options and the messages are described in the README.md of the converter folder. | オプションとメッセージの説明は、変換スクリプトのフォルダの README.md にあります。 |
| `JCW-39` | GRS JSON Version Converter. The converter page works offline: you can also save the converter page and open the saved page from your PC. | GRS JSON バージョンコンバーター。変換ページは通信しません。保存して PC から開いても使えます。 |

`JCW-34` の「Node.js」は `https://nodejs.org/` へのリンク、`JCW-31` の「README.md」は `JCP-7` の README.md へのリンクにする。`JCW-26` の理由と変換の注は、段が出した英語をそのまま入れる。段が断らずに例外で止まったときの理由は `The converter stopped on an unexpected value: {例外の文}` とする。

- `JCR-21` ページは `build_converter_page.py` が書く生成物で、手で直さない。スクリプトは `alpha-to-beta.mjs`（ほかの段も足せば同じく）と `grs-json-versions.mjs` から `export` を外して 1 つの普通のスクリプトに入れ、`grs-json-versions.json` の中身を差し込み、CSP のハッシュを数える。`python tools/grs-json-converter/build_converter_page.py --check` は、ページか `grs-json-versions.json` が今の元から書いたものと 1 バイトでも違えば、その名を出して終了コード 1 で終わる。

## 5. バッチのコマンド

```
node tools/grs-json-converter/grs-json-convert.mjs [--to <版の名>] --out <フォルダ> [--overwrite] <入力>...
node tools/grs-json-converter/grs-json-convert.mjs --help
```

- `JCR-22` コマンドは Node.js 20 以上で動き、`npm install` を要さない（Node.js の標準の部品だけを使う）。通信しない。読むのは `tools/grs-json-converter/` の中のファイルと入力だけで、このフォルダだけを取り出して置いても動く。
- `JCR-23` 画面に出す文は英語だけ（端末の文字コードに依らないよう ASCII）。

**表 5 —— オプションと入力**

| ID | 書き方 | 意味 |
|---|---|---|
| `JCB-1` | `--to <版の名>` | 先の版。表 1 の版の名のどれか。省けば最新の版。表 1 に無い名は使い方の誤り |
| `JCB-2` | `--out <フォルダ>` | 出力を書くフォルダ。必ず要る。無ければ作る |
| `JCB-3` | `--overwrite` | 出力の名のファイルが既にあれば置き換える。無ければ、既にあるファイルは置き換えず、その入力を `failed` にする |
| `JCB-4` | `<入力>...` | 1 つ以上のファイルかフォルダ。フォルダなら、その直下の名が `.json` で終わる（大文字小文字を問わない）ファイル（下のフォルダには入らない）。入力の順に、フォルダの中は名の順に処理する。同じファイルが 2 度出たら 1 度だけ処理する |
| `JCB-5` | `--help` | 使い方を出して終了コード 0 で終わる。ほかのオプションは見ない |

- `JCR-24` 使い方の誤り（`--out` が無い、入力が無い、知らないオプション、`--to` の名が表 1 に無い、入力の道が無い）は、どのファイルも書く前に見つけ、理由と使い方を標準エラーに出して終了コード 2 で終わる。
- `JCR-25` 入力ごとに、版を判じ（`JCR-4`）、`JCR-6`・`JCR-7` で変換し、`--out` の中に `JCR-8` の名・`JCR-9` の中身で書く。次のときはその入力を `failed` にして書かず、次の入力へ進む: JSON でない・読めない・GRS JSON でない・知らない版・先の版より新しい版（古い版へは変換しない）・段が断った・出力の名が既にあり `--overwrite` が無い・同じ実行の中で別の入力が同じ出力の名を使った・出力の道が入力のどれかと同じ・書けない。
- `JCR-26` 入力が既に先の版なら、書かずに `skipped` にする。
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
