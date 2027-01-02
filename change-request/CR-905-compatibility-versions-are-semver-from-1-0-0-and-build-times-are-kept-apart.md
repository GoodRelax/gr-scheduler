# CR-905 —— 互換を判じる版を semver（`1.0.0` から）にし、ビルドの時刻を版と別に持ち、`GRS JSON` はメジャーで断ってマイナーは中身で判じる

> 状態: ⭐ **変更要求だけ（波 0）**。仕様・原稿・コード・試験はまだ変えない。PR 136 のレビュー（止める 3・大 4・小 5）を 9 節で当てた —— 2026-12-20、Projects の Designer のスレッド「GRS Relay の版の互換性をゆるめる」（枝 `claude/project-thread-cb7c5g`、develop `cd4fd025` から）。
> 起こり: オーナー 2026-12-16「今のバージョンだと互換性がきつすぎてやりにくい。」。GQA BGQA72（`docs/development-records/owner-qa/goodrelax-qa-b72-relay-version-compat.md`、12 回で閉じた）。オーナー 2026-12-20「決まったところは、先に書き始めろ」。
> 当てる裁定: `JDG-3807`（β の GRS JSON の凍結。下の範囲に限って開ける）・`JDG-4691`（P4）・`JDG-4695`・`JDG-4696`・`JDG-4697`・`JDG-4698`（`1.0.0` から）・`JDG-4699`（先行 β は変換器へ）・`JDG-4700`（NDD 基準を待たない）・`JDG-4702`（`GRS JSON` の読み方）・`JDG-4703`（`readSchema` の引数）・`JDG-4704`（用語集の優先 5）・`JDG-4705`（名）・`JDG-4706`（用語集の行）。
> ⛔ 凍結を開ける範囲（`JDG-3807`・`JDG-4138`）: `JDG-4704`・`JDG-4705` が、ファイルの根の 2 つのキー（`schemaVersionUtc` → `grsJsonVersion`、`buildVersionUtc` → `writerBuiltAt`）の名とその説明（semver の `pattern` と例、ビルドの時刻の説明）と、`x-grsChanges` の行のキー（`version` → `grsJsonVersion`）に限って凍結を開ける持ち主の裁定である。ほかのキー・構成・必須・型は変えない。波 1 の席は、この範囲を広げない。
> 本 CR が持たないもの: 版が違うときの GRS と GRS Relay の動き（誰が判じるか・場面ごとの動き・警告とエラーの出し先・`S-541`）。GQA BGQA74（`docs/development-records/owner-qa/goodrelax-qa-b74-relay-version-behavior.md`）で決まった。波 3 で書く（10 節に骨）。
> ⭐ BGQA74 は 2026-12-20 16:09 JST に閉じた（残 0）。オーナーは問 1〜7 のすべてに a と答えた。裁定の行の案は共有フォルダの `bxx-relay-version-compat/ledger-proposals-b74.md`（JDG の番号は Integrator が付ける。本 CR では「BGQA74 の問 N」と書く）。波 1 は今から起こせる。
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
- 出たこと（R1b、完全性。PR 136 の M1）: マイナーで必須の鍵を足すと、同じメジャーの古い文書は鍵が欠けて `IMPS-1007` で拒まれる。⇒ `IMPS-1013` のマイナーを「任意の鍵を足す・値を足す・値の幅を広げる」に狭め、必須の鍵を足す変更と値の幅を狭める変更をメジャーに置く。`JDG-4702` の文を狭めるので BGQA74 の問 7 で問い、オーナーは a と答えた。
- 出たこと（OKPN。PR 136 の m3）: 「版が同じ文書」に古いマイナーの文書を入れると、名と中身が食い違う。⇒ 「版が同じ文書」の定義（`IMPS-2012`）は変えず、古いマイナーの文書を同じに扱う行を別に足す（0 節 ③ の 2）。
- 改名の手順（07 付録 A.2、規則 02 の 2.6）: 改名の前の数を 3 節に書いた。新しい名 17 個は、今の木に 1 つも無い（3.2 節）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **`grsJsonVersion` を持たない文書（α の文書と、先行 β の `schemaVersionUtc` だけを持つ文書）は、メジャーが下の文書と同じに `grsJsonVersionTooOld` で断り、変換器へ案内する（`RS-91`）。** `JDG-4699` の「β の GRS は先行 β のファイルを断り、変換器へ案内する」を、キーの有る無しで判じる形にした。代わりの案（`schemaVersionUtc` の値を見て α と先行 β を分ける）は、断り方が同じなので分けない。画面の文（`RS-91` の「α 版」）は BGQA74 の問 5 の a で、「（α 版）」を消した文にする。
2. ⭐ **メジャーが同じでファイルの版が造りの版より古い文書（古いマイナーの文書）は、「版が同じ文書」（`FR-382` の壊れた所の問い）と同じに扱う。「版が同じ文書」の定義（`IMPS-2012`）は変えず、表 T-660 に行を 1 つ足す。** マイナーは任意の鍵を足すだけなので（BGQA74 の問 7 の a）、古いマイナーの文書は造りのスキーマにある鍵だけを持ち、欠けた鍵は任意である。代わりの案（古いマイナーを `IMPS-1015` の「古い形」として断る）は、壊さない変更でも開けなくなり、本 CR の目的に反する。
3. ⭐ **`GRS JSON` の形が変わったときは、`Agent API` の版も同じ段で上げる。** `JDG-4705` で最初の文から文書の形式の版を消し、`Agent API` の版に含めた（BGQA72 の 9 回目の名の表「Agent API の版に含める」）。`GRS JSON` のメジャーを上げる変更は `Agent API` のメジャーを、マイナーはマイナーを、パッチはパッチを上げる。
4. ⭐ **波 1 では、最初の文の版の照らし方を、今の「同じでなければ断る」のまま値だけ semver にする。** 下限と勧める版（`minimumRelayAgentApiVersion` ほか）は BGQA74 の答えで動きが決まるので、波 3 で足す。波 1 の後も、取次が配ったページは取次と同じ版なので繋がる（`AG-12` の ⑦ の最後の文）。⛔ 波 1 の照らし方のまま GRS Relay を β で配ると、配った GRS Relay が後の版のページを断り続ける（PR 136 の B3）。⇒ BGQA74 の問 6 の a で、波 1・2・3 のすべてを β の公開の前に入れる。
5. ⭐ **`IMPS-1015`・`IMPS-1016`（公式運用の前と後）は波 1 で直さない。** BGQA74 の問 4 の a（β の公開で `S-541` に `1.0.0` を入れる）を、波 3 で書く（10 節）。
6. ⭐ **`IMPS-1079` の版の 1 行の札 `schemaVersion:` を `grsJsonVersion:` にする。** AI に渡す文の札がファイルの根のキーと同じ綴りなら、AI は札をそのままキーに写せる（`JDG-4705` のファイルの根の名）。
7. ⭐ **波を 3 つに分け、仕様・原稿・コード・試験の改名を 1 つの波（波 1）にまとめる。** 理由は 4 節。
8. ⭐ **刊行するスキーマの変更の台帳（`grs-json-changes.json`）は、足すだけの規則を保つ。** CR-851 の行の値（`2026-11-29T06:07:34Z`・`refused`・`ScheduleDocument`・`schemaVersionUtc`）は書き換えない —— `column` は「その版より前の名」なので旧の名が正しく、変換器は先行 β をこの値で見分ける（`JDG-4699`）。`1.0.0` の行を、変えた列ごとに 2 つ足す（`schemaVersionUtc` と `buildVersionUtc`、どちらも `refused`）。`renamed`（`to` を持ち、最新の GRS が古い名を新しい名へ移して読む）は選ばない —— `JDG-4699` の b で、β の GRS は先行 β の文書を読み替えずに断り、変換器へ案内する。名と同時に値の形（時刻 → semver）も変わるので、名を移すだけでは読めない。2 行の根拠の裁定は `JDG-4699`（断る）で、名は `JDG-4705` である。検査 76 の `RULED_BEFORE_DECLARATION` には、2 行を `('JDG-4699', {'kind': 'refused', 'entity': 'ScheduleDocument', 'column': 'schemaVersionUtc'})` と、同じ形の `buildVersionUtc` の対で足す（`S-541` が `null` の間に足してよい根拠は、`JDG-3765` の「β から後は、形を変える CR ごとに、変わったキー 1 つにつき 1 行を足す」）。行のキー `version` だけは、台帳の形の改名（`JDG-4705`）としてすべての行で `grsJsonVersion` に直す。台帳の最新の版は、値の大小ではなく最後の行とする（時刻の形と semver が並ぶので、`max()` では決まらない）。
9. ⭐ **用語集の行の `key` も新しい名に直し、`AM-2` と断るときに添える値の 2 行を、1 つの行 `newestKnownGrsJsonVersion` にまとめる。** `JDG-4705` は 2 つを「同じ値・同じ名」とした。1 つの名に 2 つの行を持たせると、用語集の中で OKPN が崩れる。`renames[]` の `version` は `"GRS JSON 1.0.0 / Agent API 1.0.0"` とする（今の行の `"GRS JSON beta / Agent API names"` と同じ形）。
10. ⭐ **メジャーが同じでファイルが新しく、読めなかった列がある文書（`FR-360`）も、`Agent API` では `grsJsonVersionTooNew` で拒む。** 名の意味（この GRS には新しすぎる版）が今の `formatTooNew` と同じ範囲を言う。添える値は、メジャーで断るときは `newestKnownGrsJsonVersion` だけ（中身を見ない）、読めなかった列で断るときは `newestKnownGrsJsonVersion` と `documentFaults`。
11. ⭐ **`grsJsonVersion` が semver の書式に合わない文書（`1.0`・`01.0.0`・`1.0.0-beta`・時刻の形）は、版の判定の前に、表 T-233 の `RS-25` で拒む。** `Agent API` の理由の区分は `schemaViolation`。書式に合わない値は、新しいとも古いとも言えない。
12. ⭐ **`oldestReadableGrsJsonVersion` の値は、`newestKnownGrsJsonVersion` のメジャーに `.0.0` を付けた版とする。** `JDG-4702` はメジャーが下の文書を断るので、値はメジャーから定まる。人が別に決める値にしない。
13. ⭐ **取次の `readSchema` が `grsJsonVersionTooOld` で断るときも、変換のページの URL（`S-638` と同じ値）を `converterUrl` で添える。** AI が人に変換の手順を告げられるようにする。`converterUrl` の説明の「α の文書を β の形に変換する」は、「古い形式の文書を、この造りが読む形式に変換する」に直す。
14. ⭐ **ヘルプの版の行の札「GRS バージョン {version}」（`display-words.json`）は波 1 で変えない（PR 136 の m5）。** `JDG-4704` が決めたのはキーの名である。画面の語を変えるにはオーナーの裁定が要り、版の行は、ビルドの時刻と `GRS JSON` の版を並べて見せるだけである。変えるなら、後の GQA で問う。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 | 波 |
| --- | --- | --- | --- | --- |
| 1 | `GRS JSON` の形式の版を semver にし、3 つの数の意味と上げ方を決める | 表 T-660 の `IMPS-1012`・`IMPS-1013`・`IMPS-1014`、`FR-073` の RATIONALE | `docs/spec/spec-ch4-15.md` | 1 |
| 2 | メジャーが上・下の文書を断り、メジャーが同じでファイルが新しい文書を中身で判じる。書式に合わない版を断る | 表 T-660 の `IMPS-1000`〜`IMPS-1002`・`IMPS-1008`、新しい行 3（新しすぎる版・古すぎる版・書式に合わない版）、表 T-233 の `RS-64`（メジャーの場合を入れる）・`RS-91`（先行 β の文書も入れる） | 同上、`docs/spec/_source/notice-reasons.json`（`_assets/tbl-notice-reasons.md` を刷る） | 1 |
| 2a | `RS-91` の画面の文（BGQA74 の問 5） | 表 T-233 の `RS-91` | `docs/spec/_source/display-words.json`（`npm run gen` で `src/adapter/screen-renderer/display-words.json`）の `RS-91` の `text` の日英 | 1 |
| 3 | 古いマイナーの文書を、版が同じ文書と同じに扱う（0 節 ③ の 2） | 表 T-660 の新しい行 1 | 同上 | 1 |
| 4 | 断る理由の名と添える値 | 表 T-400 の `AV-3`（`knownSchemaVersionUtc`・`converterUrl`・`documentFaults` の説明、新しい欄 `oldestReadableGrsJsonVersion`）・`AV-4`（`formatTooNew`・`formatTooOld`） | `docs/spec/_source/agent-api-members.json`（`npm run gen` で `_assets/tbl-agent-api-members.md`） | 1 |
| 5 | `AM-1`・`AM-2` の名と説明 | 表 T-107 の `AM-1`・`AM-2` | 同上 | 1 |
| 5a | `Agent API` の版の書式と、呼び方が変わったときの約束（波 1 の Implementer の報告） | 表 T-035 の `AG-1`、表 T-107 の前書き | `docs/spec/spec-ch4-15.md`、`docs/spec/_source/agent-api-members.json`（`_assets/tbl-agent-api-members.md` を刷る）、試験 `cr-765-t-107-the-printed-call-shapes.contract.test.ts` の 2 つの文 | 1 |
| 6 | `readSchema` の引数と答えの頭 | 表 T-107 の `AM-30`、`AG-12` の ④ | 同上、`docs/spec/spec-ch4-15.md`、`docs/spec/_assets/design-mcp-relay.md` の 3.1 | 1 |
| 7 | ファイルの根の 2 つのキー | 表 T-052 の `DR-4`、表 T-649 の `IMPS-943`、表 T-342 の `BK-6`、表 T-723 の `IMPS-1317`、表 T-737 の `IMPS-1381` | `docs/spec/_source/erd.json`（`grs-document.schema.json` と `fig-erd-*.md` を刷る）、`docs/spec/spec-ch4-13.md`、`spec-ch4-15.md`、`spec-ch6-7.md` | 1 |
| 8 | 刊行するスキーマの変更の台帳: 行のキーの改名、`1.0.0` の行を 2 つ足す、最新の版を最後の行にする（0 節 ③ の 8） | `x-grsChanges`（`05-07-design.md` の Chapter 6.2） | `docs/spec/_source/grs-json-changes.json`、原稿のスキーマ `docs/development-rules/manuscript-schemas/grs-json-changes.schema.json`（キーの名・`pattern` を時刻の形か semver に・説明）、`tools/generate_startup_template.py` の `ledger_version()`、検査 76 の `.claude/skills/spec-graph-check/check-grs-json-ledger.py`（並びの確かめと、`RULED_BEFORE_DECLARATION` に `JDG-4699` の対を 2 つ。0 節 ③ の 8） | 1 |
| 9 | HTML の meta の名 | 表 T-671 の `IMPS-2011`、`SCN-112` | `docs/spec/spec-ch4-15.md`、`docs/spec/08-10-test.md`、`vite.config.ts` | 1 |
| 10 | 最初の文の params の改名（照らし方は今のまま） | `AG-12` の ⑦、`design-mcp-relay.md` の 3.2 と 5 | `docs/spec/spec-ch4-15.md`、`docs/spec/_assets/design-mcp-relay.md` | 1 |
| 11 | AI に渡す変換の文の版の札 | 表 T-670 の `IMPS-1079` | `docs/spec/spec-ch4-15.md`、`docs/spec/_source/image-to-grs-json-prompt.{ja,en}.md` | 1 |
| 12 | 用語集の行（直す 10 のうち 2 行を 1 行にまとめる・足す 2・置き場の行 4。0 節 ③ の 9 と 3.3 節） | `namingRules` の優先 5、`terms[]`、`renames[]` | `docs/spec/_source/glossary.json` | 1 |
| 13 | 版の規則（semver・ビルドの時刻・上げ方・`Agent API` の段） | — | `docs/development-rules/10-versions.md` の 1 節・2 節 | 1 |
| 14 | 最初の版 `1.0.0` | — | `tools/generate_startup_template.py` の `SCHEMA_VERSION`、`agent-api-members.json` の `version` | 1 |
| 15 | 版の検査と契約の試験を semver にする | 検査 76、`dfc-2950-…` と `cr-822-…` の契約の試験 | `tools/`・`.claude/skills/spec-graph-check/`・`tests/contract/` | 1 |
| 16 | 場面（新しく 8 つ、直す 1 つ）と、品質の確かめの行 | `UC-018`・`UC-012`、`SCN-112`、表 T-740 の `DPC-33` | `docs/spec/08-10-test.md` | 1 |
| 17 | 変換器が α と先行 β を受けて β（`1.0.0`）を書く | — | `tools/grs-json-converter/`（変換器の仕様 `spec/grs-json-converter-spec-ja.md`） | 2 |
| 17a | 変換器と初期テンプレートの生成器が台帳から先行 β の値を読む所（波 1 と波 2 の継ぎ目。1.3 節） | — | `tools/grs-json-converter/build_converter_page.py` の `beta_value()`、`tools/generate_startup_template.py`、変換器の試験 3 つ | 1 |
| 18 | 版が違うときの動き（BGQA74・BGQA75）—— 12 節に文と置き場 | 12 節 | 12 節 | 3 |

### 1.1 EARS の文（波 1 が当てる。行の番号は当てる日に測る）

**表 T-660（`FR-073`）**

- `IMPS-1012` 形式の版の書式と判別 —— `GRS` は、形式の版（`grsJsonVersion`）を semver の `MAJOR.MINOR.PATCH`（3 つの 10 進の整数をピリオドで区切る。0 のほかは頭に 0 を付けない。pre-release とビルドの印を付けない）で書くこと。<br>`GRS` は、2 つの版を、メジャー・マイナー・パッチの順に整数として比べること。<br>`GRS` は、版を文字列の大小で比べないこと。
- `IMPS-1013` 版が表す互換 —— `GRS` は、形式の版の 3 つの数に、次の意味を持たせること。メジャー —— 今ある項目の意味か名を変える変更、項目を消す変更、必須の鍵を足す変更、値の幅を狭める変更。マイナー —— 無くても今の意味が保たれる任意の鍵を足す変更、今ある鍵に値を足すか値の幅を広げる変更。パッチ —— スキーマの説明だけの変更。<br>⭐ マイナーの範囲は BGQA74 の問 7 の a。
- `IMPS-1014` 形が変わったときの版 —— 文書の形（表 T-058 の列と 表 T-052 の鍵）か、刊行するスキーマの説明が変わったとき、`GRS` は、`IMPS-1013` の 3 つのうち当たる最も上の数を 1 つ上げ、上げた数より下の数を 0 にすること。
- （新）新しすぎる版 —— もし開いた文書の `grsJsonVersion` のメジャーが、動いている造りの知る最大の版（`newestKnownGrsJsonVersion`）のメジャーより大きい場合、`GRS` は、中身を調べずに文書を拒み、表 T-233 の `RS-64` を告げること。<br>`Agent API` で拒むとき、`GRS` は、理由の区分を `grsJsonVersionTooNew` とし、`newestKnownGrsJsonVersion` を添え、`documentFaults` を添えないこと。
- （新）古すぎる版 —— もし開いた文書の `grsJsonVersion` のメジャーが、動いている造りの読む最も古い版（`oldestReadableGrsJsonVersion`）のメジャーより小さい場合か、文書が `grsJsonVersion` を持たない場合、`GRS` は、文書を拒み、表 T-233 の `RS-91` を告げること。<br>`Agent API` で拒むとき、`GRS` は、理由の区分を `grsJsonVersionTooOld` とし、`oldestReadableGrsJsonVersion` と `converterUrl`（`S-638`）を添えること。<br>`GRS` は、`oldestReadableGrsJsonVersion` を、`newestKnownGrsJsonVersion` のメジャーに `.0.0` を付けた版とすること。
- （新）書式に合わない版 —— もし開いた文書の `grsJsonVersion` が `IMPS-1012` の書式に合わない場合、`GRS` は、版を比べずに文書を拒み、表 T-233 の `RS-25` を告げること。<br>`Agent API` で拒むとき、`GRS` は、理由の区分を `schemaViolation` とすること。
- （新）古いマイナーの文書 —— `GRS` は、`grsJsonVersion` のメジャーが動いている造りの知る最大の版と同じで、造りの知る最大の版より古い文書を、版が同じ文書（`IMPS-2012`）と同じに読むこと。
- `IMPS-1001` 読めない版（書き直す） —— `GRS` は、メジャーが動いている造りの知る最大の版と同じで、マイナーかパッチが大きい版を、読めない版とすること。
- `IMPS-1002`・`IMPS-1008` —— 文は今のまま（読めない版で、読めなかった列が無ければ開いて `RS-63` を告げ、あれば `FR-360` のとおり拒む）。読めない版の範囲が `IMPS-1001` で狭まる。`FR-360` で拒むとき、`Agent API` の理由の区分は `grsJsonVersionTooNew` で、`newestKnownGrsJsonVersion` と `documentFaults` を添える（0 節 ③ の 10）。
- `IMPS-2012` —— 変えない（「版が同じ文書」は、版が等しい文書のまま）。

**表 T-233（`RS-64`・`RS-91`）と画面の文**

- `RS-64` の場面: 「文書の形式の版のメジャーが、この造りが知る最大の版のメジャーより大きいか、メジャーが同じで新しく、読めなかった項目があるか、スケジュールデータの群がこの造りのスキーマに合わない」。画面の文（「この文書は新しい形式で書かれており、この版では開けません」）は変えない。
- `RS-91` の場面: 「文書の形式の版のメジャーが、この造りの読む最も古い版のメジャーより小さいか、文書が `grsJsonVersion` を持たない（α の文書と先行 β の文書）ので開けない」。
- `RS-91` の画面の文（BGQA74 の問 5 の a で決まった）: 日「この文書は古い形式で書かれており、この版では開けません」／英「The document is in an older format, and the running version of GRS cannot open the document.」。案内の文（`nextStep`）は変えない。用語集の `reasonGrsJsonVersionTooOld` の定義の「（α の文書）」も同じに直す。

**表 T-107（`AM-1`・`AM-2`・`AM-30`）と 表 T-400**

- `AM-1` `pageAgentApiVersion` —— 説明の頭に「このページの `Agent API` の版（semver、例 `1.0.0`）」を書く。
- `AM-2` `newestKnownGrsJsonVersion` —— 説明の頭に「このページの GRS が知る最新の `GRS JSON` の版（semver、例 `1.0.0`）。開いている文書の版は `readDocument` が返す `grsJsonVersion`」を書く（BGQA72 の名の問い状の 4 回目で、名だけでは page と relay のどちらかが中程度の確信だった）。
- `AM-30` `readSchema` —— AI が任意の引数 `requestedGrsJsonVersion` を渡したとき、`GRS` は、取次で、引数の版を取次のスキーマの版と比べること。<br>もし引数のメジャーが取次のスキーマのメジャーより大きい場合、`GRS` は、取次で、理由の区分を `grsJsonVersionTooNew` とした拒否に `newestKnownGrsJsonVersion` を添えて値で返すこと（`AG-9a`）。<br>もし引数のメジャーが取次のスキーマのメジャーより小さい場合、`GRS` は、取次で、理由の区分を `grsJsonVersionTooOld` とした拒否に `oldestReadableGrsJsonVersion` と `converterUrl` を添えて値で返すこと。<br>もし引数のメジャーが同じでマイナーかパッチが大きい場合、`GRS` は、取次で、スキーマを返し、下の注を添えること（`JDG-4703`）。<br>もし引数が `IMPS-1012` の書式に合わない場合、`GRS` は、取次で、理由の区分を `malformedRequest` とした拒否を値で返すこと（今の引数の誤りと同じ区分）。<br>`GRS` は、答えの頭の版を `grsJsonVersion` と書くこと。
- `readSchema` が添える注の案（AI が読む外の文。波 1 の Opus 5.5 high が用語集と規則 07 の文の決まりで確かめる）: 「GRS Relay knows GRS JSON {grsJsonVersion}, and you asked for GRS JSON {requestedGrsJsonVersion}. When you edit the file, keep every key and every value that the returned schema does not list, unchanged. Ask the person to update GRS Relay to the latest version.」（値の出どころは引数 `requestedGrsJsonVersion`。マイナーは値も足す（BGQA74 の問 7 の a）ので、キーと値の両方を残す）

**表 T-035 の `AG-1` と 表 T-107 の前書き**

- `AG-1`（2 文目と 4 文目を直す。ほかは今のまま）—— 「`GRS` は、`Agent API` に版を持たせること。<br>`Agent API` の呼び方が変わったとき、`GRS` は、版を、それまでのどの版よりも大きい版にすること（大小は `FR-073` の 表 T-660 の `IMPS-1012` の比べ方）。<br>⚠️ 版の決め方と上げ方は `docs/development-rules/10-versions.md` の表が持つ（CR-822）。<br>`GRS` は、版を、文書の形式の版（`FR-073` の 表 T-660 の `IMPS-1012`）と同じ semver の書式で書くこと。<br>版どうしは文字列の一致で比べる。<br>呼び出す側は最初に版を読む」。<br>⭐ どの数を上げるか（壊すならメジャー、足すならマイナー、説明だけならパッチ）は、仕様に書かず `10-versions.md` だけが持つ（`JDG-2980`・`JDG-2985`。検査 86）。「文字列の一致で比べる」は、波 3 が下限との比べに替えるまで今のまま。
- 表 T-107 の前書きの版の文 —— 「版は、文書の形式の版（`FR-073`）と同じ書式の semver（`MAJOR.MINOR.PATCH`）である —— 呼び方が変われば、版はそれまでのどの版よりも大きくなる（表 T-035 の `AG-1`）。」。「いまの版は … である（`AM-1` が返す値）」の値は `1.0.0` にする。試験の `VERSION_SENTENCE` と `CHANGE_RAISES_VERSION` は、この 2 つの文に合わせる。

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
@UC-018.RJ1 @FR-073
Scenario: 形式の版のメジャーが造りより大きい文書は、中身を見ずに断る
  Given GRS の造りが知る最新の GRS JSON の版は 1.4.0 である
  When 作成者は grsJsonVersion が 2.0.0 の文書を開く
  Then GRS は文書を開かずに RS-64 を告げる
  And GRS は読めなかった列を数えない

@UC-018.RJ1 @FR-073
Scenario: grsJsonVersion を持たない文書は、変換のページへ案内して断る
  Given GRS の造りが読む最も古い GRS JSON の版は 1.0.0 である
  When 作成者は schemaVersionUtc が 2026-11-29T06:07:34Z で grsJsonVersion を持たない文書を開く
  Then GRS は文書を開かずに RS-91 を告げ、変換のページの URL を示す

@UC-018.OK @FR-073
Scenario: マイナーだけ新しく、知らない鍵の無い文書は開く
  Given GRS の造りが知る最新の GRS JSON の版は 1.4.0 である
  When 作成者は grsJsonVersion が 1.5.0 で、造りのスキーマに無い鍵を持たない文書を開く
  Then GRS は文書を開き、RS-63 を告げる

@UC-018.RJ1 @FR-360
Scenario: マイナーだけ新しく、知らない鍵のある文書は断る
  Given GRS の造りが知る最新の GRS JSON の版は 1.4.0 である
  When 作成者は grsJsonVersion が 1.5.0 で、造りのスキーマに無い鍵を 1 つ持つ文書を開く
  Then GRS は文書を開かずに RS-64 を告げる
  But GRS は知らない鍵を捨てて開かない

@UC-018.OK @FR-073
Scenario: マイナーが古い文書は、版が同じ文書と同じに開く
  Given GRS の造りが知る最新の GRS JSON の版は 1.4.0 である
  When 作成者は grsJsonVersion が 1.2.0 で、1.3.0 と 1.4.0 で足した任意の鍵を持たない文書を開く
  Then GRS は文書を開く
  And GRS は RS-63 と RS-64 を告げない

@UC-012.OK @FR-064
Scenario: readSchema は、マイナーだけ新しい版を求められたら、スキーマと更新の勧めを返す
  Given GRS Relay のスキーマの GRS JSON の版は 1.4.0 である
  When AI は requestedGrsJsonVersion を 1.5.0 として readSchema を呼ぶ
  Then GRS Relay は版 1.4.0 のスキーマを返す
  And GRS Relay は、知らない鍵を消さずに残すことと GRS Relay の更新を勧める注を添える

@UC-012.RJ1 @FR-064
Scenario: readSchema は、メジャーが新しい版を求められたら grsJsonVersionTooNew で拒む
  Given GRS Relay のスキーマの GRS JSON の版は 1.4.0 である
  When AI は requestedGrsJsonVersion を 2.0.0 として readSchema を呼ぶ
  Then GRS Relay は理由の区分を grsJsonVersionTooNew とした拒否を返し、newestKnownGrsJsonVersion に 1.4.0 を添える

@UC-012.RJ1 @FR-064
Scenario: readSchema は、メジャーが古い版を求められたら grsJsonVersionTooOld で拒み、変換のページを添える
  Given GRS Relay のスキーマの GRS JSON の版は 2.1.0 である
  When AI は requestedGrsJsonVersion を 1.4.0 として readSchema を呼ぶ
  Then GRS Relay は理由の区分を grsJsonVersionTooOld とした拒否を返し、oldestReadableGrsJsonVersion に 2.0.0 を、converterUrl に変換のページの URL を添える
```

`SCN-112` は、`schemaVersionUtc` を `grsJsonVersion` に、2 つの版の値を `1.0.0`（形式の版）と時刻（ビルドの版）に直す。

### 1.3 波 1 と波 2 の継ぎ目（変換器が読む台帳の行）

今の変換器（`build_converter_page.py` の `beta_value()`、変換器の仕様の `JCV-2`・`JCR-3`）は、刷ったスキーマの `x-grsChanges` の**最後の行**の `version` を、先行 β の文書を見分ける値として読み、UTC の時刻の形だけを受ける。波 1 が行のキーを `grsJsonVersion` にして `1.0.0` の行を足すと、最後の行は `1.0.0` になり、変換器と試験が赤になる（波 1 の Implementer の報告、2026-12-20）。

- 波 1 は、変換器の**読む所だけ**を直す —— 先行 β の値は、台帳のうち `grsJsonVersion` が UTC の時刻の形である唯一の行（CR-851 の行、`2026-11-29T06:07:34Z`、`refused`・`schemaVersionUtc`）から、キー `grsJsonVersion` で読む。⛔ 「`column` が `schemaVersionUtc` の `refused` の行」では選ばない —— 波 1 が足す `1.0.0` の行も `column` が `schemaVersionUtc` の `refused` である（0 節 ③ の 8）。時刻の形の行が 1 つでないときは、生成器が止まる。
- 波 1 は、変換器の**書く物**（先行 β の形の文書）を変えない。波 1 の後、波 2 の前は、変換器が書いた文書を GRS が `grsJsonVersionTooOld` で断る。β の公開の前に波 2 が着地するので、利用者には出ない（BGQA74 の問 6 の a）。
- 初期テンプレートの生成器（`generate_startup_template.py`）は、根のキーを `grsJsonVersion`、値を台帳の最後の行の `1.0.0` で書く（0 節 ③ の 8 の「最新の版は最後の行」）。
- 変換器の仕様の `JCV-2` の「`x-grsChanges` の最後の行の `version`」は、波 2 の Designer が「`grsJsonVersion` が UTC の時刻の形である唯一の行」に直す。

## 2. 予測（波 1 が当てた後に突き合わせる）

| 何 | 数 | 中身 |
|:---|---:|:---|
| tables（触る表） | 13 | T-660・T-107・T-400・T-035・T-052・T-233・T-649・T-342・T-670・T-671・T-723・T-737・T-740（T-107 と T-400 は `agent-api-members.json` から刷る。T-649・T-723・T-740 は名と値の書き換えだけ） |
| rows（足す行） | 4 | 表 T-660 に 4（新しすぎる版・古すぎる版・書式に合わない版・古いマイナーの文書）。`oldestReadableGrsJsonVersion` は 表 T-400 の `AV-3`（`Refusal`）の欄で、行ではない |
| rows（書き直す行） | 20 | `IMPS-1001`・`IMPS-1012`・`IMPS-1013`・`IMPS-1014`・`AM-1`・`AM-2`・`AM-30`・`AV-3`・`AV-4`・`AG-12`・`DR-4`・`RS-64`（メジャーの場合を入れる）・`RS-91`（先行 β の文書も入れる）・`IMPS-943`・`BK-6`・`IMPS-1079`・`IMPS-2011`・`IMPS-1381`・`DPC-33`・`AG-1`（`IMPS-1317` は名だけで、数に入れない。`IMPS-2012` は変えない）。ほかに画面の文 1（`display-words.json` の `RS-91` の `text`）と、表 T-107 の前書きの文 2 |
| uids（新しい ID） | 12 | `IMPS` 4、場面 8 |
| figures | 2 | `fig-erd-detail.md`・`fig-erd-overview.md`（`erd.json` から刷る。ルートの 2 つの名だけ） |
| 用語集 | 直す 10（うち 2 行を 1 行にまとめる）・足す 2・置き場の行 4 | `JDG-4706` の 8 行に、`readSchema`（定義の「document schema version (schemaVersionUtc)」）と `grsAppBuildVersion`（`label` と `xTags`）の 2 行を足した（PR 136 の M2）。置き場の行は `pageAgentApiVersion`（最初の文の params）・`readSchema` の答えの頭・`grs-built-at`・`x-grsChanges` の行の `grsJsonVersion`。行の数は、10 − 1（まとめる）＋ 2 ＋ 4 で、直す・足す行が合わせて 15 |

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
- ⛔ 置き換えから外す所（PR 136 の B2）: `grs-json-changes.json` の行の `column` の値（`schemaVersionUtc`・`buildVersionUtc` は「その版より前の名」）と、刷った `x-grsChanges` の同じ値。変換器（波 2）が先行 β の文書を見分ける `schemaVersionUtc` の鍵と値。`grsJsonVersion` を持たない文書を断る試験が作る、旧の名の鍵を持つ文書。

### 3.3 用語集の行の `key`（0 節 ③ の 9）

| 今の `key` | 新しい `key` | 新しい `label` | 置き場 |
|:---|:---|:---|:---|
| `versionUtcKeys` | `versionKeys` | — | `namingRules` の優先 5 |
| `scheduleDocumentSchemaVersionUtc` | `scheduleDocumentGrsJsonVersion` | `grsJsonVersion` | ファイルの根 |
| `buildVersionUtc` | `writerBuiltAt` | `writerBuiltAt` | ファイルの根 |
| `agentApiVersionUtc` | `pageAgentApiVersion` | `pageAgentApiVersion` | 道具 `AM-1`・最初の文の params |
| `agentApiSchemaVersionUtc` と `knownSchemaVersionUtc` | `newestKnownGrsJsonVersion`（1 行にまとめる） | `newestKnownGrsJsonVersion` | 道具 `AM-2`・断るときに添える値 |
| `reasonFormatTooNew` | `reasonGrsJsonVersionTooNew` | `grsJsonVersionTooNew` | 拒否の理由 |
| `reasonFormatTooOld` | `reasonGrsJsonVersionTooOld` | `grsJsonVersionTooOld` | 拒否の理由（定義の「（α の文書）」を直す） |
| `grsAppBuildVersion` | `grsAppBuiltAt` | `buildVersion`（変えない） | 造りのビルドの時刻（`xTags` を `writerBuiltAt`・`grs-built-at` に）。`key` は、版の台帳 `tools/artifact-versions.json` の同じ物のキー `grsAppBuiltAt` と同じにする。`label` は、ヘルプの版の行の `display-words.json` の `part: "buildVersion"`（0 節 ③ の 14 で変えない）と合わせて残す。⚠️ `key` と `label` が食い違うので、ヘルプの札を変える裁定が出たときに `label` も直す |
| `readSchema` | `readSchema`（変えない） | `readSchema` | 定義の「document schema version (schemaVersionUtc)」を `grsJsonVersion` に、引数 `requestedGrsJsonVersion` の 1 文を足す |

⚠️ 用語集の `key` を引く所（`glossary-tables.json`・生成器・試験）は、波 1 が `git grep -lw -- <今の key>` で数えてから直す。
- 新しい `key` の数（3.2 節の「新しい名 17 個」とは別に数える。2026-12-20、`git grep -lw -- <名> -- . ':!docs/development-records' ':!change-request'`）: `scheduleDocumentGrsJsonVersion` 0・`reasonGrsJsonVersionTooNew` 0・`reasonGrsJsonVersionTooOld` 0・`grsAppBuiltAt` 7（同じ物のキーとして、`tools/artifact-versions.json`・`tools/artifact_versions.mjs`・`vite.config.ts`・`10-versions.md`・`spec-ch4-15.md`・`check.sh`・契約の試験 1 つ）。

## 4. 波の計画

| 波 | 中身 | 誰 | なぜこの切り方か |
|:---|:---|:---|:---|
| 0 | 本 CR だけ | Designer（本スレッド） | 決まった部分を先に固め、BGQA74 を待つ間に波 1 を起こせるようにする |
| 1 | 1 節の 1〜16 —— 仕様の文・原稿（`glossary.json`・`erd.json`・`agent-api-members.json`・`grs-json-changes.json`・2 つのプロンプト）・刷り物・コード・試験・見本の文書・`10-versions.md`・検査 76 と契約の試験 | Implementer 1 本（Opus 5.5 high。名・スキーマ・保存と読み込みに触れる） | ⛔ 規則 02 の 3.5 —— 原稿の行と、それを読むコードは同じ巡で着地させる。`schemaVersionUtc` は 238 個の試験のファイルが持ち、名簿を読む側が知らない名で投げるので、分けると試験が大きく落ちる。閉路 `FR-073`・`FR-360`・`FR-361` も 1 度に書く（2.1 節） |
| 2 | 変換器が α と先行 β を受けて `1.0.0` を書く | Implementer（波 1 の後） | `tools/grs-json-converter/` は製品と別に組むので、波 1 と別にできる。⛔ β の公開の前に着地させる —— 波 1 の後の GRS は先行 β のファイルを断り、変換器へ案内する |
| 3 | 1 節の 18（BGQA74 の答え、10 節） | Designer（新しい外の名の裁定と仕様）→ Implementer | 動きは BGQA74 で決まった。新しい外の名（問いの語・知らせの語・AI に添える鍵）はオーナーの裁定を取る（10.2 節）。⛔ β の公開の前に着地させる（BGQA74 の問 6 の a） |

⭐ 3 つの波のすべてを β の公開の前に入れる（BGQA74 の問 6 の a）。波 1 と、波 3 の名の裁定は、同時に進められる。

⚠️ 波 1 は大きい（記録を除いて 300 を超えるファイル）。改名は `tools/apply_glossary_renames.py` と機械の置き換えで行い、意味を変える文（1.1 節）だけを手で書く。改名の後に 3.2 節と同じ命令で数え直し、当たってよい所だけが残ることを確かめる。

## 5. 試験（Implementer と Verifier へ）

- 単体試験: semver の比べ方（`1.10.0` > `1.9.0`、文字列の大小と食い違う組）。書式に合わない版（`1.0`・`01.0.0`・`1.0.0-beta`・時刻）を `schemaViolation` で断る。
- 単体試験: 1.2 節の 8 つの場面を、`json-codec.ts` の読む路と取次の `readSchema` で確かめる。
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
- `rulings.md`: 本 CR の 0 節 ③ の 14 の決めを、オーナーが覆してよい Designer の決めとして 1 行に。BGQA74 の 7 行は共有フォルダの `bxx-relay-version-compat/ledger-proposals-b74.md`。
- 基準線（波 1 の着地のとき）: `tools/name-head-pairs-baseline.tsv` の旧の名の行（63・65・91・93・96・154・700・712・1127・1128・1254・1267・1271 行。`agentApiSchemaVersionUtc`・`agentApiVersionUtc`・`buildVersionUtc`・`grsAppBuildVersion`・`reasonFormatTooNew`・`reasonFormatTooOld`・`scheduleDocumentSchemaVersionUtc`・`schemaVersionUtc`）を、波 1 の新しい名で測り直す。

## 9. PR 136 のレビューへの対応（Reviewer の指摘、止める 3・大 4・小 5）

| 指摘 | 当てたこと |
|:---|:---|
| 止 B1 `RS-91` の画面の文が「α 版」のまま | 1 節の表に 2a（`display-words.json` の `RS-91` の日英）を足し、1.1 節に文の案を書いた。用語集の `reasonGrsJsonVersionTooOld` の定義も直す。画面の文なので BGQA74 の問 5 で問い、オーナーは a と答えた |
| 止 B2 台帳の最初の行の直し方 | 0 節 ③ の 8 —— 足すだけを保ち、CR-851 の行の値を書き換えない。`1.0.0` の行を 2 つ足す。行のキーは `JDG-4705` で `grsJsonVersion` に直す。原稿のスキーマ（`pattern` を時刻の形か semver に）・`ledger_version()`（最後の行）・検査 76（並びと `RULED_BEFORE_DECLARATION`）を 1 節の表の 8 に足した。`column` の旧の名を置き換えから外す（3.2 節） |
| 止 B3 β の前に着地させる波 | 0 節 ③ の 4 と 4 節の波 3 に書き、BGQA74 の問 6 で問い、オーナーは a（波 1・2・3 のすべてを β の前に入れる）と答えた。問 4 に、`IMPS-1016` と `JDG-4702` のずれの注を足した |
| 大 M1 マイナーの範囲 | `IMPS-1013` を、マイナー＝任意の鍵を足す・値を足す・値の幅を広げる、メジャー＝必須の鍵を足す・値の幅を狭める（ほか今のとおり）に書いた。`JDG-4702` の文を狭めるので BGQA74 の問 7 で問い、オーナーは a と答えた |
| 大 M2 用語集の行が 8 では足りない | `readSchema` と `grsAppBuildVersion` を足して 10 行にした（2 節・3.3 節）。`key` を新しい名に直し、`AM-2` と添える値の 2 行を 1 行にまとめる（0 節 ③ の 9）。`renames[]` の `version` を決めた |
| 大 M3 理由と値の抜け | `FR-360` で拒むときも `grsJsonVersionTooNew`（0 節 ③ の 10）。`RS-64` の場面にメジャーの場合を入れ、書き直す行に足した。`AM-30` に向き（上なら TooNew、下なら TooOld）と添える値（TooOld は `converterUrl`）を書いた（0 節 ③ の 13） |
| 大 M4 書式に合わない版と `oldestReadableGrsJsonVersion` | 「書式に合わない版」の行（`RS-25`・`schemaViolation`）を足した（0 節 ③ の 11）。`oldestReadableGrsJsonVersion` をメジャーの `.0.0` と決めた（0 節 ③ の 12） |
| 小 m1 札 `@UC-018.RJ` | `@UC-018.RJ1`・`@UC-012.RJ1` に直した |
| 小 m2 `readSchema` の場面の `But` | 場面を分け、古いマイナーの文書を開く場面と `readSchema` の TooOld の場面を足した（場面は 8） |
| 小 m3 「版が同じ文書」の OKPN | `IMPS-2012` の定義を変えず、「古いマイナーの文書」の行を別に足した |
| 小 m4 `readSchema` の注の文 | 1.1 節に英語の文の案を書いた。波 1 の Opus 5.5 high が確かめる |
| 小 m5 ヘルプの札「GRS バージョン」 | 波 1 では変えない、と 0 節 ③ の 14 に書いた |

## 10. BGQA74 の答えと波 3 の骨

オーナーは BGQA74 の問 1〜7 のすべてに a と答えた（2026-12-20 16:09 JST）。問 5〜7 は波 1 の文に当てた（0 節 ③・1.1 節）。問 1〜4 と問 6 は波 3 の中身と順を決める。

### 10.1 波 3 の EARS の骨（番号と語は波 3 で当てる）

- `AG-12` の ⑦（問 1 の a）—— `GRS` は、ページから、最初の文 `relayKeyPresented` で、鍵・`pageAgentApiVersion`・`minimumRelayAgentApiVersion`・`recommendedRelayAgentApiVersion`・`pageBuiltAt` を取次へ渡すこと。<br>`GRS` は、取次で、`pageAgentApiVersion` を `minimumPageAgentApiVersion`・`recommendedPageAgentApiVersion` と比べ、取次の版を `minimumRelayAgentApiVersion`・`recommendedRelayAgentApiVersion` と比べること。<br>2 つの版がどちらも最低の版に届くとき、`GRS` は、取次で、受け入れの文 `relayPageAdmitted` に `relayAgentApiVersion`・`relayBuiltAt` と、勧める版に届かない側を載せて返すこと。<br>もし取次の版がページの求める最低の版に届かない場合、`GRS` は、取次で、接続を「取次が古い」の閉じる符号で断ること。<br>もしページの版が取次の求める最低の版に届かない場合、`GRS` は、取次で、接続を「ページが古い」の閉じる符号で断ること。<br>⭐ 版は semver の整数として比べる（`IMPS-1012` と同じ比べ方）。
- 最低の版と勧める版（`JDG-4691`）—— `GRS` は、4 つの下限を、改訂の台帳 `docs/spec/_source/agent-api-revisions.json`（行の鍵 `agentApiVersion`・`whenRelayIsOlder`・`whenPageIsOlder`、値 `refuse`・`recommendUpdate`、何もしないときは鍵を書かない。`JDG-4705`）から生成器で作ること。<br>人は下限を手で書かない。
- 場面 2（問 2 の a）—— もし取次が「取次が古い」で断った場合、`GRS` は、繋ぎ直しを試みずに、新しい GRS Relay を入れるかを人に問うこと（今の `QN-18` を直す）。<br>人が「はい」と答えたとき、`GRS` は、`S-350` を閲覧環境の新しいタブで開くこと。
- 場面 4（問 2 の a）—— もし取次が「ページが古い」で断った場合、`GRS` は、繋ぎ直しを試みずに、取次が配る新しいページを開くかを人に問うこと（新しい問い）。<br>人が「はい」と答えたとき、`GRS` は、取次が配るページ（`http://127.0.0.1:<口>/#<鍵>`）を閲覧環境の新しいタブで開くこと。<br>⚠️ ページは取次の口と鍵を持つ（URL の断片か `AG-14` の窓）ので、取次のページのアドレスを組み立てられる。
- 場面 3・5（問 2 の a と問 3 の a）—— 勧める版に届かない側があるとき、`GRS` は、繋いだうえで、ページに消せる知らせを 1 つ出し、`readPageUrl`・`openPageInBrowser` の答えに更新を勧めることを添えること。
- 場面 2・4 の AI（問 3 の a）—— 版で断られた間、`GRS` は、取次で、`readPageUrl`・`openPageInBrowser` の答えに、繋がっていない理由（取次が古い・ページが古い）を添えること。
- `S-541`（問 4 の a）—— β の公開のコミットで、`S-541` に `1.0.0` を入れる。`IMPS-1016` を「メジャーを上げた後の古い文書は、GRS の中で読み替えず、変換器へ案内する。マイナーとパッチの変更は読み替えを要らない」に書き直し、`IMPS-1015` を消すか、`S-541` が `null` の間だけの文として残すかを波 3 で決める。

### 10.2 波 3 で裁定を取る新しい外の名（GQA BGQA75）

⛔ 規則（プロジェクトの指示）: 新しい外の名はオーナーの裁定を取る。GQA BGQA75（`docs/development-records/owner-qa/goodrelax-qa-b75-relay-version-names.md`、残 4）で問う。案は用語集の `namingRules`（優先 9・13・19）と `user-wording.md`（「接続する」「ダウンロードページ」「再インストールする」）に照らした。新しい名 7 つ（下の表の名と差し込み）は、記録と `change-request/` を除く木に 0 件（2026-12-20、`git grep -lw -- <名> -- . ':!docs/development-records' ':!change-request'`）。

| 問 | 置き場 | 推しの案 |
|:---|:---|:---|
| 1 | 問い（表 T-234 の `QN-18` を直す） | GRS Relay が古くて接続できない。ダウンロードページで新しい GRS Relay をダウンロードし、再インストールする |
| 2 | 問い（表 T-234 の新しい行） | ページが古くて接続できない。GRS Relay が配る新しいページを別のタブで開く。文書を保存してから開き直す |
| 3 | 知らせ（表 T-233 の新しい行 2）、差し込み `{relayPageUrl}` | GRS Relay の更新を勧める・ページの更新を勧める（消せる知らせ） |
| 4 | `readPageUrl`・`openPageInBrowser` の答え（表 T-400 の `AV-23`・`AV-24`） | `connectionRefusalReason`（値 `relayAgentApiVersionTooOld`・`pageAgentApiVersionTooOld`、断っていないときは鍵を書かない）、`isRelayUpdateRecommended`・`isPageUpdateRecommended`（真偽） |

- 閉じる符号（`design-mcp-relay.md` の 5）: 4000 を「取次が古い」、4001 を「ページが古い」とする案。外の名ではない（ページと取次のあいだの手続き）が、`Agent API` の版（10-versions の 2 節の「手続き」）を上げる。
- ⚠️ 波 3 で確かめる（PR 136 の 3 回目の n3）: github.io の先行 β のページは 4000 を「版の違い」と読み、`QN-18` でダウンロードページへ案内する。新しい GRS Relay が先行 β のページを「ページが古い」で断るときに 4001 を使うと、先行 β のページは 4001 を知らず、案内が出ない。先行 β のページへは 4000 を返すか、先行 β のページが 4001 をどう扱うかを、波 3 の仕様で 1 文確かめる。
- 波 3 で書く（n2）: `connectionRefusalReason` の値は、表 T-400 の `AV-4` の 1 つの名前空間に足す（BGQA75 の問 4 に書いた）。

## 11. PR 136 の 2 回目のレビューへの対応（大 2・小 4）

| 指摘 | 当てたこと |
|:---|:---|
| 大 R1 `JDG-3807` の凍結を開ける根拠 | 冒頭の「当てる裁定」に `JDG-3807` を足し、`JDG-4704`・`JDG-4705` が開ける範囲（ファイルの根の 2 つのキーの名と説明、`x-grsChanges` の行のキー）と、ほかを変えないことを 1 文に書いた |
| 大 R2 台帳の 2 行の裁定と `kind` | 0 節 ③ の 8 に、根拠の裁定（`JDG-4699`、名は `JDG-4705`、足してよい根拠は `JDG-3765`）と、`renamed` を選ばない理由（読み替えずに断る。値の形も変わる）と、`RULED_BEFORE_DECLARATION` の対の形を書いた |
| 小 r3 8 節の「7 つ」 | 14 に直した |
| 小 r4 `readSchema` の注 | 「you asked for」と書き、キーと値の両方を残す文にした |
| 小 r5 `grsAppBuiltAt` と `label` | `key` を版の台帳の `grsAppBuiltAt` に合わせた根拠を書き、`label` は `buildVersion` のまま残すとした（食い違いを ⚠️ で書いた） |
| 小 r6 新しい `key` の数と基準線 | 3.3 節に新しい `key` の数を別に書いた。8 節の統合役への文に `name-head-pairs-baseline.tsv` の行を足した |

## 12. 波 3 の仕様（BGQA74 の問 1〜4・問 6 と BGQA75 の問 1〜4 を当てる）

⭐ BGQA75 は 2026-12-20 16:57 JST に閉じた（問 1〜4 のすべてが a）。裁定の行の案は共有フォルダの `bxx-relay-version-compat/ledger-proposals-b75.md`。本節は、波 3 の Implementer が仕様・原稿・コード・試験を 1 つの波で当てるための文である（規則 02 の 3.5）。波 1 の後に起こす（波 1 が名を付け替えた後の名で書いた）。新しい行の番号は当てる日に測る。

### 12.1 置き場

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 最初の文の params を足し、GRS Relay が両方の向きを判じる | 表 T-035 の `AG-12` の ② ⑦ | `docs/spec/spec-ch4-15.md`、`docs/spec/_assets/design-mcp-relay.md` の 3.2 と 5 |
| 2 | 改訂の台帳と、4 つの下限を作る生成器 | `AG-1`（`AG-12` の ⑦ から指す） | 新しい原稿 `docs/spec/_source/agent-api-revisions.json` と原稿のスキーマ `docs/development-rules/manuscript-schemas/agent-api-revisions.schema.json`、生成器（`npm run gen` に足す）、`10-versions.md` の `Agent API` の行 |
| 3 | 断るときの問い 2 つ | 表 T-234 の `QN-18`（直す）と新しい行 1 | `docs/spec/_source/notice-reasons.json`、`docs/spec/_source/display-words.json` |
| 4 | 更新を勧める知らせ 2 つと差し込み `{relayPageUrl}` | 表 T-233 の新しい行 2 | 同上 |
| 5 | AI に返す答えの鍵 3 つと、理由の値 2 つ | 表 T-400 の `AV-23`・`AV-24`・`AV-4`、表 T-107 の `AM-36`・`AM-37` | `docs/spec/_source/agent-api-members.json` |
| 6 | 公式運用の後の古い文書 | 表 T-660 の `IMPS-1015`・`IMPS-1016`、表 T-206 の `S-541` | `docs/spec/spec-ch4-15.md`、`docs/spec/_source/settings.json` |
| 7 | 用語集の行 | 最初の文と受け入れの文の params、新しい鍵と値と差し込み | `docs/spec/_source/glossary.json`（`JDG-4706` の形） |
| 8 | 場面 | `UC-012` | `docs/spec/08-10-test.md` |

### 12.2 EARS の文

**`AG-12` の ⑦（版の照合。BGQA74 の問 1 の a）**

- `GRS` は、ページから、最初の文 `relayKeyPresented` で、鍵とともに、`pageAgentApiVersion`・`minimumRelayAgentApiVersion`・`recommendedRelayAgentApiVersion`・`pageBuiltAt` を取次へ渡すこと。
- `GRS` は、取次で、鍵が合った接続でだけ版を照らすこと（今のまま）。
- `GRS` は、取次で、`pageAgentApiVersion` を取次の `minimumPageAgentApiVersion`・`recommendedPageAgentApiVersion` と比べ、取次の版を最初の文の `minimumRelayAgentApiVersion`・`recommendedRelayAgentApiVersion` と比べること。<br>`GRS` は、版を `IMPS-1012` の比べ方（3 つの整数を順に）で比べること。
- もし取次の版が `minimumRelayAgentApiVersion` に届かない場合、`GRS` は、取次で、接続を閉じる符号 4000 で断ること。
- もし `pageAgentApiVersion` が `minimumPageAgentApiVersion` に届かない場合、`GRS` は、取次で、接続を閉じる符号 4001 で断ること。<br>取次の版が `minimumRelayAgentApiVersion` に届かず、`pageAgentApiVersion` も `minimumPageAgentApiVersion` に届かないとき、`GRS` は、取次で、4000 を選ぶこと —— GRS Relay を新しくすれば、新しい GRS Relay が配るページで繋がる。
- もし鍵が合った最初の文が `pageAgentApiVersion` を持たない場合（CR-905 より前のページ）、`GRS` は、取次で、接続を閉じる符号 4000 で断ること —— 先行 β のページは 4000 を「版の違い」と読み、今の `QN-18` でダウンロードページへ案内する（PR 136 の 3 回目の n3）。4001 を知らないページへ 4001 を返すと、案内が出ない。
- もし鍵が合った最初の文の `pageAgentApiVersion`・`minimumRelayAgentApiVersion`・`recommendedRelayAgentApiVersion` のどれかが、無いか `IMPS-1012` の書式に合わない場合、`GRS` は、取次で、`pageAgentApiVersion` が無いときと同じに、接続を閉じる符号 4000 で断ること（PR 136 の 4 回目の r9）—— 最初の文の形が CR-905 の形でないページは、CR-905 より前のページとして扱う。
- 2 つの版がどちらも最低の版に届くとき、`GRS` は、取次で、受け入れの文 `relayPageAdmitted` に、`relayAgentApiVersion`・`relayBuiltAt`・`isRelayUpdateRecommended`・`isPageUpdateRecommended` を載せること。<br>`GRS` は、取次の版が `recommendedRelayAgentApiVersion` に届かないとき `isRelayUpdateRecommended` を `true` に、`pageAgentApiVersion` が `recommendedPageAgentApiVersion` に届かないとき `isPageUpdateRecommended` を `true` にすること。
- ⚠️ 今の `AG-12` の ⑦ の文「鍵が合い、どちらかの版が取次の持つ版と違う場合、……断ること」と「取次が配ったページの版は取次の版と同じなので、この照合は、`AG-14` の窓でアドレスを渡したページでだけ断る」は、本節の `AG-12` の ⑦ の 3 つ目から 8 つ目までの文（版を比べる文から受け入れの文まで）に置き換える。2 文目の考え（取次が配ったページは断られない）は、取次が自分の版を自分の下限に必ず届かせること（12.3 節の生成器の確かめ）で保つ。

**`AG-12` の ②（断られたときと勧められたときのページ。BGQA74 の問 2・問 3 の a、BGQA75 の問 1〜3 の a）**

- もし取次が閉じる符号 4000 で接続を断った場合、`GRS` は、初めの試みか繋ぎ直しの試みかによらず、繋ぎ直しを試みずに、表 T-234 の `QN-18` を人に問うこと。<br>人が `QN-18` に「はい」と答えたとき、`GRS` は、`S-350` を閲覧環境の新しいタブで開くこと（今のまま）。
- もし取次が閉じる符号 4001 で接続を断った場合、`GRS` は、初めの試みか繋ぎ直しの試みかによらず、繋ぎ直しを試みずに、表 T-234 の新しい問いを人に問うこと。<br>人が新しい問いに「はい」と答えたとき、`GRS` は、取次が配るページのアドレス（`http://127.0.0.1:<口>/#<鍵>`、口と鍵はページの宛先のもの）を、閲覧環境の新しいタブで開くこと。<br>`GRS` は、今のページの文書を、新しいタブへ渡さないこと —— 問いの文が、保存してから開き直す手順を言う。
- `GRS` は、4000 か 4001 で断られたとき、`RS-90` を告げないこと（今の「版の違いで断られたとき」の文を、2 つの符号に当てる）。
- もし受け入れの文の `isRelayUpdateRecommended` が `true` の場合、`GRS` は、表 T-233 の「GRS Relay の更新を勧める」知らせを、`{downloadUrl}` に `S-350` を差し込んで出すこと。
- もし受け入れの文の `isPageUpdateRecommended` が `true` の場合、`GRS` は、表 T-233 の「ページの更新を勧める」知らせを、`{relayPageUrl}` に取次が配るページのアドレスを差し込んで出すこと。
- `GRS` は、2 つの知らせを、`NT-5`（注意付きで受け付けた）の形で、人が × で消すまで出したままにすること（表 T-233 の新しい 2 行の表示の欄は「出す」。`RS-63` のような「時間で消す」ではない）。<br>`GRS` は、同じ知らせを、1 つのページを開いている間に 1 度だけ出すこと —— 繋ぎ直すたびに出すと、人は消し続けることになる。

**表 T-400 の `AV-23`・`AV-24`・`AV-4`（AI。BGQA74 の問 3 の a、BGQA75 の問 4 の a）**

- `GRS` は、取次で、`readPageUrl`・`openPageInBrowser` の答えに、`isRelayUpdateRecommended`・`isPageUpdateRecommended`（真偽）をいつも載せること。<br>`GRS` は、2 つの値を、取次が最後にページを受け入れたときの値とし、ページが繋がっていない間は `false` とすること。
- もし取次が、ページが繋がっていない間に接続を 4000 か 4001 で断り、その後にページを受け入れていない場合、`GRS` は、取次で、`readPageUrl`・`openPageInBrowser` の答えに `connectionRefusalReason` を載せること。<br>`GRS` は、取次で、鍵の違う接続を断っても `connectionRefusalReason` を消さず、ページが繋がっている間に別のページを版で断っても `connectionRefusalReason` を書かないこと（PR 139 の確かめの m2）。<br>`GRS` は、値を、取次が古くて断ったとき `relayAgentApiVersionTooOld`、ページが古くて断ったとき `pageAgentApiVersionTooOld` とすること。<br>最初の文の形が CR-905 の形でないページを 4000 で断ったとき、`GRS` は、取次で、値を `pageAgentApiVersionTooOld` とすること（PR 136 の 4 回目の R7）。<br>⭐ 閉じる符号と理由の値を 1 対 1 にしない —— 4000 を CR-905 より前のページに返すのは、そのページに今の案内を出させるためだけであり、古いのはページである。取次は本当の理由を知っているので、AI には本当の理由を返す（AI が GRS Relay の再インストールを勧めても、先行 β のページは繋がらない）。<br>`GRS` は、版で断っていないとき、鍵を書かないこと（用語集の優先 19）。
- `GRS` は、`relayAgentApiVersionTooOld`・`pageAgentApiVersionTooOld` を、表 T-400 の `AV-4` の理由の名の 1 つの名前空間に足すこと（BGQA75 の問 4 の a）。
- `AM-36`・`AM-37` の道具の説明に、2 つの真偽と `connectionRefusalReason` を読んだ AI が人に何を告げるか（GRS Relay の再インストールか、取次が配るページを開くか）を 1 文ずつ書く。

**表 T-233 と 表 T-234 の文（BGQA75 の問 1〜3 の a、逐語）**

| 行 | 日本語 | 英語 |
|:---|:---|:---|
| `QN-18`（直す） | GRS Relay の版が古いので、このページは GRS Relay に接続できません。ダウンロードページを開きますか？ ダウンロードページで新しい GRS Relay をダウンロードして、再インストールしてください | GRS Relay is an older version, so this page cannot connect to GRS Relay. Open the download page? On the download page, download the latest GRS Relay and reinstall GRS Relay. |
| 表 T-234 の新しい行（ページが古い） | このページの版が古いので、GRS Relay に接続できません。GRS Relay が配る新しいページを開きますか？ 新しいページは別のタブで開きます。このページで文書を保存してから、新しいページで文書を開き直してください | This page is an older version, so this page cannot connect to GRS Relay. Open the newer page that GRS Relay serves? The newer page opens in another tab. Save the document on this page, and then open the document again on the newer page. |
| 表 T-233 の新しい行（GRS Relay の更新を勧める） | 新しい版の GRS Relay があります ／ {downloadUrl} から新しい GRS Relay をダウンロードして、再インストールしてください | A newer version of GRS Relay is available. ／ Download the latest GRS Relay from {downloadUrl}, and then reinstall GRS Relay. |
| 表 T-233 の新しい行（ページの更新を勧める） | GRS Relay が、このページより新しい版のページを配っています ／ このページで文書を保存してから、{relayPageUrl} を開いて、文書を開き直してください | GRS Relay serves a newer version of this page. ／ Save the document on this page, open {relayPageUrl}, and then open the document again. |

**表 T-660 と 表 T-206（公式運用。BGQA74 の問 4 の a）**

- `S-541` —— β の公開のコミットで、Integrator が値 `1.0.0` を入れる（値を入れるのは利用者の宣言だけ、という今の文のまま。宣言は BGQA74 の問 4 の答え）。波 3 は値を入れない。
- `IMPS-1016`（書き直す）—— 「`S-541` が `null` でない間、`GRS JSON` の形を変える変更は、変えた鍵ごとに、刊行するスキーマの変更の台帳へ 1 行を足す。<br>`S-541` が `null` でない間も、`GRS` は、台帳の行で古い形の文書を `GRS` の中で読み替えないこと —— メジャーが下の文書は古すぎる版として断って変換のページへ案内し（1.1 節）、メジャーが同じでマイナーが古い文書は版が同じ文書と同じに読む（1.1 節）。<br>台帳の行は、変換のページと AI が古い形を読み替えるために持つ」。
- `IMPS-1015` —— 今のまま（`S-541` が `null` の間の文）。

### 12.3 改訂の台帳と生成器（`JDG-4691`・`JDG-4705`）

- 原稿 `docs/spec/_source/agent-api-revisions.json` は、`Agent API` の版ごとに 1 行を持つ。行の鍵は `agentApiVersion`（semver）・`whenRelayIsOlder`・`whenPageIsOlder`。値は `refuse` か `recommendUpdate`。何もしないときは鍵を書かない。最初の行は `{"agentApiVersion": "1.0.0"}`。
- 読み方: `whenRelayIsOlder: refuse` の行（版 V）は、「版 V 以上のページは、V より古い GRS Relay を断る」を言う。`recommendUpdate` は「勧める」を言う。`whenPageIsOlder` も向きを替えて同じ。
- 生成器は、自分の版（`agent-api-members.json` の `version`）以下の行から、次の 4 つを作る。
  - `minimumRelayAgentApiVersion`（ページが持つ）＝ `whenRelayIsOlder` が `refuse` の行のうち最も新しい版。無ければ `1.0.0`。
  - `recommendedRelayAgentApiVersion`（ページが持つ）＝ `whenRelayIsOlder` が `refuse` か `recommendUpdate` の行のうち最も新しい版。無ければ `minimumRelayAgentApiVersion`。
  - `minimumPageAgentApiVersion`・`recommendedPageAgentApiVersion`（GRS Relay が持つ）＝ `whenPageIsOlder` で同じ。
- 生成器が止まる場合: 行の版が昇順でない。最後の行の版が `agent-api-members.json` の `version` と違う。メジャーを上げた行が、2 つの向きの両方で `refuse` を持たない（メジャーは呼び方を壊す）。4 つの下限のどれかが自分の版より新しい（取次が配ったページを、取次が断ってしまう）。
- `10-versions.md` の `Agent API` の行に、「版を上げる CR は、`agent-api-revisions.json` に行を 1 つ足し、相手が古いときに断るか勧めるかを向きごとに書く」を足す。`JDG-4696` の例（AI への案内を分かりやすくした）は、マイナーかパッチの行に `recommendUpdate` を書く形になる。

### 12.4 場面（Gherkin）

```gherkin
@UC-012.RJ1 @FR-064
Scenario: GRS Relay がページの求める最低の版に届かなければ、断って GRS Relay の再インストールを問う
  Given ページの Agent API の版は 1.3.0 で、GRS Relay に求める最低の版は 1.2.0 である
  And GRS Relay の Agent API の版は 1.1.0 である
  When ページが GRS Relay に接続する
  Then GRS Relay は閉じる符号 4000 で断る
  And ページは繋ぎ直さずに QN-18 を問う
  And AI が readPageUrl を呼ぶと、connectionRefusalReason は relayAgentApiVersionTooOld である

@UC-012.RJ1 @FR-064
Scenario: ページが GRS Relay の求める最低の版に届かなければ、断って GRS Relay が配るページを開くかを問う
  Given GRS Relay の Agent API の版は 1.3.0 で、ページに求める最低の版は 1.2.0 である
  And 公開のページの Agent API の版は 1.1.0 である
  When 公開のページが、窓で渡されたアドレスで GRS Relay に接続する
  Then GRS Relay は閉じる符号 4001 で断る
  And ページは繋ぎ直さずに、GRS Relay が配る新しいページを開くかを問う
  And 人が「はい」と答えると、ページは http://127.0.0.1:<口>/#<鍵> を新しいタブで開く

@UC-012.OK @FR-064
Scenario: GRS Relay が勧める版に届かなければ、接続して GRS Relay の更新を勧める
  Given ページが GRS Relay に勧める版は 1.3.0 で、最低の版は 1.0.0 である
  And GRS Relay の Agent API の版は 1.2.0 である
  When ページが GRS Relay に接続する
  Then GRS Relay は受け入れの文で isRelayUpdateRecommended を true として返す
  And ページは「新しい版の GRS Relay があります」の知らせを 1 度だけ出す
  And AI が readPageUrl を呼ぶと、isRelayUpdateRecommended は true である

@UC-012.RJ1 @FR-064
Scenario: CR-905 より前のページは、閉じる符号 4000 で断る
  Given 先行 β のページが、最初の文で agentApiVersionUtc を送り、pageAgentApiVersion を送らない
  When 先行 β のページが GRS Relay に接続する
  Then GRS Relay は閉じる符号 4000 で断る
  And AI が readPageUrl を呼ぶと、connectionRefusalReason は pageAgentApiVersionTooOld である
  But GRS Relay は閉じる符号 4001 を返さない

@UC-012.OK @FR-064
Scenario: ページが勧める版に届かなければ、接続して GRS Relay が配るページを勧める
  Given GRS Relay がページに勧める版は 1.3.0 で、最低の版は 1.0.0 である
  And 公開のページの Agent API の版は 1.2.0 である
  When 公開のページが、窓で渡されたアドレスで GRS Relay に接続する
  Then GRS Relay は受け入れの文で isPageUpdateRecommended を true として返す
  And ページは「GRS Relay が、このページより新しい版のページを配っています」の知らせを、{relayPageUrl} に http://127.0.0.1:<口>/#<鍵> を差し込んで 1 度だけ出す

@UC-012.RJ1 @FR-064
Scenario: 両方が最低の版に届かなければ、GRS Relay が古いとして断る
  Given ページの Agent API の版は 1.1.0 で、GRS Relay に求める最低の版は 1.3.0 である
  And GRS Relay の Agent API の版は 1.2.0 で、ページに求める最低の版は 1.2.0 である
  When ページが GRS Relay に接続する
  Then GRS Relay は閉じる符号 4000 で断る
  And AI が readPageUrl を呼ぶと、connectionRefusalReason は relayAgentApiVersionTooOld である
```

### 12.5 予測（波 3）

| 何 | 数 | 中身 |
|:---|---:|:---|
| tables | 7 | T-035・T-107・T-400・T-233・T-234・T-660・T-206（T-206 は `S-541` の説明だけ） |
| rows（足す行） | 3 | 表 T-234 に 1、表 T-233 に 2 |
| rows（書き直す行） | 7 | `AG-12`・`AG-1`（台帳を指す 1 文）・`QN-18`・`AV-4`・`AV-23`・`AV-24`・`IMPS-1016`（`AM-36`・`AM-37` は説明の 1 文ずつで、数に入れない） |
| uids | 9 | `QN` 1・`RS` 2・場面 6 |
| 新しい原稿 | 2 | `agent-api-revisions.json` とその原稿のスキーマ |
| 用語集 | 足す 10 前後 | 最初の文の params 4（`minimumRelayAgentApiVersion`・`recommendedRelayAgentApiVersion`・`pageBuiltAt`、`pageAgentApiVersion` は波 1）、受け入れの文の params 4（`relayAgentApiVersion`・`relayBuiltAt`・`isRelayUpdateRecommended`・`isPageUpdateRecommended`）、`connectionRefusalReason` とその値 2、差し込み `{relayPageUrl}`。同じ名は 1 行にまとめる（0 節 ③ の 9 と同じ考え） |

### 12.6 波 3 で問わずに決めたこと（覆してよい）

1. ⭐ 閉じる符号は、4000 を「GRS Relay が古い」、4001 を「ページが古い」とする。2 つが同時に当たるときは 4000（GRS Relay を新しくすれば、配るページで繋がる）。
2. ⭐ CR-905 より前のページ（最初の文に `pageAgentApiVersion` が無い）へは 4000 を返す。先行 β のページは 4000 で今の `QN-18`（ダウンロードページへの案内）を出すので、案内が外れない。逆に、新しいページが CR-905 より前の GRS Relay に繋ぐと、古い GRS Relay は `agentApiVersionUtc` が無いので 4000 で断り、新しいページは 4000 を「GRS Relay が古い」と読む —— どちらの向きも案内が合う。
3. ⭐ 受け入れの文に `isRelayUpdateRecommended`・`isPageUpdateRecommended` を足す。`JDG-4705` は受け入れの文の params を `relayAgentApiVersion`・`relayBuiltAt` の 2 つとしたが、BGQA74 の問 1 の a（GRS Relay が両方の向きを判じる）では、判じた結果をページへ渡す鍵が要る。名は BGQA75 の問 4 で決まった同じ意味の名を使い、新しい名を作らない。
4. ⭐ 更新を勧める知らせは `NT-5` の形で、× で消すまで出し、1 つのページを開いている間に 1 度だけ出す。
5. ⭐ `S-541` に `1.0.0` を入れるのは、波 3 ではなく、β の公開のコミット（Integrator）とする。

### 12.7 PR 136 の 4 回目のレビュー（12 節、大 1・小 3）への対応

| 指摘 | 当てたこと |
|:---|:---|
| 大 R7 CR-905 より前のページに逆の理由 | 4000 で断っても、AI へは `pageAgentApiVersionTooOld` を返す文と、符号と値を 1 対 1 にしない理由を足した。場面 4 に AI の 1 行を足した |
| 小 r8 場面が足りない | 「ページが勧める版に届かない（`{relayPageUrl}`）」と「両方が最低の版に届かない（4000）」の 2 つの場面を足した（場面は 6） |
| 小 r9 書式に合わない・下限が無い最初の文 | 3 つの版のどれかが無いか書式に合わないときは、CR-905 より前のページと同じに 4000 で断る、と書いた |
| 小 r10 指示語 | 「2 つが同時に当たるとき」を名指しの文にし、「上の文」を「本節の `AG-12` の ⑦ の 3 つ目から 8 つ目までの文」にした |

### 12.8 台帳に書いてほしい文（Integrator へ）

- `rulings.md`（Designer の決め、覆してよい）: 「`CR-905` の 12.6 節の 3 —— 受け入れの文 `relayPageAdmitted` の params に、`JDG-4705` が並べた `relayAgentApiVersion`・`relayBuiltAt` の 2 つに加えて、`isRelayUpdateRecommended`・`isPageUpdateRecommended`（真偽）を載せる。理由: `JDG-4707` で GRS Relay が両方の向きを判じ、結果を受け入れの文で返すと決まり、ページは `recommendedPageAgentApiVersion` を持たないので、結果を運ぶ鍵が要る。名は `JDG-4717` でオーナーが同じ意味に決めた綴りを使い、新しい名を作らない。オーナーが覆したら、2 つの真偽の代わりに、取次の `recommendedPageAgentApiVersion` を受け入れの文で渡す（`JDG-4706` が用語集に載せないと決めた定数を、部品の間の約束に出すことになる）。引く裁定: `JDG-4705`・`JDG-4707`・`JDG-4717`。PR 136 の Reviewer の 4 回目は、新しい GQA は要らないと判じた」

