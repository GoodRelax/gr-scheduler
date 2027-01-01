# CR-980 —— 遅延診断レポートは、診断結果と進捗ステータスを分けて示し、切れた文字と修正の入口を見つけやすくし、修正を画面だけに反映する

> 状態　仕様だけを直した。コードは、仕様の確かめの後に別の席が直す。画面の言葉と保存の形の原稿（5 節）は、コードと同じ PR に入れる。
>
> 根拠　持ち主の受け入れの試しの指摘と裁定（2027-01-01、UAT の問 13）。引用は 1 節に置く。
>
> 土台　develop `39329e5fc`。
>
> 絵　`studies/90-cr980-delay-report-window/` の 4 枚（1 ボタン、2 列と吹き出し、3 印と絵文字、4［修正を反映］のアイコンの案）。develop の `dist/index.html` を、見本の台本で並べ替えて撮った。製品のコードの絵ではない。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-009` —— 閲覧者は、ボトルネックが中断中か作業中かを、遅延診断レポートの表だけで読める。
- `GL-006` —— 作成者は、マニュアルを読まずに、修正の入口を見つけ、押した後に何が起きるかを入口の名で読める。

### ② レビュー観点のどの条項を当て、何が出たか

- R1a（要求の完全さ）—— 仕様は、切れた文字の全文を読む手立てを、遅延診断レポートの窓に決めていなかった（`SV-17` は切ることだけを決める）。
- R1b（食い違い）—— 検索ウィンドウの「進捗ステータス」（`SQ-5`）と、レポートの「ステータス」（`DT-1`）は、似た名で別の値を出していた。
- R1b —— `FM-8` は日付の欄の後ろに「候補」の語だけを書くと決めているが、develop の画面は日付も文字で繰り返し、「20…」と切れる。仕様を変えずに文を明確にした。コードの不具合として 6 節に書く。
- R1a —— 左に固定する列が窓より広いとき、送る列がどこにも見えなくなる。仕様は決めていなかった（決定 5）。
- NDD の OKPN（1 つの名前に 1 種類の値）—— ⚠️ 保存の列の名 `progressStatus` は、窓によって持つ値の数が違う。遅延診断レポートの窓では 5 つの進捗ステータスだけを持つ。検索ウィンドウ（`SQ-5`）では、5 つのほかに、遅れと、診断を出している間の診断の状態も持つ。持ち主は、検索ウィンドウも 2 列に分けると決めた（9.1 節）。分けると、2 つの窓の `progressStatus` の値がそろう。分けるまでの間だけ、違うままにする。`diagnosisStatus` は診断結果の値だけを持つ。
- NDD の OMPV（1 つの値に 1 つの意味）—— 表 T-774 の 12 の値は、値ごとに別の絵文字を持つ。窓の印は、中断の 2 つの値（`RM-10`・`RM-11`）だけが同じ印を使い、後ろの語で分かれる。持ち主が、中断の 2 つは同じ印でよいと決めた。［上書きして修正］は「保存する」と「直す」の 2 つの意味を 1 つの入口に載せていた。［修正を反映］は「直す」だけを持つ。
- NDD の NEIM（名は体を表す）—— 用語集の `overwriteAndFixIcon` は、ファイルに書かない入口の名に合わない。`applyFixesIcon` に改名した。
- R1 の指示代名詞・受け身 —— 足した文に「これ」「それ」を使わず、主語を `GRS` か人にした。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— 進捗ステータスの列は、5 つの進捗ステータスだけを出す。遅れの `!` も診断の印も出さない。検索ウィンドウの `SQ-5` は、診断の間に診断の印を出す。2 つの列の違いは残す（検索ウィンドウは変えない）。
- 決定 2 —— 進捗ステータスの列の並べ替えは、`SV-8` の普段の作業の順（未着手 → 進行中 → 完了 → 中断・再開予定あり → 中断・再開日未定）にする。
- 決定 3 —— 保存の名を変えない。診断結果は `diagnosisStatus` のまま、進捗ステータスは、検索ウィンドウが既に使う `progressStatus` を使う。新しい外の名は無い。
- 決定 4 —— 入力欄の語は、進捗ステータスの値にも当てる（`RW-3`）。
- 決定 5 —— 左の 6 列を引いた残りの幅が `S-476`（190px）より狭いとき、横の固定を外す（`RW-10`）。幅 1280px の画面の既定の窓（640px）では、6 列（642px）が窓を埋め、理由の列を見られなくなるからである。
- 決定 6 —— 全文のツールチップは、遅延診断レポートの窓の 3 つの表のどの列にも出す（`RW-21`）。理由・指摘・修正後のほか、長いタスクの名前も切れる。
- 決定 7 —— キーボードでは、行の中のチェックボックスか欄に焦点が入ったときに、理由か指摘の全文を出す。セルごとに `Tab` の止まる所を足さない。手で修正の行は焦点の入る入口を持たないので、キーボードでは全文を読めない（コピーは切らずに書く）。`LM-2b` は、キーボードだけの操作を適合の範囲から外している。
- 決定 8 —— 修正の入口は、項目ごとに折り返す。並びの全体を 1 つの塊として折り返すと、640px の窓で 4 つとも次の行へ落ち、［修正案］の右に 1 つも残らない（測った）。
- 決定 9 —— 結果の知らせは、修正の入口のすぐ下、表の上に出す（`RW-17`）。［.tsv で保存］も表の切替の右へ移し（`RW-20`）、窓の下の段を無くす。
- 決定 10 —— 遅延確定の顔は「遅れ」の印と同じ黄（`S-326`）で塗る。持ち主が見た絵の黄色は仮の値であり、製品の印の色に合わせた。
- 決定 11 —— `⏸` `➡` `‼` は、色の付いた絵で出るように `U+FE0F` を後ろに付ける。
- 決定 12 ——［修正を反映］を、ファイルを書いている間（`IC-158` のバックアップの途中）に押したときは、直さずに `RS-27` を告げる。受け付けると、同じ直しを 2 度当てる。
- 決定 13 —— 保存を促す知らせは、保存したときのほか、知らせの直しを元に戻したときも消す。残すと「修正しました」が嘘になる。
- 決定 14 —— `SCN-245` は、［上書きして修正］が上書きを問う場面だった。［修正を反映］の後の `Ctrl` ＋ `S` が問う場面に書き直した。問いを出す決まり（`IMPS-2140`）は変えない。
- 決定 15 —— `IC-158` のバックアップを書いている間に文書が変わったときは、押した時の行と今の文書の修正案を照らし、どれか 1 行でも修正前か修正後が変わっていたら、全部を当てずに知らせる（`IMPS-647`）。AI が `applyFixProposals` で直した新しい値を、古い直しで上書きしないためである。AI の呼び出しを断る形は採らない。断る理由の名を Agent API に足すことになり、外から見た動きが変わるからである。知らせの理由は、今ある `RS-10` の語を使い、新しい言葉を足さない。
- 決定 16 —— セルの全文のツールチップが出ている間の `Esc` は、ツールチップだけを消す（`RW-21`・`IN-4`）。窓を先に閉じると、読んでいた表ごと消え、`IN-3` の「ポインターも焦点も動かさずに消せること」を満たせない。アイコンの説明の順は変えない。
- 決定 17 —— 横の固定を外す条件を、修正案の表と修正の記録の表にも当てる（`IMPS-691`）。修正案の表は、指摘（380px）とタスク（250px）だけで 630px になり、640px の窓では修正後の欄が見えなくなる。
- 決定 18 —— バックアップの保存先に開いているファイルを選んだら、GRS は断る（持ち主、BGQA166 の問 1 = a。`IMPS-647`）。知らせは、表 T-233 の新しい理由の行 `RS-123` で出す。ブラウザーは、選んだファイルの中身を先に消すことがある（`IMPS-2144`）。断る前に中身を書き戻さないと、空のファイルが残る。

### 扱わないこと

- 日付の欄にキーボードで打つと違う日付になる不具合。`CR-982` の席がコードを直す。
- Mac の画面に「Cmd+S」と出すこと。8 節に方針だけを書く。
- 検索ウィンドウと担当リストの表の、切れた文字のツールチップ。同じ作りで広げられるが、持ち主はレポートだけを指した。
- タスクが 2 万件のときの固まり。別の仕事である。
- `Task Group Lanes` の印。持ち主が「変更無用」と決めた。

---

## 1. 対応

| 持ち主の言葉（2027-01-01） | 変えた所 |
| --- | --- |
| 「ステータス列は、進捗マークと同じことを書き、診断結果は診断結果で列を分けないか？ 診断結果→ステータス→予実期間比」「ステータスは提案通りでOK。 β版に入れろ。」 | 表 T-347 の `DT-1`（見出しを診断結果に）・`DT-11`（新しい行）。表 T-426 の `IMPS-636`・`IMPS-640`・`IMPS-642`。`RW-3`・`RW-9`・`RW-10`。表 T-750 の題と見出し |
| 「理由が見切れて全部読めない。 カーソルを当てたらTipsで全部読めるようにしろ。」 | `RW-21`（新しい行）、`DT-7`、`FM-8` |
| 「画面下のボタンを修正案の右に移動しろ。」「上書きして修正に気づけなかった。」 | `RW-12`・`RW-17`・`RW-18`・`RW-20`・`IMPS-646` |
| 「修正を反映、スケジュールを別名でバックアップして修正 の2つにしたら？ 修正を反映した後、保存したければ普通に保存すればいい。」 | `RW-12`・`IMPS-646`〜`IMPS-648`・`UN-21`・`IMPS-2141`・`SCN-245`・用語集の `applyFixesIcon` |
| 「修正結果をファイルに反映するにはCtrl+Sでファイルを保存してください。 だろ？」「OK。」（英語の文） | `RW-17` |
| 「！など、アイコンが絵文字になっていない。 絵文字を当てろ。」「未着手は別案の黒丸、 再開未定は 別案の zzz にしろ。」 | `RW-6`、表 T-774（新しい表） |
| 「記載漏れや疑義も 遅延診断の表にはグリフでアイコンを出せ。」「表の進捗ステータスはスケジュールキャンバスのグリフに合わせろ。」「スケジュールキャンバスのアイコンは変更無用。」 | 表 T-774、`RW-4`、`S-658`〜`S-660` |
| 「日本語は遅延確定 / 英語は Confirmed delay にしろ。」「😢 はどうかな？」「遅延確定の顔は 案Cとせよ。」 | `DT-1`・`DT-7`、表 T-774 の `RM-7`、`S-661`〜`S-663`、用語集の `finishedDelayContribution` の説明 |

ほかに直した所: `spec-ch4-06.md` の `IMPS-621`、`A-appendix.md` の `OPQ-17`、`_source/settings.json` の `S-475` の説明、`_source/published-entries.json` の説明 4 つ、`_source/glossary.json` の疑義・記載漏れの説明と列の語 2 つ、`_source/row-id-prefixes.json` の `DK`・`RM`。`08-10-test.md` に `SCN-770`〜`SCN-800` を足した。

### 1.1 測った数（2027-01-01、develop `39329e5fc` の `dist/index.html`、Chromium、書体は IPAGothic、見本は受け入れの試しの計画）

表の切替と修正の入口の並びが要る幅（px）と、折り返し:

| 言語 | 字の段 | 修正の記録が無い | 修正の記録が有る | 窓 960 | 窓 640 | 窓 360 |
| --- | --- | --- | --- | --- | --- | --- |
| ja | 9px | 589 | 673 | 1 行 | 1 行（記録が有ると 4 つ目だけ次の行） | 3 つ目から次の行（記録が有ると 2 つ目から） |
| ja | 12px | 763 | 872 | 1 行 | 4 つ目だけ次の行（記録が有ると 3 つ目から） | 最大 4 行 |
| en | 9px | 629 | 700 | 1 行 | 4 つ目だけ次の行 | 3 つ目から次の行（記録が有ると 2 つ目から） |
| en | 12px | 817 | 908 | 1 行 | 4 つ目だけ次の行（記録が有ると 3 つ目から） | 最大 3 行 |

- どの場合も、項目は窓の外へ出ない。並びの高さは 1 行 21px、2 行 39px、3 行 57〜60px、4 行 79px である。

左に固定する列の幅の和（px）。進捗ステータスの幅は、検索ウィンドウの `SQ-5` の実測（ja 107・142、en 134・178）を足した:

| 言語 | 字の段 | 今の 5 列 | 直した後の 6 列 | 窓 960 の残り | 窓 640 |
| --- | --- | --- | --- | --- | --- |
| ja | 9px | 535 | 642 | 318 | 固定を外す |
| ja | 12px | 602 | 744 | 216 | 固定を外す |
| en | 9px | 611 | 745 | 215 | 固定を外す |
| en | 12px | 704 | 882 | 78（固定を外す） | 固定を外す |

- Windows の書体（`S-246` の 1 番目の Yu Gothic UI）では測っていない。統合役が 2027-01-02 に手元の PC（Windows、Edge、字の段 9px、記録なし）で測った: 英語の並びは 627px で、窓 640 では 1 行、窓 600 では 4 つ目だけ次の行になる。Linux と Windows の両方で同じになるよう、`SCN-779` の英語の 640 を 600 に替えた。英語の診断結果の列は、「Confirmed delay」で今より広がることは無い（最も長い語は「Unreliable, fix needed」のまま）。

### 1.2 数の見込み

要求 0、表 1（T-774）、図 0、表の行 20（`DT-11`・`RW-21`・`RM-1`〜`RM-12`・`S-658`〜`S-663`）、場面 31。命令 0。`Agent API` の道具 0。この PR は `src/` を変えない。

### 1.3 新しい ID が空いていること（2027-01-01、develop `39329e5fc`、開いている PR 362〜367）

- `T-774` —— develop の最大は `T-773`。
- `S-658`〜`S-663` —— develop の最大は `S-657`。PR 362〜367 は設定値を足さない。
- `DT-11`・`RW-21` —— develop の最大は `DT-10`・`RW-20`。接頭辞 `RM` は、登録した 238 個に無い。
- `SCN-770`〜`SCN-800` —— 統括の席が `SCN-770` からと指定した。PR 362〜367 は `SCN-743`〜`SCN-758` を使う。

## 2. 影響（`impact.py`・`induced.py`、2027-01-01）

- `impact.py`（直す前）—— `DT-1` は要求 3 件・14 箇所、`T-347` は行 10・要求 8 件、`RW-4` は `DT-1` と組、`RW-6` は 2 件・12 箇所、`RW-9` は 3 件・7 箇所、`RW-10` は 3 件・4 箇所、`SQ-5` は 3 件・11 箇所、`S-636` は 6 件・19 箇所。
- `induced.py`（25 対象）—— 閉路は 1 つ、19 対象（`DT-1`・`DT-3`・`FR-134`・`FR-151`・`FR-155`・`RW-3`・`RW-4`・`RW-6`・`RW-9`〜`RW-12`・`RW-17`・`RW-20`・`S-475`・`SQ-5`・`SV-8`・`SV-17`・`SV-18`）。同じ回で書いた。
- 保存した文書 —— `diagnosisStatus` の並べ替えと列のフィルターは、そのまま効く（`IMPS-636`、`SCN-772`）。名を変えないので、読み替えも版上げも要らない。`progressStatus` を `S-636` の列の名に足すことは、GRS JSON 2.0.0 の形を広げる変更である。2.0.0 はまだ main に出していないので、版は上げない。
- α 版の変換 —— `DT-1` を `diagnosisStatus` に変える対応は変わらない。
- Agent API —— `readTableRows` の `delayDiagnosisReport` の答えに、列 `progressStatus` が 1 つ増える。診断結果の列の名の語は「診断結果 / Diagnosis」に、値の語は「遅延確定 / Confirmed delay」に変わる。鍵（`diagnosisStatus`・`finishedDelayContribution`）は変わらない。`editTableWindow` は `progressStatus` を受け付けるようになる。
- レポートのコピーと書き出し（`.md`）—— 列が 1 つ増え、記号が絵文字に変わる。`.md` は外の契約に数えない（`RW-6`）。`.tsv` は変わらない。
- 修正の入口 —— ［修正を反映］は、ファイルに触らずに画面の日程だけを直す。上書きの問い（`QN-4`・`QN-21`）は、次の `Ctrl` ＋ `S` で出る。
- AI からの修正（`AM-32` の `applyFixProposals`）—— 前から先に保存しない（`IMPS-660`）。名前も動きも変わらない。説明の文「画面と違い、先に保存しない」だけが事実に合わなくなるので、5 節の原稿で直す。
- 読むだけの文書設定（表 T-380）—— 並べ替えの列の名に、新しい見出しの語が出る。

### 2.1 この PR で赤のままになる検査（コードの PR で緑に戻る）

- 表 T-109 と表 T-290 —— `IC-157` の説明と状態遷移の表は、この PR では前の動き（上書きして保存してから直す）のままである。2 つの原稿は `src/` の生成物になるので、5 節の差分に入れた。コードの PR が入るまで、`IMPS-646`〜`IMPS-648` と食い違う。正は `IMPS-646`〜`IMPS-648` である。
- 検査 27 の `words` —— 辞書に `DT-11` の語が無い。辞書の原稿は `src/` の生成物になり、コードが列を知らないまま足すと、窓を開く試験が 200 件以上落ちた（試した）。規則 02 の 3.5 のとおり、コードと同じ PR に入れる。
- 検査 97 の `below-unbuilt` —— 387 から増える。足した行にコードが無いためである。基準線は上げない。
- 検査 7・8（見出し 5-10）—— 仕様が引く `RS-123` の行が、表 T-233 にまだ無い。コードの席が原稿の行を足す（5 節）。
- 検査 58 —— クラウドに `msedge` が無い。直す前から赤である。
- 単体試験 —— 仕様の表から列の並びを読む試験が落ちる（7 節）。仕様の文を引用する試験の字は、この PR で直した。

## 3. 名の対応（NDD）

| 所 | 今 | 直した後 | 根拠 |
| --- | --- | --- | --- |
| 列の見出し `DT-1` | ステータス / Status | 診断結果 / Diagnosis | 持ち主の承認。表の切替 `IC-154` と同じ語 |
| 列の見出し `DT-11` | （無い） | 進捗ステータス / Progress Status | 持ち主の承認。検索ウィンドウの `SQ-5` と同じ語 |
| 診断結果の値 `DX-9` | 確定 / Confirmed | 遅延確定 / Confirmed delay | 持ち主の裁定 |
| 入口 `IC-157` | 上書きして修正 / Overwrite and Fix | 修正を反映 / Apply Fixes | 持ち主の裁定。「反映する / apply」は `user-wording.md` の `UW-22` の語であり、`Agent API` の `applyFixProposals` とも同じ動詞である |
| 知らせ `fixedTelling` | {n} 件を修正しました。元に戻す 1 回で直せます ／ Fixed {n}. Undo reverts the fixes in one step. | 今の文の後に「。修正結果をファイルに反映するには Ctrl+S でファイルを保存してください。」／「 To write the fixes to the file, press Ctrl+S to save the file.」を足す | 持ち主の文。英語も持ち主が承認した |
| 通知の理由 `RS-123`（作法 `NT-1`、表示は「出す」） | （無い） | 開いているファイルには、バックアップできません。別の名を選んでください。／ GRS cannot save the backup to the open file. Choose another name. | 持ち主の裁定（BGQA166 の問 1 = a の文） |
| 説明 `IC-157`（ポインタを置くと出る語） | 今のファイルに上書きして保存してから、チェックした行を修正する | チェックした行の修正を、画面のスケジュールに反映する。GRS はファイルに書かない。／ Apply the fixes of the checked rows to the schedule on the screen. GRS does not write the file. | 持ち主の裁定（BGQA166 の問 5 = a） |
| 用語集の中の名 | `overwriteAndFixIcon` | `applyFixesIcon` | 外に出ない名 |
| 保存の名・Agent API の鍵 | `diagnosisStatus`・`finishedDelayContribution` | 変えない | 統括の席の条件 |
| 用語集の中の名 | `delayDiagnosisReportWindowStatusColumn`（`statusColumn`） | `delayDiagnosisReportWindowDiagnosisColumn`（`diagnosisColumn`）と、新しい `delayDiagnosisReportWindowProgressStatusColumn`（`progressStatusColumn`） | 外に出ない名。コードはまだ使っていない |

## 4. 場面と試験

| 場面 | 要る試験 |
| --- | --- |
| `SCN-770`・`SCN-771`・`SCN-774` | contract: 列の並び、印の置き場、並べ替えの順（ja と en） |
| `SCN-772`・`SCN-788`・`SCN-789` | contract: 見え方を持つ 2.0.0 の GRS JSON を開き、並べ替え・フィルター・書いた値を見る |
| `SCN-773`・`SCN-798` | contract: 12 の値の絵文字と語。`U+FE0F` を含めて字を比べる |
| `SCN-775`〜`SCN-778`・`SCN-790`〜`SCN-792` | system: ポインターと `Tab`。切れたセルと切れないセル |
| `SCN-779`・`SCN-780`・`SCN-782`・`SCN-793` | system: 3 つの窓の幅 × 2 つの言語。入口の箱と窓の箱 |
| `SCN-781` | system: 境目の前後（189px と 190px）で、固定と右の端の列の見え方 |
| `SCN-245`・`SCN-783`〜`SCN-787`・`SCN-794`〜`SCN-797`・`SCN-799`・`SCN-800` | contract: ファイルへの書き込みの回数、問いの有無、未保存の編集、知らせの有無 |

［修正を反映］で動きが変わる今の試験は、コードの席が書き直す（ほかに、`Esc` がセルのツールチップを先に消す順を、`IN-4` の順を見る試験に足す）: `cr-731-sx-3-fr-155-the-file-is-written-before-the-fix`（`IC-157` が先にファイルへ書くと見る場面）、`cr-947-a-save-asks-before-writing-over-an-outside-change` の `SCN-245`、`cr-759-a`・`cr-759-d` と `display-words` の入口の語。今は動きが前のままなので緑である。

## 5. コードの席に渡す原稿（この PR には入れていない）

下の 8 つの差分を `studies/90-cr980-delay-report-window/code-seat-manuscripts.patch` に置いた。`git apply` で当たる。写しの木で当てて生成器を走らせ、形を確かめた。`fig-sm-fileOperationStateMachine.svg` は draw.io が要るので、統合役が手元の PC で描き直す。

1. `_source/display-words.json` の `delayReportColumns` —— `DT-1` の `text` を `{"ja": "診断結果", "en": "Diagnosis"}` に変え、`DT-1` と `DT-3` の間に `{"specTableRowId": "DT-11", "text": {"ja": "進捗ステータス", "en": "Progress Status"}}` を足す。
2. 同じファイルの `delayReportStatuses` —— `DX-9` の `text` を `{"ja": "遅延確定", "en": "Confirmed delay"}` に変える。
3. `_source/settings.json` の `S-636` —— `columnFilters` と `columnSort` の `column` の `enum` の、`"diagnosisStatus"` の次に `"progressStatus"` を足す（2 箇所）。
4. 同じファイルの `hiddenValues` の `schemaNote` —— `"bottleneckPath\";` の次に、`in delayDiagnosisReportWindow, \"progressStatus\" holds only the first five of these values;` を足す。外に出る説明なので、確かめの席が見る。
5. `_source/agent-api-members.json` の `readDelayDiagnosis` の最後から 2 つ目の説明 —— en の `carries the task name, the status and the reason` を `carries the task name, the diagnosis, the progress status and the reason` に、ja の「行がタスクの名・ステータス・理由を」を「行がタスクの名・診断結果・進捗ステータス・理由を」に変える。外に出る説明なので、確かめの席が見る。

6. `_source/display-words.json` —— `IC-157` の語と説明、`delayFixes` の `fixedTelling`（3 節の表）。
7. `_source/icons.json` の `IC-157`・`IC-158` の説明、`_source/state-machines.json` の `documentFileWriteAsked`（`beforeFixOverwrite` と `IC-157` を外す）と `documentFileSaved`（`issueDelayFixBundle` を外す）、`_assets/fig-icons.svg` の `IC-157`（案 A の形）。
8. `_source/agent-api-members.json` と `_source/glossary.json` の `applyFixProposals` の説明 —— 「画面と違い、先に保存しない」を「画面の［修正を反映］と同じく、ファイルに書かない」に変える。外に出る説明なので、確かめの席が見る。

3 と 4 が変える生成物は `grs-commands.schema.json`・`grs-document.schema.json`・`src/adapter/document-codec/grs-json-schema.ts`・`src/use-case/import-schedule-from-image/image-to-grs-json-prompt.json` の 4 つである。

### 5.1 コードの所

- `src/entity/document-model/schedule/delay-diagnosis-report-table.ts` —— 行に進捗ステータスを持たせる。
- `src/adapter/screen-renderer/delay-diagnosis-report.ts` —— 列・固定・測る列・探す列・並べ替え・印・Markdown。
- `src/adapter/screen-renderer/search-table-filters.ts` —— `STORED_COLUMN_OF_ROW` に `'DT-11': 'progressStatus'`。
- `table-window.ts` の `COLUMNS_OF_TABLE.delayDiagnosisReportWindow` —— `progressStatus` を足す。足さないと、知らない列として捨てる（`OP-18`）。
- `src/framework/dom-screen-surface/table-window-grid-drawing.ts` —— 印を描く列が 1 つの前提（`glyphAt`）を 2 つにする。
- `src/framework/dom-screen-surface/search-window-drawing.ts` —— `fixFooterElements` を表の切替の行へ移す。
- `src/adapter/screen-renderer/delay-fix-tables.ts` と `src/use-case/advance-screen-session/file-flow-values.ts` —— `IC-157` を書き込みの道から外し、`AM-32` と同じ道で直しを発行する。
- `src/framework/single-html-shell/document-file-flow.ts` —— 保存できたときと、知らせの直しを元に戻したときに、知らせを捨てる。［修正を反映］を書き込みの流れから外すと、2 度当てを防ぐ仕組みも外れる。`IMPS-647` の「書いている間は直さない」と「押した時の行と照らす」を、別に書く。
- `src/framework/dom-screen-surface/delay-fix-cells-drawing.ts` —— 日付の欄の後ろに日付を繰り返さない。
- `src/framework/dom-screen-surface/tooltips-drawing.ts` —— セルのツールチップ。切れているかは、ポインターか焦点が入った時だけ測る（`IMPS-2061`）。

`RS-123` の行は、この PR にも上の差分にも入れていない。コードの席が、`notification-reasons.json`（作法 `NT-1`、`display` は `show`、出典は `FR-155` の `IMPS-647`）と `display-words.json`（3 節の文）に足す。足すまで、仕様の `RS-123` は指す先の無い番号として検査に出る。

## 6. 統合役に書いてほしい台帳の文

- `changelog.md` —— 遅延診断レポートの「ステータス」の列を「診断結果」（`DT-1`）と「進捗ステータス」（`DT-11`）に分けた。「確定」を「遅延確定 / Confirmed delay」に改名した。診断結果のすべての値と進捗ステータスに、窓では印、コピーとエクスポートでは絵文字を付けた（表 T-774）。切れた文字の全文をツールチップで出す（`RW-21`）。修正の入口と結果の知らせを、表の下から表の切替の右へ移した（`RW-12`・`RW-17`・`RW-20`）。狭い窓では横の固定を外す（`RW-10`）。［上書きして修正］を［修正を反映 / Apply Fixes］に変え、ファイルに書かずに画面の日程だけを直す（`IMPS-646`〜`IMPS-648`）。知らせに、ファイルに反映するには `Ctrl` ＋ `S` で保存すると足した（`RW-17`）。場面は `SCN-770`〜`SCN-800`（`CR-980`）。
- `rulings.md` —— 1 節の持ち主の言葉 8 組。`JDG-1942`（直す前に一旦保存する）と、`JDG-1948`・`JDG-2154` の「上書きして修正」を置き換えた。`JDG-2144`（ボタンを左下に並べる）と `JDG-2172`（結果の知らせの置き場）を、今日の指示で置き換えた。`JDG-1228` の「ほかの 3 つは `?`・`!!`・`!` のまま」を置き換えた（🔥 は今のまま）。
- `defects.md` —— 修正案の「修正後」の欄で、日付の候補の行が日付を文字で繰り返し、「20…」と切れる（`FM-8`・`IMPS-687` に反する）。develop `39329e5fc`。コードはまだ。
- 用語集の前の名 —— 日本語の前の名「ステータス」（`delayDiagnosisReportWindowDiagnosisColumn`）と「上書きして修正」（`applyFixesIcon`）を `renames` に足すには、検査 23 の免除の数を 128 から 130 に上げる。検査の基準線なので、この PR では足していない。

## 7. 仕様だけを当てたときに落ちる試験

2027-01-01 に試験の全体を走らせた: `Test Files 9 failed | 1017 passed (1026)`、`Tests 25 failed | 89615 passed | 28 expected fail | 27 skipped | 10 todo (89705)`。

落ちた 25 件は、どれも、仕様の表 T-347 の列（11 列）と、コードか辞書の列（10 列）を比べる。コードと 5 節の原稿を直すと緑に戻る。

| ファイル | 件数 |
| --- | --- |
| `tests/contract/cr-660-the-two-tables-lead-with-status-and-filter-like-excel` | 4 |
| `tests/contract/cr-670-the-report-joins-dates-with-a-dash-and-speaks-reasons-in-words` | 10 |
| `tests/contract/cr-760-c-the-task-type-column-in-four-tables` | 1 |
| `tests/contract/cr-768-the-hand-copies-are-generated-and-drift-is-caught` | 1 |
| `tests/contract/cr-796-s4b-the-ai-reads-the-report-and-the-resource-list` | 1 |
| `tests/contract/cr-856-c-the-report-shows-the-estimated-finish` | 2 |
| `tests/contract/cr-919-the-ai-reads-the-names-the-manuscript-gives` | 1 |
| `tests/contract/t-735-the-word-manuscript-and-its-generator` | 1 |
| `tests/unit/cr-648-the-delay-diagnostics-report-window-fixes` | 4 |

## 8. Mac と Windows のキーの名 —— 設計方針（持ち主の求め、2027-01-01）

この節は方針だけである。`CR-980` は「Ctrl+S」をどの OS でも出す。今のほかの画面も「Ctrl」だけを出すからである。持ち主が方針を承認したら、別の CR で画面の全部を一度に変える。1 つの文だけを変えると、同じ画面に「Cmd+S」と「Ctrl」が混ざる。

### 8.1 今のコード（develop `39329e5fc`、`grep` で数えた）

| 何を | 今 |
| --- | --- |
| 画面が OS を見分ける所 | 0 か所。Mac でも「Ctrl」と出す |
| キーの名を出す所 | 辞書の 5 つの文（`display-words.json`）と、ヘルプとツールチップが読むキーの一覧（`help-roster.json`、`Ctrl` が 17 個） |
| 押したキーの判定 | `input-command-translator.ts` の `isCtrlHeld` の 1 か所が、`Ctrl` と `Cmd` を同じに扱う。Mac の `Cmd+S` は保存として効く作りである（Mac の実機では確かめていない） |
| 判定の写し | 同じ「`ctrlKey` か `metaKey`」を 3 か所が自分で書く（`dom-input-source.ts` の 290 行、`task-group-panel-drawing.ts` の 499 行と 532 行） |
| 判定の食い違い | 2 か所のホイールが `Cmd` を `Ctrl` と見ない（`app-header-drawing.ts` の 226〜228 行、`holiday-settings-drawing.ts` の 406 行） |
| 取次（Node で動く別のプログラム） | `process.platform` を 5 か所が読む（`default-browser.ts`、`saved-file.ts`、`save-folder-permission.ts`、`mcp-relay-server.ts` の 2 か所）。用はファイル名の決まりとブラウザーの起動であり、キーの名ではない |
| 仕様 | `Cmd` を `Ctrl` と同じに扱う要求が無い。公開の一覧の `isCombo` の説明は表 T-023 を根拠に挙げるが、表 T-023 は書いていない |

### 8.2 方針

1. OS を見分ける所を、外側の層（`Framework` の `SingleHtmlShell`）の関数 1 つにする。関数は起動時に 1 度だけブラウザーに尋ね、答えを、`Control` か `Command` のどちらのキーかで返す。`navigator.userAgentData.platform` を先に読み、無ければ `navigator.platform` を読む。返す値は「どちらの修飾キーか」であり、画面に出す語ではない。MDN は、`navigator.platform` を避けるよう勧めるが、キーの名の案内だけは使ってよい場面に挙げる（[Navigator: platform](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/platform)、[NavigatorUAData: platform](https://developer.mozilla.org/en-US/docs/Web/API/NavigatorUAData/platform)）。
2. 中の層は OS を知らない。`ScreenRenderer`（`Adapter`）は、どちらのキーかだけを、描くときに読む値として受け取る。画面に出す「Ctrl」と「Cmd」の語は、辞書が文言の ID で持つ。`UseCase` と `Entity` には何も渡さない。
3. 辞書とキーの一覧は「Ctrl」を直に書かず、置き場の印を 1 つ持つ。`ScreenRenderer` の関数 1 つが、印を辞書の語に替える。ただし、ブラウザーの操作を教える字（リセットの問いの「Ctrl+F5: Reload」）は置き換えない。GRS のキーではないので、Mac のブラウザーでの正しい字を別に決める。
4. 押したキーの判定は、`isCtrlHeld` を「`Ctrl` か `Cmd` を押している」と読める名に改め、5 か所（写し 3、食い違い 2）も同じ関数を呼ぶ。今の公開の入口は `isCombo`（組の一致）だけなので、改めた関数を `InputCommandTranslator` の公開の一覧（表 T-064）に足す。Mac でも `Ctrl` は今のまま効かせる。
5. 先に仕様へ要求を 2 つ足す: `Cmd` を `Ctrl` と同じに扱うこと、macOS では「Cmd」と書くこと。

### 8.3 レビュー基準書（規則 07）との照らし合わせ

基準書の観点は番号を持たない。章と観点の名で指す。

| 章と観点 | 今 | 方針の後 |
| --- | --- | --- |
| R2 の CA（依存の向き） | 合う。中の層は OS を読まない | 合う |
| R2 の SoC（関心の分離） | 合う | 合う。見分ける・訳す・描くを別の関数に分ける |
| R2 の DRY | ⛔ 外れる。同じ判定の写しが 3 か所 | 合う |
| R2 の POLA（最小驚き） | ⛔ 外れる。`Cmd` が 2 か所のホイールだけで効かない | 合う |
| NDD の NEIM（名は体を表す） | ⛔ 外れる。`isCtrlHeld` は `Cmd` でも真を返す | 合う |
| NDD の OKPN・OMPV | 合う | 合う。「Ctrl」と「Cmd」の 2 つの語だけを持ち、OS の名を混ぜない |
| NDD の文言 ID | 合う。文は ID を持つ | 合う。OS ごとに文を 2 つ持たない |
| R1 の完全性、付録 A.3 の「仕様が決めていない振る舞い」 | ⛔ 外れる。コードだけが `Cmd` を決めている | 合う |
| R7 の外部読取の引き上げ | 画面は当たらない（読まない） | 合う。起動時に 1 度読み、引数で渡す |
| R7 の純粋性の分類 | ⛔ 外れる（取次）。`save-folder-permission.ts` の `platformOf` と `saved-file.ts` の `saveNameProblemOf` は、`process.platform` を読むのに `pure` と書く | 取次の直しに分ける |

## 9. 記録

- ［修正を反映］のアイコンは、絵 4 の案 A（日程の棒にチェック）を推す。案 B はダウンロードの印に見え、案 C は［修正案］のスパナと紛れる。
- 直しを発行するボタンは［修正を反映］と［スケジュールを別名でバックアップして修正］の 2 つだけである。並びには［推奨案をすべてチェック］（`IC-166`）も残る。チェックを入れるだけで直さず、持ち主が `JDG-2143` で求めた入口なので残した。

- 調べと下書きは Claude が直に行った —— クラウドの席に Codex の道具が無い。
- 「疑義」「記載漏れ」の印の形（虫めがね、紙と鉛筆）は、持ち主が言葉で承認した。線の形は絵 3 で見せる。
- 1 回目のレビュー（Codex の指摘を Claude の席が確かめた表、2027-01-01）の「事実」の行を、この PR で直した。持ち主に聞いた 2 つは、9.1 節の答えのとおりにした。

### 9.1 持ち主への問い（残 1）

持ち主が 2027-01-01 に票（BGQA166）で答えた。

- ✅ ［修正を反映］のアイコン: a（案 A、絵 4）。
- ✅ ［修正を反映］の説明の文: a（3 節の文）。
- ✅ バックアップの保存先に開いているファイルを選んだとき: a（断って、別の名を選び直してもらう）。決定 18 に書いた。
- ✅ 検索ウィンドウと遅延診断レポートの「進捗ステータス」の中身: 「β版に間に合えばb  間に合わなければ、一旦a  あとでb.」。b は、検索ウィンドウも 2 列に分ける案である。大きさを見積もってから、別の CR で行う。この CR は a（違うまま）で進める。
- ❓ Mac でのキーの名: 「a  ただし、メッセージを出しわける仕組みを提案しろ。」（a は「Cmd」）。仕組みの案を、票の 2 回目で聞く。

### 9.2 レビューの指摘のうち、この CR で直さないもの

- 利用者の手順（`UC-015`）に「作成者が修正を反映する」道が無い。前からの不足であり、`SCN-613` などの前からの場面も同じ道を使う。ユースケースの追加は別の CR に分ける。
- 保存の名 `diagnosisStatus` を用語集が持たない。前からの不足である。統合役に書き留めてほしい。
- 知らせとツールチップの状態遷移表。知らせの出す・捨てる条件は `RW-17` が全部を並べ、ツールチップの待ちは `EZ-2` の前からの作りに従う。新しい表は作らない。
- `S-476` を横の固定の境に使うこと。決定 5 のとおりである。値は仮（`OPQ-14`）なので、`OPQ-14` を決めるときに境も見直す。
- 新しい列の並べ替えを持つファイルを、前の develop の版で開くと、窓の見え方の設定が既定に戻る。2.0.0 はまだ main に出していない。
