# CR-906 —— 変換器は α と先行 β のファイルを受けて `GRS JSON` `1.0.0` を書き、先行 β は読むだけの版にする

> 状態: ⭐ **変更要求だけ**。変換器の仕様（`tools/grs-json-converter/spec/grs-json-converter-spec-ja.md`）・刷り物・コード・試験はまだ変えない —— 2026-12-20、Projects の Designer のスレッド「変換器の先行 β から 1.0.0 への仕様を書く」（枝 `claude/project-thread-cc26es`、develop `3a375877` から）。
> 起こり: `CR-905` の 1 節の 17（波 2「変換器が α と先行 β を受けて β（`1.0.0`）を書く」）。波 2 の Implementer が、変換器の仕様に足りない点を 6 つ挙げて止まった（共有フォルダの `cr905-wave2/wave2-spec-gaps.md`）。BOSS-Coordinator の指示で、`CR-905`（PR 136、develop に未着地）に節を足さず、新しい CR にした。
> 当てる裁定: `JDG-4699`（先行 β は変換器へ）・`JDG-4698`（`1.0.0` から）・`JDG-4702`（メジャーが下なら断って変換器へ）・`JDG-4705`（`grsJsonVersion`・`writerBuiltAt`）・`JDG-4711`（断る文に版の名を並べない）・`JDG-4712`（波 1〜3 を β の前に）・`JDG-4334`（出力の名）・`JDG-4335`（新しい版へだけ）。
> ⛔ **新しい外の名は GQA BGQA76 の答え待ち**（`docs/development-records/owner-qa/goodrelax-qa-b76-converter-version-names.md`、残 3）。本 CR は BGQA76 の推奨（問 1〜3 の a）で書いた。答えが a でなければ、1.1 節の ⓑ の印の所を答えの名と文に差し替える。Implementer は BGQA76 が閉じてから着手する。
> 本 CR が持たないもの: GRS 本体の仕様（`docs/spec/`）。GRS が先行 β の文書を断る文（`RS-91`）と、断る理由（`grsJsonVersionTooOld`）は `CR-905` の波 1 が持つ。
> 新しい ID: 変換器の仕様の行 ID だけ（`JCV-3`・`JCS-2`・`JCW-18`・`JCR-28`〜`JCR-30`）。変換器の仕様の行 ID は変換器の仕様の中だけで意味を持ち、GRS 本体の登録簿に入らない（変換器の仕様の冒頭）。2026-12-20 に、変換器の仕様と `studies/85-grs-json-converter-page/` と全リモートの枝の履歴で使われていないことを確かめた（`git log --all --oneline -S"JCW-18" -- tools/grs-json-converter studies/85-grs-json-converter-page` ほか 3 つが 0 行。今の最大は `JCR-27`）。
> 番号: `CR-906` は Integrator が手元と origin の全枝で確かめた（BOSS-Coordinator 経由）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`CH-11`（予定と実績・依存・暦・ファイルを開く・保存するの、日程管理の基本の機能を備える）。α と先行 β の GRS で保存したファイルを、β の GRS で開ける形に変える道を残す。
`JDG-4699` の b（先行 β の文書は β の GRS が断り、変換器へ案内する）を閉じる。`CR-905` の波 1 の後、β の GRS は α と先行 β の文書を `RS-91` で断り、`S-638` の変換のページへ案内する。変換のページが `1.0.0` を書けないと、案内の先で文書を開ける形にできない。`JDG-4712` で、波 2 は β の公開の前に着地させる。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（EARS・完全性・競合）、**R2** の「互換性とバージョン」、**NDD** の Naming（**OKPN**・**OMPV**・一度出した名を壊さない）、「外に出る文にも当てる指示代名詞の決まり（GRS）」。

- 出たこと（OKPN、一度出した名）: 版の名 `beta` は、公開中の変換のページ（main の `docs/grs-json-converter/index.html`、`--to beta` が 1 か所）と、刊行した `grs-json-versions.json` で、先行 β（`2026-11-29T06:07:34Z`）を指す。`beta` を `1.0.0` に移すと、利用者の手元の `plan.beta.json`（中身は先行 β）と名が食い違う。⇒ BGQA76 の問 1。推奨は `1.0.0` を版の名にし、`beta` は先行 β のまま残す。
- 出たこと（OMPV）: 画面の名「β 版」は、β の GRS が開けない先行 β の文書を指す。⇒ BGQA76 の問 2（推奨「先行 β 版」「early beta」）。
- 出たこと（外に出る文の指示代名詞）: 今の `JCW-4` の「ここで」「自分の」は、2026-12-08 の裁定（BGQA39）の前に書いた文で、規則 07 に当たる。`JCW-37` の英は受け身である。⇒ BGQA76 の問 3。
- 出たこと（R1b、完全性）: 今の `JCR-4` の手順 3 は `schemaVersionUtc`・`schemaVersion` だけを版のキーと見る。`grsJsonVersion` を持つ文書（`1.0.0`）が `JCW-22`「GRS JSON ではありません」に落ちる。⇒ `JCR-4` に `grsJsonVersion` を足す（1.1 節）。
- 出たこと（R1b、完全性）: `1.0.0` より新しく、メジャーが同じ文書（将来の `1.1.0`）を、今の `JCR-4` は「知らない版」（`JCW-21`）とする。`JDG-4702` では、その文書は同じメジャーの GRS が中身で判じて開く。変換は要らない。⇒ `JCR-28`（1.1 節）。
- 出たこと（R2 互換性とバージョン）: 変換器は `GRS JSON` の形を 1 つずつ持つ。`JDG-4702` で、変換が要るのはメジャーが変わったときだけである。⇒ 表 1 の semver の行は、メジャーの `.0.0`（今は `1.0.0`）を書く（0 節 ③ の 4）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **先行 β は読むだけの版にし、変換先に並べない（表 1 に列「変換先」を足す）。** β の公開の後、先行 β の文書を開く GRS は無い。α を先行 β に変換しても、どの GRS でも開けない文書ができる。代わりの案（`JDG-4335` のまま、新しい版のすべてを変換先に並べる）は、α の文書を読んだページに使えない変換先を出す。BGQA76 の「決まったこと」の 1 に書いてオーナーに見せた。
2. ⭐ **α は「α → 先行 β」（`JCS-1`、今のまま）と「先行 β → `1.0.0`」（`JCS-2`、新しい）の 2 段でつなぐ（`JCR-6` のまま）。** 今の α の変換（2217 行、`MAPPING.md`、差分の試験）を変えずに使える。出力は 1 段で書くのと同じになる（`JCS-2` はファイルの根の 2 つのキーだけを変える。`CR-905` の凍結を開ける範囲がその 2 つに限るため）。代わりの案（`alpha-to-beta.mjs` が直に `1.0.0` を書く）は、`JCS-1` の試験と `MAPPING.md` を書き換える。BGQA76 の「決まったこと」の 2。
3. ⭐ **先行 β の `buildVersionUtc` は `writerBuiltAt` へ移さずに消し、変換の注を出さない。** `writerBuiltAt` は「書いた造りのビルドの時刻」（`CR-905` の `DR-4`）で、変換器は GRS の造りではない。先行 β の値を移すと、変換した文書を書いた造りを偽る。今の `JCS-1` もビルドの時刻を書かない（`MAPPING.md`）。値はデバッグのためだけの値で、利用者のデータではないので、注（英語の外の文）を足さない。`CR-905` の波 1 の `generate_startup_template.py` と `beta-opens.ts` の置き直しも同じく消している。BGQA76 の「決まったこと」の 3。
4. ⭐ **`JCV-3` の判じる値と、`JCS-2` が書く `grsJsonVersion` は `1.0.0`。値は刷ったスキーマの `x-grsChanges` の行のうち、`grsJsonVersion` が semver である最初の行から読む（`JCR-3` の「手で書き写さない」を保つ）。** `CR-905` の 0 節 ③ の 8 で、台帳は足すだけで、`1.0.0` の行が semver の最初の行になる。代わりの案（台帳の最後の行）は、`1.1.0` の行が足された日に、`JCS-2` が `1.0.0` の形の文書に `1.1.0` と書き、版の名 `1.0.0`（BGQA76 の問 1 の a）と食い違う。最初の行の値のメジャーと、最後の行の値のメジャーが違えば、生成器が止まる（メジャーを上げる CR が表 1 と表 2 に行を足すまで、変換のページを刷らない）。
5. ⭐ **`grsJsonVersion` のメジャーが `JCV-3` と同じで、値が `1.0.0` より新しい文書（将来の `1.1.0`）は `JCV-3` の版と見て、「もう最新の版」（`JCW-20`、コマンドは `skipped`）とする（`JCR-28`）。** `JDG-4702` で、同じメジャーの GRS が中身で判じて開く。変換器は新しいマイナーの鍵を知らないので、書き換えない。
6. ⭐ **semver の版の画面の表示は、ファイルの値を差し込んだ「GRS JSON {値}」だけにする（`JCW-18`）。** `JCW-15` の形（画面の名に判じるキーと値を添える）では「GRS JSON 1.0.0（grsJsonVersion 1.0.0）」と同じ数が 2 度出る。ファイルの値を差し込むので、`1.1.0` の文書は「GRS JSON 1.1.0」と出る（0 節 ③ の 5）。⚠️ 表示の語は BGQA76 の問 3 の表の最後の行でオーナーに見せた。
7. ⭐ **`--to beta`（先行 β）は使い方の誤り（`JCR-24`、終了コード 2）にする。** 先行 β は変換先でないため（0 節 ③ の 1）。理由の英語の文は `JCR-23` のとおり ASCII の英語で、Implementer が書き、Verifier が規則 07 の指示代名詞の決まりで確かめる。
8. ⭐ **入手のページ `docs/download/index.html` の節 `#alpha-files`・`#alpha-files-ja` の文も、BGQA76 の問 3 の `JCW-4` と同じ名で直す（1.1 節の ⑨）。** 今の文は「β 版に変換してから」で、問 1 の a の後は版の名 `beta` が先行 β を指すので、誤った案内になる。文は `JCW-4` と同じ組み立てで、新しい名を作らない。

---

## 1. 対応

置き場はすべて `tools/grs-json-converter/` の下（変換器の仕様は版 0.1 → 0.2）と、入手のページの 1 節。⛔ 変換器の仕様の表 1・表 4 は `build_converter_page.py` が読んで刷るので、仕様の文と刷り物とコードは同じ PR で着地させる（Implementer が当てる。規則 02 の 3.5）。

| # | 直すこと | 変換器の仕様の ID | 置き場 |
| --- | --- | --- | --- |
| ① | 表 1 に列「変換先」と行 `JCV-3`（`1.0.0`）を足し、`JCV-2` の画面の名と判じる値の出どころを直す | 表 1、`JCR-2`・`JCR-3`・`JCR-5` | 変換器の仕様の 2 節、`build_converter_page.py`、刷り物 `grs-json-versions.json` |
| ② | 版の判じ方に `grsJsonVersion` と同じメジャーの新しい版を足す | `JCR-4`（書き直す）、`JCR-28`（新） | 変換器の仕様の 2 節、`grs-json-versions.mjs` の `detectVersion`・`VERSION_KEYS` |
| ③ | 段 `JCS-2`（先行 β → `1.0.0`） | 表 2、`JCR-29`（新） | 変換器の仕様の 3 節、`grs-json-versions.mjs` の `CONVERSION_STEPS`（新しい段のモジュールを足すか、`grs-json-versions.mjs` の中に書くかは Implementer が決める。`JCR-21` のとおりページに入れる） |
| ④ | 変換先は、新しく、かつ「変換先」の版だけ | `JCR-7`（書き直す）、`JCB-1`、`JCR-24` | 変換器の仕様の 3 節・5 節、`targetIndexes`、`grs-json-convert.mjs` |
| ⑤ | 出力の名の例 | `JCR-8` の例の表 | 変換器の仕様の 3 節 |
| ⑥ | 用語と 0.2 節のファイルの表 | 1 節の「版の名」・0.2 節の `alpha-to-beta.mjs` の行 | 変換器の仕様の 0.2 節・1 節 |
| ⑦ | ページの語 | 表 4 の `JCW-4`・`JCW-22`・`JCW-37`、`JCW-18`（新）、表 3 の `JCP-5`・`JCP-8` | 変換器の仕様の 4 節、`converter-page-template.html`、刷り物 `docs/grs-json-converter/index.html` |
| ⑧ | コマンドの `skipped` の行 | `JCR-27`、`JCR-30`（新） | 変換器の仕様の 5 節、`grs-json-convert.mjs` |
| ⑨ | 入手のページの節 | — | `docs/download/index.html` の `#alpha-files`・`#alpha-files-ja` |
| ⑩ | 説明書 | — | `tools/grs-json-converter/README.md`（`--to beta` の例と「beta」の説明を、1.1 節の名と文に） |
| ⑪ | 波 1 が置いた仮の置き直しを外す（`CR-905` の 1.3 節） | — | `tests/unit/grs-json-converter/beta-opens.ts` の `withRunningRootVersion`、`tools/generate_startup_template.py` の `PRE_RELEASE_ROOT_KEY`・`PRE_RELEASE_DROPPED_KEYS` の置き直し（`JCS-2` を通す形に替える） |

### 1.1 変換器の仕様に当てる文

ⓑ の印は、BGQA76 の答えで差し替える所（問 N の a で書いた）。

**① 表 1 —— 版**（古い順。列「変換先」を足す）

| ID | 版の名 | 画面の名（英） | 画面の名（日） | 判じるキー | 判じる値 | 変換先 |
|---|---|---|---|---|---|---|
| `JCV-1` | `alpha` | alpha | α 版 | `schemaVersion` | `2026-10-19T00:35:37Z`（`alpha-to-beta.mjs` の `ALPHA_SCHEMA_VERSION`） | ならない |
| `JCV-2` | `beta` ⓑ問1 | early beta ⓑ問2 | 先行 β 版 ⓑ問2 | `schemaVersionUtc` | 刷ったスキーマ `docs/spec/_source/grs-document.schema.json` の `x-grsChanges` の行のうち、`grsJsonVersion` が UTC の時刻の形（`YYYY-MM-DDTHH:MM:SSZ`）である唯一の行の値（2026-12-20 現在 `2026-11-29T06:07:34Z`。`CR-905` の 1.3 節） | ならない |
| `JCV-3` | `1.0.0` ⓑ問1 | GRS JSON 1.0.0 ⓑ問1 | GRS JSON 1.0.0 ⓑ問1 | `grsJsonVersion` | 同じ `x-grsChanges` の行のうち、`grsJsonVersion` が semver（`MAJOR.MINOR.PATCH`）である最初の行の値（`1.0.0`） | なる |

- `JCV-1` の「変換先」が「ならない」なのは、古い版へは変換しない（`JCR-7`）ためで、表 1 の最初の行は今も変換先にならなかった。
- `JCR-2`（変えない）。
- `JCR-3`（書き直す）—— 表 1 は `grs-json-versions.json` に写し、ページとコマンドはその写しだけを読む。写しは `build_converter_page.py` が書く。写しの各版は、版の名・画面の名・判じるキー・判じる値に加えて、「変換先」を真偽 `isTarget` で持つ。`JCV-2` と `JCV-3` の判じる値は、写しを書くときに刷ったスキーマの `x-grsChanges` から読む。⛔ 判じる値を手で書き写さない。<br>もし `x-grsChanges` に、`grsJsonVersion` が UTC の時刻の形である行がちょうど 1 つでない場合、`build_converter_page.py` は、写しを書かずに理由を出して止まること。<br>もし `x-grsChanges` に、`grsJsonVersion` が semver である行が無い場合、`build_converter_page.py` は、写しを書かずに理由を出して止まること。<br>もし `grsJsonVersion` が semver である最初の行と最後の行のメジャーが違う場合、`build_converter_page.py` は、写しを書かずに、「メジャーを上げた版の行と段を表 1・表 2 に足す」旨の理由を出して止まること（0 節 ③ の 4）。
- `JCR-5`（書き直す）—— 版を足すときは、表 1 に行を、表 2 に段を 1 つずつ足す。ページとコマンドのほかの所は変えない。⭐ semver の版は、メジャーを上げたときだけ行を足す。マイナーとパッチは行を足さない（`JCR-28`）。

**② 版の判じ方**

- `JCR-4`（書き直す）—— 版は次の順で判じる。
  1. 文書が JSON のオブジェクトでなければ「GRS JSON でない」（`JCW-22`）。
  2. 表 1 を新しい行から順に見て、判じるキーの値が判じる値と等しい最初の行が、その文書の版である。
  3. どの行にも当たらなければ、`JCR-28` を当てる。
  4. `JCR-28` にも当たらず、文書が `grsJsonVersion`・`schemaVersionUtc`・`schemaVersion` のどれかを持つなら「知らない版」（`JCW-21`。持つキーとその値を語に入れる。2 つ以上あれば、この並びの前のキー）。
  5. どのキーも持たなければ「GRS JSON でない」（`JCW-22`）。
- `JCR-28`（新）同じメジャーの新しい版 —— もし文書の `grsJsonVersion` が semver で、判じるキーが `grsJsonVersion` の行と同じメジャーで、その行の判じる値より新しい場合、変換器は、文書の版をその行の版とすること。<br>変換器は、版の大小を `CR-905` の `IMPS-1012` の比べ方（メジャー・マイナー・パッチの順に整数として比べる）で決め、文字列の大小で比べないこと。<br>semver の書式（`IMPS-1012`）に合わない `grsJsonVersion`（`1.0`・`01.0.0`・`1.0.0-beta`・時刻の形）は、`JCR-28` に当たらず、手順 4 の「知らない版」とする。

**③ 表 2 —— 段**

| ID | 元の版 | 先の版 | 変換 | 決まり |
|---|---|---|---|---|
| `JCS-1` | `JCV-1` | `JCV-2` | `alpha-to-beta.mjs` の `convertAlphaToBeta(alpha, betaSchemaVersionUtc)`。第 2 引数は `JCV-2` の判じる値（変えない） | `MAPPING.md` |
| `JCS-2` | `JCV-2` | `JCV-3` | `JCR-29` | `JCR-29` |

- `JCR-29`（新）先行 β → `1.0.0` —— 段 `JCS-2` は、文書のルートの `schemaVersionUtc` を、同じ位置で `grsJsonVersion` に替え、値を `JCV-3` の判じる値（`1.0.0`）にすること。<br>段 `JCS-2` は、ルートの `buildVersionUtc` を消し、`writerBuiltAt` を書かないこと（0 節 ③ の 3）。<br>段 `JCS-2` は、ほかのキーの名・値・並びを変えないこと。<br>段 `JCS-2` は、変換の注を出さないこと。<br>もし文書のルートの `schemaVersionUtc` が `JCV-2` の判じる値でない場合、段 `JCS-2` は、英語の理由「The file is not an early beta GRS JSON file: schemaVersionUtc is not {JCV-2 の値}.」ⓑ問2 で断ること（`JCR-6` が段の前に版を判じるので、通常は起きない。`JCS-1` の `notAlphaDocument` と同じ守り）。
- ⭐ `JCS-2` の「ほかのキーを変えない」の根拠は、`CR-905` の頭の「凍結を開ける範囲」（ファイルの根の 2 つのキーの名とその説明に限る）。波 1 の後に `1.0.0` のスキーマで別のキーが変わっていたら、`JCS-2` の範囲を広げずに Designer に戻す。

**④ 変換先**

- `JCR-7`（書き直す）—— 変換器は、先の版に、元の版より新しく、かつ表 1 の「変換先」が「なる」の版だけを選ばせること（`JDG-4335`、0 節 ③ の 1）。<br>もし元の版が最新の版である場合、変換器は、変換せずに `JCW-20` を出すこと（コマンドは `skipped`）。
- `JCB-1`（書き直す）—— `--to <版の名>`: 先の版。表 1 の「変換先」が「なる」の版の名のどれか。省けば最新の版。
- `JCR-24`（足す）—— 使い方の誤りに、「`--to` の名が表 1 にあるが、変換先でない版の名」を足す（0 節 ③ の 7）。

**⑤ `JCR-8` の例の表**（文は変えない）

| 元の名 | 先の版 | 出力の名 |
|---|---|---|
| `plan.json` | `1.0.0` ⓑ問1 | `plan.1.0.0.json` |
| `Plan.JSON` | `1.0.0` | `Plan.1.0.0.json` |
| `plan.beta.json` | `1.0.0` | `plan.beta.1.0.0.json`（今の変換のページが書いた先行 β の文書） |
| `plan` | `1.0.0` | `plan.1.0.0.json` |

**⑥ 用語と 0.2 節**

- 1 節の「版の名」—— 「版を指す短い名。英小文字の名（`alpha`、`beta`）か、semver の版（`1.0.0`）ⓑ問1。出力のファイル名（`JCR-8`）とコマンドの `--to`（`JCB-1`）に使う」。
- 1 節の「判じるキー・値」—— 今の文に「`grsJsonVersion` の行は、同じメジャーの新しい値も判じる（`JCR-28`）」を足す。
- 0.2 節の `alpha-to-beta.mjs` の行 —— 「段 `JCS-1` の変換。純粋な関数 `convertAlphaToBeta(alpha, betaSchemaVersionUtc)`。第 2 引数は `JCV-2` の判じる値（先行 β の時刻）」（`wave2-spec-gaps.md` の 6）。第 2 引数の名と型は変えない。
- 0.2 節に `JCS-2` の置き場の行を足す（Implementer が決めたファイル）。
- 頭の版を「0.2（2026-12-xx）」にし、拠り所に `CR-906` と BGQA76 を足す。0 節の「β 版の GRS は α 版の GRS が保存したファイルを開かず」を「β の GRS は α と先行 β の GRS が保存したファイルを開かず」にする。

**⑦ ページの語**（BGQA76 の問 3。英／日）

| ID | 英 | 日 |
|---|---|---|
| `JCW-4` | A GRS opens only a GRS JSON file in a format that the GRS can read. The current GRS does not open a file saved by the alpha GRS or by the early beta GRS: convert the file to GRS JSON 1.0.0 on the converter page first, and then open the converted file in the GRS. ⓑ問3 | GRS は、GRS が読める形式の GRS JSON のファイルだけを開きます。今の GRS は、α 版と先行 β 版の GRS が保存したファイルを開けません。変換のページで GRS JSON 1.0.0 に変換してから、変換したファイルを GRS で開いてください。 ⓑ問3 |
| `JCW-18`（新） | GRS JSON {ファイルの grsJsonVersion の値} | GRS JSON {ファイルの grsJsonVersion の値} |
| `JCW-22` | The file is not a GRS JSON file: the file has none of grsJsonVersion, schemaVersionUtc and schemaVersion. | ファイルは GRS JSON ではありません（grsJsonVersion も schemaVersionUtc も schemaVersion もありません）。 |
| `JCW-37` | The command converts every .json in old-files to GRS JSON 1.0.0 and writes the converted files into converted. The command does not change the original files. ⓑ問3 | コマンドは、old-files の中のすべての .json を GRS JSON 1.0.0 に変換し、converted に書きます。コマンドは元のファイルを変えません。 ⓑ問3 |

- `JCP-5`（足す）—— ファイルの版と先の版の値は、判じるキーが `grsJsonVersion` の版なら `JCW-18`（先の版の選択肢では、表 1 の判じる値を差し込む）、ほかの版なら `JCW-15`。
- `JCP-8`（直す）—— コマンドの例を `node tools/grs-json-converter/grs-json-convert.mjs --to 1.0.0 --out converted old-files` ⓑ問1 にする。
- ⚠️ 表 1 の `JCV-3` の画面の名（「GRS JSON 1.0.0」）は、`JCW-18` を使うのでページには出ない。写しの `label` を空にしない（`checkVersionTable` が空を拒む）ために持つ。

**⑧ コマンド**

- `JCR-30`（新）—— もし入力の版が `JCR-28` で `JCV-3` の版と見た文書である場合、コマンドは、`skipped` の行の版の名に、文書の `grsJsonVersion` の値を書くこと（例 `skipped plan.json: already 1.1.0`）。
- `JCR-27` の書式の例は変えない。

**⑨ 入手のページの節 `#alpha-files`**（BGQA76 の問 3 の `JCW-4` と同じ名で。外の文なので Reviewer が規則 07 で確かめる）

| 所 | 今の文 | 直した文 |
|---|---|---|
| 英の見出し | Open a file saved by the alpha GRS | Open a file saved by the alpha GRS or by the early beta GRS ⓑ問2 |
| 英の本文の 1・2 文目 | The beta GRS does not open a GRS JSON file saved by the alpha GRS. Convert the file to the beta version first on the GRS JSON Version Converter page, then open the converted file. | The beta GRS does not open a GRS JSON file saved by the alpha GRS or by the early beta GRS. Convert the file to GRS JSON 1.0.0 first on the GRS JSON Version Converter page, and then open the converted file. ⓑ問1・問2 |
| 日の見出し | α 版の GRS が保存したファイルを開く | α 版と先行 β 版の GRS が保存したファイルを開く ⓑ問2 |
| 日の本文の 1・2 文目 | β 版の GRS は、α 版の GRS が保存した GRS JSON のファイルを開けません。先に GRS JSON バージョンコンバーターのページで β 版に変換してから、変換したファイルを開いてください。 | β 版の GRS は、α 版と先行 β 版の GRS が保存した GRS JSON のファイルを開けません。先に GRS JSON バージョンコンバーターのページで GRS JSON 1.0.0 に変換してから、変換したファイルを開いてください。 ⓑ問1・問2 |

- 本文の 3 文目（ブラウザの中で変換する旨）は変えない。節の id（`alpha-files`・`alpha-files-ja`）は、ほかのページと GRS の案内が指すので変えない。
- 入手のページでは、GRS の造りを「β 版の GRS」と呼ぶ（入手のページは β の造りを配るページで、造りの段階の名を使う）。変換のページの `JCW-4` は、変換のページが造りの段階より長く使われるので「今の GRS」と呼ぶ。

### 1.2 場面（Gherkin。Implementer が試験に、Verifier が確かめに使う）

```gherkin
Feature: The converter takes alpha and early beta files and writes GRS JSON 1.0.0

  Scenario: An early beta file becomes GRS JSON 1.0.0
    Given a file whose root has schemaVersionUtc "2026-11-29T06:07:34Z" and buildVersionUtc
    When the person converts the file to version "1.0.0"
    Then the converted file has grsJsonVersion "1.0.0" where schemaVersionUtc stood
    And the converted file has neither schemaVersionUtc nor buildVersionUtc nor writerBuiltAt
    And every other key of the converted file equals the key of the input file, in the same order
    And the conversion shows no note
    And the GRS of version 1.0.0 opens the converted file

  Scenario: An alpha file goes through two steps to GRS JSON 1.0.0
    Given a file whose root has schemaVersion "2026-10-19T00:35:37Z"
    When the person converts the file
    Then the converter applies JCS-1 and then JCS-2
    And the notes are the notes of JCS-1 only
    And the converted file has grsJsonVersion "1.0.0"

  Scenario: The early beta version is not a target
    Given an alpha file is read on the converter page
    Then the target choices hold "GRS JSON 1.0.0" only
    When the batch command runs with "--to beta"
    Then the command writes nothing and ends with exit code 2

  Scenario: A GRS JSON 1.0.0 file needs no conversion
    Given a file whose root has grsJsonVersion "1.0.0"
    When the converter page reads the file
    Then the version of the file shows "GRS JSON 1.0.0"
    And the page shows JCW-20
    And the batch command reports "skipped <path>: already 1.0.0"

  Scenario: A newer minor of the same major needs no conversion
    Given a file whose root has grsJsonVersion "1.10.0"
    When the converter page reads the file
    Then the version of the file shows "GRS JSON 1.10.0"
    And the page shows JCW-20
    And the batch command reports "skipped <path>: already 1.10.0"

  Scenario Outline: A version the converter does not know
    Given a file whose root has grsJsonVersion "<value>"
    When the converter page reads the file
    Then the page shows JCW-21 with "grsJsonVersion <value>"

    Examples:
      | value                |
      | 2.0.0                |
      | 1.0                  |
      | 01.0.0               |
      | 1.0.0-beta           |
      | 2026-12-20T00:00:00Z |

  Scenario: A file with no version key
    Given a JSON object with none of grsJsonVersion, schemaVersionUtc and schemaVersion
    When the converter page reads the file
    Then the page shows JCW-22

  Scenario: The build stops when the ledger cannot name the versions
    Given x-grsChanges has two rows whose grsJsonVersion is a UTC instant
    When build_converter_page.py runs
    Then build_converter_page.py writes nothing and names the two rows
```

