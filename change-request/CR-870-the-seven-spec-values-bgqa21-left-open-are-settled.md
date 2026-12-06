# CR-870 —— 試験が確かめられなかった仕様の値 7 件を、持ち主の答え（BGQA21）で決める

> 状態: ⭐ **仕様を当てた** —— 語と説明の置き場も、2026-12-06 に持ち主が BGQA21 の 2 回目で決めた（問 1・問 2・問 3 = a）。2026-12-06、Projects のスレッド「仕様の値の決定を仕様に書く」（Designer、枝 `claude/project-thread-2vv3ya`、起点 develop `40801b11`）。
> 当てる裁定: BGQA21（持ち主 2026-12-06）の問 1 = a、問 2 = a、問 3 = a ＋「MSPDIのスキーマに準拠していない旨表示してエラーとしろ。MSPDI12と15だっけ？正式名称を併記しろ。」、問 4 = a、問 5 = d ＋「画面に透かしが出ているとき、SVG, PNG, クリップボードにはその透かしが入る。」、問 6 = d ＋「音声入力は想定してないよ。」、問 7 = a ＋「タスクの編集は不要だが、tips でタスクの説明が出るようにはしろ。」。`rulings.md` には統合役が `JDG-4531`〜`JDG-4533` として写した。
> ⭐ 覆す決め: `EZ-6` の「`Dual Cursor` のモードの間は説明を出さない」（持ち主の裁定ではなく、`DC-3` と重なるのを避けた仕様の席の決め）。
> 新しい ID: 表 T-742 の `VM-5`〜`VM-31`、表 T-233 の `RS-96`、表 T-646 の `IMPS-2021`、表 T-004 の `LM-2c`、シナリオ `SCN-95`〜`SCN-97`。どれも 2026-12-06 に develop `40801b11` と開いている PR（#15・#17〜#25）の差分を数えて、まだ誰も使っていない番号を選んだ（開いている PR の最大: `SCN-94`・`IMPS-2020`・`RS-95`・`CR-869`。表 T-004 の `LM-` は `LM-24` まで、`LM-2c` はどこにも無い）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-008`（見たとおりに応える）と `GL-006`（読まずに使える）。

- 問 2: 基準日が無いのに 0 件のまとめを出すと、「診断して遅れが 0 件」と「診断しなかった」を見分けられない（`GL-008`）。
- 問 3: 読めない MSPDI に「操作を終えられませんでした」だけを出すと、何が悪いのかが分からない。スキーマに合わないことと、どのスキーマかを告げる（`GL-006`）。
- 問 7: 測る 2 点をどのタスクの間に置くかを、測っている最中にタスクの中身を見て決められる（`GL-006`）。
- 問 1・問 4・問 5・問 6: 試験が期待の値を決められなかった行に、1 つの答えを与える。基盤の作業（試験と検証の網羅、`R1b`・`R6`）でもある。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **`R1b`**（EARS・トレーサビリティ・検証方法）と **`R6`**（網羅・Gherkin）。

- `R1b` の「検証方法」: 表 T-742 に実装仕様の 27 行を載せた。⚠️ ただし `R1b` は今、検証方法の一覧を葉の要求にだけ認める。07 の頭書きが「観点を直すときは原本（gr-sw-maker）を先に直し、本書を追いつかせる」と決めているので、本 CR は 07 を直さない。07 と検査 97 の直しは第 6 節の「別の席への頼み」に置いた。直るまで、検査 97 の below-unbuilt の数は 27 行のぶん減らない。
- `R1b` の EARS: 足した文はどれも「もし〜の場合、`GRS` は〜こと」「〜の間、`GRS` は〜こと」の形にした。
- `R6`: 変えた振る舞いごとにシナリオを 1 つ持たせた（`SCN-38`・`SCN-59`・`SCN-76` を直し、`SCN-95`〜`SCN-97` を足した）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. 決定 1 —— 問 1 の 27 行のうち「検査（人が見る）」は `IMPS-279`（担当リストの見せ方と振舞いは検索ウィンドウと同じ）にした。並べて見比べるほかに確かめ方が無い。残る 26 行は「解析（レビュアーの AI が読み、人が確かめる）」。
2. 決定 2 —— 問 2 の知らせは、窓のまとめに出すだけにし、時間で消える通知を重ねない（BGQA21 の案 c を退けた形）。
3. 決定 3 —— 問 3 の「読めない」は、XML として閉じていないか、根の要素が `Project` でないこと、とした。名前空間は見ない（`EX-15` が名前空間を名乗らない根を認めている）。
4. 決定 4 —— 問 3 の知らせの作法は `NT-1`（入力を受け付けないとき）にした。`RS-25`（GRS JSON の形に合わない）と同じ作法である。
5. 決定 5 —— 問 4 の「後に作った線」は、その `Task` の `predecessorLinks` の並びで後にある線、と書いた（新しい線は末尾に足す）。
6. 決定 6 —— 問 5 で `WM-1` の 3 文目（「透かしを画像に載せるかどうかを利用者に選ばせること」）は残した。選ぶ手段は `WM-2`（画面で消せば画像からも消える）が持つ。
7. 決定 7 —— 問 6 で `IN-5` は表の中に「（欠番 …）」の行として残した（`MK-17` と同じ形）。新しい制限は `LM-2` の枝の `LM-2c` にした（`LM-2a`・`LM-2b` と同じ並び）。
8. 決定 8 —— 問 7 の説明は、ふだんと同じ中身（表 T-348）・同じ待ち（`S-439`）・同じ消え方とし、置き場だけを `DC-3` の 3 行のすぐ下にした。⭐ 持ち主が BGQA21 の 2 回目の問 3 = a で決めた（もう覆す決めではない）。
9. 決定 9 —— `SCN-76` の `@manual` の印は残した。外すと手の試験の記録（統合役の台帳）が動くので、統合役が決める。
10. 決定 10 —— Reviewer の指摘（2026-12-06、PR #27・#34）を受けて足した 4 文: `EZ-6` の置き場が窓に収まらないときは `IN-7` の後段と同じに返す（S1）。`PTD-2` に、本モード中の説明の当たりは家族の矢印（`IMPS-1406`）の持ち主にならない（S2）。`WM-1` の「選ばせる」は画面の透かしの表示・非表示（`WM-2`）で選ぶことであり、画像だけを別に選ぶ入口は持たない（S3）。`RW-6` の Markdown は、診断しなかったときに基準日の行を書かない（M2）。
11. 決定 11 —— `RS-96` の英文と和文の途中の pj15 の名の頭を、小文字の "the" にした（Reviewer の M1 の 1、BOSS-Coordinator の決め 2026-12-06）。XSD の注釈は文頭なので "The" と書くが、文の途中では小文字にする。「読み込んだファイル」は持ち主の選んだ語のまま残した（M1 の 2）。

---

## 1. 対応

| # | 問い | 直すこと | 仕様の ID | 直す物 |
|---|---|---|---|---|
| 1 | 問 1 | 表 T-742 を実装仕様にも効かせ、27 行を載せる。前文の 2 文に「実装仕様」を足し、載せてよい行の条件を段落の終わりに足す | 表 T-742 の見出し・`VM-5`〜`VM-31`、接頭辞 `VM` の意味 | `spec-ch6-7.md`、`_source/row-id-prefixes.json` → `npm run gen` |
| 2 | 問 2 | 窓のまとめに「基準日が無いので診断しなかった」だけを出す | `RW-4`・`IMPS-548`・`SCN-59` | `spec-ch4-07.md`・`spec-ch4-06.md`・`08-10-test.md` |
| 3 | 問 3 | MSPDI のスキーマに合わないファイルを `RS-96` で告げ、スキーマの正式名称を併記する | 表 T-646 の `IMPS-2021`、表 T-233 の `RS-96`、`SCN-38`・`SCN-76` | `spec-ch4-13.md`・`_source/notice-reasons.json`・`_source/display-words.json`・`08-10-test.md` → `npm run gen` |
| 4 | 問 4 | 向かう先の違う線は、向かう先の `Task` の文書の並びで後の線が手前 | `IMPS-378`（② を分けて ③ を足す）と、その RATIONALE、`SCN-97` | `spec-ch4-05.md`・`08-10-test.md` |
| 5 | 問 5 | `WM-1` の「示すこと」を消し、画面の透かしは SVG・PNG・クリップボードの画像に入ると書く | `WM-1`・`LM-8`・`SCN-95` | `spec-ch4-13.md`・`spec-ch1-3.md`・`08-10-test.md` |
| 6 | 問 6 | `IN-5` を欠番にし、WCAG 2.1 の 2.1.4 を適合範囲の外と書く | `IN-5`・`LM-2c` | `spec-ch4-17.md`・`spec-ch1-3.md` |
| 7 | 問 7 | `Dual Cursor` の間もタスクの説明を出す。押下の当たりと説明の当たりを分ける。ポインターは既定の矢印 | `EZ-6`・`DC-3`（「本モードの間は `EZ-6` の説明を出さない」を「出す」へ）・`PTD-2`・`IN-2`・`SCN-96` | `spec-ch4-16.md`・`spec-ch4-12.md`・`spec-ch4-08.md`・`spec-ch4-17.md`・`08-10-test.md` |

## 2. 影響（`impact.py` と `induced.py` で測った。前は develop `40801b11`）

```
induced.py T-742 WM-1 IN-5 T-004 RW-4 DX-1 EZ-6 PTD-2 IN-2 T-233 T-646 IMPS-378 IMPS-548
  seeds in the specification : 11 of 13（IMPS-378・IMPS-548 は道具が行として解かない —— 表の行を手で読んだ）
  edges inside the seed set  : 1
  cycles in the induced graph: 0   ⇒ 1 つずつ書いてよい
impact.py の届いた所:
  T-742   指す要求 0、7 章の節 1（行を足すだけで、指す側の文は偽にならない）
  WM-1    FR-020 の 1 か所。WM-3 が WM-1 の「選ばせる」を引く —— 3 文目を残したので偽にならない。LM-8 が「示したうえで選ばせる」を言っていた → 直した
  IN-5    指す所 0（src の注 1 か所が名指す —— 第 6 節）
  RW-4    FR-134 の 3 か所。RW-6 の「まとめの 1 行（RW-4 と同じ並び）」も、基準日が無いときは同じ 1 語になる
  EZ-6    FR-082・FR-080・FR-092・FR-040・tbl-state-machines の hintTargetChanged。状態機械は変わらない（説明を出すかどうかの条件は描く側が持つ）
  PTD-2   FR-082・FR-040・OPQ-6・tbl-state-machines の 4 か所。押下の当たりは今のまま行わないので、状態機械と OPQ-6 は変わらない
  T-233   行を足すだけ。IMPS-1126（行の無い理由の落ち先 RS-15）は、読めない MSPDI がもう落ちないので当たらなくなる
rulings.md を EZ-6・PTD-2・WM-1・IN-5・IMPS-378・RW-4・DX-1 で引いた: これらの行を裁いた逐語は無い（EZ-6 の Dual Cursor の除外は持ち主の裁定でない）
数の予測（2026-12-06）: tables +0 / figures +0 / requirements +0
  rows +30（VM-5〜VM-31 の 27、RS-96、IMPS-2021、LM-2c）、退役 1（IN-5、行は欠番として残る）
  scenarios +3（SCN-95〜SCN-97）、直すシナリオ 3（SCN-38・SCN-59・SCN-76）
GRS JSON  変わらない（JDG-3807 の凍結に触れない —— 問 4 は文書に何も足さない）
```

## 3. 語（BGQA21 の 2 回目の問 1・問 2 = a で決まった）

| 所 | 決まった語 | 置き場 |
|---|---|---|
| `RS-96` の文 | 読み込んだファイルは MSPDI のスキーマに準拠していないので、開けません ／ The file that was read does not conform to the MSPDI schema, so it cannot be opened. | `display-words.json` の `reasons`（本 CR で入れた） |
| `RS-96` の次の手 | 作った道具で MSPDI（XML）として保存し直してから開いてください。GRS が読むスキーマ: Microsoft Office Project 2007 XML Data Interchange Schema（mspdi_pj12.xsd）、the Microsoft Project 2013 XML Data Interchange Schema（mspdi_pj15.xsd） ／ Save it again as MSPDI (XML) from the tool that made it, then open it. Schemas GRS reads: Microsoft Office Project 2007 XML Data Interchange Schema (mspdi_pj12.xsd) and the Microsoft Project 2013 XML Data Interchange Schema (mspdi_pj15.xsd). | 同上 |
| まとめの `notDiagnosed` | 基準日が無いので診断しなかった ／ Not diagnosed: there is no status date. | `display-words.json` の `delayReportSummary`（⚠️ 本 CR では足さない —— 第 6 節） |

正式名称の出典: pj12 は Microsoft Learn の「Project XML Data Interchange Schema Reference」（MicrosoftDocs/office-developer-msproject-xml-docs の `project-xml-data-interchange-schema-reference.md`）の 1 文「the Microsoft Office Project 2007 XML Data Interchange Schema (mspdi_pj12.xsd)」。pj15 は公式 URL が無く（付録 A.1）、Project 2013 SDK の中の `mspdi_pj15.xsd` が正である —— その冒頭の注釈の 1 行目が「The Microsoft Project 2013 XML Data Interchange Schema」（改訂日 2012-07-18）であることを、統合役が手元の複製で読んだ（2026-12-06）。

## 4. 編集の順

閉路が無いので、オブジェクトごとに 1 回ずつ書いた: 表 T-742 → 接頭辞 `VM` → `RW-4` → `IMPS-548` → `SCN-59` → 表 T-233 と語 → `IMPS-2021` → `SCN-38`・`SCN-76` → `IMPS-378` と RATIONALE → `WM-1` → `LM-8` → `IN-5` → `LM-2c` → `EZ-6` → `DC-3` → `PTD-2` → `IN-2` → `SCN-95`〜`SCN-97` → 変更履歴。

## 5. 検査

前後とも `check.sh` を走らせた（数は報告と PR に貼る）。

## 6. 別の席への頼み（本 CR は触らない）

1. **Implementer（コード）**
   - 問 2: `display-words.json` の `delayReportSummary` に `notDiagnosed` を足し、`tools/generate_display_words.py` の `DELAY_REPORT_SUMMARY_PARTS` と、まとめを描く `delay-diagnostics-report.ts` を同じ波で直す（原稿の行は読むコードと同じ巡で着地させる —— 規則 02 の 3.5）。Markdown のコピー（`RW-6`）も同じまとめを書く。
   - 問 3: `mspdi-xml.ts` が閉じていない XML と根が `Project` でない文書を見つけたとき、`RS-15` でなく `RS-96` を運ぶ。
   - 問 7: `tooltips.ts` の `isDualCursorOn` で説明を止めている所を外し、説明を `DC-3` の 3 行の下に置く。押下の当たりは今のまま行わない。ポインターの形は既定の矢印のまま（今の GRS で済んでいる）。
   - 試験: 本 CR の仕様の直しで赤になる試験が 3 ファイル 6 件ある（どれも前の仕様の文か数を押さえている）。コードと同じ波で直す。
     - `tests/unit/cr-550-dual-cursor-readout.test.ts` の 2 件（`DC-3` と `EZ-6` の「出さないこと」）—— 新しい文（「出すこと」と置き場）を押さえ、説明が出ることを確かめる形に替える
     - `tests/contract/cr-712-the-display-manner-of-every-task-group.contract.test.ts` の 2 件（理由の数 84 → 85・出す 38 → 39、語を持つ行 79 → 80）
     - `tests/contract/t-233-reason-words-tell-the-row.contract.test.ts` の 2 件（`RS-96` の場面と語を読み合わせた記録。語が持ち主の裁定で決まってから付ける）
   - 問 6: `src/adapter/input-command-translator/screen-state-input.ts` の `// Spec:` の注から欠番の `IN-5` を外す。
   - 問 4: 今の GRS のままでよい（試験だけ `SCN-97` に結ぶ）。問 5: 今の GRS のままでよい（試験だけ `SCN-95` に結ぶ）。
2. **基準書の正本（gr-sw-maker）と 07・検査 97** —— 問 1 の a は、`R1b` の 2 か所（漏れの数の 4 つ目と「各要求に検証方法」）を「実装仕様も、テストか検証方法の一覧の行を持てばよい（載せてよいのは作りの決まりを言う行だけ）」に広げ、検査 97 の below-unbuilt に表 T-742 を効かせる。原本を先に直す決まりがあるので、gr-sw-maker に触れる席が行い、07 と `check-trace-gaps.py` を追いつかせる。
3. **統合役** —— BGQA21 の 7 つの答えを `rulings.md` に写す。`SCN-76` の `@manual` を外すかを決める。PR #19（BGQA12 の語、書き出し → エクスポート・取り込み → インポート）が先に入ったので、develop を取り込み、本 CR の新しい文の語も合わせた（`WM-1`・`SCN-38`・`SCN-76`・`SCN-95`・`IMPS-2021`・`VM-16`）。
