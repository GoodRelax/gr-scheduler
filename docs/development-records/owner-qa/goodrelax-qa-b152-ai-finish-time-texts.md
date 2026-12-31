BGQA152
# AI 向けの文と、古いファイルの変換の決まり

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0 ✅

裁定の正本: `docs/development-records/rulings.md` の JDG-5073〜JDG-5076（2026-12-31、統合役が記録した）。

作成 2026-12-31（JST）。チャットの問い 3/3 を書き直し、チャットに出した語の確かめと、変換の問いを足した票です。

4 つとも勧めのとおりでよければ、問 1 の回答に「全部 a」と書くだけで済みます。

| 問い | 決める事 | 勧め |
|:---|:---|:---|
| 問 1 | AI に渡す説明文 5 つを直してよいか | a 案のとおり直す |
| 問 2 | 古いファイルの変換で、日付だけの 1/8 のマイルストーン・期限・基準日も 1/9 の 0:00 にしてよいか | a タスクの終了と同じにする |
| 問 3 | 変換した時に出す英語の知らせ 2 つは、案の文でよいか | a 案のとおり |
| 問 4 | AI だけが読む 4 つの名は今のままにし、2 つの意味の文を直してよいか | a 勧めのとおり |

## ✅ 問 1. AI に渡す説明文を、次の文 1〜文 5 に直してよいか

### 何が困るのか

GRS は、AI がスケジュールのファイル（GRS JSON）を書く時に読む説明文を持っています。既定の終了時刻が 0:00 のスケジュールでは、次の版の GRS は MS Project と同じく、1/8 の 0:00 を 1/8 の日付として見せます（BGQA124 の問 11 で a に決まった事）。今の説明文は古い決まりのままなので、AI が従うとマイルストーン・期限・基準日が 1 日後ろに入ります。

| AI が書きたい物 | 正しい値 | 今の説明文が教える値 | 今の説明文に従った結果 |
|:---|:---|:---|:---|
| 1/6 から 1/8 まで続くタスクの終了 | 1/9 の 0:00 | 1/9 の 0:00 | 正しく入る |
| 1/8 のマイルストーン | 1/8 の 0:00 | 1/9 の 0:00 | **1/9 に入る** |
| 1/8 の期限、1/8 の基準日 | 1/8 の 0:00 | 1/9 の 0:00 | **1/9 に入る** |

直した後の見え方は、次のとおりです（`=` はタスクのバー、`◆` はマイルストーン）。

```text
1/6      1/7      1/8      1/9
|--------|--------|--------|--------|
|==========================|           終了が 1/9 の 0:00 のタスク: 1/8 まで続く
|=================|                    終了が 1/8 の 0:00 のタスク: 1/7 で終わる
                  ◆                    1/8 の 0:00 のマイルストーン: 1/8 に入る
```

### 直す文の中身

文の案は Codex が書き、設計担当者が決まりに照らして直しました。文 1・文 2・文 3・文 5 は、同じ 3 つの事を言います。どれも、既定の終了時刻が 0:00 のスケジュールだけの話です。既定の終了時刻が 17:00 のスケジュールの書き方は変えません。

1. タスクの終了は、最後の日の翌日の 0:00 と書く。実績終了日・実績最終日・前回予定の終了も同じ。
2. タスクの終了を 1/8 の 0:00 と書くと、バーは 1/7 で終わる。
3. マイルストーンの日付・期限・基準日には、翌日を使わない。

例の日付は、AI が形を取り違えないように、AI が実際に書く形（`2027-01-08T00:00:00`）で示します。

### 文 1. 公開の案内文（日本語）

置き場: `docs/guides/schedule-to-grs-json/prompt-ja.md`。GRS の中の案内文（画像から GRS JSON を作る時の文）も同じ文にします。

| 今の文 | 案 |
|:---|:---|
| 終了時刻が 00:00:00 のとき、AI は日 D の終わりを翌日の 00:00:00 と書く。 | project.defaultFinishTime が 00:00:00 のとき、AI はタスクの finish・actualFinish・actualStop を、仕事を含む最後の日の翌日の 00:00:00 と書く。例えば、2027-01-08 まで続くタスクの finish は 2027-01-09T00:00:00 である。finish を 2027-01-08T00:00:00 と書くと、タスクのバーは 2027-01-07 で終わる。マイルストーンのすべての日付、deadline、project.statusDate には、AI は翌日を使わない。例えば、2027-01-08 のマイルストーンの start と finish は 2027-01-08T00:00:00 である。 |

### 文 2. 公開の案内文（英語）

置き場: `docs/guides/schedule-to-grs-json/prompt-en.md`。GRS の中の案内文の英語も同じ文にします。日本語の意味は、文 1 と同じです。

| 今の文 | 案 |
|:---|:---|
| When the finish time is 00:00:00, the AI writes the end of day D as 00:00:00 on the following day. | When project.defaultFinishTime is 00:00:00, the AI writes finish, actualFinish and actualStop of a task as 00:00:00 on the day after the last day that the work covers. For example, a task that runs through 2027-01-08 has the finish 2027-01-09T00:00:00. A finish of 2027-01-08T00:00:00 ends the task bar on 2027-01-07. For every date of a milestone, for deadline and for project.statusDate, the AI does not use the next day. For example, a milestone on 2027-01-08 has the start and the finish 2027-01-08T00:00:00. |

### 文 3. AI が書く前に読む注意: 終了の書き方（英語だけ）

置き場: GRS JSON の注意書き（`schemaNotes`）。段落の始めの 2 文（時刻を必ず書く事と、17:00 の例）は変えません。

| 今の文 | 案 |
|:---|:---|
| When project.defaultFinishTime is 00:00:00, GRS reads midnight on the day after D as the end of D for finish, actualFinish, actualStop, deadline, project.statusDate and a baseline finish. The same rule covers start and actualStart on a milestone. GRS reads plannedResume on the start side. | When project.defaultFinishTime is 00:00:00, write finish, actualFinish, actualStop and the baseline finish of a task as 00:00:00 on the day after the last day that the work covers. For example, a task that runs through 2027-01-08 has the finish 2027-01-09T00:00:00. A finish of 2027-01-08T00:00:00 ends the task bar on 2027-01-07. For every date of a milestone, for deadline and for project.statusDate, do not use the next day. For example, a milestone on 2027-01-08 has the start and the finish 2027-01-08T00:00:00. |

日本語の意味: 文 1 と同じ。前回予定の終了も、タスクの終了と同じに書く。

### 文 4. AI が書く前に読む注意: 基準日線とイナズマ線の位置（英語だけ）

置き場: 文 3 の次の段落。この文だけは、日だけを見せるすべてのスケジュールの話です。段落の始めの 1 文は変えません。

| 今の文 | 案 |
|:---|:---|
| When the document shows the time of day, GRS draws the status line and the progress line at the time the status date holds; when the document shows days only, GRS draws both lines at the day that the status date ends (00:00:00 ends the day before). | When the document shows the time of day, GRS draws the status line and the progress line at the exact time of project.statusDate. When the document shows days only, GRS draws both lines at an edge of the day column of project.statusDate: at the left edge when the time is exactly 00:00:00, and at the right edge when the time is later. For example, 2027-01-08T00:00:00 is the left edge of the 2027-01-08 column, and 2027-01-08T17:00:00 is the right edge of the 2027-01-08 column. |

日本語の意味: 時刻を見せるスケジュールでは、基準日の時刻ちょうどの位置に 2 本の線を引く。日だけを見せるスケジュールでは、基準日の列の端に引く。ちょうど 0:00 なら左の端、0:00 より後なら右の端。例えば、1/8 の 0:00 は 1/8 の列の左の端、1/8 の 17:00 は 1/8 の列の右の端。

### 文 5. GRS JSON の項目「既定の終了時刻」の説明（英語だけ）

置き場: GRS JSON のスキーマの `defaultFinishTime`。説明の始めの 2 文は変えません。

| 今の文 | 案 |
|:---|:---|
| When defaultFinishTime is 00:00:00, GRS writes the end of day D as 00:00:00 on the next day and reads the instant as the end of D. | When defaultFinishTime is 00:00:00, write finish, actualFinish, actualStop and BaselineTask.finish of a task as 00:00:00 on the day after the last day that the work covers. For example, a task that runs through 2027-01-08 has the finish 2027-01-09T00:00:00. A finish of 2027-01-08T00:00:00 ends the task bar on 2027-01-07. For every date of a milestone, for deadline and for statusDate, do not use the next day. For example, a milestone on 2027-01-08 has the start and the finish 2027-01-08T00:00:00. |

日本語の意味: 文 3 と同じ。

### 問 1 の選択肢

| 選択肢 | 中身 |
|:---|:---|
| **a（推奨）文 1〜文 5 を案のとおり直す** | 次の版の GRS と、AI への説明が合う。AI が書いたマイルストーン・期限・基準日が、正しい日に入る |
| b 直したい文がある | 文の番号と、直したい所を書く。ほかの文は案のとおり直す |

回答:a

## ✅ 問 2. 古いファイルの変換で、日付だけの 1/8 のマイルストーン・期限・基準日も、1/9 の 0:00 にしてよいか

**古いファイルを変換する時だけの話です。** 問 1 と逆に見えますが、相手が違います。

| 問い | 相手 | 1/8 のマイルストーン |
|:---|:---|:---|
| 問 1 | AI がこれから書く、次の版のファイル | 1/8 の 0:00 と書く |
| 問 2 | 公開中の β 版のファイルで、時刻が無く `2027-01-08` とだけ書いてある物 | 公開中の β 版は 1/8 の終わりと読んでいた。1/8 の終わりは 1/9 の 0:00 |

場面: 既定の終了時刻が 0:00 で、1 日の稼働が 24:00 まで続くスケジュールを、変換のページで次の版の形に変えます。タスクの終了は、長さを守るために 1/9 の 0:00 へ変えると決まっています（BGQA151 の問 2 の a）。残るのは、長さの無いマイルストーン・期限・基準日です。稼働も既定の終了時刻も 17:00 までのスケジュールは、どちらを選んでも変わりません。

変換した後の見え方（`=` は先行のタスクのバー、`◆` は同じ 1/8 に終わるマイルストーン）:

```text
1/6      1/7      1/8      1/9
|--------|--------|--------|--------|
|==========================|           先行のタスク: 1/8 まで続く（終了は 1/9 の 0:00）
                           ◆           a: 1/9 の 0:00。先行の終わりと同じ時刻
                  ◆                    b: 1/8 の 0:00。先行の終わりより 1 日前
```

| 物 | 公開中の β 版の見え方 | a の後 | b の後 |
|:---|:---|:---|:---|
| 1/8 のマイルストーンの日付 | 1/8（時刻を見せると 1/9 0:00） | **1/9** | 1/8 |
| 先行のタスクとの順 | 合っている | 合っている | **マイルストーンが先行より前になり、GRS が矛盾として知らせる** |
| 1/8 の基準日での遅れの判定 | 1/8 の仕事まで見る | 1/8 の仕事まで見る | **1/7 の仕事までしか見ない** |

| 選択肢 | 中身 |
|:---|:---|
| **a（推奨）タスクの終了と同じに、1/9 の 0:00 にする** | 先行との順と、遅れの判定が、公開中の β 版と同じに保たれる。弱い所は 2 つ。見える日付が 1/8 から 1/9 に変わる。`2027-01-08T00:00:00` と時刻まで書いてあるマイルストーンは 1/8 のまま残るので、公開中の β 版で並んでいた 2 つが 1 日離れる |
| b 1/8 の 0:00 にする | 見える日付は 1/8 のまま変わらない。先行との矛盾が新しく出て、遅れの判定が 1 日ずれる |

次の版の列は、仕様からの見込みです。次の版の画面では、まだ確かめていません。

回答:a  ※これはGRSやGRS Relay, GRS CLIの仕様じゃないよね？  GRS JSONバージョン変換ツールの仕様だよね？

## ✅ 問 3. 変換した時に出す英語の知らせ 2 つは、次の文でよいか

出る場面: 変換のページが、問 2 と BGQA151 の問 2 の決まりで時刻を書いた時。知らせは英語だけで、1 つ目の後ろには件数とタスクの番号（UID）が付きます。問 2 で b を選んだ時は、設計担当者が 2 つの文を b に合わせて直し、もう一度見せます。

**知らせ 1: タスクとマイルストーンの日付**

> The finish or another end date of a task, or a date of a milestone, had no time. The converter wrote the time when the published beta ended the day, so the length of the task stays the same. If the written time is 00:00 of the next day, GRS shows the next day as the date

日本語の意味: タスクの終了か、ほかの終わりの日か、マイルストーンの日付に、時刻が無かった。変換は、公開中の β 版が日の終わりとした時刻を書いたので、タスクの長さは変わらない。書いた時刻が翌日の 0:00 のとき、GRS は翌日の日付を見せる。

**知らせ 2: 基準日**

> The status date had no time. The converter wrote the time when the published beta ended the day. If the written time is 00:00 of the next day, GRS shows the next day as the date

日本語の意味: 基準日に時刻が無かった。変換は、公開中の β 版が日の終わりとした時刻を書いた。書いた時刻が翌日の 0:00 のとき、GRS は翌日の日付を見せる。

| 選択肢 | 中身 |
|:---|:---|
| **a（推奨）2 つとも案のとおり** | BGQA151 で見せた文に、マイルストーンを足し、「that day」「that time」を「the day」「the written time」に替えた |
| b 直したい文がある | 知らせの番号と、直したい所を書く |

回答:a

## ✅ 問 4. AI だけが読む 4 つの名は今のままにし、2 つの意味の文を直してよいか

4 つとも、GRS が開いているファイルを AI が読み直す命令（`reopenFile`）で使う名です。画面には出ません。

| 名 | 意味 | 勧め |
|:---|:---|:---|
| 1. `unsavedEditsExist` | 保存していない編集があるので、GRS が断る | 名はそのまま、意味の文を直す |
| 2. `openedFileUnreadable` | ファイルが消えた、壊れているなどで全部を読めず、GRS が断る | 名はそのまま、意味の文に 1 文を足す |
| 3. `canDiscardUnsavedEdits` | 保存していない編集を捨ててよいか。AI が人に聞いてから渡す | 名も文もそのまま |
| 4. `noOpenedFile` | 読み直すファイルが無いので、GRS が断る | 名も文もそのまま |

**1 の意味の文を直す。** 今の文は、だれが渡すのかを書いていません。

| 言語 | 今の文 | 案 |
|:---|:---|:---|
| 日本語 | ページに未保存の編集があり、canDiscardUnsavedEdits が真で渡されていないか、人に聞くもとになった拒否の後に文書が変わった。 | ページに未保存の編集がある。AI が canDiscardUnsavedEdits に真を渡さなかったか、GRS が unsavedEditsExist で断った後に文書が変わった。 |
| 英語 | The GRS page holds unsaved edits, and canDiscardUnsavedEdits true was not given, or the document changed after the refusal that the caller asked the person about. | The GRS page holds unsaved edits. Either the caller did not pass canDiscardUnsavedEdits true, or the document changed after GRS refused with unsavedEditsExist. |

**2 の意味の文に 1 文を足す。** GoodRelax Scheduler Command Line Interface（GRS をコマンドで動かす道具）も同じ名で断りますが、人がファイルを開かないので、今の文が当たりません。

| 言語 | 今の文（残す） | 後ろに足す文 |
|:---|:---|:---|
| 日本語 | 人が開いたファイルの全部を GRS が読めなかった。ファイルが消えたか、動いたか、空か、書きかけか、壊れた所がある。 | GoodRelax Scheduler Command Line Interface では、AI が命令で指定した日程のファイルを指す。 |
| 英語 | GRS could not read the whole file that the person opened: the file is gone, moved, empty, half written, or broken in some places. | In GoodRelax Scheduler Command Line Interface, the file is the schedule file that the caller names. |

| 選択肢 | 中身 |
|:---|:---|
| **a（推奨）全部勧めのとおり** | 4 つの名は変えず、1 と 2 の意味の文を直す |
| b 直したい物がある | 番号と、直したい言葉を書く。ほかは勧めのとおりにする |

回答:a

## 自由欄

回答:
