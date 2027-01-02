# CR-923 —— 時間帯を読めない例外日があっても、ほかの例外日と足した祝日を失わない（仕様）

> 状態: ⭐ **仕様（Designer の PR）を当てた。Reviewer の所見 17 件（`/mnt/project-files/b-pr216-review/pr216-reviewer-findings.md`、頭 `e56df935`）を 14 節のとおり、2 回目の所見 7 件（同じフォルダの `pr216-reviewer-findings-round2.md`、頭 `97f98ae2`）を 15 節、3 回目の所見 2 件（`pr216-reviewer-findings-round3.md`、頭 `127eac16`）を 16 節のとおり当てた。** 手で書く src と試験は 8 節の波 W1・W2 の Implementer が当てる。2026-12-26、Projects の Designer のスレッド。
> 枝: `claude/project-thread-gcohbn`。PR 215 の頭 `9508fd62` から切った。`git merge-base --is-ancestor 4465191f 9508fd62` が真なので、PR 212（`CR-920` の波 C7、頭 `4465191f`）と PR 200（`CR-920` の仕様、頭 `4fd7887c`）を含む。
> 材料: `/mnt/project-files/b-pr212-verify/pr212-verifier-findings.md` の M-1・L-1、`/mnt/project-files/b-pr213-215-verify/pr213-215-verifier-findings.md` の A 節の M-1、`CR-920` の 11 節の `defects.md` の候補（読めない `Exceptions` を告げない）。
> 新しい ID: 表 T-606 の `IMPS-2117`、表 T-233 の `RS-114`（BGQA107 の答えの後。`RS-111`〜`113` は別の PR が使うので、origin の全部の枝と開いている PR の本文で `RS-114` が 0 件であることを確かめた）、付録 A.3 の `OPQ-85`（BGQA107 の答えで閉じて行を除いた。番号は使い回さない）。当てる前に、origin の全部の枝（210 本）の木と、開いている PR の本文で、`CR-923`・`IMPS-2117`・`OPQ-85`・`BGQA107` が 0 件であることを確かめた（13 節の命令）。
> 残る問い: 0。BGQA107 の問 1 は a（17 節）。時刻の小数秒は 17 節の線で決めた（③ の 4）。

**触ってよいファイル（本 PR。ほかは読むだけ）**: 本 CR、`docs/spec/spec-ch4-11.md`、`docs/spec/A-appendix.md`、BGQA107 の答えを当てるときに足した `docs/spec/_source/notice-reasons.json`・`docs/spec/_source/state-machines.json`（22 節の L-9、`calendarDraft` の注だけ。生成物 `docs/spec/_assets/tbl-state-machines.md` と `source-relations.json` の数）・`docs/spec/_source/display-words.json`・`docs/spec/_source/glossary-tables.json` とその生成物（`docs/spec/_assets/tbl-notice-reasons.md`・`docs/spec/_assets/tbl-glossary.md`・`src/use-case/advance-screen-session/notice-values.ts` の生成の区・`src/adapter/screen-renderer/display-words.json`）と、生成物の `docs/development-records/test-inventory.md`（`npm run gen:tests`）と、行の数を数える試験 2 本（`tests/contract/t-233-reason-words-tell-the-row.contract.test.ts` の指紋の 1 行、`tests/contract/cr-712-the-display-manner-of-every-task-group.contract.test.ts` の数）、`docs/spec/spec-ch4-13.md`（`EX-4` の例外の文だけ。2 回目の所見の L-12 で足した）、生成物の `docs/spec/_assets/tbl-row-id-prefixes.md`（`row_id_prefixes_json_to_md.py`）と `docs/spec/_source/source-relations.json`（`npm run gen:relations`）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-11`（日程管理の基本の機能）・`GL-012` —— MS Project のファイルのカレンダーで、`GRS` で足した祝日が開き直すと消える不具合を止め、同じカレンダーの読める祝日を稼働日として数える誤りを止める。

### ② レビュー観点のどの条項を当て、何が出たか

規則 02 の 1 節（仕様が正）、規則 07 の文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）と R1 の観点「仕様の重複・競合の排除」、EARS。

- 文の決まり: `IMPS-2117` の文は、どれも主語 `GRS` と動詞を持つ。持てない `WorkingTimes` の定義は「`GRS` は、次の ①〜④ のどれかに当たる `WorkingTimes` を … とすること」の 1 文に分け、4 つの形を ①〜④ に並べた（Reviewer の L-1）。
- R1 の重複・競合の排除: 持てない時間帯の扱いの持ち主は `IMPS-2117` の 1 つにした。`IMPS-2116` は `0` の行について `IMPS-2117` を指すだけにした。数え方は `AT-159` と `IMPS-759` を、時刻の帯は `IMPS-764` と `JDG-3261` を、当てた 1 組は `IMPS-731` を指すだけで、どの行の文も写していない。`IMPS-731` の文は変えていない。
- OKPN・OMPV（07 の NDD の節）: 本 PR はデータ要素（`erd.json`・`settings.json` ほか）に触れていない。持ち回りの置き場は例外日の `grs.passthrough`（今ある鍵）で、`GRS JSON` のキーと値を 1 つも足していない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **直し方は 4 節の案 A（例外日を 1 つずつ読み、持てない `WorkingTimes` だけをその例外日の持ち回りにする）とした。** 足した祝日も、元のファイルの時間帯も、例外日の並びも失わない。新しい外の名前（`GRS JSON` のキー、画面の語）が要らないのは案 A だけである。
2. ⭐ **持ち回る `WorkingTimes` を持つ稼働の例外日は、時間帯の無い稼働の例外日として数える。** `AT-159` が「workingTimes の無い稼働する例外は 08:00-12:00 と 13:00-17:00 を使う」と既に決めており、`IMPS-2117` はそれを指すだけである。
3. ⭐ **告げるのは、置き換えの後のプロジェクトカレンダーの、繰り返しの無い稼働の例外日だけ。要素（`Exception` か例外日として読んだ `0` の行）1 つを 1 行とし、行に始まりの日と名前（空なら始まりの日だけ）を並べる。** 休みの日・繰り返しの例外日・ほかのカレンダーは `S-580` で数えることが無い。要素ごとの始まりの日と名前なら、利用者が元のファイルで直す所を探せる（Reviewer の M-3・M-4・N-2）。並べ方は、名前を持つ理由 `RS-50`・`RS-73` の今の決まり（`U-62` の理由の語の下に名前を並べる。上限を置かず残らず並べる。`IMPS-937` は件数だけで済ませることを禁じる）に合わせた —— 今の知らせの決まりに、名前を何件まで出すかの上限は無い。告げるのは置き換え（`OP-3`）の後だけで、合流では告げない（3 回目の N-4。合流の後のプロジェクトカレンダーは文書のカレンダーのままで、読んだファイルの例外日は数えに使われない。同じ内容のカレンダーに `MG-5` でまとまるときは、前のインポートで告げてある）。前回予定として重ねるときと `GRS JSON` を開くときも告げない（`IMPS-2109` が重ねるときに告げないのと同じ筋）。
4. ✅ **時刻の帯は、`JDG-3261`（問いは時刻の欄も含む）と `IMPS-764` のとおり落として読み、ファイルの時間帯で数える。** 落とす帯の形も `IMPS-764` と同じ（`Z` か、`-14:00`〜`+14:00` の `±hh:mm`）にし、外れる帯（例 `+15:00`）は ④ の持てない時刻とした（2 回目の L-11）。 席の新しい決めではなく、決まった裁定を時刻の欄に当てた（Reviewer の H-2、BOSS-Coordinator の指示）。⭐ **時刻の小数秒（17 節）**: スキーマに合うファイルを時刻の小数秒で断らない。数字が 0 だけの小数秒（`.000`）は値が変わらないので落として読み、書き出しでも書かない（`EX-4` の例外）。0 でない小数秒は ④ の持てない時刻として持ち回り、プロジェクトカレンダーの稼働の例外日なら `RS-114` で並べる。断らないと約束するのは例外日の時刻だけで、曜日の行の 0 でない小数秒は 11 節の `defects.md` の候補の道（`WeekDays` を丸ごと持ち回り `IV-17` で断りうる）に残る（P216-M1 の案 a）。BGQA103 の問 1 の答え（a2）は、BOSS-Coordinator の読みでは `GRS JSON` を開くときの日付と日時の決まりで、`WorkingTime` の時刻の欄には当たらない。`JDG-3261` の「時刻は `HH:MM:SS`」は文書が持つ時刻の形で、0 の小数秒を落とした値も、持ち回る字も、この形を破らない。
5. ⭐ **`Exceptions` の中の `Exception` でない子は、持ち回って `Exception` の後に書く。** 置いた位置を覚える鍵が無いので、何も直さないファイルでも子の位置が変わる。スキーマに合わないファイルだけで起きる（3 節の表の 7）。
6. ⭐ **`0` の行（Project 2003 の形）で、持てない `WorkingTimes` を持つ行も、日付が 2 つあれば例外日として読む**（`IMPS-2116` の文を改めた）。今は数えずに持ち回るが、`GRS` が `Exceptions` を書くと交換相手は `0` の行を読まなくなり（`IMPS-2116` の RATIONALE、MPXJ の読み手）、その休みが MS Project の側で消える。
7. ⭐ **持ち回る `WorkingTimes` を持つ例外日は、`IMPS-731` の「自分の時間帯を持つ例外日」とし、当てた 1 組を受けない**（Reviewer の H-1・M-1）。名前の直し・日付の直し・稼働から休みへの切り替えの後も、持ち回りは同じ例外日に付いて残り、ファイルの時間帯のまま書き戻す。利用者が後から決めた値（名前・日付・休み）はそのまま文書に入る。⭐ **休みから稼働へ切り替えたときは、持ち回りを文書から捨てる**（2 回目の N-1 の案 a）。休みの日の持ち回りは数えに使われていなかった値で、残すと画面の「稼働」・`GRS` の数え（`S-580`）・書き出す時間帯（元の時間帯）が 3 つともずれ、利用者は画面で気付けない。捨てると 3 つが `S-580` にそろい、新しい画面の語も要らない。休みの例外日はインポートの知らせに出ない（③ の 3）ので、この日だけは知らせでも見えなかった。稼働の例外日の名前と日付を直すだけなら、インポートの知らせで告げてあるので持ち回りを残す。切り替えは、休日設定の下書きが行ごとに覚えた、下書きを開いた時の `AT-81` で見分ける（PR 218 の確かめの M-1 で、3 回目の L-14 の「同じ位置と同じ持ち回り」から改めた。21 節）。`CM-39` が例外日に列の時間帯を書いたとき（今は `Agent API` の `replaceCalendarRules` の `exceptions[].workingTimes` だけが書く。休日設定の例外日の一覧 `WC-4` は例外日ごとの時間帯の欄を持たない）は、後から決めた時間帯が勝ち、持ち回りを文書から捨てる。⇒ `IMPS-731` の文は変えない。
8. ⭐ **持てない時刻の形を広げた**（Reviewer の L-6）: `FromTime` と `ToTime` の片方を持たない `WorkingTime`（スキーマに合う。今のコードは `IV-24` で文書ごと断る —— `working-calendar.ts` の `spansOfTimes` が片方だけの時間帯を落とし、`workingTimesBreach` が数の違いを破れと見る）と、前後に空白を持つ時刻（`xsd:time` は空白を畳むので合う。今の読み手は字を整えない）も、持ち回る。
9. ⭐ **前に開けたファイルが開かなくなることがある**（Reviewer の L-7）。今まで丸ごと持ち回って確かめなかった兄弟の例外日を読むので、その例外日が 表 T-220 の行（例 範囲の外の日付 `IV-14`、時間帯の重なり `IV-24`）を破ると開かない。読める例外日だけのカレンダーでは今も同じに断るので、筋は今の決まりと同じである（9 節の S-12）。

## 1. 版

| 何 | 今 | 後 | 理由 |
|:---|:---|:---|:---|
| GRS JSON | 1.1.0 | 変えない | キーと値を変えない。持ち回りは例外日の `grs.passthrough`（今ある鍵）に入る |
| Agent API | 2.0.0 | 変えない | 名と形を変えない |
| `grsApp` の BuiltAt | — | Integrator が上げる（波 W1 の後） | MSPDI の読み書きの動きが変わる。本 PR は仕様だけ |

⚠️ **書き出しの字が変わるファイル**: 時刻に帯の付いた MSPDI は、波 W1 の後、帯を落として読み、帯を書かずに書き出す（`IMPS-764` の日時と同じ、表 T-033 の `EX-4` の例外）。

⚠️ **開いたときの数えが変わるファイル**: 持てない子を持つ `Exception` があるカレンダーでは、今まで数えなかった同じカレンダーの読める例外日を、波 W1 の後は数える。休みの日が増え、タスクの所要（`IMPS-760`）が変わりうる。正しい数えに戻る変化である。
⚠️ **新しく断りうるファイル**: 今まで丸ごと持ち回って確かめなかった例外日を読むので、その例外日が 表 T-220 の行を破る（例 日付が範囲の外 `IV-14`、時間帯の重なり `IV-24`）と、波 W1 の後は開かない。測っていない（9 節の S-12 で試験にする。③ の 9）。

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
| 5 | `FromTime`・`ToTime` が帯つき（`08:00:00+09:00`・`08:00:00Z`） | **合う** | 同じ | 帯を落として読み、ファイルの時間帯で数える（`JDG-3261`・`IMPS-764`）。エクスポートは帯を書かない | 試験で測った |
| 6 | `FromTime`・`ToTime` が小数秒つき（`08:00:00.000`） | **合う** | 同じ | BGQA103 の問 1 の答えに従う。答えまでは 1 と同じ（持ち回る） | 試験で測った |
| 6b | `WorkingTime` が `FromTime` と `ToTime` の片方だけ | **合う**（どちらも任意） | `Exceptions` は読むが、`IV-24` で文書ごと断る | 例外日を読み、`WorkingTimes` を持ち回る | コードを読んだ（`spansOfTimes`・`workingTimesBreach`） |
| 6c | 時刻の前後に空白（` 08:00:00 `） | **合う**（`xsd:time` は空白を畳む） | `Exceptions` を丸ごと持ち回る | 例外日を読み、`WorkingTimes` を持ち回る | コードを読んだ（`readColumns` は字を整えない） |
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
| （断る） | 読めない `Exception` を持つファイルを開かない | — | — | — | — | 3 節の 6b・6c のスキーマに合うファイルを断るので外した |

A を採った理由: 3 つの「失わない」を全部満たし、数えの誤りも直り、外に出る名前が知らせの語だけで済む。持ち回りの置き場（例外日の `grs.passthrough`）は、読めない葉を列に入れず持ち回る今の決まり（`EX-4`、`readColumns` の注）と同じ形である。

## 5. 決めた形（`IMPS-2117`、`IMPS-2116` の 3 か所）

本文は `spec-ch4-11.md` の 表 T-606。要点:

1. `Exceptions` の `Exception` を 1 つずつ読む。1 つに持てない子があっても、ほかの `Exception` を例外日として読む。
2. MSPDI の `WorkingTime`（曜日と例外日）の時刻の帯（`IMPS-764` と同じ形）は落として読み、エクスポートで書かない（`IMPS-764`・`JDG-3261`、表 T-033 の `EX-4` の例外の文にも足した）。
3. 持てない `WorkingTimes` の定義 ①〜④（`S-582` 本を超える・`WorkingTime` でない子・`FromTime`/`ToTime` のほかの子か片方だけ・帯を落としても `HH:MM:SS` でない時刻）。小数秒は BGQA103 の問 1 の答えに従って改める。
4. 持てない `WorkingTimes` を持つ `Exception` は、ほかの子を列に読み、`WorkingTimes` を列（`AT-159`）に入れず、その例外日の持ち回りにする。
5. 数え方: `AT-81` のとおり休みか稼働。稼働なら時間帯の無い稼働の例外日（`AT-159`・`S-580`）。`IV-24` を破らない。
6. 持ち回りを持つ例外日は `IMPS-731` の「自分の時間帯を持つ例外日」で、当てた 1 組を受けない。名前・日付の直しと稼働から休みへの切り替えの後も持ち回りは残る。休みから稼働へ切り替えたら持ち回りを捨てる。
7. `CM-39` が例外日に列の時間帯を書いたら、持ち回りを文書から捨てる。列の時間帯を持つ例外日では、持ち回りを書かない。
8. 持ち回りは同じ `Exception` の中の決まった位置（`EX-10`）に書く。
9. `Exceptions` の中の `Exception` でない子は、持ち回って `Exception` の後に読んだ順で書く。
10. 置き換えで MSPDI を文書にしたとき、プロジェクトカレンダーの繰り返しの無い稼働の例外日のうち持ち回りを持つ物を、要素ごとに始まりの日と名前の 1 行で、`U-62` の理由の語の下に始まりの日の順に残らず並べる（`RS-50`・`RS-73` と同じ。未決: `OPQ-85`）。合流・重ねるとき・`GRS JSON` を開くときは告げない。
11. `IMPS-2116`: 持てない `WorkingTimes` を持つ `0` の行も、日付が 2 つあれば例外日として読む。書かない古い写しの条件から「持てる `WorkingTimes`」を外した。

`IMPS-2116` の「`Exceptions` が `Exception` を 1 つ以上持つとき（`GRS` がその `Exception` を読めるかを問わない）、`0` の行を写しとする」は変えていない。

利用者の操作ごとの持ち回りの行方:

| 操作 | 持ち回る `WorkingTimes` | 次に開いたとき |
|:---|:---|:---|
| 何も直さない | ファイルのまま書く | 同じ（稼働なら `S-580` で数え、例外日を告げる） |
| 名前を直す・日付を直す・稼働から休みへ切り替える | 同じ例外日に付いて残り、ファイルのまま書く。当てた 1 組は入らない（`IMPS-731`） | 直した後の名前・日付・休みか稼働で数える（稼働なら例外日を告げる） |
| 休みから稼働へ切り替える | 文書から捨てる。時間帯の無い稼働の例外日として書く | `S-580` で数える（交換相手も `AT-159` と同じ 8:00〜12:00・13:00〜17:00 で数える）。持ち回りが無いので告げない |
| 稼働日の時間帯の組を変えて当てる | 同じ（例外日は組を受けない） | 同じ |
| `Agent API` の `replaceCalendarRules` で例外日に時間帯を渡す | 文書から捨てる。渡した時間帯を書く | 渡した時間帯で数える |
| 例外日を消す | 例外日と一緒に消える | — |
| 「元に戻す」 | 前の文書へ戻り、持ち回りも戻る（`IMPS-724`） | — |
| `GRS JSON` に保存して開き直す | 例外日の `grs.passthrough` に残る | 例外日を告げない（`GRS JSON` を開くとき） |

## 6. PR 215・PR 212 との継ぎ目

- 本枝は PR 215 の頭にある。PR 215 は `writtenChildren`（`mspdi-child-placement.ts:205`〜`218`）で、`GRS` が書く**葉**と同じ名の持ち回りの葉を書かない形にした。持ち回りの `WorkingTimes` は葉でない（PR 215 の所見 215-L1 の形）。本 CR は、`CM-39` が列の時間帯を書いたときに持ち回りを文書から捨て（5 の 7）、2 つが並んだ文書でも持ち回りを書かないと決めたので、波 W1 は `edit-calendar.ts` で捨て、`writtenException` で列の時間帯があれば持ち回りを書かない。`isReplaced` は広げない。⚠️ PR 215 が取り込みの前に変わったら、波 W1 はその頭で確かめ直す。
- PR 212 の試験 `cr-920-c7-the-exception-days-written-as-weekday-day-type-0.contract.test.ts` のうち 2 つは、本 CR で期待が変わる（8 節）。PR 212 が develop に入る前に波 W1 を出すなら、PR 212 の頭から切る。

## 7. 影響（`impact.py` と `induced.py`。本枝の木）

- `impact.py T-606`: 表 T-606 を指す要求 3 件（`FR-054`・`FR-057`・`FR-023`）、2 次 41 件。`IMPS-` の行は `impact.py` が行 ID として数えない（「どの表にも無い行」と出る）。
- `induced.py IMPS-2116 IMPS-758 IMPS-759 FR-054 T-606 EX-4 EX-13 IV-24 S-582 S-580 WC-8 FR-076 RS-15`: 種 10 / 13（`IMPS-` の 3 つは対象外）、種の間の辺 14、循環 2（`IV-24 ↔ S-582`、`FR-054 ↔ S-580 ↔ WC-8`）。どちらも値の行が持ち主の要求を指す決まりの形で、本 PR は 5 つのどれも書き換えていない（指すだけ）。
- 読んで確かめた隣: `AT-159`（時間帯の無い稼働の例外の数え方。本 CR はこれに従う）、`WC-4`（例外日の一覧は例外日ごとの時間帯の欄を持たない —— 利用者は持ち回りの時間帯を画面で直せない。知らせの次の一手は「元のファイルで直す」になる）、`MR-3`（同じ名の葉の最初を採る）、`EX-10`（子の順）。

## 8. 波（Implementer が直せる形）

| 波 | 中身 | 触るファイル | 順 | 目安 |
|:---|:---|:---|:---|:---|
| W1 | 読む: `exceptionsOfCalendar` が `null` を返さず、`exceptionOf` が持てない `WorkingTimes` を consumed に入れずに例外日を返す（`rowWithTimes` の `passthroughOf` が `WorkingTimes` を例外日の持ち回りに入れる）。`workingTimesOf` は帯を落として時刻を読み（曜日と例外日の両方）、①〜④ を持てない形とする（片方だけの `WorkingTime` も）。`Exception` でない子は `Exceptions` の持ち回りに残す。`exceptionOfWeekDay` も同じ形で、日付が 2 つあれば例外日を返す。直す: `edit-calendar.ts` の `withWorkingTimes` の `added` が、持ち回りを持つ例外日を「自分の時間帯を持つ例外日」として除く。休みから稼働へ切り替えた行は、休日設定の下書き（`calendar-draft.ts`）が行ごとに下書きを開いた時の `isWorking` を覚え、当てるときに覚えた値が偽で今が真の行から `grs.passthrough` の `WorkingTimes` を落として `CM-39` に渡す。`edit-calendar.ts` の `stampedExceptions` は位置と持ち回りで切り替えを見分けない（PR 218 の `withCarriedWorkingTimesSettled` の切り替えの判定を外し、列の時間帯があるときに捨てる判定だけを残す）。`CM-39` が例外日に列の時間帯を書いたら、その例外日の `grs.passthrough` から `WorkingTimes` を捨てる。休日設定の下書き（`calendar-draft.ts`）が切り替え・名前・日付の直しで例外日の `grs` を落とさないことを試験で確かめる。書く: `writtenException` が持ち回る `WorkingTimes` を書き、列の時間帯があるときは書かない。帯を落とした時刻は帯なしで書く。`writtenCalendar` の `joinedRows` は今のまま。試験: 9 節の S-1〜S-12（S-6b〜S-6e・S-7b を含む）を契約の試験 1 本に（S-5・S-5b は波 W2）。PR 212 の試験の 2 つを改める —— `IMPS-2116: a row with six working times counts no day off and is written back as read`（`it.each` の 4 行目。後は休みに数え、`Exception` として書く）、`IMPS-2116: Exceptions GRS cannot read still make the DayType 0 rows copies, and both are written back once`（`exceptions` が `undefined` でなくなる。写しの扱いと書き出しの字は変わらない）。小数秒は BGQA103 の問 1 の答えまで ④ のまま | `src/adapter/document-codec/mspdi-calendars.ts`、`src/use-case/edit-document/edit-calendar.ts`、試験 | PR 212・PR 215 の後 | 4 時間 |
| W2 | 知らせ: `RS-114`（行と語は本 PR で足した）を、インポートの数え（`DecodedIntake`）と `tellDecodedIntake` に足す。並べるのは、置き換えの後のプロジェクトカレンダーの例外日の始まりの日と名前（要素ごとに 1 行）で、合流では並べない。`U-62` の理由の語の下に置く（`RS-50` の `droppedTaskNames` と同じ運び方）。⚠️ 表 T-290 の `fileFlow/documentOpenLanded` の運ぶ値（`carries`）と `hasAnythingToReport` の条件は、`docs/spec/_source/state-machines.json` から `src` の型が生成されるので、波 W2 の PR で一緒に足す（本 PR で足すと、運ばないコードが型検査で落ちる）。`state-machines.json` の差分は Designer か Reviewer が確かめる | `src/adapter/document-codec/mspdi-codec.ts`（`MspdiDecoding` の数）、`src/framework/single-html-shell/document-intake.ts`・`document-file-flow.ts`、試験 | BGQA107 の答えと、Designer が行と語を足した後 | 1 時間 |

## 9. 場面（Gherkin。波の試験と Verifier が照らす場面）

```gherkin
Feature: GRS reads every exception day of a calendar in which one exception day holds working times GRS cannot hold

  Background:
    Given an MSPDI XML whose project calendar works Monday to Friday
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

  Scenario: S-6 Switching a day off to working drops the carried working times
    When the person opens the file
    And the person switches 2027-01-01 to working in the Holiday Settings and applies the change
    Then 2027-01-01 is a working day counted with the ranges of S-580
    And the exception day of 2027-01-01 no longer carries the six WorkingTime elements in the document
    And exporting the document to MSPDI writes the Exception for 2027-01-01 with DayWorking 1 and no WorkingTimes element
    And opening the written file counts 2027-01-01 with the ranges of S-580 and shows no exception day in the Import Report

  Scenario: S-6b A working exception day that moves into the place of a deleted day off keeps the carried working times
    Given the Exceptions also hold, after the two Exceptions, an Exception for 2027-01-11 with DayWorking 1 and six WorkingTime elements
    And the document holds the exception days in date order
    When the person opens the file
    And the person deletes the exception day of 2027-01-04 in the Holiday Settings and applies the change
    Then the exception day of 2027-01-11 still carries the six WorkingTime elements in the document
    And exporting the document to MSPDI writes the Exception for 2027-01-11 with DayWorking 1 and the six WorkingTime elements as read

  Scenario: S-6c Deleting a day off does not drop the carried working times of a working day that carries the same text
    Given the Exceptions also hold, after the two Exceptions, an Exception for 2027-01-02 with DayWorking 1 and the same six WorkingTime elements as 2027-01-01
    And the document holds the exception days in date order, so that 2027-01-02 directly follows 2027-01-01
    When the person opens the file
    And the person deletes the exception day of 2027-01-01 in the Holiday Settings and applies the change
    Then the exception day of 2027-01-02 still carries the six WorkingTime elements in the document
    And exporting the document to MSPDI writes the Exception for 2027-01-02 with DayWorking 1 and the six WorkingTime elements as read

  Scenario: S-6d A day off switched to working in the same apply as a rename and a move still drops the carried working times
    When the person opens the file
    And in one apply of the Holiday Settings the person switches 2027-01-01 to working, renames the exception day to "Shift" and moves the exception day to 2027-01-08
    Then the exception day of 2027-01-08 named "Shift" is a working day counted with the ranges of S-580
    And the exception day of 2027-01-08 no longer carries the six WorkingTime elements in the document

  Scenario: S-6e A day off switched to working and back before the apply keeps the carried working times
    When the person opens the file
    And in one draft of the Holiday Settings the person switches 2027-01-01 to working, switches 2027-01-01 back to a day off and applies the change
    Then 2027-01-01 is a day off
    And the exception day of 2027-01-01 still carries the six WorkingTime elements in the document

  Scenario: S-7 A new working-time set applied with a renamed and moved working exception day does not reach the carried day
    Given the Exceptions also hold, after the two Exceptions, an Exception for 2027-01-11 with DayWorking 1 and six WorkingTime elements
    When the person opens the file
    And in one apply of the Holiday Settings the person changes the working-time set to 09:00-12:00 and 13:00-18:00, renames the exception day of 2027-01-11 to "Shift" and moves the exception day to 2027-01-12
    Then the exception day of 2027-01-12 named "Shift" is a working day counted with the ranges of S-580
    And the exception day of 2027-01-12 holds no working-time ranges as columns
    And exporting the document to MSPDI writes the Exception for 2027-01-12 with DayWorking 1 and the six WorkingTime elements as read

  Scenario: S-7b Switching a working exception day to a day off keeps the carried working times
    Given the Exceptions also hold, after the two Exceptions, an Exception for 2027-01-11 with DayWorking 1 and six WorkingTime elements
    When the person opens the file
    And the person switches 2027-01-11 to a day off in the Holiday Settings and applies the change
    Then 2027-01-11 is a day off
    And exporting the document to MSPDI writes the Exception for 2027-01-11 with DayWorking 0 and the six WorkingTime elements as read

  Scenario: S-8 Working times set through the Agent API replace the carried working times
    When the person opens the file
    And an AI sends replaceCalendarRules whose exception day for 2027-01-01 is working and holds the range 09:00-12:00
    Then the exception day of 2027-01-01 no longer carries the six WorkingTime elements in the document
    And exporting the document to MSPDI writes the Exception for 2027-01-01 with exactly one WorkingTimes element holding 09:00:00-12:00:00
    And opening the written file counts 2027-01-01 from 09:00 to 12:00

Feature: GRS reads working times written in forms GRS did not read before

  Scenario Outline: S-4 A time with a zone is read without the zone
    Given an MSPDI XML whose project calendar holds an Exception for 2027-01-01 with DayWorking 1 and a WorkingTime from "<from>" to "<to>"
    When the person opens the file
    Then GRS imports the file
    And 2027-01-01 is counted from 09:00 to 12:00
    And exporting the document to MSPDI writes the FromTime 09:00:00 and the ToTime 12:00:00 without the zone
    Examples:
      | from           | to             |
      | 09:00:00+09:00 | 12:00:00+09:00 |
      | 09:00:00Z      | 12:00:00Z      |
      | 09:00:00.000   | 12:00:00.000   |

  Scenario Outline: S-4b A time GRS cannot hold is carried and the day counts with the ranges of S-580
    Given an MSPDI XML whose project calendar holds an Exception for 2027-01-01 with DayWorking 1 and the WorkingTimes <inside>
    When the person opens the file
    Then GRS imports the file
    And 2027-01-01 is a working day counted with the ranges of S-580
    And exporting the document to MSPDI writes the WorkingTimes of 2027-01-01 unchanged
    And the Import Report lists 2027-01-01 under the words of RS-114
    Examples:
      | inside                                                    |
      | holding a WorkingTime whose FromTime is " 09:00:00 "      |
      | holding a WorkingTime with a FromTime and no ToTime       |
      | holding a WorkingTime whose FromTime is "09:00:00.500"    |

  Scenario: S-5 The person is shown each exception day element counted with the ranges of S-580
    Given an MSPDI XML whose project calendar holds an Exception for 2027-01-11 with no Name, DayWorking 1 and WorkingTimes GRS cannot hold
    And an Exception named "Inventory" from 2027-01-04 to 2027-01-08 with DayWorking 1 and WorkingTimes GRS cannot hold
    And one Exception of the project calendar with DayWorking 0 and WorkingTimes GRS cannot hold
    And one repeating Exception of the project calendar with DayWorking 1 and WorkingTimes GRS cannot hold
    And a resource calendar with one Exception with DayWorking 1 and WorkingTimes GRS cannot hold
    When the person opens the file and chooses to replace the document
    Then the Import Report shows, under the words of RS-114, exactly two lines in this order
      | line                  |
      | 2027/01/04 Inventory  |
      | 2027/01/11            |
    And the carried exception days raise no notice with the reason RS-15
    And the notice of the repeating Exception under IMPS-758 is still told
    And opening the same file to overlay it as the previous plan shows no exception day

  Scenario: S-5b A merge shows no exception day
    Given a document whose project calendar already carries the working times of a working exception day for 2027-01-11 from an earlier import
    And an MSPDI XML whose project calendar holds an Exception for 2027-02-01 with DayWorking 1 and WorkingTimes GRS cannot hold
    When the person opens the file and chooses to merge it into the document
    Then the Import Report shows no line under the words of RS-114

  Scenario: S-9 A child of Exceptions that is not an Exception does not hide the exception days
    Given an MSPDI XML whose Exceptions hold an Exception for 2027-01-04, an element named Note, and an Exception for 2027-01-01
    When the person opens the file
    Then 2027-01-01 and 2027-01-04 are days off
    And exporting the document to MSPDI writes the two Exception elements and then the Note element inside one Exceptions element

  Scenario: S-10 A Project 2003 row with six working times becomes an exception day
    Given an MSPDI XML whose calendar has no Exceptions element
    And whose WeekDays hold a WeekDay with DayType 0, DayWorking 0, a TimePeriod for 2027-01-01 and six WorkingTime elements
    When the person opens the file
    Then 2027-01-01 is a day off
    And exporting the document to MSPDI writes 2027-01-01 as an Exception that holds the six WorkingTime elements, and no WeekDay with DayType 0

  Scenario: S-11 A carried exception day survives a save to GRS JSON
    Given an opened MSPDI file whose Exception for 2027-01-01 carries six WorkingTime elements
    When the person saves the document as GRS JSON and opens the GRS JSON
    Then GRS shows no exception day in an Import Report
    And exporting the document to MSPDI writes the Exception for 2027-01-01 with the six WorkingTime elements as read

  Scenario: S-12 A sibling exception day that breaks table T-220 now refuses the file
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
- Reviewer の所見を当てた後（14 節）: `check.sh` は `FAILURES ABOVE -- red: 23 26b 37 58 66 85 97`、`rows=3801  uids=238`、`FAIL     below-unbuilt: 403 > 391 held`（前と同じ）。途中の走りで 46（①〜④ の文の終わりに改行が無い）と 5-10（仕様の文に `JDG-3261` の ID を書いた —— 仕様は裁定の ID を引かず「利用者の判断」と書く）が赤になり、直して緑に戻した。`npm run gen:check` は通過。
- Reviewer の 2 回目の所見を当てた後（15 節）: `check.sh` は `FAILURES ABOVE -- red: 23 26b 37 58 66 85 97`、`rows=3801  uids=238`、`FAIL     below-unbuilt: 403 > 391 held`（前と同じ）。途中の走りで 46（RATIONALE の 1 行に 2 文を書いた）が赤になり、行を分けて緑に戻した。`npm run gen:check` は通過（終わりの行 `OK     docs/development-records/test-inventory.md is current (1119 test files)`）。`python3 tools/gqa_id_check.py` は BGQA107 で `1 file(s), 0 finding(s)`。
- 2 回目の `induced.py`（`IMPS-2117 EX-4 U-62 RS-50 RS-73 IMPS-937 AT-78 AT-79 AT-81 WC-4 WC-9 IMPS-730 IMPS-731 CM-39 S-580 FR-054 FR-057 FR-341 OPQ-85`）: 種 15 / 19、辺 36、循環 3（`AT-79 ↔ WC-4`、`RS-50 ↔ RS-73 ↔ U-62`、`CM-39・EX-4・FR-054・FR-057・OPQ-85・S-580`）。最初の 2 つは本 PR が書き換えていない。3 つ目のうち本 PR が書いたのは `EX-4` と `OPQ-85` で、同じ回に `IMPS-2117` と一緒に書いた。
- Reviewer の 3 回目の所見を当てた後（16 節）: 下の 16 節の終わりに要約の行を書いた。
- 試験と `npm run typecheck` は、本 PR が `src`・試験に触れないので走らせていない。

## 11. 台帳に写す文（Integrator へ）

| 台帳 | 写す文 |
|:---|:---|
| `defects.md`（新しい行。PR 212 の M-1、PR 213〜215 の確かめの M-1、`CR-920` の 11 節の候補を 1 つにまとめる） | MSPDI の読み手は、カレンダーの `Exceptions` の `Exception` の 1 つが `GRS` の持てない `WorkingTimes`（6 本以上、帯か小数秒の付いた時刻など）を持つと、`Exceptions` を丸ごと持ち回る。同じカレンダーの読める例外日も数えず、`GRS` で足した祝日は書き出して開き直すと消え、何も告げない。帯と小数秒の時刻はスキーマに合う。仕様は `CR-923` の `IMPS-2117`、コードは波 W1・W2 |
| `defects.md`（PR 212 の L-1） | 足した祝日が読めない `Exception` より前に書かれ、日付の順にならない —— `CR-923` の後は全部の `Exception` が例外日になり、`IMPS-2116` の並べ替えに入るので、波 W1 で閉じる |
| `defects.md`（新しい行の候補） | MSPDI の取り込みの知らせ（`MspdiNotice`。例 繰り返しの例外日 `IMPS-758`）は、行の無い理由の落ち先 `RS-15`「操作を終えられませんでした」で告げられ、取り込めたのに失敗と読める。本 CR の持ち物でない（12 節） |
| `defects.md`（新しい行の候補。Reviewer の L-7） | MSPDI の曜日の行（`DayType` `1`〜`7`）が `GRS` の持てない `WorkingTimes`（小数秒の付いた時刻、片方だけの時間帯など）を持つと、`WeekDays` を丸ごと持ち回り、曜日が 1 つも読めずに `IV-17` でスキーマに合うファイルを断ることがある。時刻の帯は `CR-923` の波 W1 で落として読むので、帯だけのファイルは開くようになる。残りは `CR-923` の 12 節が別の CR に回した。時刻の 0 でない小数秒（例 `08:00:00.500`）を曜日の行に持つファイルも、同じ道で断りうる（`IMPS-2117` が断らないと約束するのは例外日の時刻だけ） |
| `defects.md`（新しい行の候補。Reviewer の 2 回目の写す文） | `edit-calendar.ts` の `withWorkingTimes` は、値の変わった稼働の例外日で時間帯の無い物を「面で足した」と見て、当てた 1 組を書く。`IMPS-731` は面で足した例外日だけに書くと言うので、インポートした稼働の例外日の名前や日付を、組を変える当てと同じ当てで直すと、仕様に無い時間帯が入る。`CR-923` は持ち回りを持つ日だけを `IMPS-731` の「自分の時間帯を持つ例外日」と名指した。持ち回りを持たない日のずれは残る |
| `pending-decisions.md` | `CR-923` の ③ の 1〜3・5〜9 は席が決めた（覆してよい）。③ の 4 の帯は `JDG-3261` の当て、時刻の小数秒は BOSS-Coordinator の線（17 節。例外日の時刻だけ）。`OPQ-85` は BGQA107 の問 1 の a で閉じた |
| `rulings.md` | BGQA107 の問 1 の答え「a」—— 時間帯を読めなかった稼働の例外日を、表 T-233 の `RS-114`（`NT-5`、`U-62` に並べる）で、例外日ごとの始まりの日と名前の 1 行ずつで告げる。語は BGQA107 の表 B のとおり |
| 名簿（CR の一覧） | `CR-923` を open で足す。波 W1・W2 が当てる |
| `handoff.md` | W1 は PR 212・PR 215 の後。W2 は BGQA107 の答えと、Designer が表 T-233 の行と語を足した後 |

## 12. 本 CR の持ち物でない物

- 曜日の行（`DayType` `1`〜`7`）が持てない `WorkingTimes` を持つとき、`WeekDays` を丸ごと持ち回る件（`weekDaysOfCalendar` の 125 行）。曜日が 1 つも読めず `IV-17`（`RS-21`）で断ることがある。例外日でなく曜日の話なので、別の CR にする。
- `IMPS-758` の繰り返しの例外日の知らせが `RS-15` の語で出る件（11 節の候補）。
- `Project` の `DefaultStartTime`・`DefaultFinishTime`（`JDG-3261` の時刻の欄のうち `WorkingTime` でない 2 つ）の帯。
- 小数秒の付いた時刻の扱いを決めること（BGQA103 の問 1 の答えに従う。③ の 4）。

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

## 14. Reviewer の所見への答え（PR 216、頭 `e56df935`）

| # | 所見 | 答え | 当てた所 |
|:---|:---|:---|:---|
| H-1 | `S-6` が `IMPS-731` と食い違う | 直した。`IMPS-731` は変えず、持ち回りを持つ例外日を「自分の時間帯を持つ例外日」とした。休日設定で切り替えるだけでは列の時間帯は入らず、持ち回りをそのまま書く（`S-6`）。列の時間帯を本当に書く道は `Agent API` の `replaceCalendarRules` で、そのときは持ち回りを捨てる（`S-8`） | `IMPS-2117` の 7・8 文目、③ の 7、5 節の表、9 節の `S-6`・`S-8` |
| H-2 | 帯と小数秒の時刻を持ち回る決めが `JDG-3261`・`IMPS-764`・`IMPS-2110` と合わない | 直した。帯は `JDG-3261`（時刻の欄も問うた）と `IMPS-764` のとおり落として読み、ファイルの時間帯で数える。小数秒は BGQA103 の問 1 の答えに従うと書いて分けた。「正しいファイルを断らない」の理由は RATIONALE と BGQA107 から外した。既にある裁定で言い切れたので、BGQA107 の問 2 は足していない | `IMPS-2117` の 2 文目と ⚠️ の文、RATIONALE、③ の 4、3 節の 5・6、`S-4`・`S-4b` |
| M-1 | 面の 1 組を受けるかと、列の時間帯が入った後の持ち回りの行方 | 直した。受けない（値を失わない側）。列の時間帯を書いたら文書から捨て、2 つ並んだ文書でも持ち回りを書かない | `IMPS-2117` の 7〜9 文目、③ の 7、5 節の表、`S-7`・`S-8` |
| M-2 | Background が後の場面と食い違う | 直した。Feature を 2 つに分け、Background は 2027-01-01 と 2027-01-04 を使う場面（`S-1`〜`S-3`・`S-6`〜`S-8`）だけに効く | 9 節 |
| M-3 | 告げる範囲（カレンダー・繰り返し・合流と重ね） | 直した。プロジェクトカレンダーの繰り返しの無い稼働の例外日だけ。置き換えと合流の後に告げ、重ねるときと `GRS JSON` を開くときは告げない | `IMPS-2117` の終わりの 3 文、③ の 3、`S-5`・`S-11` |
| M-4 | 件数の単位 | 直した。要素（`Exception` か例外日として読んだ `0` の行）の数。日の数で数えない。語も「件」にした | `IMPS-2117` の件数の文、RATIONALE、BGQA107 の表 B |
| M-5 | 次の一手が「MS Project で直す」 | 直した。「元のファイルで時間帯を直してから、もう一度インポートしてください」（`IV-24` の次の一手に合わせた） | BGQA107 の表 B |
| M-6 | 「既定の時間帯」が画面の「稼働日の時間帯」と取り違えられる | 直した。語に `S-580` の時間帯そのものを差し込む（`{defaultWorkingTimes}`、例「8:00〜12:00 と 13:00〜17:00」）。場面にも、休日設定の「稼働日の時間帯」とは別の物だと書いた | BGQA107 の場面・表 B |
| L-1 | 定義の文に主語が無く読みにくい | 直した。主語 `GRS` の 1 文にし、①〜④ に並べた | `IMPS-2117` の 3 文目、② |
| L-2 | BGQA107 の代名詞 4 つ | 直した | BGQA107 |
| L-3 | 「主語（GRS）」と書くが日本語に主語が無い | 直した。日本語は今の画面の語にならって主語を書かない、と書いた | BGQA107 の語の決め方 |
| L-4 | PR の番号が無い | 直した。PR 216 を書いた | BGQA107 の頭 |
| L-5 | 表 B が問 1 の回答欄の後 | 直した。表 B を問 1 の選択肢の前へ移した | BGQA107 |
| L-6 | 空白の時刻と片方だけの `WorkingTime` | 直した。どちらも持てない形（④・③）とし、持ち回る。片方だけの形は今 `IV-24` で文書ごと断っている | `IMPS-2117` の 3 文目、③ の 8、3 節の 6b・6c、`S-4b` |
| L-7 | 新しく開かなくなるファイルと、曜日の行の台帳の行 | 直した。③ の 9 に書き、11 節に `defects.md` の候補を足した | ③ の 9、11 節 |
| L-8 | `IV-24` の「0 本（稼働でない日）」 | 直した。列の時間帯を 0 本持つ稼働の例外日は `AT-159` が補うので `IV-24` を破らない、と `IMPS-2117` に書いた。`IV-24` の文は変えていない | `IMPS-2117` の 5 文目 |
| L-9 | c の理由が言い過ぎ | 直した。「既定の時間帯で黙って数える点が残る」に改めた | BGQA107 の推奨の理由 |

## 15. Reviewer の 2 回目の所見への答え（PR 216、頭 `97f98ae2`）

| # | 所見 | 答え | 当てた所 |
|:---|:---|:---|:---|
| N-1 | 休みの例外日を稼働へ切り替えると、画面・数え・書き出しの 3 つがずれる | 案 a を採った。休みから稼働へ切り替えたら（`CM-39` が `AT-81` を偽から真にしたら）持ち回りを捨てる。書き出しは時間帯の無い稼働の例外日になり、`GRS` も交換相手も `S-580`（`AT-159`）で数える。名前と日付の直しと、稼働から休みへの切り替えでは残す。選び方と理由を BGQA107 の決まったことの表に 2 行で載せた | `IMPS-2117` の 7・8 文目、RATIONALE、③ の 7、5 節の 6 と表、8 節の W1、9 節の `S-6`、BGQA107 |
| N-2 | 件数だけでは直す場所を探せない | 直した。告げる例外日を要素ごとに 1 行とし、始まりの日と名前（空なら始まりの日だけ）を並べる。多いときの出し方は、名前を持つ理由 `RS-50`・`RS-73` の今の決まり（`U-62` の理由の語の下に並べる。上限は無く、`IMPS-937` が件数だけで済ませることを禁じる）に合わせ、上限を置かず残らず並べる。知らせの欄（`NT-9` で 1 行）には名前が入らないので、`OPQ-85` の推奨の表示の仕方を「出す」から「`U-62` に並べる」へ改めた | `IMPS-2117` の告げる文 3 つ、RATIONALE、`OPQ-85`、③ の 3、5 節の 10、8 節の W2、9 節の `S-5`、BGQA107 の場面・表 B・選択肢 |
| N-3 | `S-7` が守らせたい決まりを試さない | 直した。`S-7` は Background に無い元から稼働の例外日（2027-01-11、`DayWorking` 1 と 6 本）で、組を変える当てと同じ当てで名前と日付を直しても、列の時間帯が入らず持ち回りが残ることを試す。稼働から休みへの切り替えで残ることは `S-7b` で、休みから稼働で捨てることは `S-6` で試す | 9 節の `S-6`・`S-7`・`S-7b` |
| L-10 | 合流の後の件数の数える相手 | 直した。置き換えでも合流でも、読んだファイルのプロジェクトカレンダー（読んだファイルに `IMPS-762` を当てて決まる `Calendar`）の例外日だけを告げる。文書が前から持つ例外日は告げない | `IMPS-2117` の告げる文、RATIONALE、③ の 3、9 節の `S-5b` |
| L-11 | 帯の形の範囲 | 直した。「`IMPS-764` と同じ形の帯（`Z`、または `-14:00`〜`+14:00` の `±hh:mm`）」と書き、外れる帯で終わる字を ④ に入れた | `IMPS-2117` の 2 文目と ④、③ の 4、BGQA107 の決まったこと |
| L-12 | `EX-4` が時刻の帯を例外に挙げていない | 直した。`EX-4` の例外を「帯で終わる日時と時刻」とし、時刻は `IMPS-2117` を指した。触ってよいファイルに `spec-ch4-13.md` を足した | `spec-ch4-13.md` の `EX-4`、本 CR の頭 |
| L-13 | BGQA107 の代名詞 | 直した。「8:00〜12:00 と 13:00〜17:00 は GRS が決めた既定の値で」と名を書いた | BGQA107 の場面 |
| 台帳の候補 | `withWorkingTimes` の `added` のずれ | 11 節に `defects.md` の候補として足した（Reviewer の文のまま） | 11 節 |

