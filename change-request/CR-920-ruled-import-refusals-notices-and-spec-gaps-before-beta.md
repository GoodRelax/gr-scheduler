# CR-920 —— 決めたのに当て忘れた取り込み・告知・仕様の文を、β の前に当てる（仕様）

> 状態: ⭐ **仕様（Designer の PR）を当てた。** 手で書く src と試験は 8 節の波 C1〜C7 の Implementer が当てる。2026-12-26、Projects の Designer のスレッド。
> 枝: `claude/project-thread-l5wa4z`。PR 198（`CR-921`、頭 `a55ff2a4`）の上に切り、PR 199（`CR-918` の W1・W2、頭 `277fe54a`）を合わせた（合わせの commit `8691a344`。衝突 6 ファイルは、`CR-919` の「疑義」と「記載漏れ」の分けと `CR-921` の行を残し、`CR-918` の語（マーク・バージョン）を当てて解いた）。
> 決まり: 0.1 節の 27 行（裁定 15 件、Reviewer の報告 2 件、BGQA101・BGQA103・BGQA111 の答え。#15・#16 は本 PR で当てる物が無い。#23 は BGQA111 が覆した）。**残る問いは 0。** BGQA111（2026-12-27）で、時差か小数秒の付いた日時は断らずに文書のタイムゾーンへ換算して開き、知らせることになった（GRS JSON・MSPDI・合流・重ね・`Agent API` の命令のすべて。5 節）。`OPQ-83`・`OPQ-84`・`OPQ-86` は本 PR が開け、答えで閉じた。席が決めたことは 0 の ③（覆してよい）。
> 新しい ID: 表 T-646 の `IMPS-2108`・`IMPS-2109`、表 T-241 の `IX-18`、表 T-106 の `VK-5`〜`VK-8`、表 T-105 の `X-6`、表 T-647 の `IMPS-2110`、表 T-233 の `RS-109`・`RS-110`・`RS-112`・`RS-113`、表 T-606 の `IMPS-2116`、表 T-032 の `MG-15`。`OPQ-83`・`OPQ-84`・`OPQ-86` は本 PR が開け、BGQA101・BGQA103・BGQA111 の答えで閉じた（付録 A.3 の番号は使い回さないので、空けたままにする）。`RS-111` と `OPQ-85` は開いた PR が使うので避けた（16:45Z と 17:20Z に確かめた）。当てる前に、本枝の木と開いている PR の頭（`RS-109`・`RS-110` は 2026-12-26 の 11:30Z、`IMPS-2116` は 12:10Z に開いていたすべての PR。開いた PR は `IMPS-2115` まで使う）で、どの ID も docs・src・tests・tools・change-request に書かれていないことを `git grep` で確かめた（`IX-17` は `retired.py` が退かせた番号、`OPQ-81`・`OPQ-82` は台帳が使うので避けた）。
> 材料: `/mnt/project-files/b-unapplied-rulings/beta-before-appliers.md`（1 節の「どこにも無い 14 件」）、`/mnt/project-files/b-pr189-191-193-verify/findings.md`（CD-7 と帯）、`/mnt/project-files/b-jdg320-comment-box/findings.md`（IMPS-830）、`/mnt/project-files/b-cr918-w1-w2/report.md`（2 節と 8 節）、`/mnt/project-files/b-pr192-review/pr192-prompt-review.md`（2 節と 3 節）、PR 197 の本文。

**触ってよいファイル（本 PR。ほかは読むだけ）**: 本 CR、`docs/spec/spec-ch1-3.md`・`spec-ch4-01.md`・`spec-ch4-04.md`・`spec-ch4-06.md`・`spec-ch4-07.md`・`spec-ch4-11.md`・`spec-ch4-12.md`・`spec-ch4-13.md`・`spec-ch4-14.md`・`spec-ch4-17.md`・`spec-ch5-01.md`・`spec-ch6-7.md`・`08-10-test.md`・`A-appendix.md`・`spec-ch4-03.md`、原稿 `published-entries.json`・ `docs/spec/_source/erd.json`・`display-words.json`・`notice-reasons.json`・`glossary.json`・`glossary-tables.json`・`settings.json`・`row-id-prefixes.json`、`npm run gen` と `npm run words` の出力（`docs/spec/_assets/fig-erd-detail.md`・`tbl-glossary.md`・`tbl-row-id-prefixes.md`・`tbl-settings.md`・`tbl-notice-reasons.md`・`tbl-published-entries.md`、`src/use-case/advance-screen-session/notice-values.ts` の生成の区画、`docs/spec/_source/grs-document.schema.json`、`src/adapter/screen-renderer/display-words.json`、`studies/82-anms-ndd-apply-plan/glossary-review/glossary-terms.tsv`）、`npm run gen:relations` の `docs/spec/_source/source-relations.json`、`tools/generate_image_to_grs_json_prompt.py` の `src/adapter/screen-renderer/image-to-grs-json-prompt.json`、仕様の文を引く試験 9 本（`cr-561`・`dfc-2458`・`cr-699`・`cr-860`・`t-239`・`cr-863`・`dfc-1620`・`cr-670`・`cr-856`）・`cr-755`、表 T-233 の行の数と語の照らしを留める試験 2 本（`t-233-reason-words-tell-the-row`・`cr-712-the-display-manner-of-every-task-group`）、`npm run gen:tests` の `docs/development-records/test-inventory.md`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の照らし合わせ（1 件 1 行）

| # | 裁定 | 決めたこと | 当てた所（本 PR） | 波 |
|---:|:---|:---|:---|:---|
| 1 | `JDG-4787`（BGQA89 の問 3 の a）／ `JDG-3289` | MSPDI の取り込みで、日程に効く値が決まった集合の外なら断り、要素と値を告げる。文は「{要素} の {値} は GRS が使えない値なので、このファイルを取り込めません」。日程に効かない値は持ち回って書き戻す | 表 T-646 の `IMPS-2108`、表 T-233 の `RS-109` と語（#20） | C3 |
| 2 | `JDG-4788`（問 4 の a）／ `JDG-3547` | 引出し線の先が無いファイルを、線だけ外して開き、知らせる。文は「引出し線の先が見つからないので、{count} 本の引出し線を外しました」 | 表 T-646 の `IMPS-2109`、表 T-233 の `RS-110` と語（#20） | C3 |
| 3 | `JDG-4792`（問 8 の a）／ `JDG-3474`・`JDG-3473` | 「押し出した」を言い直し、同じ形のもう 1 つの文と、仕様の「確定した押し出し」を「完了済みの遅延寄与」にそろえる | `display-words.json` の `delayReportReasons` の `settled`・`settledWhenTimeShown`、`IMPS-601`・`IMPS-631`・`DX-9` | 本 PR |
| 4 | `JDG-4793`（問 9 の a）／ `JDG-3297` | AI が読む注に Px・Percent・Ratio の 3 文を英語で書く。書く前に全部のキーがそのとおりかを確かめる | `erd.json` の頭の注 3 行 → `grs-document.schema.json` の `description` | 本 PR |
| 5 | `JDG-3613`（DFC-4076 の穴） | 持ち越した要素の位置のキーは「同じ一覧の中で前にある」実体を指す | `CD-7` の「前」を MSPDI に書く順（`Task` は木の順）にした | C4 |
| 6 | `JDG-3261`（DFC-4077） | 日時は `YYYY-MM-DDTHH:MM:SS` だけを通す（帯・小数秒を断る）。MSPDI から来た帯は落として取り込む | ⚠️ **BGQA111 が一部を覆した** —— 読むときは時差を換算し小数秒を捨てて開く（`IMPS-764`）。GRS が書く字（時差なし・秒まで）は `JDG-3261` のまま（`IMPS-946`）。`IV-14` は値として成り立たない時差だけを読めない値にする | C1 |
| 7 | `JDG-320` | 留める日が読めない箱は文書の開始日に描き、掴ませる | `IMPS-830` の 1 文目の根拠を実装に合わせ、開始日の無い文書の 2 文を足した（描くタスクのうち最も早い `start` の日に描く。その日も無ければ描かず、掴ませない）。PR 197 の `comment-box.ts` の `freePointInstantOf`（`startDate` → `layout.firstLaidDay` → 描かない）と同じ。`firstLaidDay` は描くタスクの最も早い `start` の日で、日付の読めない `Task` が立つ日（`undatedX`）と同じ | 無し（PR 197 が描く側を当てた） |
| 8 | `JDG-3300`・`JDG-4789`（問 5 の b）・`JDG-4818`（BGQA92 の問 5 の a） | PNG（文字の欄）と SVG（メタデータ）に書いた GRS のビルドの時刻を入れる。欄の名は `grs-built-at`（PNG は `tEXt` の鍵、SVG は `<metadata>` の中の `<meta name="grs-built-at" content="…"/>`） | 表 T-241 の `IX-18` | C2 |
| 9 | （裁定なし。報告: PR 192 の Reviewer の 3 節） | `IMPS-1385` の「必須の鍵として受ける」とスキーマの `required` の食い違い | `IMPS-1385` をスキーマに合わせた（受けるが必須にしない）。スキーマは変えない | 無し |
| 10 | `JDG-3432`・`JDG-3470` | 価値のことばは 8 つ（ペライチ・ぬるサク・すぐわか・直感操作・構造化データ・単一 HTML・遅延診断・AI 連携）。`CH-1` に「直感操作・構造化データ」、`CH-5` に「単一 HTML」を付け、AI 連携の目標と課題を持つ | 表 T-106 の `VK-5`〜`VK-8`（用語集の 4 語に `xSpecTableRowId`）、表 T-054 の `CH-1`・`CH-5`・`CH-8` の価値のことばの欄 | 無し |
| 11 | `JDG-3376` | 命令は `Zoom to Fit`（全体表示）。直訳でないので表 T-105 に足す | 表 T-105 の `X-6`（用語集の `zoomToFitIcon` を引く） | 無し |
| 12 | `JDG-3372` | 小さな印はどれも `Mark`（マーク）。「マーカー」と書かない | 表 T-006b の `A-5` を「マーク」の行に書き直した | 無し |
| 13 | （裁定なし。報告: PR 192 の Reviewer の 2 節。GRS JSON の形の凍結に従う） | `AT-100`・`AT-101` と `IV-22` の注は形のキーを省けると書くが、スキーマとコードは必須にしている | `AT-100`・`AT-101` の意味の欄と `IV-22` の注を、スキーマとコードに合わせた | 無し |
| 14 | BGQA99 の問 2 の a（PR 199 が当てた。台帳はまだ） | 単独の「日程」は「スケジュール」と書く | #3 の新しい文の「全体の日程」を「全体のスケジュール」にした（③ の 1） | 本 PR |
| 15 | `JDG-4790`（BGQA89 の問 6 の a） | `lagFormat` の説明の `as it is` → `unchanged` | `CR-919` が当てた。本 CR の `IMPS-2108` は、その文（GRS が読むのは 3・5・7、ほかの番号は書き換えずに残す）と食い違わない（③ の 3） | — |
| 16 | `JDG-4777` | 検査の基準線を問わずに上げない | 本 PR は基準線を 1 つも上げていない | — |
| 18 | `JDG-3473`（問 4-12-5 の 2）・`JDG-3474` | 押し出しは `delayContribution`（遅延寄与）。「押し出し」は名として使わない | 仕様の 21 か所と `S-397` の名と注（`settings.json`）の「押し出し」を「遅延寄与」に（`DQ-4` の名「押し出し日数」→「遅延寄与」、`DX-5`「終端ごとの遅延寄与」、`BD-4` の名「終端まで押し出す」→「終端から遅延寄与を配る」、`FR-132`・`IMPS-601`・`DX-9`・`DW-2`・`IMPS-1434`・`VM-7`・`MP-3`・`UF-271`・`IMPS-2067`・`SCN` の 1 行ほか）。`RP-8` の「押し出す」は線の位置をずらす別の意味なので残した。数え方: `grep -rn 押し出 docs/spec --include=*.md docs/spec/_source/settings.json`（前 22 行 → 後 1 行、`RP-8`） | 本 PR |
| 19 | `JDG-3473`（問 4-12-5 の 1 と 4） | 末端は `endTask`（末端タスク）、壁は `diagnosisBlocker`（診断阻害） | 遅延診断の意味の「終端」20 か所を「末端タスク」に、「壁」16 か所を「診断阻害」に（仕様・`settings.json`・`row-id-prefixes.json`・画面の語 `delayReportReasons` の `bottleneck`・`bottleneckWhenTimeShown` の ja・仕様を引く試験 5 本）。英語はもう `end tasks` と書いていた。別の意味の語は 12 節の表で残した | 本 PR |
| 17 | `JDG-3731`（GRS JSON の beta で `stackDirection` → `taskPlacementDirection`）／ `JDG-3807` | 文書のキーは `taskPlacementDirection`。スキーマ・`IMPS-1944`・`RN-5` はもう新しい名を書く | `ST-5` の括弧のキーを `taskPlacementDirection` に。仕様の手で書く `.md` に残る `stackDirection` は 0。残る 1 か所は生成物の表 T-104 の `K-73`（`tbl-glossary.md:274`）で、用語集の改名の印（`xAppliedToSpec: false`）が前の名を印字させている。印を外すと `npm run words` が `src` の画面の語の `K-73` の鍵も変え、`properties-panel.ts`・`input-command-translator.ts` が鍵 `stackDirection` で引く所の試験 3 本（62 件）が落ちた。⇒ 印は外さず、波 C5 に回した（③ の 10）。PR 199・PR 192 の頭も同じ 2 か所を残しており、両 PR の差分とは重ならない | 本 PR（`ST-5`）・C5（`K-73`） |
| 20 | BGQA101 の問 1 の a・問 2 の a（JDG の番号は統合役が振る） | 2 つの知らせの語のうち決まっていなかった 6 つを、席の案のとおりにする。作法は、MSPDI の値を断る行が `NT-1`・出す、引出し線を外した行が `NT-5`・時間で消す | 表 T-233 に `RS-109`（MSPDI の値を断る）・`RS-110`（引出し線を外した）、`display-words.json` の `reasons` に 2 行の日英 8 つ。付録 A.3 の `OPQ-83` を消し、`IMPS-2108`・`IMPS-2109` の未決の印を行の名に替えた | 本 PR（行と語）・C3（告げるコード） |
| 21 | BGQA101 の問 3 の a（同） | 番号の付いた追加のタイムゾーンの 4 行の英語の名は、単数の `Additional Time Zone 1` 〜 `Additional Time Zone 4`。GRS JSON のキー `additionalTimeZones` と、設定の全体を指す `K-145` の名 `Additional Time Zones` は変えない | 表 T-369 の `FO-15` | C6 |
| 22 | BGQA103 の問 2 の a・問 3 の a（同） | 問 2: MSPDI の値を断るとき、告げるのはファイルの中で最初に現れる要素 1 つだけ。問 3: `Agent API` の `importDocument` に渡された文書と起動の文書（`BT-1`）は、引出し線を外さずに `IV-2` で拒む | 問 2 は `IMPS-2108`（「1 つだけ」と、2 つ目からを並べない文を足した）。問 3 は `IMPS-2109` の最後の文が前から言うとおり（文は変えていない）。③ の 2 と 4 は席の決めでなくなった | C3 |
| 23 | BGQA103 の問 1 の a2（JDG の番号は統合役が振る） | 帯か小数秒の日時でファイルを開かず、場所と値を告げる | ⚠️ **BGQA111 が覆した**（develop には入っていない）。`RS-112`・`RS-113` の行は BGQA111 の知らせに付け替えた | — |
| 24 | BGQA111 の問 1（「換算ってβの前に直せないの？ 単純な計算だろ？ ほとんどのコンポーネントは問2のコンポーネントを使えるだろ？」） | 時差か小数秒の付いた日時を断らず、文書のタイムゾーンの時刻へ換算して開き、知らせる。日付だけの値は時差を外して同じ日。小数秒は捨てる。稼働時間の外でもそのまま。保存すると時差なし。AI の命令も換算して受ける | `IMPS-764`（1 つの純粋な関数 `convertedDateTimeOf`、`PI-1`）・`IMPS-2110`・`IV-14`・`FR-341`・`EX-4`・`IMPS-946`・表 T-233 の `RS-112`・`schemaNotes` | C1 |
| 25 | BGQA111 の問 2（a） | タイムゾーンの違う `GRS JSON` の合流と重ねで、入る文書のタイムゾーンから換算して知らせる | 表 T-032 の `MG-15`・表 T-233 の `RS-113` | C1 |
| 26 | BGQA111 の問 3（「a 投入する機能はテストしろ。」）と ★（国ごとの休日・稼働時間は「対応不要」） | 問 1 と問 2 を β の前に入れ、試験で確かめる。国ごとのカレンダーはやらない | 9 節の場面（日・印・米を通す場面ほか） | C1 |
| 27 | BGQA111 の問 4（a） | 換算の知らせの文と次の一手、合流・重ねの知らせ、場所の語 4 つ | 表 T-233 の `RS-112`・`RS-113` の語、`IMPS-2110` の場所の語。付録 A.3 の `OPQ-86` を消した | 本 PR（語）・C1 |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-11`（日程管理の基本の機能）・`GL-012` —— MSPDI の依存とカレンダーを黙って捨てず（`IMPS-2108`）、引出し線 1 本の誤りでファイル全体を開けなくしない（`IMPS-2109`）。帯の付いた日時を黙って現地の時刻と読まない（`IV-14`）。
- `CH-10`・`GL-004` —— 書き出した PNG と SVG がどのビルドから出たかを、絵だけで辿れる（`IX-18`）。
- `CH-8`・`GL-010` —— AI が読む注が、キーの名の終わりの単位を言う（#4）。
- `CH-7`・`GL-009` —— 遅延診断レポートが、何が何を遅らせたかを 1 回で言う（#3）。

### ② レビュー観点のどの条項を当て、何が出たか

規則 02 の 1 節（仕様が正）と 3.5、規則 07 の文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）と R1 の観点「仕様の重複・競合の排除」（同じことを 2 か所で言わない）、EARS。

- 文の決まり: 新しい英語の 4 文（#3 の 2 つ、#4 の 3 つのうち新しい形の 2 つ）は、どれも主語と動詞を持ち、代名詞 it を使わない。`The finished task delayed …` は裁定の英語そのままで、`settledWhenTimeShown` は同じ形の `{days} working days` を `{amount}` にしただけである。
- R1 の重複・競合の排除: 時差と小数秒の読み方の持ち主は `IMPS-764` の 1 行と 1 つの純粋な関数だけにした。`IV-14`（読めない値）・`IMPS-2110`（知らせ）・`MG-15`（合流と重ね）・`EX-4`（書き出し）は `IMPS-764` を指すだけにした。
- 確かめ（#4）: スキーマで名が `Px`・`Percent`・`Ratio` で終わるキーは 12 個（`bodyOffsetPx`・`cornerRadiusPx`・`dayWidthPx`・`minHeightPx`・`sizePx`・`taskGroupPanelWidthPx`・`widthPx`、`leftEdgeDayOffsetPercent`・`opacityPercent`・`taskGroupTopOffsetPercent`・`topEdgeTaskGroupOffsetPercent`、`displayScaleRatio`）。`Px` の 7 つはどれも CSS の px の長さ（`displayScaleRatio` の説明が「Px で終わるキーは CSS の px」と言う）、`Percent` の 4 つは 0〜100 の百分率、`displayScaleRatio` は 1 が等倍の倍率（列挙 0.5〜2、既定 1）。`Fraction` で終わるキーは 0 個。`verticalZoom.ratio` は名が `ratio` だけで「終わりが Ratio」に当たらず、説明が「既定の大きさに対する比」と言う。`percentComplete`・`isPercentCompleteLabelVisible` は Percent で終わらない。⇒ 3 文は全部のキーに合う。
- 確かめ（#2）: 本枝の木で、起動のテンプレートにコメントボックスを 1 つ足して `documentFromJson` → `validateImportedDocument` を通した。線先が無いタスク・無いハイライトボックス・無いタスクグループ（自由点）の 3 通りとも、文書ごと `IV-2` で断られた（`no Task of this document holds uid 99999` ほか）。線先がある自由点は開いた。⇒ 「今は開けない」は本当である。
- 確かめ（#6）: 同じ道に、`Project.startDate` と `Task.start` の末尾を変えた文書を通した。`+09:00`・`Z`・`-05:00`・`+0900`・`.500`（小数秒）は 5 通りとも開き、小文字の `z` だけが `IV-14` で断られた。⇒ 帯を断っていない（`calendar-day.ts` の `TIME_TAIL` が `(?:Z|[+-]\d{2}:?\d{2})?` で帯を受けて捨てる）。日付だけの字に付いた帯（`2027-01-04+09:00`）は `dayOf` が読まないので、今も断られる。
- 確かめ（#9）: スキーマの `required` は `["grsJsonVersion", "scheduleData"]`。`document.ts` は `$schema?`。`json-codec.ts:362` は読む前に `$schema` を外す。PR 192 の Reviewer が `$schema` を抜いた文書が開くことを動かして確かめた。⇒ 仕様の文だけが外れていた。
- 確かめ（#13）: `erd.json` の `Task` の `allOf` と `grs-json-schema.ts:387` はマイルストーンに `milestoneShape` を、ほかに `taskShape` を求める。PR 192 の Reviewer は `milestoneShape` を抜いたマイルストーンが開かないことを確かめた。`taskShape` も同じ `allOf` の片側で、同じ食い違いがあった。`'rectangle'`・`'diamond'` の既定は、形のキーを持たないタスクを別の種類として描くとき（表 T-339 の `BL-2`、前回予定の輪郭）に今も効くので、既定の文は残して、効く場面を書いた。
- OKPN・OMPV（07 の NDD の節、`JDG-3226`）: 本 PR が変えたデータ要素は `erd.json` の `AT-100`・`AT-101` の意味の欄と頭の注、`glossary.json` の 5 語である。キーと値は 1 つも足していない。OKPN —— `taskShape`・`milestoneShape` は今までどおり列挙の 1 種類だけを取る（必須と書いただけ）。頭の注の 3 文は、`Px`・`Percent`・`Ratio` の終わりがそれぞれ 1 種類の値（CSS の px の長さ・百分率・倍率）だけを取ると言い、12 個のキーの全部がそのとおりだった。`IX-18` の `grs-built-at` は文書のキーでなく PNG と SVG の欄の名で、ビルドの時刻の字 1 種類だけを取る（`grsApp` の BuiltAt と同じ字）。OMPV —— `'rectangle'`・`'diamond'` は、選んだ形でも既定の形でも同じ図形を言う（既定の文の効く場面を `BL-2` に限っただけ）。`taskPlacementDirection` の値（`topToBottom`・`bottomToTop`）は変えていない。⇒ 当たりは 0。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **#3 の新しい文は「全体のスケジュール」と書いた。** 裁定 `JDG-4792` の文は「全体の日程」だが、後の BGQA99 の問 2 の a（単独の「日程」は「スケジュール」）を PR 199 が画面の語に当て、隣の `DG-2` の文も「全体のスケジュールを {days} 日遅らせている」になった。裁定の文の残りは 1 字も変えていない。
2. ⭐ **引出し線を外した線先の置き場（`IMPS-2109`）**（`Agent API` の文書と起動の文書を `IV-2` で拒むことは、BGQA103 の問 3 の a で決まった。置き場は席の決めのまま）: 文書の開始日の `00:00`・木の順で最初の最上位のタスクグループ・帯の中ほど（50）の自由点とし、本文のずれを `{ dx: 0, dy: 0 }` にした。ずれ 0 の箱は引出し線を描かない（`LF-17`）ので、線だけが消え、箱は開始日に残って選べる。開始日の無い文書は最も早い `Task.start` の日、どちらも無い文書と、`Agent API` に渡された文書と起動の文書は、今のとおり `IV-2` で断る（`IMPS-2019` と同じ筋）。
3. ⭐ **「決まった集合」（`IMPS-2108`）は、交換相手のスキーマ（`mspdi_pj12.xsd`）が許す集合とした（4 節の表）。** 初めは `erd.json` の列の集合としたが、`DayType` の `0`（例外日）・`LagFormat` の `53` を持つ正しいファイルを断るので改めた（統合役が手元の XSD で確かめた）。集合の中で列が採らない値は、断らずに今のまま持ち回る。ただし毎日の例外の `1` より小さい `Period` は、`GRS` が例外の日を数えられないので断る（4 節の ⛔）。⚠️ `AT-48` の列挙に `53` を足すと GRS JSON のスキーマの列挙が変わるので、`AT-48` は変えていない。 `lagFormat` で `GRS` が読むのは 3・5・7 だけだが、集合の中のほかの番号（例 9 は週）は、`CR-919` が当てた説明のとおり書き換えずに残し、断らない。断るのは集合の外の番号（例 99）だけである。日程に効く要素は、依存の種別・ラグの単位・曜日・稼働する日か（曜日と例外日）・繰り返しの種類・繰り返しの間隔の 7 要素とし、`Resource/Type`・`Project/WeekStartDay` は日程に効かない側（持ち回る）に置いた。
4. ✅ **告げるのは最初に見つけた要素と値 1 つだけ（`IMPS-2108`）。** BGQA103 の問 2 の a で決まった（席の決めでなくなった）。`RS-96` と同じく件数を添えない。
5. ⭐ **`±HHMM` の時差（`+0900`）も換算する。** 小文字の `z`・14:00 を超える差（`+14:30`・`+25:00`）・分が 59 を超える差・秒の無い時刻に付いた時差は、値として成り立たない時差として `IV-14` の読めない値にする（今までどおり `Task` の列なら `FR-341`、ほかの列なら `FR-023`）。
6. ⭐ **`IMPS-830` に、開始日の無い文書の置き場を足した**（BOSS-Coordinator の指示）。描くタスク（割り付けが置き、絞り込みが残す `Task`）のうち最も早い `start` の日に描き、その日も無ければ描かず掴ませない。PR 197 の `freePointInstantOf` と同じ動きで、`JDG-320` が置き場を決めていない場合である。⚠️ 日付の読めない `Task` がその日に立つこと（PR 197 の `schedule-layout.ts` の `undatedX`）を定めた行は仕様に無いので、`IMPS-830` はその語に頼らず「描くタスクのうち最も早い `start` の日」と書いた。⚠️ PR 197 の試験 `jdg-320-…contract.test.ts` が引く `IMPS-830` の 3 文は、1 字も変えていない。
7. ⭐ **`CH-8` の価値のことばの欄に「AI 連携」を書いた。** `JDG-3470` が名指したのは `CH-1`・`CH-5` と「AI 連携の目標と課題を 1 つずつ足す」で、その目標と課題は後に `GL-010`・`CH-8` として足された。`VK-8` は `GL-010` を指す。同じく `VK-5` 直感操作は `GL-008`（直接掴んで動かす）、`VK-6` 構造化データは `GL-004`、`VK-7` 単一 HTML は `GL-005` を指す。
8. ⭐ **表 T-105 の `X-6` の理由の文は席が書いた**（「命令の働きを短い入口の語で言う。直訳の『収まるようにズーム』は入口の語として長い」）。英語と日本語の名は `JDG-3376` のまま。
9. ⭐ **#8 の PNG の欄は `IO-6`（クリップボード）の PNG にも同じに書く**（`IMPS-963` が `IO-4` と同じ画像と言う）。宿主が貼るときに欄を落としても補わない。
14. ⭐ **表 T-233 の 2 行の場面の文（`RS-109`・`RS-110`）は席が書いた。** 語（日英の `text`・`nextStep`）は BGQA101 の問 1・問 2 の答えのまま 1 字も変えていない。ただし `RS-109` の 3 つの文（日英の `text`・日本語の `nextStep`）は、BGQA110 の問 1 の a で代名詞（この・その・this）を指す物の名に替えた。`RS-109` は `RS-96` の隣、`RS-110` は `RS-98` の隣に置いた（どちらも MSPDI と開く流れの行の並び）。
15. ⭐ **時差の欄の英語の名は `FO-15` の升が持つ。** `IMPS-735` は「表 T-369 の `FO-15` の名（番号 1 〜 4 を添えた名）を持つ選ぶ欄」と `FO-15` を指すように直し、試験 `cr-755` の引用も同じ文にした（Reviewer の M7）。単数の語の置き場（画面の語の辞書のどこに足すか）は波 C6 が決める。
17. ⭐ **`DayType` が `0` の行の読み方（`IMPS-2116`）は MPXJ の読み手に合わせた**（BOSS-Coordinator の指示。4.1 節）。写しの扱い（7 節の 1）と 2003 までの版の例外日を書き出す形（7 節の 2）は、BOSS-Coordinator が a で進めると決めた。1 は、全部消した祝日が戻る穴を塞ぐため、例外日の値を変えたカレンダーでは写しを捨て、書き出す例外日が無いときは古い写しを書かない形に改めた（4.1 節の 6・11）。
16. ⭐ **表 T-064 の `PI-9` に `withLostLeaderLinesRemoved` を足した**（BOSS-Coordinator の指示、波 C3 の中の関数の名）。名は `withRangeAdded`・`withWeekdayToggled` と同じ「`with` ＋ 名詞 ＋ 過去分詞」の形で、内の関数の名なので外に出ない。⚠️ コードが無いので、本 PR の頭では検査 26b が赤になる（`PI-9` の `edit-document.ts` が書き出していない）。波 C3 がこの関数を書き出すと緑に戻る。
11. ⭐ **時差か小数秒の日時は、`Task` の列でも行を落とさず、換算して開く（`IMPS-2110`、BGQA111）。** タスクを黙って落とす動きは残さない（BOSS-Coordinator の指示）。
12. ⭐ **MSPDI も GRS JSON と同じ計算で換算する（`IMPS-764`）。** MSPDI を置き換えて開くときは、文書のタイムゾーンがその PC の標準時になる（`IMPS-745`）ので、換算先はその標準時である。`.000` を含む小数秒も捨てて、同じ知らせで数える。
13. ⭐ **表 T-054 の `CH-10` にも「構造化データ」を書いた**（Reviewer の F8）。`VK-6` が指す `GL-004` の親が `CH-10` で、ほかの 7 語は指す目標の親の課題に同じ語が載っている。`JDG-3470` の `CH-1` は残した。
10. ⭐ **#17 の `K-73` は本 PR で直さず、波 C5 に回した。** 用語集の印を外すことは、`src` の画面の語の鍵を変えることと切り離せない（同じ `npm run words` が両方を書く）。仕様だけの PR で `src` の 2 ファイルを直すと Designer の持ち場を越え、直さずに印を外すと試験が 62 件落ちる。

## 1. 版

| 何 | 今 | 後 | 理由 |
|:---|:---|:---|:---|
| GRS JSON | 1.1.0 | 変えない | キーと値を変えない。スキーマの `description`（頭の注）に 3 文を足しただけ。説明の文の足しが版に効くかは Integrator が規則 10 で決める（`CR-919` の #18 と同じ） |
| Agent API | 2.0.0（`CR-919`） | 変えない | 名を変えない。命令の日時と日の引数が受ける値の幅を広げた（時差と小数秒。規則 10 ではマイナーに当たる。`CR-919` の 2.0.0 と一緒に出すので上げない） |
| `grsApp`・`grsRelay` の BuiltAt | — | Integrator が上げる | 画面の語（`display-words.json`）と、同梱するスキーマの説明が変わる |

⚠️ **保存済みの文書への影響（Reviewer の F5）**: 波 C1 の後、時差（`Z`・`±hh:mm`・`±hhmm`）か小数秒の付いた日時を持つ `GRS JSON` は、今までどおり開くが、時差の分を換算した時刻になる（今は時差を読んで捨て、数字をそのまま読む）。換算したことは `RS-112` が告げ、保存すると時差なしで書く。そういう文書は、前の版の命令（PR 197 の前）、手で書いた文書、AI が書いた文書にありうる。今の木の見本と試験の文書には 0 件（Reviewer が `git grep -nE` で数えた）。リリースノートに載せるかと規則 10 の判断は Integrator に渡す。

## 2. 本 PR が当てたもの

| ファイル | 中身 |
|:---|:---|
| `spec-ch4-13.md` | 表 T-646 に `IMPS-2108`（MSPDI の日程に効く値）・`IMPS-2109`（引出し線の先が無い箱）と、RATIONALE の 5 行 |
| `spec-ch6-7.md` | `IV-14` に時差と小数秒の 2 文（換算して読む・値として成り立たない時差は読めない）、`IMPS-1317` の RATIONALE、`IV-22` の注、`IMPS-1385` と RATIONALE の 1 行 |
| `spec-ch4-11.md` | `IMPS-764` を「日時の読み方と時差の換算」に書き替えた（換算・小数秒・日付だけの値・合流と重ね・1 つの純粋な関数・`Agent API` の命令・稼働時間の外・保存・値として成り立たない時差） |
| `spec-ch4-12.md` | `IMPS-830` の 1 文目の根拠、開始日の無い文書の 2 文と RATIONALE |
| `spec-ch4-04.md` | `CD-7` の「前」を MSPDI に書く順に |
| `spec-ch4-06.md`・`spec-ch4-07.md` | `IMPS-601`・`IMPS-631`・`DX-9` の「確定した押し出し」→「完了済みの遅延寄与」 |
| `spec-ch4-14.md` | 表 T-241 に `IX-18` |
| `spec-ch1-3.md` | 表 T-006b の `A-5`、表 T-054 の `CH-1`・`CH-5`・`CH-8` |
| `spec-ch4-01.md` | `ST-5` のキー名 `stackDirection` → `taskPlacementDirection` |
| `spec-ch4-06.md`・`spec-ch4-07.md`・`spec-ch4-17.md`・`spec-ch5-01.md`・`spec-ch6-7.md`・`08-10-test.md`・`settings.json` | 「押し出し」→「遅延寄与」（#18） |
| `A-appendix.md` | 付録 A.3 の行は 0（`OPQ-83`・`OPQ-84`・`OPQ-86` は開けて、答えで消した） |
| `notice-reasons.json`・`display-words.json`（BGQA111） | 表 T-233 の `RS-112`（換算して開いた。`NT-5`・インポート結果）と `RS-113`（合流・重ねで換算した。`NT-5`・インポート結果）と語 |
| `notice-reasons.json`・`display-words.json`（`reasons`） | 表 T-233 に `RS-109`（`NT-1`・出す）・`RS-110`（`NT-5`・時間で消す）と、2 行の日英の語（#20）。生成物 `tbl-notice-reasons.md`・`notice-values.ts` の生成の区画・`src` の `display-words.json` |
| `spec-ch4-03.md` | 表 T-369 の `FO-15` に英語の単数の名（#21） |
| `spec-ch4-11.md` | `IMPS-735` が `FO-15` の名を指す（Reviewer の M7）。試験 `cr-755` の引用も同じ文に。表 T-606 に `IMPS-2116`（曜日の行に書いた例外日と、例外日の書き出し）と RATIONALE の 7 行 |
| 換算の持ち場（BGQA111） | `IMPS-2110` を「換算したことを告げる」に、`FR-341` の STATEMENT を「換算でも使えない値」に、`EX-4`・`IMPS-946` の例外を「時差か小数秒を持っていた日時」に。表 T-032 に `MG-15`（合流と重ね）。`agent-api-members.json` の `schemaNotes` の Times の文（`mcp-tool-descriptions.json` は生成物） |
| `published-entries.json`（波 C1 の名） | 表 T-064 の `PI-1` に `convertedDateTimeOf`（換算の 1 つの関数）、`PI-37` に `DatePlace`・`DatePlaceEntity`・`OffsetDateValueTold`、`PI-13` に `ImportCandidate`・`ImportVerdict`（`SingleHtmlShell` の開く路が読む。どれも外の層から内の層を読む向きで、表 T-061 に合う） |
| `spec-ch4-13.md`（追加） | `EX-4` の例外に `IMPS-2116`（M-5）、`IMPS-2108` の字を持たない要素と `Period` の上の端（M-6） |
| `erd.json` | `AT-71` の意味の欄に `WeekDays/WeekDay`（`DayType` 0）からも読むこと（L-6）。生成物 `fig-erd-detail.md`。スキーマは変わらない |
| `published-entries.json` | 表 T-064 の `PI-9` に `withLostLeaderLinesRemoved`（③ の 16）、`PI-1` に `rowsInTreeOrder`・`tasksInTreeOrder`（波 C4）。生成物 `tbl-published-entries.md` |
| `spec-ch4-04.md`（追加） | `CD-7` に、同じ実体を指すことになった持ち越しの要素の並びを保つ文（波 C4） |
| `spec-ch5-01.md`（追加） | `UF-131`（`schedule-invariants.ts`）の説明に木の順を足した |
| 試験 2 本（行の数と語の照らし） | `t-233-reason-words-tell-the-row` に 4 行（`RS-109`・`RS-110`・`RS-112`・`RS-113`）の照らしの指紋（`RS-109` の場面はスキーマの集合と毎日の例外の間隔、`RS-110` の場面は重ねるときに出さないことを書き足したので、指紋を取り直した。語は変えていない）、`cr-712-the-display-manner-of-every-task-group` に行の数（95 → 99、出す 47 → 48、時間で消す 23 → 24、インポート結果 8 → 10、語を持つ行 90 → 94）と、`RS-110` を時間で消す行に、`RS-112`・`RS-113` をインポート結果の行に。どちらも行を足す CR が毎回書き足す留め金で、弱めていない |
| `erd.json` | 頭の注に 3 文、`AT-100`・`AT-101` の意味の欄 |
| `display-words.json` | `delayReportReasons` の `settled`・`settledWhenTimeShown` の日英 |
| `glossary.json`・`glossary-tables.json` | 4 語に `xSpecTableRowId`（`VK-5`〜`VK-8`）、表 T-106 の 4 行、表 T-105 の `X-6` |
| 試験 5 本 | 仕様の文を一字一句で引く所を新しい文に（`cr-561`・`dfc-2458` の `IMPS-601`、`cr-699` の `IMPS-1385`、`cr-860` の `AT-101`）。`t-239` は `AT-101` の升を `bare()` で読んでいたが、升が `Task`・`allOf`・`BL-2` もコードの字で書くようになったので、升をそのまま読み、引用符で囲んだ綴り（`'diamond'`）を取る形にした。弱めていない —— `cr-699` は `required` に `$schema` が無いことを前から確かめており、`t-239` は今までどおり既定の綴りが描かれることを確かめる |
| 生成物 | `npm run gen`（`fig-erd-detail.md`・`tbl-glossary.md`・`tbl-row-id-prefixes.md`・`grs-document.schema.json`・`glossary-terms.tsv`）、`npm run words`（`src/adapter/screen-renderer/display-words.json`）、`npm run gen:relations`、画像の指示文（同梱のスキーマの説明が変わった）、`npm run gen:tests` |

変える前と後の文（外に出る物だけ）:

| 所 | 前 | 後 |
|:---|:---|:---|
| 遅延診断レポートの理由（ja） | 全体のスケジュールを {days} 日押し出した（完了済み） | 完了済みのタスクが、全体のスケジュールを {days} 日遅らせた |
| 同（ja、時刻を表示するとき） | 全体のスケジュールを {amount} 押し出した（完了済み） | 完了済みのタスクが、全体のスケジュールを {amount} 遅らせた |
| 同（en） | Pushed the whole schedule out by {days} working days (finished) | The finished task delayed the whole schedule by {days} working days |
| 同（en、時刻を表示するとき） | Pushed the whole schedule out by {amount} (finished) | The finished task delayed the whole schedule by {amount} |
| MSPDI の値を断る知らせ（`RS-109`、ja） | — | {element} の {value} は GRS が使えない値なので、MS Project のファイルを取り込めません ／ 次の一手: MS Project で GRS が使えない値を直してから、もう一度取り込んでください |
| 同（en） | — | GRS cannot import the MS Project file because {element} holds {value}, which GRS cannot use. ／ Correct the value in MS Project, then import the file again. |
| 引出し線を外した知らせ（`RS-110`、ja） | — | 引出し線の先が見つからないので、{count} 本の引出し線を外しました ／ 次の一手: 外したコメントボックスはプロジェクトの開始日の位置にあります。引き直すときは、コメントボックスを選んで線先を動かしてください |
| 同（en） | — | Removed {count} Leader Lines because the targets of the Leader Lines were not found. ／ The Comment Boxes now stand at the project start date. Select a Comment Box and move the Leader Target to draw the Leader Line again. |
| 番号の付いた追加のタイムゾーンの行の名（en、`FO-15`。画面は波 C6） | Additional Time Zones 1 〜 4 | Additional Time Zone 1 〜 4 |
| スキーマの頭の注（足した 3 文） | — | A key whose name ends in Px holds a length in screen pixels (CSS pixels).<br>A key whose name ends in Percent holds a percentage.<br>A key whose name ends in Ratio holds a scale factor, where 1 means the same size. |

## 3. 影響（`impact.py` と `induced.py`。本枝の木）

| 表 | 指す要求（1 次） | 2 次 |
|:---|---:|---:|
| 表 T-220 | 22 | 73 |
| 表 T-233 | — | 93 |
| 表 T-058 | 10 | 44 |
| 表 T-241 | 7 | 39 |
| 表 T-317 | 4 | 14 |
| 表 T-006b | 1 | 7 |
| 表 T-646・T-054・T-106・T-105 | 0 | 0 |

`induced.py FR-023 FR-341 IV-14 IV-2 IV-22 IMPS-764 IMPS-830 IMPS-1385 IMPS-1316 CD-7 IMPS-601 IMPS-631 DX-9 FR-025 A-5 CH-1 CH-5 CH-8 T-106 T-105 FR-019 IMPS-833`: 種 15 / 22（IMPS の 7 つは行の対象でない）、種の間の辺 5、循環 1（`FR-023 ↔ FR-341`）。⭐ 2 つの持ち物（`IMPS-2108`・`IMPS-2109` は `FR-023` の表、`FR-341` は触らない）を本 PR の 1 回で書いた。`IMPS-764` の ⚠️ の文は 2 つを指すだけである。

#17（`ST-5`）: `induced.py ST-5 K-73 S-58 IMPS-1944 RN-5` —— 種 4 / 5、種の間の辺 3、循環 1（`S-58 ↔ ST-5`）。値の行が持ち主の要求を指す決まりの形で、`S-58` は触らない（キー名だけを直し、既定の値は変えない）。

数（前 → 後、`check.sh` の数の行）: 10 節。

## 4. MSPDI の日程に効く値（`IMPS-2108`）

⚠️ **初めの版は集合を `erd.json` の列の集合としたが、それでは正しいファイルを断る**（波 C3 の作り手の報告）。`WeekDay/DayType` の `0` は例外日で、Project 2003 の世代が祝日をこの形で書く（`studies/01-mspdi/mspdi-enums-ja.md` の `WeekDay/DayType`（8）、`mspdi-pitfalls-ja.md` の C-2）。`erd.json` の `AT-73` は「`0` は本列は採らない」と書き、列の集合（1〜7）はスキーマの集合（0〜7）より狭い。そこで、断る集合を交換相手のスキーマの集合に替え、7 要素を 1 つずつ同じ根拠に照らした。

| 要素 | 列（`AT-`） | スキーマが許す集合（断るのはこの外だけ） | `erd.json` の列の集合 | 差（断らず、今の読み方のまま） | 根拠 |
|:---|:---|:---|:---|:---|:---|
| `PredecessorLink/Type` | `AT-46` | 0〜3 | 0〜3 | 無し | `mspdi-enums-ja.md` の 4 値 |
| `PredecessorLink/LagFormat` | `AT-48` | 25 値（3〜12・19・20・35〜44・51〜53） | 24 値（`53` が無い） | **`53`**（XSD に意味の説明は無い）。列を空にし、要素を持ち回る | 統合役が手元の XSD の 2201 行で 25 値を確かめた。`mspdi-enums-ja.md` の「`DurationFormat` から `21` だけを除いた 25 値」、`docs/review/inventory/A10-mspdi-summaries.md` の N-10 も同じ |
| `WeekDay/DayType` | `AT-73` | 0〜7 | 1〜7 | **`0`**（例外日）。断らず、`IMPS-2116`（4.1 節）のとおりに読む | 統合役が手元の XSD の 1247 行・1559 行で 8 値を確かめた。`mspdi-enums-ja.md` の 8 値、`mspdi-core-tree.md:128` |
| `WeekDay/DayWorking`・`Exception/DayWorking` | `AT-74`・`AT-81` | `0`・`1`・`true`・`false`（`xsd:boolean`） | 同じ（`booleanOf` が 4 つを読む） | 無し | `xsd:boolean` の字の集合 |
| `Exception/Type` | `AT-82` | 1〜9 | 1〜9 | 無し | `mspdi-enums-ja.md` の 9 値 |
| `Exception/Period` | `AT-204` | 整数（`xsd:integer`、下限も上限も無い。統合役が手元の XSD の 1394 行で確かめた） | 1 以上 | `Type` が `1` でない例外の `1` より小さい整数。列を空にし、要素を持ち回る。⛔ ただし `Type` が `1`（毎日）の例外の `1` より小さい整数は、スキーマに合っても**断る**（下の注） | Microsoft の `Exception` の説明（繰り返しの間隔、`IntegerValue`）と手元の XSD。断る理由はスキーマでなく、`GRS` の読み方（`working-calendar.ts` の `isNonRecurringException`） |
| `Resource/Type`・`Project/WeekStartDay` | `AT-87`・`AT-17` | 0〜1・0〜6 | 同じ | — | 日程に効かないので断らない（今のまま） |

⛔ **毎日の例外の `Period` だけは、スキーマに合っても断る。** 今の読み方では、`Period` が `1` より小さいと列が空になり、`isNonRecurringException` が「`Type` が `1` で `Period` が無い」を一度きりの例外と読む。すると繰り返しの規則の `TimePeriod`（例 5 年）の全部が休みに数えられる。`GRS` は `Period` を、毎日の例外が一度きりか繰り返すかを見分けるためだけに読むので、`1` より小さい間隔ではどちらとも決められない。`Type` が無いか `9` の例外は一度きりと決まり、`Type` が `2`〜`8` の例外は繰り返すと決まって数えに使われない —— どちらも `Period` を読まないので、`1` より小さくても断らない。

⭐ **字を持たない要素（`<LagFormat/>` など）は、7 つとも、要素が無いのと同じに読み、断らない**（PR 209 の確かめで出た）。今の `textColumn` は空の字を返し、`columnValueOf` が列に入れずに持ち回る —— 要素が無いときと同じく列が空になる。断る側の関数が空の字を「集合の外の値」と見ないようにする。

⭐ 差の値はどれも、今の `readColumns` の「列が持てない値は持ち回り、列を空にする」（`FR-021`・`EX-4`）のまま読む。断る 7 要素の外れた値だけを、その手前で拾う。⚠️ `DayType` が `0` の行は、断らないだけでなく読み方も変える（4.1 節）。今の `weekDaysOfCalendar` は `0` の行を 1 つでも見ると `WeekDays` を集まりごと持ち回り、稼働する曜日が 1 つも無いカレンダーになって `IV-17`（画面は `RS-21`）で断る —— develop の不具合である（波 C3 の作り手が MPXJ の見本 6 本のうち、Project 2007〜2016 が書いた 4 本で確かめた）。

### 4.1 曜日の行に書いた例外日（`IMPS-2116`、表 T-606）

**確かめた根拠**:

| 何を | どこで | 分かったこと |
|:---|:---|:---|
| `DayType` の列挙 | 統合役が手元の `mspdi_pj12.xsd` の 1247 行・1559 行 | `0`〜`7` の 8 値。`0` は Exception（例外日） |
| `0` の行の形 | `studies/01-mspdi/mspdi-core-tree.md:128`〜`134`、`mspdi-pitfalls-ja.md` の C-2 | `0` の行は `TimePeriod`（`FromDate`・`ToDate`）と `DayWorking`・`WorkingTimes` を持つ。`WeekDay/TimePeriod` の説明は「Defines a contiguous set of exception days」。Project 2003 の世代の形で、2007 からは `Exceptions/Exception` |
| 2 つの形が並ぶファイル | MPXJ の `MSPDIWriter.writeExceptions`（`github.com/joniles/mpxj`、master） | 書き手は `0` の行を「常に」書き、2007 からの版では `Exceptions` も書く。注に「Powerproject appears not to recognise new format data at all, and legacy data is ignored in preference to new data post MSP 2003」 |
| 読み手の選び方 | MPXJ の `MSPDIReader.readCalendar`・`readDay`・`readExceptionDay` | 先に `Exceptions` を読み、例外日が 1 つも無いときだけ `0` の行を例外日として読む（`readExceptionsFromDays = bc.getCalendarExceptions().isEmpty()`）。`1`〜`7` の行はどちらでも曜日として読む。`0` の行は `TimePeriod` の 2 つの日付で例外日を 1 つ作り、`WorkingTimes` があれば稼働の時間帯にする |
| 今の GRS | `mspdi-codec.ts` の `weekDaysOfCalendar`・`exceptionsOfCalendar` | `0` の行が 1 つでもあると、`isColumnValue` が `dayType` を採らずに `null` を返し、`WeekDays` を集まりごと持ち回る。曜日の行が無くなり、`IV-17` で断る |

**決めた形**（`IMPS-2116`。Reviewer の再レビュー（`367d2651`、`/mnt/project-files/b-pr200-review/pr200-holiday-rereview-367d2651.md`）の H-1〜H-4・M-1〜M-6 を当てた後）:

読むとき:

1. `WeekDays` は `0` の行があっても読む。`1`〜`7` の行は曜日、`0` の行は曜日の行に入れない。
2. `Exceptions` が XML の `Exception` を 1 つ以上持つカレンダー（2007 からの版）: `0` の行は写しとみなし、数えに使わず持ち回る。判じるのは XML の `Exception` の数で、`GRS` がその `Exception` を読めるかを問わない（M-1。読めない `Exceptions` は今までどおり丸ごと持ち回る）。
3. `Exceptions` が無いか空のカレンダー（2003 までの版）: `FromDate` と `ToDate` の両方を持つ `0` の行を 1 つずつ、`GRS` が足す例外日と同じ `type` `1` の例外日として読む（M-3。書き出しは `EX-13` の `Type` 1・`Occurrences` 1・`EnteredByOccurrences` 0 になり、MS Project が読める根拠のある形にそろう）。
4. 3 の行の日付が読めないときは、`Exception/TimePeriod` と同じに `IV-14` で開かない（帯と小数秒は `IMPS-2110`）（M-2）。
5. `TimePeriod` が無いか片方の日付しか無い行と、`GRS` が持てない `WorkingTimes`（6 本以上）を持つ行は、数えずに持ち回る（M-2）。

直すとき:

6. `CM-39` がカレンダーの例外日の**値を変えたとき**だけ、写しを捨てる。休日の設定は曜日だけを変えても `exceptions` を送る（`calendar-draft.ts:384`）ので、命令が来たことでなく値が変わったことで判じる（H-3）。「元に戻す」で写しも戻る。

書き出すとき:

7. 3 で例外日にした行は `Exceptions/Exception` として書き、`0` の行には書かない（`EX-4` の例外に足した。M-5）。
8. 1 つの `Calendar` に `WeekDays` は 1 つだけ。持ち回る `0` の行は `1`〜`7` の行の後に読んだ順で書く（H-1。今の書き手のまま持ち回りを置くと `WeekDays` が 2 つ並び、開き直すと先の `WeekDays` だけを読んで `IV-17` で断る）。
9. 書き出す例外日が 1 つ以上あれば、`Exceptions` は 1 つだけ。持ち回る空の `Exceptions` は書かない（H-2。今は空の `Exceptions` と例外日の `Exceptions` を 2 つ書き、開き直すと空のほうを読んで祝日が消える —— develop に前からある不具合でもある）。
10. `Exception` を `FromDate` の早い順に書くのは、例外日の値を変えたカレンダーと `0` の行から読んだ例外日を書くカレンダーだけ（M-4・N-3。MPXJ の書き手の注「Exceptions in an MSPDI file need to be sorted, or they are ignored」）。日が重なる例外日があれば並べない —— `GRS` は先に並ぶ例外日を数えに採る（`isWorkingDayAt`）ので、並べると休みの数えが変わる。ほかのカレンダーは読んだ順のまま書く（往復無損失）。
11. 書き出す `Exceptions` が 1 つも `Exception` を持たないときは、例外日に変えられる `0` の行（日付が読め、持てる `WorkingTimes` を持つか持たない行）を書かない（H-4・N-2）。持てない `WorkingTimes` の行は 5 のとおり持ち回って書く。3 で例外日に変えた行は `0` の行として残らないので、残るのは古い写しだけである。命令を通らずに例外日を消した文書（手で直した `GRS JSON`、`Agent API` の `importDocument` で渡した文書）からも、消した祝日が戻らない。

合流するとき:

12. 内容が同じカレンダーかを判じるとき（`MG-5`）、写しを比べない（L-6。今の `calendarContentKey` は `grs` も比べるので、写しだけが違うカレンダーが別になる）。

| 場面（2007 からの版を開いた後） | 書き出す `Exceptions` | 書き出す写し | 次に開いたとき |
|:---|:---|:---|:---|
| 何も変えない | 読んだまま（日付の順） | 読んだまま | 読んだ時と同じ |
| 曜日・週の始まり・時間帯だけ変える | 読んだまま | 読んだまま（6） | 読んだ時と同じ |
| 例外日を 1 つ消す・直す・足す | 変えた後の全部 | 無し（6 で捨てた） | `Exceptions` のとおり |
| 例外日を全部消す | 無し | 無し（6 で捨てた） | 例外日は無い（戻らない） |
| `GRS JSON` を手で直して例外日を全部消し、開いて書き出す | 無し | 無し（11 で書かない） | 例外日は無い（戻らない） |

**MS Project が読める根拠**（Reviewer の表に、そろえた後の形を足した）:

| 書き出す形 | 根拠 | 本 CR での扱い |
|:---|:---|:---|
| `Exceptions` の `Type` 1・`Occurrences` 1 | あり（`EX-13` が引く公式の例、MPXJ の書き手） | 2003 の形から読んだ例外日もこの形にそろえる（3） |
| `Exceptions` と古い `0` の行の両方 | あり（MPXJ の書き手が同じ形を書く） | 何も変えないファイルはこの形のまま |
| 日付の順の `Exceptions` | あり（MPXJ の注） | `GRS` が例外日を書き換えたカレンダーで、重なりが無いときだけ日付の順に書く（10）。何も直さないファイルの順の乱れはそのまま —— MS Project が無視するかは**確かめていない** |
| `Exceptions` が無く、`0` の行だけのファイルを MS Project 2007 からの版が読むか | **確かめていない**（推測: 新しい形が無ければ古い形を読む） | `GRS` はこの形を書かない（7・11）。読むほうは MPXJ に合わせた |
| 写しを捨てた後のファイルを古い形しか読まない道具（Project 2003・Powerproject）が読むか | 読めるが祝日が出ない（**確かめていない**） | 7 節の 1 のとおり受け入れる |

## 5. 時差と小数秒の扱い（`IMPS-764`・`IMPS-2110`・`MG-15`、BGQA111）

計算は 1 つの純粋な関数（表 T-064 の `PI-1` の `convertedDateTimeOf`）だけが持つ。下のどの入口も同じ関数を通るので、同じ瞬間はどこから入っても同じ値になる。例は文書のタイムゾーンが `UTC+09:00` のとき。

| 入口 | 字 | 後 |
|:---|:---|:---|
| GRS JSON を開く | `2027-01-04T09:00:00+05:30`・`Z`・`-08:00`・`+0900` | 換算して開く（`12:30`・`18:00`・翌日 `02:00`・`09:00`）。`RS-112` で個数と最初の値を告げる。タスクは落とさない |
| GRS JSON を開く | 小数秒（`09:00:00.500`） | 捨てて開く。`RS-112` で数える |
| MSPDI を開く | 時差・小数秒 | GRS JSON と同じ。置き換えて開くときの換算先はその PC の標準時（`IMPS-745`） |
| 両方 | 日付だけの字・例外日の `fromDate`・`toDate` に付いた時差 | 時差を外して同じ日。`RS-112` で数える |
| 両方 | 値として成り立たない時差（小文字の `z`・`+14:30`・`+25:00`・`+09:60`・`T09:00+09:00`） | `IV-14` の読めない値。今までどおり `FR-341`（`Task` の列）か `FR-023`（ほかの列） |
| GRS JSON の合流・重ね | 入る文書のタイムゾーンが違う（`UTC-08:00` の `2027-01-12T09:00:00`） | 換算する（`2027-01-13T02:00:00`）。`RS-113` で 2 つのタイムゾーンを告げる。日付だけの値と例外日は換算しない（`MG-15`） |
| MSPDI の合流・重ね | 時差なし | MSPDI はタイムゾーンを持たないので、今の文書の時刻として読む |
| `Agent API` の命令 | 時差・小数秒の付いた日時の引数 | 断らずに換算して書く。AI は `readDocument` で書いた値を読む（答えの形は変えない）。`EditDocument` が命令を 1 つずつ当てるときに換算する（画面の命令も通るが、時差も小数秒も持たないので値は変わらない）。1 つの束で `setScheduleDataTimeZone` を送ったときは、その命令を当てる時点の文書のタイムゾーンへ換算する。`importDocument` は、人が選んだ入れ方（置き換え・合流・重ね）の決まりに従う |
| `WorkingTime` の `fromTime`・`toTime`（時刻だけ） | `08:00:00+09:00` | 対象の外。今のまま読む（`CR-923` の持ち物） |

⚠️ GRS が書く字は変えない —— `GRS JSON` も MSPDI も時差なし・秒まで（`IMPS-946`、`JDG-3261`）。刊行するスキーマの `DateTime` の `pattern` も変えない（スキーマは GRS が書く形を言う。読む路は `pattern` で照合しない。`IMPS-1317`）。

覆した物: `JDG-3261` の「換算しない」（読む側だけ）、BGQA103 の問 1 の a2、PR 197 の `isCommandDateTime` が時差と小数秒を断ること（換算して受ける。読めない字は今までどおり断る）。

## 6. 足した要求（EARS）

本 PR が仕様に書いた文の要旨。正は仕様の各行である。

- `IMPS-2108`: If a read MSPDI XML holds, in `PredecessorLink/Type`, `PredecessorLink/LagFormat`, `WeekDay/DayType`, `WeekDay/DayWorking`, `Exception/DayWorking`, `Exception/Type` or `Exception/Period`, a value outside the set that `erd.json` gives the column, then GRS shall not import the file, and shall tell the path and value of the first such element.
- `IMPS-2108`: If any other element holds a value outside the column's set, then GRS shall keep the element as read and write it back, and shall not put the value into the column.
- `IMPS-2109`: If an opened GRS JSON holds a comment box whose Leader Target names a task, Highlight Box or task group that the document lacks, then GRS shall, before checking table T-220, turn the Leader Target into a free point at the document's start date, the first top task group and 50, set the body offset to zero, and open the document.
- `IMPS-2109`: When GRS has removed one or more Leader Lines on opening, GRS shall tell the count after the import.
- `IV-14`: A date-time text that ends in an offset that is not a value (a lower-case `z`, more than 14:00, minutes over 59, or an offset after a time without seconds) shall be unreadable; a valid offset and fractional seconds are read by `IMPS-764`.
- `FR-341`: If a date column of a read row holds a date the document cannot use, and the value stays unusable after `IMPS-764` converts the offset, removes the offset of a day and drops the fractional seconds, then GRS shall drop the row and import the rest.
- `IMPS-764`: When a date-time text ends in a valid offset, GRS shall convert the moment the text names, once and straight, to the destination document's time zone; a date-time without an offset shall be converted from the incoming document's time zone; GRS shall drop fractional seconds; GRS shall not convert the nine calendar-day fields and shall only remove an offset and fractional seconds from them; every entrance (opening GRS JSON or MSPDI, merging, overlaying, Agent API commands) shall use the one pure function `convertedDateTimeOf`.
- `IMPS-2110`: When GRS has converted, dropped fractional seconds from, or removed the offset of one or more date values of an input, GRS shall open the input and tell the count, the document's time zone, and the place, original text and converted text of the first such value (`RS-112`).
- `MG-15`: When GRS merges or overlays a GRS JSON whose schedule data time zone differs from the open document's, GRS shall convert the date-times of the incoming schedule data to the open document's time zone, shall not convert date-only values or calendar exceptions, and shall tell both time zones (`RS-113`).
- `IX-18`: When GRS exports a PNG or an SVG from a built page, GRS shall write the page's build time as `grs-built-at` (PNG `tEXt`, SVG `<metadata>`).
- `IX-18`: While the page holds no build time, GRS shall write neither field.
- `CD-7`: When GRS deletes a `Task`, GRS shall rewrite a position key to the nearest remaining task before the deleted task in the task tree order.

## 7. 告げる語（✅ BGQA101 で決まった 2 行と、BGQA111 の問 4 で決まった 2 行と場所の語）

BGQA101 の問 1・問 2 の答え（どちらも a）で、2 つの知らせの語 8 つが決まった。本 PR が表 T-233 の行と `display-words.json` の `reasons` に入れた（2 節の前と後の表）。

| 行 | 作法 | 表示の仕方 | 差し込む値 |
|:---|:---|:---|:---|
| `RS-109` MSPDI の値を断る | `NT-1`（`RS-96` と同じ） | 出す | `{element}`（要素の道すじ、例 `PredecessorLink/Type`）・`{value}`（読んだ字のまま） |
| `RS-110` 引出し線を外した | `NT-5`（`RS-98` と同じ） | 時間で消す | `{count}`（外した本数） |

**`IMPS-2116` の 2 つの選び（BOSS-Coordinator がどちらも a で進めると決め、オーナーに知らせる。後で変えられる）**:

| 問い | a（推奨） | b | c |
|:---|:---|:---|:---|
| 1. 2007 からの版のファイルで、`GRS` で例外日（祝日）を直してから MSPDI に書き出すとき、古い形の写し（`DayType` が `0` の行）をどうするか | ✅ BOSS-Coordinator が a で進めると決めた。ただし a のままでは全部消したときに祝日が戻るので（4.1 節の 6・11）、「例外日を変えないカレンダーは読んだまま書き戻し、`CM-39` で例外日を変えたカレンダーは写しを捨てる」に改めた。古い形しか読まない道具では、変えた後のカレンダーの祝日が出ない | 写しを書かない。古い形しか読まない道具では祝日が 1 つも出ない | 直した後の例外日から写しを作り直す。繰り返しの例外日は日付へ展開できないので写せず、写しは一度きりの例外日だけになる。作る手間がいちばん大きい |
| 2. 2003 までの版のファイル（`Exceptions` が無い）を読んで書き出すとき、例外日をどの形で書くか | ✅ a で進める（BOSS-Coordinator）。新しい形の `Exceptions` だけに書く。GRS が書く MSPDI は 2007 からの形なので、MS Project 2007 からの版はそのまま読む | 新しい形と古い形の両方に書く（MPXJ と同じ）。古い形しか読まない道具でも祝日が出るが、書く物が増える | — |

推奨の理由: 1 の a は今の「読めない物は原形のまま持ち回る」（`EX-4`）と同じ筋である。捨てるのは、写しが例外日と食い違い始める時（例外日を書き換えた時）だけにした。2 の a は、GRS が書く形（2007 から）にそろい、同じ例外日を 2 か所に書かない。

**✅ 換算の知らせ（BGQA111 の問 4 = a）**: 本 PR が表 T-233 の 2 行と `IMPS-2110`・`MG-15` に入れた。どちらも `NT-5` で、インポート結果（`U-62`）に出す。

| 行 | いつ | 文 | 次の一手 |
|:---|:---|:---|:---|
| `RS-112` | インポート（開く・合流・重ね）の値の時差を外したか、小数秒を捨てた（`IMPS-2110`） | ja「時差か小数秒の付いた日時 {count} 個を、文書のタイムゾーン（{zone}）の時刻に直しました。例: {place} {value} → {converted}」（⚠️ BGQA112 の推奨 a。BGQA111 の字は「直して開きました」）／ en「GRS converted {count} date-times with a time zone offset or fractional seconds to the time zone of the document ({zone}). Example: {place} {value} → {converted}」 | ja「保存すると、直した時刻を時差なしで書きます。元のファイルは変わりません」／ en「Saving writes the converted times without an offset. The original file does not change.」 |
| `RS-113` | タイムゾーンの違う `GRS JSON` を合流させたか重ねて、日時を換算した（`MG-15`） | ja「取り込んだ文書の時刻を、{fromZone} から、開いている文書のタイムゾーン（{zone}）の時刻に直しました」／ en「GRS converted the times of the imported document from {fromZone} to the time zone of the open document ({zone}).」 | ja「保存すると、直した時刻を書きます。取り込んだファイルは変わりません」／ en「Saving writes the converted times. The imported file does not change.」（⚠️ BGQA112 の推奨 a。合流では時差の無い値も直すので、`RS-112` の「時差なしで」は合わない） |

差し込む値: `{count}` は時差を外したか小数秒を捨てた値の個数（1 つの値は 1 度だけ数える）、`{zone}` は行き先の文書のタイムゾーン（`UTC+09:00` の形）、`{place}` は最初の値の場所（下）、`{value}` はファイルに書かれた字のまま、`{converted}` は換算した字、`{fromZone}` は入る文書のタイムゾーン。

**✅ 設定の日と列のフィルターの日（BOSS-Coordinator が決めた。後で変えられる）**: `documentSettings` の `fitDayRange` の 2 つと `scrollPosition.leftEdgeDay`、列のフィルターの `firstDay`・`lastDay` が時差か小数秒を持つとき、値を捨てず、時差と小数秒だけを外して日を残して読む。日は変わらず、画面の見え方だけの値なので、`RS-112` の個数にも例にも入れない。外に出る新しい文は無い（`IMPS-2110`）。

**起動時の埋め込みの文書**: 保存した `.html` に埋め込まれた文書を起動時に読む道（表 T-034 の `BT-1`）も換算の入口であり、`IMPS-764` と `IMPS-2110` の入口の並びに書いた。

**場所の語（`IMPS-2110`）**: 実体の語は、日本語を表 T-101（コメントボックスとハイライトボックスは表 T-103）、英語を表 T-233 のほかの行と同じ書き方にする —— データの語は小文字（`task`・`project`・`calendar`・`task group`）、UI パーツの名と画面の欄の名は Title Case（`Comment Box`・`Leader Target`・`Planned Start`）。欄の名は表 T-016 のプロパティパネルの語。欄の無い列 —— `Project.statusDate` は「プロジェクトの基準日」、前回予定のタスクは「前回予定のタスク「基本設計」（UID 12）の予定開始日」、例外日は「カレンダー「標準」（UID 1）の例外日「年末年始」の始まりの日」。BGQA111 の問 4 で決まった 4 つ —— `Task.stop` は「…の実績最終日」/ `the Actual Stop of …`、`Project.creationDate` は「プロジェクトの作成日」/ `the creation date of the project`、名の無い例外日は「…の 3 番目の例外日の始まりの日」/ `the Start of Exception Day 3 in …`、ハイライトボックスは「タスクグループ「設計」から「試験」までを覆うハイライトボックスの最初の日」/ `the First Day of the Highlight Box over the task groups "Design" to "Test"`。

## 8. 波（Implementer が並べて直せる形）

| 波 | 中身 | 触るファイル（ほかは読むだけ） | 前に入っているべき物 | 見積もり（推測） |
|:---|:---|:---|:---|:---|
| C1 時差と小数秒の換算 | 要求: 表 T-606 の `IMPS-764`（計算の持ち主）・表 T-647 の `IMPS-2110`（知らせ）・`FR-341`・`IV-14`・表 T-032 の `MG-15`（合流と重ね）・`EX-4`・`IMPS-946`・表 T-233 の `RS-112`・`RS-113`。PR 219 から組み替える —— **消す**: 開く路を断る作り（`document-intake.ts` の `offsetDateRefusalOf` と、`RS-113` を選ぶ帯の比べ）、断る試験、`jdg-3261` の「時差付きの GRS JSON は開かない」場面。**直す**: `cr-918-imps-764-a-zoned-date-time-from-mspdi` を、換算する形に直した `SCN-174`・`SCN-181`（`UTC+09:00` の PC で `Z` は 18:00、`-05:00` は 23:00）に合わせる。**残す**: 字の読み分け（`calendar-day.ts` の正規表現。日時用と時刻だけ用の 2 つ）、場所の語の辞書の部品（`datePlaces`・`DatePlace`・`DatePlaceEntity`）、`withUnusableDatesDropped` で行を落とさないこと、時刻だけの路を今のまま読むこと、MSPDI の `documentFromMspdi` が時差を落とす前の字を持つこと。**足す**: (1) `Schedule` の純粋な関数 `convertedDateTimeOf(text, toUtcOffsetMinutes, fromUtcOffsetMinutes, isCalendarDay)` と答えの型 `DateTimeConversion`（`text`（読めなければ `null`）と、`offsetRemoved`・`fractionDropped`・`zoneShifted` の 3 つの真偽。`offsetOrFractionTextOf` を置き換える）。どの値も 1 度だけ換算する —— 時差を持つ字はその時差から、時差を持たない字は `from` から `to` へ。小数秒は捨てる。日付だけの字は同じ日。暦の日の欄（`IMPS-764` の 9 つ —— `Exception` の `fromDate`・`toDate`、`HighlightBox`・`ColumnFilter` の `firstDay`・`lastDay`、`documentSettings` の `fitDayRange` の 2 つと `scrollPosition.leftEdgeDay`）は換算せず、時差と小数秒だけを外す。(2) GRS JSON と MSPDI を開く路（起動時に埋め込みの文書を読む `BT-1` の路を含む）で、日付と日時の欄の値をこの関数で換算し、`offsetRemoved` か `fractionDropped` の値を、着地した後に、文書に入った値だけ数えて `RS-112` を告げる（合流と重ねで入らない値は `MG-4`・`OP-9` が除く）。値は表 T-290 の `reportedCounts` の組に `insertedValues`（`zone`・`place`・`value`・`converted`）として載せ、`U-62` は値を入れた文を 1 行に並べて件数を別に出さない（`OffsetDateValueTold` から作る。`RS-113` は `fromZone`・`zone`）。`zoneShifted` だけの値は `RS-112` に数えず、1 つでもあれば `RS-113` を告げる。設定の日（`fitDayRange`・`scrollPosition.leftEdgeDay`）と列のフィルターの日は、時差と小数秒を外して日を残し、捨てず、`RS-112` に数えない。(3) `import-document.ts` の合流と重ねで、入る `GRS JSON` の `scheduleDataTimeZone` が今の文書と違えば、スケジュールデータの日時の列（タスクの予定・実績・期限・再開、プロジェクトの日時、前回予定のタスク、コメントボックスの線先の日時）を同じ関数で換算し、着地した後に、文書に入った値に `zoneShifted` が 1 つでもあれば `RS-113` を告げる（`MG-4`・`OP-9` が文書に入らないとした値を除く）。日付だけの列と例外日は換算しない。MSPDI の合流と重ねでは、時差を持つ値を今の文書のタイムゾーンへ換算し、時差を持たない値を今の文書の時刻として読む（PC の標準時へは換算しない）。(4) 命令の日時を、`EditDocument` が命令を 1 つずつ当てるとき（PR 197 の `isCommandDateTime`・`checkDateTime` の所）、形を確かめる前に、そのときの文書のタイムゾーンへ同じ関数で換算して受ける（読めない字は今までどおり断る）。adapter は触らない。完了の条件に、`cr-766-the-applycommands-input` の受ける字と断る字を `convertedDateTimeOf` に通す試験を含める（命令の schema が通す字は字が返り、断る字は `null`）。試験は 9 節の場面（日・印・米を通す場面、入口が違っても同じ値、`+05:30`、日付をまたぐ、小数秒、日付だけ、元に戻す、保存して開き直す、成り立たない時差）。 | `calendar-day.ts`・`schedule.ts`、`document-intake.ts`・`document-open-flow.ts`・`document-file-flow.ts`（`CR-921` の 2a の後は `opened-file-decoding.ts`）、`mspdi-codec.ts`、`import-document.ts`、`edit-document.ts`（命令の日時）、`notices.ts`・`screen-renderer.ts`、`display-words.json` と生成物、試験 | 本 PR、PR 193、PR 197 | 8〜10 時間 |
| C2 PNG と SVG の版 | `ExportScene` にビルドの時刻を持たせ、PNG の `IEND` の前に `tEXt`（鍵 `grs-built-at`）、SVG の `<metadata>` に `<meta name="grs-built-at" content="…"/>`。時刻は `document-file-flow.ts` の `pageBuiltAt()` を読む（読むだけ） | `src/adapter/image-exporter/image-exporter.ts`、`src/framework/single-html-shell/export-scene.ts`、試験 | 本 PR | 3 時間 |
| C3 2 つの知らせ | `IMPS-2108`（断る 7 要素。集合は 4 節の表のスキーマの集合で、`erd.json` の列の集合ではない。`DayType` `0`・`LagFormat` `53` は断らない。`Period` は `Type` が `1` の例外で `1` より小さいか持てない整数のときだけ断る。字を持たない要素は要素が無いのと同じ、`MspdiRefusalReason` に 1 つ、断りから行への写し）と `IMPS-2109`（いつも外し、前回予定として重ねる（`FR-015`）ときだけ `RS-110` を出さない —— 重ねるかは確かめた後に問うので、確かめる前に外す。重ねるときはコメントボックスを取り込まない。線先を外す純粋な関数を `edit-annotation.ts` に置き、開く流れで `validateImportedDocument` の前に呼ぶ）。表 T-233 の `RS-109`・`RS-110` はもう本 PR が足した（語も入っている）。波は、断りを `RS-109` に、外した本数を `RS-110` に写すだけで、`notice-reasons.json`・`display-words.json` を触らない | `mspdi-codec.ts`（`CR-921` の 1b の後は `mspdi-tasks.ts`・`mspdi-calendars.ts`）、`mspdi-xml.ts`、`document-intake.ts`（2a の後は `opened-file-decoding.ts`）、`document-file-flow.ts`（2a の後は `document-open-flow.ts`）、`src/use-case/edit-document/edit-annotation.ts`、`edit-document.ts`（`withLostLeaderLinesRemoved` を書き出す。表 T-064 の `PI-9` は本 PR が足した）、試験 | 本 PR。`CR-921` の 1b・2a より先でも後でもよい（後に入る側が関数の名で範囲を引き直す）| 5 時間 |
| C4 CD-7 の木の順 | `keysAfterDeletion` に渡す `tasks` を木の順にする。`rowsInTreeOrder`・`tasksInTreeOrder` を `Adapter` の `mspdi-imported-task-groups.ts` から `Entity` の `schedule-invariants.ts` へ移し、`schedule.ts` から書き出す（表 T-064 の `PI-1` に 2 行を本 PR が足した。`UF-131` の説明も合わせた）。MSPDI の書き出し（`mspdi-codec.ts`・`json-codec.ts` の取り込み）と `CD-7` が同じ関数を読む（`LR-1` を破らない）。`CD-7` の新しい文: キーを書き換えて 2 つ以上の持ち越しの要素が同じ実体を指すときは、書き換える前に MSPDI に書いた順のまま並べる（実測: 書き出し `1`・`3`・`9`・`2`・`8` で `2` を消すと、今は `1`・`3`・`8`・`9`、正しくは `1`・`3`・`9`・`8`）。試験: 木の順で数える場面（配列の順と木の順が違う文書）と、上の例。⚠️ 移した後、検査 26b の逆向きの基線（`crossing-names-baseline.txt`）に `tasksInTreeOrder` の行があれば Integrator が直す | `src/entity/document-model/schedule/schedule-invariants.ts`・`schedule.ts`、`src/adapter/document-codec/mspdi-imported-task-groups.ts`・`mspdi-codec.ts`・`json-codec.ts`、`src/use-case/edit-document/edit-document.ts`、試験 | 本 PR、PR 189（`withCarriedPositionsKept`）、`CR-919` の波 B（同じ `edit-document.ts`） | 3 時間 |
| C5 `K-73` のキー名 | `glossary.json` の `taskPlacementDirection` の改名（`from: stackDirection`）から `xAppliedToSpec: false` を外し、`npm run gen`・`npm run words`。`properties-panel.ts` の行の名と `input-command-translator.ts` の入口の名（`IC-101`）が画面の語を鍵 `stackDirection` で引く所を `taskPlacementDirection` に。Integrator が検査 84 の許可リストの 1 行（`screen \| K-73 \| stackDirection \| …`）を消す | `docs/spec/_source/glossary.json`（印 1 つ）と生成物（`tbl-glossary.md`・`display-words.json`・`glossary-terms.tsv`・`glossary-review-base.md`）、`src/adapter/screen-renderer/properties-panel.ts`、`src/adapter/input-command-translator/input-command-translator.ts`、試験（`cr-754-t-380-the-read-only-rows-in-their-groups.test.ts`・`cr-851-palette-names-and-no-ruler-rows.contract.test.ts`・`display-words.contract.test.ts`） | 本 PR、`CR-921` の 1b（`input-command-translator.ts` を分ける）と 1c（`properties-panel.ts` を分ける）。分けた後のファイルの名で直す | 1 時間 |
| C6 時差の欄の英語の名 | 番号の付いた 4 行の名を、英語は単数の `Additional Time Zone {number}`、日本語は今までどおり `K-145` の名に番号（`FO-15`）。今は `properties-panel.ts` の ``numbered = word => `${word} ${number}` `` が `K-145` の名（複数）に番号を添えている。単数の語の置き場は、画面の語の辞書の `timeZoneField` に部品を 1 つ足す（`tools/generate_display_words.py` の `TIME_ZONE_FIELD_PARTS` にも 1 つ）のが近い。⚠️ 部品の名は内の鍵（外に出ない）だが、語の字（`Additional Time Zone`）は BGQA101 の問 3 の a のとおりにする。試験は英語の 4 行の名と、日本語の名が変わらないこと | `docs/spec/_source/display-words.json`（`timeZoneField` だけ）と生成物、`tools/generate_display_words.py`、`src/adapter/screen-renderer/properties-panel.ts`、試験（`IMPS-735` と `cr-755` の引用は本 PR が直した。`display-words.contract.test.ts` の `NUMBERED_SETTINGS_ROWS`、`cr-690-…settings-face.test.ts` の `NUMBERED_ROWS`） | 本 PR、`CR-921` の 1c（`properties-panel.ts` を分ける）。C5 と同じファイルなので C5 と 1 本にまとめてよい | 1 時間 |
| C7 曜日の行に書いた例外日 | `IMPS-2116`（4.1 節の 1〜12）。読む: `weekDaysOfCalendar` は `0` の行を飛ばして `1`〜`7` の行を読み、`0` の行は別に集める。判じるのは XML の `Exception` の数（`exceptionsOfCalendar` の答えではない。M-1）。1 つ以上なら `0` の行を `Calendar` の `grs.passthrough` の `WeekDays.WeekDay`（元の要素の名のまま。`#` で始まる新しい鍵は作らない —— 作ると表 T-748 に行が要り、外に出る名前が増える）に置く。0 なら `FromDate`・`ToDate` の両方を持つ `0` の行を `Exception`（`type` 1、`fromDate`・`toDate`・`dayWorking`・`workingTimes`）に変え、日付が読めなければ `IV-14`（帯と小数秒は `IMPS-2110`）、片方の日付しか無い行と持てない `WorkingTimes` の行は持ち回る。直す: `edit-calendar.ts` の `withExceptions` の `isSame` の後（例外日の値が変わったときだけ）で写しを捨てる。書く: `writtenCalendar` が `WeekDays` を 1 つにまとめ（`writtenLists` が `Project` の下でしている形）、`1`〜`7` の行の後に写しを書く。`Exceptions` を 1 つにまとめ、持ち回る空の `Exceptions` を書かない。`Exception` を `fromDate` の順に並べるのは、例外日の値を変えたカレンダーと `0` の行から読んだ例外日を書くカレンダーだけで、日が重なる例外日があれば並べない。ほかは読んだ順のまま。書き出す `Exception` が 0 なら、例外日に変えられる写しの行（日付が読め、持てる `WorkingTimes`）を書かない —— 持てない `WorkingTimes` の行は書く。合流: `calendarContentKey` が写しを比べない。試験: (1) 2003 の形（`Exceptions` なし、`0` の行 2 つ）で例外日 2 つが数えに入り、休日の設定の一覧に出て、書き出しが `Type` 1・`Occurrences` 1 になる (2) 2007 の形で祝日を 1 度だけ数え、書き出しの `WeekDays` が 1 つだけで、写しが `1`〜`7` の行の後に戻り、書き出したファイルが開き直せる (3) `0` の行を持つカレンダーが `IV-17` で断られない（今の不具合の再現） (4) `TimePeriod` の無い行・片方の日付だけの行が持ち回られる (5) 日付の読めない `0` の行で `IV-14` (6) 2007 の形で例外日を全部消して書き出し、開き直しても祝日が戻らない (7) 1 つだけ消して書き出すと写しが無い (8) 曜日だけを変えると写しが残る (9) 「元に戻す」で写しも戻る (10) 空の `Exceptions` のファイルに祝日を足して書き出し、開き直しても祝日が残る (11) 足した祝日が日付の順に書かれ、何も直さないファイルは順の乱れた例外日も読んだ順のまま書かれる (11b) 日が重なる例外日（「1/5 稼働」「1/1〜1/10 休み」の順）を持つ 2003 の形のファイルで、書き出して開き直しても 1/5 が稼働日のまま (11c) `Exceptions` の無いファイルの、時間帯が 6 本ある `0` の行が書き出しで消えない (12) 写しを残したまま例外日を消した `GRS JSON` を開いて書き出すと写しが書かれない (13) XML の `Exception` はあるが読めない（`WorkingTime` が 6 本）カレンダーで、`0` の行が例外日に変わらない (14) 写しだけが違う 2 つのカレンダーが合流で 1 つになる。MPXJ の見本は持ち込まず、試験の XML は手で書く | `src/adapter/document-codec/mspdi-codec.ts`（`CR-921` の 1b の後は `mspdi-calendars.ts`）、`src/use-case/edit-document/edit-calendar.ts`、`src/use-case/import-document/import-document.ts`（`calendarContentKey`）、試験（新しい試験 1 本。今の `cr-710-w1-ex-working-times-and-durations-round-trip.test.ts`・`dfc-557-mspdi-notices-are-told.contract.test.ts` が `WeekDays` と `Exceptions` を読む所を確かめる） | 本 PR。C3 と同じ `mspdi-codec.ts` を触るので、C3 と 1 本にまとめるか、C3 の後に続ける。`CR-921` の 1b と順を合わせる | 5 時間 |

開いている波とのファイルの重なり（`CR-921` の 8 節、`CR-919` の 7 節、`gh api repos/goodrelax/gr-scheduler/pulls/<n>/files`、2026-12-26）:

| 本 CR の波 | `CR-921` 1a | 1b | 1c | 2a | 3a | 3b | `CR-919` A | B | ほか |
|:---|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| 本 PR（仕様） | — | — | — | — | — | — | `display-words.json`（A は `delayReportStatuses`、本 PR は `delayReportReasons`。行が違うので git が合わせる） | — | PR 192・199 と仕様の同じファイル（PR 199 は合わせ済み） |
| C1 | — | — | — | `document-intake.ts` | — | — | `display-words.json`（別の鍵） | — | PR 193・PR 197 の後、C3 と `notice-reasons.json`・`display-words.json` の `reasons` を分け合う（行が違うので git が合わせる） |
| C2 | — | — | — | — | — | — | — | — | — |
| C3 | — | `mspdi-codec.ts` | — | `document-intake.ts`・`document-file-flow.ts` | — | — | `display-words.json`（別の鍵） | — | PR 193（`mspdi-codec.ts`）、PR 197 の続き（命令の側が `edit-annotation.ts` を直すなら） |
| C4 | — | — | — | — | — | — | — | `edit-document.ts` | PR 189 |
| C5 | — | `input-command-translator.ts` | `properties-panel.ts` | — | — | — | — | — | PR 196（`input-command-translator.ts`） |
| C7 | — | `mspdi-codec.ts` | — | — | — | — | — | — | C3（`mspdi-codec.ts`）、PR 193（`mspdi-codec.ts`） |
| C6 | — | — | `properties-panel.ts` | — | — | — | `display-words.json`（別の鍵） | — | C5（`properties-panel.ts`） |

⭐ 並べ方: C2 は本 PR の後すぐに始められる（どの波とも重ならない）。C1 は PR 193・PR 197 の後（告げる語は本 PR が入れた。PR 219 を組み替える）。C3 も本 PR の後すぐに始められる（語は本 PR が入れた）。C4 は PR 189 と `CR-919` の波 B の後。C5 は `CR-921` の 1b・1c と PR 196 の後。C6 は `CR-921` の 1c の後（C5 と 1 本にまとめてよい）。C5・C6 は C1 を待たない —— C1 と重なるのは `display-words.json` と `generate_display_words.py` だけで、鍵（C1 は場所の語、C6 は `timeZoneField`）と行が違うので git が合わせる。C7 は本 PR の後すぐに始められるが、C3 と同じ `mspdi-codec.ts` を触るので C3 とまとめるか続ける（β の前に入れる）。

## 9. 場面（Gherkin。波の試験と Verifier が照らす場面）

```gherkin
Feature: GRS refuses an MSPDI file whose schedule values GRS cannot use

  Scenario: A dependency type outside the set refuses the file
    Given an MSPDI XML whose task 5 holds a PredecessorLink with Type 4
    When the person opens the file
    Then GRS does not import the file
    And GRS tells only the element PredecessorLink/Type and the value 4 in the words of RS-109
    And the open document stays as before

  Scenario: A lag format inside the set but not read by GRS still imports
    Given an MSPDI XML whose PredecessorLink holds LagFormat 9
    When the person opens the file
    Then GRS imports the file
    And exporting the document to MSPDI writes LagFormat 9 back as read

  Scenario: Two elements outside the set name only the first one in the file
    Given an MSPDI XML whose task 5 holds a PredecessorLink with Type 4
    And whose calendar holds a WeekDay with DayType 9 later in the file
    When the person opens the file
    Then GRS does not import the file
    And GRS tells only the element PredecessorLink/Type and the value 4 in the words of RS-109

  Scenario: A file with holidays written as WeekDay DayType 0 still imports
    Given an MSPDI XML whose calendar holds a WeekDay with DayType 0 and a TimePeriod from 2027-01-01 to 2027-01-03
    And whose other WeekDay elements hold DayType 1 to 7
    When the person opens the file
    Then GRS imports the file
    And GRS shows no notice of RS-109

  Scenario: An empty element reads as if the element were absent
    Given an MSPDI XML whose PredecessorLink holds an empty LagFormat element written as <LagFormat/>
    When the person opens the file
    Then GRS imports the file
    And GRS shows no notice of RS-109
    And the dependency has no lag format, the same as a PredecessorLink without LagFormat

  Scenario: A lag format 53 inside the schema set still imports
    Given an MSPDI XML whose PredecessorLink holds LagFormat 53
    When the person opens the file
    Then GRS imports the file
    And exporting the document to MSPDI writes LagFormat 53 back as read

  Scenario: A daily exception with period 0 refuses the file
    Given an MSPDI XML whose calendar holds an Exception with Type 1 and Period 0 from 2027-01-01 to 2031-12-31
    When the person opens the file
    Then GRS does not import the file
    And GRS tells only the element Exception/Period and the value 0 in the words of RS-109

  Scenario: An exception that does not repeat keeps opening with period 0
    Given an MSPDI XML whose calendar holds an Exception with Type 9 and Period 0 on 2027-01-01
    When the person opens the file
    Then GRS imports the file
    And 2027-01-01 is a day off

  Scenario: A day type outside the schema set refuses the file
    Given an MSPDI XML whose calendar holds a WeekDay with DayType 8
    When the person opens the file
    Then GRS does not import the file
    And GRS tells only the element WeekDay/DayType and the value 8 in the words of RS-109

  Scenario: A resource type outside the set is carried, not refused
    Given an MSPDI XML whose Resource holds Type 7
    When the person opens the file
    Then GRS imports the file
    And exporting the document to MSPDI writes the Resource Type 7 back as read

Feature: Deleting a task keeps the carried elements in the order they were written

  Scenario: Two carried tasks that come to point at the same task keep their order
    Given a document whose MSPDI export writes the tasks 1, 3, 9, 2 and 8, where 9 and 8 are carried elements placed after 3 and after 2
    When the person deletes task 2
    Then the carried element 8 points at task 3
    And the MSPDI export writes the tasks 1, 3, 9 and 8 in that order

Feature: GRS reads the exception days written as WeekDay DayType 0

  Scenario: A Project 2003 calendar counts its DayType 0 rows as exception days
    Given an MSPDI XML whose calendar has no Exceptions element
    And whose WeekDays hold DayType 1 to 7 with Monday to Friday working
    And a WeekDay with DayType 0, DayWorking 0 and a TimePeriod from 2027-01-01T00:00:00 to 2027-01-01T23:59:00
    When the person opens the file
    Then GRS imports the file
    And 2027-01-01 is a day off and is listed in the Holiday Settings as one exception day
    And exporting the document to MSPDI writes 2027-01-01 once, as an Exception under Exceptions with Type 1, Occurrences 1 and EnteredByOccurrences 0, and no WeekDay with DayType 0

  Scenario: A Project 2007 calendar counts each holiday once
    Given an MSPDI XML whose calendar holds an Exception from 2027-01-01 to 2027-01-01 under Exceptions
    And whose WeekDays hold DayType 1 to 7 and a WeekDay with DayType 0 for the same 2027-01-01
    When the person opens the file
    Then GRS imports the file without refusing it with IV-17
    And 2027-01-01 is counted as one day off
    And exporting the document to MSPDI writes the WeekDay with DayType 0 back as read, after the rows for DayType 1 to 7

  Scenario: Deleting every holiday of a Project 2007 calendar does not bring the holidays back
    Given the person opened an MSPDI XML whose calendar holds the Exception 2027-01-01 under Exceptions and the same day as a WeekDay with DayType 0
    When the person deletes the exception day 2027-01-01 in the Holiday Settings and applies the change
    And the person exports the document to MSPDI and opens the exported file
    Then the exported file holds no Exceptions element and no WeekDay with DayType 0
    And 2027-01-01 is a working day

  Scenario: Editing one holiday of a Project 2007 calendar drops the old copy
    Given the person opened an MSPDI XML whose calendar holds the Exceptions 2027-01-01 and 2027-01-02 and the same two days as WeekDay elements with DayType 0
    When the person deletes the exception day 2027-01-02 in the Holiday Settings and applies the change
    And the person exports the document to MSPDI
    Then the exported file holds the Exception 2027-01-01 under Exceptions
    And the exported file holds no WeekDay with DayType 0

  Scenario: Undo brings the old copy back with the holiday
    Given the person opened an MSPDI XML whose calendar holds the Exceptions 2027-01-01 and 2027-01-02 and the same two days as WeekDay elements with DayType 0
    And the person deleted the exception day 2027-01-02 in the Holiday Settings and applied the change
    When the person presses Undo once
    And the person exports the document to MSPDI
    Then the exported file holds both WeekDay elements with DayType 0 as read

  Scenario: Changing only the working weekdays keeps the old copy
    Given the person opened an MSPDI XML whose calendar holds the Exception 2027-01-01 under Exceptions and the same day as a WeekDay with DayType 0
    When the person makes Saturday a working day in the Holiday Settings and applies the change
    And the person exports the document to MSPDI
    Then the exported file holds the WeekDay with DayType 0 as read
    And the exported file holds exactly one WeekDays element and one Exceptions element

  Scenario: An exported Project 2007 calendar opens again
    Given the person opened an MSPDI XML whose calendar holds the Exception 2027-01-01 under Exceptions and the same day as a WeekDay with DayType 0
    When the person exports the document to MSPDI without editing it
    Then the exported Calendar holds exactly one WeekDays element whose WeekDay with DayType 0 comes after the rows for DayType 1 to 7
    And GRS opens the exported file without refusing it with IV-17

  Scenario: A GRS JSON whose exception days were deleted by hand does not bring the holidays back
    Given a GRS JSON whose calendar has no exception days and still carries a WeekDay with DayType 0 for 2027-01-01
    When the person opens the file and exports the document to MSPDI
    Then the exported Calendar holds no WeekDay with DayType 0 and no Exceptions element
    And 2027-01-01 is a working day when GRS opens the exported file

  Scenario: An empty Exceptions element does not swallow a holiday added in GRS
    Given an MSPDI XML whose calendar holds an empty Exceptions element written as <Exceptions/>
    When the person adds the exception day 2027-05-03 in the Holiday Settings and applies the change
    And the person exports the document to MSPDI and opens the exported file
    Then the exported Calendar holds exactly one Exceptions element
    And 2027-05-03 is a day off

  Scenario: Exception days are written in date order after an edit
    Given an MSPDI XML whose calendar holds the Exception 2027-01-01
    When the person adds the exception day 2026-05-01 in the Holiday Settings and applies the change
    And the person exports the document to MSPDI
    Then the Exception for 2026-05-01 comes before the Exception for 2027-01-01

  Scenario: An unedited calendar keeps the order it was read in
    Given an MSPDI XML whose calendar holds the Exceptions 2027-01-05 working and 2027-01-01 to 2027-01-10 off, in that order
    When the person exports the document to MSPDI without editing the calendar
    Then the exported Exceptions hold the two exceptions in the order they were read
    And 2027-01-05 is a working day when GRS opens the exported file

  Scenario: A DayType 0 row with six working times survives the export
    Given an MSPDI XML whose calendar has no Exceptions element and a WeekDay with DayType 0, a readable TimePeriod and six WorkingTime elements
    When the person opens the file and exports the document to MSPDI
    Then the exported Calendar holds that WeekDay with DayType 0 as read

  Scenario: A DayType 0 row whose date cannot be read refuses the file like an Exception would
    Given an MSPDI XML whose calendar has no Exceptions element and a WeekDay with DayType 0 whose FromDate is 2027-13-01T00:00:00
    When the person opens the file
    Then GRS does not import the file and tells the place and the value as for IV-14

  Scenario: A DayType 0 row without a TimePeriod is carried
    Given an MSPDI XML whose calendar has no Exceptions element and a WeekDay with DayType 0 and no TimePeriod
    When the person opens the file
    Then GRS imports the file
    And no day is counted off for that row
    And exporting the document to MSPDI writes that WeekDay back as read

Feature: GRS opens a file whose Leader Line points at nothing

  Scenario: A comment box pointing at a missing task opens without its Leader Line
    Given a GRS JSON whose comment box has a Leader Target of type task with taskUid 99999 that no task holds
    When the person opens the file
    Then GRS opens the document
    And the comment box keeps the text and style
    And the Leader Target is a free point at 00:00 of the project start date in the first top task group at 50
    And the body offset of the comment box is 0 and 0, so GRS draws no Leader Line
    And GRS tells the count 1 in the words of RS-110

  Scenario: The document saved after the removal opens without a second notice
    Given the person saved the document opened in the scenario above
    When the person opens the saved file
    Then GRS opens the document without removing any Leader Line

  Scenario: Overlaying a file as the previous plan tells nothing about Leader Lines
    Given a GRS JSON whose comment box has a Leader Target of type task with taskUid 99999 that no task holds
    When the person opens the file and chooses to overlay the file as the previous plan
    Then GRS draws the tasks of the file as the previous plan
    And GRS takes in no comment box from the file
    And GRS shows no notice of RS-110

  Scenario: A document given to the Agent API keeps refusing a Leader Line that points at nothing
    Given a GRS JSON whose comment box has a Leader Target of type task with taskUid 99999 that no task holds
    When an agent passes the document to importDocument
    Then GRS refuses the document with IV-2 and removes no Leader Line

Feature: The numbered additional time zone rows carry a singular English name

  Scenario: The English rows read Additional Time Zone 1 to 4
    Given the language is English
    When the person opens the Settings panel
    Then the four numbered rows read Additional Time Zone 1, Additional Time Zone 2, Additional Time Zone 3 and Additional Time Zone 4
    And the GRS JSON key of the setting stays additionalTimeZones

  Scenario: An Agent API document with a missing target is still refused
    Given a document handed to the Agent API whose comment box points at a missing Highlight Box
    Then GRS refuses the document under IV-2

Feature: A date-time with a time zone offset or fractional seconds is converted to the document's time zone

  Scenario Outline: An offset or fractional seconds in a GRS JSON task date is converted on open and told
    Given a GRS JSON whose schedule data time zone is UTC+09:00
    And whose task "Integration Test" with uid 12 has the start "<value>"
    When the person opens the file
    Then GRS opens the document and the task "Integration Test" starts at "<converted>"
    And the Import Report lists RS-112 with the count 1, the zone "UTC+09:00", the place "the Planned Start of the task \"Integration Test\" (UID 12)", the value "<value>" and the converted value "<converted>"

    Examples:
      | value                         | converted           |
      | 2027-01-12T09:00:00-08:00     | 2027-01-13T02:00:00 |
      | 2027-01-04T09:00:00+05:30     | 2027-01-04T12:30:00 |
      | 2027-01-04T09:00:00Z          | 2027-01-04T18:00:00 |
      | 2027-01-04T09:00:00+09:00     | 2027-01-04T09:00:00 |
      | 2027-01-04T09:00:00+0900      | 2027-01-04T09:00:00 |
      | 2027-01-04T09:00:00.500       | 2027-01-04T09:00:00 |
      | 2027-01-04T09:00:00.500+05:30 | 2027-01-04T12:30:00 |

  Scenario: Every converted value is counted, and the first one is the example
    Given a GRS JSON whose schedule data time zone is UTC+09:00
    And whose project startDate is "2027-01-04T08:00:00Z" and whose task "Fix" with uid 13 has the finish "2027-01-13T18:00:00+05:30"
    When the person opens the file
    Then the project starts at "2027-01-04T17:00:00" and the task "Fix" finishes at "2027-01-13T21:30:00"
    And RS-112 tells the count 2 and the example "the start date of the project 2027-01-04T08:00:00Z → 2027-01-04T17:00:00"

  Scenario: A calendar day with an offset keeps its written date and time
    Given a GRS JSON whose schedule data time zone is UTC+09:00
    And whose Highlight Box over the task groups "Design" to "Test" has the first day "2027-01-12-08:00"
    And whose calendar "Standard" with uid 1 has the exception day "MLK Day" from "2027-01-18T00:00:00-08:00" to "2027-01-18T23:59:00.500-08:00"
    When the person opens the file
    Then the Highlight Box starts on "2027-01-12"
    And the exception day "MLK Day" runs from "2027-01-18T00:00:00" to "2027-01-18T23:59:00"
    And RS-112 tells the count 3

  Scenario: A US document with offsets merged into a Japanese document converts each value once and counts it once
    Given an open document whose schedule data time zone is UTC+09:00
    And a GRS JSON "US results" whose schedule data time zone is UTC-08:00, whose task "Integration Test" starts at "2027-01-12T09:00:00" and finishes at "2027-01-12T17:00:00-08:00", and whose task "Report" starts at "2027-01-12T10:00:00+05:30"
    And whose Highlight Box has the first day "2027-01-12" and whose comment box "Waiting" has the Leader Target date "2027-01-12T15:00:00"
    When the person merges "US results"
    Then "Integration Test" runs from "2027-01-13T02:00:00" to "2027-01-13T10:00:00" and "Report" starts at "2027-01-12T13:30:00"
    And the Highlight Box starts on "2027-01-12" and the Leader Target date of "Waiting" is "2027-01-13T08:00:00"
    And the Import Report lists RS-112 once with the count 2 and RS-113 once with "UTC-08:00" and "UTC+09:00"

  Scenario Outline: A conversion crosses a day, a month and a year
    Given an open document whose schedule data time zone is <zone>
    When the person opens a GRS JSON of the same zone whose task "Close" starts at "<value>"
    Then the task "Close" starts at "<converted>"

    Examples:
      | zone      | value                     | converted           |
      | UTC+09:00 | 2026-12-31T20:00:00-08:00 | 2027-01-01T13:00:00 |
      | UTC+09:00 | 2027-01-31T23:00:00Z      | 2027-02-01T08:00:00 |
      | UTC-08:00 | 2027-03-01T05:00:00+09:00 | 2027-02-28T12:00:00 |
      | UTC+05:30 | 2027-01-04T09:00:00+05:45 | 2027-01-04T08:45:00 |
      | UTC+09:00 | 2027-01-04T09:00:00-00:00 | 2027-01-04T18:00:00 |

  Scenario: A conversion that leaves the accepted range is not moved back into it
    Given an open document whose schedule data time zone is UTC-08:00
    When the person opens a GRS JSON of the same zone whose task "Old" starts at "1984-01-01T05:00:00+09:00" and whose task "Edge" starts at "1983-12-31T23:00:00-09:00"
    Then GRS imports the document without the task "Old" and lists "Old" under RS-50
    And the task "Edge" starts at "1984-01-01T00:00:00"
    And RS-112 tells the count 1

  Scenario: A conversion that puts the start after the finish breaks IV-10 on the converted values
    Given a GRS JSON whose schedule data time zone is UTC+09:00
    And whose task "Swap" starts at "2027-01-12T09:00:00-08:00" and finishes at "2027-01-12T17:00:00"
    When the person opens the file
    Then GRS refuses the file for IV-10, judged on the converted start "2027-01-13T02:00:00" and the finish "2027-01-12T17:00:00"
    And the open document stays as it was

  Scenario: A merge whose values all carry offsets converts them from their offsets and does not tell RS-113
    Given an open document whose schedule data time zone is UTC+09:00
    And a GRS JSON whose schedule data time zone is UTC-08:00 and whose only task "Probe" starts at "2027-01-12T09:00:00+05:30" and finishes at "2027-01-12T17:00:00+05:30", and whose calendar holds the exception day "MLK Day" from "2027-01-18T00:00:00" to "2027-01-18T23:59:00"
    When the person merges the file
    Then "Probe" runs from "2027-01-12T12:30:00" to "2027-01-12T20:30:00"
    And the incoming exception day "MLK Day" keeps "2027-01-18T00:00:00" to "2027-01-18T23:59:00" wherever the merge places it (MG-5)
    And the Import Report lists RS-112 with the count 2 and does not list RS-113

  Scenario: An MSPDI merged into a document keeps zone-less values and converts offsets to the open document's zone
    Given an open document whose schedule data time zone is UTC+05:30 on a PC whose standard time is UTC+09:00
    And an MSPDI XML whose task "A" starts at "2027-01-04T09:00:00" and whose task "B" starts at "2027-01-04T09:00:00+09:00"
    When the person merges the MSPDI XML
    Then "A" starts at "2027-01-04T09:00:00" and "B" starts at "2027-01-04T05:30:00"
    And the Import Report lists RS-112 with the count 1 and does not list RS-113

  Scenario: A command batch that switches the time zone converts each command at the time zone it is applied in
    Given an open document whose schedule data time zone is UTC+09:00 and a task "Fix" with uid 13
    When the AI sends one applyCommands with setScheduleDataTimeZone to UTC+05:30 and then editTask for uid 13 setting the start "2027-01-13T09:00:00Z"
    Then readDocument gives the task "Fix" the start "2027-01-13T14:30:00"

  Scenario Outline: An offset that is not a value stays unreadable
    Given a GRS JSON whose task "Design" has the start "<value>"
    When the person opens the file
    Then GRS imports the document without the task "Design" and lists "Design" under RS-50

    Examples:
      | value                     |
      | 2027-01-04T09:00:00+25:00 |
      | 2027-01-04T09:00:00+09:60 |
      | 2027-01-04T09:00:00+14:30 |
      | 2027-01-04T09:00:00z      |
      | 2027-01-04T09:00+09:00    |
      | 2026-01-05T8:00:00Z       |
      | next Monday               |

  Scenario: An MSPDI offset is converted, not dropped
    Given a PC whose standard time is UTC+09:00
    And an MSPDI XML whose task "Integration Test" with UID 12 has the Start "2027-01-04T09:00:00+05:30" and the Finish "2027-01-04T18:00:00.000"
    When the person opens the file
    Then the task starts at "2027-01-04T12:30:00" and finishes at "2027-01-04T18:00:00"
    And RS-112 tells the count 2 and the value "2027-01-04T09:00:00+05:30" as the file writes it

  Scenario Outline: The same moment gives the same value through every entrance
    Given an open document whose schedule data time zone is UTC+09:00
    When the start "2027-01-12T09:00:00-08:00" of the task "Integration Test" comes in through <entrance>
    Then the task "Integration Test" starts at "2027-01-13T02:00:00"

    Examples:
      | entrance                                                                 |
      | a GRS JSON that the person opens                                          |
      | an MSPDI XML that the person opens on a PC whose standard time is UTC+09:00 |
      | a GRS JSON that the person merges                                         |
      | the Agent API command editTask                                            |
      | the Agent API importDocument that the person answers with replace          |
      | a GRS JSON that the person overlays as the baseline                        |
      | the GRS Relay carrying the Agent API command editTask                      |
      | a UTC-08:00 GRS JSON with the start "2027-01-12T09:00:00" that the person merges |

  Scenario: A United States document merged into a Japanese document keeps its moments, and undo restores
    Given an open document whose schedule data time zone is UTC+09:00
    And a GRS JSON "US results" whose schedule data time zone is UTC-08:00 and whose task "Integration Test" runs from "2027-01-12T09:00:00" to "2027-01-12T17:00:00"
    When the person merges "US results"
    Then the task "Integration Test" runs from "2027-01-13T02:00:00" to "2027-01-13T10:00:00"
    And the Import Report lists RS-113 with "UTC-08:00" and "UTC+09:00"
    When the person undoes once
    Then the document is as it was before the merge

  Scenario: A United States document overlaid as the baseline keeps its moments
    Given an open document whose schedule data time zone is UTC+09:00
    And a GRS JSON whose schedule data time zone is UTC-08:00 and whose task with uid 12 starts at "2027-01-12T09:00:00"
    When the person overlays the file as the baseline
    Then the baseline task with uid 12 starts at "2027-01-13T02:00:00"
    And the Import Report lists RS-113

  Scenario: An AI command with an offset is accepted and stored converted
    Given an open document whose schedule data time zone is UTC+09:00 and a task "Fix" with uid 13
    When the AI sends applyCommands with editTask for uid 13 setting the start "2027-01-13T09:00:00.250+05:30"
    Then the write is accepted
    And readDocument gives the task "Fix" the start "2027-01-13T12:30:00"
    When the person undoes once
    Then the task "Fix" has the start it had before the write

  Scenario: A converted document saves without offsets and opens again unchanged
    Given a GRS JSON whose schedule data time zone is UTC+09:00 and whose task "Integration Test" starts at "2027-01-12T09:00:00-08:00"
    And the person has opened the file
    When the person saves the document and opens the saved file
    Then the saved file holds the start "2027-01-13T02:00:00" with no offset
    And the task "Integration Test" starts at "2027-01-13T02:00:00"
    And GRS tells neither RS-112 nor RS-113

  Scenario: Japan, India and the United States run one test day on one schedule
    Given an open document whose schedule data time zone is UTC+09:00, with the additional time zones UTC+05:30 and UTC-08:00, and the time of day shown
    And the test tool in the United States writes the GRS JSON "US results" whose schedule data time zone is UTC-08:00, whose task "Integration Test" runs from "2027-01-12T09:00:00" to "2027-01-12T17:00:00" and whose milestone "Bug found" is at "2027-01-12T15:00:00"
    When the person in Japan merges "US results"
    Then "Integration Test" runs from "2027-01-13T02:00:00" to "2027-01-13T10:00:00" and "Bug found" is at "2027-01-13T08:00:00"
    When the AI in India sends createTask "Fix" with the start "2027-01-13T09:00:00+05:30" and the finish "2027-01-13T18:00:00+05:30"
    Then "Fix" runs from "2027-01-13T12:30:00" to "2027-01-13T21:30:00"
    And the Time Ruler shows the start of "Fix" at 12:30 on the base row, 09:00 on the UTC+05:30 row and 19:30 of 2027-01-12 on the UTC-08:00 row
    When the person saves the document and opens the saved file
    Then "Integration Test", "Bug found" and "Fix" hold the same date-times
    And GRS tells neither RS-112 nor RS-113

  Scenario: A taken-off actual read from an MSPDI offset comes back in the command form
    Given a PC whose standard time is UTC+09:00
    And an MSPDI XML whose task with UID 7 has the ActualStart "2027-01-04T08:00:00+09:00" and the Stop "2027-01-06T17:00:00.000"
    And the person has opened the file
    When the person presses the Progress Status Mark of the task through finished, suspended, not started and in progress
    Then the task's actualStart is "2027-01-04T08:00:00" and its stop is "2027-01-06T17:00:00"

  Scenario: A GRS JSON with a zoned actual opens with the actual converted, and the marker cycle keeps it
    Given a GRS JSON whose schedule data time zone is UTC+09:00 and whose task with uid 7 has the actualStart "2027-01-04T08:00:00+05:30" and the stop "2027-01-06T17:00:00+05:30"
    And the person has opened the file
    When the person presses the Progress Status Mark of the task through finished, suspended, not started and in progress
    Then the task's actualStart is "2027-01-04T11:30:00" and its stop is "2027-01-06T20:30:00"

  Scenario: The time-only reading still reads a working time with an offset
    Given a document whose calendar holds a working time from "08:00:00+09:00" to "17:00:00"
    When GRS reads the working hours of the calendar
    Then the working time runs from 08:00 to 17:00

Feature: Exported pictures carry the build of the GRS that wrote them

  Scenario: A PNG from a built page carries grs-built-at
    Given a page whose head holds meta grs-built-at "2026-12-20T19:06:32Z"
    When the person exports a PNG
    Then the PNG holds one tEXt chunk with the key "grs-built-at" and the text "2026-12-20T19:06:32Z"

  Scenario: An SVG from a built page carries grs-built-at
    Given the same page
    When the person exports an SVG
    Then the SVG holds <metadata data-grs-built-at="2026-12-20T19:06:32Z"/>

  Scenario: A page without a build time writes neither field
    Given a page whose head holds no meta grs-built-at
    When the person exports a PNG and an SVG
    Then neither picture holds grs-built-at

Feature: A passthrough element follows the task tree order when a task is deleted

  Scenario: Deleting a task after a parent change keeps the element after the task before it in the tree
    Given tasks 1, 2 and 3 in the array, and a passthrough element E after task 2 in MSPDI
    And the person moved task 3 under task 1, so the MSPDI order is 1, 3, 2, E
    When the person deletes task 2
    Then the position key of E is 3
    And exporting to MSPDI writes 1, 3, E
    And saving to GRS JSON and opening the file again before the deletion gives the same key

Feature: The glossary and the settings face name the task placement direction by its current key (wave C5)

  Scenario: Row K-73 prints the current key and the settings face still finds its word
    Given the rename of taskPlacementDirection from stackDirection no longer carries xAppliedToSpec false
    When npm run gen and npm run words rebuild the glossary table and the screen words
    Then row K-73 of table T-104 prints taskPlacementDirection
    And the words entry for K-73 lists the key taskPlacementDirection
    And the properties panel shows the task placement direction row with the K-73 word in ja and en
    And no file under docs/spec writes stackDirection except the rename record of glossary.json
```

## 10. 検査（本 PR の頭）

要約の行は PR の本文に貼る。

- `npm run gen:check`、`npm run typecheck`、`bash .claude/skills/spec-graph-check/check.sh` を本 PR の頭で走らせた（PR の本文に行）。
- `check.sh` の赤: 前（PR 199 を合わせた木）`23 37 58 66 85 97` → 後 `23 37 58 66 85 97`（同じ組。増えも減りもしない）。58 は `msedge` が無い環境の赤（CLAUDE.md の 3.4）。
- `npx vitest run`（全体）: 失敗 48 件・13 ファイルは、PR 199 を合わせた木（`8691a344`）で同じ 13 ファイルを走らせた 48 件と 1 件ずつ同じ（`CR-921` の縦ズームの命令をコードがまだ持たない）。本 PR が足した失敗は 0。#18 の後に、遅延診断の表と設定 `S-397` と `SCN` を読む試験 58 ファイルを走らせ直し、失敗は基の組の `cr-765-t-107` の 2 件だけだった。
- 数の行（前 → 後）: `rows` 3791 → 3802（`IX-18`・`VK-5`〜`VK-8`・`X-6`・`RS-109`・`RS-110`・`RS-112`・`RS-113`・`MG-15` の 11 行。`IMPS-` の 2 行は `rows` に数えない）、`tables=408 figures=33 uids=238`。
- BGQA101・BGQA103 の答えを入れた後: 表 T-233 と画面の語の辞書を読む試験 47 ファイル（3860 件が通り、予期した失敗 1 件）と、`FO-15`・`IMPS-2108`・`IMPS-2109`・付録 A.3 と時差の欄の試験 12 ファイル（3201 件が通り、予期した失敗 25 件）を走らせ、失敗は 0。
- `npm run typecheck` の 92 件の誤りは PR 198 の頭（`a55ff2a4`）と同じ 92 件で、本 PR は 1 件も足していない（`CR-921` の命令の名をコードがまだ持たない。波 1a〜3b が当てる）。

## 11. 台帳に写す文（Integrator へ）

| 台帳 | 写す文 |
|:---|:---|
| `rulings.md`（JDG-4787・4788・4792・4793 の状態） | `指示 —— CR-920 が当てる`（4787・4788 は波 C3、4792・4793 は本 PR で当てた） |
| `rulings.md`（JDG-3261 の状態） | `覆された（一部。BGQA111、2026-12-27）` —— 読むときは時差を文書のタイムゾーンへ換算し、小数秒を捨てて開く（`IMPS-764`）。GRS が書く字（時差なし・秒まで）は `JDG-3261` のまま（`IMPS-946`）。旧の状態: 指示 —— `CR-851` が当てる |
| `rulings.md`（JDG-3300・4789・4818 の注） | ⚠️ `CR-918` の W3 は PNG と SVG の `grs-built-at` を持ち場に書いたが、PR 192 は当てていない。`CR-920` の `IX-18` と波 C2 が当てる |
| `rulings.md`（JDG-3432・3470・3376・3372 の状態） | `適用済 —— CR-920`（表 T-106・T-054・T-105・T-006b） |
| `defects.md`（DFC-4076・DFC-4077） | 状態を「仕様を当てた（CR-920）」に。コードは波 C4（4076）・C1（4077） |
| `defects.md`（新しい行の候補） | `IMPS-1385` と `AT-100`・`AT-101`・`IV-22` の注の食い違い（PR 192 の Reviewer の 2 節・3 節）—— 仕様を当てた（CR-920） |
| 名簿（CR の一覧） | `CR-920` を open で足す。波 C1〜C7 が当てる |
| `rulings.md`（BGQA101 の問 1〜3、BGQA103 の問 2・問 3） | 新しい JDG を 5 つ（または問ごとに）振り、`適用済 —— CR-920`（問 1・2 は表 T-233 の `RS-109`・`RS-110`、問 3 は `FO-15`、BGQA103 の問 2・3 は `IMPS-2108`・`IMPS-2109`）。コードは波 C3・C6 |
| `pending-decisions.md` | ③ の 1・3・6〜10・13〜15 は席が決めた（覆してよい）。③ の 4 と ③ の 2 の `IV-2` の文は BGQA103 で、③ の 5・11・12 は BGQA111 で決まった |
| `rulings.md`（BGQA103 の問 1） | `a2` —— `覆された（BGQA111、2026-12-27）`。develop には入っていない |
| `rulings.md`（BGQA111 の問 1〜4） | 新しい JDG を問ごとに振る。問 1 の字「換算ってβの前に直せないの？ 単純な計算だろ？ ほとんどのコンポーネントは問2のコンポーネントを使えるだろ？」—— 時差か小数秒の付いた日時を断らずに文書のタイムゾーンへ換算して開き、知らせる（GRS JSON・MSPDI・合流・重ね・`Agent API` の命令が 1 つの純粋な関数を使う）。問 2「a」—— タイムゾーンの違う `GRS JSON` の合流と重ねで換算する。問 3「a 投入する機能はテストしろ。」と ★「対応不要」—— 問 1・2 を β の前に入れて試験で確かめ、国ごとの休日と稼働時間はやらない。問 4「a」—— 知らせの語と場所の語 7 つ。どれも `適用済 —— CR-920`（`IMPS-764`・`IMPS-2110`・`MG-15`・`RS-112`・`RS-113`）。コードは波 C1。覆す: `JDG-3261`（一部）、BGQA103 の問 1 の a2、PR 197 の命令の時差の断り |
| `rulings.md`（BGQA109） | 答えは BGQA111 に移した（問 4）。BGQA109 の問 1 の字「やっぱり変。GRSは全世界対応。なぜインドの日程を日本で開けないの？ 日印米でテストのスケジュールを共有する場合は？ 米でやったテストのSWをその日のうちに印で直す奴。」は BGQA111 を開いた理由として残す |
| `defects.md`（新しい行の候補） | develop の MSPDI の書き手は、空の `Exceptions` を持ち回るカレンダーに例外日があると `Exceptions` を 2 つ書き、開き直すと空のほうを読んで例外日が消える（Reviewer の H-2）。休日の設定で足した祝日も消える。仕様は `CR-920` の `IMPS-2116`、コードは波 C7 |
| `defects.md`（新しい行の候補） | develop の MSPDI の書き手は、例外日を配列の順に書き、日付の順に並べない（Reviewer の M-4）。MPXJ の注は「並べないと無視される」と言う。MS Project での動きは確かめていない。仕様は `IMPS-2116`、コードは波 C7 |
| `defects.md`（新しい行の候補） | MSPDI の読み手は、`Exceptions` が XML の `Exception` を持つが `GRS` がそのどれかを読めない（例 `WorkingTime` が 6 本の `Exception`）カレンダーで、`Exceptions` を丸ごと持ち回り、その祝日を稼働日の数えに使わない。人には何も告げないので、祝日が稼働日として数えられたまま日程が出る。`CR-920` の `IMPS-2116` は、このカレンダーの `DayType` `0` の行を写しとして持ち回ると決めたが（4.1 節の 2）、告げるかどうかは決めていない。直し方の候補: 読めない `Exception` の道すじを、繰り返しの例外日と同じ知らせ（`IMPS-758`）で告げる |
| `defects.md`（新しい行） | develop の MSPDI の読み手は、`DayType` が `0` の `WeekDay` を 1 つでも持つカレンダーの曜日の行を全部読まずに持ち回り、`IV-17`（`RS-21`）で断る。Project 2007〜2016 が書いた祝日つきのファイルが開けない。仕様は `CR-920` の `IMPS-2116`、コードは波 C7（β の前） |
| `pending-decisions.md` | `IMPS-2116` の写しの扱い（7 節の 1）と 2003 の形の書き出し（7 節の 2）は、BOSS-Coordinator が a で進めると決め、オーナーに知らせる（後で変えられる） |
| `perf-pending.md` | `CR-920`（仕様の PR）は画面の語（`delayReportReasons` の 2 つと `reasons` の 2 行）と説明の文だけを変え、フレームごとの道を変えない。`src/adapter/screen-renderer/display-words.json` に触れたので、検査 66 の 8 件目になる（Reviewer の注） |
| `.claude/skills/spec-graph-check/source-names-allow.txt`（検査 84 の許可リスト） | 波 C5 が入ったときに `screen \| K-73 \| stackDirection \| Task Placement Direction` の行を消す（C5 の後は何にも当たらず、検査 84 がそう言って赤になる）。本 PR では消さない |
| `handoff.md` | C2・C3 は本 PR の後すぐ。C1 は PR 193・PR 197 の後で、PR 219 を BGQA111 に合わせて組み替える（8 節の C1 の行）。C4 は PR 189 と `CR-919` の波 B の後。C5・C6 は `CR-921` の 1b・1c の後。C7 は C3 とまとめるか続ける（β の前） |

## 12. 本 CR の持ち物でない物

- 表 T-314 の「英（コード）」の欄（`DQ-2` `inheritedDelayMinutes`・`DQ-3` `selfDelayMinutes`・`DQ-4` `pushOutMinutes`）: `src` の今の名を書く欄で、`CR-919` の波 A が `src` を `AV-26` の名（`dependencyDelayMinutes`・`internalDelayMinutes`・`delayContributionMinutes`）にそろえるときに一緒に直す。`DQ-4` の名の欄（日本語）は #18 で直した。
- `Agent API` の命令が日付の部分だけ読める日時を受ける件（`b-jdg320-comment-box/findings.md` の 5 節）: PR 197 の続きが持つ。
- `CR-918` の W1・W2 の残りの問い 3 つ（PR 199 の報告の 9 節）。
- 試験の alpha の見本と alpha→beta の変換の `stackDirection`: 前の形の文書なので、そのまま残す。`src` の 2 か所は波 C5。

### 12.1 残した「終端」「壁」「押し出す」（別の意味）

| 所 | 語 | 残した理由 |
|:---|:---|:---|
| `spec-ch4-01.md` の `ST-10` | 「区間の判定に終端を含めない」 | 日付の区間の終わりの端。遅延診断の末端タスクではない |
| `spec-ch4-13.md` の 629 行（見本の説明） | 「終端揃えのテキスト」 | 文字の揃え（右揃え）。遅延診断と関わらない |
| `published-entries.json`・`tbl-published-entries.md`（`PI-1` の `dateFromWorkingDays`） | 「半開区間の終端」 | 区間の終わりの端 |
| `spec-ch4-15.md`・`spec-ch5-01.md`・`published-entries.json`・`tbl-published-entries.md`・`glossary.json` の「壁時計」（5 ファイルの 9 行に計 20 か所） | 「壁時計」 | 実時間の時計（wall clock）。診断阻害ではない |
| `spec-ch6-7.md` の `RP-8` | 「押し出す」 | 引出し線の通り道をずらす動き。遅延寄与ではない |
| 表 T-314 の「英（コード）」の欄 | `pushOutMinutes` ほか | コードの名。`CR-919` の波 A が持つ（触らない） |
| `display-words.json`（原稿と `src`）の `delayReportReasons` の鍵 `part: "wall"` と差し込み口 `{wall}` | `wall` | 画面に出ない中の名で、`delay-diagnostics-report.ts` の `word('wall')`・`reason.walls` が読む。変えるなら `diagnosisBlocker` に（`JDG-3473`）。持ち主は `CR-919` の波 A（`display-words.json` と `delay-diagnostics-report.ts` を持ち、`reason.walls` を `AV-9` の名 `diagnosisBlockers` にそろえる波）。本 PR は触らない |
| `S-397` の注「末端タスクを押したもの」、`FR-132` の RATIONALE「末端タスクを 2 日押す」「押した量で並べる」 | 動詞「押す」 | 名ではないので `JDG-3473`（「押し出し」は名として使わない）に当たらない。画面に出ない仕様の説明の文で、`JDG-4792` が言い直したのは画面の文だけである |

数え方: `grep -rn "終端\|壁" docs/spec src tests docs/guides` で全部を出し、1 行ずつ読んだ。ヘルプとガイド（`docs/guides`・`docs/about`・`docs/download`）に「終端」「壁」は 0 件。

### 12.2 Reviewer の所見（PR 200、頭 `bdd72459`）への答え

| # | 答え |
|:---|:---|
| F1 | 当てた。規則 07 の古い項目番号 2 つを、観点の名（「仕様の重複・競合の排除」）と「NDD の節」で書いた。検査 91 は緑 |
| F2 | 当てた（BOSS-Coordinator の決め）。`IV-14` に小数秒、C1 に小数秒の試験、MSPDI の小数秒は落とさず断る（③ の 12） |
| F3 | 当てた。C1 は日時の路だけで帯と小数秒を断り、時刻だけの路は今のまま読む。5 節の表に時刻だけの欄の行を足した |
| F4 | 当てた。5 節の命令の行と C1 を、PR 197 の `isCommandDateTime` と試験を指す形に |
| F5 | 当てた。1 節に保存済みの文書への影響。`IMPS-2110` でタスクを落とさず、場所と値を告げて開かない。語は `OPQ-84` |
| F6 | GQA の次の回に載せる（BGQA101 はもう持ち主に渡った）。箱が開始日の位置へ動くことと、`Agent API` の文書は断ることを 1 行ずつ |
| F7 | ① 当てた（「ファイルの中で最初に現れる外れた要素」）。② GQA の次の回に、告げるのが 1 つだけであることを 1 行で載せる |
| F8 | 当てた（③ の 13） |
| F9 | 当てた。`IX-18` の名を「書いた `GRS` のビルドの時刻」に |
| F10 | 当てた。`IX-18` に「`Agent API` が書き出す PNG と SVG も同じ欄を持つ」 |
| F11 | 当てた。`IMPS-2109` の RATIONALE に、開始日の無い文書で 2 行の置き場が違う理由を 1 行 |
| F12 | 当てた。`CD-7` は `DV-4` に加えて `DV-5`・`DV-6`（木の深さと道すじ）を引き、`Task` の並びが木の順であることを言う。⚠️ MSPDI の `Task` を木の順で書くと 1 行で定めた行は仕様に無い |
| F13 | 当てた。C5 の試験をファイルの名で |
| F14 | 当てた。`IMPS-2109` の 1 文目を「開く操作（`IC-1`）で読む `GRS JSON`（`GRS HTML` から取り出したものを含む）」に |
| I1 | Integrator へ: PR 199 の頭は今 `29cd9ae0`（本枝が合わせた `277fe54a` の後に 1 commit）。取り込むときに合わせ直す |
| I2 | 0.1 の題を「19 行（裁定 15 件と報告 2 件）」に直した |
| G1 | 当てた。`FR-341` の STATEMENT を「帯と小数秒を外しても使えない場合」に限った |
| G2 | 当てた。`IMPS-2110` を「帯と小数秒を外せば読める値」と定め、日付だけの字に付いた帯も本行の値（開かない側）、外しても読めない値は `FR-341` の側と書いた。5 節の表を直した |
| G3 | 当てた。③ の 5 を `IMPS-2110` の扱いに |
| G4 | 当てた。`IMPS-1317` の RATIONALE に `IMPS-2110` を指す句 |
| G5 | 当てた。12.1 節に鍵 `wall`（持ち主は `CR-919` の波 A）と動詞「押す」の 2 行 |
| G6 | 当てた。`IMPS-2110` の RATIONALE を「帯か小数秒だけの違いで、日付も時刻も読める `Task` が WBS の子ごと消える」に |

### 12.3 Reviewer の再レビュー（`367d2651`）への答え

| # | 答え |
|:---|:---|
| H-1 | `IMPS-2116` に「`WeekDays` を 1 つだけ書き、写しを `1`〜`7` の行の後に」。置き場の鍵と書き手のまとめ方は波 C7（試験 (2)） |
| H-2 | 「例外日を書くとき、持ち回る空の `Exceptions` を書かない」。前からの不具合として 11 節に候補を置いた（試験 (10)） |
| H-3 | 写しを捨てるのは、`CM-39` が例外日の値を変えたときだけ（試験 (8)） |
| H-4 | 書き出す `Exceptions` が空なら、日付の読める写しを書かない（試験 (12)） |
| M-1 | 判じるのは XML の `Exception` の数（仕様の文に「読めるかを問わない」を足し、C7 を合わせた）。読めない `Exceptions` の祝日を告げるかは決めず、11 節に候補を置いた |
| M-2 | 日付の読めない `0` の行は `IV-14`（帯と小数秒は `IMPS-2110`）。片方の日付だけの行と持てない `WorkingTimes` の行は持ち回る |
| M-3 | `0` の行は `type` `1` の例外日として読む。書き出しは `EX-13` の形になる |
| M-4 | 例外日は `FromDate` の順に書く（C7 に含めた。前からの動きなので 11 節に候補も置いた） |
| M-5 | `EX-4` の例外に `IMPS-2116` を足した |
| M-6 | `Period` は「`1` より小さいか、`GRS` が整数として持てない」で断る |
| L-1 | 8 節の C3 の行を 4 節と `IMPS-2108` に合わせた |
| L-2 | 11 節を「BOSS-Coordinator が a で進めると決めた」に合わせた |
| L-3 | 2 文目・5 文目を「…とき」の形にした |
| L-4 | 「そのカレンダー」「その日付」「それで、」を名指しに替え、最後の文を Reviewer の例のとおりにした |
| L-5 | 書くほうの根拠（見本 4 本）と読むほうの根拠（MPXJ）を分けて書いた。⚠️ MPXJ が書く `0` の行は繰り返しと `WorkWeeks` を展開した物を含むが、`GRS` はどちらの写しも数えないので扱いは同じ |
| L-6 | 「元に戻す」の場面を 1 つで走るように書き直した。`AT-71` の意味の欄に `0` の行からも読むことを足した。合流は写しを比べない（4.1 節の 12） |

### 12.4 Reviewer の確かめ（`50937794`）への答え

| # | 答え |
|:---|:---|
| N-1 | `IMPS-2109` から「引出し線を外さず」を消した。重ねるときは `RS-110` を出さないだけ。8 節の C3 の行も同じ |
| N-2 | 書き出しで捨てる `0` の行を「例外日に変えられる行」に限った（4.1 節の 11） |
| N-3 | 日付の順に並べるのは、例外日の値を変えたカレンダーと `0` の行から読んだ例外日を書くカレンダーだけ。日が重なる例外日があれば並べない（4.1 節の 10） |
| N-4 | C7 のファイルの列を `src/use-case/import-document/import-document.ts` に直した |
| N-5 | `RS-109` の場面に「`GRS` が整数として持てない間隔」を足した（指紋を取り直した） |
| N-6 | `IMPS-2108` の断らない値の並びに、`Type` が `1` でない例外の持てない `Period` を足した |

## 13. 測った命令

```bash
bash .claude/skills/spec-graph-check/check.sh                      # 前: FAILURES ABOVE -- red: 23 37 58 66 85 97 / rows=3791
python .claude/skills/spec-graph-check/impact.py T-646 T-220 T-241 T-006b T-054 T-106 T-105 T-317 T-058 T-233
python .claude/skills/spec-graph-check/induced.py FR-023 FR-341 IV-14 IV-2 IV-22 IMPS-764 IMPS-830 IMPS-1385 IMPS-1316 CD-7 IMPS-601 IMPS-631 DX-9 FR-025 A-5 CH-1 CH-5 CH-8 T-106 T-105 FR-019 IMPS-833
npx vitest run tests/contract/zz-probe-cr920.test.ts --reporter=verbose   # 確かめ #2・#6（commit していない。/tmp に置いた）
python3 -c "…grs-document.schema.json の properties を歩き、名が Px|Percent|Ratio|Fraction で終わるキーを数える…"   # 12 個
for r in HEAD <開いている PR 27 本の頭>; do git grep -c '\bIMPS-2108\b' $r -- docs change-request src tests tools; done   # 新しい ID が 0 件
```
