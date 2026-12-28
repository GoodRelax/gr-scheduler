# CR-946 —— 備考の一部を直す・基準日を今にする・行を抜き出す・文書を点検する・前の文書との違いを読む

> 状態: 仕様だけを当てた。コードは、本 CR の後に別のスレッドが書く（5 節）。  
> —— 2026-12-29、Projects の Designer のスレッド。枝: `claude/project-thread-r874cp`。PR 305（`CR-945`）の頭 `6cc8edf5e` から切り、`917895eb6` を取り込んだ。PR 303 と PR 305 が先に入ることを前提にする。  
> 当てる裁定: `JDG-4957`（6 件を β に入れる）。命令の名と置き場は、2026-12-29 のオーナーの答え「問 1: a」「問 2: a」で決まった（台帳の `JDG-` は統合役が振る）。  
> 新しい ID: `CR-946`、`FR-386`〜`FR-390`、表 T-756〜表 T-760、`IMPS-2150`〜`IMPS-2175`、`UN-24`・`UN-25`、`CM-123`・`CM-124`、`AM-39`・`AM-40`、`AV-45`〜`AV-52`、`SCN-250`〜`SCN-259`。並行の CR-947 が `IMPS-2142`・`SCN-245`・`AM-38`・`AV-44` まで使うので、間を空けて取った。  
> 残る問い: 1（7 節の名と英文を、この形でよいか）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-8`・`GL-010`（AI との連携）—— AI エージェントが、文書の全部を読み書きせずに、毎日の進捗を直し、確かめられる。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**、**R2** の **OKPN**・**OMPV**、`NDD`、規則 02 の 1 節（`impact.py`・`induced.py`）、規則 07 の文の決まり。

- 同じ働きの道を先に探した。備考は `editTask`（`CM-105`）の全文の置き換えだけ、行は `readSearchRows`（`AM-25`）が語だけで絞り備考の列を持たない、点検は `readDelayDiagnosis`（`AM-19`）が基準日と比べる分だけ、違いを読む道は無かった。
- 「遅れ」は、用語集と表 T-021b の意味をそのまま使う。新しい意味を作らない。
- `actualDateAfterNow` は `VS-5`（`actualDateAfterStatusDate`）と似るが、比べる相手が基準日ではなく今である。`plannedStartBeforePredecessorFinish` は `VC-15` と似るが、未着手のタスクと FS の依存だけを見て、完了した先行は実績の終わりで見る。
- 名は、2 つの PMO が別々に出した案を、説明を付けずに Codex に見せて選んだ。推す名をまとめて見せた 2 回とも、意味が当たった。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1: 探す文がちょうど 1 か所に無ければ、バッチの全部を断る。正規表現は受けない（両方の PMO が足りると答えた）。
- 決定 2: 置き換え、前に足す、後ろに足す、の順に当てる。
- 決定 3: 条件に合う行に、`offset` と `limit` を足した（決まった引数の外）。`readSearchRows` と同じく 1 回に 100 行まで返す。
- 決定 4: `columnKeys` が空なら、備考を除く全部の列を返す。備考は長い。
- 決定 5: 走らせられない点検は 0 件ではなく `hasRun` が偽で返す。
- 決定 9: `rowCount` は、Codex の 1 つが「返したページの行の数」と読み違えた。それでも、`readTableRows` の答えが同じ意味で同じ名を持つので変えず、説明の文で補う。
- 決定 10: 依存の違いは `changedTasks` に入れず、`changedDependencies` に分ける。同じ違いを 2 度数えない。
- 決定 6: 「先行が終わる前に始まる行」は、点検の `taskUids` を `readTaskRows` に渡して引く。`readTaskRows` に条件を足さない。
- 決定 8: 完了率の説明の英文は、オーナーが OK した文を 1 字も変えずに使う。スキーマに前からある計算の説明は消さず、後ろに足す。
- 決定 7: 2 つの書く命令は「元に戻す」の対象にする（`UN-24`・`UN-25`）。

---

## 1. 対応（仕様の文）

| 所 | 変えたこと |
| --- | --- |
| `spec-ch4-15.md` | `FR-386`〜`FR-390` と 表 T-756〜表 T-760 を足した |
| `spec-ch4-04.md` 表 T-027 | `UN-24`・`UN-25` を足した |
| `_source/document-commands.json` | `CM-123`・`CM-124` と、値の形 `NotesReplacement` を足した（`union` は `UnimplementedDocumentCommand`。5 節で変える） |
| `_source/agent-api-members.json` | `AM-39`・`AM-40` と `AV-45`〜`AV-52` を足した |
| `spec-ch4-06.md` 表 T-398、`_source/erd.json`、`_source/agent-api-members.json` | 完了率の説明を足した（`IMPS-2175`）。英文は、スキーマの `percentComplete`、スキーマの注の「Progress」、`AM-25`、`AM-39` に入る |
| `spec-ch5-01.md`・`spec-ch5-02.md`・`_source/published-entries.json` | メンバーの数を 32 に直した |
| `_source/glossary.json` | 5 つの命令の名を足した |
| `08-10-test.md` | `SCN-250`〜`SCN-259` を足した |
| `.claude/skills/spec-graph-check/source_refs.py` | まだ実装していない命令が書くエンティティ 2 つを足した |

### 1.1 数の見込み

| 数 | 増える数 |
| --- | --- |
| 要求（uid） | 5 |
| 表 | 5 |
| 表の行 | 39（`IMPS-` 25・`UN-` 2・`CM-` 2・`AM-` 2・`AV-` 8） |
| 場面 | 10 |
| 完了率の説明の行 | 1（`IMPS-2175`） |
| 図・設定値・画面の言葉 | 0 |

---

## 2. 影響（`impact.py`・`induced.py`、2026-12-29、本 CR を当てた後）

- `induced.py`（種 `FR-386`〜`FR-390` `UC-013` `UN-24` `UN-25` `CM-123` `CM-124` `AM-39` `AM-40`）: 種 12、辺 20、輪 1 つ（大きさ 10）。1 度で書いた。
- 完了率の説明は、値の計算を変えない。`FR-012` に足したのは `IMPS-2175` の 1 行だけである。

---

## 3. 変えない範囲

- GRS JSON のスキーマと形式の版。
- `editTask`・`editProject`・`readSearchRows`・遅延診断の今の振る舞い。
- `readDocumentDifferences` は β では GRS CLI だけに置く。取次にファイルを読む道ができてから、同じ名で足す。

---

## 5. Implementer が直す所

コードの PR は 2 本に分ける。

**1 本目（GRS CLI。PR 298 の頭 `6bfdbe983` の上）**

1. 計算を `src` の純粋な関数に作る: 備考の直し、行の抜き出し、点検、2 つの文書の違い。今の時刻は引数で受け取る。
2. GRS CLI の `--dryRun` の答えも、`readDocumentDifferences` と同じ関数と同じ形（`addedTasks`・`deletedTasks`・`changedTasks`）で返す案とする。今の `changedTasks` は足したタスクと消したタスクも `change` の値で混ぜて持つので、同じ名で形が 2 つになる。
   GRS CLI から呼ぶ。`readTaskRows`・`validateDocument` の引数の定義は、生成した `mcp-tool-descriptions.json` から読む（今の作りのまま）。`readDocumentDifferences` だけは CLI が自分で定義を持つ。
3. GRS CLI の時計は PC の現地時刻を読む。`scheduleDataTimeZone` への換算を足す。
4. `schemaError` は全件を数える。今の CLI は最初の 5 件だけを出して止まる。
5. 完了率の説明は、GRS CLI の `readSearchRows --help` と `readTaskRows --help` に、生成した説明から出る。全体の `--help` にも同じ文を足し、4 か所の英文が同じであることを試験で確かめる（`IMPS-2175`）。
6. この PR で製品の `dist/index.html` が変わらないかを build で確かめる。

**2 本目（`Agent API` と GRS Relay）**

7. `document-commands.json` の `CM-123` の `union` を `TaskCommand`、`CM-124` の `union` を `ProjectCommand` に変え、`source_refs.py` の表から `Project`・`Task` を除く。`editTaskNotes` と `setStatusDateToNow` を `edit-task.ts`・`edit-project.ts` に足す。時刻は、CR-945 が `createChangeLogEntry` のために作る道で受け取る。1 本目の GRS CLI がこの 2 つの命令を使えるのは、この直しが入ってからなので、7 は 1 本目に含めてもよい。
8. `AM-39`・`AM-40` を `Agent API` に足し、1 本目の関数を呼ぶ。取次から来る呼び出しでは、省いた引数は届かない —— `overlapsRange` が無いときは期間で絞らない。
9. `Agent API` の版: CR-945・CR-946・CR-947 は、どれも β の公開の前に入る足す変更なので、1 つの `4.1.0` にまとめる案とする。最初に入るコードの PR が `4.1.0` に上げ、後の 2 つは版を上げずに、版の試験の指紋だけを直す。その間に `4.1.0` を外へ配らないことが条件である。

⚠️ 本 PR だけを develop に入れない。生成した型とスキーマは命令とメンバーをもう載せているので、コードが無い間は型検査が赤になる見込みで、呼び手が送ると `GRS` は断る。

---

## 6. 試験（Gherkin は `docs/spec/08-10-test.md`）

| 場面 | 見ること |
| --- | --- |
| `SCN-250`〜`SCN-252` | 備考の直しの順、2 か所と 0 か所を断ること |
| `SCN-253` | 文書の時間帯の今を分で切り捨てること |
| `SCN-254`〜`SCN-256` | 無い番号、遅れの意味、期間の端 |
| `SCN-257`・`SCN-258` | 今と比べること、走らせなかった点検を 0 と言わないこと |
| `SCN-259` | 違う欄と依存だけを返すこと |

---

## 7. 外に出る名と文（❓ オーナーの答え待ち）

命令の名と主な引数の名は決まっている。次の名は、まだオーナーに見せていない。

- 点検の名（GRWB の PMO の案を、Codex の初見の読みで直した物）: `schemaError`・`actualFinishBeforeActualStart`・`actualFinishWithoutActualStart`・`actualDateAfterNow`・`plannedStartBeforePredecessorFinish`・`plannedFinishPassedWithoutActualFinish`
- 答えの鍵: `checks`・`checkKind`・`hasRun`・`problemCount`・`problemTaskUids`、`rows`・`rowCount`・`nextOffset`・`missingTaskUids`、`addedTasks`・`deletedTasks`・`changedTasks`・`addedDependencies`・`deletedDependencies`・`changedDependencies`
- `readTaskRows` に足した引数: `offset`・`limit`（`readSearchRows` と同じ名）

AI が読む英文は、`document-commands.json` の `CM-123`・`CM-124` と、`agent-api-members.json` の `AM-39`・`AM-40` の `en` にある。

---

## 8. この PR の木で走らせた検査

- `npm run gen:check`: exit 0（完了率の説明を足す前の木。足した後は、関わる生成器を 1 つずつ走らせ直しただけで、`gen:check` は走らせていない）。
- `npm run check`: 途中で止めた（PC を別の試験に空けるため。88 番まで）。止めるまでに出た赤は 2 つ。
  - メンバーの数を書いた文が 30 のままだった → 32 に直した。直した後の走り直しはしていない。
  - 66 番: CR-944 が画面の言葉のファイルに触れ、性能の待ちの表に無い。本 CR の変更ではない。
- 型検査・build・単体試験: 走らせていない。5 節の理由で、型検査は赤になる見込みである。
- 残りの検査は、push の後にクラウドの席が走らせる。
