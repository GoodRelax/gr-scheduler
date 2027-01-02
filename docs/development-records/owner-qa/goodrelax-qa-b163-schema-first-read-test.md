BGQA163
# 初見の Sonnet が誤解したスキーマの説明を直す

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0 ✅

裁定の正本: `docs/development-records/rulings.md` の JDG-5110〜JDG-5115（2027-01-01、統合役が記録した）。

作成 2027-01-01 07:35（JST）／BGQA163

BGQA157 の問 8-2 の「初見の Sonnet に以下のテストをしてみる」の結果と、直す文の案である。

## 試しの結果

GRS CLI もリポジトリも見せず、スキーマ（PR 351 の 2.0.0）と依頼だけを渡した。依頼 6 種を、別々の Sonnet が 3 回ずつ解いた（18 本）。

| 依頼 | 主な条件 | 1 回目 | 2 回目 | 3 回目 |
|:---|:---|:---|:---|:---|
| A 工場 | 24 時間の稼働、0 時区切りの終わり、節目と期限、最初の計画 | 23/23 | 23/23 | 23/23 |
| B 事務所 | 斜めの長さの上限、山形の平らな端、2 稼働日あける、引き出し線 | 24/24 | 24/24 | 24/24 |
| C 直し | 中断と再開、半分まで進んだ、`#` のキー、マージの鍵、キーを省く | 22/22 | 21/22 | 21/22 |
| D 夜間工事 | 日をまたぐ稼働時間、6 段の組織、塗らない棒 | **11/13** | **11/13** | **11/13** |
| E 直し 2 | 前の計画を残す、仕事を消す・写す、担当を替える | 19/19 | 19/19 | 19/19 |
| F 短い予定 | 要らないキーを書かない | **8/10** | **8/10** | **8/10** |

- 正解は 333 項目中 319。GRS の画面で開けたのは 18 本中 12 本。
- **開けなかった 6 本は、2 つの誤りが 3 回とも起きたものである**（D は 6 段の行、F はカレンダーなし）。どちらも、スキーマの説明に決まりが書いていないか、逆に読める文がある。
- 説明を直した案で D と F を新しい Sonnet に解かせると、6 本とも満点で、GRS で開けた。
- C の誤り 2 つは、依頼の文があいまいだったせいである。E で言い直すと 3 回とも正しく解けた。
- 0 時区切り・節目・中断・斜め・`#` のキーの説明は、誤解が 1 件もなかった。

## ✅ 問 1. カレンダーの無いファイルを GRS が断る事を書く

「できるだけ短いファイルに」と頼むと、3 回ともカレンダーを省いた。今の `calendarUid` の説明は「無ければ組み込みの月曜〜金曜のカレンダーを使う」と書いている。しかし GRS は「The file has no calendar, so GRS cannot open the file.」と出して断る。

| キー | 足す文（今の文は残す） | 訳 |
|:---|:---|:---|
| `scheduleData.calendars`（先頭に足す） | Write at least one calendar. The calendar with which GRS counts working days must have at least one weekDays item with dayWorking true. GRS refuses to open a GRS JSON file that breaks either rule. | カレンダーを 1 つ以上書く。GRS が稼働日を数えるカレンダーは、dayWorking が true の weekDays の項目を 1 つ以上持たなければならない。どちらかの決まりを破る GRS JSON ファイルを、GRS は開かない。 |
| `project.calendarUid`（末尾に足す） | The built-in calendar does not make up for a missing calendars list: GRS refuses to open a GRS JSON file without a calendar. | 組み込みのカレンダーは、calendars が無い事を補わない。GRS は、カレンダーの無い GRS JSON ファイルを開かない。 |

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）説明を直す** | 上の 2 つの文を足す。コードは変えない。解き直しは 3 回とも開けた |
| b GRS を直す | カレンダーの無いファイルも、組み込みの月曜〜金曜で開く。今の説明が正しくなる。仕様（`IV-7`）とコードの変更が要る |
| c このまま | 直さない |

回答:a

## ✅ 問 2. 行の入れ子は 5 段までと書く

6 段の組織を行にするように頼むと、3 回とも 6 段で書き、GRS が断った。段の上限は、スキーマのどの説明にも無い。

| キー | 足す文（今の文は残す） | 訳 |
|:---|:---|:---|
| `scheduleData.taskGroups`（末尾に足す） | Write at least one task group. Task groups nest to depth 5 at most, where a top-level task group has depth 1. GRS refuses to open a GRS JSON file that has no task group or a task group deeper than depth 5. | タスクグループを 1 つ以上書く。タスクグループの入れ子は深さ 5 までで、一番上のタスクグループを深さ 1 と数える。タスクグループが無いか、深さ 5 より深いタスクグループを持つ GRS JSON ファイルを、GRS は開かない。 |
| `TaskGroup.parentTaskGroupId`（末尾に足す） | The depth limit is 5. | 深さの上限は 5 である。 |

直した案では、3 回とも上の 2 段を 1 行にまとめて 5 段にした。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）説明を直す** | 上の 2 つの文を足す |
| b このまま | 直さない |

回答:a

## ✅ 問 3. 塗りも線も無いタスクを GRS が断る事を書く

試し 1 で、3 人の Sonnet が 3 人とも「塗りと線を省くと、見えない棒になるのか、既定の色が付くのか」を挙げた。実際は、GRS がファイルを断る。18 本の中に、塗りも線も省いたファイルは無かった。

| キー | 足す文（今の文は残す） | 訳 |
|:---|:---|:---|
| `TaskStyle.fill`（末尾に足す） | Write fill, stroke or both: GRS refuses to open a GRS JSON file in which a task has neither fill nor stroke. | fill か stroke か、両方を書く。fill も stroke も無いタスクを持つ GRS JSON ファイルを、GRS は開かない。 |

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）説明を直す** | 上の文を足す |
| b このまま | 誤りは起きていないので直さない |

回答:a

## ✅ 問 4. 開くときに GRS が日付を動かさない事を書く

試し 1 で、3 人とも「親の日付は GRS が子から計算するのか」「依存関係に合わせて GRS が日付を動かすのか」を挙げた。親が子より短いファイルと、依存関係に反するファイルを GRS に読ませて書き出すと、日付は 1 つも変わらなかった。

| キー | 足す文（今の文は残す） | 訳 |
|:---|:---|:---|
| `scheduleData.tasks`（末尾に足す） | When GRS opens a GRS JSON file, GRS keeps the start and the finish of every task as written: GRS does not calculate the dates of a parent task from the child tasks, and does not move a task to satisfy predecessorLinks. | GRS は、GRS JSON ファイルを開くとき、どのタスクの start と finish も書かれたとおりに保つ。GRS は、親タスクの日付を子タスクから計算せず、predecessorLinks に合わせてタスクを動かさない。 |

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）説明を直す** | 上の文を足す。書く人が日付を自分で合わせると分かる |
| b このまま | 誤りは起きていないので直さない |

回答:a

## ✅ 問 5. スキーマの検査でも、開けないファイルを見つけるか

GRS が断った 6 本は、6 本ともスキーマの検査に通った。書いた AI がスキーマで検査しても、誤りに気づけない。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）2.0.0 では説明だけ直す** | 検査は変えない。今の GRS が断るときの文も変わらない |
| b 検査も足す | `calendars` と `taskGroups` を必須にし、`fill` か `stroke` のどちらかを必須にする。段の深さはスキーマの検査では書けない。GRS が断るときの文が変わるおそれがあり、まだ確かめていない |

回答:b  書いて確かめろ。

## ✅ 問 6. ほかのあいまいな点は直さない

2 人以上の Sonnet が挙げたが、誤りを確かめられなかった点である。

| 挙がった点 | 挙げた人数 | 書いたファイルではどうだったか |
|:---|:---|:---|
| 新しい uid を 4 つのリストの通し番号にするか、`highestIssuedUid` も上げるか | 3 | 直しの 6 本とも正しい |
| 「作業中」とだけ言われたときの `actualStop` | 3 | 3 本とも状況日を書いた |
| 行の木と WBS の木の対応、`representativeTaskUid` の意味 | 3 | 誤りなし |
| `siblingIndex` と並び順のどちらが勝つか | 3 | 誤りなし |
| `#` のキーを持つタスクを消してよいか | 2 | 3 本とも正しく消した |
| 編集できる組を決めた行（`allowedEditorGroupName`）を AI が直してよいか | 2 | 試していない |
| 「半分だけ担当」のような割り当て率をどこに書くか | 2 | 試していない |
| `lagFormat` が 3・5・7 以外のときの `linkLag` の数え方 | 2 | 試していない |
| 頼まれなくても `changeLogEntries` に書き足すか | 3 | 頼まなかった依頼 E では、3 本とも書き足さなかった |
| AI が直したときの `documentStamp`・`writerBuiltAt` | 3 | 直しの 6 本で割れた。5 本は最後に直した人を AI に替え、1 本は人のまま残した。4 本は、時計が無いのに時刻を書き換えた |

`documentStamp` だけは書き方が割れた。日程の中身は変わらず、GRS で開いて直せば書き直される。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）このまま** | 直さない |
| b `documentStamp` の説明を足す | 次の回に、文の案を出す |
| c ほかの点も直す | 直したい点を書く |

回答:b

## 自由欄

回答:
