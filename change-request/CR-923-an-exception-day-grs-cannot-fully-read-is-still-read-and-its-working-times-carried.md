# CR-923 —— 時間帯を読めない例外日があっても、ほかの例外日と足した祝日を失わない（仕様）

> 状態: ⭐ **仕様（Designer の PR）を当てた。** 手で書く src と試験は 8 節の波 W1 の Implementer が当てる。2026-12-26、Projects の Designer のスレッド。
> 枝: `claude/project-thread-gcohbn`。PR 215 の頭 `9508fd62` から切った。`git merge-base --is-ancestor 4465191f 9508fd62` が真なので、PR 212（`CR-920` の波 C7、頭 `4465191f`）と PR 200（`CR-920` の仕様、頭 `4fd7887c`）を含む。
> 材料: `/mnt/project-files/b-pr212-verify/pr212-verifier-findings.md` の M-1・L-1、`/mnt/project-files/b-pr213-215-verify/pr213-215-verifier-findings.md` の A 節の M-1、`CR-920` の 11 節の `defects.md` の候補（読めない `Exceptions` を告げない）。
> 新しい ID: 表 T-606 の `IMPS-2117`、付録 A.3 の `OPQ-85`。当てる前に、origin の全部の枝（210 本）の木と、開いている PR の本文で、`CR-923`・`IMPS-2117`・`OPQ-85`・`BGQA107` が 0 件であることを確かめた（13 節の命令）。
> 残る問い: 1（❓ `OPQ-85` —— 知らせの語と作法。BGQA107 の問 1）。

**触ってよいファイル（本 PR。ほかは読むだけ）**: 本 CR、`docs/spec/spec-ch4-11.md`、`docs/spec/A-appendix.md`、生成物の `docs/spec/_assets/tbl-row-id-prefixes.md`（`row_id_prefixes_json_to_md.py`）と `docs/spec/_source/source-relations.json`（`npm run gen:relations`）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-11`（日程管理の基本の機能）・`GL-012` —— MS Project のファイルのカレンダーで、`GRS` で足した祝日が開き直すと消える不具合を止め、同じカレンダーの読める祝日を稼働日として数える誤りを止める。

### ② レビュー観点のどの条項を当て、何が出たか

規則 02 の 1 節（仕様が正）、規則 07 の文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）と R1 の観点「仕様の重複・競合の排除」、EARS。

- 文の決まり: `IMPS-2117` の 9 文は、どれも主語 `GRS` と動詞を持つ。「その例外日」は前の文の「`Exception`」と同じ物を指すので、行の中で 1 つに決まる。
- R1 の重複・競合の排除: 持てない時間帯の扱いの持ち主は `IMPS-2117` の 1 つにした。`IMPS-2116` は `0` の行について `IMPS-2117` を指すだけにし、同じ文を写していない。数え方は `AT-159`（時間帯の無い稼働の例外日）と `IMPS-759`（`S-580`）を指すだけで、新しい数え方を作っていない。
- OKPN・OMPV（07 の NDD の節）: 本 PR はデータ要素（`erd.json`・`settings.json` ほか）に触れていない。持ち回りの置き場は例外日の `grs.passthrough`（今ある鍵）で、`GRS JSON` のキーと値を 1 つも足していない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **直し方は 4 節の案 A（例外日を 1 つずつ読み、持てない `WorkingTimes` だけをその例外日の持ち回りにする）とした。** 足した祝日も、元のファイルの時間帯も、例外日の並びも失わない。新しい外の名前（`GRS JSON` のキー、画面の語）が要らないのは案 A だけである。
2. ⭐ **持ち回る `WorkingTimes` を持つ稼働の例外日は、時間帯の無い稼働の例外日として数える。** `AT-159` が「workingTimes の無い稼働する例外は 08:00-12:00 と 13:00-17:00 を使う」と既に決めており、`IMPS-2117` はそれを指すだけである。数えずに曜日のとおりにする道は、稼働の例外日（例 土曜の出勤日）を休みに数えるので採らなかった。
3. ⭐ **休みの例外日（`DayWorking` が `0`）は告げる数に入れない。** 休みの日は時間帯を数えに使わないので、稼働日と稼働時間の数えは交換相手と同じになる。
4. ⭐ **スキーマに合う帯と小数秒の時刻（`08:00:00+09:00`・`08:00:00.000`）も、持てない時刻として持ち回る。** 帯を落として読む道（`IMPS-764` が日時でしていること）は時刻の新しい読み方になるので、本 CR では作らない。断る道は、正しいファイルを断るので採らない（BOSS-Coordinator の指示）。
5. ⭐ **`Exceptions` の中の `Exception` でない子は、持ち回って `Exception` の後に書く。** 置いた位置を覚える鍵が無いので、何も直さないファイルでも子の位置が変わる。スキーマに合わないファイルだけで起きる（3 節の表の 7）。
6. ⭐ **`0` の行（Project 2003 の形）で、持てない `WorkingTimes` を持つ行も、日付が 2 つあれば例外日として読む**（`IMPS-2116` の文を改めた）。今は数えずに持ち回るが、`GRS` が `Exceptions` を書くと交換相手は `0` の行を読まなくなり（`IMPS-2116` の RATIONALE、MPXJ の読み手）、その休みが MS Project の側で消える。

## 1. 版

| 何 | 今 | 後 | 理由 |
|:---|:---|:---|:---|
| GRS JSON | 1.1.0 | 変えない | キーと値を変えない。持ち回りは例外日の `grs.passthrough`（今ある鍵）に入る |
| Agent API | 2.0.0 | 変えない | 名と形を変えない |
| `grsApp` の BuiltAt | — | Integrator が上げる（波 W1 の後） | MSPDI の読み書きの動きが変わる。本 PR は仕様だけ |

⚠️ **開いたときの数えが変わるファイル**: 持てない子を持つ `Exception` があるカレンダーでは、今まで数えなかった同じカレンダーの読める例外日を、波 W1 の後は数える。休みの日が増え、タスクの所要（`IMPS-760`）が変わりうる。正しい数えに戻る変化である。
⚠️ **新しく断りうるファイル**: 今まで丸ごと持ち回って確かめなかった例外日を読むので、その例外日が 表 T-220 の行を破る（例 日付が範囲の外 `IV-14`、時間帯の重なり `IV-24`）と、波 W1 の後は開かない。測っていない（9 節の S-9 で試験にする）。

## 2. 原因（PR 215 の頭 `9508fd62` で確かめた）

- 読む側: `src/adapter/document-codec/mspdi-calendars.ts:209` の `if (exception === null) return null`。`exceptionOf` が `null` を返すのは、`workingTimesOf`（同じファイルの 189〜200 行）が `null` を返すとき —— `WorkingTime` が 5 本（`WORKING_TIMES_MAX`）を超える、`WorkingTime` でない子がある、`WorkingTime` に読めない子がある —— だけである。1 つでも `null` なら `exceptionsOfCalendar` が `null` を返し、`calendarsFromRoot`（56〜64 行）は `Exceptions` を consumed に入れず、`Exceptions` を丸ごと `Calendar` の持ち回りにする。`Exceptions` に `Exception` でない子があるときも、81 行の `isWholeCollection` で同じになる。
- 書く側: 270 行の `joinedRows` が、`GRS` の例外日の後に、持ち回る `Exceptions` の子を 1 つの `Exceptions` に入れる（`IMPS-2116`）。
- 結果: 開き直すと、足した祝日も読めない `Exception` と同じ `Exceptions` の中にあるので、丸ごと持ち回りになり、例外日として読まれない。

確かめた試験（`/mnt/project-files/b-cr923/repro/zz-probe-gcohbn.test.ts`。commit していない）: 1 つのカレンダーに、読める `Exception`（2027-01-04 休み）と読めない `Exception`（2027-01-01 休み）を置き、`CM-39` で 2027-01-05 を休みにして MSPDI へ書き出し、開き直した。

| 読めない `Exception` の形 | 開いたとき | 読める 2027-01-04 | 足した 2027-01-05（メモリ） | 書いた `Exception` | 開き直した 2027-01-05 |
|:---|:---|:---|:---|:---|:---|
| `WorkingTime` が 6 本 | 開く・知らせ 0 | 稼働日と数える | 休み | 3 つ | 稼働日（消えた） |
| `FromTime` が `08:00:00+09:00` | 同じ | 同じ | 同じ | 同じ | 同じ |
| `FromTime` が `08:00:00.000` | 同じ | 同じ | 同じ | 同じ | 同じ |

⇒ 消えるのはスキーマに合わないファイルだけではない。帯と小数秒の時刻はスキーマに合う（`xsd:time`）。読める例外日が数えに入らない誤りは、Verifier の所見に無かった。

## 3. 読めない例外日の種類（交換相手のスキーマに照らして）

⚠️ XSD そのものはこの席に無い（`studies/01-mspdi/mspdi/README.md` のとおり git に入れない）。照らしたのは、XSD から作った順の表 `src/adapter/document-codec/mspdi-child-order.json`（`Exceptions` の子は `Exception` だけ、`WorkingTimes` の子は `WorkingTime` だけ、`WorkingTime` の子は `FromTime`・`ToTime` だけ）、`_assets/tbl-settings.md` の `S-582` の注（「交換相手の公式 XSD が 1 つの `WorkingTimes` に置ける `WorkingTime` を 5 つまでとする」）、`studies/01-mspdi/mspdi-core-tree.md` の `FromTime? / ToTime? : time` である。

| # | 形 | スキーマ | 今の `GRS` | 本 CR の後 | 確かめ方 |
|---:|:---|:---|:---|:---|:---|
| 1 | `Exception` の `WorkingTime` が 6 本以上 | 合わない（`maxOccurs` 5） | `Exceptions` を丸ごと持ち回る | 例外日を読み、`WorkingTimes` を持ち回る | 試験で測った |
| 2 | `WorkingTimes` に `WorkingTime` でない子 | 合わない | 同じ | 同じ | コードを読んだ |
| 3 | `WorkingTime` に `FromTime`・`ToTime` でない子 | 合わない | 同じ | 同じ | コードを読んだ |
| 4 | `FromTime`・`ToTime` が時刻の字でない（例 `8:00`・`xx`） | 合わない | 同じ | 同じ | コードを読んだ（`Time` の形 `^\d{2}:\d{2}:\d{2}$`、`grs-json-schema.ts:918`） |
| 5 | `FromTime`・`ToTime` が帯つき（`08:00:00+09:00`・`08:00:00Z`） | **合う** | 同じ | 同じ | 試験で測った |
| 6 | `FromTime`・`ToTime` が小数秒つき（`08:00:00.000`） | **合う** | 同じ | 同じ | 試験で測った |
| 7 | `Exceptions` に `Exception` でない子 | 合わない | `Exceptions` を丸ごと持ち回る | `Exception` を読み、その子を持ち回って `Exception` の後に書く | コードを読んだ |
| 8 | `0` の行の `WorkingTime` が 6 本以上（`Exceptions` の無いカレンダー） | 合わない | 数えずに `0` の行として持ち回る | 例外日として読み、`WorkingTimes` を持ち回り、`Exception` として書く | PR 212 の試験（11c）が今の動きを留める |
| — | 空の `Exceptions`、`TimePeriod` の無い `0` の行、日付が片方の `0` の行、繰り返しの例外日（`IMPS-758`）、日付の読めない例外日（`IV-14`・`IMPS-2110`） | 合う | 今のとおり | 変えない | — |

## 4. 案の比べ

| 案 | 中身 | 足した祝日 | 元の読めない例外日 | 同じカレンダーの読める例外日 | 新しい外の名前 | 何も直さないファイル |
|:---|:---|:---|:---|:---|:---|:---|
| **A（採った）** | `Exception` を 1 つずつ読む。持てない `WorkingTimes` だけを、その例外日の `grs.passthrough` に原形のまま持つ。例外日そのものは `DayWorking` と日付で数える | 残る | 残る（時間帯もファイルのまま書き戻す） | 数える | 要らない（知らせの語だけ。`OPQ-85`） | 1 字も変わらない（7 だけ子の位置が変わる） |
| B | 読めない `Exception` を 1 つずつ `Calendar` の持ち回りに置き、読める物だけを例外日にする | 残る | 残るが数えない | 数える | 並びの位置を覚える鍵が要る（`CR-920` の 8 節が避けた `#` の鍵と同じ。表 T-748 に行が要る）。鍵を作らないと並びが変わる | 鍵が無ければ並びが変わる |
| C | 今のまま丸ごと持ち回り、そのカレンダーでは例外日の編集を止めて告げる | 足せない | 残るが数えない | 数えない | 知らせの語と、止めた入口の語が要る | 変わらない |
| D | 今のまま。告げるだけ | 消える | 残るが数えない | 数えない | 知らせの語が要る | 変わらない |
| （断る） | 読めない `Exception` を持つファイルを開かない | — | — | — | — | 3 節の 5・6 の正しいファイルを断るので外した |

A を採った理由: 3 つの「失わない」を全部満たし、数えの誤りも直り、外に出る名前が知らせの語だけで済む。持ち回りの置き場（例外日の `grs.passthrough`）は、読めない葉を列に入れず持ち回る今の決まり（`EX-4`、`readColumns` の注）と同じ形である。

## 5. 決めた形（`IMPS-2117`、`IMPS-2116` の 3 か所）

本文は `spec-ch4-11.md` の 表 T-606。要点:

1. `Exceptions` の `Exception` を 1 つずつ読む。1 つに持てない子があっても、ほかの `Exception` を例外日として読む。
2. 持てない `WorkingTimes` の定義は 3 節の 1〜6（`S-582` 本を超える・`WorkingTime` でない子・`FromTime`/`ToTime` でない子・`HH:MM:SS` でない時刻。帯と小数秒を含む）。
3. 持てない `WorkingTimes` を持つ `Exception` は、ほかの子を列に読み、`WorkingTimes` を列（`AT-159`）に入れず、その例外日の持ち回りにする。
4. 数え方: `AT-81` のとおり休みか稼働。稼働なら時間帯の無い稼働の例外日（`AT-159`・`IMPS-759` の `S-580`）。
5. 書き出し: 持ち回る `WorkingTimes` を同じ `Exception` の中の決まった位置（`EX-10`）に書く。
6. 例外日が列の時間帯を持つときは、持ち回る `WorkingTimes` を書かない（2 つ書くと、入れた時間帯が次に読まれない）。
7. `Exceptions` の中の `Exception` でない子は、持ち回って `Exception` の後に読んだ順で書く。
8. インポートの後、持ち回る `WorkingTimes` を持つ稼働の例外日の数を告げる（未決: `OPQ-85`）。休みの例外日は数に入れない。
9. `IMPS-2116`: 持てない `WorkingTimes` を持つ `0` の行も、日付が 2 つあれば例外日として読む。書かない古い写しの条件から「持てる `WorkingTimes`」を外した。

`IMPS-2116` の「`Exceptions` が `Exception` を 1 つ以上持つとき（`GRS` がその `Exception` を読めるかを問わない）、`0` の行を写しとする」は変えていない。

## 6. PR 215・PR 212 との継ぎ目

- 本枝は PR 215 の頭にある。PR 215 が `writtenChildren`（`mspdi-child-placement.ts:205`〜`218`）で、`GRS` が書く**葉**と同じ名の持ち回りの葉を書かない形にした。5 の 6（列の時間帯と持ち回る `WorkingTimes`）は葉でない子の同じ問題で、PR 215 の所見 215-L1（中に子を持つ持ち回りの子は同じ名が 2 つ並ぶ）に当たる。波 W1 は、`writtenException` で持ち回りの `WorkingTimes` を落とすか、`isReplaced` を `WorkingTimes` に広げるかを選ぶ。⚠️ PR 215 が取り込みの前に変わったら、波 W1 はその頭で 5 の 6 を確かめ直す。
- PR 212 の試験 `cr-920-c7-the-exception-days-written-as-weekday-day-type-0.contract.test.ts` のうち 2 つは、本 CR で期待が変わる（8 節）。PR 212 が develop に入る前に波 W1 を出すなら、PR 212 の頭から切る。

## 7. 影響（`impact.py` と `induced.py`。本枝の木）

- `impact.py T-606`: 表 T-606 を指す要求 3 件（`FR-054`・`FR-057`・`FR-023`）、2 次 41 件。`IMPS-` の行は `impact.py` が行 ID として数えない（「どの表にも無い行」と出る）。
- `induced.py IMPS-2116 IMPS-758 IMPS-759 FR-054 T-606 EX-4 EX-13 IV-24 S-582 S-580 WC-8 FR-076 RS-15`: 種 10 / 13（`IMPS-` の 3 つは対象外）、種の間の辺 14、循環 2（`IV-24 ↔ S-582`、`FR-054 ↔ S-580 ↔ WC-8`）。どちらも値の行が持ち主の要求を指す決まりの形で、本 PR は 5 つのどれも書き換えていない（指すだけ）。
- 読んで確かめた隣: `AT-159`（時間帯の無い稼働の例外の数え方。本 CR はこれに従う）、`WC-4`（例外日の一覧は例外日ごとの時間帯の欄を持たない —— 利用者は持ち回りの時間帯を画面で直せない。知らせの次の一手は「元のファイルで直す」になる）、`MR-3`（同じ名の葉の最初を採る）、`EX-10`（子の順）。

## 8. 波（Implementer が直せる形）

| 波 | 中身 | 触るファイル | 順 | 目安 |
|:---|:---|:---|:---|:---|
| W1 | 読む: `exceptionsOfCalendar` が `null` を返さず、`exceptionOf` が持てない `WorkingTimes` を consumed に入れずに例外日を返す（`rowWithTimes` の `passthroughOf` が `WorkingTimes` を例外日の持ち回りに入れる）。`Exception` でない子は `Exceptions` の持ち回りに残す。`exceptionOfWeekDay` も同じ形で、日付が 2 つあれば例外日を返す。書く: `writtenException` が持ち回る `WorkingTimes` を書き、列の時間帯があるときは書かない。`writtenCalendar` の `joinedRows` は今のまま（`Exception` でない子が後に並ぶ）。試験: 9 節の S-1〜S-9 を契約の試験 1 本に。PR 212 の試験の 2 つを改める —— `IMPS-2116: a row with six working times counts no day off and is written back as read`（`it.each` の 4 行目。後は休みに数え、`Exception` として書く）、`IMPS-2116: Exceptions GRS cannot read still make the DayType 0 rows copies, and both are written back once`（`exceptions` が `undefined` でなくなる。写しの扱いと書き出しの字は変わらない）。知らせは `OPQ-85` の答えの後（`notice-reasons.json`・`display-words.json` の行は Designer が足す） | `src/adapter/document-codec/mspdi-calendars.ts`、試験 | PR 212・PR 215 の後 | 3 時間 |
| W2 | 知らせ: `OPQ-85` の答えの行を、インポートの数え（`DecodedIntake`）と `tellDecodedIntake` に足す | `src/adapter/document-codec/mspdi-codec.ts`（`MspdiDecoding` の数）、`src/framework/single-html-shell/document-intake.ts`・`document-file-flow.ts`、試験 | BGQA107 の答えと、Designer が行と語を足した後 | 1 時間 |

## 9. 場面（Gherkin。波の試験と Verifier が照らす場面）

```gherkin
Feature: GRS reads every exception day of an MSPDI calendar, even when one exception day holds working times GRS cannot hold

  Background:
    Given an MSPDI XML whose calendar works Monday to Friday
    And whose Exceptions hold, in this order, an Exception for 2027-01-04 with DayWorking 0
    And an Exception for 2027-01-01 with DayWorking 0 and six WorkingTime elements

  Scenario: S-1 The readable exception day counts as a day off
    When the person opens the file
    Then GRS imports the file
    And 2027-01-04 is a day off
    And 2027-01-01 is a day off
    And the Holiday Settings list both exception days

  Scenario: S-2 An unedited file is written back as read
    When the person opens the file
    And the person exports the document to MSPDI without editing the calendar
    Then the Exceptions element of the written file is the same text as the Exceptions element of the opened file

  Scenario: S-3 A holiday added in GRS stays after the written file is opened again
    When the person opens the file
    And the person adds 2027-01-05 as a day off in the Holiday Settings and applies the change
    And the person exports the document to MSPDI
    And the person opens the written file
    Then 2027-01-05 is a day off
    And 2027-01-01 and 2027-01-04 are days off
    And the Exception for 2027-01-01 still holds the six WorkingTime elements as read
    And the written file holds one Exceptions element with three Exception elements in date order

  Scenario Outline: S-4 A time the exchange schema allows but GRS cannot hold does not refuse the file
    Given an MSPDI XML whose calendar holds an Exception for 2027-01-01 with DayWorking 1 and a WorkingTime whose FromTime is "<time>"
    When the person opens the file
    Then GRS imports the file
    And 2027-01-01 is a working day counted with the ranges of S-580
    And exporting the document to MSPDI writes the FromTime "<time>" unchanged
    Examples:
      | time           |
      | 08:00:00+09:00 |
      | 08:00:00Z      |
      | 08:00:00.000   |

  Scenario: S-5 The person is told how many working exception days are counted with the default ranges
    Given an MSPDI XML whose calendar holds two Exceptions with DayWorking 1 and WorkingTimes GRS cannot hold
    And one Exception with DayWorking 0 and WorkingTimes GRS cannot hold
    When the person opens the file
    Then GRS tells the count 2 with the reason that OPQ-85 decides
    And GRS does not tell the reason RS-15

  Scenario: S-6 Working times set in GRS replace the carried working times
    Given an opened MSPDI file whose Exception for 2027-01-01 with DayWorking 0 carries six WorkingTime elements
    When the person switches 2027-01-01 to working in the Holiday Settings and applies the change
    And the person exports the document to MSPDI
    Then the Exception for 2027-01-01 holds exactly one WorkingTimes element, the ranges GRS wrote
    And opening the written file counts 2027-01-01 with the ranges GRS wrote

  Scenario: S-7 A child of Exceptions that is not an Exception does not hide the exception days
    Given an MSPDI XML whose Exceptions hold an Exception for 2027-01-04, an element named Note, and an Exception for 2027-01-01
    When the person opens the file
    Then 2027-01-01 and 2027-01-04 are days off
    And exporting the document to MSPDI writes the two Exception elements and then the Note element inside one Exceptions element

  Scenario: S-8 A Project 2003 row with six working times becomes an exception day
    Given an MSPDI XML whose calendar has no Exceptions element
    And whose WeekDays hold a WeekDay with DayType 0, DayWorking 0, a TimePeriod for 2027-01-01 and six WorkingTime elements
    When the person opens the file
    Then 2027-01-01 is a day off
    And exporting the document to MSPDI writes 2027-01-01 as an Exception that holds the six WorkingTime elements, and no WeekDay with DayType 0

  Scenario: S-9 A sibling exception day that breaks table T-220 now refuses the file
    Given an MSPDI XML whose Exceptions hold an Exception with six WorkingTime elements
    And an Exception whose FromDate is 1900-01-01
    When the person opens the file
    Then GRS does not import the file and tells the reason of IV-14
```

## 10. 検査（本 PR の頭）

要約の行は PR の本文に貼る。

- `bash .claude/skills/spec-graph-check/check.sh`: 前（`9508fd62`）の赤 `23 26b 37 58 66 71 85 97`、後 `23 26b 37 58 66 85 97`。前の 71 は、確かめの試験のファイルを木に置いたまま走らせたための赤で、ファイルを除いた後の走りでは緑だった。58 は `msedge` が無い環境の赤。`rows` 3800 → 3801（`OPQ-85`。`IMPS-` の行は `rows` に数えない）。
- ⚠️ 97 は前から赤で、本 PR で `below-unbuilt` が 402 → 403 になった。足した `IMPS-2117` をコードがまだ持たないためで、波 W1 が `// Spec: IMPS-2117` を書くと 402 に戻る。
- 1 回目の後の走りで 27（`tbl-row-id-prefixes.md` の行の数）と 83（`source-relations.json` の `OPQ` の数）が赤になり、2 つの生成器を走らせて緑に戻した。
- `npm run gen:check`: 通過（終わりの行 `OK     docs/development-records/test-inventory.md is current (1119 test files)`）。
- 試験と `npm run typecheck` は、本 PR が `src`・試験に触れないので走らせていない。

## 11. 台帳に写す文（Integrator へ）

| 台帳 | 写す文 |
|:---|:---|
| `defects.md`（新しい行。PR 212 の M-1、PR 213〜215 の確かめの M-1、`CR-920` の 11 節の候補を 1 つにまとめる） | MSPDI の読み手は、カレンダーの `Exceptions` の `Exception` の 1 つが `GRS` の持てない `WorkingTimes`（6 本以上、帯か小数秒の付いた時刻など）を持つと、`Exceptions` を丸ごと持ち回る。同じカレンダーの読める例外日も数えず、`GRS` で足した祝日は書き出して開き直すと消え、何も告げない。帯と小数秒の時刻はスキーマに合う。仕様は `CR-923` の `IMPS-2117`、コードは波 W1・W2 |
| `defects.md`（PR 212 の L-1） | 足した祝日が読めない `Exception` より前に書かれ、日付の順にならない —— `CR-923` の後は全部の `Exception` が例外日になり、`IMPS-2116` の並べ替えに入るので、波 W1 で閉じる |
| `defects.md`（新しい行の候補） | MSPDI の取り込みの知らせ（`MspdiNotice`。例 繰り返しの例外日 `IMPS-758`）は、行の無い理由の落ち先 `RS-15`「操作を終えられませんでした」で告げられ、取り込めたのに失敗と読める。本 CR の持ち物でない（12 節） |
| `pending-decisions.md` | `CR-923` の ③ の 1〜6 は席が決めた（覆してよい）。`OPQ-85` は BGQA107 の問 1 |
| 名簿（CR の一覧） | `CR-923` を open で足す。波 W1・W2 が当てる |
| `handoff.md` | W1 は PR 212・PR 215 の後。W2 は BGQA107 の答えと、Designer が表 T-233 の行と語を足した後 |

## 12. 本 CR の持ち物でない物

- 曜日の行（`DayType` `1`〜`7`）が持てない `WorkingTimes` を持つとき、`WeekDays` を丸ごと持ち回る件（`weekDaysOfCalendar` の 125 行）。曜日が 1 つも読めず `IV-17`（`RS-21`）で断ることがある。例外日でなく曜日の話なので、別の CR にする。
- `IMPS-758` の繰り返しの例外日の知らせが `RS-15` の語で出る件（11 節の候補）。
- 時刻の帯を落として読む道（③ の 4）。

## 13. 測った命令

```bash
git merge-base --is-ancestor 4465191f 9508fd62 && echo "215 contains 212"          # 真
bash .claude/skills/spec-graph-check/check.sh                                      # 前: red: 23 26b 37 58 66 71 85 97（71 は確かめの試験のファイルを置いたため）/ rows=3800 uids=238
npx vitest run tests/contract/zz-probe-gcohbn.test.ts --reporter=verbose --silent=false   # 2 節の表（commit していない。/mnt/project-files/b-cr923/repro/ に写した）
python .claude/skills/spec-graph-check/impact.py IMPS-2116 IMPS-759 T-606
python .claude/skills/spec-graph-check/induced.py IMPS-2116 IMPS-758 IMPS-759 FR-054 T-606 EX-4 EX-13 IV-24 S-582 S-580 WC-8 FR-076 RS-15
git grep -ohE 'CR-9[2-9][0-9]' $(git for-each-ref --format='%(refname)' refs/remotes/origin) -- change-request docs | sort | uniq -c   # CR-920・921・922 だけ
git grep -ohE '\b(IMPS-211[6-9]|IMPS-212[0-9]|RS-11[0-9]|OPQ-8[4-9])\b' $(git for-each-ref --format='%(refname)' refs/remotes/origin) | sort | uniq -c   # IMPS-2116・OPQ-84・RS-110 だけ
gh api "repos/GoodRelax/gr-scheduler/pulls?state=open&per_page=100" --jq '.[] | select((.body // "") | test("IMPS-2117|RS-111|OPQ-85|CR-923|BGQA107")) | .number'   # 0 件
```
