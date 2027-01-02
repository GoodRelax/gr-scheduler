# CR-951 —— 文字の列に上限を超える字を入れない（GRS が自分で保存したファイルを開けない不具合、DFC-4142）

> 状態: 仕様だけを当てた。コードは、本 CR の後に別のスレッドが書く（5 節）。  
> —— 2026-12-30、Projects の Designer のスレッド。枝: `claude/project-thread-royhyx`。develop `4f9d26c0` から切った。  
> 当てる裁定: `JDG-3287`（上限の数と、数え方は Unicode の文字の数、文字は打ったまま保存する）。  
> 新しい ID: `CR-951`、`FR-396`、表 T-768、`IMPS-2220`〜`IMPS-2230`、`SCN-380`〜`SCN-392`、変換のページの `JCR-35`。`CR-951` と `DFC-4142` は統合役が渡した。`FR-396`・`T-768`・`IMPS-2220`〜`IMPS-2230`・`SCN-380`〜`SCN-392`・`JCR-35` は、2026-12-30 に、develop `4f9d26c0` と開いている PR の頭 29 本の `docs/spec`・`change-request`・`tests` で 0 件だった（そのときの最大は `FR-392`・表 T-764・`IMPS-2199`・`SCN-371`。他の PR と当たらないよう間を空けた）。  
> 残る問い: 0。BGQA138 の問 1〜3 は、2026-12-30 にオーナーが 3 つとも推す案 a で答えた（7 節）。  
> 直し: 2026-12-30 の Reviewer の指摘（`/mnt/project-files/text-length-limit/review-findings.md`）を 10 節のとおり当てた。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-11`（スケジュール管理の基本の機能 —— ファイルを開く・保存する）。`GRS` が自分で保存したファイルを、`GRS` が開けない。作成者はファイルの中の作業をすべて失う。
- `CH-8`（AI 連携）。AI エージェントの命令も同じ穴を通る。
- `CH-12`（バージョンの違う `GRS`・文書を組み合わせても保存した文書を保つ）。公開の β（1.x）が保存した長い文のファイルを、2.x へ運ぶ。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **NDD**（NEIM・OKPN・OMPV・用語集・命名する人・名前の候補と確かめ）、**R1b**（文の決まり・食い違い・網羅）、**R2** の **DRY**（上限を 1 か所に置く）と **境界**、**R3** の「境界とインデックス」、**R6**（境界値の試験）、規則 02 の 1 節（`impact.py`・`induced.py`）、規則 07 の文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）。

- R1b の網羅: 文書に字が入る道を全部数えた（下の 1.2 の表）。上限を見ていたのは、変更履歴に足す命令（`IMPS-2125`）、`MSPDI` の路、`MCP` の取次の呼び手の名、α から β への変換の 4 つだけだった。
- R1b の食い違い: `IMPS-944` は「エクスポートする `GRS JSON` を刊行するスキーマに適合させる」と言うが、文書に入る道が上限を見ないので、`GRS` はこの MUST を破っていた。本 CR は入口の側で守らせる。
- DRY: 上限の数は今、スキーマ（`erd.json` の `maxLength`）、`CHANGE_LOG_TEXT_LENGTHS`（生成）、PR 313 の `AI_USAGE_NOTE_LENGTH`（手書き）、`MCP` の取次の `512`（手書き）に散る。`IMPS-2220` は、上限を表 T-058 の `maxLength` 1 か所から読むと定める。
- 境界: 試験に上限ちょうどと 1 字超えを入れた（`SCN-380`・`SCN-386`・`SCN-387`）。数え方の境（補助面の字・改行・変換中の字）も入れた（`SCN-382`・`SCN-383`）。
- R3 の「境界とインデックス」: 後ろを切るときに、補助面の字のサロゲートの対を割らない。`IMPS-2221` が符号位置で数えるので、符号位置で切れば割れない。
- 規則 07 の文の決まり: 本 CR が足した文を読み直した。代名詞（それ・これ・その）を使わず、主語は `GRS` と作成者で書いた。

**NDD の合否の表**（足す名と変える名ごと）:

| 名 | 種類 | NEIM | OKPN | OMPV | 用語集・既存の名との衝突 | 命名する人 | 合否 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 文字の列 | 仕様の語（外に出ない） | 合 —— スキーマが `maxLength` を持つ文字列の列だけを指す（`IMPS-2220`） | 合 | 合 | 合 —— 既存の「日時の列」（`IMPS-945`）・「時刻の列」（`IMPS-1318`）と同じ形。用語集に同じ語も別の意味の語も無い | AI（仕様の内側の語） | 合 |
| 上限を超えた文 | 仕様の語（壊れた所の ③） | 合 —— 字の数が列の上限を超える値 | 合 | 合 | 合 —— 既存の ①「知らない列」・②「型の合わない値」と並ぶ | AI | 合 |
| 字の数 | 仕様の語 | 合 —— 符号位置の数（`IMPS-2221`） | 合 | 合 | 合 —— `IMPS-2125` が既に使う | 既存 | 合 |
| `malformedRequest` と「{鍵} must hold {下限} to {上限} characters」 | 外の名（断りの区分と文） | 合 | 合 | 合 | 合 —— 新しく作らない。`IMPS-2125` と PR 313 が既に出す形をそのまま使う | 既存（`CR-945`） | 合 |
| 断りの文の後ろに続ける「; to remove {鍵}, list {道} in clear」 | 外の文（AI に返す断りの文、新しい） | 合 —— 空の文字列を断ったときに、消す道を示す | 合 | 合 —— 空の文字列に意味を載せない代わりに、`clear` を名指す | 合 —— `clear` と鍵の道は命令の既存の語。規則 07 を当て、代名詞を使っていない | AI（調整役が決めを採った） | 合 |
| 変換の注「{所} had {N} characters, more than GRS JSON 2.0.0 allows, and was cut to the first {M}; the full text was: …」 | 外の文（変換のページの注） | 合 | 合 | 合 | 合 —— `alpha-to-beta.mjs` が既に出す注と同じ文を、段 `JCS-3` でも使う | 既存 | 合（新しい文ではないので裁定を求めない） |
| 変換の注「{所} had {N} characters, more than GRS JSON 2.0.0 allows, and was left out, because a cut URL points to another page; the full URL was: …」 | 外の文（変換のページの注。新しい） | 合 | 合 | 合 | 合 —— 上の注と同じ形で、切る代わりに除くことだけを言う。規則 07 を当て、代名詞を使っていない | AI（既存の注の形に倣う。URL を外す扱いは BGQA138 の問 2 の答え a で決まった） | 合 |
| 画面で字を入れなかったときの告げる文「{欄の名}は {上限} 字までです」「GRS は、入りきらない {N} 字を入れませんでした」「切った URL は別のページを指すので、GRS は、貼り付けた URL を入れませんでした」と英語の対 | 外の文（画面） | 合 —— 欄の名と上限と入れなかった字の数を言う | 合 | 合 | 合 —— 項目名は表 T-016・表 T-224 の語をそのまま使う。規則 07 を当て、主語は `GRS`、代名詞を使っていない | オーナー（BGQA138 の問 1 の答え a） | 合 |
| 壊れた所の問いの見出し「後ろを切る文」「外すハイパーリンク URL」、行「{物}の{項目名}: {今の字の数} 字（上限 {上限} 字）」、次にすることの文と英語の対 | 外の文（画面） | 合 —— 既存の見出し「捨てる列」と並ぶ | 合 | 合 | 合 —— 既存の `brokenSpotsNextStep` と同じ形で、切ることと外すことだけを言う | オーナー（BGQA138 の問 2 の答え a） | 合 |
| `cutTexts`・`leftOutHyperlinkUrls` | 仕様の名（状態機械の運ぶもの、外に出ない） | 合 —— 続けたときに後ろを切る文と、外す URL | 合 | 合 —— 既存の `leftOutTaskNames`・`unreadColumns` と同じ複数形の名詞 | 合 —— `state-machines.json` に同じ名が無い（`grep` で 0 件） | AI（コードの席の案を採った） | 合 |
| 理由の行 `RS-130`〜`RS-132` と差し込み `{field}`・`{limit}`・`{count}` | 外の文（画面の通知） | 合 | 合 | 合 | 合 —— 語は問 1 でオーナーが認めた文。`{count}` は既存の差し込みと同じ名 | オーナー（語）、AI（行と作法） | 合 |
| `TEXT_COLUMN_LENGTHS`・`TextColumn`・`codePointCountOf`・`firstCharactersWithin` | 刊行する名（表 T-064、外に出ない） | 合 | 合 | 合 | 合 —— 表 T-064 に同じ名が無い | Implementer（5 節の名の案を採った） | 合 |

内部の名（5 節で Implementer に渡す名の案）は、Implementer が付け、別の AI が確かめる（07 の「名前の候補と確かめ」）。本 CR は名を案として書くだけで、仕様に書かない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1: 字の数え方は `JDG-3287` のとおり Unicode の符号位置で数える。改行（LF）は 1 字、補助面の字は 1 字、絵文字の連なり（ZWJ）は符号位置ごとに数える。書記素（見た目の 1 字）で数えない —— スキーマを読むほかの道具（JSON Schema の `maxLength`）が符号位置で数えるので、書記素で数えると、ほかの道具が断る文書を `GRS` が書く。
- 決定 2: 命令は、上限を超える値を運べば断る。切らない。断りの区分と文は、変更履歴に足す命令（`IMPS-2125`）と同じにする。新しい区分の名を作らない。
- 決定 3（2026-12-30 に覆した）: ~~下限（`minLength`）は本 CR で扱わない。~~ 命令が下限 1 字の列へ空の文字列を運んだら、上限を超えたときと同じく断る（`IMPS-2225`）。空の文字列を「列を消す」に読み替えない。
  - 覆した理由: コードの席が、`set` の `""` を `clear` と同じに扱う案を出した（Codex の 5）。案は、規則 07 の `OMPV`（MUST、`JDG-3224`、「空文字に別の意味を載せない」）と `IMPS-312`（`title` に空文字を受け付けない。空文字と `null` の 2 つの「無い」を持たない）に反する。一方、下限を見ないまま `""` を書くと、下限 1 字の列が `minLength` を破り、GRS が開けないファイルを作る。本 CR が閉じる穴と同じ形である。命令には明示の `clear` が既にあるので、断って `clear` を案内する。調整役が 2026-12-30 にこの決めを採った（既存の裁定に従う形なので、新しい裁定は要らない）。
  - 断る文: 「{鍵} must hold {下限} to {上限} characters」に、`clear` で消せる列なら「; to remove {鍵}, list {道} in clear」を続ける（例「name must hold 1 to 512 characters; to remove name, list /name in clear」）。AI は文だけで `clear` を使えばよいと分かる。`createTaskGroup` のように `clear` を持たない命令は、前半だけを返す。`clear` で名指しても断る列（`FR-111` の `allowedEditorGroupName`、まだ実装していない）にも案内を続けない。案内のとおりに送って断られると、AI が行き止まりになる（軽-7）。
  - 画面の道（空の文字列を運ぶか、2026-12-30 に `src/adapter/input-command-translator/field-commit.ts` で確かめた）: タスク名・備考・ハイパーリンクの URL とタイトル（`taskEditOf`・`linkEditOf`）、タスクグループ名、コメントボックスの本文、AI Usage Note、プロジェクトの基本情報の文字の欄（`IMPS-2010`）は、空にして確定すると `clear` を出す。`clear` を出さない道は 3 つある。文書の題名の欄（`U-27`）は `set` に空の文字列を運び、`IMPS-312` のとおり断られて前の題名を保つ。例外日の名前の欄（`WC-4`）は、名前の鍵を除いた `replaceCalendarRules` を出す（例外日の名前は下限を持たない）。担当を足す欄は、空なら命令を出さない。`IMPS-2225` の最後の文が、この 3 つを名指す（PR 318 の確かめの軽-8 で例外日の名前を足した）。
- 決定 4: 保存のときには上限を照らさず、保存を断らない（`IMPS-2229`）。保存を断ると、作成者は作業を保存できない。入口で守り、それでも漏れた値は開く路の問い（問 2）で扱う。
- 決定 5: 変換中（IME）の字は数えず、確定した字を貼り付けと同じに扱う（`IMPS-2222`）。変換の途中で切ると、日本語の入力が壊れる。
- 決定 6: ハイパーリンクの URL は、上限を超えれば切らずに書かない（`IMPS-2224`）。頭から切った URL は別の頁を指す。タイトルは、ほかの文字の欄と同じに入る分だけ入れる。
- 決定 7: 呼び手の名が上限を超えれば、名を申告しなかった呼び手と同じに扱う（`IMPS-2226`）。`MCP` の取次の今のコードと同じ振る舞いである。ただし取次の今のコードは UTF-16 の単位で数えるので、Implementer が符号位置にそろえる（5 節）。
- 決定 8: `MSPDI` の路は今のまま、上限を超える要素を列に読まずに `passthrough` に残す（`IMPS-2228`）。今のコードの振る舞いを仕様に書いた。MS Project の XSD が同じ上限を持つので（`JDG-3287` の上限は `MSPDI` から取った）、MS Project が書いたファイルでは起きない。告げる文は足さない。
- 決定 10: 識別子の列（`Project.uid`・`ImportOrigin.sourceProjectUid`）は文字の列に入れない（`IMPS-2220`）。切った識別子は別の物を指し、`sourceProjectUid` を切ると再インポートの照合が黙って外れる。上限を超えた識別子を持つ文書は、開く路でも変換でも切らず、今のとおり文書ごと拒む。
- 決定 11: 開く路と変換のページは、上限を超えたハイパーリンクの URL を切らずに鍵ごと除く（`IMPS-2015`・`JCR-35`）。画面の `IMPS-2224` と同じく、頭から切った URL は別の頁を指す。タイトル（`hyperlink`）は文なので後ろを切る。
- 決定 12: 文を切るときは、上限以下で最も後ろの書記素の境で切る（`IMPS-2221`）。数え方は `JDG-3287` のまま符号位置である。切る所だけを戻すので、残る字の数は上限以下に収まる。
- 決定 13: `MSPDI` から `passthrough` に残した要素は、作成者か AI エージェントが同じ列に値を書いたときに捨てる（`IMPS-2228`）。残すと書き出しが同じ要素を 2 つ書く。
- 決定 14: GRS CLI が 1.x のファイルを変換するとき、`JCR-35` の注（全文を含む）を今の注と同じく標準エラーに出す。全文が最大 65,535 字でも、注は作成者が全文を取り戻す唯一の道である。
- 決定 9: 文書刻印と変更履歴（スケジュールデータの群の外）の上限を超えた文は、壊れた所に数えず、今のとおり文書ごと拒む。`FR-382` の `STATEMENT` がスケジュールデータの群だけを言うので、広げない。本 CR の後は、上限を超える呼び手の名も変更履歴の文も文書に入らない。

---

## 1. 対応（仕様の文）

| 所 | 変えたこと |
| --- | --- |
| `spec-ch4-13.md` | `FR-396` と 表 T-768（`IMPS-2220`〜`IMPS-2230`）を足した |
| `spec-ch4-15.md` 表 T-660 | `IMPS-2012` に ③ 上限を超えた文を足した。`IMPS-2014` に ③ を並べる行を足した。`IMPS-2015` に後ろを切ることを足した。`FR-382` の RATIONALE に 2 行足した |
| `spec-ch6-7.md` 表 T-723 | `IMPS-1319` の「続けたとき」に後ろを切ることを足した |
| `08-10-test.md` | `SCN-380`〜`SCN-392` を足した |
| `tools/grs-json-converter/spec/grs-json-converter-spec-ja.md` | `JCR-35` を足し、`JCR-32` の「変えない」の例外と、段 `JCS-3` の行の範囲を `JCR-35` まで広げた |
| `docs/development-records/changelog.md` | 1 行足した |
| 生成物 | `tbl-row-id-prefixes.md`（`IMPS` の表に T-768、行 1997 → 2008）、`test-inventory.md`（`FR` 161 → 162）、`tbl-published-entries.md`、`overview.json` |
| `spec-ch5-01.md`・`published-entries.json`・`components.json` | `UF-57` に `FR-396`、表 T-064 の `PI-34` と `PI-3`、辺 2 本（5 節の 12） |

### 1.1 数の見込み

| 数 | 増える数 |
| --- | --- |
| 要求（uid） | 1（`FR-396`） |
| 表 | 1（表 T-768） |
| 表の行 | 11（`IMPS-2220`〜`IMPS-2230`） |
| 書き換えた行 | 4（`IMPS-2012`・`IMPS-2014`・`IMPS-2015`・`IMPS-1319`） |
| 場面 | 13（`SCN-380`〜`SCN-392`） |
| 図・設定値・画面の言葉・用語集 | 0 |

実測（2026-12-30、本 CR を当てた後に `npm run gen`）: `tbl-row-id-prefixes.md` の `IMPS` の行数 1997 → 2008（+11）。`test-inventory.md` の `FR` 161 → 162。見込みと合った。

### 1.2 当たる欄の一覧（問いの 1）

刊行するスキーマ（`docs/spec/_source/grs-document.schema.json`）の `maxLength` を数えた（`grep -o '"maxLength": [0-9]*' … | sort | uniq -c` で 16 が 2、255 が 2、512 が 22、65535 が 6、計 32）。

| 列 | 上限 | 画面の入口 | 命令 | 本 CR の前の検査 | 本 CR の後 |
| --- | --: | --- | --- | --- | --- |
| `Task.name` | 512 | `PR-1` | `editTask`（`createTask` は名前を運ばない） | 無い | `IMPS-2222`・`IMPS-2225` |
| `Task.notes` | 65,535 | `PR-2` | `editTask` | 無い | 同じ |
| `Task.hyperlinkAddress`・`hyperlink` | 512 | `PR-51`・`PR-52`、リンクの貼り付け | `editTask` | 無い | 同じ ＋ `IMPS-2224` |
| `TaskGroup.name` | 512 | `PR-18` | `createTaskGroup`・`editTaskGroup` | 無い | 同じ |
| `TaskGroup.hyperlinkAddress`・`hyperlink` | 512 | `PR-55`・`PR-56` | `editTaskGroup` | 無い | 同じ |
| `TaskGroup.allowedEditorGroupName` | 512 | `PR-33`（書く道が無い） | `editTaskGroup` が `notImplemented` で断る | — | 書く道ができたら `IMPS-2225` が当たる |
| `CommentBox.text` | 65,535 | `PR-21` | `editCommentBox`（`createCommentBox` は本文を運ばない） | 空だけ | `IMPS-2222`・`IMPS-2225` |
| `CommentBox.hyperlinkAddress`・`hyperlink` | 512 | `PR-53`・`PR-54` | `editCommentBox` | 無い | 同じ |
| `Resource.name`（担当の名前） | 512 | 担当を足す欄（`PR-16`） | `createResource`・`editResource` | 無い | 同じ |
| `Project.name` | 255 | `PF-1` | `editProject`（`CM-104`） | 無い | 同じ |
| `Project.subject`・`category`・`company`・`manager`・`author` | 512 | `PF-2`〜`PF-6` | `editProject` | 無い | 同じ |
| `Project.title`（文書の題名） | 512 | 見出しの題名の欄 | `editProject` | 空だけ | 同じ |
| `Exception.name`（例外日の名前） | 512 | 休日の設定の `WC-4` | `replaceCalendarRules`（`CM-39`） | 無い | 同じ |
| `Calendar.name` | 512 | 無い | 運ぶ命令が無い | 読む・インポート・合流だけ | `IMPS-2228`（`MSPDI`） |
| `BaselineTask.name` | 512 | 無い | 前回予定への写し | `Task.name` を写すだけ | `IMPS-2227` |
| `ChangeLogEntry` の `affectedArea`・`changeDescription`・`reason`・`remarks` | 512・65,535 | 無い | `createChangeLogEntry` | 有る（`IMPS-2125`） | 変えない（`IMPS-2220` の表から読む） |
| `Editor.name`・`ChangeLogEntry.changedBy.name` | 512 | 無い | 呼び手の名（`ED-2`） | 取次だけ（UTF-16） | `IMPS-2226` |
| `ColumnFilter.hiddenValues` の要素 | 65,535 | 表の窓のフィルター（今ある値から選ぶ） | `editTableWindow`（任意の文を運べる） | 型だけ | 画面は今ある値を選ぶので超えない。命令は `IMPS-2225` で断る（5 節の 3）。開くときに超えても `documentSettings` の群は捨てるだけ（`OP-6`） |
| `scheduleData.lastMspdiImport.fileName` | 255 | 無い | 無い | 書く道が無い | — |
| `Project.uid`・`ImportOrigin.sourceProjectUid` | 16 | 無い | 無い | `MSPDI` の路と、読む路の照合を通った文書だけ | 識別子の列なので文字の列に入れない（決定 10）。切らない |
| `Task.grs.aiUsageNote`（PR 313） | 1,024 | `PR-58` | `editTask` | 専用の検査 | `IMPS-2220` の表から読む（5 節の 4） |

### 1.3 文字が入る道（問いの 2）

| 道 | 本 CR の前 | 本 CR の後 |
| --- | --- | --- |
| 画面で打つ | 黙って受け、保存し、開けない（DFC-4142） | 上限で止め、欄の編集 1 回に 1 度だけ告げる（`IMPS-2222`、問 1 の a） |
| 画面で貼り付ける・ドロップ・自動の入力と候補・欄の中の取り消しとやり直し・音声の入力 | 同じ | 入る分だけ入れ、入れなかった字の数を告げる。クリップボードは変えない（`IMPS-2222`・`IMPS-2223`、問 1 の a） |
| 上限ちょうどの欄で選んだ字を打ち替える | — | 選んだ字を除いた後の字の数で判じるので、打ち替えられる（`IMPS-2222`） |
| リンクの貼り付け（URL とタイトル） | 同じ | URL は切らずに書かない。タイトルは入る分だけ（`IMPS-2224`） |
| AI の命令・`Agent API`・GRS Relay・GRS CLI・MCP | 黙って受ける（変更履歴の命令と AI Usage Note だけ断る） | 断る。切らない（`IMPS-2225`） |
| 呼び手の名 | 取次は UTF-16 で 512 を超える名を捨てる。ページは見ない | 符号位置で見て、名を申告しなかった呼び手と同じに扱う（`IMPS-2226`） |
| `MSPDI` のインポートと合流 | 列に読まず `passthrough` に残す | 変えない（`IMPS-2228` に書いた） |
| タスクとタスクグループの複製・貼り付け、前回予定への写し、文書の合流 | 字を足さずに写す | 変えない（`IMPS-2227` に書いた）。入口が守れば超えない |
| 画像からのインポート | AI が作った `GRS JSON` を読む路で開く | 変えない（読む路の照合と問 2 の道） |
| `Agent API` の `importDocument` | 文書ごと拒む（`IMPS-2019`） | 変えない。呼び手は `documentFaults` を受けて直せる |
| 文書の元に戻すとやり直す（画面・`undoEdit`・`redoEdit`） | 戻す先の値は入口を通った値 | 変えない（`IMPS-2227`）。呼び手の名は `IMPS-2226` が当たる |
| GRS CLI（PR 313）で 1.x のファイルを編集する | 変換の関数で 2.0.0 にしてから編集する | `JCR-35` が当たり、切ったことと全文を標準エラーの注に出す。元のファイルは `<file>.bak.v1` に残る（決定 14） |
| GRS CLI で 2.x の上限を超えたファイルを編集する | 読む路が断る | 変えない。CLI には壊れた所の問いが無いので、断る |
| 既に上限を超えて保存されたファイル（2.x） | 文書ごと拒む | 壊れた所の問いに並べ、続ければ後ろを切り、URL は除いて開く。識別子が超えていれば今のとおり拒む（`IMPS-2012` の ③、問 2 の a） |
| 公開の β が保存したファイル（1.x） | β も 2.x も開けない。今の変換のページも直せない（1.4） | 変換のページが後ろを切り、URL は除き、注に全文を出す（`JCR-35`）。公開中の β は直さず、2.0.0 と `JCR-35` のコードを入れた変換のページを一緒に公開して直す（問 3 の a） |

### 1.4 公開の β（問いの 3 の後半）

- main の `docs/grs-beta.html`（2026-12-26 の GT-2 の組み立て）は、刊行するスキーマに同じ上限（512 が 22、65,535 が 6）を持ち、読むときに「is longer than the N characters allowed」で断る（`grep -o 'maxLength:[0-9]*' docs/grs-beta.html | sort | uniq -c` で数えた）。
- 2026-12-30 に、クラウドの Chromium で β を開き、`PR-1` に 513 字を入れて Enter を押した。欄は 513 字を持ち続け、告げる文は出なかった。β の保存（`別名で保存` → `GRS JSON`）は、クラウドのブラウザーが「この環境ではファイルへの書き込みが行えません」と断ったので、保存と開き直しは試せなかった。
- develop `4f9d26c0` では、`findings.md` の再現（`zz-probe-lengths.contract.test.ts`）を走らせ、`findings.md` と同じ 7 欄で「受ける → 読み直すと断る」を確かめた。
- 2026-12-30 に、513 字のタスク名と 513 字の `hyperlinkAddress` を持つ 1.1.0 の文書を、今の `semver-1-to-2.mjs` で 2.0.0 に変換した。結果は 513 字のままで、注は無く、GRS の読む路の照合（`betaOpenRefusals`）は 2 つの列を「is longer than the 512 characters allowed」で断った。今の変換のページは作業を戻せない。
- よって β にも同じ不具合がある。β の文書は `grsJsonVersion` 1.x で、2.x の `GRS` は変換のページへ案内する（`IMPS-2095`）。変換のページが切らないと、変換した文書も開けないので、`JCR-35` を足した。

---

## 2. 影響（`impact.py`・`induced.py`、2026-12-30、develop `4f9d26c0`）

- 前（本 CR を当てる前）: `impact.py` を `FR-024`・`FR-382`・表 T-660・表 T-723 に当てた。表 T-660 を指す要求は 5（`FR-024`・`FR-360`・`FR-361`・`FR-382`・`FR-064`）、2 次は 13。表 T-723 を指す要求は 0。
- `induced.py`（種 `FR-024` `FR-382` `T-660` `T-723` `FR-023`）: 種 5、辺 2、輪 0。1 つずつ書いてよい。対象ごとに 1 度で書いた。
- 後（本 CR を当てた後）: 2.1 に貼る。

### 2.1 当てた後

- `impact.py FR-396`: 指す先は表 T-768・T-058・T-723・T-016・T-224・T-344・T-108・T-035・T-754・T-229・T-032・T-660、行 `WC-4`・`PR-51`・`PR-53`・`PR-55`・`AG-3`・`AG-9a`・`ED-2`。`FR-396` を指す要求は 3（`FR-396` 自身・`FR-073`・`FR-382`）。
- `induced.py`（種 `FR-396` `FR-382` `FR-024` `T-768` `T-660` `T-723`）: 輪 1 つ（`FR-382`・`FR-396`）。2 つとも本 CR の 1 度の編集で書いた。
- 届いた行で `rulings.md` を引いた。`JDG-4560`（URL を貼るとタイトルを自動で入れる）に合わせ、`IMPS-2224` に、URL を書かないときはタイトルも入れず、書くときはタイトルを上限で切ると足した。ほかの裁定とぶつかる行は無かった。
- 単体試験 `cr-435` が `FR-396` を数えたので、`spec-ch5-01.md` の 5.3 の「負う要求」の結びに数を足し、`FR-396` を「仕様が起点のユニットを決めていない」に入れた（上限の表を置くユニットは、コードの仕事が決める）。

---

## 3. 変えない範囲

- GRS JSON のスキーマと形式の版。上限の数は `JDG-3287` のままである。
- 命令の形（`grs-commands.schema.json`）。命令の形の検査（`SHAPE_NOT_JUDGED`）は今のまま `maxLength` を見ず、命令の計画が断る（`IMPS-2225`）。
- `Agent API` の版と道具の名。断りの区分は既存の `malformedRequest` である。
- `documentSettings` の群の扱い（`IMPS-1314`・`IMPS-1315`・`OP-6`）。
- `MSPDI` の路の振る舞い（決定 8）。
- 文書刻印と変更履歴の上限を超えた文の扱い（決定 9）。
- PR 315（`CR-949`）と PR 313（`CR-950`）の行。8 節に重なりを書く。

---

## 4. 編集の計画

- 対象ごとに 1 度で書いた。`FR-396` と `FR-382` は輪を成す（2.1）ので、同じ編集で書いた。
- 2026-12-30 の直しでは、`FR-396` の節を 1 度で書き直し、表 T-660 の 3 行と `IMPS-1319` と `JCR-35` をそれぞれ 1 度で書き直した。

---

## 5. Implementer が直す所

1. 上限の表を生成する。`tools/generate_entity_types.py` が `erd.json` の全部の文字の列の `maxLength`（と `minLength`）を 1 つの表に書く（名の案: `TEXT_COLUMN_LENGTHS`、鍵は `'Task.name'` の形）。`CHANGE_LOG_TEXT_LENGTHS` は、この表に畳む。
2. 字を数える関数を 1 つにする（名の案: `codePointCountOf(text)`、`@purity pure`）。`[...text].length` の写し（`grs-json-schema.ts`・`edit-change-log.ts`・`mspdi-slope-frames.ts`・PR 313 の `edit-task.ts`）と、手書きの上限（`mspdi-imported-task-groups.ts` の `NAME_MAX_LENGTH = 512`、`mcp-protocol-answers.ts` の 512）をこの関数と 1 の表に寄せる。頭から切る関数も 1 つ（名の案: `firstCharactersWithin(text, limit)`。`IMPS-2221` の書記素の境で切る。`Intl.Segmenter` で書記素を数える）。
3. 命令の計画で上限を見る（`IMPS-2225`）。文書の文字の列へ書く値を運ぶ命令 10 個: `editTask`・`createTaskGroup`・`editTaskGroup`・`editCommentBox`・`createResource`・`editResource`・`editProject`・`replaceCalendarRules`・`createChangeLogEntry`・`editTableWindow`。断りの文は `IMPS-2225` の形（{鍵} は鍵の道、{下限} は `minLength` か 0）。
4. PR 313 の `AI_USAGE_NOTE_LENGTH` を 1 の表に置き換える。`grs.aiUsageNote` は `erd.json` で `maxLength` 1024 を持つので、1 の表に入る。`edit-task.ts` の専用の検査は 3 の共通の検査になる。`PR-58` の欄は、今の「断って欄を空に戻す」（`findings.md` の 1 の表）をやめ、`IMPS-2222`・`IMPS-2223` に従う。
5. 画面の欄（`IMPS-2222`〜`IMPS-2224`）。`field-commit.ts` と `field-editing.ts` の文字の欄と複数行の欄、見出しの題名の欄、担当を足す欄、休日の設定の名前の升。HTML の `maxlength` は使わない（UTF-16 で数える）。`beforeinput` と `paste` で符号位置を数え、`compositionend` の後に切る。
6. 呼び手の名（`IMPS-2226`）。`agent-api-relay-link.ts` の `callerName` と、`mcp-protocol-answers.ts` の取次の判定を、1 の表の `Editor.name` と 2 の関数にそろえる（取次は今 UTF-16 で数える）。
7. 開く路（`IMPS-2012` の ③・`IMPS-2014`・`IMPS-2015`）。`json-codec.ts` の読む路で、スケジュールデータの群の「is longer than」の不一致を壊れた所に数え、問いに並べ、続けたら 2 の関数で切る。
8. 変換のページ（`JCR-35`）。`semver-1-to-2.mjs` が `alpha-to-beta.mjs` の `text()` と同じに切り、注を出す。上限は 2.0.0 のスキーマから読む。
9. `MSPDI` の `passthrough` の要素（`IMPS-2228` の 3 文目）。作成者か AI エージェントが列に値を書いたとき、同じ名の要素を `passthrough` から捨てる（決定 13、`SCN-392`）。
10. 画面の語（コードの席の問い 3 への答え、2026-12-30）。画面が文を告げる道は表 T-233 の理由だけなので、理由の行を 3 つ足す。行の ID は `RS-130`〜`RS-132` を使う（2026-12-30 に、develop と開いている PR の頭で最大が `RS-122` だった）。

    | 行 | 場面 | 作法 | 表示の仕方 | 語（`text`、`nextStep` は空） |
    | --- | --- | --- | --- | --- |
    | `RS-130` | 1 字だけを入れる操作で字を入れなかった（`IMPS-2222`）。欄の編集 1 回に 1 度だけ | `NT-1` | 時間で消す | 「{field}は {limit} 字までです」／"{field} holds up to {limit} characters." |
    | `RS-131` | 2 字以上が一度に入る操作で、入りきらない字を入れなかった（`IMPS-2223`） | `NT-5` | 時間で消す | 「{field}は {limit} 字までです。GRS は、入りきらない {count} 字を入れませんでした」／"{field} holds up to {limit} characters. GRS did not enter the {count} characters that did not fit." |
    | `RS-132` | 上限を超える URL を入れなかった（`IMPS-2224`） | `NT-1` | 出す | 「{field}は {limit} 字までです。切った URL は別のページを指すので、GRS は、貼り付けた URL を入れませんでした」／"{field} holds up to {limit} characters. GRS did not enter the pasted URL, because a cut URL points to another page." |

    - 差し込みは 3 つ: `{field}` は画面の項目名（表 T-016・表 T-224 の語）、`{limit}` は列の上限、`{count}` は入れなかった字の数。`{count}` は既存の理由と同じ名である。場面の欄に、`RS-102` と同じく差し込む値を書く。
    - `nextStep` は空にする（`RS-68` が前例）。語はオーナーが BGQA138 の問 1 で認めた文そのままで、上限の数が直す手がかりを兼ねる。次の手段の文を足すと、オーナーの認めていない外の文が増える。
    - 作法: 字を入れなかった 2 つ（`RS-130`・`RS-132`）は入力を受け付けない `NT-1`、入る分を入れた `RS-131` は注意付きで受け付けた `NT-5`。打つ手を止めないよう、`RS-130`・`RS-131` は時間で消す（`NT-2` が読み終える前に消さない）。`RS-132` は貼り付けた URL がどこにも入らないので、人が消すまで出す。
    - `IMPS-2014` の見出し 2 つ・行の形・次にすることの文は、`DIFFERENCE_REVIEW_PARTS`（`tools/generate_display_words.py`）に部品を足し、辞書の `differenceReview` に置く（名の案: `cutTextsHeading`・`leftOutHyperlinkUrlsHeading`・`cutTextRow`・`brokenSpotsCutNextStep`）。
    - 差し込みを運ぶ値（コードの席の問い 5）: 知らせの状態機械の出来事 `notificationRaised` と、出している知らせの状態の `carries` に、`fieldName`（画面に描いた欄の項目名、描いた言語の語、無いときは `null`）と `characterLimit`（列の上限、無いときは `null`）を足す。`{count}` は `affectedCount` が運ぶ。名は既存の `callerName`・`affectedCount` にそろえ、`state-machines.json` にも `src/` の名にも同じ名が無い（`fieldName` は描き手の書式の鍵にだけある）。11 と同じく Implementer の PR で入れる。
    - `IMPS-2014` の行の物の示し方の語（コードの席の知らせ 6）: 名前のある物は「{entity}「{name}」」／"the {entity} \"{name}\""。名前の無い物は、オーナーが問 2 で認めた例の形「名前の無い{entity}（上から {number} 番目）」／"the unnamed {entity} ({ordinal} from the top)" に従う。担当の物の種類の語は、辞書に既にある「担当」／"Assignee" に合わせ、文の中では "assignee" と書く（"resource" は使わない）。どれも認めた例か既存の語の形なので、新しい裁定は要らない。
    - まとめ方（PR 318 の確かめの中-1）: `RS-130`・`RS-131` は件数を足さず、前の知らせを今の欄の名・上限・数に置き換える（`NT-3` の 2 文目の例外、`IMPS-2222`・`IMPS-2223`、`SCN-381` の最後の 2 手順）。足すと別の欄の数が混ざる。表 T-233 の 2 行の「まとめ方」の欄に、PR 318 で同じことを書く。
    - 書記素 1 つが上限より長い文（軽-1）: `IMPS-2221` の最後の文で、符号位置の上限で切る（`SCN-382` の最後の 2 手順）。空にすると `minLength` 1 の列で開き直せなくなる。
    - 問いの行の項目名（軽-2）: `IMPS-2014` で、`Project.title` は `U-27` の語、例外日の名前は `WC-4` の欄の語を使う。カレンダーの名前は画面の欄が無いので鍵のまま。どれも既存の語なので、新しい裁定は要らない。
    - 行を足すとき、Implementer は `IMPS-2222`〜`IMPS-2224` の「告げる文を「…」とする」の文を「告げる理由を表 T-233 の `RS-130`（語は `FR-038` の辞書）とする」の形に書き換える。行がまだ無いので、本 CR は行の ID を仕様の行に書いていない（書くと検査が無い行を指すと断る）。
11. 状態機械（コードの席の問い 1 への答え）。`docs/spec/_source/state-machines.json` の出来事 `brokenSpotsAsked` と状態 `awaitingBrokenSpotsAnswer` の `carries` に、2 つを足す。
    - `cutTexts`（rows: `FR-382`・`FR-396`。注: 「続けたときに後ろを切る文（表 T-660 の `IMPS-2012` の ③）。1 つにつき、物の種類・物の名前（名前の無い物は並びの順）・列の鍵・今の字の数・上限」）。
    - `leftOutHyperlinkUrls`（rows: `FR-382`・`FR-396`。注: 「続けたときに外す、上限を超えたハイパーリンクの URL。形は `cutTexts` と同じ」）。
    - 名は既存の `leftOutTaskNames`・`unreadColumns`（運ぶものの複数形の名詞）と、画面の見出し「後ろを切る文」「外すハイパーリンク URL」にそろえた。1 つの値の中の鍵の名（物の種類など）は Implementer が付け、別の AI が確かめる。
    - `brokenSpotsAccepted` と `leavingOutBrokenSpots` には足さない。今の `leftOutTaskNames` と同じく、続けた後の読む路が文書から求め直す。
    - 生成する型（`npm run machines`）が変わり、出来事を作るコードが同時に要るので、仕様の原稿と生成物とコードを Implementer の PR で 1 度に入れる。
12. 上限の表のユニット（コードの席の問い 2 への答え）。`UF-57`（`Document`、`document.ts`）に置く。`spec-ch5-01.md` の `UF-57` の行に `FR-396`（`OW-1`）を書き、5.3 の結びの数（名指す 158 件、起点をまだ書いていない 14 件、ユニットを決めていない 6 件）を直した（`cr-435` は `Tests  11 passed (11)`）。表 T-064 の `PI-34`（`Document`）に `TEXT_COLUMN_LENGTHS`・`TextColumn`・`codePointCountOf`・`firstCharactersWithin` を足し、`PI-3`（`DocumentStamp`）から `CHANGE_LOG_TEXT_LENGTHS` を外した。`components.json` に `ScreenRenderer` → `Document`（`IMPS-2222`）と `McpToolTranslator` → `Document`（`IMPS-2226`）の辺を足した。
    - ⚠️ 本 PR だけを取り込むと、検査 26b（刊行する名）と `EG-5`（辺）がコードの無い名と辺を赤にする。検査 97 と同じく、本 PR はコードの PR と一緒に取り込む。
    - ⚠️ `TASK_NOTES_MAX_LENGTH`（`PI-1`）は PR 313 が足す名で、本 PR の木には無い。PR 313 と本 PR のうち後に入る側が `PI-1` から外す（8 節）。
    - 1,000 行を超えるファイルを割る（コードの席の頼み 7、検査 100、`CR-921` の前例）。表 T-075 に 2 行を足す。行とファイルが同時に無いと `tests/contract/units.contract.test.ts` と検査 18 が赤になるので、行はファイルと一緒に Implementer の PR で入れる。
      - `UF-319` | `DomScreenSurface` | `text-limit-guard.ts` | `non-pure` | 文字の列に書く画面の欄で、列の上限を超える字を入れない（`beforeinput`・貼り付け・ドロップ・変換の確定、`IMPS-2222`〜`IMPS-2224`）。欄に上限の印を付け、字を入れなかったことを告げる手を呼ぶ | — |
      - `UF-320` | `ScreenRenderer` | `text-limits.ts` | `pure` | 欄の行 ID から書く文字の列を引き、列の上限と項目名を欄に添える（`TextLimit`、`IMPS-2220`・`IMPS-2222`） | — |
      - 最後の欄は「—」にする。1 つの要求を名指すユニットは 1 つだけで（`cr-435` の「at most once」）、`FR-396` は `UF-57` が名指す。5.3 の結びの数は動かない。
      - 同じ PR で、`SU-3` のユニットの数（290 → 292）、`changelog.md` の「2 つより多いユニットを持つのは」の文の `ScreenRenderer`（25 → 26）と `DomScreenSurface`（23 → 24）、開発の記録の `W4-adapter.md`・`W5-framework.md` の行、`source-relations.json`（`npm run gen:relations`）を直す（検査 24・33 と `gen:check`、2026-12-30 にこの枝で試して測った）。
      - 行の文の中で `RS-130`〜`RS-132` を名指さない。理由の行が入るまで、検査 7 が無い行を指すと断る。
    - 部品図（`fig-components` と view の図）と `docs/review/components/components.md` は、クラウドに draw.io と表の道具が無いので作り直していない。統合役が手元で `npm run gen:components` を打つ。`overview.json` は作り直した。

---

## 6. 試験（Gherkin は `docs/spec/08-10-test.md`）

| 場面 | 何を確かめるか | 境界 |
| --- | --- | --- |
| `SCN-380` | 画面のタスク名 | 512 字ちょうどは入る、513 字目は入らない、選んだ 3 字を 1 字に打ち替えると 510 字 |
| `SCN-381` | 画面の備考に貼り付け | 65,535 字に収まる分だけ入る |
| `SCN-382` | 数え方 | 補助面の字を 1 字、改行を 1 字 |
| `SCN-383` | 変換中の字 | 確定した後に切る |
| `SCN-384` | URL の貼り付け | 513 字の URL は入れない。タイトルも自動で入れない |
| `SCN-385` | 画面で上限ちょうどまで書いて保存し、開き直す | 7 つの列 |
| `SCN-386` | 命令で上限ちょうど | 512・65,535・担当 512・プロジェクト名 255 |
| `SCN-387` | 命令で 1 字超えと空の文字列 | 513・65,536・プロジェクト名 256（{下限} が 0）・担当 513、バッチの全部を断る。空の文字列は断り、`clear` を案内する（`createTaskGroup` は案内しない） |
| `SCN-388` | 呼び手の名 | 513 字。`undoEdit` も同じ |
| `SCN-389`・`SCN-390` | 上限を超えたファイルを開く（続ける・やめる） | 600 字・513 字、URL 600 字を除く |
| `SCN-391` | 1.x のファイルを変換のページで変換 | 513 字と 512 字、URL 513 字を除く |
| `SCN-392` | `MSPDI` の 513 字の `Name` | 往復で残る。後で名前を書くと `Name` は 1 つ |

⭐ 単体試験は、1 の表の全部の列について、命令で上限ちょうどを受けて保存し読み直せることと、1 字超えを断ることを、表を歩いて確かめる（列を足しても試験を書き足さずに済む）。

---

## 7. オーナーの答え（BGQA138、2026-12-30）

オーナーは、3 つの問いに、3 つとも推す案 a で答えた（問 2 は「a 推奨通り。」、自由欄は空）。仕様の行は答えを前提に書いてあったので、答えを待っていた印を外し、決まった語を行に書いた。

| 問 | 答え | 決まったこと | 書いた所 |
| --- | --- | --- | --- |
| 問 1 画面の欄で上限に当たったとき | a | `GRS` は上限で入力を止める。貼り付けなど 2 字以上が入る操作は、頭から入る分だけ入れ、入れなかった字の数を告げる。打つ操作は欄の編集 1 回に 1 度だけ上限を告げる。上限を超える URL は入れない。クリップボードは変えない。告げる文は GQA の案のとおり | `IMPS-2222`〜`IMPS-2224`、`SCN-380`・`SCN-381`・`SCN-384` |
| 問 2 上限を超える文を持つ 2.x のファイル | a | `GRS` は壊れた所の問いに並べ、作成者が続ければ後ろを切り、URL を外して開く。見出し・行の形・次にすることの文は GQA の案のとおり | `IMPS-2014`・`IMPS-2230`、`SCN-389` |
| 問 3 公開中の β | a | 公開中の β は直さない。2.0.0 と一緒に、`JCR-35` のコードを入れた変換のページを公開し、β のファイルを戻す。main への PR は増えない | 1.3 の表。仕様の行は変わらない |

⭐ 台帳（`rulings.md`）に書いてほしい文（統合役へ。`JDG-` の番号は統合役が振る）:

- BGQA138 の問 1 は a: 画面の文字の欄は上限で入力を止め、入りきらない字の数を告げ、上限を超える URL は入れない（`CR-951`、`IMPS-2222`〜`IMPS-2224`）。
- BGQA138 の問 2 は a: 上限を超える文を持つ 2.x のファイルは、壊れた所の問いに並べ、続ければ後ろを切り、URL を外して開く（`CR-951`、`IMPS-2012` の ③・`IMPS-2014`・`IMPS-2015`）。
- BGQA138 の問 3 は a: 公開中の β は直さず、2.0.0 の公開で、`JCR-35` のコードを入れた変換のページと一緒に直す（`CR-951`）。

---

## 8. 他の PR との重なり

試しの取り込み（Reviewer、PR 316 の頭の上に各 PR を `git merge --no-commit`）で当たったファイルと、解き方。PR 315 が先に入る前提で書く。

| PR | 当たるファイル | 解き方 |
| --- | --- | --- |
| PR 315（`CR-949`） | `spec-ch6-7.md`・`08-10-test.md`・`spec-ch5-01.md`・`changelog.md`・`test-inventory.md`・`tbl-row-id-prefixes.md` | ⚠️ `IMPS-1319` は同じ行である。PR 315 は `IMPS-1319` を書き直した。PR 315 が先に入ったら、本 PR は develop を取り込み、PR 315 の新しい `IMPS-1319` の最後の文（作成者が続行を選んだときの文、`IMPS-2015` を引く文）に「文字の列の上限を超えた文の後ろを切り、上限を超えたハイパーリンクの URL を除くこと」を足し直し、traces に `FR-396` を足す。`08-10-test.md` は UC-012 の末尾の同じ所に場面を足したので、両方の場面を残す。`spec-ch5-01.md` の 5.3 の数（要求の件数・起点を名指す件数・起点を書いていない件数と内訳）は、取り込んだ後に `cr-435` を走らせて数え直す（PR 315 は 184/167、本 PR は +1）。`changelog.md` は両方の行を版の順に残す。生成物 2 つは `npm run gen` で作り直す |
| PR 310 | `spec-ch5-01.md`・`changelog.md`・`test-inventory.md`・`tbl-row-id-prefixes.md` | 数の行と生成物だけ。上と同じく数え直し、作り直す |
| PR 313（`CR-950`） | `spec-ch5-01.md`・`changelog.md`・`test-inventory.md`・`tbl-row-id-prefixes.md` | 数の行と生成物だけ。内容は食い違わない（PR 313 の `IMPS-2195` は上限を超えたときの振る舞いを言わない）。5 節の 4 で、PR 313 の専用の検査を置き換える。PR 313 が表 T-064 の `PI-1` に足す `TASK_NOTES_MAX_LENGTH` は、上限の表に畳むので、後に入る側が外す |

---

## 9. この PR の木で走らせた検査（2026-12-30）

| 検査 | 結果 |
| --- | --- |
| `bash .claude/skills/spec-graph-check/check.sh`（前、develop `4f9d26c0`） | `red: 58` |
| `bash .claude/skills/spec-graph-check/check.sh`（後） | `red: 58 97` |
| `npm run gen:check` | 緑（図の 1 つは環境に draw.io が無く `NOT CHECKED`） |
| `npm test` | 試験のファイル 952 のうち 1 が落ちた（`cr-435` の 2 件）。直した後、`cr-435` は `Tests  11 passed (11)` |
| `npm run typecheck`・`npm run build` | 緑 |

- 58: クラウドに `msedge` が無い（CLAUDE.md の 3.4）。
- 97: `below-unbuilt: 401 > 390 held`。増えた 11 は本 CR の `IMPS-2220`〜`IMPS-2230` で、コードがまだ無い。⭐ 統合役への頼み: コードが入るまで、`.claude/skills/spec-graph-check/trace-gaps-baseline.txt` の `below-unbuilt` を 390 から 401 に上げる（または本 PR をコードの PR と一緒に取り込む）。

---

## 10. Reviewer の指摘への答え（2026-12-30）

| 指摘 | 答え |
| --- | --- |
| 中-1 開く路と変換が URL を切る | 直した。開く路と変換は URL を切らずに鍵ごと除く（`IMPS-2015`・`IMPS-2014`・`IMPS-1319`・`JCR-35`、決定 11、`SCN-389`・`SCN-391`）。問 2 にも書いた |
| 中-2 識別子を切る | 直した。`IMPS-2220` が識別子の列を文字の列から除く。`IMPS-2012` の ③ は識別子を数えず、文書ごと拒む。`JCR-35` も切らない（決定 10） |
| 中-3 字が入る操作が打つと貼り付けだけ | 直した。`IMPS-2222` を、字が入るすべての操作（`beforeinput` の種類を問わない）にした。2 字以上が入る操作は `IMPS-2223` |
| 中-4 選んだ字を打ち替えられない | 直した。`IMPS-2222` を「入れた後の字の数」で判じる形にし、`SCN-380` に打ち替えを足した |
| 中-5 推す案 a を前提にした行 | 直した。オーナーが 3 つとも a で答えたので、答えを待つ印を外し、決まった語を行に書いた（7 節） |
| 中-6 PR 315・310・313 とのぶつかり | 8 節と PR の本文に、PR 315 が先に入る前提の解き方を書いた。PR 310 を足した |
| 中-7 次にすることの文 | 直した。`IMPS-2014` に、後ろを切る文か外す URL があるときの文を足すと書いた。語は問 2 の答えで決まり、`IMPS-2014` に書いた |
| 中-8 GRS CLI と `importDocument` | 直した。1.3 に GRS CLI の 2 行と `importDocument` を足した（決定 14） |
| 軽-1 断りの文の形 | 直した。`IMPS-2225` に形を書いた（{鍵} は鍵の道、{下限} は `minLength` か 0）。`IMPS-2125` も同じ文とした |
| 軽-2 `editTableWindow` | 直した。1.2 の行を直し、5 節の 3 の命令に足した |
| 軽-3 `NAME_MAX_LENGTH` | 直した。5 節の 2 に足した |
| 軽-4 `IMPS-2227` の 2 文目 | 直した。組み立てる所が無いので消した |
| 軽-5 物の示し方 | 直した。`IMPS-2014` に、種類と名前、名前の無い物は並びの順、名前は頭の 20 字と「…」と書いた |
| 軽-6 書記素の境で切る | 直した。`IMPS-2221` に切り方を足し、`IMPS-2015`・`IMPS-2223`・`JCR-35` から引いた（決定 12） |
| 軽-7 Gherkin | 直した。「そのファイル」を「保存したファイル」に、`SCN-382` の Given を When にした。場面を足した（タイトル・打ち替え・担当・プロジェクト名 255・`undoEdit`） |
| 軽-8 元に戻すとやり直す | 直した。1.3 に行を足し、`IMPS-2226`・`IMPS-2227` に元に戻すとやり直すを書いた |
| 軽-9 否定形の `STATEMENT` | 直した。`FR-396` の `STATEMENT` と `IMPS-2229` を肯定で書いた |
| 軽-10 `SCN-392` の `Name` の優先 | 直した。`IMPS-2228` の 3 文目（列に書いたら `passthrough` の要素を捨てる）を足し、`SCN-392` に場面を足した（決定 13） |
| 軽-11 4 節が無い | 直した。4 節（編集の計画）を足した |
| 軽-12 `createTask`・`createCommentBox` | 直した。1.2 と 5 節の 3 から外した |

直さなかった指摘: 無い。

### 確かめ直しの指摘への答え（2026-12-30、3175e03b..107b4350）

| 指摘 | 答え |
| --- | --- |
| 軽-A `IMPS-2012` の「次の 2 つ」 | 直した。「次の 3 つ」にした |
| 軽-B `IMPS-2222` の「など」 | 直した。「1 字だけを入れる操作」にした |
| 軽-C `IMPS-2014` の「次にすることの 1 文」 | 直した。「次にすることの文」にした。足す文がいつも URL を外すことを言う点は、オーナーが認めた語なので変えない。並べる物ごとに文を組むかは、コードの仕事で決め、1 つだけのときの語が要ればオーナーに問う |
| 軽-D `IMPS-2224` の条件と「貼り付けた URL」 | 条件を直した。`IMPS-2224` を 2 字以上が一度に入る操作（`IMPS-2223`）に絞り、1 字を打って超える URL は `IMPS-2222` に当てた。告げる文の「貼り付けた」はオーナーが認めた語なので変えない。ドロップのときの語（案: 「入れようとした URL」）は、外に出る文の変更なので、要るときにオーナーに見せる |
| 軽-E `SCN-391` の Then の後の Given | 直した。2 つの文書を 1 つの Given にまとめ、URL の結果を And に置いた |
| 軽-F 答えの出た BGQA138 が PR に無い | 本 PR では直さない。GQA を `owner-qa/` に置いて commit する所は、統合役と調整役が決める（手元の PC の票が正本） |


---

## 11. 続き: ハイパーリンク URL の上限を 2,048 字に広げる（BGQA146 の答え a、2026-12-30）

> 枝: `claude/hyperlink-url-2048-1798671606`。develop `025911c6` から切った（PR 316 は develop に入った）。束 14 の分。  
> 新しい ID: `EX-60`、`IMPS-2330`、`OPQ-95`、`SCN-534`・`SCN-535`・`SCN-538`、理由の行 `RS-143`・`RS-144`（理由の行はコードの席が足す）。2026-12-30 に、develop と開いている PR の頭で最大は `EX-52`・`IMPS-2320`・`OPQ-94`（PR 315）・`RS-142`（PR 315）で、`SCN-536`・`SCN-537` は PR 315 が使う。`SCN-534` から使うことと `RS-143` は調整役が渡した。  
> 触ったファイル: `erd.json`、`spec-ch4-13.md`、`08-10-test.md`、`A-appendix.md`、変換のページの仕様、本 CR、`changelog.md`、生成物（下の 11.3）。

### 11.1 決まったこと

- オーナーは BGQA143 の問 3 で「512 字は短すぎる。1024 字でどうか」と書き、BGQA146 で推奨の 2,048 字（a）を選んだ。日本語のフォルダ名は URL の中で 1 字が 9 字に延び、1,024 字では名前の合計が約 100 字までしか入らない。
- タスク・タスクグループ・コメントボックスの `hyperlinkAddress` の上限を 512 字から 2,048 字にする（`erd.json` の 3 列の `schema.maxLength` と型の欄）。タイトル（`hyperlink`）は 512 字のまま。
- 形式の版は上げず、台帳（`grs-json-changes.json`）にも行を足さない。束 13 が規則 10 の 1 節を「互換を判じる版は `main` へ公開するときだけ変える。開発中のコミットや変更要求ごとには上げない」に直し、公開のときに `GRS JSON` と `Agent API` をともに `2.0.0` にそろえる（調整役の指示、2026-12-30）。上限を広げるのは `IMPS-1013` のマイナーに当たる変更で、公開する調整役が段を決める。古い文書の URL はどれも新しい上限に収まるので、読むときに変える値は無い。
- 画面の欄の守り（`IMPS-2222`〜`IMPS-2224`）、命令の断り（`IMPS-2225`）、開くときの問い（`IMPS-2012` の ③）は、上限の表（`TEXT_COLUMN_LENGTHS`）を読むので、文は変えない。断りの文は「hyperlinkAddress must hold 1 to 2048 characters」になる。
- 変換のページ（`JCR-35`）: URL の上限は書く版のスキーマから読む。1.x の文書の 513〜2,048 字の URL は変えない。注の版の名（「2.0.0」）は変えない。
- MSPDI の書き出し（`EX-60`）: MS Project の `HyperlinkAddress` は 512 字まで（Microsoft Learn の Project 2007 の資料、BGQA146 の調べ）。GRS は、512 字を超える URL を切らずに書き出しから外し、タイトルは書き、外した数を告げる。文書の値は変えない。512 字は UTF-16 の単位で数える（符号位置より大きいか同じ数になり、MS Project が持てない URL を書かない側に倒れる。確かめの席の軽-1）。
- MSPDI を読む道（`IMPS-2330`、確かめの席の中-1）: 上限を 2,048 字にすると、読む道がスキーマの上限で照らす今の作りでは、ほかの道具が書いた 513〜2,048 字の `HyperlinkAddress` が列に入り、`EX-60` が書き出しで外すので、往復で URL を失う。`FR-021`（表 T-024 の `IO-1` の往復無損失）と `IMPS-2228`（上限を超える値は列に読まず `passthrough` に残す）から、読む道は MS Project の上限 512 字で照らし、超えた要素を `passthrough` に残すと決めた。エクスポートは元の要素をそのまま書き戻す（`EX-60` は列の値だけに当てる）。`passthrough` の URL は画面に出ない（ハイパーリンクのアイコンも出ない）ので、インポートのときに `RS-144` で残した数を告げる。タイトルは今のとおり列に読む。オーナーへの問いは要らない（語だけを BGQA147 の問 2 で問う）。

### 11.2 知らせの文（✅ 答え済み、BGQA147。答えで変わった所は 11.9）

- 票: `goodrelax-qa-b147-mspdi-long-url-notice.md`（プロジェクトのファイルの `text-length-limit/`）。問 1 はエクスポートで外したときの `RS-143`、問 2 はインポートで画面に出さずに残したときの `RS-144`。
- 今ある `RS-108`（「XML に書けない文字や項目を {count} か所で除いて、MSPDI のファイルに書き出しました」）は、外す理由（MS Project が持てない長さ）を言えず、次の手段（見えない字を探す）も合わないので使わない。
- 仕様は推奨（問 1・問 2 の a）の語で仮に作る（仮: `OPQ-95`、付録 A.3）。推奨の語は、確かめの席の直し案（主語の `GRS`、修飾のかかり方、「など」を避ける、英語の ones と札の引用）を入れた。
- 表示の仕方: `RS-143` は閉じるまで残す（確かめの席の軽-3。URL は作成者が書いた値なので、時間で消すと見落とす）。`RS-144` はインポートの報告に並べる（`RS-114` と同じ）。どちらも作法 `NT-5`。

### 11.3 生成物と、コードの席が直す所

`npm run gen` で作り直した生成物（本 PR に入れた）: `grs-document.schema.json`・`grs-commands.schema.json`・`fig-erd-detail.md`・`tbl-row-id-prefixes.md`・`source-relations.json`、`src/adapter/document-codec/grs-json-schema.ts`、`src/entity/document-model/document/document.ts`（`TEXT_COLUMN_LENGTHS` の 3 列が 2048）、`image-to-grs-json-prompt.json`、変換のページ（`docs/grs-json-converter/index.html`・`grs-json-versions.json`、`build_converter_page.py` で作った）。

コードの席が直す所（本 PR の木で、単体試験 13 件が落ちる見込み。どれもコードの側の試験で、古い URL の上限か古いスキーマの指紋を持つか、新しい理由の行 `RS-143` をまだ登録していない）:

| 試験のファイル | 落ちる件数 | 直し方 |
| --- | --- | --- |
| `tests/contract/dfc-2950-fr-073-a-shape-change-raises-the-format-version.contract.test.ts` | 1 | `VERSION_FINGERPRINTS` の最後の対（まだ公開していない `2.1.0`）の指紋だけを新しくする。版は変えない（束 13 と同じ扱い） |
| `tests/contract/cr-951-over-long-file-opens-after-a-question.contract.test.ts` | 3 | `SCN-389` の URL を 2,100 字にする |
| `tests/contract/cr-951-screen-field-limit.contract.test.ts` | 3 | `SCN-383`・`SCN-384` の URL を 2,049 字にし、告げる文の上限を 2,048 にする |
| `tests/contract/cr-951-text-length-limit.contract.test.ts` | 2 | `SCN-391` の URL（2,049 字は外し、1,000 字は残す）と、空の文字の断りの文の上限 |
| `tests/contract/cr-712-the-display-manner-of-every-task-group.contract.test.ts` | 2 | 理由の数（106 → 107、辞書の項は 101 → 102）と、表示の仕方の表に `RS-143`（`show`）を足す（`RS-144` は BGQA147 の問 2 の答えで消した） |
| `tests/contract/t-233-reason-words-tell-the-row.contract.test.ts` | 2 | `RS-143` の場面と語を読み合わせ、指紋を記録する |

足すコード: `IMPS-2330`（`mspdi-codec.ts` の読む道の `columnValueOf`/`isColumnValue` で、`Task/HyperlinkAddress` だけを 512 字（UTF-16 の単位）で照らし、超えれば `passthrough` に残して数え、`RS-144` で告げる）、`EX-60`（`src/adapter/document-codec/mspdi-codec.ts` の書き出しで、512 字を超える `hyperlinkAddress` を書かず数える。`passthrough` の要素は今のとおり書き戻す。MS Project の上限 512 は定数 1 つにする）、理由の行 `RS-143`・`RS-144`（`notification-reasons.json` と `display-words.json`。語は BGQA147 の推奨で仮に作り、`// Provisional: OPQ-95` を付ける）、`SCN-534`・`SCN-535`・`SCN-538` の試験。

### 11.4 検査（2026-12-30、この枝）

| 検査 | 結果 |
| --- | --- |
| `bash .claude/skills/spec-graph-check/check.sh` | `red: 58 85 97` |
| `npm run gen:check` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm test` | `Test Files  6 failed \| 962 passed (968)`、`Tests  15 failed \| 75022 passed \| 28 expected fail \| 24 skipped \| 10 todo (75099)`（落ちる 15 件は 11.3 の表。頭 `e0f2ede8` で測った） |

- 58: クラウドに `msedge` が無い。
- 85: 作り直した生成物が `grsApp`・`grsRelay` の入力を変えたので、ビルドの時刻の bump が要る（統合役の仕事）。
- 97: `below-unbuilt: 392 > 390`。増えた 2 は `EX-60` と `IMPS-2330` で、コードがまだ無い。

### 11.5 他の PR との重なり

- PR 321・324（`CR-955`、古いファイルを 2.0.0 へ変換する）: 変換のページと `grs-json-versions.json` を触る。後に入る側が `build_converter_page.py` で作り直す。
- PR 315・323（`CR-949`、MSPDI）: `spec-ch4-13.md` の 表 T-033 に `EX-` の行を足す。本 PR の `EX-60` は間を空けた。後に入る側が `mspdi-codec.ts` の書き出しを合わせる。
- 束 13（スキーマと規範の表を変える）が develop に入ったら、本枝に取り込み、台帳の版の順と生成物を合わせ直す。

### 11.6 確かめの席の指摘への答え（PR 325、2026-12-30）

| 指摘 | 答え |
| --- | --- |
| 中-1 MSPDI の往復で 513〜2,048 字の URL を失う | 直した。11.1 の「MSPDI を読む道」のとおり、`FR-021` と `IMPS-2228` から、読む道は 512 字で照らして `passthrough` に残すと決め、`IMPS-2330` と `SCN-538` を足した。画面に出ない URL は `RS-144` で告げる。11.1 の「読む道は変えない」は事実と違ったので消した |
| 中-2 `SCN-535` が Gherkin の囲みの外 | 直した。UC-010 の囲みの中（`SCN-181` の後）へ移し、`SCN-538` を続けた |
| 中-3 `JDG-3287` との関係を台帳に書く文が無い | 直した。下の「統合役に書いてほしい文」に置いた |
| 軽-1 512 字の数え方と定数の出どころ | 数え方を `EX-60` と `IMPS-2330` に書いた（UTF-16 の単位）。設定の表（表 T-206）に行は置かない —— 512 は利用者が変える値ではなく MS Project の事実なので、コードの定数 1 つにする（11.3） |
| 軽-2 `Agent API` と GRS CLI の `exportMspdi` に外した数が届かない | 本 PR では直さない。`EX-20` の `RS-108` も同じ穴を持ち、直すには `ExportOutcome` の形（外に出る名前）を変える。2 つをまとめて別の CR で決めるよう、調整役に頼んだ |
| 軽-3 時間で消える知らせだと見落とす | 直した。`RS-143` は閉じるまで残す表示にし、BGQA147 の問 1 の選択肢に時間で消す表示（b）も並べた（答えは a） |

統合役に書いてほしい文（`rulings.md`、BGQA146 の答えを写すとき）:

> BGQA146 の a（2026-12-30）: タスク・タスクグループ・コメントボックスの `hyperlinkAddress` の上限を 2,048 字にする。`hyperlinkAddress` について、`JDG-3287`（MSPDI が決める欄は MSPDI の上限）の 512 字を 2,048 字に替える。タイトル（`hyperlink`）は `JDG-3287` のとおり 512 字のまま。MSPDI との間では MS Project の上限 512 字を守る —— 読むときは 512 字を超える URL を `passthrough` に残し（`IMPS-2330`）、書き出すときは列の 512 字を超える URL を外す（`EX-60`）。

### 11.7 確かめ直しへの答え（86777544..cdfecca7、2026-12-31）

| 指摘 | 答え |
| --- | --- |
| 票-1 問 2 の次の手段が、URL を失う手順へ案内する | 直した。票と `RS-144` の次の手段に「入れた URL は 512 字を超えるので、MSPDI へ書き出すときに外れます」を足した。作成者が欄に入れると、`IMPS-2228` の 3 文目が `passthrough` の要素を捨て、`EX-60` が書き出しで外す |
| 票-2 表の「その URL」 | 直した。「512 字を超える URL」と書いた |
| 軽-a `IMPS-2228` が `IMPS-2330` の例外を指さない | 直した。上限の句に「`Task/HyperlinkAddress` は `IMPS-2330` の 512 字」を足した |
| 軽-b `IMPS-2330` の traces に `FR-021` が無い | 直した |
| 軽-c `SCN-538` に URL を入れた後の書き出しが無い | 直した。欄に入れて書き出すと、`passthrough` を捨て、`RS-143` で外したと告げる手順を足した |


### 11.8 書き出した MSPDI を合流で取り込み直す（PR 326 の確かめの中-1、2026-12-31）

- 事実: 600 字の URL を持つ文書を MSPDI へ書き出すと、`EX-60` が URL を外す。同じファイルを合流で「上書き」すると、ファイルに `HyperlinkAddress` が無いので、URL が文書から黙って消えた（確かめの席が実測した）。
- 決めたこと（`MG-17`、`SCN-539`）: 今の文書の URL が 512 字を超え、ファイルの同じタスクに `HyperlinkAddress` が無いとき、`GRS` は今の文書の URL を保つ。`MG-8` の「インポート元が持つ値だけを置き換える」と同じ筋である —— MS Project は 512 字を超える URL を持てず、`EX-60` が外したので、ファイルに無いことは「消した」印にならない。
- 作成者が MS Project で URL を消した場合と区別する必要は無い。MS Project には 512 字を超える URL が渡っていないので、作成者は MS Project でその URL を消せない。512 字以下の URL は MS Project に渡るので、ファイルに無ければ今のとおり除く。
- 画面で知らせる必要は無い。値は変わっておらず、`MG-8` が保つ見た目と AI Usage Note も告げない。`RS-143` の「GRS の文書は URL を持ったままです」も、合流の後まで正しくなる。オーナーへの問いは要らない。
- 置き換え（`IC-71`）は文書を丸ごと替える操作なので、本行の外に置き、変えない。
- 確かめの席の中-2（前回予定として重ねたときの `RS-144`）は、仕様を変えない。`IMPS-2330` は「`passthrough` に残したとき」に告げると言い、重ねでは `passthrough` に残さないので、告げないのが仕様どおりである。コードの席が直す。
- 本節が足した ID: `MG-17`、`SCN-539`。

### 11.9 BGQA147 の答え（2026-12-31）

- 問 1: 答えは a。`RS-143` の語（文と次の手段の日英）と表示の仕方（閉じるまで残す）が決まった。仮の印 `OPQ-95` を外した。
- 問 2: オーナーの答えは「インポートするときに何の確認も要らん。そもそも各タスクに URL が付いているかどうか知る由もない」。インポートでは告げない。理由の行 `RS-144`（原稿の 2 つと生成物）、`IMPS-2330` の告げる文、`SCN-538` の告げる手順、付録 A.3 の `OPQ-95` の行、2 つの仮の印を消した。
- 残したもの: `IMPS-2330`（MSPDI を読むとき、512 字を超える URL を `passthrough` に残し、往復で失わない）。告げなくても往復は守れる。`IMPS-2330` に「残したことを告げないこと」を書き、`SCN-538` で確かめる。
- 決まった語:

| | 日本語 | 英語 |
| --- | --- | --- |
| 文（`text`） | 「MS Project は 512 字を超えるハイパーリンク URL を持てないので、GRS は {count} 個の URL を外して、MSPDI のファイルに書き出しました」 | "GRS exported the MSPDI file without the hyperlink URLs longer than 512 characters, because MS Project holds hyperlink URLs of up to 512 characters. Hyperlink URLs left out: {count}." |
| 次の手段（`nextStep`） | 「GRS の文書は URL を持ったままです。リンクを MS Project で使うときは、長い URL を短いリンク（例: SharePoint の［リンクのコピー］で作るリンク）に替えてから、もう一度書き出してください」 | "The GRS document still holds the URLs. To use the links in MS Project, replace each long URL with a short link, for example a link made with "Copy link" in SharePoint, and export the file again." |

統合役に書いてほしい文（`rulings.md`）:

> BGQA147（2026-12-31）: 問 1 は a —— MSPDI へ書き出すとき、512 字を超えて外したハイパーリンク URL の数を `RS-143` の語で告げ、作成者が閉じるまで残す。問 2 —— MSPDI を読むとき、512 字を超える URL を `passthrough` に残したことは告げない（作成者はどのタスクに URL があるかを知らない）。

### 11.10 コードの席が求めた直し（2026-12-31）

- 合流の行の番号を `MG-16` から `MG-17` に替えた。`MG-16` は CR-924 の下書きが使って退いた番号で、`retired.py` が焼いている（検査 44）。`MG-17` は develop と開いている PR（315・321〜324・326）のどこにも無い。
- 表 T-064 の `PI-1`（Schedule）に `isOverMsProjectUrlLimit` を足した。MSPDI の読み書き（`mspdi-codec.ts`）と合流の上書き（`MG-17`）が同じ 512 字で照らすために、コードの席が `schedule.ts` へ移した関数である（検査 26b）。
- 本枝だけでは、検査 26b が「`schedule.ts` が `isOverMsProjectUrlLimit` を出していない」と赤にする。コードの PR と一緒に入ると消える。

### 11.11 PR 326 の確かめ（2 回目）の軽-3・軽-4・軽-5（2026-12-31）

- 軽-3: `MG-17` に 2 つを足した。(ア) インポート元の空の `Task/HyperlinkAddress` は「持たない」と数え、今の文書の URL を保つ。MS Project が空の要素を書くかは確かめていない。(イ) 今の文書の URL が `IMPS-2330` の `passthrough` にあるときも、同じ置き場のまま保つ。どちらも、オーナーに伝えた「URL を失わない」に合わせた。
- 軽-4: インポート元が 512 字を超える別の URL を持つときは、今の動き（`MG-8` のとおり今の文書の URL を除き、ファイルの要素を `passthrough` に残す）を `MG-17` に 1 文で書いた。
- 軽-5: 11.2 の見出しを ✅ に替え、11.9 を指した。11.1 と 11.3 の `RS-144` の文は、11.9 が消したことを書いている（後の節が勝つ）。

