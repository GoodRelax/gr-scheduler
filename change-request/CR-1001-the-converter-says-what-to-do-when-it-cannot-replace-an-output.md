# CR-1001 —— 変換のコマンドは、出力を置き換えられないときに次にする事を伝える

> 状態　仕様・コード・試験を足した。リリースノートの文は本書の 4 節に置いた（次の版の原稿がまだ無い）。
>
> 根拠　BGQA171 の問 1・問 2・問 7 の a（2027-01-02）。問 1 に足す 1 行は、BGQA171 の問 4 の a。
>
> 土台　develop の `9bfe7d220`。
>
> 仕様　`tools/grs-json-converter/spec/grs-json-converter-spec-ja.md`（GRS 本体の仕様とは別の仕様書）

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-1` —— 前に変換したスケジュールを置き換えられないとき、利用者が前の出力の無事を知り、次にする事を知る。

### ② レビュー観点のどの条項を当て、何が出たか

- R3（エラーハンドリング）—— 前の文は OS の訳だけを出し、次にする事が伝わらなかった。
- R1b（EARS）—— 2 つの文と、ほかの訳の文を、`JCR-51`〜`JCR-53` の 3 つの要求に分けた。
- R6（網羅）—— `EPERM`・`EACCES`・`EBUSY`、Windows でない `EBUSY`、グループだけを付けられない失敗を試験した。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— 「ほかのプログラムが開いているかもしれない」の文は、Windows で、前の出力があり、名を替えるところが `EPERM`・`EACCES`・`EBUSY` で失敗したときだけ出す。
- 決定 2 —— 「ほかの利用者が持ち主」の文は、前の出力の所有者がコマンドを動かす人と違い、所有者を付けるところが `EPERM` で失敗したときだけ出す。所有者が同じでグループだけを付けられないときは、今の文のままにする。
- 決定 3 —— ほかの人の出力が読み取り専用のとき（`JCR-49`）は、今の文のままにする。BGQA171 の問 7 の場面は、だれでも書き込める出力である。

---

## 1. どの失敗でどの文を出すか

| 失敗の場所 | 条件 | 文 | 要求・場面 |
| --- | --- | --- | --- |
| 一時ファイルの名を出力の名に替える | Windows、`EPERM`・`EACCES`・`EBUSY` | `could not be replaced; another program may have the file open. …` | `JCR-51`・`SCN-953` |
| 新しい出力に所有者を付ける | 所有者が別の利用者、`EPERM` | `could not be replaced; another user owns the file. …` | `JCR-52`・`SCN-954` |
| ほかのすべて | — | `could not be written: {OS の訳}`（今のまま） | `JCR-53`・`SCN-955` |

断る条件、終了コード、前の出力を残す動きは変えない。

## 2. 影響

本体のグラフはコンバーターの仕様を読まないので、仕様の中の行の引き方を手で辿った。

| 変える行 | 届く行 | 確かめ方 |
| --- | --- | --- |
| `JCR-51`・`JCR-52`・`JCR-53`（新） | `JCR-25`・`JCR-46`・`JCR-48`・`JCR-27` | `SCN-953`〜`SCN-955` |

- 生成物 —— `grs-json-convert.mjs` のコードは、変換ページ、中継のプラグイン、`gr-scheduler-cli.mjs` のどれにも入らない。ただし `tools/artifact-versions.json` の `grSchedulerRelayInputs` が `tools/grs-json-converter` のフォルダ全体を数えるので、検査 85 は本 CR の PR で赤になる。前の `CR-989` と同じく、本 CR の PR は版の時刻と束を変えない。取り込むときに統合役が `node tools/artifact_versions.mjs bump grSchedulerRelay` を回し、束を組み直す。
- 試験の書き換え —— `SCN-903` は Windows、`SCN-931` は Linux と名指し、新しい文を待つようにした。前の出力を残すことの確かめは変えていない。

## 3. 確かめていないこと

- Windows の実機で、ほかのプログラムが前の出力を開いたままの動きは、確かめていない。試験は OS の名と失敗を差し込んで確かめた。
- Linux で、本当に別の利用者が持つファイルでの動きは、確かめの席が root でない利用者で動かして確かめた（持ち主の文が出て、前の出力が残る）。本 CR の試験は失敗を差し込んで確かめる。Mac の実機では試していない。

## 4. リリースノートに足す文

次の版の原稿は `docs/release-notes/` にまだ無い（最新は `Beta-20261220T190632Z`、公開済み）。版の名はリリースのときに `tools/release_version.mjs` が決めるので、原稿は作らない。置き場の案: `docs/development-rules/10-versions.md` の 2.1 節の段 2 で次の版の 2 本を書くときに、下の行を `-ja.md` の「わかっている制約」と `.md` の「Known limits」に足す。足す位置は、前の版で節の最後にある「残っている項目は引継書と変更要求にある」の行の前である。

7 行目（プロジェクトの UID）は、BGQA171 の問 4 の直しが β に入るときだけ載せる。

### わかっている制約

- GRS は、編集中の変更を自動では保存しない。ブラウザーが異常終了すると、最後に保存した後の変更が消える。AI が GoodRelax Scheduler Relay を通してスケジュールを編集しているときも同じである。こまめに保存すること。
- タイムゾーンの違うファイルを合流させると、GRS は、日付が 1984 年 1 月 1 日より前か 2149 年 12 月 31 日より後にずれたタスクを、配下のタスクと一緒に外す。外したタスクの名前はインポート結果に並ぶが、外したタスクにつながっていた依存線が消えたことは、インポート結果に出ない。
- MS Project の XML ファイルには、「2027-01-04T08:00:00+09:00」のように時差（+09:00）の付いた日時を持つものがある。PC とタイムゾーンの違う文書に合流させると、実績期間が 0 分のタスクの実績最終日の時刻がずれるか、予定バーの両端の斜めの部分が短くなるか、GRS がファイルを断ることがある。PC と文書のタイムゾーンが同じなら起きない。
- 非稼働日に始まるか終わるタスクのあるスケジュールを全体日程シフトで移すと、先行のタスクの終了が後続のタスクの開始より遅くなることと、タスクの長さが 0 になることがある。「元に戻す」1 回で、移す前のスケジュールに戻せる。
- 約 1 万件のタスクをすべて選んでバーをドラッグすると、GRS の画面がしばらく止まることがある。
- GoodRelax は、Mac の実機で GRS の画面と操作を確かめていない。
- GRS で新しく作ったファイルには、プロジェクトの UID が無い。プロジェクトの UID が無いファイルを 2 つ以上合流させた文書に、同じファイルをもう一度合流させると、GRS がどのファイルのタスクか見分けられず、開いたファイルのタスクを新しいタスクとして追加することがある。余分なタスクになったときは、「元に戻す」で合流の前に戻せる。

### Known limits

- GRS does not save your edits automatically. If the browser crashes, you lose the edits made since the last save. The same applies when an AI edits the schedule through GoodRelax Scheduler Relay. Save often.
- When you merge a file from a different time zone, GRS leaves out every task whose dates move before January 1, 1984 or after December 31, 2149, together with the child tasks. The Import Report lists the names of the tasks left out, but does not list the dependency lines removed with the tasks.
- Some XML files for MS Project hold dates and times with a UTC offset, such as 2027-01-04T08:00:00+09:00. If you merge such a file into a document whose time zone differs from the time zone of your PC, GRS can shift the time of the Actual Stop of a task with an Actual Duration of 0 minutes, shorten the slanted ends of a Plan Bar, or refuse the file. The problem does not occur when the document and your PC use the same time zone.
- If a task starts or finishes on a non-working day, moving the schedule with the Whole Schedule Shift can make a predecessor finish after the successor starts, or can make the length of a task 0. One Undo brings the schedule back.
- If you select all the tasks of a schedule with about 10,000 tasks and drag a bar, the GRS screen can stop responding for a while.
- GoodRelax has not checked the screens and the operation of GRS on a real Mac.
- New files created in GRS have no Project UID. If a document already holds two or more merged files without a Project UID and you merge one of the files again, GRS sometimes cannot tell which file the matching tasks came from, and adds the tasks of the opened file as new tasks. If you do not need the new tasks, use Undo to go back to before the merge.

## 後の CR

- `grs-json-convert.mjs` の 5 行目の注の要求の範囲（`JCR-44 to JCR-50`）を `JCR-53` までに直す。
- ほかの人の出力に自分が書き込めないとき（権限 644 など）は、今の `could not be written:` の文が出る。`JCR-52` と同じ案内を出すかを、持ち主に問う（決定 3）。
- 文の「the file」は、行の頭の入力のファイルとも読める。`delete the previous output` にするかを問う。
- ほかの人のファイルを削除する前に、所有者に聞く一言を足すかを問う。
- Windows で、フォルダのアクセス権が置き換えを禁じるときも、「ほかのプログラムが開いているかもしれない」の文が出ると見込む（推測。実機では試していない）。

## 5. 台帳に写す文（書くのは統合役）

- `rulings.md` —— BGQA171 の問 1 の a: リリースノートの制約 6 行を日英とも載せる（文は `CR-1001` の 4 節）。問 2 の a: Windows で変換の出力を置き換えられないときの文に、閉じてやり直すことと、前の出力が無事なことを書く。問 7 の a: ほかの人の出力の置き換えは断ったままにし、訳と次にする事を書く。
- `changelog.md` —— 変換のコマンドは、出力を置き換えられないときに、訳と次にする事を伝える（`JCR-51`〜`JCR-53`、`CR-1001`）。
- `handoff.md` —— 次の版のリリースノートに、`CR-1001` の 4 節の行を足す。
