

# MSP に渡す進捗の書き方と、試しの記録の置き場

> 「回答:」の後ろに答えを書いて保存し、1 行目の BGQA135 を切り取ってください。
> 凡例: ❓回答待 ✅回答済 🔄変化点 ★強調(ユーザー専用)

作成 2026-12-29 14:0x JST。書き直し 12/30 10:05 JST（前の版は `old/` にある）。

残 0 ✅

***

## 決定事項

比べた案と、選んだ理由は、[design-history.md](https://github.com/GoodRelax/gr-scheduler/blob/claude/project-thread-h0n6ci/studies/89-msp-mspdi-progress-trial/design-history.md) に記録した。

| 時期 | 決まったこと |
|:---|:---|
| ✅ β | 前回予定は `Baseline`（番号 0）とつなぐ。前回予定を置き換える時は聞く |
| ✅ β | 着手後に担当を変えてよい。その場では知らせない |
| ✅ β | 作業した区間は複数持たない。中断していた日も、実績の長さに数える |
| ✅ β | MSPDI の `Start`・`Finish` は、いつも予定として読む。書く日付、制限事項の文、変なファイルの扱いは、[design-history.md の 10 章](https://github.com/GoodRelax/gr-scheduler/blob/claude/project-thread-h0n6ci/studies/89-msp-mspdi-progress-trial/design-history.md)のとおり |
| ✅ β | GRS JSON の名前は、`stop` → `actualStop`、`resume` → `plannedResume`、`resumeValid` → `isSuspended`。英語の画面の Resume Date は Planned Resume にする。表は [design-history.md の 11 章](https://github.com/GoodRelax/gr-scheduler/blob/claude/project-thread-h0n6ci/studies/89-msp-mspdi-progress-trial/design-history.md) |
| ✅ β | 予実期間比（実績の期間 ÷ 予定の期間）は GRS JSON に書かない。画面と API にだけ出す。API の名前は `actualToPlannedDurationPercent` |
| ✅ β | 画面の「完了率」は「予実期間比 [ 120 ] %」、英語は「Actual to Planned Duration [ 120 ] %」にする |
| ✅ β | 完了率は、MSPDI に書き出す時に「実績 ÷（実績 + 残り）」で計算する。GRS JSON と画面には出さない |
| ✅ β | API は、AI には `setTaskProgressStatus` だけを出す。引数は `actualStop`・`plannedResume`。`cycleTaskProgressStatus` は `switchTaskToNextProgressStatus`、引数 `removedActual` は `actualToRestore` に変え、画面の中だけで使う |
| ✅ β | GRS は、担当と、期間から計算した作業時間（1 人 100%）を MSPDI に書く。GRS は、費用を書かない。GRS は、作業時間を GRS JSON と画面に出さない |
| ✅ β | GRS は、中断中のタスクを、進行中のタスクと同じ形で MSPDI に書く。GRS は、再開予定日を MSPDI に書かない。制限事項の文は [design-history.md の 10 章](https://github.com/GoodRelax/gr-scheduler/blob/claude/project-thread-h0n6ci/studies/89-msp-mspdi-progress-trial/design-history.md) |
| ✅ β | GRS は、子タスクがある親タスクの担当を、割り当てとして書かない。GRS は、親タスクの担当の名前を「連絡先」（`Contact`）に書く。制限事項にも書く |
| ✅ β の後 | GRS は、空白の割り当て率を均等割りで補完する。端数は切り捨て、主担当に足す。書き出しの補完でも、ボタンでも、同じ値を使う。ボタンの名前は「割り当て率を自動入力」/「Auto Fill Assignment Percentage」。詳しくは [design-history.md の 16 章](https://github.com/GoodRelax/gr-scheduler/blob/claude/project-thread-h0n6ci/studies/89-msp-mspdi-progress-trial/design-history.md) |
| ✅ β の後 | GRS は、空白の実績作業時間を「実績の稼働時間 × 割り当て率」で補完する。GRS は、了承の画面で、補完した時間と費用を、入力した分と分けて見せる |
| ✅ β | 制限事項の 7・8・9 の文は、[design-history.md の 10 章](https://github.com/GoodRelax/gr-scheduler/blob/claude/project-thread-h0n6ci/studies/89-msp-mspdi-progress-trial/design-history.md)のとおり |
| ✅ β | GRS は、進行中のタスクの実績最終日が他のソフトで動く場合がある事を、制限事項に書く |
| ✅ β | GRS は、休日や勤務時間の外の日付が他のソフトで動く場合がある事を、制限事項に書く |
| ✅ β の後 | 単価が空白の担当がいる時、GRS は、了承の画面で空白を知らせる。利用者が了承したら、GRS は作業時間だけを書き、費用を書かない |
| ✅ β | 担当が 2 人以上のタスクの作業時間を、GRS は β から均等割りで書く（3 人なら 34・33・33%）。合計は、β でも β の後でも同じになる |
| ✅ β の後 | 途中から入った担当の実績作業時間が空白の時、GRS は、ほかの空白と同じに計算し、了承の画面で警告する |
| ✅ β の後 | 足す 4 つの項目の名前は、標準単価 / Standard Rate / `standardRate`、割り当て率 / Assignment Percentage / `assignmentPercent`、実績作業時間 / Actual Work / `actualWork`、請負金額 / Contract Amount / `contractAmount`。詳しくは [design-history.md の 17 章](https://github.com/GoodRelax/gr-scheduler/blob/claude/project-thread-h0n6ci/studies/89-msp-mspdi-progress-trial/design-history.md) |
| ✅ β と β の後 | **MSP の実物で、β と β の後の仕様を網羅して試す。試しが済んだら設計の完了とする。** β と β の後の答えがそろい、設計は完了した。β の直しを再開する |
| ✅ β の後 | 人が入れるのは、担当の単価・割り当て率・実績作業時間と、タスクの請負金額（任意）だけ |
| ✅ β の後 | GRS が時間と費用を計算して MSPDI に書く。読み戻さない。書き出す時に、一覧と合計を見せる |
| ✅ β の後 | **残業・休日・夜勤は「担当を分けてください」と案内する。** 担当表に「田中（休日）」のような行を足し、割増の単価を付ける |
| ✅ β の後 | 残りの作業時間は、GRS が計算して書く。遅れたら、PM が予定終了日を延ばす |
| ✅ 作らない | 割増の自動計算、給与計算、請求書、勤怠の承認、中間計画 |

***

## QA

答えを待つ問いは、ありません。

### ✅ 問 16.〔β の後〕エクスポートの制限事項の文

4・8・10 の文は、下の表のとおりに決まりました。

**★への答え**（4/6〜4/17 のタスクに、佐藤さんが付いている例）

| 佐藤さんの値 | タスクの担当として出力するか | 担当の一覧に名前を出力するか |
|:---|:---|:---|
| 実績作業時間が**空白** | **する。** GRS が計算した作業時間で出力する | する |
| 実績作業時間に 0 と入れた。タスクは進行中 | **する。** 残りの作業時間がある | する |
| 実績作業時間に 0 と入れた。タスクは完了 | しない。合計が 0 時間になる | する |
| 割り当て率に 0% と入れた。実績作業時間は空白か 0 | しない。合計が 0 時間になる | する |

- **担当から勝手に外されるのか**: GRS の中では外れません。MSPDI の中だけ、そのタスクの担当に名前が出ません。
- **実績を入れていなくても外されるのか**: 外れません。外れるのは、PM が 0 と入れて、合計が 0 時間になった時だけです。
- **なぜ出力しないのか**: GRS が 0 時間の担当を書くと、MSP は、完了したタスクに 80 時間・240,000 円を足しました。

| | 日本語 | English |
|:---|:---|:---|
| ⚠️ 4 | 作業時間と費用は、標準単価・割り当て率・実績作業時間から簡易的に計算した値を出力します。特に、タスクへの途中参加・休日出勤・残業の計算は、他のソフトと異なる場合があります。詳細はヘルプを参照してください。 | Work and costs are exported as simplified calculations from the standard rate, assignment percentage, and actual work. The results may differ from other software, especially for assignees who join a task midway, holiday work, and overtime. See Help for details. |
| ⚠️ 8 | 進行中のタスクの実績最終日は、他のソフトの自動スケジュール機能で、次の稼働日の朝まで移動する場合があります。実績作業時間と実績費用も、少し変わる場合があります。 | Automatic scheduling in other software may move the Actual Stop of a task in progress to as late as the morning of the next working day. The actual work and actual cost may also change slightly. |
| ⚠️ 10 | 作業時間（実績と残りの合計）が 0 時間の担当は、そのタスクの担当として出力しません。担当名は、担当の一覧にだけ出力します。実績作業時間が空白の担当は、GRS が計算した作業時間で出力します。GRS の中の担当は変わりません。 | Assignees whose total work (actual plus remaining) is 0 hours are not exported as assignees of the task. The names of these assignees appear only in the resource list. Assignees with blank actual work are exported with the work that GRS calculates. The assignees in GRS do not change. |

- GRS のヘルプには、計算の式と、途中参加・休日出勤・残業の入れ方を書きます。

***

## 答えが要らない事

**GRS の書き方と読み方の直し**。違うと思う行があれば、「自由」に書いてください。

- GRS は、全部のタスクに残りの期間を書きます。GRS が書かないと、MSP は 50% を 25% に変えます。
- GRS は、着手した直後のタスクに、実績の期間 0 と、残りの期間の全部を書きます。
- GRS は、完了したタスクに、残りの期間 0 を書きます。
- GRS は、全部のタスクに、使うカレンダーの番号（`CalendarUID`）を書きます。GRS が書かないと、MSP は途中の祝日を数えず、終了日を延ばします。GRS は、担当のカレンダーを使わない印（`IgnoreResourceCalendar` = 1）も書きます。
- GRS は、0:00 に終わる日時を、翌日の `00:00:00` と書きます。
- GRS は、MSPDI を読む時に、実績最終日のすぐ次の稼働時間に再開するタスクを、進行中として読みます。

**費用と請求の書き方（β の後）**

- GRS は、費用を担当ごとの割り当てにだけ書きます。GRS がタスクにも費用を書くと、MSP は 40,000 円を 80,000 円と数えます。
- GRS は、担当の割合を「作業時間 ÷ 担当が働く期間」で書きます。利用者が割り当て率より多い実績を入れても、GRS は実績を削りません。
- GRS は、残りの作業が無い担当の日付を、実績の期間にします。「田中（休日）」の 10 時間も、MSP は変えませんでした。
- GRS は、請負金額の 0 円と空白を、別の値として GRS JSON に保存します。MSP は、保存する時に 0 円を空白に変えます。
- GRS は、費用を円に丸めず、計算した値（例: 87,991.2 円）のまま書きます。
- GRS は、単価・割り当て率・実績作業時間を 1 つも入れていない文書では、了承の画面を出しません。
- P6 の実物では、まだ試していません。P6 で確かめるまで、GRS は「P6 で請求に使える」と案内しません。

***

## 自由

回答:
