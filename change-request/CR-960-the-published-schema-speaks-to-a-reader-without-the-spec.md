# CR-960 —— 公開する GRS JSON のスキーマを、スキーマだけを読む人と AI に通じる文にする

> 状態　設計者は、仕様・スキーマの原稿・生成器を直した。`src/` の手書きの直しは、断りの文の例 2 か所だけである（8 節）。
>
> 根拠　オーナーは「万が一の不備がないか、この目で見て自信をつけて 2.0.0 にしたい」と言い、β で公開するスキーマを目で見る。スキーマの新旧を比べた席が、版の例・古い注・内部の番号・説明の無い項目・割り当ての必須の 5 点を見つけた。
>
> 土台　develop `48d14c538` に束 17 の PR 340（`ecfb45255`）を重ねた頭。後に、束 17 の入った develop `8bf014f3c` を merge で取り込んだ。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-013`（互換）—— 前のスキーマは、`grsJsonVersion` の例に `1.0.0` を示した。例を写した文書を、2.x の `GRS` は古すぎるバージョンとして断る。CR-960 の後は、例が必ず最新のバージョンになる。

### ② レビュー観点のどの条項を当て、何が出たか

- R2（データ要素の OKPN・OMPV）—— 足すデータ要素は 0。中身を変える要素は、台帳の `rule` だけである。OKPN（1 つの名に 1 種類の値）は合: 8 つの `rule` は全部が換え方の文で、行 ID と混ざらない。OMPV（1 つの値に 1 つの意味）は合: 1 つの文が 1 つの列の換え方だけを言う。前の `IMPS-2290` は 2 つの列で同じ値だったが、文は列ごとに分かれた。
- R1b（外に出る文の決まり）—— 規則 07 の決まり（代名詞を使わず物の名を書く・主語と動詞・受け身）—— 検査 108 は 0 件（前は 1 件。先頭の注の "It" を直した）。
- `IMPS-1371`・`IMPS-1374`（名と構造で足りる所に説明を足さない）—— 2 節の訳で、108 の所に説明を足さなかった。
- `IMPS-1372`（説明に ID を書かない）—— 変更の台帳の `rule` にも同じ理由が当たる。`IMPS-1387` に文を足し、台帳の原稿の契約（検査 76）が ID を赤にするようにした。
- `IMPS-1373`（符号の意味を説明に書く）—— `PredecessorLink.type`・`Resource.type`・`WeekDay.dayType` に符号の意味が無かった。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— `rule` は、文を原稿に持ち、仕様の行 ID を公開しない。`GRS` も変換のページも `rule` を読まない（`src/`・`tools/` で `rule` を台帳から読む所は 0）ので、中身を替えても動きは変わらない。仕様の行（`EX-19`・`IMPS-2121`・`IMPS-2199`・`IMPS-2290`・`IMPS-2291`）は、台帳の行を実体と列の名で指すので、つながりは残る。
- 決定 2 —— 台帳の前の要素の `rule` を書き換えた。`main` の台帳は空（`"changes": []`）で、書き換えた要素は一度も公開していない。`IMPS-1387` の「前の要素を書き換えない」を「`main` へ公開した要素を書き換えない」に直した。公開の時に `2.1.0` を `2.0.0` にそろえること（規則 10 の 1 節）も、前の文では破ることになっていた。
- 決定 3 —— 割り当て（`Assignment`）の `taskUid` と `resourceUid` は、必須にしない（4 節）。
- 決定 4 —— `Resource.type` の前からの説明に、0 と 1 の意味と「人には 1 を書く」を足した。`type` の無い担当の名を、`GRS` は担当ラベルに出さない（`IMPS-917`、`assignee-label.ts` の `labeledAssigneeOf`）。

---

## 1. 対応

| 所 | 変えたこと |
| --- | --- |
| `spec-ch6-7.md` の `IMPS-1381` | 例の値を台帳の最後の要素から刷る。原稿と説明にバージョンの値を手で書かない |
| `spec-ch6-7.md` の `IMPS-1387`・`IMPS-1389` | `rule` は換え方を英語の文で書き、ID を書かない。書き換えないのは `main` へ公開した要素 |
| `spec-ch6-7.md` の `IMPS-2199` | 台帳の行を、バージョンの値でなく実体と列の名で指す（`2.0.0` にそろえても正しいまま） |
| `08-10-test.md` の `UC-018` | `SCN-660`〜`SCN-662` を足す。`UC-012` に `SCN-663`・`SCN-664` を足す |
| `erd.json`・`settings.json` | 説明を 50 足し、3 直す |
| `grs-json-changes.json` | `rule` 8 つを文にする |
| `erd_json_to_schema.py` | 原稿の `{{grsJsonVersion}}` を、台帳の最後の要素のバージョンに替える。先頭の注の台帳の部分を書き直す（欄の名 `version` は実際の `grsJsonVersion` と違い、「公式運用まで空」は古かった） |
| `grs-json-changes.schema.json`（台帳の原稿の契約） | `rule` が文であることと、ID を持たないことを確かめる |
| `tests/` | `IMPS-1381` の文を引く試験の引用を直す。`SCN-660`〜`SCN-664` の試験を 1 本足す |

数の見込みと実測: 要求 0、表 0、図 0、表の行 0、場面 5。画面の言葉・命令の名・`Agent API` の名・GRS JSON のキーと型と必須の変更は 0（`dfc-2950` の試験の形の指紋は変わらない）。

命令のスキーマ（`grs-commands.schema.json`）は、項目の説明を `erd.json` と `settings.json` から写すので、足した説明が同じ文で入る。

足した文の全部（英語と日本語の訳）は project file `schema-review/added-descriptions.md` にある。

## 2. 説明を足さなかった所

題も説明も無い所は、`$ref` の先に説明がある所と入れ物も数えて 158 あった。50 に足し、108 を残した。残した訳は次のどれかである。

- `$ref` の先の定義が説明を持つ（例: `uid`、`id`、`mspdiElement`、`utcOffset`、`fromTime`）。
- MSPDI と同じ名で、名が中身を言う（例: `subject`、`company`、`minutesPerWeek`、`notes`、`deadline`）。
- 表示の切り替えで、名が文になっている（例: `isPlanBarVisible`、`isDependencyLineVisible`）。
- 入れ物で、中の項目か親の説明が中身を言う（例: `grs` は根の説明、`Paint`、`Stroke`、`TaskStyle`、`tableWindows` の下の 2 つ）。
- 対になる項目の説明が両端を言う（例: ハイライトボックスの `lastDay` と `lastTaskGroupId`）。

## 3. 版を 2.0.0 にそろえた時の確かめ（2026-12-31、写しの木で測った）

写しの木で台帳の最後の行を `2.0.0` に書き換え、生成器を回した。例は `2.0.0` になり、`grs-document.schema.json` に `2.1.0` は残らず、検査 76 は通った。そろえる時に、手で直す所は次のとおりである（統合役へ）。

- `docs/guides/schedule-to-grs-json/grs-skeleton.json` の `grsJsonVersion`（手書き）。
- `tests/contract/dfc-2950-fr-073-a-shape-change-raises-the-format-version.contract.test.ts` の版と指紋の対（`2.1.0` の指紋を `2.0.0` の対にまとめる）。
- 今より古いマイナーの版があることを前提にする試験 4 本: `cr-699-the-grs-json-carries-its-schema-address-and-version-instant`、`cr-954-a-newer-version-is-told-before-a-progress-state`、`cr-954-gr-scheduler-cli-writes-a-schedule`、`gr-scheduler-cli-core`。
- `docs/about/samples/sample-large-erp-program.ja.json` と `.en.json` の `grsJsonVersion`（紹介ページで配る見本。生成器は書き換えない）。
- `docs/spec/_source/glossary.json` の `aiUsageNote` の `xSince`（`2.1.0`）。
- 場面 `SCN-370`（`2.0.0` の文書を `2.1.0` の `GRS` が開く話）。

## 4. 割り当ての `taskUid` と `resourceUid`

どちらも省けるのは意図どおりである（表 T-057 の `RL-14`・`RL-15` が 0..1、表 T-058 の `AT-93`・`AT-94` が「可」）。MSPDI の `Assignment` 要素も、`TaskUID` と `ResourceUID` を省ける。

| 道 | 省いた割り当ての扱い（コードを走らせて確かめた） |
| --- | --- |
| `GRS JSON` を開く・保存する | 開き、キーを補わずに保つ |
| 画面 | 担当として出さない |
| MSPDI に書く | 無い要素を補わずに書き戻す（`IMPS-878`） |
| MSPDI を読む | 要素が無ければ `assignments` に入れる。`ResourceUID` が -65535 なら `passthroughAssignments` に入れる |
| 変換のページ | 無いキーを補わずに写す（コードを読んだだけで、走らせていない） |

必須に変えると、MSPDI から来た割り当てを持つ文書を開けなくなるか、割り当てを捨てることになる。説明には「両方書く」と、省いたときの扱いを書いた。

## 5. 影響（`impact.py`・`induced.py`、2026-12-31）

- `induced.py FR-024 FR-073 T-737 T-738 T-058`: 輪は 1 つ（`FR-024`・`FR-073`）。2 つの要求の文は変えず、行（`IMPS-1381`・`IMPS-1387`・`IMPS-1389`・`IMPS-2199`）を 1 度に書いた。
- `CR-960` と `SCN-660`〜`SCN-662` は、`ecfb45255` の木で 0 件だった。

## 6. 名の対応（NDD）

CR-960 は新しい外の名を足さない。生成器の中の印 `{{grsJsonVersion}}` は、公開するキーの名をそのまま使う。

## 7. 台帳に書く文（統合役へ）

- `changelog.md`: ⭐ **公開する GRS JSON のスキーマを、スキーマだけを読む人と AI に通じる文にした（`CR-960`）** —— `grsJsonVersion` の例を変更の台帳から刷り（`IMPS-1381`）、台帳の `rule` を文にし（`IMPS-1387`）、説明を 50 足した。AI 向けの道具の説明と断りの文のバージョンの例も、同じ台帳から出す。キー・型・必須は変えない。場面は `SCN-660`〜`SCN-664`
- 基準線: 検査 108 の `grs-document.schema.json` は 1 から 0 に下げられる。

## 8. AI 向けの説明と断りの文の、バージョンの例（2026-12-31 に足した）

`requestedGrsJsonVersion` の説明の例 `1.0.0` を写すと、`readSchema` は `grsJsonVersionTooOld` で断った。例を、手で書かずに原稿から出す形にした。

| 所 | 変えたこと |
| --- | --- |
| `agent-api-members.json` の 3 か所（日英） | 例を印 `{{grsJsonVersion}}`・`{{agentApiVersion}}` に替えた。`spec_md_printing.py` の `versions_filled` が、台帳の最後の要素と原稿の `version` で埋める |
| `relay-page-admission.ts` の `malformedRequest` の文 | 例を、取次が持つスキーマのバージョンにした |
| `json-codec.ts` の、書式に合わない `grsJsonVersion` を断る文 | 例を、造りの知る最新のバージョンにした |
| `glossary.json` の 9 つの説明（日英） | 例を外した。説明は「3 つの数の semver」で足りる |
| `design-mcp-relay.md` の 3.1 | 例の出どころを決まりにした |

`git grep` で、案内文（`docs/guides`）、README、ダウンロードページ、紹介ページ、GoodRelax Scheduler Command Line Interface のスキルも見た。古いバージョンを写させる例は無かった。残した `1.x` と `1.0.0` は、変換の説明、台帳の過去の要素、開発者向けの契約の説明、過去の場面である。`dist`・`dist-relay`・`plugins` の組み立て物は、統合役が組み直すと新しい文になる。

`Agent API` の版は上げていない。版は公開の時に統合役が決める（規則 10 の 1 節）。

## 9. 確かめの指摘と、直したこと（2026-12-31）

別の席が重 2・中 6・軽 6 を出した。12 のすべてを直した。

- 重 1・重 2 —— 台帳の `percentComplete` を `resumeValid` の前に移し、2 つの `rule` を改めた後のキーの名で書き直した。足りない実績の日付の補い方も書いた。`rule` の文のとおりに手順を書いた使い捨ての試験で、進捗のキーの 1,080 通りの組を変換のページの結果と比べた: 違いは 0。`percentComplete` から日時を求める計算は、変換のページの値を使い、比べていない。マイルストーンでない 540 通りの結果を、GRS は全部開いた。
- 中 1〜5・軽 1〜6 —— 案のとおりか、同じ意味の文に直した。
- 中 6 —— 3 節の一覧に足した。

⛔ 規則 07 は、スキーマの説明を直す前にオーナーに問うと書く。オーナーが `schema-review/added-descriptions.md` を見て承認するまで、PR を取り込まない。

## 10. CR-960 の外に残る物

- `lastMspdiImport` の前からの説明は「GRS writes the file name only」と言うが、確かめた席は `src/` に値を書く所を見つけなかった。説明とコードのどちらが正しいかは仕様の判断なので、直していない。
- 日付だけの終わりの日の読み方（`IMPS-2292`）は、キーを変えない変更なので台帳に無い。1.x の文書を台帳だけで換えると、時刻の無い終わりの日の意味がずれることがある。先頭の注は、古い文書に変換のページを使うように言う。
