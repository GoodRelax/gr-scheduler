# CR-943 —— スロープを夜も休日も含めた分で持ち、開始と終了の行を分ける（`GRS JSON` 2.0.0）

> 状態: ⭐ **仕様とコードを、同じ PR の別のコミットで当てた。** 1 本目が仕様、2 本目が確かめの指摘（12 節）を入れた仕様、3 本目がコードと試験である。  
> ⛔ **仕様とコードは同じ束で develop へ入れる。** 仕様のコミットだけの木は、型検査が赤になる。  
> —— 2026-12-28、Projects の Designer のスレッド「スロープを分で指定できるようにする」。  
> 枝: `claude/project-thread-t78nds`。`origin/integ/batch-10` の頭 `0e043c7a` から切った。  
> 当てる裁定: JDG-4929（BGQA128 の問 4、「分にしよう」。スキーマと API の文言の確かめ、日付だけの表示と時刻の表示の見方、開始と終了の行を分けることも同じ答え）。本 CR の範囲だけで、`JDG-23`（スロープは日で持つ）と `JDG-3807`（キーの名）に代わる。  
> ほかに当てる裁定: JDG-4931（開始と終了で行を分ける）、JDG-4935（欄 1 つ、`1d 3h 30m` の形）、JDG-4936（スロープの `1d` は 24 時間）、JDG-4937（日付だけの表示の端数）、JDG-4938（キーの名）。  
> 欄の見せ方はオーナーが 2026-12-28 に賛成した（「スロープの指定方法は賛成。欄を分けて、開始と終了で行を分けよう」）。  
> 材料: `/mnt/project-files/b-slope-minutes/estimate-and-design.md`（見積りと設計の案）、`/mnt/project-files/b-slope-minutes/shots/`（絵）。  
> 新しい ID: `CR-943`、`IMPS-2118`〜`IMPS-2122`、`TX-13`、`PR-57`、`RS-116`、`SCN-190`〜`SCN-200`。`CR-943` は、2026-12-28 に、木（`git grep -c "CR-943" origin/integ/batch-10 origin/develop`）と PR（`gh api -X GET search/issues -f q='repo:goodrelax/gr-scheduler is:pr CR-943'`）のどちらでも 0 件だった。  
> 外に出る文の前後: `docs/review/cr-943-wording-table.md`（英語と日本語）。  
> 残る問い: 0。1d を 1440 分と数えること（BGQA130 の問 1 の b）、日付だけの表示の見せ方（同じ GQA の問 3 の a）、綴り（BGQA129 の問 3）、キーの名は、オーナーが答えた。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-004`（構造化データとして出し入れし、情報を落とさない）—— 時刻を持つ日程で、数時間の曖昧さを値として書ける。AI も人も、日付と同じ細かさで書く。
- `GL-008`（描いた形を直接掴んで動かす）—— 時刻を表示して日付の端を 15 分の単位で引けるのに、スロープの端だけが 1 日ずつしか動かない食い違いが無くなる。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・食い違い）、**R2** の **OKPN**・**OMPV**（`AT-40`・`AT-41`）、**R3**（一意に読める）、規則 02 の 1 節（`impact.py`・`induced.py`）、規則 10（版）、`docs/development-rules/user-wording.md`。

出たこと（R3、一意に読める）:

- 前のスキーマの説明は「calendar days」とだけ書き、1 日が何分か、`Project.minutesPerDay` を使うか、`0` と「キーが無い」の違い、描く形を言わなかった。スキーマだけを読む AI は、稼働日の分（480）で書いてよいとも読めた。説明に 1440・夜と週末と休日・`minutesPerDay` を使わないこと・足した上限と例（3420）・`0` と無いことの違い・描く形・時刻を隠しても値が変わらないことを書いた。
- 日・時間・分の 3 つの欄は、オーナーの答え（BGQA129 の問 3「スロープを  1d 3h 30m 方式にする」）でやめた。行の欄は 1 つで、実績の長さの欄と同じ綴りで見せて読む（`IMPS-2119`）。
- 時刻を隠すと 1 日 12 時間が「1 日」と読めるので、端数があるときだけ `1d 12h` と見せ、日の倍数は整数の日で見せる（`IMPS-2120`、オーナーの答え、BGQA130 の問 3 の a）。

出たこと（R1b、食い違い）:

- 上限（`FD-6`・`IV-12`）は日付の差で数え、同じ日に始まり終わるタスクは `0` だけを持てた。分では、開始から終了までの夜も休日も含めた分で数えるので、同じ日のタスクも持てる。前の文書の値は、この数え方で足りなくなることがある（例: 08:00 に始まり 3 日後の 07:00 に終わるタスクで、日付の差は 3 日、夜も休日も含めた分は 4260 分 ＝ 2 日 23 時間）。変換で短くして注を出す（`IMPS-2121`、変換の仕様の `JCR-33`）。
- MSPDI の枠の見出し（`Alias`）は、値の単位を言う唯一の印である。古い見出し `startSlopeCalendarDays` の値は日なので、分として読むと 1440 分の 1 になる。古い見出しの枠は、値を 1440 倍して読む（`EX-6`、12 節の 7）。

出たこと（OKPN・OMPV）: `AT-40`・`AT-41` は、名（ElapsedMinutes）と値（夜も休日も含めた分の整数）が 1 つに決まる。`0`（平らな端）と `null`（既定の端）は前と同じ 2 つの意味で、説明に書いた。反する値は無い。

出たこと（規則 07 の文の決まり）: 足した英文は代名詞を使わない。足した日本語の文は主語と動詞を持つ。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **キーの名は `startSlopeElapsedMinutes`・`finishSlopeElapsedMinutes`。** オーナーが選んだ（JDG-4938、2026-12-28、「a だな。 そもそもClockが何のことかぴんと来なかったが、」）。MSPDI の `ed`（elapsed days）と同じ語で、夜も休日も含むと名で分かる。`GRS JSON` のほかの `…Minutes` は稼働の分である。
2. ⭐ **1 日は 1440 分で、夜も休日も含めて数える。** オーナーが答えた（JDG-4936、BGQA130 の問 1 の b）。実績期間の `1d` は 1 稼働日で長さが違うので、違いをツールチップ（`slopeDayHint`）と、スキーマ・Agent API の説明に書く。
3. ⭐ **`GRS JSON` は `2.0.0`、`Agent API` は `4.0.0` で、古い相手は断る（`refuse`）。** キーの名と値の単位が変わり、前の読み手が読めない。`1.x` の文書は変換のページで直す。
4. ⭐ **1440 分は、時刻を表示しても隠しても、日の列 1 つの幅で描く**（`IMPS-2118`）。
5. ⭐ **時刻を隠していて端数のある長さは、`1d 12h` と見せる**（`IMPS-2120`）。オーナーが答えた（BGQA130 の問 3 の a）。
6. ⭐ **つかんで引いたとき、上限で止まった値は寄せ直さない**（`IMPS-1586`）。寄せ直すと、期間いっぱいに届かないか、上限を超える。
7. ⭐ **綴りの字は、英語も日本語も `d`・`h`・`m`。** 実績の長さの欄（`TX-10`）と同じ字である（BGQA129 の問 3）。
8. ⭐ **変換で入らないスロープは、開始を先に残し、終了を短くする**（矩形を描くときの `FD-6` と同じ順）。
9. ⭐ **変換のページは最新の版だけへ変換する。** `1.0.0` へ変換しても、今の `GRS` は開けない。

---

## 1. 対応（仕様の文）

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | スロープの長さの決まりを分に替え、単位と描く幅・欄と確定・時刻を隠したときの長さの 3 行を足した。形の式と上限を分に替えた | `FR-075`、表 T-456 の `IMPS-1903`・`IMPS-1905`・`IMPS-1907`・`IMPS-1908`・⭐`IMPS-2118`〜`IMPS-2120`・⭐`IMPS-2122`、表 T-012a の `FD-4`〜`FD-6` | `docs/spec/spec-ch4-01.md` |
| 2 | 数の欄が 1 つの列に 3 つある例を替えた | `PR-35` を引く文、`IMPS-13`・`IMPS-14` の注 | `docs/spec/spec-ch4-03.md` |
| 3 | 掴み点の値・上限で止める・書かない条件を、寄せの単位（表 T-378）と分に替えた | `HB-4`、表 T-437 の `IMPS-1585`・`IMPS-1586`・`IMPS-1588`、`IMPS-2007` | `docs/spec/spec-ch4-08.md` |
| 4 | 引いたときの効果 | 表 T-270 の `PE-11`、`IMPS-1723`・`IMPS-1724` | `docs/spec/spec-ch4-09.md` |
| 5 | 時刻を表示する間の見せ方に、スロープの行を足した | 表 T-375 の ⭐`TX-13`、`WH-8` | `docs/spec/spec-ch4-11.md` |
| 6 | MSPDI の枠に分を書き、古い見出しの枠の値を 1440 倍して読む | 表 T-033 の `EX-6`・`EX-8`・`EX-16` | `docs/spec/spec-ch4-13.md` |
| 7 | 無い終了のときの読み | `RC-7` | `docs/spec/spec-ch4-17.md` |
| 8 | 入力欄・画面の状態の文 4 か所 | — | `docs/spec/spec-ch5-01.md` |
| 9 | 不変条件 2 つを分に替え、日から分への換算を足した | 表 T-220 の `IV-11`・`IV-12`、表 T-738 の ⭐`IMPS-2121` | `docs/spec/spec-ch6-7.md` |
| 10 | 場面を 11 足した | ⭐`SCN-190`〜`SCN-200` | `docs/spec/08-10-test.md` |
| 11 | 列の名と説明 | `AT-40`・`AT-41` | `docs/spec/_source/erd.json` |
| 12 | 変更の台帳に 2 行（`converted`）、`Agent API` の版に 1 行 | `2.0.0`、`4.0.0` | `grs-json-changes.json`・`agent-api-revisions.json`・`agent-api-members.json` |
| 13 | プロパティの行を 2 つに分けた | `PR-14`（開始）・⭐`PR-57`（終了） | `property-items.json`・`display-words.json` |
| 14 | コマンドのポインタと説明、知らせ、用語集、プロンプト、MSPDI の枠 | `CM-105`・`RS-86`・`P-21` ほか | `docs/spec/_source/` |
| 15 | 案内のページのプロンプトの写しと雛形 | — | `docs/guides/schedule-to-grs-json/` |
| 16 | 変換の仕様に版 `2.0.0` と段 `JCS-3` を足した | `JCV-4`・`JCS-3`・`JCR-32`〜`JCR-34` | `tools/grs-json-converter/spec/`・`README.md`・`MAPPING.md` |

生成物は `npm run gen` の各段が刷った。⚠️ `gen:components` と `gen:relations` は `draw.py` がこの席に無いので図の段で止まった（CR-940 と同じ）。`startup` は、雛形がまだ前のキーを持つので止まった（5 節の C-13）。

### 1.1 数の見込み

| 数 | 前 | 後 |
| --- | --- | --- |
| 仕様の表・要求（uid）・図 | — | 変わらない |
| 仕様の表の行 | — | 7 行増える（`IMPS-2118`〜`IMPS-2122`・`TX-13`・`PR-57`） |
| 場面 | — | 11 増える |
| 知らせの行 | — | 1 行増える（`RS-116`） |
| 設定値 | — | 変わらない |

---

## 2. 影響（`impact.py`・`induced.py`、2026-12-28）

- `FD-5`・`FD-6` は `FR-075`・`FR-016` から、`IV-12` は `FR-075`・`FR-016`・`FR-103` と 6.2 節と付録 A.3 から、`PR-14` は `FR-075`・`FR-006`・`FR-158` と `SCN-190` から、`EX-6` は `FR-057` と 5.3 節・6.2 節から指される。どれも行を指すか、本 CR で分に直した文である。
- 付録 A.3 の `OPQ-5`（引いている間に書き込みを断ったとき何を描くか）は `FD-6`・`IV-12` を行で指すだけで、単位を書かない。
- `induced.py` の輪は 1 つ（`FD-5`・`FD-6`・`FR-075`・`IV-12`・`PR-14`・`PR-57`・`RC-7`・`TX-13`）。8 つを 1 度に書いた。
- `FR-075` は塊「設定値の相互依存」に触れる（掴み点の寸法 `S-43`・`S-44`）。寸法は変えない。

---

## 3. 変えない範囲

- スロープを描く形（矩形と矢羽根だけ）、掴み点の置き場・色・寸法・掴みの優先。
- `null` と `0` の区別、既定値 `null`。
- 実績バー・基準（`BaselineTask`）・概要タスクの形。どれもスロープを持たない。
- 稼働時間の数え方と、期間・ラグの単位（稼働の分）。
- 探す語と列のフィルターの言葉（オーナーが同じ日に書いた別の件）。

---

## 4. 名の対応

| 前 | 後 | 種類 |
| --- | --- | --- |
| `Task.grs.startSlopeCalendarDays` | `startSlopeElapsedMinutes` | `GRS JSON`・`Agent API`・MSPDI の `Alias` |
| `Task.grs.finishSlopeCalendarDays` | `finishSlopeElapsedMinutes` | 同じ |
| 開始/終了のスロープ（日）・Start/Finish Slope (Days) | 開始スロープ・Start Slope と 終了スロープ・Finish Slope | 画面の行の名 |
| `taskStartFinishSlopeDaysField` | `taskStartSlopeField`・`taskFinishSlopeField` | 用語集のキー |

---

## 5. Implementer が直す所

型検査の赤 64 件（`npm run typecheck`）が、前のキーを使う所を指す。試験で前のキーか `PR-14` を使うファイルは 9 節の命令で引く。

| # | 何をする所 | 場所（`0e043c7a` の行） | 直すこと |
| --- | --- | --- | --- |
| C-1 | スロープを描く | `schedule-layout.ts:369`〜`392`（`slopeRoomOf`・`clampedSlope`・`placedSlopeOf`） | 1440 分 ＝ 日の列 1 つの幅（`IMPS-2118`）。形の下限（`FD-6a`・`FD-6b`）はそのまま |
| C-2 | 掴み点を離す | `item-grab.ts:825`（`slopeEndWrite`）・`:845`（`clampedSlopeDays`） | 端からの分を表 T-378 の単位へ寄せ、`0` と上限の間に止める。止まった値は寄せ直さない。押した位置と離した位置が同じなら書かない（端数を消さない、`IMPS-1588`） |
| C-3 | 上限と断り | `task-appearance.ts:20`〜`44`（`slopeSpanOf`・`slopeRefusals`） | `start` の瞬間から `finish` の瞬間までの夜も休日も含めた分で数える。断りの文は言葉の表の 45・46 行 |
| C-4 | 不変条件 | `schedule-invariants.ts:695`〜`722` | 同じ。文は言葉の表の 47・48 行 |
| C-5 | 欄の確定 | `field-commit.ts:319`〜`375` | 実績の長さの欄の読み手（`typedLengthOf`）で欄の字を読む（`IMPS-2119`）。空は `null`、読めない字と負の長さは書かない、変わらなければ書かない |
| C-6 | 欄の並びと単位 | `properties-panel.ts:226`・`:1059`、`color-fields.ts:199`（`UNIT_PART_OF_COLUMN`）・`:210`（`withFieldWords`）、`task-fields.ts` | `PR-14` と `PR-57` の 2 行。行ごとに文字の欄 1 つ（`IMPS-2119`・`IMPS-2120`）。綴りは `lengthTextOf`（`TX-10`）。時刻を隠していて日の倍数なら、整数と単位の語 `daysUnit` |
| C-7 | MSPDI | `mspdi-slope-frames.ts`・`mspdi-tasks.ts`・`mspdi-codec.ts` | 枠に分を書く。古い見出しの枠は 1440 倍して読み、見出しを新しい名に替える。期間より長ければ短くし、`RS-116` を告げる（`EX-6`） |
| C-8 | 編集のコマンド | `edit-document.ts` | 新しいポインタ |
| C-9 | 変換の段 | `tools/grs-json-converter/semver-1-to-2.mjs`（新しい）、`grs-json-versions.mjs`・`grs-json-versions.json`・`build_converter_page.py`・`docs/grs-json-converter/index.html` | `JCS-3`（`JCR-32`〜`JCR-34`）、`JCV-4`、最新の版だけを先の版にする |
| C-10 | α からの変換の注 | `alpha-to-beta.mjs` | 注の行き先の版の名を `GRS JSON 2.0.0` にする。段 `JCS-1` の値は日のままで、短くしない（続く `JCS-3` が分にし、短くする） |
| C-11 | 画像から日程を作る JSON | `image-to-grs-json-prompt.json` | 生成（中の空の文書は C-13 の後に刷り直す） |
| C-12 | 見本と雛形 | `sample-schedule/Three-Year Product Plan.json`、`docs/about/samples/`、`plan/`（計画の役）、`tests/fixtures/measuring-document.json`、`demo/server-sync/schedule-data/` の 2 ファイル、`tests/fixtures/cr-909-owner-case.json`、`tests/fixtures/dfc-2410-progress-2026-10-10c.beta.json` | 変換の段 `JCS-3` に通す。`cr-909-owner-case.json`・`dfc-2410-…beta.json`・`demo/` の 2 ファイルはスロープを持たず、版の行だけが変わる |
| C-13 | 起動の文書 | `tools/generate_startup_template.py`（`beta_of` と 4267〜4274 行の検査）、`startup-template.json`・`empty-document.json` | 変換の段を通し、検査を分にする。生成器の `--check` で確かめる |
| C-14 | 形の指紋 | `tests/contract/dfc-2950-…`（`VERSION_FINGERPRINTS`）、`tests/contract/cr-822-…` | `2.0.0` と `4.0.0` の行を末尾に 1 つずつ足す。前の行は変えない |

⚠️ `DFC-1051` の press の試験（`press-a3-chart-drag.test.ts:332`）は「開始のスロープが 6 日で止まる」を見る。分では、タスクの `start` から `finish` までの分から終了のスロープを引いた数で止まる。6 日 ＝ 8640 分になるかは、試験のタスクの時刻で決まるので、数を写さず計算して書く。

⛔ 案内のページの文「GRS で開けます」を確かめることを、コードのコミットの完了の条件とする。案内の例を `grs-skeleton.json` へ差し込んで GRS で開き、英語と日本語の両方で確かめる。

---

## 6. 試験（Gherkin は `docs/spec/08-10-test.md` の `SCN-190`〜`SCN-200`）

| 場面 | 見ること | ほかに要る試験 |
| --- | --- | --- |
| `SCN-190` | 日・時間・分で入れる。1 日 2 時間 30 分 ＝ 1590。元に戻すは 1 段 | `30h` を `1d 6h` に直して見せる |
| `SCN-191` | 時刻を隠しても値と描く幅が変わらず、端数のあるスロープだけを綴りで見せる | — |
| `SCN-192` | 空で未設定、`0m` は 0 | 読めない字と負の長さは元に戻す |
| `SCN-193` | 上限 3420 分ちょうどは通り、3421 分は断る | `applyCommands` と文書を開く道でも同じ数（`IV-12`） |
| `SCN-194` | 掴み点の寄せ（1 日・15 分）、上限で止まる、動かさずに離すと書かない | 端数 2160 を隠した表示で掴んで動かさず離す |
| `SCN-195` | `1.1.0` を断り、変換で 1440 倍、入らない分を短くして注 | `0` はそのまま、キーの無いタスクに足さない、`JCR-34` の見出し |
| `SCN-196` | 終了を早めて上限を超えると断り、上限を告げる | — |
| `SCN-197` | 同じ日の 08:00〜17:00 は 540 分、0:00 に終わる 3 日は 4320 分が上限 | — |
| `SCN-198` | 時刻を隠した画面で 1 日のタスクに 1 日を入れると、`9h` までと告げる | 2 つ以上のタスクでは最も短い期間（`IMPS-2122`） |
| `SCN-199` | `applyCommands` の上限とマイルストーン | — |
| `SCN-200` | MSPDI の往復で分が戻る。前の見出しの枠は 1440 倍して読む | `EX-6`・`EX-8`・`EX-16` |

---

## 7. 外に出る文

前後の全文は `docs/review/cr-943-wording-table.md`（スキーマ・`Agent API`・MCP・画面・用語集・プロンプト・案内・MSPDI・変換のページと README・コードの断りの案）。リリースノートの下書きは木に無いので、替える文も無い。次のリリースノートに要る文の案:

- 日本語:「スロープの長さを分で指定できるようになりました。GRS JSON のバージョンは 2.0.0 です。1 日の幅（dayWidthPx）の上限も 900 から 1440 に広がりました。GRS JSON 1.x のファイルは、変換ページで変換してから開いてください。」
- 英語: "You can now set the length of a slope to the minute. The GRS JSON version is 2.0.0. The largest day width (dayWidthPx) also grew from 900 to 1440. Convert a GRS JSON 1.x file on the converter page before you open the file in GRS."

---

## 8. 前の言い方が残っていないことの確かめ（2026-12-28）

範囲は `docs/spec docs/guides docs/download docs/about demo README.md README-ja.md src tools docs/development-rules`。履歴（`change-request/`・`studies/`・`docs/development-records/`・`docs/review/`・出したリリースノート）は外す。

| 命令 | 件数 | 残りの中身 |
| --- | --- | --- |
| `git grep -nP "(スロープ\|傾斜\|傾き)[^\|。]{0,40}(日数\|暦日)\|(日数\|暦日)[^\|。]{0,40}(スロープ\|傾斜\|傾き)" -- <範囲>` | 0 | — |
| `git grep -c "SlopeCalendarDays" -- docs/spec docs/guides` | 8 ファイル | 前の名を言うための行だけ: 変更の台帳 2 行とその写し（スキーマの `x-grsChanges`・`source-relations.json`）、用語集の `renames[].from`、`EX-6` の古い見出し、`IMPS-2121`、`SCN-195`、`mspdi-custom-fields.json` の由来の注 |
| `git grep -nE "GRS JSON 1\.0\.0" -- docs/download demo docs/about README.md README-ja.md` | 0 | — |
| `git grep -niP "slopes?\b[^.\"]{0,80}\b(calendar )?days\b\|slope days" -- docs/spec docs/guides` | 4 行 | 用語集の定義 2 行（"in days, or in days, hours and minutes" ＝ 欄の見せ方）と `renames[].from` 2 行 |
| 同じ命令を `src tools docs/development-rules` に | コードと変換 | コードはまだ前の形（5 節の C-1〜C-10、C-13）。`MAPPING.md` と `alpha-to-beta.mjs` は α から先行 β への段（日のまま）。規則 04 の 37 行は題の例 |

---

## 9. この PR の木で走らせた検査

| 命令 | 結果 |
| --- | --- |
| `bash .claude/skills/spec-graph-check/check.sh` | `FAILURES ABOVE -- red: 23 27 37 58 85 97`（下の注） |
| `npm run gen:check` | 41 段のうち 40 段が通り、`startup:check` だけ赤（5 節の C-13） |
| `npm run typecheck` | 赤 64 件（コードが前のキーを使う。5 節） |
| `npm run build` | 通る（型を見ない） |
| 刷ったスキーマに案内の例を当てる | 誤り 0。前のキーは断られる |

- 検査 23・37 は、台帳を書く統合役が、読んでから数と対を書く（下の文）。検査 27（起動の雛形）・85（作った物の版）・97（仕様の行に実装がまだ無い、394 > 390）は、コードの PR と統合役の版の bump で緑になる。検査 58 は `msedge` がクラウドに無いため、前から赤である。
- 検査 23 に書く文: `121 on 2026-12-28: CR-943 recorded the former labels of the two slope fields (JDG-4929); raised without asking, as BGQA90 allows (JDG-4796).`（数 117 → 121）
- 検査 37 の対: `PR-14`・`PR-57`・`IV-11`・`IV-12` を、表の行と画面の言葉を並べて読んだ。4 つとも同じことを言う（行の名は開始・終了の 1 つずつ、上限の理由は「開始から終了までの時間」）。
- 触れた検査の除外の表は 2 つ: `source-references-exempt.txt` に 2 行足し（変更の台帳が前のキーを名指す）、`source-names-allow.txt` から当たらなくなった `PR-14` の 2 行を消した。

試験で前のキーか行を使うファイル: `git grep -lE "SlopeCalendarDays|PR-14" -- tests`。
単体試験の全体・e2e・`GT-2`・性能は走らせていない（コードの PR と統合役の仕事）。

---

## 10. 版

| 物 | 前 | 後 | 理由 |
| --- | --- | --- | --- |
| `GRS JSON` | `1.1.0` | `2.0.0` | キーの名と単位が変わる（`FR-073`・`IMPS-1014`） |
| `Agent API` | `3.0.0` | `4.0.0` | 同じキーを返し、受け取る。古い相手は両側で断る |
| 作った物の版（`grsApp`・`grsRelay`・`serverSyncDemo`） | — | 統合役が上げる | 規則 10 |

---

## 11. 知っている限り

- 前の `GRS` が日で書いた MSPDI のタスクの `start` か `finish` が時差か小数秒を持つとき、`GRS` はスロープを短くしない（`EX-6`）。前の `GRS` は時差も小数秒も書かないので、手で直したファイルだけが当たる。
- ⭐ `GRS JSON` の `2.0.0` に入る変更の一覧。`2.0.0` の中身を「スロープだけ」と書かない。
  1. `startSlopeCalendarDays`・`finishSlopeCalendarDays`（日）を、`startSlopeElapsedMinutes`・`finishSlopeElapsedMinutes`（夜も休日も含めた分）に替えた（本 CR、JDG-4929・JDG-4936・JDG-4938）。
  2. `documentSettings` の `dayWidthPx` の上限を 900 から 1440 に広げる（JDG-4933）。直しは PR 295 のコミット `3efde5ae` が持つ。広げるだけなので、前の文書の読み方は変わらず、台帳 `grs-json-changes.json` に行は要らない。
  - ⚠️ 1 と 2 が 1 つの木に入ると、`dfc-2950-…` の試験の `2.0.0` の指紋が変わる。`2.0.0` は公開前なので、行を足さずに `2.0.0` の行の指紋を測り直す。

---

## 12. 確かめの指摘（18 件）と、入れた所

| # | 指摘 | 入れた所 |
| --- | --- | --- |
| 1 | ダウンロードのページが `1.0.0` への変換を案内する | `docs/download/index.html`（2 文） |
| 2 | デモの見本と試験の見本が 1.x のまま | 5 節の C-12 |
| 3 | `IMPS-2119` と `IMPS-2120`、`IMPS-2121` と `JCR-33` の食い違い | `IMPS-2119` に例外を書き、時差か小数秒の付いた日時では短くせず、比べなかったことを注に出すと 2 つにそろえた |
| 4 | キーの名だけでは、稼働の分と見分けられない | `startSlopeElapsedMinutes`・`finishSlopeElapsedMinutes` に替えた（オーナーの答え） |
| 5 | 1 日のタスクに 1 日と打つと、理由が見えないまま断る | 断ったまま、入る上限を告げる（⭐`IMPS-2122`、`SCN-198`）。調整役が確かめの席の推しを採った。オーナーの裁定ではない |
| 6 | 1 日の長さが同じパネルで 2 つ | ツールチップ「スロープの 1d は 24 時間です。実績期間の 1d は 1 稼働日です」（`TX-13`）。綴りの字は `d`・`h`・`m`（BGQA129 の問 3） |
| 7 | 前の β の MSPDI のスロープが、告げずに落ちる | 1440 倍して読む（`EX-6`・`FD-7`・⭐`RS-116`・`SCN-200`）。調整役が確かめの席の推しを採った。オーナーの裁定ではない |
| 8 | 終了を早めると断られることが、場面にもスキーマにも無い | `SCN-196`、`AT-40`・`AT-41` の説明 |
| 9 | 上限が予定の長さだと書いていない | `AT-40`・`AT-41` の説明 |
| 10 | 利用者は自分のファイルの版を知らない | `JCW-4` と README |
| 11 | 足りない場面 | `SCN-191` に日時、`SCN-196`〜`SCN-200` |
| 12 | 分の数え方を言う語が造語に読める | 「夜も休日も含めた分（1 日は 1440 分）」、英語は elapsed minutes にした。仕様書の中も同じ語にそろえた |
| 13 | 変換の注が受け身 | `JCR-33` |
| 14 | 期間が負のとき | `JCR-33`・`IMPS-2121` に下限 0 |
| 15 | α の段が先に日で短くする | 5 節の C-10、`MAPPING.md` |
| 16 | README の版の表とファイル名 | `JCV-3`・`JCV-4` の名、`JCR-8`、README。`JCR-31` の文も版の画面の名で言う |
| 17 | `S-638` の説明 | `settings.json` |
| 18 | 案内のページの「GRS で開けます」 | 5 節の完了の条件 |

ほかに 1 つ足した: 掴み点を動かさずに離したとき、時刻を隠した表示でも端数を寄せない（`IMPS-1588`）。
