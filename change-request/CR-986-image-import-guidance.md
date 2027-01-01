# CR-986 —— 画像からスケジュールを取り込む道の案内・通知・プロンプトを直す

> 状態　仕様・原稿・生成物・場面を直した。コードと試験は、別の Implementer が続ける（5 節）。オーナーへの問いは残っていない。
>
> 根拠　オーナーの裁定 BGQA169「スケジュールの画像の取り込み: 案内の文とプロンプトの直し」（2027-01-01）。問 1〜4 とも a。
>
> 土台　develop `909a2e415`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-9`・`GL-011` —— スケジュールの画像しか持たない作成者が、AI の返事を保存して `GRS` で開くまでの手順を読め、開いたスケジュールは元の画像に近い。

### ② レビュー観点のどの条項を当て、何が出たか

- R1b（異常系の網羅）—— 開けないファイルの通知は、AI が作ったファイルの直し方を言っていなかった。`GRS` は壊れたファイルの作り手を確実には見分けられないので、2 つの場合を 1 つの通知に並べる（`IMPS-2414`）。
- R1b（要求どうしの矛盾）—— 表 T-037 の `NT-9` は次の手段も 1 行に並べるよう求めるが、番号の付いた手順は行を分けて出す（`RS-100` は前から行を分けている）。`NT-9` に番号の付いた手順の場合を足した。
- R1（文の決まり）—— プロンプトの中身の決まりを 1 つのセルに詰めず、積む向き・担当ラベル・基準日・色の合わせ方の 4 行に分けた（`IMPS-2410`〜`IMPS-2413`）。
- NDD（OKPN・OMPV）—— 新しい名前、`GRS JSON` のキー、設定値を足さない。通知を残す仕組みも足さず、表 T-233 の表示の仕方の値を「時間で消す」から「出す」に替える。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— 裁定の文の 1 行目を通知の文（`text`）に、番号の付いた 3 行を次の手段（`nextStep`）に置く。`RS-100` と同じ持ち方である。
- 決定 2 —— 3 つの手順は、広い画面でも 1 行目の下に置く（`NT-9`）。裁定は案内を 4 行と定めた。今の作りでは、画面が十分に広いと、1 行目の右に手順が並ぶ。
- 決定 3 —— 通知が残っている間に作成者が入口をもう一度押したとき、`NT-3` の今の決まりのまま、1 枚に束ねて件数を示す。`RS-65` だけの例外は作らない。
- 決定 4 —— コピーに失敗したときの通知 `RS-15` は変えない。
- 決定 5 —— 手引き（`docs/guides/schedule-to-grs-json/`）は、プロンプトのブロックだけを直す。手引きの使い方の節は裁定の対象ではない。
- 決定 6 —— 前書きと終わりの手順の原稿（`image-to-grs-json-prompt.agent-parts.en.md`）は変えない（2.2 節）。

---

## 1. 決めた事と裁定の原文

オーナーの答えは、問 1「回答:a」、問 2「回答:a」、問 3「回答:a」、問 4「回答:a」である。

1. 問 1 —— プロンプトのボタンを押した後の案内を 4 行にし、OK・Enter・Esc のどれかで消すまで残す。**`JDG-1748` と `JDG-1754` の「時間で消す」を、プロンプトの案内（`RS-65`）だけについて覆す。** `JDG-1754` が挙げたほかの 3 つの通知（`RS-66`・`RS-68`・`RS-69`）は、時間で消えるままである。
2. 問 2 —— `RS-11`（`RS-12`・`RS-13` も同じ文を使う）と `RS-25` の 2 文目だけを替える。1 文目、形式の判定、検証、「差分確認」は変えない。
3. 問 3 —— 上から積む。実績の無い画像では基準日を書かせない。担当を読めたときだけ担当ラベルをオンにさせる。
4. 問 4 —— 「色の合わせ方」の既定を自由にする。

次の表は、BGQA169 の「後」の文と「足す行」の文である。「…」の所は、原稿の前の文のままである。

| 問 | 日本語 | 英語 |
|---|---|---|
| 問 1 | プロンプトをクリップボードにコピーし、スキーマのファイル grs-document.schema.json をダウンロードしました。<br>1. プロンプト、grs-document.schema.json、スケジュールの画像の 3 つを AI に渡してください。プロンプトの冒頭部分は適宜編集してください。<br>2. AI の返事のうち、最初の { から最後の } までの JSON だけを、名前の終わりが .json のファイルに保存してください。<br>3. 保存したファイルをスケジュールキャンバスにドロップしてください。 | GRS copied the prompt to the clipboard and downloaded the schema file grs-document.schema.json.<br>1. Give the AI the prompt, grs-document.schema.json, and the image of the schedule. Edit the opening part of the prompt as needed.<br>2. From the answer of the AI, save only the JSON, from the first { to the last }, as a file whose name ends with .json.<br>3. Drop the saved file onto the schedule. |
| 問 2 通知 1 の 2 文目 | 形式とファイルが壊れていないかを確かめてください。AI の返事を保存したファイルは、最初の { から最後の } までの JSON だけを残し、名前の終わりを .json にしてください | Check the format, and whether the file is intact. If the file holds the answer of an AI, keep only the JSON, from the first { to the last }, and end the file name with .json. |
| 問 2 通知 2 の 2 文目 | GRS で保存したファイルは、保存したときのまま開いてください。AI が作ったファイルは、AI に「grs-document.schema.json に合うように JSON を直して」と頼み、直した JSON を保存して開いてください | If GRS saved the file, open the file as GRS saved the file. If an AI made the file, ask the AI "Correct the JSON to match grs-document.schema.json", then save and open the corrected JSON. |
| 問 3 ① | 重ならない段のうち上から数えて最初の段へ自動で積む（documentSettings.taskPlacementDirection が "topToBottom" のとき。"bottomToTop" なら下から数える）。 | into the first lane where they do not overlap, counted from the top (documentSettings.taskPlacementDirection "topToBottom"; with "bottomToTop", counted from the bottom). |
| 問 3 ① 足す行 | documentSettings.taskPlacementDirection: "topToBottom" にする | documentSettings.taskPlacementDirection: set "topToBottom" |
| 問 3 ② | statusDate に原本の「今日」の線の日か基準日（無ければ書かない）を入れる。ただし、原本に実績が 1 つも無いとき、AI は statusDate を書かず、「今日」の線の日を「合わせきれなかったこと」に書く。statusDate があると、GRS は、予定の開始日を過ぎても実績の無いタスクに遅れの印を付ける。 | statusDate is the day of the original's "today" line or status date (left out if none). When the original has no actual dates at all, the AI leaves statusDate out and reports the day of the "today" line under "Could not match". With a statusDate, GRS puts a delay mark on every task that has passed the planned start without an actual start. |
| 問 3 ③ 足す行 | documentSettings.scheduleCanvasElements.isAssigneeLabelVisible: 担当が読み取れたときだけ true にする | documentSettings.scheduleCanvasElements.isAssigneeLabelVisible: set true only when people are readable |
| 問 4 欄 | 色の合わせ方: ［自由／パレット。書かなければ自由］ | Color mode: [free / palette; if blank, free] |
| 問 4 自由 | 自由: 原本の色を {"type": "custom", …} の形で書く | free: write each color of the original as {"type": "custom", …} |
| 問 4 最も多い色 | documentSettings.themeHue を、原本で最も多く使われているバーの色に最も近い色相の名にする。「色の合わせ方」がパレットのときは、最も多く使われているバーの色を、パレットの色の代わりに {"type": "theme"} にする。「色の合わせ方」が自由のときは、{"type": "theme"} を、原本にバーの色が無いときだけ使う。 | Set documentSettings.themeHue to the hue name closest to the bar color used most in the original. In palette color mode, write {"type": "theme"} instead of a palette color for the bar color used most. In free color mode, write {"type": "theme"} only when the original has no bar colors. The 10 hue names are |
|---|---|---|

---

## 2. 影響（グラフで測った）

### 2.1 仕様の側

`impact.py FR-368 FR-068 FR-392` と、`induced.py FR-068 FR-367 FR-368 FR-392 FR-076 T-670 T-761 T-233 T-037` を打った。

種は 9 つ、種の間の辺は 12、閉路は 1 つ（`FR-068`・`FR-367`・`FR-368`）である。閉路の 3 つは 1 回でまとめて見直し、`FR-368` だけを直した。`FR-068` と `FR-367` の文は、裁定の後も正しい。`FR-068` は塊「開くと合流」に触れるが、形式の判定と開く操作は変えないので、塊は動かない。

| 所 | 変えたこと |
|---|---|
| `FR-368` | 告げる中身を、済ませたことと 3 つの手順にした。通知を `NT-8` で消すまで残すことを足した |
| 表 T-761 | `IMPS-2410`（積む向き）・`IMPS-2411`（担当ラベル）・`IMPS-2412`（基準日）・`IMPS-2413`（色の合わせ方）を足した |
| 表 T-037 の `NT-9` | 番号の付いた手順は、通知が示すものの下に 1 つ 1 行で並べる |
| `FR-076` の実装仕様の表 | `IMPS-2414`（開けないファイルの次の手段）を足した |
| 表 T-233 の `RS-65` | 表示の仕方を「時間で消す」から「出す」にした |
| 8.1 の場面 | `SCN-881`〜`SCN-888` を足した |

数: 前は tables=429・figures=33・rows=4017・uids=253、後も同じである。`rows` は接頭辞が 3 字までの行 ID だけを数えるので、足した `IMPS` の 5 行は `rows` に入らない。`IMPS` の行は 2131 から 2136 に増えた（`tbl-row-id-prefixes.md`）。場面は 8 つ増えた。  
⚠️ 書き始めの予測は rows=4022 で、外れた。数え方の読み違いであり、足した行の数え落としではない。

空いていることを測り直した番号（2027-01-01、develop `909a2e415` と、開いている PR 306・311・314・358・366 と 368〜378 の先頭）: `IMPS-2410`〜`IMPS-2414` と `SCN-881`〜`SCN-888` は、どの枝にも無い。使われている最大は、`IMPS-2402`（PR 374）と `SCN-880`（PR 376）である。

### 2.2 3 つの道（画面のボタン・GoodRelax Scheduler Command Line Interface・GoodRelax Scheduler Relay）

3 つの道は同じ原稿を使う（`IMPS-2185`・`IMPS-2186`）ので、直した文は 3 つとも変わる。前書きと終わりの手順と食い違わないことを、読んで確かめた。

| 前書きと終わりの手順の文 | 直した原稿と合うか |
|---|---|
| 既定を名乗る空欄は、既定のままにする | 合う。「色の合わせ方」は既定を名乗り、既定は自由になる |
| 出力の 3 だけを変える | 合う。「合わせきれなかったこと」は出力の 2 なので、3 つの道で「今日」の線の日を人に告げる |
| GoodRelax Scheduler Command Line Interface は、`schemaViolation` と `documentInvalid` が 0 になるまで直させる | 合う。足す 2 つのキーは、土台の文書が既に持つキーである |
| GoodRelax Scheduler Relay は、ページが「合流」か「重ね」を選ばせることがある | 合う。ただし、開いている文書に足すときは、開いている文書の表示の設定が残るので、積む向きと担当ラベルの設定は効かない。`documentSettings.themeHue` と同じ扱いである |

### 2.3 手で流す場面

`SCN-173`（AI のアプリが見本の画像から返した `GRS JSON` を確かめる、`@manual`）は、プロンプトの原稿を変えた後の最初のバージョンを出す前に、見本の組のすべてで流し直す決まりである。本書は原稿を変えたので、流し直しが要る。BGQA169 の 3 回の試しは見本の組を使っていないので、`SCN-173` の代わりにならない。

---

## 3. 直したファイル

| ファイル | 種類 |
|---|---|
| `docs/spec/spec-ch4-15.md`・`docs/spec/spec-ch4-16.md`・`docs/spec/08-10-test.md` | 仕様 |
| `docs/spec/_source/display-words.json`・`notification-reasons.json`・`image-to-grs-json-prompt.ja.md`・`image-to-grs-json-prompt.en.md` | 原稿 |
| `docs/guides/schedule-to-grs-json/prompt-ja.md`・`prompt-en.md` | 手で写す分（プロンプトのブロックだけ） |
| `docs/spec/_assets/tbl-notification-reasons.md`・`tbl-row-id-prefixes.md` | 生成物 |
| `src/adapter/screen-renderer/display-words.json`・`src/use-case/advance-screen-session/notification-values.ts`・`src/use-case/import-schedule-from-image/image-to-grs-json-prompt.json` | 生成物 |

「後」の文は、票・原稿・手引き・`src` の生成物を機械で突き合わせ、1 字も違わないことを確かめた（92 か所のうち 92 か所。前の文が残っていないことも数に含む）。

---

## 4. 検査

⚠️ クラウドの席で流した。`draw.py` が無いので、`npm run gen` は図を描く段で止まる。図の段のほかの生成器は 1 つずつ流し、`npm run gen:check` は緑である。

`check.sh` の赤は、直す前が 58、直した後が 37・58・85・97 である。

| 検査 | 訳 | 閉じる席 |
|---|---|---|
| 58 | クラウドではブラウザーが起動せず、直す前も赤い | Integrator（手元の PC） |
| 37 | `NT-9` の行が動いたので、辞書の語と読み合わせた印が古い。`NT-9` の足した文は行の置き方だけを言うので、辞書の語は今のまま合う | Integrator（`dictionary-table-pairing.txt` の `T-037 NT-9` を書き直す） |
| 85 | 生成物の変更で、`grsApp` と `grSchedulerRelay` の版が古くなった | Integrator（組み直すとき） |
| 97 | `IMPS-2410`〜`IMPS-2414` を名乗るコードと試験がまだ無い（387 → 392） | Implementer（5.1 節） |

---

## 5. Implementer への引継ぎ

下書きのパッチは、プロジェクトの共有フォルダの `cr986-draft.patch`（土台は `909a2e415`）である。仕様・原稿・生成物の分は本書で直したので、**下書きから使うのは `tests/` の 9 ファイルだけである。** 下書きの `change-request/`・`docs/`・`src/` の分は使わない。

### 5.1 コード

- `RS-65` を残す動きは、生成物の `'RS-65': 'show'` だけで働く。通知の遷移は変えない。
- **下書きに無い直し** —— `src/framework/dom-screen-surface/notifications-drawing.ts` の `notificationElement` と `shared-styles-drawing.ts` の `notification`・`notificationNextStep`。通知の箱は `flex-wrap:wrap` なので、画面が十分に広いと、次の手段が 1 行目の右に並ぶ。`NT-9` の足した文のとおり、次の手段が番号の付いた手順のとき（改行を持つとき）は、次の手段を 1 行目の下に置く。広い画面（幅 2560 など）と狭い画面の両方で、4 行になることと OK を押せることを確かめる。
- `src/framework/single-html-shell/action-carry-out.ts` の `copyImageToJsonPrompt` は変えなくてよい。コピーに失敗すると、今も `RS-15` だけが出る。

- `// Spec:` の注に足した行を名乗らせ、検査 97 を 387 に戻す。`IMPS-2410`〜`IMPS-2413` は `src/use-case/import-schedule-from-image/import-schedule-from-image.ts` の 13 行目（`IMPS-2190`・`IMPS-2191` と同じ所）、`IMPS-2414` は、開く操作を断る理由を選ぶ `src/use-case/advance-screen-session/outcome-notification-reasons.ts` が候補である。

### 5.2 試験

- 下書きの試験を、番号だけを付け直して本書の仕様に当てると、下書きが直した 6 つの `tests/contract/` のファイルは全部通った。`tests/system/` の 3 つは流していない。

- 下書きの試験の注の場面の番号を付け直す: `SCN-833`〜`SCN-840` は、順に `SCN-881`〜`SCN-888` になる（48 を足す）。
- 下書きの試験の注の仕様の行を付け直す: `IMPS-1130` は `IMPS-2414`、`IMPS-1081` は、`SCN-887` では `IMPS-2410`・`IMPS-2411`・`IMPS-2412`、`SCN-888` では `IMPS-2413` になる。
- `FR-368` の文を写して引く 2 つの試験（`tests/system/cr-562-…`・`cr-827-…`）は、本書の `FR-368` の文に合わせる。下書きの文とは違う。
- **下書きが直していない試験** —— `tests/contract/cr-712-the-words-and-the-hidden-rows.contract.test.ts` の 65 行目は、`RS-11` の前の 2 文目を持つ。
- `SCN-887` と `SCN-888` の試験は、下書きでは英語の文だけを詳しく見る。場面は日本語と英語の両方を求めるので、日本語の文も見る。
- `NT-9` の足した文の試験を 1 つ足す。

### 5.3 本書の段で赤い試験（直す相手）

単体試験の全体（`npx vitest run`）は、11 件が赤で 89807 件が緑である。赤は次の 5 つのファイルに収まり、どれも裁定で変わった文か消え方を前のまま求める試験である。型検査は緑である。

| 試験 | 赤の数 | 下書きの試験を当てた後 |
|---|---|---|
| `tests/contract/cr-712-nt-2-a-timed-notice-leaves-by-itself.contract.test.ts` | 2 | 緑 |
| `tests/contract/cr-712-the-display-manner-of-every-task-group.contract.test.ts` | 2 | 緑 |
| `tests/contract/cr-767-wave-3-generated-judgments.contract.test.ts` | 1 | 緑 |
| `tests/contract/t-233-reason-words-tell-the-row.contract.test.ts` | 5 | 緑 |
| `tests/contract/cr-712-the-words-and-the-hidden-rows.contract.test.ts` | 1 | `RS-11` が赤のまま（5.2 節） |

`tests/system/cr-712-a-timed-notice-leaves-by-itself.test.ts` は `RS-65` を時間で消える通知の例に使うので、赤になるはずである（読んだだけで、流していない）。下書きは例を `RS-68` に替えている。

### 5.4 開いている PR とぶつかる行（2027-01-01 に `git merge-tree` で測った）

| PR | ぶつかるファイル | 扱い |
|---|---|---|
| 374（CR-985）・375（CR-979）・378（CR-984） | `docs/spec/_assets/tbl-row-id-prefixes.md` の `IMPS` の 1 行（行の数） | 生成物である。どちらかを採ってから `npm run gen` で作り直す |
| 376（CR-982）・377（CR-980） | 無い | — |

- `display-words.json`（原稿と `src` の写し）は、ぶつからない。本書が直すのは `RS-11`（3150〜3151 行）・`RS-25`（3364〜3365 行）・`RS-65`（3910〜3915 行）である。PR 375 は 1506〜1529 行と 4886 行から後ろ、PR 377 と PR 374 は 1139〜1144 行・3224 行の後・7368 行から後ろを直す。
- `image-to-grs-json-prompt.json` は PR 378 も作り直す（中にスキーマを持つ）。自動で混ざるが、混ざった後に `npm run gen` で作り直す。

### 5.5 統合の段の仕事（Integrator）

- 検査 71 の試験の一覧（`docs/development-records/test-inventory.md`）を `npm run gen:tests` で作り直す。
- 検査 85 のとおり、`dist`・`dist-relay`・`plugins/gr-scheduler` を組み直し、版を上げる。3 つの道のうち GoodRelax Scheduler Command Line Interface と GoodRelax Scheduler Relay は、配布物に原稿を持つので、組み直すまで前の指示を返す。

---

## 6. 台帳に書く文（Integrator が写す）

### 裁定の台帳（`rulings.md`）

| ID | 原文 | 決めた事 | 着地先 | 状態 |
|---|---|---|---|---|
| 採番待ち 1 | **「a」**（2027-01-01。GQA BGQA169 の問 1「プロンプトのボタンを押した後の案内を、どう変えるか」） | ⭐ a —— 案内を 4 行にし、OK・Enter・Esc のどれかで消すまで残す。`JDG-1748`・`JDG-1754` を、`RS-65` だけについて覆す | `FR-368`・`NT-9`・表 T-233 の `RS-65`・`SCN-881`〜`SCN-883` | 一部適用（仕様は `CR-986`。コードと試験が残る） |
| 採番待ち 2 | **「a」**（2027-01-01。同じ GQA の問 2「AI の返事が開けないとき、どんな文を出すか」） | ⭐ a —— 2 つの通知の 2 文目に、`GRS` のファイルの場合と AI のファイルの場合を並べる | `IMPS-2414`・辞書の `RS-11` と `RS-25`・`SCN-884`〜`SCN-886` | 一部適用（同上） |
| 採番待ち 3 | **「a」**（2027-01-01。同じ GQA の問 3「プロンプトの 3 か所を直すか」） | ⭐ a —— 上から積む設定を書かせ、実績の無い画像では基準日を書かせず、担当を読めたときだけ担当ラベルをオンにさせる | `IMPS-2410`〜`IMPS-2412`・プロンプトの原稿・`SCN-887` | 一部適用（同上） |
| 採番待ち 4 | **「a」**（2027-01-01。同じ GQA の問 4「「色の合わせ方」の初めの値を、パレットと自由のどちらにするか」） | ⭐ a —— 自由にする | `IMPS-2413`・プロンプトの原稿・`SCN-888` | 一部適用（同上） |

状態を直す行:

- `JDG-1748`・`JDG-1754` —— 「覆された（一部。採番待ち 1、2027-01-01）—— プロンプトの案内 `RS-65` は、時間で消さず、OK・Enter・Esc で消すまで残す。ほかの通知の消え方は保たれる。」を足す。
- `JDG-509` —— 「2027-01-01 の採番待ち 1 で、`RS-65` を OK を押すまで残す形に戻った。文は BGQA169 の問 1 の文に替わった。」を足す。

### 変更履歴（`changelog.md`）

| 版 | 日付 | 変更 |
|---|---|---|
| 当てる時刻 | 2027-01-01 | ⭐ **画像からスケジュールを取り込む道の案内・通知・プロンプトを直した（`CR-986`、BGQA169）** —— プロンプトをコピーした通知（`RS-65`）は、AI の返事を開くまでの手順を 4 行で示し、作成者が消すまで残る（`FR-368`・`NT-9`）。開けないファイルの通知は、AI が作ったファイルの直し方も示す（`IMPS-2414`）。プロンプトは、上から積む設定・担当ラベル・基準日を書く条件・原本の色を AI に伝える（`IMPS-2410`〜`IMPS-2413`）。`SCN-881`〜`SCN-888` を足した。 |
