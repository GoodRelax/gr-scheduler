BGQA157
# スキーマの説明の文を見る（全部を 1 枚にまとめた版）

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0 ✅

裁定の正本: `docs/development-records/rulings.md` の JDG-5102〜JDG-5104（2027-01-01、統合役が記録した）。

🔄 *作成 2027-01-01 01:12、更新 02:21（JST）／BGQA157*

🔄 *問 1〜8 の答えを受け取った。決まった文を、スキーマを直す担当に渡した。問 8-2 の答えも受け取った。*

## 決まったこと

| 問い | 決定 | オーナーの言葉 |
|:---|:---|:---|
| 説明を見る順番 | BGQA156 の決定を説明の文に当ててから見る | 「説明の変化点のレビューはこれまでの裁定内容に合わせてスキーマの説明文を変えてから。」（2027-01-01 01:18） |
| 🔄 *問 1. 実績の 3 つのキー* | 🔄 *今の文のまま* | 🔄 *「a」* |
| 🔄 *問 2. タスク全体の説明* | 🔄 *進み具合の 5 つのキーの名前を並べる* | 🔄 *「a」* |
| 🔄 *問 3. `isSuspended`* | 🔄 *中断が MSPDI に残らず、読み直すと進行中になる事を書く* | 🔄 *「a」* |
| 🔄 *問 4. `importSessionId`* | 🔄 *2 文目からの id を、キーの名前に替えた。最後の文: The id of the last merge whose file contained the task. GRS makes one new importSessionId for each merge, so tasks from the same merge have the same importSessionId. GRS writes importSessionId but does not read importSessionId.* | 🔄 *「a」「★冒頭の the id はキーの説明とわかるが、それ以降のIDは何のIDか分からない。」* |
| 🔄 *問 5. BGQA156 に合わせた 10 か所* | 🔄 *直した文にする* | 🔄 *「a」* |
| 🔄 *問 6. 斜めの長さの説明* | 🔄 *短くし、「GRS refuses a larger sum」も消した。最後の文（開始の方）: The Start Slope in elapsed minutes: GRS slants the start edge of the Plan Bar inward, from start toward finish, to mark a start that is not firm, without changing the schedule. Elapsed minutes count nights, weekends and holidays, so 1 day is 1440 minutes. startSlopeElapsedMinutes plus finishSlopeElapsedMinutes must not exceed the elapsed minutes from start to finish. GRS draws a slope only on a rectangle or a chevron. Omit the key when the start has no slope: on a chevron, 0 draws a flat start edge, and an omitted key keeps the usual notch.* | 🔄 *「a さらに★を参照。」「★ 超える..断るの文は自明なので削除。」* |
| 🔄 *問 7. 意味が落ちた文と読みにくい文* | 🔄 *4 か所とも直す* | 🔄 *「a」* |
| 🔄 *問 8. 残りの説明* | 🔄 *後の文にする。ただし、条件に合わない 8 か所を問 8-2 で見せる* | 🔄 *「a ★ b-1 晩から変更ないってことならOK。 一度俺が見たやつでしょ？」* |

## 🔄 *問 8*

### 🔄 *✅ 問 8-2. 次の 8 か所は、1b から中身が変わった。この文でよいか*

🔄 *「1b 版から変更がなく、一度見た物なら OK」と読んだ。確かめると、8 か所が条件に合わなかった。*

- 🔄 *言い回しだけを直した 49 件は、1b と意味が同じである。*
- 🔄 *BGQA154 の時に足した 50 件は、BGQA154 の票に全部載っていた。*
- 🔄 *次の 8 か所は、1b から中身が変わっていて、票で見せた記録を見つけられなかった。先頭の説明が 2 か所、キーなどの説明が 6 か所である。*

🔄 *先頭の説明:*

| 前の文 | 後の文 | 後の文の訳 |
|:---|:---|:---|
| Actual date-times are the authoritative source of task progress. GRS decides from the actual date-times of a task, together with resume and resumeValid, whether the task is not started, in progress, suspended, or finished. GRS recalculates percentComplete from those date-times when GRS opens a GRS JSON file. | GRS uses actualStop, plannedResume and isSuspended for task progress.<br>GRS derives task progress from actualStart, actualStop, actualFinish, isSuspended and plannedResume. GRS calculates the actual to planned duration percentage for display and API queries only. | GRS は、タスクの進み具合に actualStop・plannedResume・isSuspended を使う。<br>GRS は、タスクの進み具合を actualStart・actualStop・actualFinish・isSuspended・plannedResume から導く。GRS は、予実期間比を、画面の表示と API の問い合わせのためだけに計算する。 |
| 無し | A key whose name ends in Px holds a length in screen pixels (CSS pixels).<br>A key whose name ends in Percent holds a percentage.<br>A key whose name ends in Ratio holds a scale factor, where 1 means the same size. | 名前が Px で終わるキーは、画面のピクセル（CSS ピクセル）の長さを持つ。<br>名前が Percent で終わるキーは、% を持つ。<br>名前が Ratio で終わるキーは、倍率を持つ。1 は同じ大きさを表す。 |

🔄 *キーなどの説明（`defaultFinishTime` は、始めの 2 文だけがまだ見せていない文である。`aiUsageNote` は、キーと画面の言葉だけが決まっていた）:*

| キー | 前の文 | 後の文 | 後の文の訳 |
|:---|:---|:---|:---|
| `Project.defaultFinishTime` | GRS gives this time of day to a finish that GRS sets by the day and to a milestone start, and uses 17:00:00 when the key is absent. | GRS uses defaultFinishTime (default 17:00:00) for day-only values of Task.finish, BaselineTask.finish, actualFinish, actualStop, deadline and statusDate. For milestones the rule also covers start, actualStart and plannedResume. When defaultFinishTime is 00:00:00, write finish, actualFinish, actualStop and BaselineTask.finish of a task as 00:00:00 on the day after the last day that the work covers. For example, a task that runs through 2027-01-08 has the finish 2027-01-09T00:00:00. A finish of 2027-01-08T00:00:00 ends the task bar on 2027-01-07. For every date of a milestone, for deadline and for statusDate, do not use the next day. For example, a milestone on 2027-01-08 has the start and the finish 2027-01-08T00:00:00. | GRS は、日だけで決めた Task.finish、BaselineTask.finish、actualFinish、actualStop、deadline、statusDate に、defaultFinishTime（既定 17:00:00）を使う。マイルストーンでは start、actualStart、plannedResume にも同じ決まりを使う。defaultFinishTime が 00:00:00 の時は、タスクの finish、actualFinish、actualStop、BaselineTask.finish を、作業の最後の日の次の日の 00:00:00 と書く。例: 2027-01-08 まで続くタスクの finish は 2027-01-09T00:00:00。finish を 2027-01-08T00:00:00 と書くと、タスクのバーは 2027-01-07 で終わる。マイルストーンのすべての日付、deadline、statusDate には、次の日を使わない。例: 2027-01-08 のマイルストーンの start と finish は 2027-01-08T00:00:00。 |
| `WorkingTime.toTime` | 00:00:00 means 24:00, the end of the day. | 00:00:00 means 24:00, the end of the day. A working time from 00:00:00 to 00:00:00 covers the whole day, so a calendar that works around the clock gives each working weekday one working time from 00:00:00 to 00:00:00. | 00:00:00 は 24:00、つまり 1 日の終わりを表す。00:00:00 から 00:00:00 までの稼働時間は 1 日の全部を表すので、24 時間動くカレンダーは、稼働する曜日ごとに 00:00:00 から 00:00:00 までの稼働時間を 1 つ持つ。 |
| `ColumnFilter.column` | The same name means the same content in every table. Search Window, task table: "progressStatus", "percentComplete", "taskType", "taskName", "resourceNames", "start", "finish", "actualStart", "actualFinish", "taskGroupPath" (the path from the top level). Search Window, Comment Box table: "text", "taskGroupName" (the task group of the Leader Target), "leaderTargetDay" (the day of the Leader Target). | A column name identifies the same content across tables. The task search table and the Delay Diagnosis report use actualToPlannedDurationPercent for filtering and sorting the calculated percentage. taskGroupPath starts at the top level. taskGroupName and leaderTargetDay identify the Leader Target of a Comment Box. | 同じ列の名は、どの表でも同じ中身を指す。タスク検索の表と遅延診断のレポートは、計算した割合の絞り込みと並べ替えに actualToPlannedDurationPercent を使う。taskGroupPath は最上位から始まる。taskGroupName と leaderTargetDay は、コメントボックスの引出し先を示す。 |
| `Task.grs.aiUsageNote` | 無し | AI Usage Note for a task or milestone. Use one string for estimated and actual AI usage and charges. GRS keeps line breaks. Omit the key when the note is empty. GRS stores the text without calculations. Example: 'Estimate: 5% of the weekly limit. Actual: 7% of the weekly limit, 340,000 tokens, USD 1.20.' | タスクかマイルストーンの AI Usage Note。AI の使用量と料金の見積もりと実績を、1 つの文字列に書く。GRS は改行を保つ。メモが空なら、キーを省く。GRS は文字を計算せずに保存する。例: 「見積もり: 週の上限の 5%。実績: 週の上限の 7%、340,000 トークン、1.20 米ドル。」 |
| 🔄 *`writerBuiltAt`* | 🔄 *（前の名前は buildVersionUtc）This value serves debugging only; schemaVersionUtc tells whether GRS can read the file.* | 🔄 *The UTC time, to the second, of the build of the GRS that wrote the file. The value serves debugging only; grsJsonVersion tells whether GRS can read the file.* | 🔄 *ファイルを書いた GRS を組み立てた UTC の時刻（秒まで）。値は不具合を調べるためだけに使う。GRS がファイルを読めるかどうかは grsJsonVersion が示す。* |
| `Task.grs.passthrough` | The MSPDI values of this task that GRS does not use; GRS keeps them to write them back to MSPDI. | GRS keeps task values by MSPDI element name under the Passthrough rules. Export rules take precedence over original values. | GRS は、控えの決まりに従って、タスクの値を MSPDI の要素の名前で保つ。書き出しの決まりは、元の値より優先する。 |
| 控えの型 `Passthrough`（問 5 と問 7 で出した文のほか） | The MSPDI child elements of one entity that GRS does not use, keyed by element name. GRS writes them back to MSPDI. | GRS omits keys starting with # from MSPDI. People and AI agents must preserve such keys and values.<br>GRS uses #ImportedOutlineNumber to detect changes of parent or level and rebuilds WBS and WBSLevel for affected tasks, descendants and duplicate codes. | GRS は、# で始まるキーを MSPDI に書かない。人と AI は、# で始まるキーと値を保たなければならない。<br>GRS は、#ImportedOutlineNumber を使って、親か階層の変化を見つけ、影響を受けたタスク・その子孫・重なった番号の WBS と WBSLevel を作り直す。 |

🔄 *8 か所とも、いまのスキーマにもう入っている。直すと決まれば、2.0.0 を出す前に直せる。*

| 🔄 *選択肢* | 🔄 *内容* |
|:---|:---|
| 🔄 ***a（推奨）このまま*** | 🔄 *8 か所とも後の文にする* |
| 🔄 *b 直す所がある* | 🔄 *キーと、直したい所を書く* |

回答:a  ★初見Claudeのレビューをしたか？  名前はもういいから、説明を誤解してないか？のレビュー。 初見のSonnetに以下のテストをしてみるとか
1) スキーマについて不明点/あいまいな点はないか？
2) 説明を見ないと微妙にわからない条件でGRS JSONを書かせる  ※この時、GRS CLIはあえて使わせない。

## 自由欄

回答:
