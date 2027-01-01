# CR-985 —— 検索ウィンドウも、診断結果と進捗ステータスを別の列で示す

> 状態　仕様は閉じた（BGQA168 の 2 回目の答え、2027-01-01）。残る問いは無い。`CR-980` のコードは、この枝に入っている。本 CR のコードは別の席が直す。画面の言葉・保存の形・`Agent API` の原稿（5 節）は、コードと同じ PR に入れる。
>
> 根拠　持ち主の答え（2027-01-01、BGQA166 の問 4）: 「β版に間に合えばb  間に合わなければ、一旦a  あとでb.」。b は「検索ウィンドウも 2 列に分ける」である。BGQA168 の答え（2027-01-01）: 問 1「過去のことは気にせず、技術負債の無い、きれいな形で提案しろ。」、問 2「検索側も遅延診断と同じ構成にすべき。GRS JSONスキーマのキーや定義も同じにできるだろ？ タスク検索のときは、遅延診断結果は最後にやった遅延診断の結果ってことにすればよくない？」。2 回目の答え（2027-01-01）: 問 1-2「a  ※ただし、用語集と合っていることを念確しろ。」、問 2-2「a」、問 2-3「a」。裁定の番号は統合役が付ける。
>
> 土台　PR 377 の枝の `a4bbd2c40`（`CR-980` の仕様とコード）。2027-01-01 に merge で取り込んだ。
>
> 絵　`studies/91-cr985-search-window-columns/` の `CR-985-columns-ja.png` と `CR-985-columns-en.png`。同じフォルダの台本が、`dist/index.html` の検索ウィンドウの行を書き換えて撮った。製品のコードの絵ではない。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-009` —— 閲覧者は、検索ウィンドウの表だけで、ボトルネックが進行中か中断中かを読める。
- `GL-006` —— 作成者は、2 つの窓の同じ見出しの列に、同じ値を読める。

### ② レビュー観点のどの条項を当て、何が出たか

- NDD の OKPN（1 つの名前に 1 種類の値）—— 保存の列の名 `progressStatus` は、検索ウィンドウでだけ、進捗ステータスのほかに遅れと診断の状態も持っていた。2 列に分けると、`progressStatus` はどの窓でも 5 つの進捗ステータスだけを持つ。
- NDD の OMPV（1 つの値に 1 つの意味）—— 保存の値 `delay` は、列 `progressStatus` の中で「進捗の 1 つ」と「遅れの印」の 2 つの意味を載せていた。直した後の `delay` は、列 `diagnosisStatus` の「遅れ」だけを表す。空の診断結果は「最後の遅延診断で、どの診断結果にも当たらない」を表す。診断していないことは、知らせの行（`SV-21`）が言う。
- R1b（食い違い）—— `TL-8`（タスクの説明の状態の語）は `SQ-5` の判定順を借りていた。`SQ-5` が進捗だけになると `TL-8` の語が変わってしまうので、`TL-8` に判定の順を直に書いた。タスクの説明に出る語は変わらない。
- R1a（要求の完全さ）—— 左に固定する列が窓より広いときの決まりが、検索ウィンドウには無かった（決定 5）。
- R4（同じ物の写しを持たない）—— 2 つの列の値は、スキーマの説明の文、命令のスキーマ、`Agent API` の 3 つの型に別々に書いてあった。スキーマの定義 `DiagnosisStatus` と `ProgressStatus` の 2 つにまとめた（決定 8）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— 診断結果の列（`SQ-15`）は、遅延診断レポートの `DT-1` と同じ 7 つの値を出す。今の検索ウィンドウは `Task Group Lanes` に描いた印に従うので、疑義・記載漏れ・遅延確定を出さず、予定の開始が基準日より後のタスクの診断も出さない。描いた印に合わせたままだと、2 つの窓の同じ見出しの列に違う値が出て、持ち主が b を選んだ訳に合わない。
- 決定 2 —— 診断結果の列は、最後に行った遅延診断の結果だけを出す（`IMPS-2401`）。まだ診断していない間は、遅れも出さずに空にする。診断の前だけ今の遅れを出すと、診断の後の「遅れ」（診断した時の遅れ）と意味が変わる。
- 決定 3 —— 遅れは診断結果の列だけに出す。進捗ステータスの列は 5 つの進捗ステータスだけを出す。
- 決定 4 —— 列の順は、表示・診断結果・進捗ステータス・予実期間比・タスク種別・タスク。レポートの左の 6 列と同じである。
- 決定 5 —— 左の 6 列を固定する。残りの幅が担当名の列の既定の幅（`S-467`、190px）より狭い間は、表示の列だけを固定する（決定 13）。コメントボックスの表は変えない。
- 決定 6 —— 診断結果の列の幅は、設定値を持たせず、7 つの値の語で測る。窓を開いたまま診断を始めても、語が切れない。
- 決定 7 —— 切れた文字の全文を、レポートと同じツールチップで出す（`SV-19`）。コメントボックスの表にも当てる。
- 決定 8 —— 列の名（`diagnosisStatus`・`progressStatus`）、値、並べ替えの順を、スキーマの `$defs` の `DiagnosisStatus`（7 つ）と `ProgressStatus`（5 つ）の 1 か所に置く。値の並びが昇順の並べ替えの順である。列のフィルターの `hiddenValues` は、列の名で 2 つの定義を参照する（`IMPS-2400`）。
- 決定 10 —— 前の形のフィルターを移す仕組みを持たない。`2.0.0` は公開前なので、定義に無い値を持つ見え方は、`OP-6` の今の決まりで既定値に戻り、文書は開く。新しい例外は要らない。
- 決定 11 —— 変換のページは、`1.x` の検索ウィンドウの `progressStatus` のフィルターを外す（`IMPS-2291`）。並べ替え・ほかの列のフィルター・チェックは残す。
- 決定 12 —— 結果が古いかは、診断が読む値（`scheduleData` と `delayDiagnosisSettings`）が診断した時と違うかで判じる（`IMPS-2402`）。フィルターを掛けただけで「古い」と言わない。「元に戻す」で値が戻れば、古くない。`scheduleData` のうち描き方だけを決める値（タスクグループの `showMode`・`style`・`minHeightPx`、`Task` の `grs.style` と 2 つのスロープ、ハイライトボックス、コメントボックス）の違いでも「古い」と言わない（PR 389 の確かめの 1）。検索ウィンドウでタスクの名前を押すと `showMode` が書かれ、日程を変えていない人に「変わりました」と出たからである。
- 決定 13 —— 狭い窓の横の固定を、検索ウィンドウのタスクの表・診断結果の表・修正案の表・修正の記録の表で 1 つの決まり（`SV-20`）にまとめた。残りの幅が境より狭い間も、チェックボックスの列（`SQ-10`・`DT-8`・`FM-1`）だけは左に残す。`CR-980` の決まりでは、修正案の表は開いたときの幅（960px）で固定が全部外れ、右へ送ると「修正」のチェックが見えなくなる（PR 377 の実装者の報告）。修正の記録の表はチェックボックスの列を持たないので、前のとおり全部を送る。
- 決定 9 —— AI の答えも同じキーと値にする。`readSearchRows` の行は `diagnosisStatus` を持ち、診断と進捗を混ぜていた `progressStatusMark` をやめる。`readDelayDiagnosis` の `diagnosisMarks`（`diagnosisMark`、4 つの値）を `diagnosisStatuses`（`diagnosisStatus`、7 つの値）に替える。`JDG-4398` で決めた名を替えることを、持ち主が BGQA168 の問 2-3 で認めた。
- 決定 14 —— 診断の表示を終えても（`IC-40`）、診断結果を残す。別の文書を開くと捨てる。ファイルには保存しない（`IMPS-2401`）。
- 決定 15 —— 診断結果の列にフィルターか並べ替えを掛けて保存した文書は、開くときに 1 回診断する（`OP-18`）。診断しないと、フィルターが全部の行を隠す。診断の印とレポートの窓は出さない。
- 決定 16 —— スケジュールキャンバスのマークは、1 つのタスクに 1 つの絵のままにする（持ち主の答え）。タスクの説明の括弧の語（`TL-8`）は、マークの説明なので、マークと同じ 1 つの語のままにする（`JDG-2704`）。

### 扱わないこと

- 遅延診断レポートの窓。`CR-980` が持つ。例外は、狭い窓の横の固定（決定 13）だけである。
- 用語集の `searchWindowStatusColumn` の名。外に出ない名であり、持ち主が `BGQA9` で見出しを決めた項目なので、`CR-980` の改名とそろえるかは別に決める。
- 担当リストの窓。状態の列の意味が違う。

---

## 1. 対応

| 何を | 変えた所 |
| --- | --- |
| 2 列に分ける | 表 T-331 の `SQ-15`（新しい行）・`SQ-5`、`IMPS-622`、表 T-774 の前書き |
| 固定・並べ替え・幅・全文 | `SV-6`・`SV-8`・`SV-18`・`SV-19`（新しい行） |
| 狭い窓の横の固定 | `SV-20`（新しい行）。`SV-6`・`RW-10`・`IMPS-691` は `SV-20` を指す |
| 1 つの定義 | `IMPS-2400`（新しい行）。スキーマと `Agent API` の原稿は 5 節 |
| 最後の遅延診断の結果 | `IMPS-2401`・`IMPS-2402`（新しい行）、`SQ-15`、`SV-21`（新しい行）、`OP-18`、`delayDiagnosisEnded` の説明、`UF-233` |
| 変換のページ | `IMPS-2291`。変換の仕様の `JCR-39` は 5 節の原稿に入れた |
| タスクの説明の語を変えない | `TL-8`・`IMPS-622` |

ほかに直した所: `_source/published-entries.json` の説明 3 つ、`_source/settings.json` の `S-470` の説明、`_source/glossary.json` の `searchWindowDiagnosisColumn`（新しい項目）と `searchWindowStatusColumn` の定義、`08-10-test.md` の `SCN-820`〜`SCN-843` と、列の数か古い列の名を書いていた `SCN-121`・`SCN-72` と、固定の決まりが変わる `SCN-781`。

### 1.1 測った数（2027-01-01、develop の `dist/index.html`、Chromium、書体は IPAGothic、字の段は 9px）

| 言語 | 診断結果 | 進捗ステータス（今） | 進捗ステータス（直した後） | 左の固定の和（今、5 列） | 左の固定の和（直した後、6 列） |
| --- | --- | --- | --- | --- | --- |
| ja | 107 | 107 | 98 | 535 | 633 |
| en | 116 | 134 | 134 | 629 | 745 |

幅 1280px の画面の既定の窓は 640px なので、直した後は、既定の窓で固定を外す。Windows の書体では測っていない。

### 1.2 数の見込み

要求 0、表 0、図 0、表の行 7（`SQ-15`・`SV-19`・`SV-20`・`SV-21`・`IMPS-2400`・`IMPS-2401`・`IMPS-2402`。検査の `rows` は `IMPS` の行を数えないので 4 増える）、場面 24。命令 0。`Agent API` の道具 0。この PR は `src/` を変えない。

### 1.3 新しい ID が空いていること（2027-01-01、`d02da3a6b`、開いている PR 362・366・372・373）

- `SQ-15`・`SV-19`〜`SV-21` —— 今の最大は `SQ-14`・`SV-18`。
- `IMPS-2400`〜`IMPS-2402` —— 今の最大は `IMPS-2374`。PR 366 は `IMPS-2383` まで、PR 372 と PR 378（`CR-984`）は `IMPS-2390`〜`IMPS-2392` を使う。始めに `IMPS-2390`〜`IMPS-2392` と書いた 3 行を、`IMPS-2400`〜`IMPS-2402` に付け直した。
- `SCN-820`〜`SCN-843` —— 統括の席が `SCN-820` からと指定した。PR 372 は `SCN-819` まで、ほかの開いている PR（366・369・370・371・373・375）は `SCN-766` まで使う。PR 377 は 368 と同じ `SCN-800` まで使う。

## 2. 影響（`impact.py`・`induced.py`、2027-01-01）

- `impact.py` —— `SQ-5` は要求 3 件・11 箇所、`SV-6` は 4 件・6 箇所、`SV-8` は 4 件・20 箇所。
- `induced.py`（20 対象）—— 閉路は 1 つ、13 対象（`DT-1`・`DT-11`・`FR-133`・`FR-134`・`FR-151`・`RW-10`・`RW-21`・`SQ-10`・`SQ-5`・`SV-17`・`SV-18`・`SV-6`・`SV-8`）。同じ回で書いた。
- GRS JSON —— スキーマの定義の名 `DiagnosisStatus`・`ProgressStatus` が増える。`searchWindow` の列の名が受け取る値に、レポートが前から使う `diagnosisStatus` を足す。

### 2.1 保存済みのファイル

| ファイル | 扱い |
| --- | --- |
| α 版、先行 β 版、`1.x`（公開中の `docs/grs-beta.html` は `1.1.0` を書く） | 変換のページが、検索ウィンドウの `progressStatus` の列のフィルターを外す |
| `2.0.0`（main に出していない develop の版） | 特別に扱わない。`progressStatus` のフィルターが遅れか診断の値を持つと、`OP-6` により表の見え方が既定値に戻る。文書は開く |

### 2.2 Agent API・MCP・GRS Relay

- `readSearchRows` —— 行の `progressStatusMark` が無くなり、`diagnosisStatus` が入る。答えに `lastDiagnosisState`（`notDiagnosed`・`current`・`outdated`）が増える。フィルターと並べ替えも最後の遅延診断の結果で判じるので、画面と AI の答えが同じ行になる（前からの食い違い F-14 も無くなる）。
- `readDelayDiagnosis` —— `diagnosisMarks` が `diagnosisStatuses` に替わる。`applyFixProposals` の答えも同じ型を使う。毎回今のスケジュールを診断し、人の画面を替えないことは変わらない。
- `readTasks` —— 値は変わらない。型の名 `ReadTaskProgressStatus` を `ProgressStatus` に替える。
- `editTableWindow` —— 検索の表で `diagnosisStatus` を受け付け、2 つの列の値を定義で確かめる。
- GRS Relay・GoodRelax Scheduler Command Line Interface —— 同じ答えを通すだけで、道具も引数も増えない。コードの PR の後に組み直す。

### 2.2a 診断と進捗を 1 つの欄に混ぜている所（全部を見た結果）

| 所 | 混ぜているか | 決めた形 |
| --- | --- | --- |
| 検索ウィンドウの列 `SQ-5` | 混ぜていた | 2 列に分けた |
| GRS JSON の `searchWindow` の `progressStatus` の値 | 混ぜていた | 2 つの列に分け、定義を 1 つにする |
| `readSearchRows` の `progressStatusMark` | 混ぜていた | やめて、`diagnosisStatus` を入れる |
| `readDelayDiagnosis` の `diagnosisMarks` | 混ぜていないが、診断結果を 4 つの別の値で言う | `diagnosisStatuses` に替え、7 つの値にそろえる |
| 遅延診断レポートの窓・コピー・エクスポート・`readTableRows` | `CR-980` で分けてある | 変えない。引数の説明の「status column」だけを直す |
| `readDelayDiagnosis` の `delays`、`readTasks`、`setTaskProgressStatus` | 混ぜていない（進捗の値だけ） | 値の定義を `ProgressStatus` に寄せる |
| GRS Relay・CLI | 自分の欄を持たない | 変えない |
| スケジュールキャンバスのマーク | 1 つの絵に重ねている | 残す（持ち主の答え） |
| タスクの説明の括弧の語（`TL-8`） | マークと同じ 1 語 | 残す（決定 16） |
| 担当リストの状態の列 | 別の意味の列 | 対象にしない |

### 2.3 この PR で赤のままになる検査（コードの PR で緑に戻る）

土台の赤は 5-10・27・58・97 である（土台の枝で走らせて確かめた）。この PR の後も同じ 4 つだけが赤で、増えた中身は次の 2 つである。

- 検査 27 の `words` —— 辞書に `SQ-15` の語が無い。辞書の原稿は `src/` の生成物になるので、コードと同じ PR に入れる（規則 02 の 3.5）。
- 検査 97 の `below-unbuilt` —— 401 から 408 に増える。足した行にコードが無い。基準線は上げない。

## 3. 名の対応（NDD）

| 所 | 今 | 直した後 | 根拠 |
| --- | --- | --- | --- |
| 検索ウィンドウの列 `SQ-15` | （無い） | 診断結果 / Diagnosis | 持ち主が `CR-980` で承認した `DT-1` の見出しと同じ語 |
| 検索ウィンドウの列 `SQ-5` | 進捗ステータス / Progress Status | 変えない | `DT-11` と同じ語 |
| 保存の列の名（`searchWindow`） | `progressStatus` | `diagnosisStatus` と `progressStatus` | レポートの窓と同じ名 |
| スキーマの定義 | （無い。説明の文が値を並べていた） | `DiagnosisStatus`・`ProgressStatus` | `Agent API` の型と同じ名 |
| `readSearchRows` の行 | `progressStatusMark` | `diagnosisStatus` | 保存の列の名と同じ |
| `readSearchRows` の答え | （無い） | `lastDiagnosisState` | 新しい名。BGQA168 の問 2-3 の a |
| `readDelayDiagnosis` の答え | `diagnosisMarks` の `diagnosisMark` | `diagnosisStatuses` の `diagnosisStatus` | 保存の列の名と同じ。BGQA168 の問 2-3 の a |
| 画面の言葉 `searchWindow` | （無い） | `notDiagnosed`・`diagnosisOutdated` | 新しい文。BGQA168 の問 2-2 の a |
| 用語集の中の名 | （無い） | `searchWindowDiagnosisColumn` | 外に出ない名 |

### 3.1 用語集との照合（2027-01-01、BGQA168 の問 1-2 の条件）

本 CR の原稿を当てた写しの木で、`_source/glossary.json` の行と 1 つずつ並べた。値の 12 語と見出しの 4 語は、台本で字を比べた。

照合した項目 39、違い 24（直した 21、残した 3）。作った席が見つけた違いは 12、Codex が同じ照合を独立に行って足した違いは 12 である。Codex の 13 件の判定は、本節の終わりの表にある。下の表の「一致」と「直した」は、作った席の 1 回目の照合の結果である。

**名（7）**

| 名 | 用語集の行（`key`） | 結果 |
| --- | --- | --- |
| スキーマの定義 `DiagnosisStatus` | `diagnosisStatusValue` | 行が無かった。足した |
| スキーマの定義 `ProgressStatus` | `progressStatusValue` | 行が無かった。足した |
| 列の名と行のキー `diagnosisStatus` | `diagnosisStatus` | 一致 |
| 列の名と行のキー `progressStatus` | `progressStatus`（進捗ステータス / Progress Status） | 一致 |
| `diagnosisStatuses` | `diagnosisStatuses` | 一致 |
| 型の名 `TaskDiagnosisStatus` | `taskDiagnosisStatus` | 一致 |
| `lastDiagnosisState` | `lastDiagnosisState` | 説明の英語の「delay diagnosis」を、用語集の「Delay Diagnosis」に直した |

**値（12）**。スキーマの値・`Agent API` の型の値・用語集の `key` は、12 語とも同じ字である。

| 値 | 画面の言葉（日 / 英） | 用語集の言葉（日 / 英） | 結果 |
| --- | --- | --- | --- |
| `unreliable` | 信用できない・要修正 / Unreliable, fix needed | 信用できない・要修正 / Unreliable, fix needed | 一致 |
| `suspicion` | 疑義 / Suspicion | 疑義 / Suspicion | 一致 |
| `omission` | 記載漏れ / Omission | 記載漏れ / Omission | 一致 |
| `bottleneck` | ボトルネック / Bottleneck | ボトルネック / Bottleneck | 一致 |
| `bottleneckPath` | ボトルネック経路 / Bottleneck path | ボトルネック経路 / Bottleneck path | 一致 |
| `delay` | 遅れ / Delayed | 遅れ / Delayed | 一致 |
| `finishedDelayContribution` | 遅延確定 / Confirmed delay | 完了済みの遅延寄与 / Finished Delay Contribution | ⚠️ 違う。直さずに残した（下の文） |
| `notStarted` | 未着手 / Not started | 未着手 / Not started | 一致 |
| `inProgress` | 進行中 / In progress | 進行中 / In progress | 一致 |
| `finished` | 完了 / Finished | 完了 / Finished | 一致 |
| `suspendedWithResumeDate` | 中断・再開予定あり / Suspended, resume date set | 中断・再開予定あり / Suspended, resume date set | 画面の言葉は一致。`AV-52` の説明「再開の予定日のある中断」を、用語集の言葉に直した |
| `suspendedWithoutResumeDate` | 中断・再開日未定 / Suspended, no resume date | 中断・再開日未定 / Suspended, no resume date | 画面の言葉は一致。`AV-52` の説明「再開の予定日の無い中断」を、用語集の言葉に直した |

⚠️ `finishedDelayContribution` は、両方とも持ち主が決めた言葉である。「完了済みの遅延寄与」は遅れの量の名（`JDG-3473`・`JDG-3474`）、「遅延確定」は量を持つタスクの診断結果の言葉（`CR-980` の裁定）で、用語集の説明が 2 つを結んでいる。1 つのキーが 2 つの言葉を持つので、持ち主に知らせる。

**列の見出し（4）**

| 所 | 画面の言葉 | 用語集の行（`key`） | 結果 |
| --- | --- | --- | --- |
| `SQ-15` | 診断結果 / Diagnosis | `searchWindowDiagnosisColumn` | 一致 |
| `DT-1` | 診断結果 / Diagnosis | `delayDiagnosisReportWindowDiagnosisColumn` | 一致 |
| `SQ-5` | 進捗ステータス / Progress Status | `searchWindowStatusColumn` | 一致 |
| `DT-11` | 進捗ステータス / Progress Status | `delayDiagnosisReportWindowProgressStatusColumn` | 一致 |

**`lastDiagnosisState` の値（3）**

| 値 | 用語集 | 結果 |
| --- | --- | --- |
| `notDiagnosed`・`current`・`outdated` | `lastDiagnosisState` の説明が 3 つとも持つ | 3 つとも一致 |

**画面の文（2）**

| 文 | 使う用語 | 結果 |
| --- | --- | --- |
| 遅延診断の結果が無いので、診断結果は空です / Diagnosis is empty because GRS holds no Delay Diagnosis result | 遅延診断 / Delay Diagnosis、診断結果 / Diagnosis | 一致。BGQA170 の問 2 の a の「後」の文（下の ③） |
| 最後の遅延診断の後に、スケジュールか遅延診断の設定が変わりました / The schedule or the Delay Diagnosis settings have changed since the last Delay Diagnosis | 遅延診断 / Delay Diagnosis、スケジュール / Schedule | 一致。BGQA170 の問 2 の a の「後」の文（下の ④） |

**説明の文（10）**

| 所 | 使う用語 | 結果 |
| --- | --- | --- |
| スキーマの `hiddenValues` | `ProgressStatus`・`DiagnosisStatus`・empty cell | 一致 |
| スキーマの `DiagnosisStatus` | Diagnosis | 一致 |
| スキーマの `ProgressStatus` | Progress Status | 一致 |
| `AM-19` の `diagnosisStatuses` | Diagnosis、Delay Diagnosis Report、値の 7 語 | 一致 |
| `AM-25` の行の説明 | Progress Status、Diagnosis、Delay Diagnosis | 「last diagnosis」を「last Delay Diagnosis」に直した（実行は Delay Diagnosis、値は Diagnosis） |
| `AM-25` の `lastDiagnosisState` の説明 | Delay Diagnosis | 同じ直し |
| `AM-28` の `word` | Diagnosis column、Progress Status column | 一致 |
| `AV-45` の `progressStatus` | 進捗ステータス | 「進み具合の状態」を「進捗ステータス」に直した |
| 用語集の `readSearchRows` | Progress Status、Delay Diagnosis | 「delay diagnosis」を直した |
| 用語集の `bottleneckPath` | `diagnosisStatus`・`diagnosisStatuses` | 一致 |

**変更点の一覧（1）**。1 回目の照合で漏れた項目である。

| 所 | 使う用語 | 結果 |
| --- | --- | --- |
| `_source/grs-json-changes.json` の `tableWindows` | 進捗ステータス / Progress Status、診断結果 / Diagnosis | 一致 |

**Codex の照合の 13 件（2027-01-01、依頼 3）**。本物 13、違う 0。12 件が 1 回目の照合の見落としである。

| 指摘 | 判定 | 直した所か、訳 |
| --- | --- | --- |
| ① `finishedDelayContribution` の 2 つの言葉 | 本物。残した | 両方とも持ち主が決めた言葉である（上の ⚠️） |
| ② `diagnosisStatus` が `null` を持つ場合 | 本物 | 用語集の `diagnosisStatus`・`readSearchRows` と `AM-25` に、検索ウィンドウのセルが空のとき `null` であることを書いた。スキーマの 7 つの値は変えない |
| ③ 画面の文「遅延診断をしていないので、診断結果は空です」 | 本物。BGQA170 の問 2 の a で直した | 基準日を消して結果を捨てた後（`SCN-835`）は、診断したことがあるので事実と違う。持ち主が BGQA168 の票で見た文なので BGQA170 の問 2 で尋ね、答え a の文に替えた: 「遅延診断の結果が無いので、診断結果は空です / Diagnosis is empty because GRS holds no Delay Diagnosis result」 |
| ④ 遅延診断の設定だけが変わった場合 | 本物。説明を直し、画面の文も BGQA170 の問 2 の a で直した | 用語集の `lastDiagnosisState`・`readSearchRows`、`AM-25`、`AV-16` に、遅延診断の設定と、値が元に戻った場合を書いた。画面の文「最後の遅延診断の後に、スケジュールが変わりました」は、持ち主が票で見た文なので BGQA170 の問 2 で尋ね、答え a の文に替えた: 「最後の遅延診断の後に、スケジュールか遅延診断の設定が変わりました / The schedule or the Delay Diagnosis settings have changed since the last Delay Diagnosis」 |
| ⑤ 用語集の `bottleneckPath` に優先の順が無い | 本物 | 先に当たる 4 つの診断結果が無いときだけ `bottleneckPath` を付けることを書いた |
| ⑥ `hiddenValues` の注に空の文字列の説明が残る | 本物 | 古い注を、`isBlankHidden` が空のセルを持つ文に替えた。型の欄を「文字列の配列」に戻した。8 節の F-28 の直し漏れである |
| ⑦ 用語集の `readDelayDiagnosis` の「the status」 | 本物 | 「the Diagnosis, the Progress Status」に直した |
| ⑧ `AM-19` の小文字の列名と窓の名 | 本物 | `Diagnosis`・`Progress Status`・`Delay Diagnosis Report` に直した |
| ⑨ 「遅延診断の値」 | 本物 | `AM-19` と、`SCN-823`・`SCN-833`・`SCN-836` を「遅延診断の結果」に直した |
| ⑩ 「fresh diagnosis」 | 本物 | `AM-28` と用語集の `readTableRows` を「a new Delay Diagnosis」「新たに行った遅延診断」に直した |
| ⑪ 前の名「検索パネル」 | 本物 | `AM-25`・`AM-28` の 4 箇所を「検索ウィンドウ / Search Window」に直した。同じ原稿に残っていた 1 箇所も直した |
| ⑫ `SCN-820` の「進捗」 | 本物 | 「進捗ステータス」に直した。同じ書き方の `SCN-770`（`CR-980`）も直した |
| ⑬ 改名の履歴が無い | 本物 | 用語集の `renames` に 4 つを書いた: `diagnosisMarks`・`TaskDiagnosisMark`・`diagnosisMark`・`ReadTaskProgressStatus`。`progressStatusMark` は改名ではなく廃止である（タスクごとの進捗ステータスは `progressStatus`、診断結果は `diagnosisStatus` が持つ） |

Codex が数えた、コードと生成物に残る前の名（11 ファイル、60 箇所）は、原稿だけが新しいから残る。コードの席が 5 節の原稿を当てて直す。

## 4. 場面と試験

| 場面 | 要る試験 |
| --- | --- |
| `SCN-820`〜`SCN-824`・`SCN-835`・`SCN-837`・`SCN-838` | contract: 7 つの診断結果と空、5 つの進捗、並べ替えの向き（ja と en）、診断の前・やり直し・終わり、古い結果の知らせ、基準日の無い診断、レポートの窓の操作 |
| `SCN-825`・`SCN-828`・`SCN-833`・`SCN-834` | contract: 別の文書・保存した見え方・定義に無い値を持つ 2.0.0 の GRS JSON を開く |
| `SCN-827` | contract: 診断した後に保存した値 |
| `SCN-826`・`SCN-836` | contract: `readSearchRows` の行と `lastDiagnosisState`、AI の診断が人の画面を替えないこと |
| `SCN-829` | contract: 変換のページの 1.x から 2.0.0 |
| `SCN-842` | contract: `S-63` の真と偽でのタスクの説明 |
| `SCN-781`・`SCN-843` | system: レポートの窓の 3 つの表の境目の前後と、修正案の表を右へ送った後のチェック |
| `SCN-830`〜`SCN-832`・`SCN-839`〜`SCN-841` | system: 境目の前後と幅を変えた後の固定、既定の幅、ツールチップ、`Tab` |

## 5. コードの席に渡す原稿（この PR には入れていない）

`studies/91-cr985-search-window-columns/code-seat-manuscripts.patch`。この枝に `git apply` で当てる。`CR-980` の原稿は、PR 377 のコードと一緒にこの枝へ入ったので、先に当てない。

1. `_source/erd.json` —— スキーマの定義 `ProgressStatus` と `DiagnosisStatus`。
2. `_source/settings.json` —— `S-635` の列の名に `diagnosisStatus`（2 箇所）、`ColumnFilter` の条件（列の名で `hiddenValues` の定義を選ぶ）、`hiddenValues` の説明。空のセルの書き方の食い違い（F-28）も直した。
3. `_source/agent-api-members.json` —— `AM-19`・`AM-25`・`AM-28` の説明、`AV-9`・`AV-16`・`AV-31`・`AV-40`・`AV-43`・`AV-52`・`AV-53`（新しい行）。
4. `_source/display-words.json` —— `SQ-15` と、`searchWindow` の `notDiagnosed`・`diagnosisOutdated`。`tools/generate_display_words.py` の部品の名の並びも直した。
5. `_source/glossary.json`・`_source/published-entries.json` —— 上の名。
6. `_source/grs-json-changes.json` —— `2.0.0` の `tableWindows` の行の `summary`。
7. `tools/grs-json-converter/spec/grs-json-converter-spec-ja.md` の `JCR-39`。`tools/grs-json-converter` は GRS Relay の版の入力なので、この PR に入れると検査 85 が赤になる。

写しの木で原稿を当て、`npm run gen` の生成器を 1 つずつ走らせた。スキーマ・設定値・命令・`Agent API`・MCP の説明・画面の言葉・用語集・照合の生成器は通る。⚠️ `npm run types`（`tools/generate_entity_types.py`）は止まる: `ColumnFilter` に `column` を見る条件が 2 つ加わり、`type` だけを見ていた型の分け方が読めなくなる。コードの席が、`type` の分け方を残し、`column` の 2 つの条件を照合に任せる形に直す。図を描く 3 つ（`machines`・`gen:components`・`gen:relations`）は、クラウドに draw.io が無いので図だけが描けない。作ったスキーマの `ColumnFilter` は、`progressStatus` の `delay` と `diagnosisStatus` の `notStarted` を断り、`progressStatus` の `finished` と `diagnosisStatus` の `suspicion` を受けた（ajv）。外に出る説明と名を含むので、確かめの席が見る。

### 5.1 コードの所

- `src/entity/document-model/schedule/delay-diagnosis-report-table.ts` —— `Task` ごとの診断結果を決める今の関数を公開し、検索の行からも呼ぶ。写しを作らない。
- `src/entity/document-model/schedule/schedule-search.ts` —— 検索の行に診断結果を持たせる。
- `src/adapter/screen-renderer/search-table-filters.ts` —— 列、2 つの並べ替えの順、保存の名の対応。
- `src/adapter/screen-renderer/search-window.ts` —— セル、印、幅を測る語、固定。`taskStateWordOf` は進捗ステータスマークの値を読むまま残す（`TL-8`）。
- `src/adapter/screen-renderer/table-window.ts` —— `COLUMNS_OF_TABLE.searchWindow`。
- `src/framework/single-html-shell/delay-diagnosis-hold.ts`・`src/use-case/diagnose-delay/held-delay-diagnosis.ts` —— `delayDiagnosisEnded` で診断の結果を捨てず、文書を置き換えたときに捨てる（`IMPS-2401`）。古いかを判じる（`IMPS-2402`）。
- `src/framework/single-html-shell/tool-windows-hold.ts` —— 検索ウィンドウへ、印の表だけでなく最後の診断の結果と、古いかを渡す。
- `src/framework/dom-screen-surface/table-window-grid-drawing.ts`・`search-window-drawing.ts`・`tooltips-drawing.ts` —— `CR-980` が作る 2 つの印の列・固定を外す判定・セルのツールチップを、検索ウィンドウにも使う。
- `src/framework/dom-screen-surface/search-window-drawing.ts` の `setReportPinning`（PR 377 が足した）—— 固定を全部外す今の形を、チェックボックスの列だけを残す形に変え、検索ウィンドウの表にも使う（`SV-20`）。
- `src/adapter/agent-api-endpoint/search-answer.ts` —— 行の `diagnosisStatus` と `lastDiagnosisState`。最後の遅延診断の結果をシェルから受ける。
- `src/adapter/agent-api-endpoint/agent-api-members.ts` と、`readDelayDiagnosis`・`applyFixProposals` の答え —— `diagnosisStatuses`。レポートの表と同じ関数で値を求める。
- `tools/generate_entity_types.py` —— `ColumnFilter` の `type` の分け方を残し、`column` で値の定義を選ぶ 2 つの条件を照合（`GRS JSON` のスキーマ）に任せる。
- `tools/generate_document_commands.py` と `_source/document-commands.json` の `CM-13` —— `progressStatus` の値を、写しではなくスキーマの `ProgressStatus` から起こす。
- `tools/grs-json-converter/semver-1-to-2.mjs` —— `searchWindow` の `progressStatus` のフィルターを外す。

## 6. 統合役に書いてほしい台帳の文

- `changelog.md` —— 検索ウィンドウのタスクの表に「診断結果」の列（`SQ-15`）を足し、「進捗ステータス」の列（`SQ-5`）を 5 つの進捗ステータスだけにした。診断結果は、最後に行った遅延診断の結果である（`IMPS-2401`・`IMPS-2402`・`SV-21`）。2 つの窓・GRS JSON・Agent API は、`DiagnosisStatus` と `ProgressStatus` の 1 つの定義を使う（`IMPS-2400`）。変換のページは 1.x の検索ウィンドウの `progressStatus` のフィルターを外す（`IMPS-2291`）。狭い窓では、2 つの窓の表で、チェックボックスの列だけを横に固定し（`SV-20`）、切れた文字の全文をツールチップで出す（`SV-19`）。場面は `SCN-820`〜`SCN-843`、変えた場面は `SCN-781`（`CR-985`）。
- `rulings.md` —— BGQA166 の問 4 と、BGQA168 の 9 節の表の答え。問 2-3 の答えは `JDG-4398` の名 `diagnosisMarks` を `diagnosisStatuses` に替える。番号が付いたら、用語集の `searchWindowDiagnosisColumn`・`diagnosisStatusValue`・`progressStatusValue`・`diagnosisStatus`・`diagnosisStatuses`・`taskDiagnosisStatus`・`lastDiagnosisState` の `checkedBasis` に番号を書く（今は番号が無いので、キーを置いていない）。4 つの `renames` の `basis` は、番号が付くまで前の裁定（`JDG-4398`・`JDG-3726`）を指すので、新しい番号を足す。
- `defects.md`（前からの 2 件。Codex の 1 回目のレビューで見つかった。番号は統合役が振る）
  - F-18: `tooltipDisplayStateMachine` は `allowed` と `dismissed` だけを持ち、`S-124` の待ちの開始・取消し・期限の到来を表に持たない。`EZ-2`・`RW-21`・`SV-19` が同じ待ちを使う。
  - F-20: 要求の親が `UC-nnn` を指し、正常に終わる道の ID（`UC-nnn.OK`）を指さない。`FR-151` だけでなく、仕様の親の 155 行がすべて同じ形である（`grep -h '\*\*ID\*\*: `UC-' docs/spec/*.md` で数えた）。

### 6.1 実装

- `changelog.md` への追記案。検索ウィンドウで診断結果と進捗ステータスを別々に絞り込める。診断後に日程か診断設定を変えても前回の結果は残り、古い間だけ知らせが出る。元に戻して診断時と同じ値になれば知らせは消える。保存するのは表の見え方で、診断結果は保存しない。
- `rulings.md` への追記案。BGQA170 の問 2 の a（検索ウィンドウの 1 行 2 つの文を「後」の文にする）。`SV-21` は辞書の部品の名 `notDiagnosed`・`diagnosisOutdated` だけを指すので、仕様の文は変わらず、`_source/display-words.json` の語だけが変わる。
- `defects.md` への追記案（前からの 3 件。番号は統合役が振る）
  - 直した: 列のフィルターで値を押すと、値の一覧の描き直しで焦点がページの外枠へ外れ、次の Esc が窓を読めなかった（`IN-4`）。一覧の描き直しの後に、押した値へ焦点を返すようにした。`press-c2-search-window` の `DFC-1362` が、列が右へずれて見つけた。
  - 直した: 窓を描き直すと、横に送った表が左端へ戻った（`SCN-843`）。同じ表なら送った位置を保つ。
  - 残る: 見出しの `IC-122` がタスクグループレーンズの上に重なる位置にあると、押しても `IC-122` に焦点が移らない。タスクグループの見出しの上に重なる位置なら移る。develop にもある（`input-reception.ts` の `startsNoTextSelection` が、前に立つ窓を見ずに位置だけで判じる）。
- `AM-19` の `diagnosisStatuses` は、`DT-1` と同じ優先順位でタスクごとに決める。`applyFixProposals` はこの診断から修正案を得る。戻り値は原稿の `WriteOutcome` のままとする。キャンバスの印とタスクの説明に使う値は変えない。

#### 最後の診断と表示の関係（`IMPS-2401`・`IMPS-2402`）

`lastDiagnosisState` は読み出す時に求める。診断の表示状態とは独立しており、文書にも履歴にも状態の値を書かない。次の表を正とし、`ignore` は保持値を変更しないこと、`error` は異常を表す。異常に当たる交点はない。

| 出来事 | `notDiagnosed` | `current` | `outdated` |
| --- | --- | --- | --- |
| 診断が完了した（開いた時の自動診断も含む） | `current` | `current` | `current` |
| 基準日がなく診断できなかった | `notDiagnosed` | `notDiagnosed` | `notDiagnosed` |
| 文書を置き換えた（自動診断より先） | `notDiagnosed` | `notDiagnosed` | `notDiagnosed` |
| 編集・取り消し・やり直し後、診断時の入力と一致した | ignore | `current` | `current` |
| 編集・取り消し・やり直し後、診断時の入力と異なる | ignore | `outdated` | `outdated` |
| 描き方だけを決める値の編集（タスクの名前を押す・折りたたむ・色・コメントボックス） | ignore | ignore | ignore |
| 表の絞り込み・並べ替え・窓の開閉・診断表示の終了・AI による読み取り | ignore | ignore | ignore |

```mermaid
stateDiagram-v2
    [*] --> notDiagnosed
    notDiagnosed --> current : 診断完了
    current --> current : 診断完了・入力一致
    current --> outdated : 入力不一致
    outdated --> current : 診断完了・入力一致
    outdated --> outdated : 入力不一致
    current --> notDiagnosed : 文書置換・基準日なしで診断
    outdated --> notDiagnosed : 文書置換・基準日なしで診断
    notDiagnosed --> notDiagnosed : 文書置換・基準日なしで診断
```

`SCN-820`〜`SCN-843` の契約試験は `tests/contract/cr-985-search-window-columns.contract.test.ts` と既存の検索・診断・説明の試験に分けた。横の固定と全文表示は `tests/unit/cr-980-report-tooltips.test.ts` と `tests/system/` の `cr-660`・`cr-980` で扱う。台帳の採番と試験一覧の再生成は統合時に行う。

### 6.2 検査の記録（2027-01-01〜02、クラウドの Linux、ブラウザは Chromium）

develop の `dd5d3be81` を取り込み、PR 389 の確かめの 3 件を直した後の記録である。

| 検査 | 命令 | 結果 |
| --- | --- | --- |
| 型検査 | `npm run typecheck` | 終了コード 0、出力なし |
| 単体試験の全体 | `npx vitest run` | PR 389 の CI の `build-and-test` が走らせる。頭 `3aae70227` は `1 failed / 90221 passed`（`S-124` の文を引く `cr-576` の 1 件で、引く文を直した）。取り込みの前の頭 `d010ed110` は `Test Files 1035 passed (1035)`、`Tests 90009 passed`（手元） |
| 出荷ビルドの試験 | `npx playwright test` に `cr-980`・`cr-660`・`cr-721`・`cr-597`・`t-425`・`t-441`・`cr-661`・`cr-982`・`uc-015` を渡した | `141 passed` |
| 押す試験 | `playwright.press.config.ts` の `press-c2-search-window` | `27 passed` |
| 生成物の照合 | `npm run gen:check` | 終了コード 0 |
| 仕様の検査 | `check.sh` | 11・66・85 が赤 |

develop の `dd5d3be81` で赤い検査は 58 だけである（`msedge` が無いため）。11・66・85 は、この PR が増やした赤である。3 つとも、統合役が取り込みの束で書く物で緑に戻る。

| 赤 | 理由 |
| --- | --- |
| 11 | 重複の組 `IC-129`・`IC-130`・`IC-131` から `IC-131` が外れ、`IC-129`・`IC-130` の組が新しい組に数えられた。この PR は 3 つの行を変えていない。似かたの点は文書全体の語の数で決まる。`docs/review/duplication-baseline.txt` の 62 行目の組を直す |
| 66 | `CR-985` が性能の測定を待つ一覧に無い |
| 85 | 配布物の版。`dist/` を組み直すときに上げる |

46 と 69 は途中で赤になったので直し、1 本ずつ走らせ直して緑を確かめた。走らせていないもの: 出荷ビルドの試験の全体、性能の測定、`msedge` での試験。

目で見た画面: 日本語と英語、明るい画面と暗い画面、窓の幅 1280 と 640、キーだけの操作（`Tab`・`Enter`・`Space`・`Esc`）。

Codex の下書きから直した主な所: 固定の区画を `IMPS-2060` の 4 つに戻した。文書を置き換えるときの捨て方と開いたときの診断を 1 つの関数にまとめた（`OP-18`）。クラウドの席に Codex の道具が無いので、下書きの後の直しは Claude が直に行った。

## 7. 仕様だけを当てたときに落ちる試験

PR 377 の `a4bbd2c40` を取り込んだ後、2027-01-01 に試験の全体を走らせた（`npx vitest run`）: `Test Files 15 failed | 1019 passed (1034)`、`Tests 64 failed | 89884 passed | 28 expected fail | 27 skipped | 10 todo (90013)`。`CR-980` のコードが入ったので、`CR-980` の仕様だけで落ちていた分は無くなった。64 件は、コードと原稿がまだ前の列だから落ちる。

| ファイル | 件数 |
| --- | --- |
| `tests/contract/cr-571-search-panel-view` | 13 |
| `tests/contract/cr-571-search-rows` | 1 |
| `tests/contract/cr-571-search-table-filters` | 1 |
| `tests/contract/cr-660-the-two-tables-lead-with-status-and-filter-like-excel` | 8 |
| `tests/contract/cr-721-sv-18-rw-9-the-measured-widths-and-their-floor` | 1 |
| `tests/contract/cr-721-sv-7-sq-10-the-filtered-mark-and-the-visibility-column` | 1 |
| `tests/contract/cr-760-b-the-status-column-follows-the-marker` | 2 |
| `tests/contract/cr-760-c-the-task-type-column-in-four-tables` | 1 |
| `tests/contract/cr-761-sv-7-the-value-list-follows-the-sort-and-keeps-unchecked-values` | 1 |
| `tests/contract/cr-768-the-hand-copies-are-generated-and-drift-is-caught` | 1 |
| `tests/contract/cr-796-s4-the-ai-reads-in-small-pieces` | 1 |
| `tests/contract/dfc-1361-the-search-table-header-stays-on-top` | 4 |
| `tests/contract/dfc-1362-search-column-filter` | 27 |
| `tests/contract/t-735-the-word-manuscript-and-its-generator` | 1 |
| `tests/unit/cr-655-nd-5-tl-10-sq-5-sv-8-the-four-digit-year-and-the-bottleneck-state` | 1 |

- 列の数と並びを比べる試験は、コードと 5 節の原稿を直すと緑に戻る。
- 1 列の時の動きを見る試験は、コードの席が新しい仕様に合わせて書き直す: `cr-760-b`（`SQ-5` が描いた印に従う）、`cr-760-clauses`、`cr-571` の 3 本、`cr-660`、`cr-655`、`cr-721` の 2 本、`cr-761`、`dfc-1361`、`dfc-1362`。
- PR 377 が足した試験のうち、狭い窓で固定を全部外すことを確かめる所は、`SV-20` に合わせて書き直す: `tests/unit/cr-980-report-tooltips` の `SCN-781`、`tests/system/cr-660-the-two-table-windows-on-the-shipped-build` の「a 500px report scrolls every column」と `RW-10` の文の引用。
- 出荷ビルドで走る試験は走らせていない。中身から見て 4 本が当たる: `tests/system/t-425-the-diagnosis-marks-a-folded-ancestor-and-the-search-reads-the-drawn-mark`（`IMPS-622`）、`tests/system/cr-660-the-two-table-windows-on-the-shipped-build`、`tests/system/cr-721-sv-18-the-default-widths-are-measured-once-and-a-drag-stops-at-the-floor`、`tests/system/press/press-c2-search-window`。

## 8. Codex の 1 回目のレビュー（30 件、2027-01-01）

返事の時の判定は、本物 23 件、違う 3 件、台帳 4 件。BGQA168 の答えで、前のフィルターを移す仕組みをやめたので、F-2・F-3・F-4・F-5・F-6・F-11・F-12・F-19・F-22 の直しは対象の文ごと無くなった。F-14 と F-28 は、新しい形で直るので、台帳に載せない。

| 指摘 | 判定 | 直した所か、訳 |
| --- | --- | --- |
| F-1 | 違う | 問いは BGQA168 に出してあり、2 回目の答えで全部決まった。付録 A.3 は、決まらないまま本文に入れる点の一覧である |
| F-2 | 本物 | 直した文を、移す仕組みと一緒に外した |
| F-3 | 本物 | 直した文を、移す仕組みと一緒に外した |
| F-4 | 本物 | 直した文を、移す仕組みと一緒に外した |
| F-5 | 本物 | 直した文を、移す仕組みと一緒に外した |
| F-6 | 本物 | 直した文を、移す仕組みと一緒に外した |
| F-7 | 本物 | `published-entries.json` の 3 つの説明から、診断結果の列がレーンの印を読む記述を外した |
| F-8 | 本物 | `TL-8` と `IMPS-622` を、印を描くかどうかによらない値で決める文にした。`SCN-842` |
| F-9 | 本物 | `IMPS-622` は値の決まりを `SQ-15` に任せた |
| F-10 | 本物 | `SQ-15` に、レポートの窓とフィルターによらないことを書いた。`SCN-837` |
| F-11 | 本物 | 直した文を、移す仕組みと一緒に外した |
| F-12 | 本物 | 直した文を、移す仕組みと一緒に外した |
| F-13 | 違う | 保存の形の原稿は `src/` の生成物になるので、規則 02 の 3.5 によりコードと同じ PR に入れる。5 節の原稿が両方の列挙と説明を持つ |
| F-14 | 台帳 → 直った | `readSearchRows` も画面も最後の遅延診断の結果で行を選ぶ（`IMPS-2401`）。`SCN-826` |
| F-15 | 本物 | 根拠にならない 2 つの裁定を外した。正しい裁定の番号は 6 節で頼んだ |
| F-16 | 違う | F-13 と同じ。辞書の行は 5 節の原稿が持つ |
| F-17 | 本物 | `SV-18` の「いつも測る」を、ほかの列と同じ測り方に従う文にした。`SCN-840` |
| F-18 | 台帳 | 前からの不足で、3 つの窓とアイコンの説明に当たる。6 節 |
| F-19 | 本物 | 直した文を、移す仕組みと一緒に外した。1 つの行に文を並べる形は、表の行の今の書き方なので変えない |
| F-20 | 台帳 | 仕様の全部の要求が同じ形である。6 節 |
| F-21 | 本物 | 開く場面を `UC-018.OK`、保存の場面を `UC-011.OK` に置いた |
| F-22 | 本物 | 直した文を、移す仕組みと一緒に外した |
| F-23 | 本物 | `SCN-822` を診断の前・やり直し・終わりに分けた。`SCN-837`・`SCN-842` を足した |
| F-24 | 本物 | `SCN-839`・`SCN-840` を足した |
| F-25 | 本物 | `SCN-832` に待たないことを書き、`SCN-841` を足した。`Esc` と表を送る操作は、同じツールチップの `SCN-790` が持つ |
| F-26 | 本物 | 前からだが小さいので直した。用語集の `searchWindowStatusColumn` の定義と `SCN-72` |
| F-27 | 本物 | 前からだが小さいので直した。`SV-8` の根拠を 2 列に分け、`SQ-15` の根拠の遅れを 表 T-021b に従わせた |
| F-28 | 台帳 → 直った | `hiddenValues` の説明を、空のセルは `isBlankHidden` が持つ文に直した（5 節の原稿） |
| F-29 | 本物 | 主語の無い文を直した |
| F-30 | 本物 | `SV-19` の根拠に、訳と `CR-985` を書いた |

レビューに無かった直しが 1 つある: `SCN-121` は固定する列を「5 列」と書いていたので、数を書かない文にした。

## 9. 記録

- 調べと下書きは Claude が直に行った —— クラウドの席に Codex の道具が無い。
- 持ち主の答え（BGQA168、2 回とも 2027-01-01。裁定の番号は統合役が付ける）:

| 問い | 答え | 当てた所 |
| --- | --- | --- |
| 問 1 | 「これはGRS JSON 2.0.0 に追加するってことか？ だったら中途半端にするな。 過去のことは気にせず、技術負債の無い、きれいな形で提案しろ。」 | 決定 8・10・11 |
| 問 1-2 | 「a  ※ただし、用語集と合っていることを念確しろ。」 | `IMPS-2400`・`IMPS-2291`、3.1 節 |
| 問 2 | 「b だと思う。」（全文は頭の「根拠」） | 決定 9・16 |
| 問 2-2 | 「a」 | `IMPS-2401`・`IMPS-2402`・`SQ-15`・`SV-21`・`OP-18` |
| 問 2-3 | 「a」 | 5 節の原稿の 3 |
| 問 3 | 「a」 | `CR-984` が持つ |
