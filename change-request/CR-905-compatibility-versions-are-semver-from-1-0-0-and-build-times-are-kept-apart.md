# CR-905 —— 互換を判じる版を semver（`1.0.0` から）にし、ビルドの時刻を版と別に持ち、`GRS JSON` はメジャーで断ってマイナーは中身で判じる

> 状態: ⭐ **変更要求だけ（波 0）**。仕様・原稿・コード・試験はまだ変えない —— 2026-12-20、Projects の Designer のスレッド「GRS Relay の版の互換性をゆるめる」（枝 `claude/project-thread-cb7c5g`、develop `cd4fd025` から）。
> 起こり: オーナー 2026-12-16「今のバージョンだと互換性がきつすぎてやりにくい。」。GQA BGQA72（`docs/development-records/owner-qa/goodrelax-qa-b72-relay-version-compat.md`、12 回で閉じた）。オーナー 2026-12-20「決まったところは、先に書き始めろ」。
> 当てる裁定: `JDG-4691`（P4）・`JDG-4695`・`JDG-4696`・`JDG-4697`・`JDG-4698`（`1.0.0` から）・`JDG-4699`（先行 β は変換器へ）・`JDG-4700`（NDD 基準を待たない）・`JDG-4702`（`GRS JSON` の読み方）・`JDG-4703`（`readSchema` の引数）・`JDG-4704`（用語集の優先 5）・`JDG-4705`（名）・`JDG-4706`（用語集の行）。
> 本 CR が持たないもの: 版が違うときの GRS と GRS Relay の動き（誰が判じるか・場面ごとの動き・警告とエラーの出し先・`S-541`）。GQA BGQA74（`docs/development-records/owner-qa/goodrelax-qa-b74-relay-version-behavior.md`、残 4）の答えを待ち、波 3 で書く。
> 新しい ID: 本 CR は番号を占めない。新しい `IMPS`・場面・理由の行の番号は、波 1 の席が当てる日に測る（規則 02 の 2.5）。2026-12-20 に develop `cd4fd025` とリモートの枝のすべてで測った最大: `IMPS-2093`・`SCN-143`・`RS-100`・`QN-18`・`CR-904`。
> 測った命令: `for r in $(git branch -r | grep -v HEAD); do git grep -ohE 'IMPS-[0-9]+' $r -- docs/spec change-request; done | sort -t- -k2 -n -u | tail -1`（`SCN-[0-9]+`・`CR-9[0-9]{2}` も同じ形。`RS-` は `tbl-notice-reasons.md` を、`QN-` は `docs/spec` を `git grep -ohE` で）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`CH-8`（人の画面と同じ操作を、PC の中だけで待ち受ける取次を通して、AI エージェントへ開く）。
今の版は UTC の時刻で、取次は版が 1 秒でも違うページを断る（表 T-035 の `AG-12` の ⑦）。`GRS JSON` を読む側も、版の新旧だけで互換を言えない（表 T-660 の `IMPS-1013`）。β の後に GRS と GRS Relay を別々に直すたびに、利用者は両方を入れ直すことになる。本 CR は、互換を判じる版を semver にして、壊さない変更では繋がり、開けるようにする土台を置く。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（EARS・重複と競合・完全性）、**R2** の「互換性とバージョン」「ビルドのバージョン」、**NDD** の **Naming**（NEIM・**OKPN**・**OMPV**・改名の手順）。

- 出たこと（R2 互換性とバージョン）: 07 は「ほかから依存される物（ライブラリ・API）は、互換を表すバージョン（SemVer）も併せて持つ」を推す。今の仕様は `IMPS-1013` で版に互換を表させないと書き、07 の推しと逆である。⇒ `IMPS-1013` を書き直し、3 つの数の意味を決める（1.1 節）。
- 出たこと（R2 ビルドのバージョン）: 07 は「ビルドの UTC 日時を版にする」を推す。semver と時刻を 1 つの値に担わせると OMPV が崩れる。⇒ ビルドの時刻は `...BuiltAt` に分け、比べない（`JDG-4697`）。
- 出たこと（OKPN）: `schemaVersionUtc` は、ファイルの根（文書の形式の版）・`AM-2`（造りが知る最大の版）・`readSchema` の答えの頭・最初の文の 4 か所で、違う物を指す 1 つの名である。⇒ `JDG-4705` のとおり、置き場ごとに名を分ける（3 節）。
- 出たこと（OMPV）: 値の形が名から読めない —— 初見の AI（Sonnet）は、semver の 12 個の名を全部時刻と読んだ（BGQA72 の名の問い状）。⇒ 値の形（semver の `pattern` と例）は、スキーマの各キーと道具の説明が持つ（`JDG-4704`）。
- 出たこと（R1b、競合）: `IMPS-1002`・`IMPS-1008` の「読めない版の文書を開く」と、`JDG-4702` の「メジャーが上なら断る」がぶつかる。⇒ 「読めない版」を、メジャーが同じでファイルが新しい版に狭め、メジャーが違う 2 つを先に断る（1.1 節）。
- 出たこと（R1b、完全性）: `FR-382` の「版が同じ文書」は、semver ではメジャーが同じでファイルが古い文書をどこにも入れない。⇒ 0 節 ③ の 2。
- 出たこと（R1b、競合）: `IMPS-1016`（公式運用の後は台帳で古い形を読み替える）と、`JDG-4702` の「メジャーが下なら断って変換器へ」がぶつかる。今は `S-541` が `null` なので、`IMPS-1016` は効いていない。⇒ 波 3 で BGQA74 の問 4 の答えと一緒に書く（0 節 ③ の 5）。
- 改名の手順（07 付録 A.2、規則 02 の 2.6）: 改名の前の数を 3 節に書いた。新しい名 17 個は、今の木に 1 つも無い（3.2 節）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **`grsJsonVersion` を持たない文書（α の文書と、先行 β の `schemaVersionUtc` だけを持つ文書）は、メジャーが下の文書と同じに `grsJsonVersionTooOld` で断り、変換器へ案内する（`RS-91`）。** `JDG-4699` の「β の GRS は先行 β のファイルを断り、変換器へ案内する」を、キーの有る無しで判じる形にした。代わりの案（`schemaVersionUtc` の値を見て α と先行 β を分ける）は、断り方が同じなので分けない。
2. ⭐ **メジャーが同じでファイルの版が造りの版以下の文書は、今の「版が同じ文書」（`FR-382` の壊れた所の問い）と同じに扱う。** semver のマイナーは項目を足すだけなので、古いマイナーの文書は、造りのスキーマにある鍵だけを持つ。代わりの案（古いマイナーを `IMPS-1015` の「古い形」として断る）は、壊さない変更でも開けなくなり、本 CR の目的に反する。
3. ⭐ **`GRS JSON` の形が変わったときは、`Agent API` の版も同じ段で上げる。** `JDG-4705` で最初の文から文書の形式の版を消し、`Agent API` の版に含めた（BGQA72 の 9 回目の名の表「Agent API の版に含める」）。`GRS JSON` のメジャーを上げる変更は `Agent API` のメジャーを、マイナーはマイナーを、パッチはパッチを上げる。
4. ⭐ **波 1 では、最初の文の版の照らし方を、今の「同じでなければ断る」のまま値だけ semver にする。** 下限と勧める版（`minimumRelayAgentApiVersion` ほか）は BGQA74 の答えで動きが決まるので、波 3 で足す。波 1 の後も、取次が配ったページは取次と同じ版なので繋がる（`AG-12` の ⑦ の最後の文）。
5. ⭐ **`IMPS-1015`・`IMPS-1016`（公式運用の前と後）は本 CR で直さない。** BGQA74 の問 4（β の公開で `S-541` に `1.0.0` を入れるか）の答えと一緒に、波 3 で書く。
6. ⭐ **`IMPS-1079` の版の 1 行の札 `schemaVersion:` を `grsJsonVersion:` にする。** AI に渡す文の札がファイルの根のキーと同じ綴りなら、AI は札をそのままキーに写せる（`JDG-4705` のファイルの根の名）。
7. ⭐ **波を 3 つに分け、仕様・原稿・コード・試験の改名を 1 つの波（波 1）にまとめる。** 理由は 4 節。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 | 波 |
| --- | --- | --- | --- | --- |
| 1 | `GRS JSON` の形式の版を semver にし、3 つの数の意味と上げ方を決める | 表 T-660 の `IMPS-1012`・`IMPS-1013`・`IMPS-1014`、`FR-073` の RATIONALE | `docs/spec/spec-ch4-15.md` | 1 |
| 2 | メジャーが上・下の文書を断り、メジャーが同じでファイルが新しい文書を中身で判じる | 表 T-660 の `IMPS-1000`〜`IMPS-1002`・`IMPS-1008`、新しい行 2（新しすぎる版・古すぎる版）、表 T-233 の `RS-91`（先行 β の文書も入れる） | 同上、`docs/spec/_source/notice-reasons.json`（`_assets/tbl-notice-reasons.md` を刷る） | 1 |
| 3 | 版が同じ文書の範囲（0 節 ③ の 2） | 表 T-660 の `IMPS-2012` | 同上 | 1 |
| 4 | 断る理由の名と添える値 | 表 T-107・表 T-400 の `formatTooNew`・`formatTooOld`・`knownSchemaVersionUtc`、新しい値 `oldestReadableGrsJsonVersion` | `docs/spec/_source/agent-api-members.json`（`npm run gen` で `_assets/tbl-agent-api-members.md`） | 1 |
| 5 | `AM-1`・`AM-2` の名と説明 | 表 T-107 の `AM-1`・`AM-2` | 同上 | 1 |
| 6 | `readSchema` の引数と答えの頭 | 表 T-107 の `AM-30`、`AG-12` の ④ | 同上、`docs/spec/spec-ch4-15.md`、`docs/spec/_assets/design-mcp-relay.md` の 3.1 | 1 |
| 7 | ファイルの根の 2 つのキー | 表 T-052 の `DR-4`、表 T-649 の `IMPS-943`、表 T-342 の `BK-6`、表 T-723 の `IMPS-1317`、表 T-737 の `IMPS-1381` | `docs/spec/_source/erd.json`（`grs-document.schema.json` と `fig-erd-*.md` を刷る）、`docs/spec/spec-ch4-13.md`、`spec-ch4-15.md`、`spec-ch6-7.md` | 1 |
| 8 | 刊行するスキーマの変更の台帳の行のキーと最初の行 | `x-grsChanges`（`05-07-design.md` の Chapter 6.2） | `docs/spec/_source/grs-json-changes.json` | 1 |
| 9 | HTML の meta の名 | 表 T-671 の `IMPS-2011`、`SCN-112` | `docs/spec/spec-ch4-15.md`、`docs/spec/08-10-test.md`、`vite.config.ts` | 1 |
| 10 | 最初の文の params の改名（照らし方は今のまま） | `AG-12` の ⑦、`design-mcp-relay.md` の 3.2 と 5 | `docs/spec/spec-ch4-15.md`、`docs/spec/_assets/design-mcp-relay.md` | 1 |
| 11 | AI に渡す変換の文の版の札 | 表 T-670 の `IMPS-1079` | `docs/spec/spec-ch4-15.md`、`docs/spec/_source/image-to-grs-json-prompt.{ja,en}.md` | 1 |
| 12 | 用語集の行（直す 8・足す 2・置き場の行） | `namingRules` の優先 5、`terms[]`、`renames[]` | `docs/spec/_source/glossary.json` | 1 |
| 13 | 版の規則（semver・ビルドの時刻・上げ方・`Agent API` の段） | — | `docs/development-rules/10-versions.md` の 1 節・2 節 | 1 |
| 14 | 最初の版 `1.0.0` | — | `tools/generate_startup_template.py` の `SCHEMA_VERSION`、`agent-api-members.json` の `version` | 1 |
| 15 | 版の検査と契約の試験を semver にする | 検査 76、`dfc-2950-…` と `cr-822-…` の契約の試験 | `tools/`・`.claude/skills/spec-graph-check/`・`tests/contract/` | 1 |
| 16 | 場面（新しく 5 つ、直す 1 つ）と、品質の確かめの行 | `UC-018`・`UC-012`、`SCN-112`、表 T-740 の `DPC-33` | `docs/spec/08-10-test.md` | 1 |
| 17 | 変換器が α と先行 β を受けて β（`1.0.0`）を書く | — | `tools/grs-json-converter/`（変換器の仕様 `spec/grs-json-converter-spec-ja.md`） | 2 |
| 18 | 版が違うときの動き（BGQA74）・改訂の台帳 `agent-api-revisions.json` と下限の生成器・最初の文の下限と受け入れの文の params・`QN-18`・`IMPS-1015`/`IMPS-1016`・`S-541` | `AG-12` の ⑦、表 T-234 の `QN-18`、表 T-660、表 T-206 の `S-541` | 波 3 で決める | 3 |

### 1.1 EARS の文（波 1 が当てる。行の番号は当てる日に測る）

**表 T-660（`FR-073`）**

- `IMPS-1012` 形式の版の書式と判別 —— `GRS` は、形式の版（`grsJsonVersion`）を semver の `MAJOR.MINOR.PATCH`（3 つの 10 進の整数をピリオドで区切る。0 のほかは頭に 0 を付けない。pre-release とビルドの印を付けない）で書くこと。<br>`GRS` は、2 つの版を、メジャー・マイナー・パッチの順に整数として比べること。<br>`GRS` は、版を文字列の大小で比べないこと。
- `IMPS-1013` 版が表す互換 —— `GRS` は、形式の版の 3 つの数に、次の意味を持たせること。メジャー —— 今ある項目の意味を変えるか、項目を消す変更。マイナー —— 項目を足す変更。パッチ —— スキーマの説明だけの変更。
- `IMPS-1014` 形が変わったときの版 —— 文書の形（表 T-058 の列と 表 T-052 の鍵）か、刊行するスキーマの説明が変わったとき、`GRS` は、`IMPS-1013` の 3 つのうち当たる最も上の数を 1 つ上げ、上げた数より下の数を 0 にすること。
- （新）新しすぎる版 —— もし開いた文書の `grsJsonVersion` のメジャーが、動いている造りの知る最大の版（`newestKnownGrsJsonVersion`）のメジャーより大きい場合、`GRS` は、中身を調べずに文書を拒み、表 T-233 の `RS-64` を告げること。<br>`Agent API` で拒むとき、`GRS` は、理由の区分を `grsJsonVersionTooNew` とし、`newestKnownGrsJsonVersion` を添えること。
- （新）古すぎる版 —— もし開いた文書の `grsJsonVersion` のメジャーが、動いている造りの読む最も古い版（`oldestReadableGrsJsonVersion`）のメジャーより小さい場合か、文書が `grsJsonVersion` を持たない場合、`GRS` は、文書を拒み、表 T-233 の `RS-91` を告げること。<br>`Agent API` で拒むとき、`GRS` は、理由の区分を `grsJsonVersionTooOld` とし、`oldestReadableGrsJsonVersion` と変換のページの URL を添えること。
- `IMPS-1001` 読めない版（書き直す） —— `GRS` は、メジャーが動いている造りの知る最大の版と同じで、マイナーかパッチが大きい版を、読めない版とすること。
- `IMPS-1002`・`IMPS-1008` —— 文は今のまま（読めない版で、読めなかった列が無ければ開いて `RS-63` を告げ、あれば `FR-360` のとおり拒む）。読めない版の範囲が `IMPS-1001` で狭まる。
- `IMPS-2012` 壊れた所（1 文目だけ直す） —— `GRS` は、版が同じ文書（`grsJsonVersion` のメジャーが動いている造りの知る最大の版と同じで、造りの知る最大の版より新しくない文書）のスケジュールデータの群のうち、次の 2 つを壊れた所として数えること。

**表 T-107（`AM-1`・`AM-2`・`AM-30`）と 表 T-400**

- `AM-1` `pageAgentApiVersion` —— 説明の頭に「このページの `Agent API` の版（semver、例 `1.0.0`）」を書く。
- `AM-2` `newestKnownGrsJsonVersion` —— 説明の頭に「このページの GRS が知る最新の `GRS JSON` の版（semver、例 `1.0.0`）。開いている文書の版は `readDocument` が返す `grsJsonVersion`」を書く（BGQA72 の名の問い状の 4 回目で、名だけでは page と relay のどちらかが中程度の確信だった）。
- `AM-30` `readSchema` —— AI が任意の引数 `requestedGrsJsonVersion` を渡したとき、`GRS` は、取次で、引数の版を取次のスキーマの版と比べること。<br>もし引数のメジャーが取次のスキーマのメジャーと違う場合、`GRS` は、取次で、`grsJsonVersionTooNew` か `grsJsonVersionTooOld` の拒否を値で返すこと（`AG-9a`）。<br>もし引数のメジャーが同じでマイナーかパッチが大きい場合、`GRS` は、取次で、スキーマを返し、知らない鍵を消さずに残すことと、GRS Relay の更新を勧める注を添えること（`JDG-4703`）。<br>`GRS` は、答えの頭の版を `grsJsonVersion` と書くこと。

**表 T-052（`DR-4`）**

- ルート直下の 5 つを `$schema` / `grsJsonVersion` / `writerBuiltAt` / `documentStamp` / `changeLogEntries` とする。`grsJsonVersion` は semver の文字列（`IMPS-1012`）、`writerBuiltAt` は書いた造りのビルドの時刻（UTC の秒まで、`YYYY-MM-DDTHH:MM:SSZ`）で、デバッグのためだけの値であり、読めるかどうかの判定に使わない。

**`AG-12` の ⑦**

- `GRS` は、ページから、最初の文で、鍵とともに、ページの `Agent API` の版（表 T-107 の `AM-1`、`pageAgentApiVersion`）を取次へ渡すこと。<br>⚠️ 文書の形式の版は渡さない —— `GRS JSON` の形が変わると `Agent API` の版も上がる（10-versions の 2 節）。<br>照らし方（同じでなければ断る）は波 3 まで今のまま。

**`10-versions.md`**

- 1 節: 「版はすべて UTC の秒までの時刻」を、「互換を判じる版（`GRS JSON` の形式の版と `Agent API` の版）は semver。ビルドの版は UTC の秒までの時刻で別に持ち、互換の判定に使わない」に改める（`JDG-4691`・`JDG-4697`）。
- 2 節の `GRS JSON` の行: 名を `grsJsonVersion` に、形を semver に、「何が決めるか」を `IMPS-1013` の 3 段に改める。
- 2 節の `Agent API` の行: 名を `pageAgentApiVersion`（ページ）に、形を semver に改める。`JDG-2986` の「呼び方が少しでも変われば上げる」を、「壊すならメジャー、足すならマイナー、説明だけならパッチ」に書き直す（BGQA72 の 12 回目の注）。`GRS JSON` の形の変更は同じ段で上げる（0 節 ③ の 3）。
- 2 節の GRS の HTML の行: meta の名を `grs-built-at` に改める。
- β で両方を `1.0.0` から始める（`JDG-4698`）。

### 1.2 場面（Gherkin、波 1 が `08-10-test.md` に当てる）

```gherkin
@UC-018.RJ @FR-073
Scenario: 形式の版のメジャーが造りより大きい文書は、中身を見ずに断る
  Given GRS の造りが知る最新の GRS JSON の版は 1.4.0 である
  When 作成者は grsJsonVersion が 2.0.0 の文書を開く
  Then GRS は文書を開かずに RS-64 を告げる
  And GRS は読めなかった列を数えない

@UC-018.RJ @FR-073
Scenario: grsJsonVersion を持たない文書は、変換のページへ案内して断る
  Given GRS の造りが読む最も古い GRS JSON の版は 1.0.0 である
  When 作成者は schemaVersionUtc が 2026-11-29T06:07:34Z で grsJsonVersion を持たない文書を開く
  Then GRS は文書を開かずに RS-91 を告げ、変換のページの URL を示す

@UC-018.OK @FR-073
Scenario: マイナーだけ新しく、知らない鍵の無い文書は開く
  Given GRS の造りが知る最新の GRS JSON の版は 1.4.0 である
  When 作成者は grsJsonVersion が 1.5.0 で、造りのスキーマに無い鍵を持たない文書を開く
  Then GRS は文書を開き、RS-63 を告げる

@UC-018.RJ @FR-360
Scenario: マイナーだけ新しく、知らない鍵のある文書は断る
  Given GRS の造りが知る最新の GRS JSON の版は 1.4.0 である
  When 作成者は grsJsonVersion が 1.5.0 で、造りのスキーマに無い鍵を 1 つ持つ文書を開く
  Then GRS は文書を開かずに RS-64 を告げる
  But GRS は知らない鍵を捨てて開かない

@UC-012.OK @FR-064
Scenario: readSchema は、マイナーだけ新しい版を求められたら、スキーマと更新の勧めを返す
  Given GRS Relay のスキーマの GRS JSON の版は 1.4.0 である
  When AI は requestedGrsJsonVersion を 1.5.0 として readSchema を呼ぶ
  Then GRS Relay は版 1.4.0 のスキーマを返す
  And GRS Relay は、知らない鍵を消さずに残すことと GRS Relay の更新を勧める注を添える
  But GRS Relay は requestedGrsJsonVersion が 2.0.0 のときは grsJsonVersionTooNew で拒む
```

`SCN-112` は、`schemaVersionUtc` を `grsJsonVersion` に、2 つの版の値を `1.0.0`（形式の版）と時刻（ビルドの版）に直す。

## 2. 予測（波 1 が当てた後に突き合わせる）

| 何 | 数 | 中身 |
|:---|---:|:---|
| tables（触る表） | 13 | T-660・T-107・T-400・T-035・T-052・T-233・T-649・T-342・T-670・T-671・T-723・T-737・T-740（T-107 と T-400 は `agent-api-members.json` から刷る。T-649・T-723・T-740 は名と値の書き換えだけ） |
| rows（足す行） | 2 | 表 T-660 に 2（新しすぎる版・古すぎる版）。`oldestReadableGrsJsonVersion` は 表 T-400 の `AV-3`（`Refusal`）の欄で、行ではない |
| rows（書き直す行） | 19 | `IMPS-1001`・`IMPS-1012`・`IMPS-1013`・`IMPS-1014`・`IMPS-2012`・`AM-1`・`AM-2`・`AM-30`・`AV-3`・`AV-4`・`AG-12`・`DR-4`・`RS-91`（先行 β の文書も入れる）・`IMPS-943`・`BK-6`・`IMPS-1079`・`IMPS-2011`・`IMPS-1381`・`DPC-33`（`IMPS-1317` は名だけで、数に入れない） |
| uids（新しい ID） | 7 | `IMPS` 2、場面 5 |
| figures | 2 | `fig-erd-detail.md`・`fig-erd-overview.md`（`erd.json` から刷る。ルートの 2 つの名だけ） |
| 用語集 | 直す 8・足す 2＋置き場の行 | `JDG-4706`。置き場の行は `pageAgentApiVersion`（最初の文の params）・`readSchema` の答えの頭・`grs-built-at`・`x-grsChanges` の行の `grsJsonVersion` |

### 2.1 影響（`impact.py` と `induced.py`、develop `b00257ea`・`cd4fd025`、2026-12-20）

- `impact.py T-660` —— 26 行。指す要求 `FR-360`・`FR-361`・`FR-382`・`FR-064`、2 次 `FR-073`・`FR-369`。
- `impact.py T-035` —— 13 行、要求 16、2 次 65。`impact.py T-107` —— 30 行、要求 10、2 次 58。
- `AM-1`・`AM-2` を引く所: `FR-064`、`05-07-design.md:660`、`design-mcp-relay.md:118,135`。`S-541` を引く所: `FR-073`、`05-07-design.md:2102`（波 3）。
- `induced.py FR-073 FR-360 FR-361 FR-064 FR-150 T-660 T-035 T-107 T-233 T-052` —— 種 10、種の間の辺 15、閉路 1（大きさ 3: `FR-073`・`FR-360`・`FR-361`）。⛔ 波 1 は、閉路の 3 つの要求を 1 つの計画で 1 度に書く。
- 直す前の `check.sh`（develop `cd4fd025`）: 赤は 58 だけ（クラウドに `msedge` が無い。CLAUDE.md の 3.4）。

## 3. 改名

### 3.1 改名の表（用語集の `renames[]` に写す。from・version・reason・basis）

| 旧 | 新 | 置き場 | 理由 | 根拠 |
|:---|:---|:---|:---|:---|
| `schemaVersionUtc` | `grsJsonVersion` | ファイルの根・`readSchema` の答えの頭 | 値が semver になり、何の版かを名に書く（OKPN） | `JDG-4705` |
| `schemaVersionUtc` | `newestKnownGrsJsonVersion` | 道具 `AM-2` | 開いている文書の版と、造りが知る最新の版を分ける | `JDG-4705` |
| `schemaVersionUtc` | （消す） | 最初の文 `relayKeyPresented` の params | `Agent API` の版に含めた（0 節 ③ の 3） | `JDG-4705` |
| `buildVersionUtc` | `writerBuiltAt` | ファイルの根 | ビルドの時刻は版と呼ばず At で終える | `JDG-4704`・`JDG-4705` |
| `grs-build-version` | `grs-built-at` | HTML の meta | 同上 | `JDG-4705` |
| `agentApiVersionUtc` | `pageAgentApiVersion` | 道具 `AM-1`・最初の文の params | page と relay のどちらの版かを名に書く（優先 9） | `JDG-4705` |
| `knownSchemaVersionUtc` | `newestKnownGrsJsonVersion` | 断るときに添える値 | `AM-2` と同じ値・同じ名 | `JDG-4705` |
| `formatTooNew` | `grsJsonVersionTooNew` | 拒否の理由 | 何の形式かを名に書く（オーナー「formatってだけだとなんのフォーマットか不明」） | `JDG-4705` |
| `formatTooOld` | `grsJsonVersionTooOld` | 拒否の理由 | 同上 | `JDG-4705` |
| `version` | `grsJsonVersion` | `x-grsChanges` の行 | ファイルの根と同じ値・同じ名 | `JDG-4705` |
| `versionUtcKeys` | `versionKeys` | 用語集の `namingRules` の優先 5 | 互換の版は semver、ビルドは At | `JDG-4704` |

足す名（今の木に無い）: `oldestReadableGrsJsonVersion`・`requestedGrsJsonVersion`（波 1）、`minimumRelayAgentApiVersion`・`recommendedRelayAgentApiVersion`・`pageBuiltAt`・`relayAgentApiVersion`・`relayBuiltAt`・`minimumPageAgentApiVersion`・`recommendedPageAgentApiVersion`（波 3）。`MCP` の `serverInfo.version` は変えない。

⭐ β の前なので、古い名を読み替えない（規則 02 の 2.6 の 3）。古い名のキーを持つ文書は、`grsJsonVersion` を持たない文書として `grsJsonVersionTooOld` で断る（0 節 ③ の 1）。

### 3.2 改名の前の数（2026-12-20、develop `cd4fd025`、`git grep -lw -- <名>` のファイルの数）

| 旧の名 | 全体 | docs/spec | src | tests | tools | docs/development-records | change-request | studies | ほか |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `schemaVersionUtc` | 344 | 17 | 14 | 238 | 8 | 4 | 3 | 41 | 19 |
| `buildVersionUtc` | 59 | 8 | 9 | 6 | 2 | 3 | 1 | 29 | 1 |
| `agentApiVersionUtc` | 52 | 4 | 6 | 22 | 1 | 4 | 2 | 9 | 4 |
| `knownSchemaVersionUtc` | 24 | 4 | 4 | 4 | 1 | 2 | 1 | 7 | 1 |
| `formatTooNew` | 24 | 3 | 1 | 3 | 0 | 2 | 1 | 13 | 1 |
| `formatTooOld` | 23 | 3 | 1 | 2 | 1 | 3 | 0 | 12 | 1 |
| `grs-build-version` | 20 | 1 | 2 | 4 | 3 | 4 | 1 | 2 | 3 |
| `versionUtcKeys` | 4 | 1 | 0 | 0 | 0 | 2 | 0 | 1 | 0 |

- 大文字で始まる形（`git grep -l`、記録・`studies/`・`change-request/` を除く）: `SchemaVersionUtc` 20（`dist/index.html`・`docs/grs-json-converter/index.html` を含む）・`BuildVersionUtc` 5・`FormatTooNew` 2・`FormatTooOld` 2。snake_case と kebab-case の形（`schema_version_utc` ほか）は 0。`SCHEMA_VERSION` は 35（道具の定数の名。値だけ変え、名は変えない）。
- 「ほか」は `docs/guides/`・`docs/about/samples/`・`demo/server-sync/` の見本の文書など。⭐ 見本の文書は波 1 で `1.0.0` の形に直す（`docs/guides/schedule-to-grs-json/` は AI に渡す手引き）。
- 新しい名 17 個（3.1 節の足す名と表の新の名）は、記録を除く木に 0 件（`git grep -lw -- <名> -- . ':!docs/development-records'`）。
- 改名の後に当たってよい所: 用語集の `renames[]`、記録（`docs/development-records/`・`studies/`・`change-request/`・`docs/review/`）、古い名を断る扱いの文と試験（規則 02 の 2.6 の 5）。

## 4. 波の計画

| 波 | 中身 | 誰 | なぜこの切り方か |
|:---|:---|:---|:---|
| 0 | 本 CR だけ | Designer（本スレッド） | 決まった部分を先に固め、BGQA74 を待つ間に波 1 を起こせるようにする |
| 1 | 1 節の 1〜16 —— 仕様の文・原稿（`glossary.json`・`erd.json`・`agent-api-members.json`・`grs-json-changes.json`・2 つのプロンプト）・刷り物・コード・試験・見本の文書・`10-versions.md`・検査 76 と契約の試験 | Implementer 1 本（Opus 5.5 high。名・スキーマ・保存と読み込みに触れる） | ⛔ 規則 02 の 3.5 —— 原稿の行と、それを読むコードは同じ巡で着地させる。`schemaVersionUtc` は 238 個の試験のファイルが持ち、名簿を読む側が知らない名で投げるので、分けると試験が大きく落ちる。閉路 `FR-073`・`FR-360`・`FR-361` も 1 度に書く（2.1 節） |
| 2 | 変換器が α と先行 β を受けて `1.0.0` を書く | Implementer（波 1 の後） | `tools/grs-json-converter/` は製品と別に組むので、波 1 と別にできる。⛔ β の公開の前に着地させる —— 波 1 の後の GRS は先行 β のファイルを断り、変換器へ案内する |
| 3 | 1 節の 18（BGQA74 の答え） | Designer → Implementer | 動きはオーナーの裁定待ち。名は `JDG-4705` で決まっている |

⚠️ 波 1 は大きい（記録を除いて 300 を超えるファイル）。改名は `tools/apply_glossary_renames.py` と機械の置き換えで行い、意味を変える文（1.1 節）だけを手で書く。改名の後に 3.2 節と同じ命令で数え直し、当たってよい所だけが残ることを確かめる。

## 5. 試験（Implementer と Verifier へ）

- 単体試験: semver の比べ方（`1.10.0` > `1.9.0`、文字列の大小と食い違う組）。書式に合わない版（`1.0`・`01.0.0`・`1.0.0-beta`・時刻）を `schemaViolation` で断る。
- 単体試験: 1.2 節の 5 つの場面を、`json-codec.ts` の読む路と取次の `readSchema` で確かめる。
- 契約の試験: `GRS JSON` の形の指紋が変わったとき、`grsJsonVersion` と `Agent API` の版が同じ段で上がることを確かめる（0 節 ③ の 3）。
- e2e は Integrator に頼む（取次とページが `1.0.0` 同士で繋がる）。

## 6. 検査の赤と、統合役に頼む基準線

本 CR は変更要求のファイル 1 つだけで、仕様・原稿・コードを変えない。基準線に行を足さない。

## 7. 再現の手順

```bash
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py FR-073 FR-360 FR-361 FR-064 FR-150 T-660 T-035 T-107 T-233 T-052
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-660 T-035 T-107
for n in schemaVersionUtc buildVersionUtc agentApiVersionUtc knownSchemaVersionUtc formatTooNew formatTooOld grs-build-version versionUtcKeys; do git grep -lw -- "$n" | wc -l; done
```

## 8. 台帳に書いてほしい文（Integrator へ）

- `handoff.md`: 「`CR-905`（版の互換性をゆるめる）の変更要求を develop へ。波 1（改名と `GRS JSON` の読み方、Implementer 1 本）が次。波 3 は BGQA74 の答えを待つ」
- `rulings.md`: 本 CR の 0 節 ③ の 7 つを、オーナーが覆してよい Designer の決めとして 1 行に。
