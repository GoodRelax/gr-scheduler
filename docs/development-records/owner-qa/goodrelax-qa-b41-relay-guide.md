# β の Relay の案内と道具の説明（CR-879）

🔄 *残 0（2026-12-12 オーナーが 2 問とも答えた）*

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

作成 2026-12-12（JST）。🔄 *2 版 2026-12-12: 問 1 の場面・選択肢・英語の文を、PR 64（d12795da）の Designer の直しに合わせて差し替えた。問 2 は変わらない。*材料は BGQA40 の問 2・問 3 の答え（どちらも a）と、12-08 に初見の AI で試した結果。仕様の案は PR（develop 行き、draft）の `change-request/CR-879-…` にある。

## 決まったこと

| 問 | 決まったこと | 裁定 |
|:---|:---|:---|
| BGQA40 の問 2 | ダウンロードのページの食い違いを直す | 持ち主 2026-12-12 |
| BGQA40 の問 3 | 初見の AI が迷った 2 点を直す仕事を起こす | 持ち主 2026-12-12 |
| （問わずに決めた）遅れの一覧 | AI 向けの道具の説明だけを直す。GRS の答えの形と名前は変えない。readDelayDiagnosis の説明に、行の記号（DL-1 など）の読み方と、タスクの名前の引き方（遅延診断レポートの表を readTableRows で読む）を書く。長い一覧の一部だけを見せるときは全部の件数を言わせる | CR-879 |

## ✅ 問 1. 完了したタスクの予定を、AI に動かさせるか

🔄 *場面: 利用者が AI に「このタスクグループを 1 週間後ろへ動かして」と頼む。12-08 の試しでは、AI が完了したタスクの予定も動かした。AI が editTask でタスクを 1 つずつ動かすと、GRS は完了したタスクの予定だけを動かし、実績を動かさない。利用者が気づかないと、予定と実績が離れる。日程の全体を動かす命令（shiftScheduleByMinutes・shiftScheduleToStartDay）は実績と基準日も一緒に動かすので、全体の移動はこの問いの範囲の外。人の画面でも完了したタスクの予定は動かせるので、GRS が断る形にはしない。*

直す所は、Relay が AI に最初に渡す案内（英語）の 1 行。

| 選択肢 | 中身 |
|:---|:---|
| **a（推奨）** | 🔄 *一部のタスクを動かすとき、利用者が名指さなければ完了したタスクを動かさない。書いた後で、動かさなかった完了したタスクを利用者に告げる。利用者が名指したときと「完了も含めて」と言ったときは動かす* |
| b | 完了したタスクを含むときは、動かす前に毎回利用者に尋ねる。会話が 1 往復増える |
| c | 🔄 *案内に何も書かない* |

🔄 *a で案内に足す英語の文:*

```text
A Finished task (a task with actualFinish) keeps the actual dates when editTask moves the plan of the Finished task, so the plan and the actual drift apart. When the person asks to move some of the tasks, not the whole schedule, and names no Finished task, for example to move a task group a week later, leave the Finished tasks out of the move, and after writing tell the person which Finished tasks you left out. Move the plan of a Finished task only when the person names the Finished task or says to include Finished tasks. shiftScheduleByMinutes and shiftScheduleToStartDay move the actual dates and the status date together with the plan, so a shift of the whole schedule keeps the plan and the actual together.
```

回答: 人がAIに実績の開始または終了が入ったタスクを動かせといった場合、動かす前に実績をどうするか人に問え。 誤解や手戻りが発生する前にやることの認識を合わせるべきだ。  
選択肢は
#1 予定
a) 開始日だけを動かす
b) 終了日だけを動かす
c) 開始日と終了日の両方を動かす
#2 実績
a) 開始日だけを動かす
b) 終了日だけを動かす
c) 開始日と終了日の両方を動かす
として聞くのでどうか？

## ✅ 問 2. ダウンロードのページの文を、develop の今の文で出すか

場面: 12-08 の試しが読んだ文は、その少し前の文だった。develop は 12-08 の PR 55 で 4 か所を直し済み。公開中のページ（main）は古い文のまま。次の develop → main の合流で公開の文も直る。

| 所 | 公開中（古い） | develop（直し済み） |
|:---|:---|:---|
| できないこと（英） | Open or save files on your PC. You open and save in the GRS tab. | Open a file on your PC without you, or save a file outside the GRS Relay save folder. |
| できないこと（日） | PC のファイルを開く・保存する。開くのも保存するのも、GRS のタブで行います。 | あなたの操作なしに PC のファイルを開く。GRS Relay の保存先のフォルダの外へ保存する。 |
| PC の外へ出ないもの（英） | GRS Relay keeps no copy and saves nothing. | GRS Relay keeps no copy, and writes a file only when Claude saves into the save folder. |
| PC の外へ出ないもの（日） | GRS Relay はコピーを持たず、何も保存しません。 | GRS Relay はコピーを持たず、Claude が保存先のフォルダへ保存するときだけファイルを書きます。 |

| 選択肢 | 中身 |
|:---|:---|
| **a（推奨）** | develop の今の文で出す。手順の「Claude に保存を頼める」とも食い違わない。追加の仕事は無い |
| b | 文を書き直す。書き直したい所を回答に書く |

回答: ダウンロードページを develop内に出す。 β版をリリースする場合、GRS本体、GRSヘルプ、GRS Relay、ダウンロードページ、解説ページ、GRS変換ページ、その他をまとめてmainに出すよ。

## 自由欄

回答:
