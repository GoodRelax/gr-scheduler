# CR-865 —— 新しい版で読めない列がある文書は断り、同じ版で壊れた所がある文書は並べて問う

> 起草の状態: 仕様とコードと試験を当てている（2026-12-06、Projects のスレッド「壊れた・新しい版のファイルの開き方を直す」、枝 `claude/project-thread-wm4qyu`、develop `27f7adc6` の上）。
> 当てる裁定: 持ち主の BGQA23（2026-12-06）の問 1-3 = a、問 2 = a。台帳の `DFC-3931`・`DFC-855`（と同じ逸脱の `DFC-561`）を閉じる。裁定の番号は統合役が振る。
> 面の語: 1 回目の GQA（`goodrelax-qa-cr865-broken-file-words.md`、2026-12-06）で、入口 `IC-170` を **Open Anyway** ／「続けて開く」、一覧の見出し 2 つを「捨てる列」／「捨てるタスク（配下を含む）」と決めた。2 回目（BGQA26、同じ日）で、面の上の 1 文目を「読み込んだファイルに、この版のスキーマに合わない所があります」に、`RS-25` の語を「読み込んだファイルの中身が、この版のスキーマに合いません」に決めた。閉じた GQA は `docs/development-records/owner-qa/closed/goodrelax-qa-b26-broken-file-words.md`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 行は仮説 —— 反証した結果（`27f7adc6`）

| 主張 | 見たもの | 本書での扱い |
|---|---|---|
| 新しい版で読めない列がある文書は、置き換えとドロップでは問わずに開く | `document-file-flow.ts` の `tellNewerFormat` は、合流で候補があるときだけ `U-61` が問い、ほかは開いたあとに `RS-48` を告げる（`DFC-855`・`DFC-3931`） | `FR-360` を「開かずに断る」に替え、読む所（`json-codec.ts`）で `RS-64` として拒む。どの道も同じ読み方を通るので、道ごとの直しは要らない |
| 起動の時の埋め込みの文書も同じ逸脱を持つ | `single-html-shell.ts` は `RS-48` を告げて開く（`DFC-561`） | 読む所で拒むので、起動は既にある `isRefusedAsNewer` の道で `RS-64` を告げる |
| `Agent API` に渡された文書も同じ | `agent-api-members.ts` の `handedDocument` は読めなかった列を運んで開く道へ渡す | 読む所で拒み、呼び手は `formatTooNew` を受ける |
| 版が同じ文書の知らない列と型の合わない値は、文書ごと拒む | `json-codec.ts` の `sortedFaults` は、版が新しくないとき、知らない列も拒む（`RS-25`） | `FR-382` を足す。読む所は、壊れた所だけなら直した読み（`repair`）を拒みに添える |

### 0.2 裁定の鎖（`rulings.md` を「版」「読めなかった列」「変換」「U-61」で引いた）

- `JDG-4335`（β → α を作らない）と変換ツールの仕様の `JCR-7`（古い → 新しい だけ）が、新しい版の文書を古い版へ戻す道を持たないことを決めている。本書の `FR-360` の RATIONALE はこれに立つ。
- BGQA23 の 2 回目の答え（「バージョン違いは変換ツールに案内するんじゃないの？ もし、バグかなんかでファイルが一部壊れているなら a」）と 3 回目の答え（問 1-3 = a、問 2 = a）が、版の違いと壊れたファイルを分けた。

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-008`（見たとおりに応える）—— 新しい `GRS` が書いた中身を、古い `GRS` が黙って捨てて保存することを無くす。
- `CH-2` —— 壊れたファイルを、文書ごと捨てずに、壊れた所だけ捨てて開ける。

### ② レビュー観点のどの条項を当て、何が出たか

- 07 の R1 の「仕様の重複・競合の排除」—— 拒む道と問う道を `FR-360` と `FR-382` に分け、表 T-723 の `IMPS-1316`・`IMPS-1319` はその 2 つを名指すだけにした。`IMPS-1007` の「版によらず文書ごと拒む」に例外が `FR-382` 1 つだけであることを書いた。
- 07 の R2（規則と値の在り処が 1 つ）—— 捨てる連鎖は 表 T-050 の `CD-1` の 1 つだけを使う（`IMPS-2015`）。読む所は壊れたタスクを裸の行にして残し、呼び手が `CD-1` で捨てる（`FR-341` の `IMPS-936` と同じ）。
- 07 の R2 の **OKPN・OMPV**（データ要素の名と値）—— 変えたデータ要素は 表 T-233 の 2 行だけである。`RS-48` は行ごと消し（名も値も残さない）、`RS-64` は場面の欄の文を広げただけで、作法（`NT-1`）・表示の仕方（出す）・語（`display-words.json`）は変えない。語「この文書は新しい形式で書かれており、この版では開けません」は、広げた場面（読めなかった項目があるか、スケジュールデータの群が合わない）のどちらにも偽にならない。`GRS JSON` の鍵と値・スキーマ・保存の形は 1 つも変えない。新しい外の名は、持ち主が GQA で決めた入口 `IC-170`（Open Anyway ／ 続けて開く、ヒント「壊れた所を捨てて、残りを開く」）と、辞書 `differenceReview` の部 4 つ（どれも持ち主が決めた語）と、`RS-25` の語の「形」を「この版のスキーマ」に替えたこと（BGQA26 問 4）だけである。`RS-25` の場面の欄（仕様の説明）は変えていない。`IC-97`（Cancel Import）は今ある語をそのまま使う。状態機械の名（`awaitingBrokenSpotsAnswer`・`leavingOutBrokenSpots`・`brokenSpotsAsked`・`brokenSpotsAccepted`・`leftOutTaskNames`）と単位 `UF-243` は外に出ない名である。
- 07 の R2 の YAGNI —— 読めなかった列の一覧（`unreadColumns`）は、開いた読みには要らなくなったので、読みの型・起動・`Agent API`・開く道から取り除いた。

### ③ 持ち主に問わずに決めたこと（覆してよい）

| # | 決めたこと | 導き | 代償 |
|---|---|---|---|
| 決定 1 | 表 T-233 の `RS-48` の行と語を消す | 使う場面が無くなる。番号は振り直さない | 無い |
| 決定 2 | 新しい版の文書の `documentSettings` の鍵を捨てる・既定値に戻すときも、読めなかった列として断る | `IMPS-1004` の数え方をそのまま使う | 後の版が足した設定の鍵だけでも開けない。最新版へ案内する |
| 決定 3 | 型の合わない値で行を配下ごと捨てるのは `Task` の行だけ。暦・担当・タスクグループ・注記・割当・プロジェクトの値、欠けている鍵、`uid` の読めない `Task` は今までどおり文書ごと拒む（`IMPS-2013`） | 「行と列を名指せるか」（`FR-341` の RATIONALE） | それらが壊れた文書は開けない |
| 決定 4 | ファイルに埋め込まれた起動の文書と `Agent API` に渡された文書の壊れた所は問わずに拒む（`IMPS-2019`） | 起動は問いの面より前に文書を決める。`Agent API` の呼び手は理由と所を受けて直せる | 壊れた `.html` を開くと、起動の時は次の順位へ降りる |
| 決定 5 | 壊れた所の問いは、開き方の問い（`OP-3`）より前に立てる（`IMPS-2017`） | やめる人に開き方を先に選ばせない | 無い |
| 決定 6 | 面を `×` か `Esc` で閉じたら、取り込みをやめたのと同じにする（`IMPS-2016`） | 合流の差分の確認を閉じたときと同じ（`MG-6`） | 無い |
| 決定 7 | 状態機械に 2 つの状態を足す —— 問いを待つ `awaitingBrokenSpotsAnswer` と、続けたあと開く手順の残りを待つ `leavingOutBrokenSpots` | 続けたあと `readingDocumentFile` へ戻すと、入場の `readDocumentFile` がファイルを読み直す | 状態が 2 つ増える |
| 決定 8 | 面の 2 文と見出し 2 つは、表 T-233 の理由の行ではなく、辞書 `differenceReview` の部に置く | `MG-10` の注記と同じ置き場。通知ではないので理由の行にしない | 無い |
| 決定 9 | `document-file-flow.ts` から、読んだ字を文書にする所を `document-intake.ts`（`UF-243`）へ分ける | ファイルの行数の基準線（検査 100）を上げない | 単位が 1 つ増える（220 → 221） |

---

## 1. 範囲 —— 行き先

| 何を | どこ |
|---|---|
| 新しい版で読めない列があれば断る | `spec-ch4-15.md` の `FR-360`・`FR-361`、表 T-660 の `IMPS-1002`・`IMPS-1005`・`IMPS-1007`、RATIONALE |
| 版が同じ文書の壊れた所を問う | `spec-ch4-15.md` に `FR-382` と表 T-660 の `IMPS-2012`〜`IMPS-2019` |
| 読む路の照合 | `spec-ch6-7.md` の 表 T-723 の `IMPS-1316`・`IMPS-1319` |
| 理由 | `notice-reasons.json` の `RS-48` を消し、`RS-64` の場面を広げる。`display-words.json` の `RS-48` を消す |
| 面 | `glossary-tables.json` の 表 T-103 の `U-61` |
| 値の注 | `settings.json` の `S-350` の注 |
| 問いの入口と語 | 表 T-660 の `IMPS-2020`、`icons.json` の `IC-170`（と `IC-97` の注）、`glossary.json`、`display-words.json` の `IC-170` と `differenceReview` の部 4 つ、`fig-icons.svg` の図形 |
| 状態機械 | `state-machines.json` の `fileOperationStateMachine`（状態 2・出来事 2）、画面の値の `flowSurfaceAnswered` の入口 |
| 単位 | `spec-ch5-01.md` の 表 T-075 の `UF-243`、表 T-063 の `UT-6`、`SU-3` の数。`spec-ch4-13.md` の 表 T-109 の行数の文 |

## 2. 新しい識別子

`FR-382`、表 T-660 の `IMPS-2012`〜`IMPS-2019`。2026-12-06 に `27f7adc6` の木で測った最大は `FR-381`・`IMPS-2011`・`CR-864`（`grep -rhoE "\bFR-[0-9]+\b" docs/spec | sort -t- -k2 -n | tail -1` ほか）。開いている PR 2 本（#14・#15）はどれも `docs/spec` と `change-request` を触らない（`gh api repos/GoodRelax/gr-scheduler/pulls/<n>/files`）。
2 回目に足した: 表 T-109 の `IC-170`、表 T-660 の `IMPS-2020`、表 T-075 の `UF-243`。当てる時に測り直した最大は `IC-169`・`IMPS-2019`・`UF-242`（同じ `grep`）。開いている PR 3 本（#14・#15・#16）の枝に `IC-17x` は無い（`git grep` で 0 件）。

## 3. ⛔ 消すものを先に列挙する（旧 → 新）

| 旧 | 新 |
|---|---|
| `FR-360`「読めない版の文書の読めなかった列を並べて問う」 | 「読めない版の文書に読めなかった列があれば開かずに断る」 |
| `IMPS-1005`「続けたとき」 | 「読めなかった列を捨てて開かない」 |
| `RS-48` の行と語 | 無い |
| `JsonDecoding` の `unreadColumns`、`HandedImport` の `unreadColumns`、起動の `newerFormatReasonOf` | 無い |

## 4. グラフ（`impact.py`・`induced.py`）

```
impact.py FR-360   指す先: 表 T-660・T-103・T-233、行 U-61・RS-48。指される所: FR-073（4）、5.3 節
impact.py RS-48    指される所: FR-360・FR-361・表 T-206 の S-350 の注 —— 3 つとも本書で直した
impact.py U-61     指される所 28 —— 合流の規則（FR-022 ほか）と状態機械。面の名と入口は変えない
induced.py FR-360 FR-361 FR-073 RS-64 U-61 T-660
  seeds 6 of 6、edges 14、cycles 1（size 4: FR-073 FR-360 FR-361 RS-64）—— 1 度の編集で書いた
impact.py IC-97    指される所: FR-022・FR-073・T-103 の U-61・T-109 の名簿・状態機械の出来事 2 つ
impact.py IC-170   指される所: FR-073・T-103 の U-61・状態機械の出来事 2 つ
induced.py FR-382 U-61 IC-97 IC-170 T-290 T-075
  seeds 6 of 6、edges 7、cycles 1 —— 1 度の編集で書いた
```

## 5. 数（予測 → 実測）

- 予測: 要求 +1（`FR-382`）、表 ±0、表の行 +7（表 T-660 に +8、表 T-233 から −1）、図 ±0。
- 実測: 要求 +1（`FR-382`。ch5-01 の数 170 → 171、FR 157 → 158）、表 ±0、表の行 +10（表 T-660 に +9 —— `git diff origin/develop -- docs/spec/spec-ch4-15.md | grep -c "^+| IMPS-20"` = 9、表 T-109 に +1 —— `IC-170`、表 T-075 に +1 —— `UF-243`、表 T-233 から −1 —— `RS-48`）、図 ±0（図 F-019 に図形 1 つ、状態機械の図は描き直し待ち）。

## 6. 継ぎ目（コード）と試験

| 継ぎ目 | 直し |
|---|---|
| `src/adapter/document-codec/json-codec.ts` | 版が新しく読めなかった列があれば `RS-64` で拒む。版が同じで壊れた所だけなら、拒みに `repair`（直した読み・知らない列・壊れたタスクの `uid`）を添える |
| `src/framework/single-html-shell/document-file-flow.ts`・`single-html-shell.ts`・`frame-loop.ts`、`src/adapter/agent-api-endpoint/agent-api-members.ts` | `RS-48` と `unreadColumns` を取り除く |
| `src/framework/single-html-shell/document-intake.ts`（新）・`document-file-flow.ts` | 壊れた所を `U-61` で問い、続けたら `CD-1` で捨てて開く手順の残りへ進む。やめる・閉じるなら何もしない |
| `src/use-case/advance-screen-session/file-flow-values.ts`・`advance-screen-session.ts` | 状態 2・出来事 2 の手書きの遷移 |
| `src/adapter/screen-renderer/open-modals.ts`・`screen-renderer.ts`、`src/framework/dom-screen-surface/open-modals-drawing.ts`、`src/framework/single-html-shell/shell-answers-on-entry-release.ts`・`screen-session-queries.ts`・`frame-run.ts`・`export-scene.ts` | 面の 2 択、2 文、見出し 2 つ、捨てるタスクの名 |
| `tests/contract/cr-865-a-newer-or-broken-file-is-refused-or-asked.contract.test.ts` | Gherkin の場面 20 |
| `tests/contract/state-machine-file-flow.contract.test.ts`・`state-machine-unsaved-edits.contract.test.ts`・`cr-767-guard-conditions-entry-exit-and-figures.contract.test.ts`・`cr-712-the-words-and-the-hidden-rows.contract.test.ts` | 新しい状態と出来事の見本と神託を足した（弱めていない） |
| 既存の試験 | 旧い `FR-360`・`IMPS-1005` を写していた試験を新しい文に合わせた |

## 7. 台帳（統合役に頼む文）

- `DFC-3931`・`DFC-855`・`DFC-561`: 「CR-865 で直した —— `FR-360` を開かずに断る形に替え、読む所で `RS-64` として拒むので、置き換え・ドロップ・合流・起動・`Agent API` のどれでも開かない」
- 裁定: BGQA23 問 1-3 = a（新しい版で読めない項目があれば開かずに断り、最新版の入手へ案内する）、問 2 = a（同じ版の壊れた所は面「差分確認ダイアログ」に並べ、続けて開くか取り込みをやめるかを選ばせる）。

- 裁定: CR-865 の面の語の GQA 1 回目（2026-12-06）問 1 = a（入口 `IC-170` は Open Anyway ／ 続けて開く、ヒント「壊れた所を捨てて、残りを開く」 ／ Leave out the broken parts and open the rest）、問 3 = a（見出し 2 つ「捨てる列」／ Columns left out、「捨てるタスク（配下を含む）」／ Tasks left out (with the tasks under them)、無い方は出さない）。問 2 は「shape ではなくスキーマ」と差し戻し。BGQA26（2 回目）問 2 = a（1 文目「読み込んだファイルに、この版のスキーマに合わない所があります」）、問 4 = a（`RS-25` の語を「この版のスキーマ」に）。

## 8. ⚠️ 残り（統合役に頼むこと）

- 統合役に頼む: 状態機械の図 `fig-sm-fileOperationStateMachine.svg` の描き直し（draw.io が要る、検査 27）、`dictionary-table-pairing.txt` の `IC-170`・`IC-97` の基準線（検査 37 —— 表の行と語を一緒に読んだ）、`perf-pending.md` に `CR-865` の行（検査 66 —— `display-words.json` に触れた）、版の bump（検査 85）、`file-size-baseline.txt` の `document-file-flow.ts` を下げる（1319 → 測った行数）。
