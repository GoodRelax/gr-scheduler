# CR-951 —— 文字の列に上限を超える字を入れない（GRS が自分で保存したファイルを開けない不具合、DFC-4142）

> 状態: 仕様だけを当てた。コードは、本 CR の後に別のスレッドが書く（5 節）。  
> —— 2026-12-30、Projects の Designer のスレッド。枝: `claude/project-thread-royhyx`。develop `4f9d26c0` から切った。  
> 当てる裁定: `JDG-3287`（上限の数と、数え方は Unicode の文字の数、文字は打ったまま保存する）。  
> 新しい ID: `CR-951`、`FR-396`、表 T-768、`IMPS-2220`〜`IMPS-2230`、`SCN-380`〜`SCN-392`、変換のページの `JCR-35`。`CR-951` と `DFC-4142` は統合役が渡した。`FR-396`・`T-768`・`IMPS-2220`〜`IMPS-2230`・`SCN-380`〜`SCN-392`・`JCR-35` は、2026-12-30 に、develop `4f9d26c0` と開いている PR の頭 29 本の `docs/spec`・`change-request`・`tests` で 0 件だった（そのときの最大は `FR-392`・表 T-764・`IMPS-2199`・`SCN-371`。他の PR と当たらないよう間を空けた）。  
> 残る問い: 2（7 節。BGQA138 の下書きは `/mnt/project-files/text-length-limit/`）。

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
| 変換の注「{所} had {N} characters, more than GRS JSON 2.0.0 allows, and was cut to the first {M}; the full text was: …」 | 外の文（変換のページの注） | 合 | 合 | 合 | 合 —— `alpha-to-beta.mjs` が既に出す注と同じ文を、段 `JCS-3` でも使う | 既存 | 合（新しい文ではないので裁定を求めない） |
| 画面で字を入れなかったときの告げる文 | 外の文（画面） | — | — | — | — | ❓ オーナー（7 節の問 1） | 答え待ち |
| 壊れた所の問いの ③ の見出しと行の形 | 外の文（画面） | — | — | — | — | ❓ オーナー（7 節の問 2） | 答え待ち |

内部の名（5 節で Implementer に渡す名の案）は、Implementer が付け、別の AI が確かめる（07 の「名前の候補と確かめ」）。本 CR は名を案として書くだけで、仕様に書かない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1: 字の数え方は `JDG-3287` のとおり Unicode の符号位置で数える。改行（LF）は 1 字、補助面の字は 1 字、絵文字の連なり（ZWJ）は符号位置ごとに数える。書記素（見た目の 1 字）で数えない —— スキーマを読むほかの道具（JSON Schema の `maxLength`）が符号位置で数えるので、書記素で数えると、ほかの道具が断る文書を `GRS` が書く。
- 決定 2: 命令は、上限を超える値を運べば断る。切らない。断りの区分と文は、変更履歴に足す命令（`IMPS-2125`）と同じにする。新しい区分の名を作らない。
- 決定 3: 下限（`minLength`）は本 CR で扱わない。空の文字列は、今の道ごとに「列を消す」の意味を持つ（`IMPS-2010` ほか）。下限を命令で断ると、今の振る舞いが変わる。
- 決定 4: 保存のときには上限を照らさず、保存を断らない（`IMPS-2229`）。保存を断ると、作成者は作業を保存できない。入口で守り、それでも漏れた値は開く路の問い（問 2）で扱う。
- 決定 5: 変換中（IME）の字は数えず、確定した字を貼り付けと同じに扱う（`IMPS-2222`）。変換の途中で切ると、日本語の入力が壊れる。
- 決定 6: ハイパーリンクの URL は、上限を超えれば切らずに書かない（`IMPS-2224`）。頭から切った URL は別の頁を指す。タイトルは、ほかの文字の欄と同じに入る分だけ入れる。
- 決定 7: 呼び手の名が上限を超えれば、名を申告しなかった呼び手と同じに扱う（`IMPS-2226`）。`MCP` の取次の今のコードと同じ振る舞いである。ただし取次の今のコードは UTF-16 の単位で数えるので、Implementer が符号位置にそろえる（5 節）。
- 決定 8: `MSPDI` の路は今のまま、上限を超える要素を列に読まずに `passthrough` に残す（`IMPS-2228`）。今のコードの振る舞いを仕様に書いた。MS Project の XSD が同じ上限を持つので（`JDG-3287` の上限は `MSPDI` から取った）、MS Project が書いたファイルでは起きない。告げる文は足さない。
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
| 生成物 | `tbl-row-id-prefixes.md`（`IMPS` の表に T-768、行 1997 → 2008）、`test-inventory.md`（`FR` 161 → 162） |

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
| `Task.name` | 512 | `PR-1` | `createTask`・`editTask` | 無い | `IMPS-2222`・`IMPS-2225` |
| `Task.notes` | 65,535 | `PR-2` | `editTask` | 無い | 同じ |
| `Task.hyperlinkAddress`・`hyperlink` | 512 | `PR-51`・`PR-52`、リンクの貼り付け | `editTask` | 無い | 同じ ＋ `IMPS-2224` |
| `TaskGroup.name` | 512 | `PR-18` | `createTaskGroup`・`editTaskGroup` | 無い | 同じ |
| `TaskGroup.hyperlinkAddress`・`hyperlink` | 512 | `PR-55`・`PR-56` | `editTaskGroup` | 無い | 同じ |
| `TaskGroup.allowedEditorGroupName` | 512 | `PR-33`（書く道が無い） | `editTaskGroup` が `notImplemented` で断る | — | 書く道ができたら `IMPS-2225` が当たる |
| `CommentBox.text` | 65,535 | `PR-21` | `editCommentBox` ほか | 空だけ | `IMPS-2222`・`IMPS-2225` |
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
| `ColumnFilter.hiddenValues` の要素 | 65,535 | 表の窓のフィルター（今ある値から選ぶ） | `editTableWindow` | 型だけ | 今ある値を選ぶので超えない（`documentSettings` の群は `IMPS-1315` で拒まない） |
| `scheduleData.lastMspdiImport.fileName` | 255 | 無い | 無い | 書く道が無い | — |
| `Project.uid`・`ImportOrigin.sourceProjectUid` | 16 | 無い | 無い | `MSPDI` の路と、読む路の照合を通った文書だけ | — |
| `Task.grs.aiUsageNote`（PR 313） | 1,024 | `PR-58` | `editTask` | 専用の検査 | `IMPS-2220` の表から読む（5 節の 4） |

### 1.3 文字が入る道（問いの 2）

| 道 | 本 CR の前 | 本 CR の後 |
| --- | --- | --- |
| 画面で打つ | 黙って受け、保存し、開けない（DFC-4142） | 上限で止め、告げる（`IMPS-2222`、❓ 問 1） |
| 画面で貼り付ける | 同じ | 入る分だけ入れ、入れなかった字の数を告げる。クリップボードは変えない（`IMPS-2223`、❓ 問 1） |
| リンクの貼り付け（URL とタイトル） | 同じ | URL は切らずに書かない。タイトルは入る分だけ（`IMPS-2224`） |
| AI の命令・`Agent API`・GRS Relay・GRS CLI・MCP | 黙って受ける（変更履歴の命令と AI Usage Note だけ断る） | 断る。切らない（`IMPS-2225`） |
| 呼び手の名 | 取次は UTF-16 で 512 を超える名を捨てる。ページは見ない | 符号位置で見て、名を申告しなかった呼び手と同じに扱う（`IMPS-2226`） |
| `MSPDI` のインポートと合流 | 列に読まず `passthrough` に残す | 変えない（`IMPS-2228` に書いた） |
| タスクとタスクグループの複製・貼り付け、前回予定への写し、文書の合流 | 字を足さずに写す | 変えない（`IMPS-2227` に書いた）。入口が守れば超えない |
| 画像からのインポート | AI が作った `GRS JSON` を読む路で開く | 変えない（読む路の照合と問 2 の道） |
| 既に上限を超えて保存されたファイル（2.x） | 文書ごと拒む | 壊れた所の問いに並べ、続ければ後ろを切って開く（`IMPS-2012` の ③、❓ 問 2） |
| 公開の β が保存したファイル（1.x） | β も 2.x も開けない | 変換のページが後ろを切り、注に全文を出す（`JCR-35`） |

### 1.4 公開の β（問いの 3 の後半）

- main の `docs/grs-beta.html`（2026-12-26 の GT-2 の組み立て）は、刊行するスキーマに同じ上限（512 が 22、65,535 が 6）を持ち、読むときに「is longer than the N characters allowed」で断る（`grep -o 'maxLength:[0-9]*' docs/grs-beta.html | sort | uniq -c` で数えた）。
- 2026-12-30 に、クラウドの Chromium で β を開き、`PR-1` に 513 字を入れて Enter を押した。欄は 513 字を持ち続け、告げる文は出なかった。β の保存（`別名で保存` → `GRS JSON`）は、クラウドのブラウザーが「この環境ではファイルへの書き込みが行えません」と断ったので、保存と開き直しは試せなかった。
- develop `4f9d26c0` では、`findings.md` の再現（`zz-probe-lengths.contract.test.ts`）を走らせ、`findings.md` と同じ 7 欄で「受ける → 読み直すと断る」を確かめた。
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

## 5. Implementer が直す所

1. 上限の表を生成する。`tools/generate_entity_types.py` が `erd.json` の全部の文字の列の `maxLength`（と `minLength`）を 1 つの表に書く（名の案: `TEXT_COLUMN_LENGTHS`、鍵は `'Task.name'` の形）。`CHANGE_LOG_TEXT_LENGTHS` は、この表に畳む。
2. 字を数える関数を 1 つにする（名の案: `codePointCountOf(text)`、`@purity pure`）。`[...text].length` の写し（`grs-json-schema.ts`・`edit-change-log.ts`・`mspdi-slope-frames.ts`・PR 313 の `edit-task.ts`）をこの関数に寄せる。頭から切る関数も 1 つ（名の案: `firstCodePoints(text, count)`）。
3. 命令の計画で上限を見る（`IMPS-2225`）。`createTask`・`editTask`・`createTaskGroup`・`editTaskGroup`・コメントボックスの命令・`createResource`・`editResource`・`editProject`・`replaceCalendarRules`。断りの文は `IMPS-2125` と同じ形。
4. PR 313 の `AI_USAGE_NOTE_LENGTH` を 1 の表に置き換える。`grs.aiUsageNote` は `erd.json` で `maxLength` 1024 を持つので、1 の表に入る。`edit-task.ts` の専用の検査は 3 の共通の検査になる。`PR-58` の欄は、今の「断って欄を空に戻す」（`findings.md` の 1 の表）をやめ、`IMPS-2222`・`IMPS-2223` に従う。
5. 画面の欄（`IMPS-2222`〜`IMPS-2224`）。`field-commit.ts` と `field-editing.ts` の文字の欄と複数行の欄、見出しの題名の欄、担当を足す欄、休日の設定の名前の升。HTML の `maxlength` は使わない（UTF-16 で数える）。`beforeinput` と `paste` で符号位置を数え、`compositionend` の後に切る。
6. 呼び手の名（`IMPS-2226`）。`agent-api-relay-link.ts` の `callerName` と、`mcp-protocol-answers.ts` の取次の判定を、1 の表の `Editor.name` と 2 の関数にそろえる（取次は今 UTF-16 で数える）。
7. 開く路（`IMPS-2012` の ③・`IMPS-2014`・`IMPS-2015`）。`json-codec.ts` の読む路で、スケジュールデータの群の「is longer than」の不一致を壊れた所に数え、問いに並べ、続けたら 2 の関数で切る。
8. 変換のページ（`JCR-35`）。`semver-1-to-2.mjs` が `alpha-to-beta.mjs` の `text()` と同じに切り、注を出す。上限は 2.0.0 のスキーマから読む。
9. ⚠️ 確かめること: `MSPDI` で列に読まず `passthrough` に残した `Name` があるタスクに、後で作成者が名前を書いたとき、書き出しが `Name` を 2 つ書かないか（調べた子が決められなかった。`findings.md` の外の調べ）。2 つ書くなら DFC 行を立てる。

---

## 6. 試験（Gherkin は `docs/spec/08-10-test.md`）

| 場面 | 何を確かめるか | 境界 |
| --- | --- | --- |
| `SCN-380` | 画面のタスク名 | 512 字ちょうどは入る、513 字目は入らない |
| `SCN-381` | 画面の備考に貼り付け | 65,535 字に収まる分だけ入る |
| `SCN-382` | 数え方 | 補助面の字を 1 字、改行を 1 字 |
| `SCN-383` | 変換中の字 | 確定した後に切る |
| `SCN-384` | URL の貼り付け | 513 字の URL は書かない |
| `SCN-385` | 画面で上限ちょうどまで書いて保存し、開き直す | 7 つの列 |
| `SCN-386` | 命令で上限ちょうど | 512・65,535 |
| `SCN-387` | 命令で 1 字超え | 513・65,536、バッチの全部を断る |
| `SCN-388` | 呼び手の名 | 513 字 |
| `SCN-389`・`SCN-390` | 上限を超えたファイルを開く（続ける・やめる） | 600 字・513 字 |
| `SCN-391` | 1.x のファイルを変換のページで変換 | 513 字と 512 字 |
| `SCN-392` | `MSPDI` の 513 字の `Name` | 往復で残る |

⭐ 単体試験は、1 の表の全部の列について、命令で上限ちょうどを受けて保存し読み直せることと、1 字超えを断ることを、表を歩いて確かめる（列を足しても試験を書き足さずに済む）。

---

## 7. オーナーに問うこと（❓ BGQA138 の答え待ち）

下書き: `/mnt/project-files/text-length-limit/goodrelax-qa-b138-text-length-limit.md`。

- 問 1: 画面の欄で上限に当たったときの振る舞いと、告げる文（推す案: 上限で止め、入れなかった字の数を告げる）。
- 問 2: 既に上限を超えて保存されたファイルを開くときの振る舞いと、問いの面の ③ の見出しと行の形（推す案: 壊れた所の問いに並べ、続ければ後ろを切る）。

答えに関わらない所（命令・数え方・`MSPDI`・写す道・変換のページ・上限の表）は、答えを待たずに Implementer が進められる。

---

## 8. 他の PR との重なり

| PR | 重なるファイル | 重なり方 |
| --- | --- | --- |
| PR 315（`CR-949`） | `spec-ch4-13.md`・`spec-ch4-15.md`・`spec-ch6-7.md`・`08-10-test.md`・`tbl-row-id-prefixes.md` | 同じファイルの別の所。本 CR は `spec-ch4-13.md` の末尾に足し、`spec-ch4-15.md` の表 T-660 の 3 行と `spec-ch6-7.md` の `IMPS-1319` の 1 行を書き換える。`tbl-row-id-prefixes.md` は生成物なので、後に入る側が `npm run gen` で作り直す |
| PR 313（`CR-950`） | `spec-ch4-13.md`・`spec-ch6-7.md`・`08-10-test.md` | 同じファイルの別の所。5 節の 4 で、PR 313 の専用の検査を置き換える |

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
