# CR-879 —— 取次が AI に、遅延診断の答えの読み方と、実績のあるタスクを動かす前に人に問うことを告げる

> 状態: ⭐ **仕様を当てた**（コードの直しは要らない —— 生成器が `mcp-tool-descriptions.json` を書き替えるだけ。6 節）。⚠️ **BGQA41 の問 1 で持ち主は「実績の開始か終了が入ったタスクを動かす前に、予定と実績をどう動かすかを人に問え」と答え、選択肢の形（予定・実績それぞれ 開始だけ／終了だけ／両方）を問い返した（2026-12-12）。案内の行をその形に直し、各々に「動かさない」を足した。持ち主は BGQA45 で a と答え、「動かさない」・実績の終了日の読み替え（進行中と中断は `stop`）・1 回だけ問う形を認めた（2026-12-12）。**2026-12-11、Projects の Designer のスレッド「β の Relay の案内と道具の説明を直す」（枝 `claude/project-thread-3c8ea4`、起点 develop `a6e65d48`）。
> 当てる裁定: `JDG-4595`（BGQA40 の問 2）・`JDG-4596`（BGQA40 の問 3）—— 持ち主の 2026-12-12（JST）の答え a（GQA は `docs/development-records/owner-qa/closed/goodrelax-qa-b40-owner-rulings.md`）。問 2: ダウンロードのページの食い違いを直す。Designer が日英の文の案を作り、持ち主が案を見てから入れる。問 3: 初見の AI が迷った 2 点を直す。Designer が AI 向けの道具の説明と、完了済みのタスクの扱いの案を作る。新しい名前や挙動の変更が要るときは案を持ち主に見せる。
> 材料: スレッド「β の Relay を初見の AI で試す」の 2026-12-08 の報告（初見の AI に「遅れているタスクを挙げて」「1 週間後ろへ動かして」を頼んだ結果）。
> 新しい ID: 無い。表・行・要求・図の数は変わらない。CR の番号は、2026-12-11 に develop `a6e65d48` の `change-request/` の最大（`CR-878`）の次を取った（`ls change-request | grep -oE "^CR-[0-9]+" | sort -t- -k2 -n | tail -1`）。開いている PR は 0 本だった（`gh api "repos/GoodRelax/gr-scheduler/pulls?state=open"`）。
> 触ってよいファイル: 本書、`docs/spec/_source/agent-api-members.json`（`AM-19` の説明・案内）、`docs/spec/spec-ch4-15.md`（`AG-12` の ⑧）、`docs/development-records/changelog.md`（1 行）、`tests/contract/cr-765-t-107-the-printed-call-shapes.contract.test.ts`（名と `AM-` の対の数 6 → 8）、それらから生成器が書く生成物（`tbl-agent-api-members.md`・`source-relations.json`・`mcp-tool-descriptions.json`・`test-inventory.md`）。⛔ `docs/download/index.html` は触らない（3 節 —— develop で直し済み）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「readDelayDiagnosis」「lateDays」「完了」「AG-12」で引いた）

