# CR-932 —— AI が読む文と仕様の文を、BGQA122 の答えに合わせる

> 状態: ⭐ **仕様を当てた。コードの直しは 5 節の形で Implementer が当てる。**  
> —— 2026-12-27、Projects の Designer のスレッド「AI が読む文と仕様の文を直す」。  
> 枝: `claude/project-thread-nalbgg`。  
> PR 256（`CR-931`）の枝 `claude/project-thread-ijgi3j` の頭 `e0516a78` から切った。  
> PR 256 の枝への draft。  
> PR 251 と PR 256 の後に取り込む。  
> 材料: オーナーの答え入りの GQA `/mnt/project-files/goodrelax-qa-b122-answered.md`（BGQA122 の問 4〜8・11・12）、`/mnt/project-files/b-derived-calendar/report.md`（問 4 の測り）、PR 259 の本文（`UD-6` で残す 11 個の関数）。  
> 新しい ID: `CR-932` だけ。  
> `CR-932` は、2026-12-27 10:40 UTC に、開いているすべての PR の変わったファイルの名と、本枝の木の検索で 0 件だった。  
> 新しい外の名: `openAsQuestion` の 1 つだけ（`importDocument` の答えの `pendingQuestion` の値。オーナーが BGQA122 の問 11 の a で認めた）。  
> 表・行・要求・設定値・知らせの行は 1 つも足さない。付録 A.3 の `OPQ-23` は、AI が書く形を答えで決め、`GRS` が書く形だけに絞って残した（13 節）。  
> スキーマの形とデータの形は変えない（`GRS JSON` のキーと型、命令の欄、`Agent API` の名と型。`pendingQuestion` の型は `string` のまま）。  
> 残る問い: 0。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-007`（AI と働く）—— AI が読む説明（`readDelayDiagnosis`・`importNotApplied`・`pendingQuestion`・`replaceCalendarRules` の `exceptions`・`GRS JSON` のスキーマの 3 か所）が、`GRS` の動きと事実に合う。  
AI は、遅れの日数とイナズマ線の違いを言え、思いがけない失敗を「人が取り消した」と読み違えず、人に出ている面を値だけで言い当て、時差の付いた例外日をそのまま送れる。
- `FR-054`・`FR-057`（交換相手の稼働日と日時）—— MS Project の派生カレンダーの扱い、既定の終了時刻 `00:00:00` の書き方、スロープの日の数え方を、仕様が 1 通りに言う。
- `FR-156`・`FR-019` —— 時刻を表示しないときの日の列と、ハイライトボックスを消したときの線先の帯を、仕様が 1 通りに言う。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・食い違い）、**R3**（一意に読める）、規則 02 の 1 節（`impact.py`・`induced.py`、2 節に結果）、規則 10（版、4 節）。

出たこと（食い違い）:  
問 4 —— `IMPS-762` は「継承を解くのはインポートの仕事（`FR-023`）」と書き、`FR-023` もコードも継承を解かず、`working-calendar.ts` の注は「インポートが解く」と書いていた。  
測り（材料の report）で MS Project の形では稼働日が 1 日もずれないと分かったので、`IMPS-762` を「インポートも解かない」に直し、`IV-17` の「解いた」を「選んだ」に替えた。  
問 5 —— `UC-012` の手順 6 と `RJ1` は「今の文書を返す」と書き、表 T-400 の `AV-2`・`AV-3` とコードと試験は刻印を返す。上位の表に合わせて `UC-012` を直した（8.1 の `SCN-46`・`SCN-47` は既に刻印と書く）。  
問 11 —— 表 T-400 の `AV-15` と `AM-8` と表 T-035 の `AG-12` の ⑥ は、`importDocument` が出す問いを「合流の 3 択 `U-61`」と書いていた。3 択を問う面は `Open As Dialog`（`U-56`）なので、3 か所とも直した（`_assets/design-mcp-relay.md` の同じ言い方も直した）。

出たこと（一意に読める）:  
問 7 の #1 —— 既定の終了時刻が `00:00:00` の文書の終了の書き方を、付録 A.3 の `OPQ-23` が未決にしていた。答え（AI がタスクの終了を書くときは翌日の `00:00:00`）を `IMPS-909` とスキーマの説明に書いた。`GRS` 自身が日単位で書く終了は、日で読む読み手がずれるので今どおりとし、`OPQ-23` をその形だけに絞って残した（13 節）。  
問 7 の #5 —— `IMPS-734` は「目盛と日時を見せる基準で見せる」とだけ書き、時刻を表示しないときの日の列を言わなかった。  
問 7 の #7 —— `IMPS-833` の「タスクグループは対象のもの」は、2 つ以上の帯にまたがるハイライトボックスで 1 つに決まらなかった。

出たこと（文の決まり、規則 07）: 足した英文は代名詞（it・its・this・these・they・them・their・those）を使わない。  
足した日本語の文は主語（`GRS`）と動詞を持ち、受け身を使わない。  
問 12 の文は、オーナーの答えの文が「They」「that text」と主語の無い受け身（is refused）を名と主語のある文に直してある。CR-931 の引き合わせの文を差し込んだ所も、主語 `GRS` を書いた。

出たこと（外に出る文、Opus が厳重に確かめる所）: 変わる外の文は次の 8 つである。  
`readDelayDiagnosis` の説明（MCP の道具の説明、英語 1 文を足す）、  
`importNotApplied` の定義（用語集。MCP の説明に出る）、  
`pendingQuestion` の定義（用語集）と新しい値 `openAsQuestion` の定義、  
`replaceCalendarRules` の `exceptions` の説明（命令のスキーマ）、  
`GRS JSON` のスキーマの `defaultFinishTime`・`toTime`・`startSlopeCalendarDays`・`finishSlopeCalendarDays` の説明。  
新しい外の名は `openAsQuestion` の 1 つだけで、キー・型は変えない。  
コードが AI へ返す英文（`importNotApplied` の `message`）は 5 節の 2 が当てる。

出たこと（OKPN・OMPV、規則 07 の R2）: `pendingQuestion` の値が `'U-61'` から `'openAsQuestion'` に変わる。  
`Agent API` 2.0.0 はまだ一度も出していない（`main` の `agent-api-members.json` の版は `2026-10-19T01:15:00Z` で、答えの鍵はまだ `asked`）ので、出した名を壊さない（4 節）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **既定の終了時刻 `00:00:00` の読みは、AI が書くマイルストーンでないタスクの終了（`Task.finish`）だけに当てる**（13 節で絞った）。  
マイルストーンの開始と終了は、マイルストーンの日の `00:00:00` で書く —— 開始の側は瞬間の日に落ちる（`IMPS-766`）ので、翌日の `00:00:00` で書くとマイルストーンが翌日へ動いて見える。  
`GRS` が日単位で書く列（人が入れた日・基準日・実績・マイルストーン）は今どおりで、1 日も動かない。
2. ⭐ **24 時間稼働のカレンダーの書き方（`00:00:00`〜`00:00:00` の 1 本）を、`toTime` の説明に 1 文足した。**  
問 7 の #1 の「困ること」が挙げた 2 つ目の点で、`IV-24` とコードが既に 24 時間の 1 本と読む（動きは変わらない）。
3. ⭐ **スロープの 2 列の英語の説明は、「1 日に満たないタスクには付かない」を、コードの判じ（開始の日付から終了の日付までの暦日、`IV-12`）に合わせて「同じ日付に始まり終わるタスクは 0 だけを持てる」と書いた。**  
10:00 に始まり翌日 02:00 に終わるタスクは 1 日に満たないが、日付の差は 1 なので、スロープを 1 まで持てる。  
日本語の説明は、オーナーの文「暦日で数える。1 日に満たないタスクには付かない」をそのまま書き、続けて同じ判じを書いた。
4. ⭐ **問 8 の `cause` は、思いがけない失敗のとき省く**と、表 T-400 の `cause` の説明に書いた（CR-927 が決め、`OP-20` に書いてある扱い）。
5. ⭐ **用語集の `importNotApplied` と `pendingQuestion` の定義も、表 T-400 と同じ中身に直した。**  
定義は MCP の説明に使う英文で、前の文は「Difference Review Dialog」と書き、事実と合わなかった。
6. ⭐ **問 12 の文の書式**: オーナーの答えの日本語の文で、バッククォートの無い名（`fromDate`・`toDate`・`WT-6`・`unusableDate`・`Z`）に、同じ文の前の部と同じくバッククォートを付けた。字は変えていない。  
出典の括弧は、CR-931 の引き合わせの文を差し込んだので「CR-919・CR-920・CR-931」とした。
7. ⭐ **`AG-12` の ⑥（表 T-035）と `_assets/design-mcp-relay.md` の「合流の 3 択」も直した。** 指示は `AV-15` だったが、同じ面を指す同じ誤りなので 1 回で直した。
8. ⭐ **問 4 の答え「ずれなければ、継承は解かないに直して閉じる」を、MS Project が書く形の測りで読んだ**（BOSS-Coordinator の判断。オーナーには 2026-12-27 19:18 JST に知らせ、違えば言ってほしいと書いた。答えはまだ無い）。  
測りの数: MS Project が書く形（プロジェクトカレンダーは基本カレンダー、派生カレンダーは資源のカレンダーだけ）では 14 日中 0 日のずれだった。  
プロジェクトカレンダーが派生カレンダーを指す形では、子が曜日を 1 つだけ持つと 14 日中 7 日、子が 7 曜日を全部持つと 14 日中 1 日ずれる。子が曜日を持たないと `IV-17` で断る。  
MS Project はこの形を書かない（材料の report の「根拠」の節）。  
覆すとき: 派生を指すファイルも「ずれる」と読むなら、材料の report の案 1（インポートでプロジェクトカレンダーだけ継承を平らにする、仕様 1 行・コード 1 ファイル・試験で約 2 時間）を β に入れ、`IMPS-762` の 2 文目と `IV-17` の 3 つ目の ⚠️ を書き直す。

---

## 1. 対応

### 1.1 仕様の文

| # | 問 | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- | --- |
| 1 | 問 4（DFC-3583） | 最後の文を「遡らない」と「インポートも継承を解かない」の 2 文に替えた | 表 T-606 の `IMPS-762` | `docs/spec/spec-ch4-11.md` |
| 2 | 問 4 | `FR-054` の RATIONALE に、解かない理由（MS Project の形で 14 日中 0 日のずれ）と、派生を指すファイルの ⚠️ を足した | `FR-054` | 同じ |
| 3 | 問 4 | 「`FR-054` が解いた」を「`IMPS-762` が選んだ」に、「解かれなかった」を「選ばれなかった」に替え、曜日の無い派生カレンダーを断る ⚠️ を足した | 表 T-220 の `IV-17` | `docs/spec/spec-ch6-7.md` |
| 4 | 問 5（DFC-3681） | 手順 6 を「受理したことと適用した後の刻印」、`RJ1` を「受理しなかった理由と今の刻印」に替えた | `UC-012` | `docs/spec/spec-ch1-3.md` |
| 5 | 問 6（DFC-2214） | 説明に 1 文（日本語）・2 文（英語）を足した | 表 T-107 の `AM-19` | `docs/spec/_source/agent-api-members.json` |
| 6 | 問 8 | `importNotApplied` の説明に「途中で思いがけない理由で失敗した」を足し、`cause` の説明に「思いがけない失敗では省く」を足した | 表 T-400 の `AV-4`・`AV-3` | 同じ |
| 7 | 問 11（DFC-3724） | `pendingQuestion` の説明を `openAsQuestion`（`U-56`）と `aiOpenFileQuestion`（`QN-17`）に替えた。`AM-8` の「合流の 3 択（`OP-3`、`U-61`）」を「開き方の 3 択（`OP-3`、`Open As Dialog`（`U-56`））」に替えた | 表 T-400 の `AV-15`、表 T-107 の `AM-8` | 同じ |
| 8 | 問 11 | ⑥ の「合流の 3 択 `U-61` —— 規則は `FR-022`」を「開き方の 3 択 `Open As Dialog`（`U-56`） —— 規則は `OP-3`」に替えた | 表 T-035 の `AG-12` | `docs/spec/spec-ch4-15.md`、`docs/spec/_assets/design-mcp-relay.md` |
| 9 | 問 8・問 11 | `reasonImportNotApplied` と `pendingQuestion` の定義を直し、`openAsQuestion` の項を足した | — | `docs/spec/_source/glossary.json` |
| 10 | 問 12 | `exceptions` の説明を答えの文に替え、「一覧の同じ位置の例外日」の所を CR-931 の 4 回の引き合わせの文に替えた | 表 T-108 の `CM-39` | `docs/spec/_source/document-commands.json` |
| 11 | 問 7 #1（DFC-2697） | `defaultFinishTime` が `00:00:00` の文書で、AI が書くタスクの終了の形と、`GRS` の読み方と、`GRS` が書く列は今どおりであることを 3 文足した（13 節で絞った） | 表 T-641 の `IMPS-909` | `docs/spec/spec-ch4-13.md` |
| 12 | 問 7 #1 | 未決の印の文を消し、印を `IMPS-909` の 3 文目へ移した | `FR-054` | `docs/spec/spec-ch4-11.md` |
| 13 | 問 7 #1 | 問いを「`GRS` が日単位で書く終了の形」に絞った（AI が書く形は決まった） | `OPQ-23` | `docs/spec/A-appendix.md` |
| 14 | 問 7 #1 | `defaultFinishTime` と `toTime` の説明（日本語と英語）に 1 文ずつ足した | `AT-155`・`AT-162` | `docs/spec/_source/erd.json` |
| 15 | 問 7 #2（DFC-2693） | スロープの 2 列の説明（日本語と英語）に暦日の数え方を足した | `AT-40`・`AT-41` | 同じ |
| 16 | 問 7 #5（DFC-2766） | 時刻を表示しない間の日の列を 1 文足した | 表 T-603 の `IMPS-734` | `docs/spec/spec-ch4-11.md` |
| 17 | 問 7 #6（DFC-2705） | 注の導きの文を「決めたときの `S-298` に合わせた値で、`S-298` に合わせて動かさない」に替えた。値（9.6・19.2）は変えない | 表 T-206 の `S-360`・`S-361` | `docs/spec/_source/settings.json` |
| 18 | 問 7 #7（DFC-3506） | 2 つ以上の帯にまたがるハイライトボックスの線先の帯を 1 文足した | 表 T-624 の `IMPS-833` | `docs/spec/spec-ch4-12.md` |
| 19 | 小さい足し（PR 259、`CR-921` の波 2b） | `UF-51` は、`UD-6` で残す 11 個の関数の名と、残す理由を「ブラウザーの値を読む」と「殻の生成表を読む」の 2 種に分けて書き直した（`fault` は `FileStoreFault` を組み立てるだけ）。`UF-25` は、`PI-15` の入口を通る `emptyChangeWatchers` と型 `ChangeWatcher`・`Registration`・`ChangeWatchers` を役に書いた。`UF-161` は、`zoomStepAndBounds` の文を外し、場所の決まりと拡大の刻みと幅（`S-96`〜`S-98`・`zoomStepAndBounds`）を `UF-286` が持つと書いた（頭 `efbf5789`） | 表 T-075 の `UF-51`・`UF-25`・`UF-161` | `docs/spec/spec-ch5-01.md` |
| 20 | 小さい足し（PR 263、`CR-921` の波 3a） | ページの最初の文の鍵を起動ごとの鍵と照らすとき、時間の差が出ない比べ方で照らす 1 文を戻した。PR 263 で `UF-245` の行が消え、この安全の決まりが仕様から抜けていた（コードには残っている。頭 `efbf5789`） | 表 T-075 の `UF-187` | 同じ |

新しい文（全文。外に出る文と、要の文だけ）:

`IMPS-762` の最後の 2 文:

> `GRS` は、`Calendar.baseCalendarUid` を遡らないこと —— 描くたびに遡ると同じ答えを毎フレーム作り直すことになる。  
> インポートするとき（`FR-023`）も、`GRS` は、`Calendar.baseCalendarUid` の継承を解かないこと —— `GRS` は、プロジェクトカレンダーが並べる曜日と例外日だけを数え（`_assets/fig-erd-detail.md` の `AT-66`）、`baseCalendarUid` を読んだ字のまま書き戻す。

`IV-17`:

> `01-04-requirements.md` の 表 T-606 の `IMPS-762` が選んだプロジェクトカレンダーが、稼働する曜日を 1 つ以上持つこと。  
> ⚠️ 選ばれなかったカレンダーは対象外 —— 数え上げに使わないカレンダーは、稼働する曜日を 1 つも持たなくてよい。  
> ⚠️ `GRS` は継承（`baseCalendarUid`）を解かないので、曜日を 1 つも持たない派生カレンダーをプロジェクトカレンダーに指すファイルも、本行で断る

`AM-19` に足した文（英語、AI が読む）:

> delayWorkingDays counts the working days from the planned date that progressStatus names (the planned finish, the planned start or the planned resume date) to the status date. The Progress Line on the screen shows a different amount: the task with the most delayWorkingDays can differ from the task where the Progress Line bends furthest to the left of the status date.

同じ所の日本語: 「遅れの日数 `DX-10` は、予定の日から数えた量で、画面のイナズマ線の凹みとは別である —— …」（答えの文をそのまま頭に置き、`delayWorkingDays` と頂点（表 T-022）の関係を続けた）。

`AV-4` の `importNotApplied`（答えの文のまま）:

> GRS はインポートを文書に反映しなかった（人が取り消した・開く途中だった・検証を通らなかった・途中で思いがけない理由で失敗した）

`CM-39` の `exceptions` の英語の説明（AI が読む）:

> The complete list of exception days after the edit. fromDate and toDate each take a day (YYYY-MM-DD) or a date-time (YYYY-MM-DDTHH:MM:SS); GRS drops a Z, an offset or fractional seconds and keeps the day. fromDate and toDate also take the text that an exception of the calendar already holds in the same property. GRS writes fromDate as 00:00:00 and toDate as 23:59:00 of the given day, whatever time the command gives. GRS pairs the exceptions of the list with the exceptions that the calendar already holds, each held exception at most once, in four rounds. In each round, GRS takes the exceptions of the list still unpaired in the order given and pairs each with the first unpaired held exception, in the order of the calendar, that meets the condition of the round: in the first round, fromDate equals the held fromDate and toDate equals the held toDate as text; in the second round, fromDate equals the held fromDate or toDate equals the held toDate as text; in the third round, fromDate and toDate fall on the same days as the held fromDate and the held toDate; in the fourth round, fromDate falls on the same day as the held fromDate or toDate falls on the same day as the held toDate. When a date falls on the same day as the same date of the paired held exception, GRS keeps the held text, so neither the order of the list nor a deleted exception changes the text of another held exception. GRS refuses any other text with unusableDate.

頭の 4 文と最後の 1 文はオーナーの答えの文のまま、間の 3 文は CR-931 の文のままである（答えの文の「When the day equals the day of the text that the exception at the same place in the list already holds, GRS keeps the held text.」を替えた）。

`IMPS-909` に足した 3 文（13 節で絞った後）:

> `GRS` は、刊行するスキーマの `defaultFinishTime`（`_assets/fig-erd-detail.md` の `AT-155`）の説明で、`Project.defaultFinishTime` が `00:00:00` の文書に `GRS JSON` を書く者（AI）へ、マイルストーンでないタスクの終了（`Task.finish`）を終わる日の翌日の `00:00:00` で書き、マイルストーンの開始と終了をマイルストーンの日の `00:00:00` で書くよう言うこと —— `00:00:00` を 24:00（その日の終わり）と読む約束は、時間帯の `toTime`（`AT-162`）と同じである（タスクの終了は BGQA122 の問 7 の #1 の利用者の判断、マイルストーンの形は BGQA123 の問 7 で確かめている席の判断）。  
> `GRS` は、書く者が翌日の `00:00:00` で書いたタスクの終了を、`FR-054` の 表 T-606 の `IMPS-766` のとおり終わる日の終わりと読むこと。  
> `GRS` は、`GRS` が日単位で決める列（人が入れた日・基準日・実績・マイルストーン）に前の 2 文を当てず、本行の 2 文目の既定の終了時刻を今どおり付けること —— `Project.defaultFinishTime` が `00:00:00` の文書で `GRS` が書く終了の形は、まだ決めていない（未決: OPQ-23）。

スキーマの説明（英語、AI が読む。足した所だけ）:

> `defaultFinishTime`: When defaultFinishTime is 00:00:00, 00:00:00 means 24:00, the end of the day: write the finish of a task that is not a milestone as 00:00:00 of the day after the last day, and GRS reads the finish as the end of the last day; write the start and finish of a milestone as 00:00:00 of the milestone's day.  
> `toTime`: A working time from 00:00:00 to 00:00:00 covers the whole day, so a calendar that works around the clock gives each working weekday one working time from 00:00:00 to 00:00:00.  
> `startSlopeCalendarDays`・`finishSlopeCalendarDays`: GRS counts calendar days from the start date to the finish date, and startSlopeCalendarDays plus finishSlopeCalendarDays stays within the calendar days, so a task that starts and finishes on the same date holds 0 in both keys.

`IMPS-734` に足した文:

> 時刻を表示しない間（`FR-158`）、`GRS` は、日付の目盛と、予定バー・実績バーを置く日の列を、見せる基準がスケジュールデータのタイムゾーンと違っても、スケジュールデータのタイムゾーンの日とすること —— 時刻を出さないときは書いた日付そのものを読むので、書いた日付が別の日の列に立つと読み違える（利用者の判断）。

`IMPS-833` に足した文:

> ハイライトボックスが 2 つ以上のタスクグループの帯にまたがるとき、`GRS` は、書き換えた自由点のタスクグループを、吸着した点（`_assets/fig-erd-detail.md` の `AT-167`）が立つ帯のタスクグループとすること（利用者の判断）。

用語集の英語の定義（MCP の説明に使う）:

> `reasonImportNotApplied`: GRS did not apply the import: the person canceled the import, an open was in progress, the document did not pass validation, or the import broke partway for an unexpected reason and changed nothing in the document.  
> `pendingQuestion`: Which question GRS put to the person: openAsQuestion, the choice in the Open As Dialog of how to open the handed document, or aiOpenFileQuestion, the question about opening a file.  
> `openAsQuestion`（新しい項）: The question that the Open As Dialog puts to the person: how to open the document that the AI handed over, by replace, merge or overlay as the baseline.

### 1.2 生成物（`npm run gen` が刷った）

`docs/spec/_assets/` の `fig-erd-detail.md`・`tbl-agent-api-members.md`・`tbl-document-commands.md`・`tbl-settings.md`・`tbl-row-id-prefixes.md`（`OPQ` の数 23 → 22）、`docs/spec/_source/` の `grs-document.schema.json`・`grs-commands.schema.json`・`source-relations.json`、`src/adapter/mcp-tool-translator/mcp-tool-descriptions.json`（`readDelayDiagnosis` の説明）、`src/adapter/screen-renderer/image-to-grs-json-prompt.json`（プロンプトが運ぶスキーマ）、`studies/82-anms-ndd-apply-plan/glossary-review/` の 2 つ（用語集の生成器が刷る）、`docs/development-records/test-inventory.md`（`npm run gen:tests`）。  
⚠️ `npm run gen` の `gen:components` と `gen:relations` は、図を描く `draw.py` がこの席に無いので図の段で止まった（CR-931 と同じ）。  
図の段より前の書き出しは済み、残りの段は 1 つずつ走らせた。  
`npm run gen:check` は exit 0。

### 1.3 試験の写し（確かめ方は弱めていない）

| 試験 | 前 | 後 | 理由 |
| --- | --- | --- | --- |
| `tests/unit/rvf-42-three-rules-on-their-owners.test.ts` の `IV_17_ONE_WORKING_WEEKDAY` | `` `FR-054` が解いたプロジェクトカレンダーが、… `` | `` `01-04-requirements.md` の 表 T-606 の `IMPS-762` が選んだプロジェクトカレンダーが、… `` | 照らす `IV-17` の文が替わった |
| `tests/contract/cr-796-s1-…`（`AG-12` の ⑥ の文を読む 1 件） | ⑥ が `U-61` を持つ | ⑥ が `U-56` を持つ | ⑥ の面の名を直した |
| `tests/contract/cr-796-s7-…`（`AV-15` の行と ⑥ の文を読む 2 件） | 行と ⑥ が `U-61` を持つ | 行が `U-56`・`openAsQuestion`・`aiOpenFileQuestion` を持つ、⑥ が `U-56` を持つ | 同じ。`AV-15` の行は照らす物を 1 つから 3 つに増やした |

振る舞いの試験（`importDocument` の答えが `'U-61'` を返すことを見る `cr-796-s1` の 99〜161 行・`cr-924` の 223 行）は、コードと一緒に 5 節の 3 が直す。

### 1.4 場面（Gherkin。Implementer の試験と Verifier が照らす場面）

```gherkin
Feature: CR-932 the texts the AI reads and the spec follow the BGQA122 answers

  Scenario: importDocument names the Open As Dialog question by openAsQuestion (AV-15, BGQA122 Q11)
    Given the person has turned on the Agent API and a document is open
    When the AI calls importDocument with a GRS JSON document and GRS shows the Open As Dialog
    Then GRS answers { isAccepted: true, pendingQuestion: "openAsQuestion", stamp } without waiting for the person
    And no answer of importDocument holds the value "U-61"

  Scenario: An import that breaks before GRS asks the person tells the AI so (AV-4, OP-20, BGQA122 Q8)
    Given the AI calls importDocument
    When the import breaks for an unexpected reason before GRS shows the Open As Dialog
    Then GRS answers a refusal with reason "importNotApplied" and no cause
    And the refusal message is "GRS did not apply the import: the import broke partway for an unexpected reason, and the import changed nothing in the document"

  Scenario: A canceled import keeps the other message (AV-4, BGQA122 Q8)
    When the person cancels the Open As Dialog of an import the AI handed over before GRS answers the AI
    Then the refusal message is "GRS did not apply the import: the person canceled the import, an open was in progress, or GRS held the import"

  Scenario: A task finish the AI writes as next-day 00:00:00 ends at the end of the last day (IMPS-909, IMPS-766, BGQA122 Q7 #1)
    Given the AI writes a GRS JSON document with Project.defaultFinishTime "00:00:00"
    And a task "Design" from "2027-01-04T00:00:00" to "2027-01-09T00:00:00"
    When the person opens the document
    Then the Plan Bar of "Design" ends at the end of 2027-01-08

  Scenario Outline: Days GRS writes by the day do not move in a document whose default finish time is 00:00:00 (IMPS-909, OPQ-23)
    Given the document holds Project.defaultFinishTime "00:00:00"
    When the person enters <what> as the day "2027-01-08"
    Then GRS writes <column> as "2027-01-08T00:00:00", as before CR-932
    And <shown> shows the same day as GRS showed before CR-932

    Examples:
      | what                       | column                         | shown                                       |
      | the finish of a task       | Task.finish                    | the finish field of the Properties Panel    |
      | the status date            | Project.statusDate             | the Status Line                             |
      | the actual finish of a task| Task.actualFinish              | the finish field of the actual              |
      | a milestone                | Task.start and Task.finish     | the milestone marker                        |

  Scenario: The day columns follow the schedule data time zone while the time of day is hidden (IMPS-734, BGQA122 Q7 #5)
    Given the schedule data time zone is UTC+09:00 and the project base time zone is UTC-08:00
    And the time of day is hidden
    And a task runs from "2027-01-04T08:00:00" to "2027-01-08T17:00:00"
    Then the Plan Bar stands from the column of 2027-01-04 to the column of 2027-01-08
    And the date ruler names the days of the schedule data time zone

  Scenario: Deleting a highlight box over two task groups drops a snapped tip on the band the tip stands on (IMPS-833, BGQA122 Q7 #7)
    Given a highlight box spans the bands of task groups "A" and "B"
    And the leader tip of a comment box is snapped to the bottom-left point of the box, on the band of "B"
    When the person deletes the highlight box
    Then the leader tip becomes a free point on task group "B"

  Scenario: GRS does not resolve the inheritance of a derived calendar (IMPS-762, BGQA122 Q4)
    Given an MSPDI whose project calendar is a derived calendar holding only Saturday as a working weekday
    When the person opens the file
    Then GRS counts the working days of the derived calendar alone
    And GRS writes BaseCalendarUID of the derived calendar back as read
```

---

## 2. 影響（`impact.py` と `induced.py`。2026-12-27、PR 256 の頭 `e0516a78`）

直す前の `induced.py`（直す行と指す先の 35 個、仕様の中の 28 個）は、輪を 3 つ出した。  
`AM-8 ↔ AV-15`、`FR-019・FR-023・FR-054・IV-17・OPQ-23`、`FD-6 ↔ IV-12`。  
3 つとも、輪の中の直す行を 1 回で書いた（`AM-8` と `AV-15` は同じ原稿の 1 回の直し、`IMPS-762`・`IV-17`・`FR-054` の注・`OPQ-23`・`IMPS-833` は同じ回、`FD-6`・`IV-12` は指すだけで本文を変えない）。

`impact.py`（2 段）の要: `IV-17` は 4 つの要求（`FR-088`・`FR-300`・`FR-054`・`FR-076`）と 表 T-064 から指される —— どれも「稼働する曜日を持たない」の判じを指すだけで、「解いた」の語を写していない（`grep -n '解いた' docs/spec` で 08-10 の担当の場面 2 件だけ、別の意味）。  
`UC-012` は 10 の要求と 8.1 の場面から指される —— 手順 6 と `RJ1` の「今の文書」を写した文は 0 件（`git grep -F '今の文書を値で'` で本文だけだった）。  
`AV-15` の `U-61` を写した仕様の文は、`AM-8` と `AG-12` の ⑥ と `design-mcp-relay.md` の 3 か所で、3 か所とも直した。

---

## 3. 変えない範囲

- 問 9・問 10（a: 足さない・今のまま）—— 差し替えた後の新しい知らせも、`RS-15` の文の変更も入れない。
- 問 7 の #3（DFC-3391 の取り下げ）・#4（DFC-711 の記録）・#8〜#13 —— 本 CR に入れない（台帳の扱いは Integrator）。
- CR-930 の低 2 —— 仕様の本文に残る「取り込み」は外に出ない文なので替えない。
- `S-360`・`S-361` の値（9.6・19.2）、スロープの列の型、`pendingQuestion` の型、`cause` の値の集合。
- MS Project の派生カレンダーを平らにする道（材料の report の案 1・案 2）は β の後の CR に回す。

---

## 4. 版（規則 10）

- **`Agent API` は 2.0.0 のまま上げない。** `pendingQuestion` の値が変わり、説明も変わるが、2.0.0 はまだ一度も出していない（`main` の版は `2026-10-19T01:15:00Z`、答えの鍵はまだ `asked`）。  
`cr-822` の試験の 2.0.0 の注と同じく、出していない版は 1 つの CR の中で 1 度だけ動き、最後の形を持つ。  
指紋（`cr-822` の `callShapeOf`）は `meaning` と `carries` を外し、`pendingQuestion` の型は `string` のままなので、指紋は変わらない（`cr-822` は緑、9 節）。  
改訂の台帳 `agent-api-revisions.json` に行を足さない。
- **`GRS JSON` の形式の版は 1.1.0 のまま上げない。** スキーマの説明だけが変わり（規則 10 ではパッチ）、1.1.0 もまだ出していない（`main` の `grs-json-changes.json` は行を持たない）。
- `grsApp`・`grsRelay` の版の bump（検査 85）は、`mcp-tool-descriptions.json` とスキーマの説明が変わったので、取り込みのときに Integrator が打つ。

---

## 5. Implementer が直す所（コード）

| # | 問 | ファイル:行 | 直すこと |
| --- | --- | --- | --- |
| 1 | 問 4 | `src/entity/document-model/schedule/working-calendar.ts:123` | 注 `// Why: baseCalendarUid is not walked; the import resolves inheritance once instead of every frame.` を、`// Why: baseCalendarUid is not walked, and the import does not resolve it either: MS Project points the project at a base calendar.` の筋に替える（`IMPS-762`）。動きは変えない |
| 2 | 問 8 | `src/adapter/agent-api-endpoint/agent-api-members.ts:1154`（`importLandingOutcome`） | `message` を 2 つに分ける。思いがけない失敗（人に問う前に取り込みが壊れた）のときは `'GRS did not apply the import: the import broke partway for an unexpected reason, and the import changed nothing in the document'`、ほかの 3 つの訳のときは `'GRS did not apply the import: the person canceled the import, an open was in progress, or GRS held the import'`。<br>⚠️ 今の道（CR-927）は、人に問う前の失敗でも `road(...)` が `false` を返し、取り消しと見分けない。`ImportLanding` に失敗を見分ける値を足すなど、内側だけで見分ける（外の型 `Refusal` は変えない、`cause` は付けない）。<br>CR-930 の 4.2 の同じ行の直し（`did not land` → `did not apply`）は、本行の 2 つの文で 1 回に当てる |
| 3 | 問 11 | `src/adapter/agent-api-endpoint/agent-api-members.ts:117`（`AskedSurface`）・`:515`・`:1180`、`src/framework/single-html-shell/document-file-flow.ts:906`（`ASKED_MERGE_SURFACE`）・`:910`・`:916`・`:922`・`:936` | `pendingQuestion` に入る値を `'U-61'` から `'openAsQuestion'` に替える。定数の名 `ASKED_MERGE_SURFACE` は、面の名でなく問いの名を持つので、`OPEN_AS_QUESTION` の筋に替える（`requestOpenFile` の `OPEN_FILE_QUESTION` と対）。<br>試験: `tests/contract/cr-796-s1-calls-that-wait-on-a-person-return-at-once.contract.test.ts` の 94〜161 行（`'U-61'` を期待する 4 か所と型）、`tests/contract/cr-924-a-merge-keeps-the-open-documents-profile-and-settings.contract.test.ts:223`。1.4 節の初めの場面を足す |
| 4 | 問 7 #1 | （コードの書き手は変えない —— `textOfFinishSide` ほかはそのまま） | ⛔ `textOfFinishSide` を直さない（13 節）。<br>1.4 節の 4・5 番目の場面の試験を足す —— 4 番目は AI が書いた翌日の `00:00:00` の終了を予定バーが終わる日の終わりで描くこと、5 番目は `defaultFinishTime` が `00:00:00` の文書で、人が入れた終了・基準日（`field-commit.ts:669`）・実績の終了・マイルストーン（`place-task.ts:54`・`item-grab.ts:520`・`task-plan-actual.ts:519`）が今どおり入れた日の `00:00:00` で書かれ、見える日が動かないことを固める（動いてはならない所の試験） |
| 5 | 問 7 #5 | （コードは今の動きのまま —— `schedule-layout.ts` の `dayReaderFor` が日程データの側で置く） | 1.4 節の 6 番目の場面の試験を 1 本足す |
| 6 | 問 7 #7 | `src/use-case/edit-document/edit-task.ts:293` 付近と `edit-annotation.ts:435-455`（`IMPS-833`） | ⏸ 1/4 の後（オーナーの答えの推奨のとおり、決めるだけで、コードは 1/4 の後）。ハイライトボックスを消すとき、自由点のタスクグループを吸着した点が立つ帯のものにする。1.4 節の 7 番目の場面 |
| 7 | 問 5・6・12、問 7 #2・#6 | — | コードは変えない（問 5 はコードが表 T-400 のとおり、問 6 は `mcp-tool-descriptions.json` を `npm run gen` が刷った、問 12 は CR-920 のコードが既に受ける、#2・#6 は説明と注だけ） |

---

## 6. ほかの PR・スレッドとの関わり

- PR 251（`CR-930`）・PR 256（`CR-931`）—— 本 CR は PR 256 の上にある。`CM-39` の `exceptions` の文は、PR 256 の 4 回の引き合わせの文を含む。
- PR 259（`CR-921` の波 2b）—— PR 259 の本文が挙げた表 T-075 の直しを、本 CR が 3 行とも入れた: `UF-51` の 11 個の関数と 2 種の理由、`UF-25` の役、`UF-161` の役（1.1 節の 19 番）。
- PR 263（`CR-921` の波 3a）—— PR 263 が `UF-245` の行を消したので、鍵を時間の差が出ない比べ方で照らす決まりを表 T-075 の `UF-187` に戻した（1.1 節の 20 番）。
- CR-933（名前の対応表）—— `glossary.json` の 3 項（`reasonImportNotApplied`・`pendingQuestion`・新しい `openAsQuestion`）に触った。`components.json`・`published-entries.json` には触っていない。
- 問 13（PR 247、`CR-929`）は本 CR に入れない。

---

## 7. 台帳の候補（Integrator が書く）

- `rulings.md`: BGQA122 の問 4・5・6・7（#1・#2・#5・#6・#7）・8・11・12 の答え（a）を 1 行ずつ。`openAsQuestion` の名の裁定は問 11 の a。用語集の `openAsQuestion` の `checkedBasis` に、その JDG を足す。
- `defects.md`: DFC-3583・DFC-3681・DFC-2214・DFC-3724・DFC-2697・DFC-2693・DFC-2766・DFC-2705 を「仕様を当てた（CR-932）」、DFC-3506 を「決めた。コードは 1/4 の後」。
- `pending-decisions.md` の `PND-938`（`OPQ-23` と同じ問い）を、`OPQ-23` と同じく「AI が書く形は決めた。`GRS` が書く形は残す」に絞る。
- `defects.md` に新しい行の候補: 「終了の側の列（`Task.finish`・`Task.actualFinish`・`Task.stop`・`Project.statusDate`）を字の日付（`dayOf`）で読む読み手が、`IMPS-766` の『終了の `00:00:00` は前の日の終わり』と合わない。MS Project から来た `00:00:00` の終了と、AI が `IMPS-909` で書く翌日の `00:00:00` の終了で、依存線の端・スロープの判じ・実績の長さ・基準日の検索が 1 日ずれる。場所: `working-calendar.ts:405`（`actualLastDay`）、`schedule-geometry.ts:517`・`540`・`553`・`694`、`item-grab.ts:193`・`540`、`input-command-translator.ts:767`、`task-appearance.ts:26`、`schedule-invariants.ts:715`、`delay-fix-methods.ts:584`・`701`・`838`、`schedule-search.ts:157`、`edit-project.ts:123`（PR 264 の Reviewer の M2）」。

---

## 8. 確かめ（本 CR の Designer が走らせた、頭 `b9b85135`）

| 検査 | 命令 | 要約の行 |
| --- | --- | --- |
| spec-graph-check（直す前、`e0516a78`） | `bash .claude/skills/spec-graph-check/check.sh` | `FAILURES ABOVE -- red: 25 37 55 58 66 85` |
| spec-graph-check（直した後） | 同じ | `FAILURES ABOVE -- red: 25 37 55 58 66 85`（直す前と同じ 6 つ） |
| 輪（直した後） | `python .claude/skills/spec-graph-check/induced.py …`（2 節の物に `AG-12` を足した 29 個） | `cycles in the induced graph: 2`（`AG-12・AM-8・AV-15・AV-4・FR-019・FR-023・FR-054・IV-17` の 8 と `FD-6 ↔ IV-12`）—— どちらも本 CR が 1 回で書いた物か、指すだけの物である |
| 生成物 | `npm run gen:check` | exit 0 |
| 全試験 | `npx vitest run --reporter=dot` | `Test Files  915 passed (915)`、`Tests  72124 passed \| 52 expected fail \| 24 skipped \| 10 todo (72210)` |
| 型検査・組み立て | `npm run typecheck`・`npm run build` | どちらも exit 0（`dist/` は commit しない） |
| 注の決まり（直した試験 3 本） | `python .claude/skills/spec-graph-check/check-comment-rules.py --file <path>` | 3 本とも `baseline for this file: 0; held now 0` |

途中で出た赤 2 つは直した: 46（`FR-054` の注の括弧の中の文末）と 71（試験の写しを直した後の `npm run gen:tests`）。  
25・37・55 は PR 243 の積みの赤、58 は基準のブラウザ `msedge` が無い席の赤、66 と 85 は性能の待ちと版の bump（Integrator の持ち場）で、CR-931 の記録と同じである。

---

## 13. Reviewer の所見への答え（PR 264、頭 `b9b85135`、`/mnt/project-files/b-pr264-review/findings.md`）

| 所見 | 答え |
| --- | --- |
| 中 1 問 4 の読み | ③ の 8 に、BOSS-Coordinator の判断として、測りの数と覆し方を足した。`FR-054` の RATIONALE の「利用者の判断は『ずれなければ…』」を、測りの数（MS Project の形で 0 日、派生を指す形で 7 日、MS Project はこの形を書かない）に替えた |
| 中 2 `IMPS-909` で日の読み手がずれる | `IMPS-909` を、AI が書くマイルストーンでないタスクの終了（`Task.finish`）だけに絞った。`GRS` が日単位で書く列（人が入れた日・基準日・実績・マイルストーン）は今どおりで、コードの書き手は直さない（5 節の 4）。スキーマの `defaultFinishTime` の説明も同じ範囲に絞った。`GRS` が書く形は `OPQ-23` に絞って残した。1.4 節に、動いてはならない所の場面（Scenario Outline の 4 行）を足した |
| 低 1 スロープの日本語の 2 文 | 直さない。前の文はオーナーの文で、後の文が判じを言い切る。直すならオーナーに一言断る（BOSS-Coordinator へ渡す） |
| 低 2 `S-360`・`S-361` の「利用者の判断」の位置 | 「値を保つ」の所だけに付け、理由の文は設計の読みとして後ろへ回した |
| 低 3 `importDocument` の MCP の説明が `openAsQuestion` を名指さない | 直さない（前からの形で、説明の文を増やす直しになる）。β の後の候補 |
| 低 4 `pendingQuestion` の「the handed document」 | `openAsQuestion` の定義と同じ「the document that the AI handed over」にそろえた |

### 13.1 `GRS` が書く形を β に入れるときの作業量（入れない場合の案）

- 入れるには、上の `defects.md` の候補の読み手（約 16 か所）を `finishSideDayFrom`（`IMPS-766`）へそろえ、その後で `textOfFinishSide` が `00:00:00` を翌日の `00:00:00` で書くようにし、マイルストーンの終了の 3 か所を `textOfStartSide` の時刻にそろえる。コードと試験で 3〜5 時間、全体試験に載せる要がある。
- 入れない案（本 CR）: `GRS` が書く形は今どおりで、人が入れた日・基準日・実績・マイルストーンの見える日は 1 日も動かない。AI が書く翌日の `00:00:00` は、予定バーでは正しく終わる日に描くが、上の読み手ではずれが残る（MS Project から来た `00:00:00` の終了と同じ、前からのずれ）。

### 13.2 確かめ（13 節を当てた後）

| 検査 | 要約の行 |
| --- | --- |
| `bash .claude/skills/spec-graph-check/check.sh` | `FAILURES ABOVE -- red: 25 37 55 58 66 85`（直す前と同じ 6 つ） |
| `npm run gen:check` | exit 0 |
| `npx vitest run`（直した試験の写し 3 本と `cr-822`） | `Test Files  4 passed (4)`、`Tests  77 passed (77)` |
| `npx vitest run`（付録・用語集・設定・スキーマ・プロンプト・既定の終了時刻を読む 59 本） | `Test Files  59 passed (59)`、`Tests  2142 passed (2142)` |

---

## 14. 残りの課題

- 画像から日程を作るプロンプトの本文（`src/adapter/screen-renderer/image-to-grs-json-prompt.json`）は「終了の側の日は `project.defaultFinishTime` を付ける」と言い切るので、`Project.defaultFinishTime` が `00:00:00` の文書では、マイルストーンでないタスクの終了を翌日の `00:00:00` で書くよう言うスキーマの説明（`IMPS-909`）と食い違う —— プロンプトの本文を直す CR を別に起こす（本 CR は触らない）。