## 16. Reviewer の 3 回目の所見への答え（PR 216、頭 `127eac16`）

| # | 所見 | 答え | 当てた所 |
|:---|:---|:---|:---|
| N-4 | 合流で読んだファイルの例外日を告げると「`S-580` の時間帯で数えます」が偽になる | 直した。告げるのは置き換え（`OP-3`）の後のプロジェクトカレンダーだけにし、合流では告げない。合流の後のプロジェクトカレンダーは文書のカレンダーのままで、読んだファイルの例外日は数えに使われない（`IMPS-763` のとおり `GRS` はプロジェクトカレンダーだけで数える）。同じ内容のカレンダーに `MG-5` でまとまるときは前のインポートで告げてある。2 回目の L-10 の直しを取り消した | `IMPS-2117` の告げる文と終わりの文、RATIONALE、③ の 3、5 節の 10、8 節の W2、9 節の `S-5b` |
| L-14 | 休みから稼働への切り替えの「同じ例外日」の見分け方 | 直した。受け取った行の `AT-81` が真で、`AT-71` の並びで同じ位置にあり同じ持ち回る `WorkingTimes` を持つ元の行の `AT-81` が偽のとき、と書いた。同じ位置で比べるのは `IMPS-910` と同じ。持ち回りが同じことも求めるので、行を消して位置がずれても別の日の持ち回りを捨てない（`S-6b`） | `IMPS-2117` の切り替えの文、RATIONALE、③ の 7、8 節の W1、9 節の `S-6b` |

- ⚠️ 合流の後のプロジェクトカレンダーが文書のカレンダーのままであることは、コード（`import-document.ts` の `mergedProject`。`calendarUid` は `PROFILE_COLUMNS` に無い）で確かめた。仕様は `MG-4` が問うプロジェクトの基本情報に `Project.calendarUid` を入れていないだけで、合流が `calendarUid` を保つと言い切る行は無い。言い切る行が要るなら、別の CR にする。
- ⚠️ BGQA107 v3 はオーナーに出してあるので、本 PR では差し替えない。「決まったこと」の「知らせに並べる例外日」の行の「合流でも、読んだファイルの例外日だけを並べる」は、答えが出た後の版で「合流では並べない（合流の後は読んだファイルの例外日を数えに使わないため）」に直す（Designer の決めた事の欄で、問 1 の答えには響かない）。
- 検査（16 節を当てた後）: `check.sh` は `FAILURES ABOVE -- red: 23 26b 37 58 66 85 97`、`rows=3801  uids=238`、`FAIL     below-unbuilt: 403 > 391 held`（前と同じ）。途中で 46（括弧の中の文の終わり）が赤になり、1 文にまとめて緑に戻した。`npm run gen:check` は `OK     docs/development-records/test-inventory.md is current (1119 test files)`。

## 17. BGQA107 の答えと、時刻の小数秒の決め（頭 `b9c170f9` の後）

- BGQA107 の問 1 の答えは **a**（ほかの欄は空）。表 T-233 に `RS-114`（作法 `NT-5`、表示の仕方 `report` = `U-62` に並べる、出典 `IMPS-2117`）を足し、語は BGQA107 の表 B のまま辞書に足した。`U-62` の用語の行に「例外日を並べる理由（`RS-114`）」を足した。`IMPS-2117` の「未決: OPQ-85」を `RS-114` に替え、付録の `OPQ-85` の行を除いた。
- 時刻の小数秒は、BOSS-Coordinator の線で決めた: ① スキーマに合うファイルを時刻の小数秒で断らない、② 数字が 0 だけの小数秒は落として読む（値が変わらない）、③ 0 でない小数秒は ④ の持てない時刻として持ち回り、`RS-114` で並べる。`IMPS-2117` の ⚠️ の文を外し、② と ① の文を足した。② は書き出しの字を変えるので、表 T-033 の `EX-4` の例外に足した。
- 今ある裁定と合うか: `JDG-3261` は `GRS JSON` の日時（帯・小数秒を断る）と時刻の形（`HH:MM:SS`）を決め、MSPDI の帯を落とす。文書が持つ時刻は ② の後も `HH:MM:SS` で、③ の字は持ち回りにあり時刻の列に入らないので、ぶつからない。日時の小数秒で断る `IMPS-2110` は日時の欄の行で、時刻の欄に当てないと `IMPS-2117` に書いた。BGQA103 の問 1 の答え（a2）は、BOSS-Coordinator の読みでは `GRS JSON` を開くときの日付と日時の決まりで、時刻の欄を決めていない。
- BGQA107 の紙: 答えの後の版で「合流でも…並べる」の一節を直す（16 節）。紙はオーナーの PC にあり、本スレッドは差し替えていない。
- 検査（本節を当てた後）: 下の 18 節。

## 18. 検査（17 節を当てた後）

- `bash .claude/skills/spec-graph-check/check.sh`: `FAILURES ABOVE -- red: 23 26b 37 58 66 85 97`、`rows=3801  uids=238`（`RS-114` を足し `OPQ-85` を除いたので数は同じ）、`FAIL     below-unbuilt: 403 > 391 held`（前と同じ）。途中の走りで 71（試験の目録が古い）が赤になり、`npm run gen:tests` で `docs/development-records/test-inventory.md`（生成物）を作り直して緑に戻した。
- `npm run gen:check`: `OK     docs/development-records/test-inventory.md is current (1119 test files)`。`npm run gen` は `gen:components` の `draw.py` が無くて止まるので、後ろの生成器を 1 つずつ走らせ、`gen:relations` も走らせた（`gen:relations:check` は OK）。
- `npm run typecheck`: 92 件の誤りで、土台 `9508fd62`（job 160646267969）の 92 件と並べて一致。`npm run build`: 通過（`dist/index.html` の変更は戻した。`dist` は Integrator の持ち物）。
- `npm test`: `Test Files  14 failed | 851 passed (865)`、`Tests  51 failed | 65474 passed`。うち 13 ファイル 48 件は本 PR の前の頭 `b9c170f9` の木でも同じに赤（同じ 13 ファイルを走らせて `Tests  48 failed | 900 passed`）。残りの 1 ファイル 3 件（`cr-712-the-display-manner-of-every-task-group`、理由の行の数）は、`RS-114` を足した数に直して緑（`Tests  16 passed (16)`）。`t-233-reason-words-tell-the-row` は場面と語を読み合わせて指紋を 1 行足し、緑（`Tests  103 passed (103)`）。

## 19. Reviewer の所見への答え（BGQA の答えの確かめ、頭 `d4593e1f`）

| # | 答え | 当てた所 |
|:---|:---|:---|
| P216-M1 | 案 a。「時刻の小数秒で正しいファイルを断らない」を例外日の `WorkingTime` に限った。曜日の行の 0 でない小数秒は、11 節の `defects.md` の候補の行（曜日の行の持てない `WorkingTimes`）に足した | `IMPS-2117`、③ の 4、11 節 |
| P216-L1 | 直した | 8 節の W1 |
| P216-L2 | `S-4b` に「インポート結果の `RS-114` の語の下に 2027-01-01 が並ぶ」を足した | 9 節の `S-4b` |
| P216-L3 | 直さない。知らせるのはプロジェクトカレンダーの稼働の例外日だけで、Reviewer の読みのとおり | — |

- MSPDI の日時の小数秒（`.000` は落とす、0 でない物は断って `RS-112`）は `CR-920` の持ち物で、本 CR は触れない。
- 検査（19 節を当てた後）: `check.sh` は `FAILURES ABOVE -- red: 23 26b 37 58 66 85 97`、`FAIL     below-unbuilt: 403 > 391 held`（前と同じ）。`npm run gen:check` は `OK     docs/development-records/test-inventory.md is current (1119 test files)`。`src`・試験に触れていないので試験は走らせていない。

## 20. Implementer の問いへの答え（PR 218、土台 `c7cd430c`）

- `S-5` の行の日付を、休日設定の例外日の一覧（`WC-4`）と同じ形 `2027/01/04` にした。
- `S-5` の「`RS-15` を告げない」を「持ち回る例外日のために `RS-15` を増やさない」にした。繰り返しの例外日の知らせ（`IMPS-758`）は今のまま残る（11 節と 12 節の候補のとおり、その語が `RS-15` で出る件は本 CR の持ち物でない）。
- `{defaultWorkingTimes}` の書く形を `IMPS-2117` に書いた: `S-580` の時間帯を `H:MM` で、日本語「8:00〜12:00 と 13:00〜17:00」、英語「8:00–12:00 and 13:00–17:00」（BGQA107 の表 B の画面の例と同じ）。
- 検査（20 節を当てた後）: `check.sh` は `FAILURES ABOVE -- red: 23 26b 37 58 66 85 97`、`FAIL     below-unbuilt: 403 > 391 held`（前と同じ）。`npm run gen:check` は `OK     docs/development-records/test-inventory.md is current (1119 test files)`。

## 21. PR 218 の確かめの所見への答え（`/mnt/project-files/b-pr218-verify/pr218-verifier-findings.md`、仕様の頭 `f0f0f53d`）

| # | 答え | 当てた所 |
|:---|:---|:---|
| M-1 | 直した。切り替えの見分け方を比べて、下書きが行を覚える形にした（下の表）。`CM-39` は位置や値の比べで持ち回りを捨てない | `IMPS-2117` の切り替えの 4 文、RATIONALE、③ の 7、8 節の W1、9 節の `S-6c`・`S-6d`・`S-6e` |
| L-1 | 直した。曜日の `WorkingTime` が片方の時刻を持たないときは、本行の前と同じに `IV-24` で断る、と書いた | `IMPS-2117` の ③ の後の文、RATIONALE |
| L-2 | 決めない（β の後の台帳。11 節の候補に既にある） | — |
| L-3 | Implementer に、効いていない条件を消すか、効く場面の試験を足すよう頼んだ（コードの所見） | — |

切り替えの見分け方の比べ:

| 案 | 消す・足す・並べ替え | 名前や日付を同じ当てで直す | 外に出る名 | 判定 |
|:---|:---|:---|:---|:---|
| 位置と持ち回り（今まで） | 外れる（M-1: 同じ字の持ち回りの 2 行で前を消すと、繰り上がった行を切り替えと見る） | 合う | 無し | 採らない |
| 日付と名前の一致 | 合う | 外れる（直した行を見落とす） | 無し | 採らない |
| **下書きの行が開いた時の `AT-81` を覚える（採った）** | 合う（覚えた値は行に付いて動く） | 合う | 無し（下書きの中の値で、文書にも `GRS JSON` にも出ない） | 採る |
| 持ち回りに読んだ時の `DayWorking` を書き添える | 合う | 合う | `grs.passthrough` に新しい鍵が要る（`GRS JSON` に出る外の名） | 採らない（外の名にオーナーの裁定が要る） |

- 残ること（PR 218 の 2 回目の確かめの M-2。どちらも β の後に直す物として台帳に載せる）:
  - (a) `Agent API` の `replaceCalendarRules` は下書きを通らないので、`AI` が持ち回りを含めて行を返し、持ち回りを持つ休みの例外日を列の時間帯を渡さずに稼働へ切り替えると、持ち回りは残る（`IMPS-2117` に書いた）。`GRS` は `S-580` で数え、書き出しはファイルの時間帯を書くので、数えと書き出しが食い違い、`RS-114` も出ない。
  - (b) `Agent API` の読み出しは既定で持ち回りを省く（`includesPassthrough` を真にしたときだけ持ち回りを含める）。`AI` が省かれた行のまま `replaceCalendarRules` で例外日の行を返すと、触れていない行も含めて、例外日の持ち回る `WorkingTimes` が消える。`RS-114` の次の一手「直さずに MSPDI へ書き出すと、元の時間帯をそのまま書きます」が、`AI` の当ての後には当たらない。
- 検査（21 節を当てた後）: `check.sh` は `FAILURES ABOVE -- red: 23 26b 37 58 66 85 97`、`FAIL     below-unbuilt: 403 > 391 held`（前と同じ）。途中で 46 が赤になり、RATIONALE の行を分けて緑に戻した。`npm run gen:check` は `OK     docs/development-records/test-inventory.md is current (1119 test files)`。

## 22. PR 218 の 2 回目の確かめの所見への答え（仕様の頭 `1e5c1b82`。字だけを直し、意味は変えていない）

| # | 答え | 当てた所 |
|:---|:---|:---|
| L-8 | 曜日の片方だけの時刻を `IV-24` で断る文を、③ と ④ の間から、④ の後の「例外日の時刻の小数秒で断らない（曜日の扱いは本行が決めない）」の文の隣へ動かした。文の字は 1 字も変えていない | `IMPS-2117` |
| L-9 | 表 T-280 の `calendarDraftStateMachine` の `drafted` が運ぶ `calendarDraft` の注に、「例外日の行ごとの、下書きを開いた時の `AT-81`」を足した。`IMPS-2117` の文と同じ中身で、新しい決まりではない。`calendarDraft` の名と `rows` は変えていない | `docs/spec/_source/state-machines.json`、生成物の `docs/spec/_assets/tbl-state-machines.md` |
| M-2 | (b) を 21 節の残りに (a) と並べて書いた。仕様の要求は変えていない | 21 節 |
- 検査（22 節を当てた後）: `check.sh` は `FAILURES ABOVE -- red: 23 26b 37 58 66 85 97`、`FAIL     below-unbuilt: 403 > 391 held`（前と同じ）。途中の走りで 83（`source-relations.json` の参照の数。注に `FR-054`・`IMPS-2117` を書いたので 2 つの数が 1 ずつ増えた）が赤になり、`npm run gen:relations` で作り直して緑に戻した。`npm run gen:check` は `OK     docs/development-records/test-inventory.md is current (1119 test files)`、`machines:types:check` は OK（`src` の型は変わらない）。
