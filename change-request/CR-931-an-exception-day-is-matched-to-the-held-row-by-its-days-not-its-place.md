# CR-931 —— 休日の一覧の例外日を、位置でなく日で元の行と引き合わせる（PR 214 の確かめの 214-L2）

> 状態: ⭐ **仕様を当てた（`IMPS-910`、`CM-39` の `exceptions` の説明）。コードの直しは 4 節の形で Implementer が当てる。**  
> —— 2026-12-27、Projects の Designer のスレッド「休日の時刻の仕様を直す」。  
> 枝: `claude/project-thread-ijgi3j`。  
> PR 251（`CR-930`）の枝 `claude/project-thread-yk55y3` の頭 `69c7ff7a` から切った。  
> PR 251 の枝への draft。  
> PR 243 と PR 251 の後に取り込む。  
> 材料: `/mnt/project-files/b-holiday-times/designer-brief.md` と `214-l2-match-by-days.patch`（Implementer のスレッド「休日の時刻が書き換わる不具合を直す」、`integ/batch-5` `1f851d49` の上）、`/mnt/project-files/b-pr213-215-verify/pr213-215-verifier-findings.md` の 214-L1・214-L2、`/mnt/project-files/b-beta-plan/plan.md` の 516・517 行。  
> 新しい ID: `CR-931` だけ。  
> `CR-931` は、2026-12-27 09:24 UTC に、開いているすべての PR（41 本）の変わったファイルの名と、既定の枝のコードの検索で 0 件だった（`CR-930` は PR 251 が使う）。  
> あわせて足した決め方: PR 250（215-L1）の `TimePeriod` の読み方と、`GRS` が書く子と同じ名前の持ち回る子の扱いを、`IMPS-2116` と `MR-3` に 1 文ずつ足した（10 節。BOSS-Coordinator の依頼、材料は `/mnt/project-files/b-pr250-verify/findings.md` の M1・L1・L2）。  
> 表・行・要求・設定値・知らせの行・外に出る名は 1 つも足さない。  
> スキーマの形とデータの形は変えない（`GRS JSON` のキーと値、命令の欄、`Agent API` の名と型）。  
> 残る問い: 0。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `FR-057`（交換相手のファイルを保つ）と `EX-2`・`EX-4` —— 休日設定で例外日を 1 つ消しても、利用者が触っていない例外日の時刻が変わらない。  
MS Project から来た `08:00:00`〜`17:00:00` の例外日が、ほかの行を消しただけで `00:00:00`〜`23:59:00` に書き換わることが無くなる。
- `GL-007`（AI と働く）—— AI の取次が例外日を別の順で渡しても、例外日の時刻が変わらない。  
AI が読む `replaceCalendarRules` の `exceptions` の説明が、`GRS` の引き合わせ方を書く。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・食い違い）、**R3**（一意に読める）、規則 02 の 1 節（`impact.py`・`induced.py`、6 節に結果）。

出たこと（食い違い）: 今の `IMPS-910` の 2 文目と `CM-39` の注は「同じ位置の行と比べる」と決め、上位の `WT-10`（表 T-350）・`EX-4`・`EX-2` と食い違っていた。  
行を消す・並べ替えると、利用者が触っていない行が「日の動いた列」と見なされ、`WT-6`／`WT-7` の時刻で書き換わる。  
上位の行が勝つので、`IMPS-910` と `CM-39` の注のほうを直した。

出たこと（一意に読める）: 新しい文は、次の 4 つをはっきり書く。  
何で同じ例外日と見るか（`fromDate` 同士と `toDate` 同士の字、次に日。両方の列が同じ行を先に、片方の列が同じ行を次に —— 12 節で 4 回にした）。  
同じ日の元の行が 2 つあるとき（命令が運ぶ字が同じ行。字が無ければ `AT-71` の並びで最初の、まだ引き合わせていない行）。  
見つからないとき（足した行として扱い、`WT-6`／`WT-7` の時刻で書く）。  
日として読めない字のとき（字が同じときだけ同じ日と見る —— 今のコードの `isSameDay` と同じ）。

出たこと（文の決まり、規則 07）: 足した英文は代名詞（it・its・this・these・they・them・their・those）を使わない。  
足した日本語の文は主語（`GRS`）と動詞を持ち、受け身を使わない。  
仕様の注の「その日の例外日」を「同じ日の例外日」に替えて、指す物の名を書いた。

出たこと（外に出る文）: 変わる外の文は、命令の schema の `replaceCalendarRules` の `exceptions` の説明（英語）1 つだけである（`docs/spec/_source/grs-commands.schema.json` は `npm run gen` が刷った）。  
新しい外の名を作らない。  
キー・型・値は変えない。  
版を上げるか・リリースノートに載せるかは規則 10 に従い、Integrator に渡す。

出たこと（OKPN・OMPV、規則 07 の R2）: 欄を足さず、名も形も変えない。  
`exceptions` の欄の意味（編集の後の例外日の全部）も変わらない —— 書く側が元の字面を残す条件だけが「同じ位置」から「同じ日」に変わる。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **片方の列だけが同じ元の行とも引き合わせる（2 回目と 4 回目の引き合わせ）。**  
片方の日だけを直した行は、直さなかった側の時刻を保つ（今の位置で比べる決まりでも、行がずれなければ保っていた）。  
引き合わせを両方の日が同じ行だけにすると、片方の日を直した行は足した行になり、直さなかった側も `WT-6`／`WT-7` の時刻に替わる。
2. ⭐ **元の行を消して同じ日に始まる行を足したときも、足した行は消した元の行と引き合う。**  
例外日は行の ID を持たない（`AT-78`〜`AT-82`・`AT-159`）ので、`GRS` は「消して足した」と「日を直した」を見分けられない。  
⇒ 足した行の日が同じ列は、消した元の行の字面（`08:00:00` など）を保つ。  
今の位置で比べる決まりでも、同じ位置に足せば同じことが起きていた。
3. ⭐ **日として読めない字は、字が同じときだけ同じ日と見る**（今のコードの `isSameDay` と同じ）。

---

## 1. 対応

### 1.1 仕様の文

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 2 文目を、命令の例外日を元の行と日で引き合わせる文に替え、引き合わせた元の行と日が同じ列の字面を保つ文・日の動いた列の文・足した行の文・日として読めない字の文を足した。<br>1 文目（足した行と日の動いた列だけを `WT-6`／`WT-7` の時刻で書く）は変えない | 表 T-641 の `IMPS-910` | `docs/spec/spec-ch4-13.md` |
| 2 | 表の下の注に、日で引き合わせる理由と、日が同じ元の行が 2 つあるときと、消して足したときの扱いを足した | `IMPS-910` の注 | 同じ |
| 3 | `exceptions` の説明の「一覧の同じ位置の例外日が今持っている字と日が同じなら、持っている字を残す」を、日で引き合わせる文に替えた（日本語と英語） | 表 T-108 の `CM-39` | `docs/spec/_source/document-commands.json` |
| 4 | 変更履歴に 1 行足した | — | `docs/development-records/changelog.md` |

`IMPS-910` の新しい文（全文）:

> `CM-39`（`_assets/tbl-document-commands.md` の 表 T-108）を受けて文書へ書くとき、`GRS` は、例外日の `fromDate` ／ `toDate` のうち、足した行と日の動いた列だけを `WT-6` ／ `WT-7` の時刻で書くこと。  
> `CM-39` を受けて文書へ書くとき、`GRS` は、命令の例外日を、元の行（`_assets/fig-erd-detail.md` の `AT-71` の並び）と 4 回で引き合わせること —— 各回で、`GRS` は、まだ引き合わせていない命令の例外日を命令の並びの順に 1 つずつ取り、まだ引き合わせていない元の行のうち、回の条件に合う `AT-71` の並びで最初の行を採る。  
> 1 回目の条件は、命令の `fromDate` と元の行の `fromDate`、命令の `toDate` と元の行の `toDate` の両方で字が同じことである。  
> 2 回目の条件は、命令の `fromDate` と元の行の `fromDate`、または命令の `toDate` と元の行の `toDate` で字が同じことである。  
> 3 回目の条件は、命令の `fromDate` と元の行の `fromDate`、命令の `toDate` と元の行の `toDate` の両方が日で比べて同じことである。  
> 4 回目の条件は、命令の `fromDate` と元の行の `fromDate`、または命令の `toDate` と元の行の `toDate` が日で比べて同じことである。  
> `GRS` は、引き合わせた元の行と日で比べて同じ列では、元の行の字面を保つこと（`WT-10`）。  
> `GRS` は、引き合わせた元の行と日で比べて違う列を、日の動いた列として扱うこと。  
> `GRS` は、引き合わせる元の行が無い命令の例外日を、足した行として扱うこと。  
> 2 つの字の片方でも日として読めないとき、`GRS` は、2 つの字が同じときだけ日で比べて同じと見ること。

`CM-39` の `exceptions` の英語の説明（AI が読む。替えた所だけ）:

> 

### 1.2 生成物（`npm run gen` が刷った）

`docs/spec/_assets/tbl-document-commands.md`、`docs/spec/_source/grs-commands.schema.json`、`docs/spec/_source/source-relations.json`（`document-commands.json` から要求への参照の数が 1 つ増えた）。  
⚠️ `npm run gen` の `gen:components` と `gen:relations` は、図を描く `draw.py` がこの席に無いので図の段で止まった。  
図の段より前の書き出しは済み、残りの段は 1 つずつ走らせた（9 節）。  
図（`fig-source-relations.drawio`）は箱と辺だけを描き、数を描かないので、この変更で動かない。

### 1.3 試験の写し（4.3 節）

`tests/unit/cr-649-exception-times-duration-and-the-open-chooser-words.test.ts` の `FR_057_KEEPS` を新しい文に替え、`FR_057_MATCHES` を足した。

### 1.4 場面（Gherkin。Implementer の試験と Verifier が照らす場面）

元の一覧（`AT-71` の並び）: A `2027-02-11T08:00:00`〜`2027-02-11T17:00:00`、B `2027-03-01`〜`2027-03-01`、C `2027-04-01T8:00:00`〜`2027-04-01T17:00`、D `2027-05-03T09:00:00`〜`2027-05-05T18:00:00`。

```gherkin
Feature: CM-39 matches an exception day to the held row by its days, not its place (IMPS-910)

  Background:
    Given the calendar holds the exception days A, B, C and D in this order

  Scenario Outline: Deleting one row keeps the texts of every other row
    When the person deletes <row> in Holiday Settings and applies the draft
    Then every other row keeps the fromDate and toDate texts as held

    Examples:
      | row |
      | A   |
      | B   |
      | C   |
      | D   |

  Scenario: Deleting two rows keeps the texts of the rows left
    When the person deletes A and B and applies the draft
    Then C and D keep the fromDate and toDate texts as held

  Scenario: A row whose both days moved is written at the day's start and end
    When the person moves both days of D to 2027-06-01 and 2027-06-02 and deletes A
    Then B and C keep the texts as held
    And D is written from "2027-06-01T00:00:00" to "2027-06-02T23:59:00"

  Scenario: A row whose finish day alone moved keeps the text of the start
    When the person moves the finish day of D to 2027-05-07 and deletes A
    Then D is written from "2027-05-03T09:00:00" to "2027-05-07T23:59:00"

  Scenario: Two held rows on the same day each keep the times of the row
    Given the calendar holds A, a morning row from "2027-07-01T08:00:00" to "2027-07-01T12:00:00" and an afternoon row from "2027-07-01T13:00:00" to "2027-07-01T17:00:00"
    When the AI sends replaceCalendarRules with the morning row and the afternoon row as held, without A
    Then the morning row keeps "2027-07-01T08:00:00" to "2027-07-01T12:00:00"
    And the afternoon row keeps "2027-07-01T13:00:00" to "2027-07-01T17:00:00"

  Scenario: Rows handed by the AI in another order keep the texts
    When the AI sends replaceCalendarRules with the exception days D, A and B in this order
    Then A, B and D keep the fromDate and toDate texts as held
    And GRS writes the exception days in the order of the start day (IMPS-2116)

  Scenario: An added row is written at the day's start and end
    When the person adds a row on 2027-08-10 and applies the draft
    Then the added row is written from "2027-08-10T00:00:00" to "2027-08-10T23:59:00"
    And A, B, C and D keep the texts as held

  Scenario: Of two held rows on the same day, the first held row is matched when one row is left
    Given the calendar holds a morning row and an afternoon row on 2027-07-01, in this order
    When the AI sends replaceCalendarRules with one exception day from "2027-07-01" to "2027-07-01"
    Then GRS writes the exception day from "2027-07-01T08:00:00" to "2027-07-01T12:00:00"

  Scenario: A row added on the start day of a deleted row keeps the start text of the deleted row
    When the person deletes A and adds a row from 2027-02-11 to 2027-02-12 in one draft
    Then the added row is written from "2027-02-11T08:00:00" to "2027-02-12T23:59:00"

  # Reviewer of PR 256, high 1 (a): the command carries the held texts, so the texts decide first.
  Scenario: Deleting the first of two held rows on the same day keeps the times of the row left
    Given the calendar holds a morning row "M" from "2027-07-01T08:00:00" to "2027-07-01T12:00:00" and an afternoon row "P" from "2027-07-01T13:00:00" to "2027-07-01T17:00:00", in this order
    When the person deletes M in Holiday Settings and applies the draft
    Then GRS writes one exception day named "P" from "2027-07-01T13:00:00" to "2027-07-01T17:00:00"

  # Reviewer of PR 256, high 1 (b)
  Scenario: Moving a row onto the day of a deleted row keeps the untouched finish of the moved row
    Given the calendar holds A from "2027-02-11T08:00:00" to "2027-02-11T17:00:00" and B from "2027-02-13T09:00:00" to "2027-02-14T18:00:00", in this order
    When the person deletes A and moves the start day of B to 2027-02-11 in one draft
    Then GRS writes one exception day named "B" from "2027-02-11T00:00:00" to "2027-02-14T18:00:00"

  # Reviewer of PR 256, high 1 (c)
  Scenario: The AI swaps two held rows on the same day and each row keeps its own times
    Given the calendar holds the morning row "M" with the working times 09:00-12:00 and the afternoon row "P" with the working times 13:00-17:00 on 2027-07-01, in this order
    When the AI sends replaceCalendarRules with P and then M, each with the held texts
    Then GRS writes P first and M second
    And P keeps "2027-07-01T13:00:00" to "2027-07-01T17:00:00" with the working times 13:00-17:00
    And M keeps "2027-07-01T08:00:00" to "2027-07-01T12:00:00" with the working times 09:00-12:00
```

---

## 2. 影響（`impact.py` と `induced.py`。2026-12-27、PR 251 の頭 `69c7ff7a`）

⚠️ `impact.py IMPS-910` は「どの表にも無い行である」と答えた。  
道具が 表 T-641 の行 ID を読まない（`impact.py T-641` は「4 行（行 ID なし）」と答える）ので、`IMPS-910` の代わりに 表 T-641 と、`IMPS-910` が指す行と、`IMPS-910` を持つ `FR-057` を種にした。

| 種 | 1 次（指している要求） | 2 次 |
| --- | --- | --- |
| `CM-39`（表 T-108） | `FR-088`・`FR-054`・`FR-057`、5.3 節、用語集のアイコンの名簿、表 T-064、`calendarDraftStateMachine` | — |
| `WT-10`（表 T-350） | `FR-054`・`FR-057` | — |
| 表 T-641 | 0 件（行 ID を伴わずに `FR-057` から指される） | 0 件 |
| `FR-057` | `UC-014`・`FR-046`・`FR-054`・`FR-096`、5.2 節 | — |

`induced.py T-641 T-108 CM-39 FR-057 WT-10 WT-6 WT-7 AT-71 T-606`: 種 9 のうち 9 が解決、閉路 1（`CM-39 FR-057 WT-10 WT-6 WT-7`、大きさ 5）。  
この閉路は、値の行と規則を持つ要求の作法の閉路である。  
本 CR はこの閉路のうち `CM-39` の 1 セルと、`FR-057` の中の `IMPS-910` の 1 行だけを 1 回で書いた。  
`WT-6`・`WT-7`・`WT-10` は変えない。

⭐ 1 次の要求はどれも、例外日を「同じ位置」で比べるとは言わない（`grep -rn "同じ位置" docs/spec | grep -c 例外` は、直す前に 3 件 —— `IMPS-910`、`CM-39` の日本語の説明と刷り物 —— 、直した後に 0 件）。  
英語の "at the same place in the list" は、直す前に原稿と schema の 2 件、直した後に 0 件。

---

## 3. 変えない範囲

- `IMPS-910` の 1 文目、`WT-6`・`WT-7`・`WT-10`、`EX-2`・`EX-4`。
- `IMPS-2116`（例外日を書き出す順）—— 引き合わせは並べ替えの前に、命令の並びで行う。
- 休日設定の下書き（`calendar-draft.ts`、表 T-344）—— 下書きは今のまま元の字を持ち回る。
- `edit-calendar.ts` の `isSameList` と `withWorkingTimeSetApplied` の位置の比べ —— どちらも「変わったか」を見るだけで、字面を書かない。
- 214-L1（6 節）。

---

## 4. Implementer が直す所（パッチ `214-l2-match-by-days.patch` の確かめ）

⚠️ **12 節で引き合わせを 4 回に直した**（字が同じ 2 回を、日が同じ 2 回の前に足した）。  
パッチの `heldRowsByDays` は日の 2 回だけを持つので、4.2 節の 6 を足すまで仕様に合わない。  
4.1 節は、日の 2 回（3 回目・4 回目）について合う所である。

### 4.1 仕様に合う所

- `heldRowsByDays` は、命令の並びの順に、まだ引き合わせていない元の行のうち、両方の日が同じ最初の行を先に（すべての命令の行について）、片方の日が同じ最初の行を次に採る —— 新しい `IMPS-910` の 2 文目と同じである。
- 引き合わせた元の行を `writtenDayText` に渡すので、日が同じ列は元の字面を保ち、違う列と足した行は `WT-6`／`WT-7` の時刻で書く —— 3〜5 文目と同じである。
- `isSameDay` は、片方でも日として読めないとき字の一致で答える —— 6 文目と同じである。
- 試験 `cr-931-a-deleted-exception-day-moves-no-other-days-time.contract.test.ts` の 9 件は、1.4 節の場面の初めの 6 つ（行を消す 4 通り・2 行を消す・両方の日を動かす・片方の日を動かす・同じ日の 2 行・AI の別の順）を持つ。

### 4.2 足りない所

1. ⚠️ **元の行を物の同一性（`new Set(held)`）で数える。**  
同じ物が元の一覧に 2 度入っていると、`Set` は 1 つに数え、2 つ目の命令の行は足した行になる。  
JSON から読んだ文書では起きないが、コードが同じ物を 2 度並べた文書では起きる。  
⇒ 位置（`held` の番号）で「まだ引き合わせていない」を数える形を勧める。
2. ⚠️ **場面が 3 つ足りない。**  
1.4 節の「足した行」「日が同じ元の行が 2 つで命令の行が 1 つ」「消した行の始まりの日に足した行」の 3 つを試験に足す。  
最後の 2 つは、本 CR の ③ の 2 と注の ⚠️ が決めた扱いを固める。
3. ⭐ **AI の別の順の試験は、日の集まりだけを確かめる。**  
`IMPS-2116` の順（始まりの日の順）で書いたことも確かめると、引き合わせと並べ替えの順が入れ替わったときに赤になる。
4. ⭐ **コメント**: `stampedExceptions` の `// Spec:` と `heldRowsByDays` の `// Spec: IMPS-910, WT-10` はそのままでよい。  
コミット文の "Waits for CR-931" は、本 CR が入った後は不要になる。
6. ⛔ **字が同じ 2 回が無い**（12 節、Reviewer の高 1）。  
`heldRowsByDays` の `[bothDays, oneDay]` の前に、`fromDate` 同士と `toDate` 同士の両方で字が同じ（`===`）物と、どちらかで字が同じ物の 2 つを足し、`[bothTexts, oneText, bothDays, oneDay]` の 4 回にする。  
`oneDay` は `fromDate` 同士か `toDate` 同士だけを比べる（今のとおり。命令の `fromDate` を元の行の `toDate` と比べない）。  
1.4 節の後の 3 つの場面（同じ日の 2 行の前の行を消す・消した行の日へ別の行を動かす・AI が同じ日の 2 行を入れ替える）を試験に足す。  
3 つ目は、名前と時間帯が違う 2 行で、書いた順と、行ごとの名前・時間帯・時刻の組を確かめる。
5. ⭐ **土台**: パッチは `integ/batch-5` `1f851d49` の上にある。  
本 CR の枝（PR 251 の上）に載せ直すと、`cr-649` の試験は本 CR の写しで緑のまま通る（4.3 節）。

### 4.3 本 CR が写しを直した試験（確かめ方は弱めていない）

`tests/unit/cr-649-exception-times-duration-and-the-open-chooser-words.test.ts` の `FR_057_KEEPS`（38〜40 行）は、`IMPS-910` の今の 2 文目を 1 字ずつ照らしていた。  
2 文目が替わるので、そのままでは赤になる。

| | 前 | 後 |
| --- | --- | --- |
| `FR_057_KEEPS` | `` `CM-39` を受けて文書へ書くとき、`GRS` は、元の行（`_assets/fig-erd-detail.md` の `AT-71` の並びで同じ位置の行）と日で比べて同じ列では、元の行の字面を保つこと（`WT-10`）。 `` | `` `GRS` は、引き合わせた元の行と日で比べて同じ列では、元の行の字面を保つこと（`WT-10`）。 `` |
| `FR_057_MATCHES`（足した） | — | `` `CM-39` を受けて文書へ書くとき、`GRS` は、命令の例外日を、元の行（`_assets/fig-erd-detail.md` の `AT-71` の並び）と 4 回で引き合わせること `` |
| `FR_057_TEXT_FIRST`・`FR_057_MOVED`・`FR_057_ADDED`・`FR_057_UNREADABLE`（12 節で足した） | — | 1 回目の条件の文・日の動いた列の文・足した行の文・日として読めない字の文（それぞれ 1 文を字のまま） |

替える理由: 試験が照らす仕様の文そのものが、本 CR で替わった。  
弱めていない理由: 前は 1 文を照らし、後は字面を保つ文と、引き合わせる文の 2 つを照らす。  
同じ `it` の `FR_057_STAMPS`（1 文目）と `CM_39_POINTS` はそのままである。  
同じファイルの振る舞いの試験 7 件（`CM-39 / WT-6 / WT-7` の `describe`）は、本 CR の後も期待値が同じである —— 元の行が 1 つの場面と、同じ日の行を足す場面（`a row at a new array place is an added row …`）は、日で引き合わせても同じ答えになる（2 つ目の同じ日の行には、まだ引き合わせていない元の行が無い）。

---

## 5. 数（実測）

| 数 | 予測 | 実測 |
| --- | --- | --- |
| 表（tables） | 0 増 | 0 増 |
| 図（figures） | 0 増 | 0 増 |
| 行（rows） | 0 増（`IMPS-910`・`CM-39` のセルの編集だけ） | 0 増 |
| 要求（uids） | 0 増 | 0 増 |
| 外に出る文 | 1（`CM-39` の `exceptions` の英語の説明） | 1 |

測った命令: 9 節の `check.sh` の `tables=` `rows=` の行と、`git diff --stat`。

---

## 6. 214-L1（休日設定で断られた日の欄が元の値へ戻らない）は本 CR に入れない

理由（1 行）: 仕様はもう正しい —— 表 T-344 の `WC-4` が「読めない字と扱える範囲の外の日は欄を元の値へ戻して `RS-87` を告げる」と決め、`05-07-design.md` の 表 T-071a の `CE-22`（休日設定の窓の中身を鍵が変わったとき作り直す）は 1 つの欄を書き戻すことを禁じないので、コードだけの直し（`CE-22` の作り直しに頼らず、断った欄を元の値へ書き戻す）である。

---

## 7. ほかの PR との関わり

- PR 243（`integ/batch-5` の上の積み）と PR 251（`CR-930`）の後に取り込む。  
本 CR は PR 251 の頭 `69c7ff7a` から切った。
- 本 CR が触るファイルのうち、PR 251 も触るのは `docs/spec/spec-ch4-13.md`（PR 251 は別の行）、`docs/spec/_source/document-commands.json`・`docs/spec/_assets/tbl-document-commands.md`・`docs/spec/_source/grs-commands.schema.json`（PR 251 は `CM-14` の `releasedPlace`）と `docs/development-records/changelog.md`（末尾に 1 行ずつ）である。
- Implementer のパッチ（4 節）は、本 CR の後に本 CR の枝の上へ載せる。

---

## 8. 台帳の候補（Integrator が書く）

- `defects.md` の 214-L2 の行（あれば）に: 「`CR-931` が `IMPS-910` と `CM-39` を日で引き合わせる決まりに直した。コードの直しは `214-l2-match-by-days.patch`（4.2 節の 3 つを足す）。」
- `defects.md` の 214-L1 の行（あれば）に: 「仕様の直しは要らない（`WC-4` が既に決める）。コードだけの直し。」

---

## 9. 確かめ（本 CR の Designer が走らせた）

| 検査 | 前（PR 251 の頭 `69c7ff7a`） | 後（本 CR） |
| --- | --- | --- |
| `bash .claude/skills/spec-graph-check/check.sh` の最後の行 | `FAILURES ABOVE -- red: 25 37 55 58 66 85` | 11 節 |
| 同じ、`tables=` の行 | `tables=413  figures=33  rows=3873  uids=239` | 11 節 |
| `npx vitest run`（全体、10 節を足す前） | — | `Test Files  915 passed (915)`、`Tests  72122 passed \| 52 expected fail \| 24 skipped \| 10 todo (72208)` |
| `npm run typecheck` | — | 0 で終わった |
| `npm run gen:check` | — | 図の段（`draw.py`・Graphviz が無い）と MSPDI の XSD を除き OK |

前からの赤 6 つ（25・37・55・58・66・85）は本 CR の前から赤である。  
58 は基準のブラウザ `msedge` が無い席の赤（`CLAUDE.md` の 3.4 節）、66 と 85 は `CR-930`・`CR-927`・`CR-924` の性能の待ちと版の bump（Integrator の持ち場）、25・37・55 は PR 243 の積みの赤である。

---

## 10. あわせて足した決め方（PR 250、215-L1 の確かめの M1・L1・L2）

PR 250（`claude/project-thread-7ov3ja` の頭 `9441aa33`、`integ/batch-5` への PR）のコードの決め方を、仕様の文にした。  
コードは変えない。  
本 CR の枝は PR 250 のコードを持たないので、2 文は PR 250 が取り込まれた後のコードの振る舞いを書く。

| # | 足した文 | 置き場 | 材料 |
| --- | --- | --- | --- |
| 1 | `Exception` の `TimePeriod` か `0` の行の `TimePeriod` が `FromDate`・`ToDate` と違う名前の子を持つときも、`GRS` は、`FromDate`・`ToDate` を例外日の `AT-79`・`AT-80` として読み、違う名前の子を例外日の `grs.passthrough` の `TimePeriod` の鍵に原形のまま持ち回り、書き出すときは 1 つの `TimePeriod` の末尾に書くこと | 表 T-606 の `IMPS-2116`（`docs/spec/spec-ch4-11.md`） | M1・L2（`mspdi-calendars.ts` の `exceptionOf`・`withCarriedPeriod`） |
| 2 | もし `GRS` が書く子と同じ名前の子を同じ親の下に持ち回っていて、同じ名前が交換相手のスキーマで繰り返さない名前である場合、`GRS` は、持ち回る子を書かずに `GRS` が書く子を 1 つだけ書き、`GRS` が書く子が中に子を持つときは、持ち回る子の中の子のうち `GRS` が書かない名前の子を `GRS` が書く子の中に残すこと | 表 T-265 の `MR-3`（`docs/spec/spec-ch4-13.md`） | L1（`mspdi-child-placement.ts` の `writtenChildren`・`takenIn`） |

### 10.1 持ち主に問わずに決めたこと（覆してよい）

1. ⭐ **`TimePeriod` の違う名前の子は、末尾に書く**（L2）。  
直していない往復でも、`FromDate` の前や間にあった子が末尾へ動く。  
`NR-6` は名前の違う兄弟の順を往復で比べないので、`EX-2` に反しない。  
交換相手のスキーマは `TimePeriod` に `FromDate`・`ToDate` のほかの子を置かないので、どちらのスキーマにも合わないファイルだけに起きる。
2. ⭐ **`TimePeriod` と `WorkingTime` で読み方が分かれる**（M1）。  
`IMPS-2117` の ③ は、`FromTime`・`ToTime` のほかの子を持つ `WorkingTime` を「持てない」とし、時刻を列に読まない。  
`TimePeriod` は逆に、日付を列に読む。  
日付は例外日そのものの列なので、列に読まないと利用者が直した日付が次に開いたときに戻る（215-L1）。  
時間帯は持てないと告げて持ち回っても、例外日は数えに残る。
3. ⭐ **2 文目を、読むときの規約の表 T-265 の `MR-3` に置いた**（書くときの決まりだが、理由が `MR-3` の 1 文目「最初の葉を採る」にあるので、同じ行に置いた）。  
`GRS` が書く子が葉で、持ち回る子が中に子を持つとき（`<Notes><b>x</b></Notes>` を `GRS` で直したとき）、持ち回る子の中の子（`b`）はファイルから消える —— 直していないときは残る。

### 10.2 影響（2026-12-27、本 CR の木）

`impact.py MR-3 AT-79`: 足す前（PR 251 の頭 `69c7ff7a` の作業の木）は `MR-3` を 5.3 節と知らせの理由の表が指し、`AT-79` を `FR-088`・`FR-054` が 2 か所で指した。  
足した後は、`AT-79` を `FR-054`（`IMPS-2116` の新しい文）がもう 1 か所指す。  
`induced.py MR-3 T-265 FR-021 FR-054 AT-79 AT-80 DF-2 IMPS-2117`: 種 8 のうち 7 が解決（`IMPS-2117` は道具が行 ID を読まない）、閉路 0。  
⚠️ `induced.py` は StrictDoc の書き出しを要るので、足す前の木では走らせられなかった（足した後の木だけ）。

### 10.3 試験

足した 2 文を写す試験は無い。  
PR 250 の試験 `…-grs-writes-stays-one-element.contract.test.ts`（16 件）が 2 文の振る舞いを確かめる。

```gherkin
Feature: A TimePeriod with an unknown child still gives the exception its dates (IMPS-2116, MR-3)

  Scenario: The dates are read as columns and the unknown child is carried
    Given an MSPDI file whose Exception has a TimePeriod with FromDate, ToDate and an unknown child
    When GRS opens the file
    Then the exception day has the fromDate and toDate of the TimePeriod
    And the exception day carries the unknown child under the key TimePeriod

  Scenario: A changed date stays after the file is opened again
    Given the exception day of the file above
    When the person changes the start day and GRS exports the document as MSPDI
    Then the Exception has one TimePeriod with FromDate, ToDate and then the unknown child
    And opening the exported file gives the changed start day

  Scenario: A carried element of the same name gives way to the value set in GRS
    Given an MSPDI file whose Task has Notes holding a child element
    When the person changes the notes in GRS and GRS exports the document as MSPDI
    Then the Task has one Notes element holding the notes set in GRS
```

---

## 11. 確かめ（10 節を足した後、本 CR の頭）

| 検査 | 結果 |
| --- | --- |
| `bash .claude/skills/spec-graph-check/check.sh` の最後の行 | `FAILURES ABOVE -- red: 25 37 55 58 66 85`（前と同じ 6 つ。新しい赤 0） |
| 同じ、`tables=` の行 | `tables=413  figures=33  rows=3873  uids=239`（前と同じ。5 節の予測どおり） |
| 検査 22（立ちどまる 3 つ） | `OK all 633 change request(s) from CR-175 on answer rules ①, ② and ⑧` |
| 検査 46（文の終わりで行を分ける） | `OK 2 sentence end(s) carry no break …, which is the baseline` |
| 検査 108（外に出る文の代名詞） | `OK check 108: no new pronouns in the outward texts (157 in 13 files at or under the baseline)` |
| `npx vitest run` の `cr-649` と、`MR-3`・`IMPS-2116` を引く試験 | `Tests  21 passed (21)`、`Tests  218 passed (218)` |

⚠️ 途中の 1 回で検査 46 が赤になった（`CM-39` の日本語の説明の括弧の中に「。」を書いた）。  
「。」を「 —— 」に替えて緑に戻した。

⭐ PR 251 の頭が `9988e57f` へ動いたので、本 CR の枝へ取り込んだ（merge、字のぶつかり 0）。  
取り込んだ後の `check.sh` の最後の行は `FAILURES ABOVE -- red: 25 26b 37 55 58 66 85 107` である。  
増えた 26b（`drawnTaskGroupPanelWidthOf` が表 T-064 に無い、PR 246 の物）と 107（`bottleneck-detection.ts` の古い名、PR 229 の物）は、土台が取り込んだコードの赤で、本 CR のファイルに無い。  
`tables=413  figures=33  rows=3873  uids=239` は変わらない。

⭐ PR 251 の頭が `2c6ede67`（PR 243 の頭 `1b82d6f2` を含む）へ動いたので、もう一度取り込んだ（merge、字のぶつかり 0。`document-commands.json` の `releasedPlace` の説明と本 CR の `exceptions` の説明は別の項）。  
取り込んだ後の `check.sh` の最後の行は `FAILURES ABOVE -- red: 25 37 55 58 66 85`（26b と 107 は土台で直った）、`tables=413  figures=33  rows=3873  uids=239`。  
`npm run gen:check` は図の段と MSPDI の XSD を除き OK、`cr-649` の試験は `Tests  21 passed (21)`。

---

## 12. Reviewer の所見への答え（PR 256、頭 `d5c20a15`、`/mnt/project-files/b-pr256-review/findings.md`）

| 所見 | 扱い |
| --- | --- |
| 高 1（日だけで引き合わせると、別の行の時刻を採る場面 a・b・c） | 直した。`IMPS-910` の引き合わせを 4 回にした —— 1 回目は両方の列で字が同じ、2 回目はどちらかの列で字が同じ、3 回目は両方の列で日が同じ、4 回目はどちらかの列で日が同じ。注の ⚠️ を「命令が元の字を 1 つも運ばないとき」に限った。`CM-39` の日本語と英語も同じ 4 回にした。場面 a・b・c を 1.4 節の Gherkin に足し、パッチへの足しを 4.2 節の 6 に書いた |
| 中 1（同じ日の 2 行の場面は休日設定では起こせない） | 直した。場面の主語を AI にした（`When the AI sends replaceCalendarRules … without A`）。人の操作の場面は、場面 a として足した |
| 中 2（「どちらかの日」が列どうしの比べと読めない。`CM-39` の日本語が 1 行ずつの比べにも読める） | 直した。条件を「命令の `fromDate` と元の行の `fromDate`、または命令の `toDate` と元の行の `toDate`」と書いた。`CM-39` の日本語を「各回、まだ引き合わせていない一覧の例外日を渡した順に取り」の回の形に、英語を "in four rounds. In each round, …" にした |
| 低 1（cr-649 の試験が新しい 3 文を写していない） | 直した。`FR_057_MOVED`・`FR_057_ADDED`・`FR_057_UNREADABLE` と、1 回目の条件の `FR_057_TEXT_FIRST` を同じ `it` に足した |
| 低 2（`MR-3` に足した文の条件が字面から読みにくい） | 直した。「`GRS` で直した値を書く子と同じ名前の子を…持ち回っていて（ファイルの要素を値として読めずに持ち回り、`GRS` で同じ値を直したとき）」と条件を足した。表 T-265 に置く理由は 10.1 節の 3 のまま |
| 低 3（土台が古い） | 直した。PR 251 の頭 `2c6ede67` を取り込み済み（11 節の後の注）。`npm run gen:check` を打ち直した |

### 12.1 4 回の引き合わせで答えが 1 つに決まるか（作り手が確かめた）

命令の例外日の字は、休日設定の下書きでは、日を変えない列が元の字、日を変えた列が日だけの字（`YYYY-MM-DD`、`calendar-draft.ts` の `withExceptionDayTyped`）、足した行は両方の列が日だけの字である。  
各回は命令のすべての例外日を回してから次の回へ進むので、触っていない行は 1 回目で、片方の日を直した行は 2 回目で、自分の元の行を先に取る。

| 操作 | 引き合う回と元の行 | 答え |
| --- | --- | --- |
| 行を消す（1 行・2 行、同じ日の 2 行の片方＝場面 a） | 残った行はどれも 1 回目で自分の元の行 | 1 つに決まる。消した行の字は残らない |
| 行を足す（休日設定） | 両方が日だけの字なので 1・2 回目は無い。3・4 回目は、まだ引き合わせていない元の行（消した行か、両方の日を直した行の元の行）とだけ | 消した行と日を分け合わなければ足した行。分け合えば消した行と引き合う（③ の 2） |
| 片方の日を直す | 2 回目で、直さなかった列の字が同じ自分の元の行 | 1 つに決まる。直さなかった列は元の字を保つ |
| 片方の日を直し、別の行を消す（場面 b） | 2 回目で、直さなかった列の字が同じ自分の元の行（消した行は 2 回目の候補にならない） | 1 つに決まる。B の終わり `18:00:00` が残る |
| 両方の日を直す | 1・2 回目は無い。3・4 回目は、まだ引き合わせていない元の行のうち日を分け合う行とだけ | 分け合う元の行が無ければ足した行（1.4 節のとおり） |
| 並べ替える（AI、重なる行の入れ替え＝場面 c） | 1 回目で、字を運んだ元の行 | 1 つに決まる。名前・時間帯と時刻の組はずれず、入れ替えた順で書く（`IMPS-2116`） |
| AI が日だけの字を渡す | 3・4 回目 | 日が同じ元の行が 2 つあるときだけ、`AT-71` の並びで先の行（注の ⚠️） |

⚠️ 2 回目の候補が 2 つ以上になるのは、命令の 1 つの列の字が、2 つの元の行の同じ列の字と同じときだけである。  
2 つの元の行のうち触っていない行は 1 回目で自分の命令の行に取られるので、2 回目に残る候補は、消した行か、同じ字を持つ別の直した行である。  
そのときは `AT-71` の並びで先の行を採る。

### 12.2 確かめ（直した後）

結果は 13 節に書く。

---

## 13. 確かめ（12 節を当てた後）

| 検査 | 結果 |
| --- | --- |
| `bash .claude/skills/spec-graph-check/check.sh` の最後の行 | `FAILURES ABOVE -- red: 25 37 55 58 66 85`（本 CR の前と同じ 6 つ。新しい赤 0） |
| 同じ、`tables=` の行 | `tables=413  figures=33  rows=3873  uids=239` |
| 検査 108 | `OK   check 108: no new pronouns in the outward texts (157 in 13 files at or under the baseline)` |
| `npm run gen:check` | 図の段と MSPDI の XSD を除き OK |
| `npm run typecheck` | 0 で終わった |
| `npx vitest run` の `cr-649`・`fr-021-a-carried-leaf…`・`cr-923-every-exception-day…`・`cr-605-cm-39…` | `Test Files  4 passed (4)`、`Tests  147 passed (147)` |

⭐ Verifier の確かめ（頭 `63e1f079`、20 の場面）の後、`IMPS-910` の注に ⚠️ を 2 つ足した —— 元の字が時刻を持たない文書では、日を打った列の字が消した元の行の字と同じになり、2 回目で消した元の行と引き合う。  
2 つの行の日を入れ替えたとき、または消した元の行の日へ別の行の両方の日を動かしたときは、相手の元の行と引き合い、日の同じ列は相手の元の行の時刻になる（12.1 節の表の「分け合う」の場合）。