| 裁定・記録 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-4595`（BGQA40 の問 2、a） | ダウンロードのページの食い違いを直す | 3 節 —— develop の `94d163f4`（PR 55、2026-12-08 16:35 UTC）が既に直していた。試しはその前の文を読んだ |
| `JDG-4596`（BGQA40 の問 3、a） | 初見の AI が迷った 2 点を直す | 1 節の 1〜3 |
| `JDG-4398`（`PN-10`） | `markerStates` を `diagnosisMarks` に、中の `row` を `taskUid` と `diagnosisMark` に改める（確定、未適用） | 本 CR は名を変えない。説明は今の名で書き、改名の波が説明も直す |
| `JDG-3285` | 外へ出す値に行 ID を使わず、変わらない名にする（`CR-851` が当てる） | `lateDays.row`・`findings.row`・`walls.row` もその波で名に変わる。本 CR の説明は行 ID を綴らず末尾の数で読ませるつなぎであり、その波で直す（4 節） |
| `CR-846` | 案内の 1 行目は `readPageUrl` | 1 行目は動かさない。足す行は書き込みの断りの行の後 |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`CH-8`（人の画面と同じ操作を、取次を通して AI エージェントへ開く）を前へ進める。初見の AI が、遅延診断の答えの行 ID（`DL-1` など）と `uid` をそのまま人に見せず、人が読める名と語で答えるようにする。人が気づかないまま、完了したタスクの予定が AI に動かされることを防ぐ。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1**（要求品質）・**R1b**（外に出る文 —— 代名詞を使わず指す物の名を書く・主語と動詞）・**`R2`**（規則の在り処が 1 つ）。
出たこと（`R2`）: 案内に何を書くかの規則は `AG-12` の ⑧ が 1 か所で持ち、文そのものは `agent-api-members.json` の案内と `AM-19` の説明が持つ。
出たこと（R1b）: 足した英語の文で it・its・this・that を指す語に使わない（レビューの指摘で「each row of that table」を「each row of the Delay Diagnosis Report table」に直した）。受け身の「row is told by …」を「the number at the end of row tells …」に直した。用語集の英語の名（Finished・Delayed・In progress・Not started・Unreliable, fix needed・Bottleneck・Bottleneck path）をそのまま使った。中断は用語集に単独の名が無いので、用語集の `Delayed` の定義と同じく小文字の suspended と書いた。
出たこと（`R2` の OKPN / OMPV、原稿のデータ要素）: 触ったデータ要素は `agent-api-members.json` の案内の英語の文と `AM-19` の説明の文だけで、キー・値・型・行 ID を足さず、変えない。OKPN: 説明が名指す `lateDays.row`・`markerStates.row` は、それぞれ 表 T-021b の場合と 表 T-315 の印の 1 種類の値だけを取る（`walls.row` が 表 T-316 の壁の種類だけを取るのと同じ形）。OMPV: 説明は値の末尾の数を並びごとに読ませ、同じ数（1〜3）が並びごとに別の意味を持つことを並びの名で分けて書いた —— 1 つの値が 1 つの並びの中で 2 つの意味を持つことはない。
出たこと（R1、検証可能性）: 6 節の Gherkin で、説明と案内に語が載ることを確かめる。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **実績の開始か終了を持つタスクを動かす前に、AI が予定と実績をそれぞれどう動かすかを人に問う（1 節の 3、BGQA41 の問 1 と BGQA45 の答え）。** 持ち主の示した 3 択（開始だけ・終了だけ・両方）に「動かさない」を予定と実績の両方に足した —— 残りの仕事だけを延ばす（予定を動かし実績は動かさない）のがいちばん多い頼みであり、「動かさない」が無いと選べない。進行中と中断の `Task` は実績の終了（`actualFinish`）を持たず、実績の最後の日は `stop` なので、実績の「終了」はその 2 つを指すと書いた。1 つの頼みで問うのは 1 回とした（タスクごとに問うと会話が膨らむ）。命令は、予定が `editTask`、実績が `setTaskProgressStatus`（進捗ステータスを保って日を書き直す）で、どちらも開始と終了を別々に書ける（`grs-commands.schema.json` で確かめた）。2 つを 1 つの `applyCommands` の束に入れるので、元に戻すのも 1 回で済む。`setTaskProgressStatus` は状態が持つ実績の日を全部求め（省くと `IV-14` で断る）、渡さない `resume` を消すので、動かさない日も渡し直すと案内に書いた（レビューの勧め）。
2. ⭐ **`GRS` のふるまいは変えない。** 完了したタスクの予定を動かす命令を `GRS` が断る案は採らない —— 人の画面では完了したタスクの予定を動かせ、`AG-5` は AI の書き込みを人と同じ検査に通す。
5. ⭐ **日程の全体を動かすときは問わない。** `shiftScheduleByMinutes`（表 T-108 の `CM-98`）と `shiftScheduleToStartDay`（`CM-99`）は実績と基準日も一緒に動かす（表 T-377 の `BS-1`、表 T-379 の `WH-7`）ので、予定と実績は離れない。行にそのことを 1 文で書いた —— 書かないと、人が「全体を 1 週間後ろへ」と頼んだときに AI が全体の移動を避け、タスクを 1 つずつ動かしてかえって基準日と実績がずれる（レビューの指摘）。
3. ⭐ **新しい名を足さない。** `lateDays` に `name` を足す案は採らない —— 答えの形が変わり `Agent API` の版が上がる。遅延診断レポートの表（`readTableRows`）が名とステータスと理由を人の語で既に持つので、説明でその道を指した。
4. ⭐ **「長い並びの一部だけを見せるときは全部の件数を言う」を `AM-19` の説明に入れ、`AG-12` の ⑧ にも上げた。** 初見の AI が一覧を 30 件で切った。`limit` の既定は件数を切らない（`0` は上限なし）ので、切ったのは AI であり、説明で告げるほかない。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | `AM-19` の説明に、`lateDays` の `row`（末尾の数 1〜3 が 表 T-021b の場合）と `markerStates` の `row`（末尾の数 1〜4 が 表 T-315 の印）の読み方、`findings` の `row` を人に見せないことを足す | `AM-19` | `docs/spec/_source/agent-api-members.json`（生成: `tbl-agent-api-members.md`・`mcp-tool-descriptions.json`） |
| 2 | `AM-19` の説明に、`uid` だけで指す並び（`lateDays`・`markerStates`・`walls`・`givenTo`・`path`）と、人にタスクを見せるときは `readTableRows` の遅延診断レポートの表か `readDocument` の `taskUids` で名を読むことを足す。長い並びの一部だけを見せるときは全部の件数を言う | `AM-19` | 同 |
| 3 | 案内に 1 行足す: 実績の開始か終了を持つタスクを動かす前に、予定と実績をそれぞれ（開始だけ・終了だけ・両方・動かさない）どう動かすかを人に問う。全体の移動（`CM-98`・`CM-99`）は実績も動かすので問わない | `AG-12` の ⑧ | 同（`mcpInstructions`） |
| 4 | `AG-12` の ⑧ に、3 の案内と 1・2 の説明を書くことを足す | `AG-12` | `docs/spec/spec-ch4-15.md` |
| 5 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

足した英語の文（AI が読む。正）:

```text
案内（書き込みの断りの行の後）:
Before you move a task that has an actual start (actualStart) or an actual finish (actualFinish), ask the person how to move the plan and how to move the actual, unless the person already said so in this conversation. For the plan, offer the start only, the finish only, both, or neither; for the actual, offer the start only, the finish only (actualFinish on a Finished task, stop on a task in progress or suspended), both, or neither. Ask once for all the tasks with an actual date in one request. Move the plan with editTask and the actual with setTaskProgressStatus, keeping the progress status, in one applyCommands batch; setTaskProgressStatus needs every actual date the progress status holds (actualStart, stop or actualFinish, and resume), the unchanged dates included. shiftScheduleByMinutes and shiftScheduleToStartDay move the actual dates and the status date together with the plan, so a shift of the whole schedule needs no question.

readDelayDiagnosis の説明（末尾）:
lateDays lists every task that is Delayed against the status date, one entry per task: uid, days (the working days of the delay) and row; the number at the end of row tells the case (1 In progress past the planned finish, 2 Not started past the planned start, 3 suspended past the planned resume date).
markerStates gives the diagnosis mark of each task; the number at the end of row tells the mark (1 Unreliable, fix needed; 2 Bottleneck; 3 Bottleneck path; 4 Delayed).
In findings, kind says contradiction, suspicion or omission, and row names the viewpoint; the person never sees row, so do not show row to the person.
lateDays, markerStates, walls, givenTo and path name a task by uid alone. To show tasks to the person, for example the Delayed tasks, read readTableRows with table delayDiagnosisReport: each row of the Delay Diagnosis Report table carries the task name, the status and the reason in the words the person sees. To list every Delayed task, pass followsScreenFiltersAndSort false, because the column filters the person set can hide rows. Otherwise read the task names with readDocument and taskUids. Show the person task names, never a uid or a row alone.
When you show only part of a long list, say how many entries the whole list holds.
```

## 2. 影響（`impact.py` と `induced.py` で測った。8 節に再現の手順）

```
誘導部分グラフ（AG-12 AM-19 T-107 T-021b T-319 FR-150）: 閉路 1（大きさ 2: AG-12 FR-150）
  → 本 CR は FR-150 を書かない。AG-12 だけを 1 度に書いた
impact.py AM-19: FR-134（生成された 01-04-requirements.md）、5.3、8.1、tbl-agent-api-members.md、
                 tbl-published-entries.md、tbl-notice-reasons.md、tbl-state-machines.md（Agent API の出来事）
                 —— どれも AM-19 の名を引くだけで、説明の文を引かない
外部契約: Agent API の呼び方（メンバの名・引数・戻り値の型）は変わらない → 版は上げない（規則 10 の 2 節）。
          GRS JSON は変わらない。道具の説明と案内の文だけが変わる。
生成: tbl-agent-api-members.md・source-relations.json（agent-api-members.json → 01-04-requirements.md の数）・
      mcp-tool-descriptions.json（案内 1 行と readDelayDiagnosis の説明）
```

⚠️ 届いた行ごとに `rulings.md` を引いた（02 の 1「測るときの注意」）: `AG-12` の ⑧ の文を止める裁定は無い。`markerStates` の改名（`JDG-4398`）は確定・未適用であり、本 CR の説明は改名の波で一緒に直る。

## 3. ダウンロードのページ（BGQA40 の問 2）—— develop で直し済み

試し（2026-12-08 16:41〜16:47 UTC）が読んだ文は、その直前の develop `94d163f4`（PR 55、16:35 UTC）より前の文だった。今の develop と main を比べた（`git show origin/main:docs/download/index.html` と develop の同じファイル）。

| 所 | main（公開中、古い） | develop（直し済み） |
| --- | --- | --- |
| できないこと（英） | Open or save files on your PC. You open and save in the GRS tab. | Open a file on your PC without you, or save a file outside the GRS Relay save folder. |
| できないこと（日） | PC のファイルを開く・保存する。開くのも保存するのも、GRS のタブで行います。 | あなたの操作なしに PC のファイルを開く。GRS Relay の保存先のフォルダの外へ保存する。 |
| PC の外へ出ないもの（英） | GRS Relay keeps no copy and saves nothing. | GRS Relay keeps no copy, and writes a file only when Claude saves into the save folder. |
| PC の外へ出ないもの（日） | GRS Relay はコピーを持たず、何も保存しません。 | GRS Relay はコピーを持たず、Claude が保存先のフォルダへ保存するときだけファイルを書きます。 |

⭐ develop の文は、手順の「Claude に保存を頼める」・できることの「頼まれたとき保存先のフォルダへ保存する」・design の 7（取次が書くのは保存先のフォルダの中だけ）と食い違わない。日英の 2 つは同じことを言う。⇒ **本 CR はページを直さない。** 公開のページは、次の develop → main の合流で直る。持ち主には develop の文を案として見せる（7 節の問 2）。

## 4. 範囲の外

- `markerStates` と `lateDays` の名と、中の `row` の値の改名（`JDG-4398`・`JDG-3285` の波、`CR-851`）。⚠️ 本 CR の「末尾の数で読ませる」説明は、その波までのつなぎである。案内の最後の行（The descriptions here use no row ids …）とは、行 ID を綴らないので食い違わない。改名の波は `AM-19` の説明の 5 文も直す。
- 完了したタスクの予定を動かす命令を `GRS` が断ること（0 の ③ の 2）。
- Claude（チャット）の側での試し直し —— 12-08 の試しは Claude Code の側だけだった。

## 5. 数（予測 → 実測）

測り方: `PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/md-checks.py .` の最後の行と、検査 27 の `prefixes/rows walked: spec` を、当てる前（develop `a6e65d48`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |
| rows | 変わらない | 3605 | 3605 | 当たり |
| uids | 変わらない | 232 | 232 | 当たり |
| 行 ID の登録簿（spec） | 変わらない | 5506 | 5506 | 当たり |
| 道具の数（`mcp-tool-descriptions.json` の `tools`） | 変わらない | 29 | 29 | 当たり |
| 案内の行（`instructions` の改行で分けた数） | +1 | 11 | 12 | 当たり |

## 6. 継ぎ目（コード）と試験

コードの直しは要らない —— 取次は `mcp-tool-descriptions.json` の文をそのまま運ぶ。⚠️ 取次の中身（`grsRelayInputs`）が変わるので、取次の版の bump と `dist` の組み直しは統合役に頼む（規則 10、7 節）。

試験の場面（Gherkin）—— `SCN-` の番号は BOSS が予約する決まりなので、本 CR では番号を取らない。⭐ 試験は、BGQA41 の問 1 の答えの後に BOSS が起こす Implementer の波で、番号を取って書く（説明の文が答えで変わりうるため）:

```gherkin
Feature: The relay tells the AI how to read the delay diagnosis and to ask before moving a task with actuals (AG-12 (8), AM-19)

  Scenario: The instructions say to ask before moving a task that has an actual start or finish
    When the MCP client initializes the relay
    Then the instructions hold a line that names "actualStart" and "actualFinish"
    And the line offers the start only, the finish only, both, or neither for the plan and for the actual
    And the line names editTask for the plan and setTaskProgressStatus for the actual
    And the line says that shiftScheduleByMinutes and shiftScheduleToStartDay need no question

  Scenario: The description of readDelayDiagnosis explains the row values of lateDays and markerStates
    When the MCP client lists the tools of the relay
    Then the description of readDelayDiagnosis tells what the numbers 1 to 3 of the row of lateDays mean
    And the description tells what the numbers 1 to 4 of the row of markerStates mean

  Scenario: The description of readDelayDiagnosis tells how to name a task given by uid
    When the MCP client lists the tools of the relay
    Then the description of readDelayDiagnosis names readTableRows with table delayDiagnosisReport
    And the description names readDocument with taskUids
```

## 7. 台帳（統合役に頼む文）と、持ち主への問い

| 台帳 | 行 |
| --- | --- |
| `rulings.md` | `JDG-4596` の状態を「仕様に適用済（`CR-879`、PR 64）」に。BGQA41 の問 1 の答え（動かす前に問う）と BGQA45 の答え a（予定・実績それぞれ 開始だけ／終了だけ／両方／動かさない、実績の終了日は進行中と中断では `stop`、1 つの頼みに 1 回）を新しい行に。状態 仕様に適用済 |
| `rulings.md` | `JDG-4595` の状態を「develop で直し済み（`94d163f4`、PR 55）。公開は次の develop → main の合流。文は BGQA41 の問 2 で持ち主が見る」に |
| `artifact-versions` | `CR-879` は取次の中身（`mcp-tool-descriptions.json`）を変える。`node tools/artifact_versions.mjs bump grsRelay` と `dist` の組み直しを合流で |

持ち主への問い: 残 0（BGQA41・BGQA45、`docs/development-records/owner-qa/closed/goodrelax-qa-b41-relay-guide.md`）。

1. ✅ 問 1 の問い返し —— 持ち主の 3 択に「動かさない」を予定と実績の両方に足す（BGQA45 の a、2026-12-12）。
2. ✅ ダウンロードのページの文 —— develop の今の文で出し、β のリリースでほかの物とまとめて main に出す（持ち主 2026-12-12）。

## 8. 測り方の再現

```bash
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py AM-19
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py AG-12
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py AG-12 AM-19 T-107 T-021b T-319 FR-150
node -e "const d=require('./src/adapter/mcp-tool-translator/mcp-tool-descriptions.json');console.log(d.tools.length, d.instructions.split('\n').length)"
git show origin/main:docs/download/index.html | grep -n "saves nothing\|何も保存しません"
```