## 2. 影響

- GRS 本体の仕様（`docs/spec/`）の文・表・ID を変えない。`spec-graph-check` は変換器の仕様を読まない（変換器の仕様の冒頭）。前後の `check.sh` は 3 節。
- 読む物の継ぎ目: `JCV-2`・`JCV-3` の値は、`CR-905` の波 1（PR 137）が刷る `x-grsChanges` の形（行のキー `grsJsonVersion`、CR-851 の行と `1.0.0` の 2 行）に頼る。⛔ 本 CR のコードは、PR 137 が develop に着地した後に当てる。
- `S-638`（変換のページの URL）は変えない。`RS-91` の案内の先はそのまま。
- 刊行物: `docs/grs-json-converter/index.html`（Pages の `/grs-json-converter/`）と `tools/grs-json-converter/grs-json-versions.json`。`JCV-2` の `name` は `beta` のまま（BGQA76 の問 1 の a）、`label` が変わり、`isTarget` が足される。
- 試験（Implementer が直す・足す）: `tests/unit/grs-json-converter/` の 3 つ（`alpha-to-beta.test.ts`・`grs-json-convert.test.ts`・`beta-opens.ts`）、`tests/system/grs-json-converter-page.test.ts`。`JCR-`・`JCV-`・`JCS-` を引く行は 91（`grep -n "JCR-\|JCV-\|JCS-" tests/unit/grs-json-converter/*.ts tests/system/grs-json-converter-page.test.ts | wc -l`、develop `3a375877`）。差分の試験 `.github/workflows/converter-differential.yml` は `JCS-1` だけを見るので変えない。

## 3. 確かめ（本 CR の PR）

```bash
bash .claude/skills/spec-graph-check/check.sh   # 前: red 58 だけ（クラウドに msedge が無い。CLAUDE.md の 3.4）
python tools/gqa_id_check.py docs/development-records/owner-qa/goodrelax-qa-b76-converter-version-names.md
python tools/privacy_count.py --staged
```

Implementer の PR では、加えて `python tools/grs-json-converter/build_converter_page.py --check`・`npx vitest run tests/unit/grs-json-converter tests/system/grs-json-converter-page.test.ts`・`npm run typecheck`・`npm run build`。

## 4. 波と順

| 順 | 中身 | 誰 |
|:---|:---|:---|
| 1 | 本 CR と BGQA76 | Designer（本スレッド） |
| 2 | BGQA76 の答えを本 CR の ⓑ に当てる | Designer（本スレッド） |
| 3 | `CR-905` の波 1（PR 137）が develop に着地 | Integrator |
| 4 | 1 節の ①〜⑪ を同じ PR で当てる | Implementer（Opus 5.5 high。版の名・刊行する JSON・外の文に触れる） |
| 5 | Verifier（1.2 節の場面）。外の文と名は Opus 5.5 high が確かめる | Verifier |

## 5. 台帳に書いてほしい文（Integrator へ）

- `handoff.md`: 「`CR-906`（変換器が α と先行 β を受けて `GRS JSON` `1.0.0` を書く。`CR-905` の波 2）の変更要求を develop へ。BGQA76（名 3 問）の答えを待つ。答えの後、`CR-905` の波 1 の着地を待って Implementer 1 本」。
- `rulings.md`: 本 CR の 0 節 ③ の 1〜8 を、オーナーが覆してよい Designer の決めとして 1 行に。BGQA76 の答えが出たら、問 1〜3 の行。
