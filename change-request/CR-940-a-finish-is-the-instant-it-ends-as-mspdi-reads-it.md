# CR-940 —— 終わりは「終わる瞬間」で持ち、MSPDI と同じく読み書きする（既定の終了時刻 `00:00:00` の文書の 1 日ずれ、`OPQ-23` を閉じる）

> 状態: ⭐ **仕様の側を当てた（コードと試験の振る舞いは替えていない）。** コードは 5 節の対応表のとおり、次の Implementer の席が当てる。  
> —— 2026-12-28、Projects の Designer のスレッド「終了日の 1 日ずれを図で整理する」。  
> 枝: `claude/project-thread-0qj6u4`。PR 283 の頭 `8293ec40` から切った（`CR-937` の PR 284 の頭 `674e7509` の中身に、UseCase と遅延診断の名の直しが加わった木）。  
> 当てる裁定: オーナーの答え「日程・時刻の考え方はMSPDIに合わせる。」（2026-12-28 01:12 JST、GQA BGQA124 への答え。台帳の行は統合役が書く）、`JDG-4913`・`JDG-4914`（BGQA123 の問 6・7「β版の前に直す」）。前からの裁定 `JDG-1205`（終了の側は既定の終了時刻）・`JDG-1456`（予定バーは終了日の列まで塗る）・`JDG-1621`・`JDG-1710`（マイルストーンは終業の時刻）・`JDG-1714`（終わりの `00:00:00` は字面どおりの瞬間）・`JDG-3342`（時間帯の終わりの `00:00:00` は 24:00）。  
> 材料: `/mnt/project-files/bgqa124/goodrelax-qa-b124-finish-day-boundary.md`（図と測り）、`/mnt/project-files/bgqa124/repro/`（一時の試験と測った値）。  
> 新しい ID: `CR-940` だけ。`CR-940` は、2026-12-28 に、PR 283 の頭の木（`git grep -l "CR-940" 8293ec40`）、開いているすべての PR（`gh api search/issues -f q='repo:GoodRelax/gr-scheduler is:pull-request CR-940'` が 0 件）で 0 件だった。  
> 新しい外の名: 0。外に出る文は 5 つ変わる（7 節）: `GRS JSON` のスキーマの `defaultFinishTime` の説明、用語集の `defaultFinishTime` の定義、MCP の `schemaNotes` の元になる `GRS JSON notes` の 2 文、画像から日程を作るプロンプトの 1 文（英語・日本語）、案内のページのプロンプトの写し。  
> 表・行・要求・設定値・知らせの行は 1 つも足さない。付録 A.3 の `OPQ-23` を閉じて消す。  
> 残る問い: 0。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-004`（構造化データとして出し入れし、情報を落とさない）—— MS Project のファイルと AI が書いた `GRS JSON` が持つ「終わり `00:00:00`」を、`GRS` が MSPDI と同じく前の日の終わりと読み、`GRS` が書く値も MSPDI と同じ形になる。往復で日がずれない。
- `GL-008`（描いた形を直接掴んで動かす）—— マイルストーンを動かした日が、菱形のどちらの半分を掴んでも、離した列の日になる。
- `GL-009`（遅延診断）—— 基準日線のボタンで置いた基準日を、遅延診断が前の日と読まない。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・食い違い）、**R3**（一意に読める）、**R2** の **OKPN**・**OMPV**（`erd.json` の `defaultFinishTime` の説明）、規則 02 の 1 節（`impact.py`、2 節）、規則 10（版、10 節）。

出たこと（一意に読める、R3）:

- `IMPS-766` は「終了の側は 1 分前の瞬間の日」と決めていたが、どこでその日を使うかを言わなかった。コードは 27 か所で字面の日付を使い、描く日・見せる日・数える日が分かれていた（5 節）。`IMPS-766` に「描く・見せる・数える・比べる・動かすのどの所でも」を足した。
- `IMPS-909` は、`GRS` が `00:00:00` の文書で書く形を「未決: OPQ-23」としていた。オーナーの答えで決めた。
- `IMPS-1603` は、時刻を表示しないときのマイルストーンの本体の移動の日数を言わなかった。コードは掴んだ位置の日から数え、菱形の左半分を掴むと 1 日後ろへ動いた（測った: 菱形の中心 238.0 px、左 232.3 px を掴むと `2027-01-09T17:00:00`、右 243.8 px を掴むと `2027-01-08T17:00:00`）。

出たこと（食い違い、R1b）:

- `IMPS-515` は「本日を `statusDate` に書く」とだけ書き、表 T-350 の `WT-4`（基準日は既定の終了時刻）と組み合わせると読めたが、コード（`zoom-and-fit.ts:825`）は本日の `00:00:00` を書いていた。普通の文書（既定の終了時刻 17:00）で、遅延診断が基準日を前の日と読み、本日の実績を `VS-5`（基準日より後の実績）と疑った（測った: 本日 1/8 に実績の終了を入れ、ボタンで基準日を置くと `suspicion:actualDateAfterStatusDate`、入力欄で置くと出ない）。`IMPS-515` に時刻を書いた。
- 12/27 に `IMPS-909` へ足した「マイルストーンはマイルストーンの日の `00:00:00`」は、`JDG-1710`（マイルストーンはその日の仕事が終わった時）と合わず、`IMPS-766` ではマイルストーンの日を前の日と読む。マイルストーンもタスクの終了と同じ形にした。

出たこと（文の決まり、規則 07）: 足した英文は代名詞（it・its・this・these・they・them・their・those）を使わない。足した日本語の文は主語（`GRS`・書く者）と動詞を持ち、受け身を使わない。`erd.json` の日本語の説明の「この時刻」を「既定の終了時刻」に替えた。

出たこと（OKPN・OMPV、R2）: 触ったデータの要素は `Project.defaultFinishTime`（`AT-155`）の説明だけで、キー・型・値の集合は変えない。  
OKPN —— `defaultFinishTime` は 1 種類の値（その日の終業の時刻）だけを持つ。前は説明が「タスクの終了は翌日の 0 時、マイルストーンはその日の 0 時」と、同じ `00:00:00` の値に 2 つの読みを付けていた。本 CR の後、`00:00:00` は「その日の終わり（24:00）」の 1 つの読みだけを持つ。  
OMPV —— `00:00:00` の値は、時間帯の `toTime` と同じく 24:00 の 1 つの意味を持つ。OMPV に反する値は出なかった。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **オーナーの答え「日程・時刻の考え方はMSPDIに合わせる」を、BGQA124 の問 1 の a（終わりは終わる瞬間、書き手と読み手を全部そろえる）と問 2 の a（マイルストーンも終わる瞬間で書く）と読んだ**（BOSS-Coordinator の読み、2026-12-28 の頼みの文）。
2. ⭐ **問 3（時刻を隠したときの菱形と基準日線の位置）は、見せ方だけの話としてβでは今のまま（日の列の左端）にした**（BOSS-Coordinator の読み）。MSPDI は描き方を定めないので、`IMPS-766` に「見せ方だけの決まりで、持つ瞬間と読む日は変わらない」と理由を書いた。
3. ⭐ **MSPDI の値で違う所を 2 つだけ残し、理由を `IMPS-766` に書いた**（4.3 節）。どちらも値を変えない。日付だけの字の読み方（`IMPS-767`）は値の違いではないと 1 文で書いた。
4. ⭐ **マイルストーンの移動の直しを `IMPS-1603` に足した。** オーナーの答えは日程と時刻の考え方の話で、掴みは描き方の話だが、BGQA124 の結論で「普通の文書でもずれる所」の 1 つとして示し、問 1 の a の中身に入れていた。
5. ⭐ **基準日線のボタンの直しを `IMPS-515` に足した。** 同じく BGQA124 の問 1 の a の中身。
6. ⭐ **PR 286 の確かめの所見 2 件を採った**（BOSS-Coordinator、2026-12-28）: マイルストーンの開始の側の列を読む所（5.2a 節、`IMPS-766` の 1 文）と、`GRS JSON notes` の 2 文（7 節）。
7. ⭐ **押した列と同じ列で離したマイルストーンは日を動かさない、を `IMPS-1603` に足した**（BOSS-Coordinator の読み、2026-12-28）。コードの席が、`IMPS-1603` の 2 文目のままだと左半分を掴んで真下へ引いたとき 1 日前へ動き、`PE-6` とぶつかることを見つけた。この読みには限りが 1 つある: 菱形の左半分を掴んだとき、ちょうど 1 日前の列は押した列と同じ列なので、マイルストーンをちょうど 1 日前へは動かせない。1 日前へ動かすには、右半分を掴むか、日付の欄で直す。
8. ⭐ **マイルストーンの再開（`resume`）も終了の側の時刻で書く、を AI 向けの注・スキーマの説明・用語集・プロンプトに足した**（BOSS-Coordinator の所見、2026-12-28）。`GRS` の画面はマイルストーンを 未着手 と 完了 の 2 つでしか巡らせない（`FR-013` の 表 T-021a の `PV-5`）が、`GRS JSON` と MSPDI はマイルストーンにも `resume` を持たせられ、表 T-350 の `WT-5` は `WT-3`（`actualStart`・`resume`）の例外としてマイルストーンの `resume` を既定の終了時刻で書く。持てる値なので、書き方を AI に言う。
9. ⭐ **α の `GRS JSON` からの変換も書く所として足した**（5.1a 節、BOSS-Coordinator の所見、2026-12-28）。

---

## 1. 対応（仕様の文）

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | マイルストーンの開始の側の列は終了の側、を足した。終了の側の列から日を求める所は、どこでも終了の側の日を使い、字面の日付を使わない、を足した。MSPDI との違い 2 つと理由を足した | 表 T-606 の `IMPS-766` | `docs/spec/spec-ch4-11.md` |
| 2 | `00:00:00` の文書で、`GRS` も AI も、終了の側の列とマイルストーンを翌日の `00:00:00` で書く、に替えた。「未決: OPQ-23」を消した。MPXJ の裏付けを 1 文足した | 表 T-641 の `IMPS-909` | `docs/spec/spec-ch4-13.md` |
| 3 | 書く時刻の欄に「既定の終了時刻が `00:00:00` のときは翌日の `00:00:00`」を足した | 表 T-350 の `WT-2`・`WT-4`・`WT-5` | 同じ |
| 4 | 寄せの単位が日のとき、`00:00:00` の文書では寄せた日の翌日の `00:00:00` を書く、を足した | 表 T-438 の `IMPS-1601` | `docs/spec/spec-ch4-08.md` |
| 5 | 時刻を表示しない間のマイルストーンの本体の移動の日数を、離した列の日からマイルストーンの日を引いた数とする、を足した | 表 T-438 の `IMPS-1603` | 同じ |
| 6 | 基準日線を出す操作で、本日を `WT-4` の時刻で書く、を足した | 表 T-420 の `IMPS-515` | `docs/spec/spec-ch4-06.md` |
| 7 | 未決の問いを閉じて消した | 付録 A.3 の `OPQ-23` | `docs/spec/A-appendix.md` |
| 8 | `defaultFinishTime` の説明（日本語と英語）を、終了の側の列とマイルストーンが同じ形、に替えた | `AT-155` | `docs/spec/_source/erd.json` |
| 9 | 画像から日程を作るプロンプトに 1 文足し、マイルストーンの時刻の文に actualStart を足した（英語と日本語） | — | `docs/spec/_source/image-to-grs-json-prompt.en.md`・`.ja.md` |
| 10 | 案内のページのプロンプトの写しを同じに直した（`fr-068` の試験が写しと本文の一致を見る） | — | `docs/guides/schedule-to-grs-json/prompt-en.md`・`prompt-ja.md` |
| 11 | `GRS JSON notes`（MCP の `schemaNotes` の元）の日付だけの文に、`00:00:00` の文書の書き方をスキーマの `defaultFinishTime` と同じ文で足し、基準日の日を「基準日が終わる日」に替えた | — | `docs/spec/_source/agent-api-members.json` |
| 12 | 用語集の `defaultFinishTime` の定義（英語と日本語）に、`00:00:00` の文書の決まりを `AT-155` と同じ中身で足した | — | `docs/spec/_source/glossary.json` |
| 13 | α の `GRS JSON` からの変換の R3 に、終了の側の列（マイルストーンの開始の側を含む）を今の書き手と同じ形で書く、を書いた | — | `tools/grs-json-converter/MAPPING.md` |
| 14 | コード（PR 288）が部品の外へ出した `Schedule` の 3 つの名 `dayOnSideOf`・`startSideDayOf`・`planDaysOf` を、表 T-064 の `PI-1` に足した（規則 02 の「表 T-064 に名を 1 つ足すだけの変更」、振る舞いは変えない） | 表 T-064 の `PI-1` | `docs/spec/_source/published-entries.json` |
| 15 | 14 の `startSideDayOf` を `startColumnDayOf`（開始の列に見せる日）に替えた。`finishSideDayOf` の対に読めるのに、マイルストーンでは終了の側の日を返すので、1 日ずれの読み違いの元になる（BOSS-Coordinator の判断、2026-12-28）。内側の名で、外に出る物は変わらない | 表 T-064 の `PI-1` | `docs/spec/_source/published-entries.json` |

生成物（`npm run gen` の各段が刷った）: `docs/spec/_assets/fig-erd-detail.md`、`docs/spec/_assets/tbl-row-id-prefixes.md`（`OPQ` の数）、`docs/spec/_source/grs-document.schema.json`、`src/use-case/import-schedule-from-image/image-to-grs-json-prompt.json`、`docs/spec/_assets/tbl-agent-api-members.md`、`src/adapter/mcp-tool-translator/mcp-tool-descriptions.json`、`docs/spec/_source/source-relations.json`（`OPQ` の数）、`docs/development-records/test-inventory.md`（`cr-932` の試験の行から消えた `OPQ-23`）。  
⚠️ `gen:components` と `gen:relations` は、図を描く `draw.py` がこの席に無いので図の段で止まった（CR-931・CR-932 と同じ）。残りの段は 1 つずつ走らせ、`npm run gen:check` は exit 0。

### 1.1 新しい文（全文）

`IMPS-766` に足した 6 文:

> マイルストーンの開始の側の列（表 T-350 の `WT-5`、`Task.start`・`BaselineTask.start`・`Task.actualStart`・`Task.resume`）は、終了の側とする —— マイルストーンは、その日の仕事が終わった時の点である。  
> `GRS` は、終了の側の列（表 T-350 の `WT-2`・`WT-4` と、`WT-5` のマイルストーンの開始の側の列）から日を求めるとき、描く・見せる・数える・比べる・動かすのどの所でも、本行の終了の側の日を使い、字面の日付を使わないこと —— 字面の日付は、終わりの `00:00:00`（前の日の 24:00）を 1 日後ろの日と読み、描く日・見せる日・数える日が分かれる（利用者の判断 —— 日程と時刻の考え方は MSPDI に合わせる、BGQA124、2026-12-28）。  
> ⚠️ MSPDI の値で違うのは 2 つで、どちらも持つ値を変えない。  
> 日付だけの字の読み方（`IMPS-767`）は、MSPDI の値が持たない字を補う決まりであり、MSPDI の値の違いではない。  
> 1 つ目: 丸 1 日の範囲の終わりが `00:00:00` でも、`GRS` はその日を含む日と読む —— MS Project は範囲を日で選ばせて `23:59:00` で書くので、`00:00:00` で書く道具の範囲の終わりも「その日」が元の意図である（利用者の判断、JDG-3342）。  
> 2 つ目: 時刻を表示しない間、`GRS` はバーを日の列に寄せて描き、マイルストーンの菱形と基準日線を日の列の左端に立てる（`05-07-design.md` の 表 T-069 の `RV-6`、`FR-046` の 表 T-420 の `IMPS-522`）—— 見せ方だけの決まりで、持つ瞬間と、本行で読む日は変わらない。

`IMPS-909` の後ろの 3 文（前の 3 文を替えた）:

> `Project.defaultFinishTime` が `00:00:00` の文書で、`GRS` は、終了の側の列（表 T-350 の `WT-2`・`WT-4`）とマイルストーンの開始と終了（`WT-5`）を日で書くとき、その日の翌日の `00:00:00` を書くこと —— `00:00:00` は 24:00（その日の終わり）であり、`FR-054` の 表 T-606 の `IMPS-766` の終了の側の日がその日に戻る。<br>⭐ `GRS` の書き方は、時間帯の `toTime`（`AT-162`）と同じ約束である（利用者の判断、BGQA124、2026-12-28）。  
> ⭐ MSPDI を読み書きする公開のライブラリ MPXJ も、0 時に終わる時間帯で終わる日時を翌日の 0 時で書き、0 時の終わりを前の日のものと数える（CR-940 の 4 節）。  
> `GRS` は、刊行するスキーマの `defaultFinishTime`（`_assets/fig-erd-detail.md` の `AT-155`）の説明で、`Project.defaultFinishTime` が `00:00:00` の文書に `GRS JSON` を書く者（AI）へ、前の文と同じ形で書くよう言うこと —— マイルストーンの開始と終了も、タスクの終了と同じく、マイルストーンの日の翌日の `00:00:00` で書く。

`IMPS-1601` に足した文:

> 既定の終了時刻が `00:00:00` のとき、`GRS` は、終了の側とマイルストーンに、寄せた日の翌日の `00:00:00` を書くこと（`IMPS-909`）。

`IMPS-1603` に足した文:

> 時刻を表示しない間にマイルストーンの本体を引いたとき、`GRS` は、動かす日の数を、離した位置が落ちる日の列の日から、マイルストーンの日（`FR-054` の 表 T-606 の `IMPS-766` の終了の側の日）を引いた数とすること —— 菱形は日の列の左端（日の境）に立ち、菱形の左半分は前の日の列の上にあるので、掴んだ位置の日から数えると、左半分を掴んだときだけマイルストーンが 1 日後ろへ動く（利用者の判断、BGQA124、2026-12-28）。  
> ただし、押した位置と離した位置が同じ日の列に落ちるとき、`GRS` は、マイルストーンの日を動かさないこと —— 菱形の左半分は前の日の列の上にあるので、左半分を掴んで真下へ引いたとき、前の文の数え方では 1 日前へ動き、`FR-107` の 表 T-270 の `PE-6`（日付を変えずに移す）とぶつかる。

`IMPS-515` の新しい文:

> 基準日線を出す操作をしたとき、`GRS` は、操作の時点の本日を、表 T-350 の `WT-4` の時刻（既定の終了時刻）で `statusDate` に書くこと —— 本日の `00:00:00` で書くと、遅延診断は基準日を前の日と読み（`FR-054` の 表 T-606 の `IMPS-766`）、本日に入れた実績を基準日より後と疑う（利用者の判断、BGQA124、2026-12-28）。

---

## 2. 影響（`impact.py`。2026-12-28、PR 283 の頭 `8293ec40`）

- `WT-4` は 6 つの要求（`FR-046`・`FR-131`・`FR-155`・`FR-054`・`FR-057`・`NFR-016`）と 表 T-064 から指される。`WT-5` は 6 つの要求（`FR-131`・`FR-155`・`FR-157`・`FR-159`・`FR-054`・`NFR-016`）と付録 A.3 から指される。どの文も時刻の行を指すだけで、「既定の終了時刻」を写した文の中身（17:00 の文書）は変わらない。付録 A.3 から `WT-5` を指していたのは消した `OPQ-23` の行だった。
- `OPQ-23` は `FR-057` から 1 か所指されていた（`01-04-requirements.md:9689` の生成の位置）。`FR-057` の本文は `OPQ-23` を写していない（`git grep -n "OPQ-23" -- docs/spec` は直した後 0 件）。
- `AT-155` は `FR-021`・`FR-057` と 6.1 節から指される。どれも列を指すだけである。
- `IMPS-766`・`IMPS-909`・`IMPS-515`・`IMPS-1601`・`IMPS-1603` は `impact.py` の表の外の行である。`git grep -l` で、指す仕様の文は `A-appendix.md`（消した `OPQ-23` の行）・`spec-ch4-11.md`・`spec-ch4-13.md`・`spec-ch4-17.md`（`IMPS-767` を指す）だけで、写した文は無い。試験は 5 節の 4 で次の席が直す。

---

## 3. 変えない範囲

- 時刻を表示しないときの描き方（`RV-6`・`IMPS-522`・`DA-4`）。③ の 2。
- 丸 1 日の範囲（`WT-6`〜`WT-8`、例外日・ハイライトボックス・表示の範囲）の書き方と読み方。③ の 3。
- 17:00 の文書で `GRS` が書く値。17:00 の値では、終了の側の日と字面の日付が同じ日になるので、読み手を替えても答えは変わらない（直す 2 つを除く）。
- `GRS JSON` のキー・型・値の集合、`Agent API` の名と型。

---

## 4. MS Project がどう読み書きするか（調べ直した結果）

### 4.1 分かったこと

| 事柄 | 裏付け |
| --- | --- |
| 時刻なしで入れた終了日に、既定の終了時刻を当てる | Microsoft サポート「Change default times for entered start or finish dates」（表 T-350 の `WT-2` が引く。⚠️ この席からは `support.microsoft.com` と `learn.microsoft.com` がネットワークの設定で開けず、前の席が引いた文で読んだ） |
| MSPDI の読み手は終了の字を変えずに読む | MPXJ `MSPDIReader.java`（`mpx.setFinish(xml.getFinish())`、1441 行）。MPXJ の `master` の頭 `92faa9a8697b1e47f92c7e1cb59920b776b74266` |
| 0 時に終わる時間帯で終わる日時は、翌日の 0 時で書く | MPXJ `common/LocalTimeHelper.java` の `setEndTime`: 注釈「This method deals with midnight representing the end of the day (i.e the start of the following day)」、`time == LocalTime.MIDNIGHT` なら `date.plusDays(1)`（88〜113 行）。`ProjectCalendar.java` の `getDate`（692・725 行）と `getPreviousWorkFinish`（1054 行）が終わりの日時を `setEndTime` で作る |
| 0 時の終わりは前の日のもの | MPXJ `ProjectCalendar.java` の `getDateFromNegativeDuration`: `currentDayEnd.toLocalTime() == LocalTime.MIDNIGHT` なら、その日の始まりを前の日にとる（808〜815 行） |
| 時間帯の終わりの 0 時は 1 日の終わり | MPXJ `LocalTimeHelper.getMillisecondsInRange`（130 行）。`studies/76-grs-json-beta-shape/concepts/time-and-time-zones.md` の 3 節（2026-10-26 の調べ） |

### 4.2 分からないこと

- 既定の終了時刻を 0:00 にした MS Project の文書で、MS Project 自身が、人の入れた終了日とマイルストーンをどう書き、どう見せるか。Microsoft の資料に定めが無く（2026-10-26 の調べ）、手元に MS Project が書いたそういうファイルも無い。**確かめていない。**
- MS Project が、終わりが 0:00 のタスクの終了日の欄に、前の日と次の日のどちらを見せるか。**確かめていない。**

MPXJ の書き方（翌日の 0 時）と読み方（前の日のもの）は、本 CR の決まりと同じで、食い違う証拠は出なかった。MPXJ は MS Project の計算をなぞる公開のライブラリであり、MS Project そのものではない。

### 4.3 MSPDI と違う所（残す 2 つと理由）

| 違い | 残す理由 | 仕様の置き場 |
| --- | --- | --- |
| 丸 1 日の範囲の終わりが `00:00:00` でも、その日を含む日と読む | MS Project は範囲を日で選ばせ `23:59:00` で書くので、MS Project のファイルでは違いが出ない。`00:00:00` で書くほかの道具の範囲の終わりは「その日」が元の意図である（`JDG-3342`） | `IMPS-766` の ⚠️ の 1 つ目 |
| 時刻を表示しない間、バーを日の列に寄せ、菱形と基準日線を日の列の左端に立てる | MSPDI は描き方を定めない。見せ方だけで、持つ瞬間と読む日は変わらない | `IMPS-766` の ⚠️ の 2 つ目 |

---

## 5. Implementer が直す所（コード）

数え方（PR 283 の頭 `8293ec40`。遅延診断のファイルの名が変わった後の木で数え直した）:  
書く所 —— `git grep -n "textOfFinishSide(\|textOfStartSide(" -- src` から定義の行を除いた 20 行のうち、開始の側だけを書く 2 行（`field-commit.ts:167`・`:670`）を除いた 18 行と、基準日線のボタン 1 か所で 19 か所。  
読む所 —— `git grep -nE "dayOf\([^)]*(finish|Finish|stop|statusDate|deadline|lastDay)" -- src` の 29 行から、丸 1 日の範囲の 8 行（`edit-annotation.ts:345`・`annotation-grab.ts:82`・`:141`・`field-commit.ts:705`・`schedule-invariants.ts:823`・`schedule-search.ts:287`・`highlight-box.ts:105`・`time-axis.ts:105`）と、値の有無だけを見る 2 行（`document-open-flow.ts:369`・`item-grab.ts:193`）を除き、式が 2 行にまたがる 1 行（`delay-fix-methods.ts:838`）を足した 20 か所と、画面に日付を出す 8 か所で 28 か所。うち `edit-project.ts:123` は日付の形だけを見るので直さず、27 か所を直す。

### 5.1 書く所（19 か所）—— 1 か所の書き手に通す

`working-calendar.ts` の `textOfFinishSide` と、`textOfStartSide` のマイルストーンの道（`milestone === true`）を、既定の終了時刻が `00:00:00` のとき翌日の `00:00:00` を書くように直す（`IMPS-909`）。下の呼び手は書き手を替えるだけで直る。

| # | 何をする所 | 場所 | 直すこと |
| --- | --- | --- | --- |
| W1 | 入力欄で終了・実績の終了・基準日・マイルストーンの日を入れる | `field-commit.ts:168`・`:637` | 書き手を通る（直すのは書き手だけ） |
| W2 | 線を引いてタスクを足す | `place-task.ts:52`・`:53` | 同じ |
| W3 | 終わりの端・基準日線を離す | `item-grab.ts:504`・`:520` | 同じ |
| W4 | 本体を掴んで動かす | `item-grab.ts:542`・`:543` | 同じ。加えて読む所 R9 と、マイルストーンの日数（`bodyDayCount`、5.3） |
| W5 | 中断の印を動かす | `item-grab.ts:219` | 書き手を通る |
| W6 | 実績のダミーの開始・終わりを離す | `task-plan-actual.ts:379`・`:505`・`:507`・`:519`・`:528` | 同じ |
| W7 | 選んだタスクをずらす | `input-command-translator.ts:797`・`:798` | 同じ |
| W8 | 遅延診断の直し方の案を当てる | `delay-fix-methods.ts:233`・`:238` | 同じ |
| W9 | 基準日線のボタン | `zoom-and-fit.ts:825`（`readToday()` の本日の `00:00:00` をそのまま書く） | 本日を `textOfFinishSide` で書く（`IMPS-515`） |

### 5.1a α の `GRS JSON` からの変換（書く所をもう 1 つ）

`tools/grs-json-converter/alpha-to-beta.mjs` は、α の値を β の形に書くので、書く所の 1 つである。変換の仕様（`tools/grs-json-converter/MAPPING.md` の R3）に本 CR の決まりを書いた。

決まり: 変換は、α で見えた日が β でも同じ日に見えるように、終了の側の列をその日の終わりとして、今の書き手（`textOfFinishSide`、`IMPS-909`）と同じ形で書く。α で見えた日は、α が列をどう読んだかで決まる（α 版のタグ `Alpha-20261019T022508Z` のコードで 1 列ずつ確かめた）。

- タスクの終了・実績の終了・中断の最後の日と、基準のタスクの終了: α は終了の側として読んだ（`schedule-layout.ts:227`・`:355`・`:396`、`schedule-geometry.ts:529`）。日付だけの D は D、`00:00:00` は前の日（`IMPS-766`）。
- 基準日・期限・マイルストーンの開始・終了・実績の開始・実績の終了・再開と、基準のマイルストーンの開始・終了: α は日付の部分（`dayOf`）で読んだ（基準日線は `schedule-geometry.ts:600`、期限は `schedule-layout.ts:414`、マイルストーンは開始の日付の上に描く `schedule-layout.ts:354`・`:394`、再開は `task-figures.ts:627`）。日付だけの D も、`00:00:00` と書いた D も、D。
- 例外日の `toDate` は丸 1 日の範囲なので `23:59:00` のまま（JDG-3342）。それ以外の時刻は、日も時刻もそのまま。

| # | 何をする所 | 場所 | 今の形 |
| --- | --- | --- | --- |
| W10 | 基準日 | `alpha-to-beta.mjs:1294`（`dateTime(project.statusDate, …)`） | 開始の側として読み、日付だけの D を D の `00:00:00`（前の日の終わり）で書く |
| W11 | 期限 | `alpha-to-beta.mjs:1634`（`taskDateTime(task.deadline, …)`） | 同じ |
| W12 | 予定・実績の終了・中断の最後の日、基準の終了 | `alpha-to-beta.mjs:1518`・`:1623`・`:1629`・`:1774` | 日付だけの D を D の `23:59:00` で書く（既定の終了時刻の形でない） |
| W13 | マイルストーンの開始・実績の開始・再開、基準のマイルストーンの開始 | `alpha-to-beta.mjs:1517`・`:1627`・`:1624`・`:1773` | マイルストーンでも開始の側として、日付だけの D を D の `00:00:00` で書く |

W12 のうちマイルストーンの終了・実績の終了と基準のマイルストーンの終了は、W13 と同じく日付の部分で読む（α はマイルストーンを開始の日付の上に描いた）。開始と終了が同じ日になり、`IV-12` も崩れない。

### 5.2 読む所（28 か所）—— `finishSideDayOf` に替える

| # | 何をする所 | 場所 | 今の答え（測った値は ※） |
| --- | --- | --- | --- |
| R2 | 実績の長さ・完了率 | `working-calendar.ts:405`（`actualLastDay`） | ※ 1/9 0:00 を 1/9 と読み、実績バーより 1 日長い |
| R3 | プロパティパネルの日付の欄 | `properties-panel.ts:330`（`textOfDateColumn`。終了の側かを受け取る形にする） | ※ 1/9 0:00 で 1/9 を見せる（バーは 1/8 まで） |
| R4 | 表ウィンドウ・検索ウィンドウの日付 | `table-window.ts:265`（`dateTimeText` の時刻を隠す道の `dateText`） | ※ 同じ |
| R5 | ヒントの日付と遅れ | `tooltips.ts:194`（`hintDayOf`）・`:559` | 同じ（読んだ） |
| R6 | 遅延診断の報告の日付 | `delay-diagnosis-report.ts:395`・`:489`・`:680`・`:982`・`:994` | 同じ（読んだ） |
| R7 | 基準日線と進捗マーカーの日 | `schedule-geometry.ts:694` | ※ 1/9 0:00 の基準日で 1/9 の列の左端に立つ（決まりでは 1/8 の列の左端） |
| R9 | 本体を掴んで動かす | `item-grab.ts:540` | ※ 17:00 の文書で終わり 1/9 0:00 のタスクを動かすと、1 日長く書く |
| R10 | スロープの上限 | `task-appearance.ts:26`、`schedule-invariants.ts:715` | ※ 1 日多く許す |
| R11 | スロープの端を掴む | `item-grab.ts:815` | 同じ（読んだ） |
| R12 | 畳んだ・絞ったタスクの依存線の端 | `schedule-geometry.ts:517`・`:540`・`:553` | 1 日後ろの日に立つ（読んだ） |
| R13 | 選んだタスクを終わりでそろえる・ずらす | `input-command-translator.ts:779`・`:789` | 同じ（読んだ） |
| R14 | 遅延診断の直し方の案 | `delay-fix-methods.ts:528`・`:547`・`:584`・`:701`・`:812`・`:838` | 同じ（読んだ） |
| R15 | 検索の遅れの判じ | `schedule-search.ts:157` | 同じ（読んだ） |
| R28 | 遅延診断が基準日を日にする所 | `delay-diagnosis.ts:751`（`reader.dayOnSide(project.statusDate, 'start')`） | 基準日を開始の側で読み、1/9 0:00 を 1/9 とする（同じファイルの 612 行は終了の側で読む）。`'finish'` で読む |

R2〜R15 と R28 の行の場所を数えると 28 か所である（R28 1・R2 1・R3 1・R4 1・R5 2・R6 5・R7 1・R9 1・R10 2・R11 1・R12 3・R13 2・R14 6・R15 1）。手本は `schedule-layout.ts` の `edgeOf` と `delay-diagnosis.ts:612` の `dayOnSide`（どちらも決まりどおり）。

### 5.2a マイルストーンの開始の側の列を読む所（26 か所を足す）—— `startSideOf` を通す

マイルストーンの `start`・`actualStart` は終了の側の列である（`IMPS-766`）。`git grep -nE "dayOf\([^)]*(start|Start)" -- src` の 37 行から、マイルストーンが来うる 29 行を選んだ。うち 3 行（`input-command-translator.ts:779`、`delay-fix-methods.ts:528`・`:547`）は 5.2 節と同じ行なので、新しく足すのは 26 か所で、読む所は合わせて 54 か所になる。  
直し方は `working-calendar.ts:395` の形 —— `startSideOf(task) === 'finish' ? finishSideDayOf(text) : dayOf(text)` —— を通す。

| # | 何をする所 | 場所 |
| --- | --- | --- |
| R16 | 畳んだ・絞ったタスクの依存線の端（開始の側） | `schedule-geometry.ts:516`・`:539`・`:552` |
| R17 | 本体を掴んで動かす・マイルストーンの日数（5.3）・スロープの端 | `item-grab.ts:539`・`:575`・`:814` |
| R18 | 選んだタスクを開始でそろえる・ずらす | `input-command-translator.ts:779`（5.2 の R13 と同じ行）・`:788` |
| R19 | 実績のダミーの絵 | `task-figures.ts:715` |
| R20 | 予定と実績の案内線 | `plan-actual-guides.ts:22`・`:23` |
| R21 | 文書の最初の日（注釈の置き場） | `edit-annotation.ts:512` |
| R22 | 実績を置く・ダミーの終わり・実績を始める・状態を切り替える | `task-plan-actual.ts:372`・`:538`・`:585`・`:607` |
| R23 | 実績を予定の開始より左に置いたかの判じ | `record-actuals.ts:28` |
| R24 | スロープの上限（開始の側） | `schedule-invariants.ts:714` |
| R25 | 遅延診断の直し方の案（開始の側） | `delay-fix-methods.ts:502`・`:528`・`:535`・`:547`・`:688`・`:794`・`:859`・`:860`（`:528`・`:547` は 5.2 の R14 と同じ行） |
| R26 | 実績の長さから実績の終わりを求める（入力欄） | `field-commit.ts:281` |
| R27 | 実績の長さの字（画面） | `task-fields.ts:104` |

選ばなかった 8 行: 値の有無だけを見る行（`item-grab.ts:193`・`:434`）、丸 1 日の範囲と表示の範囲（`field-commit.ts:704`）、`Project.startDate`（`comment-box.ts:228`・`edit-annotation.ts:511`、マイルストーンではない）、全体をずらす日（`whole-schedule-shift.ts:199`）、マイルストーンにスロープは無いのでスロープの暦日（`task-appearance.ts:25`）、5.2 節の R14 にある行（`delay-fix-methods.ts:812`）。

### 5.3 マイルストーンの移動の日数

`item-grab.ts:568` の `bodyDayCount` は、時刻を隠すとき `draggedDayCount`（掴んだ位置の日から離した位置の日まで）を返す。掴んだ物がマイルストーンのとき、離した列の日から、マイルストーンの日（`finishSideDayOf(task.start)`）を引いた数を返す（`IMPS-1603`）。ただし、押した位置と離した位置が同じ日の列に落ちるときは 0 日を返す（`IMPS-1603` の 3 文目、`PE-6`）。選択の全部は、今と同じく同じ日の数だけ動く。

### 5.3a 部品の外へ出す 3 つの名（表 T-064 の `PI-1`）

コード（PR 288）は、読む所の決まりを 1 か所に置くため、`calendar-day.ts` に 3 つの名を作り、`Schedule` の外の部品が import する。どれも、既にある外の名を組み合わせれば書けるが、組み合わせを写す所が多いので、外へ出す。

| 名 | 中身 | 部品の外で使う所（2026-12-28、`integ/batch-8` の頭 `ed5cc11b` で `grep -rlw`） | 既にある名で足りるか |
| --- | --- | --- | --- |
| `dayOnSideOf(text, side)` | 開始の側は `dayOf`、終了の側は `finishSideDayOf` | `properties-panel.ts`・`table-window.ts`・`tooltips.ts`（3 ファイル、各 1 か所） | 足りない。3 つの画面が側を受け取って日を出すので、無ければ側ごとの分かれ道を 3 か所に写す |
| `startColumnDayOf(task, text)` | `dayOnSideOf(text, startSideOf(task))`。マイルストーンでは終了の側 | `task-plan-actual.ts`・`record-actuals.ts`・`edit-annotation.ts`・`task-fields.ts`・`field-commit.ts`・`plan-actual-guides.ts`・`task-figures.ts`・`item-grab.ts`・`input-command-translator.ts`（9 ファイル） | 足りない。`dayOnSideOf` と `startSideOf` の組み合わせを 9 ファイルに写すことになり、マイルストーンの読み分けを忘れる所が出る（5.2a 節の 26 か所がそうだった） |
| `planDaysOf(task)` | `start` を `startColumnDayOf`、`finish` を `finishSideDayOf` で読んだ組（どちらか読めなければ無い） | `task-appearance.ts`・`item-grab.ts`・`input-command-translator.ts`・`schedule-geometry.ts`（4 ファイル、6 か所） | 足りない。両端を読んで無いかを見る 3 行を 6 か所に写す |

名の形: 3 つとも、既にある `dayOf`・`finishSideDayOf`・`startSideOf`・`instantOnSide` と同じ「読んだ物 ＋ `Of`」の形で、既にある名と衝突しない（`git grep -nw` で、同じ名は `calendar-day.ts` の定義と、`working-calendar.ts` の写しの export と、import だけ）。  
⭐ 初めの名 `startSideDayOf` は、`finishSideDayOf`（終了の側の日）と対に読めるが、マイルストーンでは終了の側の日を返す。1 日ずれの読み違いの元になるので、β の前に `startColumnDayOf`（開始の列に見せる日）に替えた（1 節の 15）。名が、側でなく列を読むことを言う。

### 5.4 試験の直し

- `tests/contract/cr-932-the-texts-ai-reads-follow-the-bgqa122-answers.contract.test.ts` の場面 5（`Scenario Outline: days GRS writes by the day do not move …` の 8 件）は、`OPQ-23` が残していた「今どおり」の値を固めている。本 CR で決まりが替わったので、6 節の試験 1 の値（翌日の `00:00:00`、最後の日 1/8）に替える。試験を弱めるのではなく、期待を新しい決まりに替える。
- `tests/unit/grs-json-converter/alpha-to-beta.test.ts` は、日付だけの終了を `23:59:00` で書く今の変換を固めている。5.1a 節の決まりの値（既定の終了時刻、`00:00:00` の文書では翌日の `00:00:00`）に替え、マイルストーンの開始の側と、`00:00:00` の値の場面を足す。
- 時刻の文を写した試験（`tests/unit/cr-646-edits-write-side-times.test.ts`・`tests/contract/cr-915-…`・`tests/system/press/press-b3-…`）は、本 CR の仕様の文で緑のまま（9 節）。コードを替えた後に赤になる所は、新しい決まりの値へ替える。

---

## 6. 足す試験（Gherkin）

```gherkin
Feature: CR-940 a finish is the instant it ends, as MSPDI reads it

  # 試験 1: 書いて読むと同じ日に戻る
  Scenario Outline: A day GRS writes on the finish side reads back as the same last day (IMPS-909, IMPS-766, WT-2, WT-4, WT-5)
    Given a document whose Project.defaultStartTime is <start> and Project.defaultFinishTime is <finish>
    And the time of day is hidden
    When the person sets <what> to the day 2027-01-08 through <entry>
    Then GRS writes <column> as <written>
    And the finish-side day of <column> is 2027-01-08
    And <drawn> ends on the column of 2027-01-08
    And the Properties Panel shows 2027-01-08 for <column>

    Examples:
      | start    | finish   | written               |
      | 08:00:00 | 17:00:00 | "2027-01-08T17:00:00" |
      | 00:00:00 | 00:00:00 | "2027-01-09T00:00:00" |
      | 08:00:00 | 00:00:00 | "2027-01-09T00:00:00" |

    # 9 つの入口 × 上の 3 つの文書で回す:
    # what / entry / column / drawn =
    #   the finish of a task      / the Properties Panel field (W1)        / Task.finish        / the Plan Bar
    #   the finish of a new task  / a pull with IC-23 from 2027-01-07 (W2) / Task.finish        / the Plan Bar
    #   the finish of a task      / the finish edge let go (GO-2, W3)      / Task.finish        / the Plan Bar
    #   the actual finish         / the Properties Panel field (W1)        / Task.actualFinish  / the Actual Bar
    #   the dummy actual end      / GA-6 let go (W6)                       / Task.stop          / the Actual Bar
    #   the dummy actual start    / GA-5 let go (W6)                       / Task.stop          / the Actual Bar, whose first day is also 2027-01-08
    #   a milestone               / the Properties Panel field (W1)        / Task.start and Task.finish / the milestone marker stands at the left edge of 2027-01-08
    #   the status date           / the Properties Panel field (W1)        / Project.statusDate / the Status Line stands at the left edge of 2027-01-08
    #   the status date           / the Status Line command on 2027-01-08 (W9) / Project.statusDate / the Status Line stands at the left edge of 2027-01-08

  # 試験 2: 0:00 を持つ文書
  Scenario: Every reader answers the last day of a finish held as next-day 00:00:00 (IMPS-766)
    Given a document whose Project.defaultFinishTime is "17:00:00"
    And a task "Design" from "2027-01-04T00:00:00" to "2027-01-09T00:00:00"
    And a task "Build" with actualStart "2027-01-04T00:00:00" and actualFinish "2027-01-09T00:00:00"
    And Project.statusDate "2027-01-09T00:00:00"
    And the time of day is hidden
    Then the Plan Bar of "Design" ends on the column of 2027-01-08
    And the Properties Panel, the Table Window, the Search Window and the tooltip show 2027-01-08 as the finish of "Design"
    And the actual length of "Build" counts 2027-01-04 to 2027-01-08
    And the Status Line stands at the left edge of 2027-01-08
    And the delay diagnosis report shows 2027-01-08 as the status date and as the actual finish of "Build"
    And the delay search reads the status date as 2027-01-08
    And the calendar-day span that IV-12 measures for "Design" is 4 days, from 2027-01-04 to 2027-01-08, the same span as a task from "2027-01-04T08:00:00" to "2027-01-08T17:00:00"
    When the person sets startSlopeCalendarDays 3 and finishSlopeCalendarDays 2 on "Design"
    Then GRS refuses the slopes with IV-12, because the sum 5 exceeds the span 4
    When the person sets startSlopeCalendarDays 2 and finishSlopeCalendarDays 2 on "Design"
    Then GRS accepts the slopes
    When the person drags the body of "Design" by 2 days
    Then "Design" ends on the column of 2027-01-10 and keeps 5 days

  # 試験 3: 字面の日付で終わりを読む所を見張る
  Scenario: No source line reads the day of a finish-side column by its date text (IMPS-766)
    When the test searches src for dayOf applied to finish, actualFinish, stop, statusDate or deadline, or to the start or actualStart of a task that can be a milestone without startSideOf
    Then every hit is on the allowed list: the whole-day ranges (WT-6 to WT-8), the checks that a value is present, Project.startDate, and the date-form check of the status date
    And a new reader outside the list turns the test red

  # 試験 4: マイルストーンの掴み
  Scenario Outline: A milestone dragged into a day column lands on that day, whichever half of the diamond the person grabs (IMPS-1603)
    Given a document whose Project.defaultFinishTime is <finish> and the time of day is hidden
    And a milestone on 2027-01-05
    When the person grabs the <half> half of the diamond and lets go anywhere in the column of 2027-01-08
    Then the milestone's finish-side day is 2027-01-08
    And the diamond stands at the left edge of 2027-01-08

    Examples:
      | finish   | half  |
      | 17:00:00 | left  |
      | 17:00:00 | right |
      | 00:00:00 | left  |
      | 00:00:00 | right |

  Scenario Outline: A milestone dragged straight down keeps its day, whichever half of the diamond the person grabs (IMPS-1603, PE-6)
    Given a document whose Project.defaultFinishTime is <finish> and the time of day is hidden
    And a milestone on 2027-01-05
    When the person grabs the <half> half of the diamond and lets go straight below, in the same day column as the press
    Then the milestone's finish-side day is still 2027-01-05
    And GRS writes no new start or finish for the milestone

    Examples:
      | finish   | half  |
      | 17:00:00 | left  |
      | 17:00:00 | right |
      | 00:00:00 | left  |

  # 試験 5: 0:00 の文書のマイルストーン
  Scenario: A milestone held as next-day 00:00:00 stands on its day everywhere (IMPS-766, WT-5)
    Given a document whose Project.defaultStartTime is "00:00:00" and Project.defaultFinishTime is "00:00:00"
    And the time of day is hidden
    And a milestone "Gate" whose start and finish are "2027-01-09T00:00:00"
    And a task "Build" from "2027-01-04T00:00:00" to "2027-01-07T00:00:00"
    And a task "Test" that follows "Gate" finish-to-start
    Then the diamond of "Gate" stands at the left edge of 2027-01-08
    And the Properties Panel shows 2027-01-08 as the start and the finish of "Gate"
    And the dependency line from "Gate" leaves at the day of 2027-01-08, also while the task group of "Gate" is collapsed
    When the person aligns "Build" to "Gate" by start
    Then "Build" starts on 2027-01-08
```

---

## 7. AI 向けの文と、スキーマの文（前と後）

| 置き場 | 前 | 後 |
| --- | --- | --- |
| `GRS JSON` のスキーマの `defaultFinishTime` の説明（英語、AI が読む。`erd.json` の `schemaNote`） | GRS gives defaultFinishTime as the time of day to a finish that GRS sets by the day and to a milestone start, and uses {{S-483}} when the key is absent. When defaultFinishTime is 00:00:00, 00:00:00 means 24:00, the end of the day: write the finish of a task that is not a milestone as 00:00:00 of the day after the last day, and GRS reads the finish as the end of the last day; write the start and finish of a milestone as 00:00:00 of the milestone's day. | GRS gives defaultFinishTime as the time of day to a finish-side date-time that GRS sets by the day (the finish of a Task or a BaselineTask, actualFinish, stop, deadline, statusDate) and to the start, actualStart, resume and finish of a milestone, and uses {{S-483}} when the key is absent. When defaultFinishTime is 00:00:00, 00:00:00 means 24:00, the end of the day: write a finish-side date-time and the start, actualStart, resume and finish of a milestone on day D as 00:00:00 of the day after D, and GRS reads the date-time as the end of day D. |
| 同じ（日本語、仕様の説明。`erd.json` の `meaning`） | 既定の終了時刻。GRS は、GRS が日単位で決める終了とマイルストーンの開始に、この時刻を付ける。…マイルストーンの開始と終了は、マイルストーンの日の `00:00:00` で書く | 既定の終了時刻。GRS は、GRS が日単位で決める終了の側の日時（タスクとベースラインのタスクの終了・実績の終了・中断の最後の日・期限・基準日）と、マイルストーンの開始・実績の開始・再開・終了に、既定の終了時刻を付ける。キーが無いとき、GRS は 17:00:00 を使う。既定の終了時刻が `00:00:00` の文書では、GRS も書く者も、ある日の終了の側の日時とマイルストーンの開始・実績の開始・再開・終了を、その日の翌日の `00:00:00` で書き（`00:00:00` は 24:00、その日の終わり）、GRS はその日の終わりと読む |
| `GRS JSON notes` の日付だけの文（英語、AI が読む。`agent-api-members.json` の `text`。MCP の `schemaNotes` の元） | A date alone (YYYY-MM-DD) is not a date-time: always write the time of day too. For example, with the default working hours (08:00 to 17:00), a task that starts on 2026-12-07 has the start 2026-12-07T08:00:00, and a task that finishes on 2026-12-11 has the finish 2026-12-11T17:00:00. | 前の文の後ろに足す: When project.defaultFinishTime is 00:00:00, 00:00:00 means 24:00, the end of the day: write a finish-side date-time (finish, actualFinish, stop, deadline, project.statusDate, and the finish of a baseline task) and the start, actualStart, resume and finish of a milestone on day D as 00:00:00 of the day after D, and GRS reads the date-time as the end of day D. |
| `GRS JSON notes` の基準日の文（同じ） | … when the document shows days only, GRS draws both lines at the day the status date holds. | … when the document shows days only, GRS draws both lines at the day that the status date ends (00:00:00 ends the day before). |
| 用語集の `defaultFinishTime` の定義（英語） | … project.statusDate); 17:00:00 when absent. A milestone's start gets this time as well. | … project.statusDate); 17:00:00 when absent. The start, actualStart and resume of a milestone get defaultFinishTime as well. When defaultFinishTime is 00:00:00, 00:00:00 means 24:00, the end of the day: GRS and a writer write a finish-side date-time and the start, actualStart, resume and finish of a milestone on day D as 00:00:00 of the day after D, and GRS reads the date-time as the end of day D. |
| 同じ（日本語） | …に GRS が与える時刻で、無ければ 17:00:00。マイルストーンの開始にもこの時刻を与える。 | …に GRS が与える時刻で、無ければ 17:00:00。GRS は、マイルストーンの開始・実績の開始・再開にも既定の終了時刻を与える。既定の終了時刻が 00:00:00 の文書では、00:00:00 は 24:00（その日の終わり）であり、GRS も書く者も、ある日 D の終了の側の日時とマイルストーンの開始・実績の開始・再開・終了を D の翌日の 00:00:00 で書き、GRS は D の終わりと読む。 |
| 画像から日程を作るプロンプト（英語） | A milestone takes the finish-side time for both start and finish, so that the two are the same instant. | A milestone takes the finish-side time for start, actualStart, resume and finish, so that start and finish are the same instant. When project.defaultFinishTime is 00:00:00, 00:00:00 means 24:00, the end of the day: write a finish-side date and the start, actualStart, resume and finish of a milestone on day D as 00:00:00 of the day after D. |
| 同じ（日本語） | マイルストーンは start も finish も終了の側の時刻（2 つは同じ瞬間）。 | マイルストーンは start・actualStart・resume・finish とも終了の側の時刻（start と finish は同じ瞬間）。project.defaultFinishTime が 00:00:00 のとき、00:00:00 は 24:00（その日の終わり）であり、ある日 D の終了の側の日付と、マイルストーンの開始・実績の開始・再開・終了は、D の翌日の 00:00:00 で書く。 |

確かめた決まり: 英文に代名詞は 0（`it`・`its`・`this`・`these`・`they`・`them`・`their`・`those` を grep）、受け身は 0。新しい名・キーは 0。CR-932 の 14 節が残した「プロンプトの本文が `IMPS-909` と食い違う」は、本 CR のプロンプトの 1 文で閉じる。

---

## 8. 台帳の候補（統合役が書く）

- `rulings.md`: オーナーの答え「日程・時刻の考え方はMSPDIに合わせる。」（2026-12-28 01:12 JST、BGQA124）を 1 行。着地先は本 CR。BGQA124 の問 4 は「別件は再度GQAを出せ」で BGQA126 へ移した。
- `defects.md`: 新しい行の候補を 3 つ（どれも本 CR が仕様を当て、コードは次の席）。
  1. 基準日線のボタンが本日の `00:00:00` を書き、普通の文書で遅延診断が本日の実績を `VS-5` と疑う（`zoom-and-fit.ts:825`、`IMPS-515`）。
  2. 時刻を隠した文書で、マイルストーンの菱形の左半分を掴んで動かすと 1 日後ろへ置く（`item-grab.ts:568`、`IMPS-1603`）。
  3. 終了の側の列を字面の日付で読む 27 か所（5.2 節）。CR-932 の 7 節が出した候補（約 16 か所）を、本 CR の数え直しで置き換える。
- `pending-decisions.md` の `PND-938` を、本 CR で閉じる。

---

## 9. 確かめ（本 CR の Designer が走らせた、頭 `8293ec40` の上）

| 検査 | 命令 | 要約の行 |
| --- | --- | --- |
| spec-graph-check（直す前、`8293ec40` の木） | `bash .claude/skills/spec-graph-check/check.sh` | `FAILURES ABOVE -- red: 26b 37 58 66 69 85 107` |
| spec-graph-check（直した後） | 同じ | `FAILURES ABOVE -- red: 25 26b 37 44 58 66 69 85 107` |
| 生成物 | `npm run gen:check` | exit 0（最後の行 `OK     docs/development-records/test-inventory.md is current (1196 test files)`） |
| 型と組み立て | `npm run typecheck`・`npm run build` | どちらも exit 0（`✓ built in 437ms`。`dist/index.html` は統合役の持ち場なので戻した） |
| 仕様と時刻の文を読む試験 | `npx vitest run`（`IMPS-909`・`IMPS-766`・`IMPS-515`・`IMPS-1601`・`IMPS-1603`・`OPQ-23`・`WT-2`・`WT-4`・`WT-5`・`defaultFinishTime`・`AT-155`・プロンプト・`mcp-tool-descriptions`・`agent-api-members`・用語集を含む 171 本の試験ファイル。うち vitest の 133 本が走った） | `Test Files  133 passed (133)`・`Tests  4408 passed \| 2 expected fail \| 5 skipped (4415)` |

---

直す前から赤の 26b・37・58・66・69・85・107 は、CLAUDE.md の 3.4 節の表（58）か、PR 283 の頭で同じ数の行が赤だった（FAIL と PROBLEM の行の数を前と後で比べた: 26b 114・37 5・66 1・69 3・85 2・107 3、どれも同じ）。  
本 CR で増えた赤は 2 つで、どちらも本 CR の持ち場の外の台帳と試験が直す:

- **25** —— `PROBLEM  PND-938 says it moved to OPQ-23, but no | OPQ-23 | row of docs/spec holds it`。`pending-decisions.md` の `PND-938` を閉じると消える（8 節。統合役）。
- **44** —— `references to a retired or undefined specification ID went 63 -> 65`。`tests/contract/cr-932-the-texts-ai-reads-follow-the-bgqa122-answers.contract.test.ts` の 245・309・359 行が消した `OPQ-23` を指す。5.4 節で、次の Implementer の席が場面 5 の期待を新しい決まりに替えるときに消える。今の場面 5 は今のコードの値を見るので緑のまま。

## 10. 版（規則 10）

- **`GRS JSON` の形式の版は上げない。** スキーマの説明だけが変わる（規則 10 ではパッチ）。キー・型は変えない。
- **`Agent API` の版は上げない。** `Agent API` の名・型・説明は変えない。
- `grsApp` と `grsRelay` の版の bump（検査 85）は、スキーマの説明とプロンプトが変わったので、取り込みのときに統合役が打つ。
