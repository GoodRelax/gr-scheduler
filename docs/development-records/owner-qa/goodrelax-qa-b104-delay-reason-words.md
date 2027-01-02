BGQA104

# 遅延診断の「指摘」の文から、内部の鍵の名を画面の言葉に直す

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0（❓ で検索）

作成 2026-12-26（JST）。β の前に、遅延診断の画面の文を直します（Verifier の指摘 M-1）。

## まとめて答える欄

問 1〜3 が全部推奨どおりでよいときは、下に「全部推奨どおり」とだけ書いてください。

回答:

## 場面

- 利用者は、遅延診断レポートのウィンドウを開き、表の「理由」の欄を読みます。指摘を持つタスクの行（ステータスが「信用できない・要修正」「疑義」「記載漏れ」）に、指摘の文が出ます。
- 同じ文が、ほかに 3 か所に出ます。修正案の表と修正の記録の表の「指摘」の欄、修正を断ったときのお知らせ（「修正しませんでした: …」）、レポートのコピーとエクスポート（Markdown）です。4 か所は 1 つの関数で文を作るので、1 回直すと 4 か所が直ります。
- 今の文は「観点の語: 鍵=値 鍵=値」の形です。鍵は GRS JSON と Agent API の名（`childTaskUids`・`linkLag` など）で、値も保存の形（`2027-03-10T17:00:00`・`null`・`5,8`・`true`）のままです。Agent API 2.0.0 の名の改め（`childUids` → `childTaskUids` ほか）で、画面の文も変わりました。
- 利用者は、鍵の名も保存の形も知りません。β 版の画面には出せません。

## 見た範囲

| 見た物 | 結果 |
|:---|:---|
| 指摘の種類（観点の名） | 28（VC-8 は欠番）。そのうち 24 が鍵と値をそのまま出す。「親の進み具合が外れている」（VS-6）と「マイルストーンは達成済みかもしれない」（VO-5）の 2 つは、決まった文型で出すので直さない |
| 指摘の値の鍵 | 24 種（下の表 B） |
| ほかの画面（お知らせ・表のウィンドウ・検索・設定・ヒント・プロパティパネル） | 画面の言葉の辞書の全部の語と、画面の文を作るコードを機械で探した。内部の名がそのまま出る所は、上の 4 か所のほかに無かった（下の「探し方」） |

探し方:
- 辞書（`display-words.json`）の日本語と英語の全部の語から、`camelCase` の語と行 ID の形（`VC-1` など）を拾った。拾えた語は差し込み口（`{importMaxBytes}` など、値で埋まる）と、設定の定数 96 個の英語のラベルだった。定数 96 個は文書設定に無く、プロパティパネルのどの欄も名指さないので、画面に出ない。
- 画面の文を作るコード（`src/adapter/screen-renderer`・`src/framework/dom-screen-surface`・`src/framework/single-html-shell`）から、値を文字にして並べる所と、理由・行 ID・列の名を文に差し込む所を拾った。画面に出るのは、遅延診断の指摘の文（`delay-diagnostics-report.ts` の `findingText`）だけだった。ほかは開発者向けの例外の文と、色や枠の CSS だった。

## 決まったこと

| 何を | 決まり | 根拠 |
|:---|:---|:---|
| 日付の書き方 | 表のセルと同じ yyyy/mm/dd（時刻を表示する文書は時刻も） | 表 T-374 の `FM-7`、表 T-375 の `TX-7` |
| 空の値 | 「（空白）」/「(Blanks)」 | 表 T-330 の `SV-7` の語（`FM-7` と同じ） |
| 項目の名 | プロパティパネルと用語集にある語をそのまま使う（表 B の「決まった語」の列） | 表 T-016 の項目の語、用語集 |
| 依存の種別の値 | プロパティパネルと同じ略号（FS・SS・FF・SF） | プロパティパネルの「種別」の欄 |
| ラグの値 | プロパティパネルと同じ「2日」/「2d」 | 辞書の `lagDays` |
| 完了率の値 | 「30%」 | 表の完了率の列と同じ |
| 「親の進み具合」（VS-6）と「マイルストーンは達成済みかもしれない」（VO-5） | 今の文のまま | 決まった文型で出していて、鍵を出していない |
| 直す所 | 理由の欄・「指摘」の欄・断りのお知らせ・コピーとエクスポートの 4 か所を、1 つの直しで直す | 4 か所が同じ関数を通る |
| Agent API の答え | 変えない。鍵の名（`childTaskUids` など）は Agent API の名のまま | JDG-4838・JDG-4842 |

## ✅ 問 1. タスクをどう書くか

指摘の値には、ほかのタスクを指す番号（UID）が入ります（先行タスク・後続タスク・子タスク・親タスク・親タスクの候補）。今は「5,8」のように番号だけです。

| 選択肢 | 内容 | 例（日本語 ／ 英語） |
|:---|:---|:---|
| **a（推奨）** | 名前と UID を書く | 実装（UID 5）、試験（UID 8） ／ Implement (UID 5), Test (UID 8) |
| b | 名前だけを書く | 実装、試験 ／ Implement, Test |
| c | UID だけを書く | UID 5、UID 8 ／ UID 5, UID 8 |

推奨の理由: 利用者はタスクを名前で探します。ただし名前は重なることがあり、名前の無いタスクもあります。表の「UID」の列と同じ番号を添えると、同じ名前のタスクも見分けられます。名前の無いタスクは、検索の表と同じ「（名前なし）」と書きます。

回答:a

## ✅ 問 2. 文の形

| 選択肢 | 内容 | 例（日本語 ／ 英語） |
|:---|:---|:---|
| **a（推奨）** | 観点の語の後ろの括弧に「項目: 値」を「、」で並べる。観点の語が言い切っている値（VC-4 と VS-2 のマイルストーンの真偽）は書かない | 実績終了があるのに実績開始が無い（実績終了日: 2027/03/10、実績開始日: （空白）） ／ An actual finish but no actual start (Actual Finish: 2027/03/10; Actual Start: (Blanks)) |
| b | 今の形（観点の語: …）のまま、鍵だけを項目の名にする。値は全部書く | 実績終了があるのに実績開始が無い: 実績終了日 2027/03/10 実績開始日 （空白） ／ An actual finish but no actual start: Actual Finish 2027/03/10 Actual Start (Blanks) |
| c | 観点の語だけを書き、値を書かない | 実績終了があるのに実績開始が無い ／ An actual finish but no actual start |

推奨の理由: 括弧に入れると、観点の語と値の境目がはっきりします。「項目: 値」は、項目の名と値の境目をはっきりさせます。値は、どこを直すかの手がかりなので残します。観点の語がもう言っている真偽を繰り返すと、文が長くなるだけです。c は、どの先行タスクかが分からなくなります。

回答:a

## ✅ 問 3. 用語集に無い 10 個の言い方

表 B の「新しい言い方」の列の 10 個は、用語集にもプロパティパネルにも、そのままの語がありません。用語集の語をつないで作りました。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 表 B の「新しい言い方」の 10 個をそのまま使い、用語集に足す |
| b | 直したい言い方を、下の回答に書く（例: 「中断日」→「中断した日」） |

推奨の理由: 10 個のうち 8 個は「子タスクの」「先行の」を、決まった語（予定開始日・実績終了日など）の前に付けただけです。新しい語は「中断日」と「親タスクの候補」の 2 つです。「中断日」は、用語集の `stop`（ここまでの実際の作業の終わり）を画面で初めて名指す語です。中断のステータスの語「中断」と、プロパティパネルの「再開予定日」に並べて「中断日」としました。

回答:a

## 表 B. 鍵ごとの項目の名

| 鍵（今の画面に出る字） | 決まった語（日本語 ／ 英語） | 新しい言い方（問 3） |
|:---|:---|:---|
| `start` | 予定開始日 ／ Planned Start | |
| `finish` | 予定終了日 ／ Planned Finish | |
| `actualStart` | 実績開始日 ／ Actual Start | |
| `actualFinish` | 実績終了日 ／ Actual Finish | |
| `percentComplete` | 完了率 ／ % Complete | |
| `resume` | 再開予定日 ／ Resume Date | |
| `stop` | | 中断日 ／ Stop Date |
| `milestone` | （書かない。問 2 の a） | |
| `predecessorUid` | 先行 ／ Predecessor | |
| `predecessorUids` | 先行タスク ／ Predecessor Tasks | |
| `successorUid` | 後続 ／ Successor | |
| `parentTaskUid` | 親タスク ／ Parent Task | |
| `childTaskUids` | 子タスク ／ Child Tasks | |
| `candidateParentTaskUids` | | 親タスクの候補 ／ Parent Task Candidates |
| `linkType` | 種別 ／ Type | |
| `linkLag` | ラグ ／ Lag | |
| `childStart` | | 子タスクの最も早い予定開始日 ／ Earliest Planned Start of the Child Tasks |
| `childFinish` | | 子タスクの最も遅い予定終了日 ／ Latest Planned Finish of the Child Tasks |
| `childActualStart` | | 子タスクの最も早い実績開始日 ／ Earliest Actual Start of the Child Tasks |
| `childActualFinish` | | 子タスクの最も遅い実績終了日 ／ Latest Actual Finish of the Child Tasks |
| `predecessorStart` | | 先行の予定開始日 ／ Predecessor's Planned Start |
| `predecessorFinish` | | 先行の予定終了日 ／ Predecessor's Planned Finish |
| `predecessorActualStart` | | 先行の実績開始日 ／ Predecessor's Actual Start |
| `predecessorActualFinish` | | 先行の実績終了日 ／ Predecessor's Actual Finish |

## 表 C. 指摘の種類ごとの、今の文と直した後の文

例の文書: 親タスク「開発」（UID 2）の下に「設計」（UID 3）・「実装」（UID 5）・「試験」（UID 8）があり、マイルストーン「リリース」（UID 9）があります。直した後の文は、問 1〜3 が全部推奨どおりのときの完成形です。

| 指摘（観点の語） | 今の画面の文（例） | 直した後（日本語） | 直した後（英語） |
|:---|:---|:---|:---|
| 依存が循環している | 依存が循環している: predecessorUids=5,8 | 依存が循環している（先行タスク: 実装（UID 5）、試験（UID 8）） | The dependencies form a loop (Predecessor Tasks: Implement (UID 5), Test (UID 8)) |
| 同じタスクを先行と後続にする依存 | …: predecessorUid=5 | 同じタスクを先行と後続にする依存（自己依存）（先行: 実装（UID 5）） | A dependency links a task to the same task (Predecessor: Implement (UID 5)) |
| 同じ先行から同じ後続へ依存が 2 本以上ある | …: predecessorUid=3 | 同じ先行から同じ後続へ依存が 2 本以上ある（先行: 設計（UID 3）） | Two or more dependencies run from the same predecessor to the same successor (Predecessor: Design (UID 3)) |
| マイルストーンなのに開始と終了が違う | …: milestone=true start=2027-03-01T09:00:00 finish=2027-03-03T18:00:00 | マイルストーンなのに開始と終了が違う（予定開始日: 2027/03/01、予定終了日: 2027/03/03） | A milestone whose start and finish differ (Planned Start: 2027/03/01; Planned Finish: 2027/03/03) |
| 完了率が 0 より大きいのに実績開始が無い | …: percentComplete=30 actualStart=null | 完了率が 0 より大きいのに実績開始が無い（完了率: 30%、実績開始日: （空白）） | Progress above 0 but no actual start (% Complete: 30%; Actual Start: (Blanks)) |
| 実績終了があるのに実績開始が無い | …: actualFinish=2027-03-10T18:00:00 actualStart=null | 実績終了があるのに実績開始が無い（実績終了日: 2027/03/10、実績開始日: （空白）） | An actual finish but no actual start (Actual Finish: 2027/03/10; Actual Start: (Blanks)) |
| 未着手なのに中断または再開の日を持つ | …: percentComplete=0 actualStart=null stop=null resume=2027-03-15T09:00:00 | 未着手なのに中断または再開の日を持つ（完了率: 0%、実績開始日: （空白）、中断日: （空白）、再開予定日: 2027/03/15） | Not started but has a stop or resume date (% Complete: 0%; Actual Start: (Blanks); Stop Date: (Blanks); Resume Date: 2027/03/15) |
| 親が完了なのに、子に未完了がある | …: actualFinish=2027-03-20T18:00:00 childTaskUids=5,8 | 親が完了なのに、子に未完了がある（実績終了日: 2027/03/20、子タスク: 実装（UID 5）、試験（UID 8）） | The parent is finished but a child is not (Actual Finish: 2027/03/20; Child Tasks: Implement (UID 5), Test (UID 8)) |
| 子が全部完了なのに、親が未完了 | …: actualFinish=null childTaskUids=3,5,8 | 子が全部完了なのに、親が未完了（実績終了日: （空白）、子タスク: 設計（UID 3）、実装（UID 5）、試験（UID 8）） | Every child is finished but the parent is not (Actual Finish: (Blanks); Child Tasks: Design (UID 3), Implement (UID 5), Test (UID 8)) |
| 親の予定の両端が、子の両端と違う | …: start=2027-03-01T09:00:00 finish=2027-03-20T18:00:00 childStart=2027-03-02T09:00:00 childFinish=2027-03-25T18:00:00 | 親の予定の両端が、子の両端と違う（予定開始日: 2027/03/01、予定終了日: 2027/03/20、子タスクの最も早い予定開始日: 2027/03/02、子タスクの最も遅い予定終了日: 2027/03/25） | The planned ends of the parent differ from the planned ends of the children (Planned Start: 2027/03/01; Planned Finish: 2027/03/20; Earliest Planned Start of the Child Tasks: 2027/03/02; Latest Planned Finish of the Child Tasks: 2027/03/25) |
| 親の実績の両端が、子の両端と違う | …: actualStart=… actualFinish=… childActualStart=… childActualFinish=… | 親の実績の両端が、子の両端と違う（実績開始日: 2027/03/01、実績終了日: （空白）、子タスクの最も早い実績開始日: 2027/03/02、子タスクの最も遅い実績終了日: （空白）） | The actual ends of the parent differ from the actual ends of the children (Actual Start: 2027/03/01; Actual Finish: (Blanks); Earliest Actual Start of the Child Tasks: 2027/03/02; Latest Actual Finish of the Child Tasks: (Blanks)) |
| 後続が完了しているのに、依存が縛る先行の端がまだ起きていない（FS・FF と SS・SF の 2 種とも） | …: predecessorUid=5 linkType=FS predecessorActualStart=2027-03-05T09:00:00 predecessorActualFinish=null actualFinish=2027-03-12T18:00:00 | 後続が完了しているのに、依存が縛る先行の端がまだ起きていない（先行: 実装（UID 5）、種別: FS、先行の実績開始日: 2027/03/05、先行の実績終了日: （空白）、実績終了日: 2027/03/12） | The successor is finished but the predecessor end the successor waits for has not happened (Predecessor: Implement (UID 5); Type: FS; Predecessor's Actual Start: 2027/03/05; Predecessor's Actual Finish: (Blanks); Actual Finish: 2027/03/12) |
| 手で完了にしたマイルストーンの先行に、未完了がある | …: actualFinish=2027-03-31T18:00:00 predecessorUids=8 | 手で完了にしたマイルストーンの先行に、未完了がある（実績終了日: 2027/03/31、先行タスク: 試験（UID 8）） | A milestone finished by hand has an unfinished predecessor (Actual Finish: 2027/03/31; Predecessor Tasks: Test (UID 8)) |
| 予定の日付が依存の向きに反する | …: predecessorUid=3 linkType=FS linkLag=2880 start=… finish=… predecessorStart=… predecessorFinish=… | 予定の日付が依存の向きに反する（先行: 設計（UID 3）、種別: FS、ラグ: 2日、予定開始日: 2027/03/04、予定終了日: 2027/03/10、先行の予定開始日: 2027/03/01、先行の予定終了日: 2027/03/05） | The planned dates go against a dependency (Predecessor: Design (UID 3); Type: FS; Lag: 2d; Planned Start: 2027/03/04; Planned Finish: 2027/03/10; Predecessor's Planned Start: 2027/03/01; Predecessor's Planned Finish: 2027/03/05) |
| 親タスクと子タスクの関係にある 2 つのタスクの間に依存がある | …: predecessorUid=2 parentTaskUid=2 | 親タスクと子タスクの関係にある 2 つのタスクの間に依存がある（先行: 開発（UID 2）、親タスク: 開発（UID 2）） | A dependency joins a parent and a child of the parent (Predecessor: Development (UID 2); Parent Task: Development (UID 2)) |
| このタスクを束ねる上位タスクが無い | …: milestone=true childTaskUids=3 | このタスクを束ねる上位タスクが無い（子タスク: 設計（UID 3）） | No summary task holds the task (Child Tasks: Design (UID 3)) |
| 先行が未着手なのに、後続が着手済み | …: predecessorUid=3 actualStart=2027-03-02T09:00:00 | 先行が未着手なのに、後続が着手済み（先行: 設計（UID 3）、実績開始日: 2027/03/02） | The predecessor has not started but the successor has (Predecessor: Design (UID 3); Actual Start: 2027/03/02) |
| 実績の日付が依存の向きに反する | …: predecessorUid=3 linkType=FS actualStart=… actualFinish=… predecessorActualStart=… predecessorActualFinish=… | 実績の日付が依存の向きに反する（先行: 設計（UID 3）、種別: FS、実績開始日: 2027/03/02、実績終了日: （空白）、先行の実績開始日: 2027/03/01、先行の実績終了日: 2027/03/05） | The actual dates go against a dependency (Predecessor: Design (UID 3); Type: FS; Actual Start: 2027/03/02; Actual Finish: (Blanks); Predecessor's Actual Start: 2027/03/01; Predecessor's Actual Finish: 2027/03/05) |
| 実績の日付が基準日より後 | …: actualStart=2027-04-02T09:00:00 stop=null actualFinish=null | 実績の日付が基準日より後（実績開始日: 2027/04/02、中断日: （空白）、実績終了日: （空白）） | An actual date is after the status date (Actual Start: 2027/04/02; Stop Date: (Blanks); Actual Finish: (Blanks)) |
| 記載漏れ: 実績開始の入れ忘れ | 実績が入力されていない: start=2027-03-01T09:00:00 actualStart=null | 実績が入力されていない（予定開始日: 2027/03/01、実績開始日: （空白）） | Actual not entered (Planned Start: 2027/03/01; Actual Start: (Blanks)) |
| 記載漏れ: 終了日を過ぎたのに実績終了も中断も無い | 実績が入力されていない: finish=… actualStart=… actualFinish=null stop=null | 実績が入力されていない（予定終了日: 2027/03/10、実績開始日: 2027/03/02、実績終了日: （空白）、中断日: （空白）） | Actual not entered (Planned Finish: 2027/03/10; Actual Start: 2027/03/02; Actual Finish: (Blanks); Stop Date: (Blanks)) |
| 記載漏れ: 後続が着手したのに先行に実績終了が無い | 実績が入力されていない: actualFinish=null successorUid=8 | 実績が入力されていない（実績終了日: （空白）、後続: 試験（UID 8）） | Actual not entered (Actual Finish: (Blanks); Successor: Test (UID 8)) |
| 記載漏れ: 親が 1 つに決まらない | 実績が入力されていない: parentTaskUid=null candidateParentTaskUids=2,4 | 実績が入力されていない（親タスク: （空白）、親タスクの候補: 開発（UID 2）、運用（UID 4）） | Actual not entered (Parent Task: (Blanks); Parent Task Candidates: Development (UID 2), Operation (UID 4)) |

表 C の「今の画面の文」の「…」は、観点の語を略した所です。

⚠️ 最後の行（親が 1 つに決まらない）は、観点の語も「実績が入力されていない」と出ます。記載漏れの指摘は全部この 1 つの語で始まる作りだからです。親が決まらない指摘に「実績が入力されていない」は合いません。本 GQA の後に、記載漏れの観点ごとの語を足す仕事を別に起こします（語は表 T-312 の観点の文から写します）。

## 自由欄

回答:
