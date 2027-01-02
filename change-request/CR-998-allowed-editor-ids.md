# CR-998 —— 編集できる人を、グループの名でなく ID の一覧（`allowedEditorIds`）で決める

> 土台は develop の `9bfe7d220`（束 25b）。オーナーの答えは BGQA174・BGQA175・BGQA176（問 2）・BGQA177。
> タスクグループの移動（BGQA176 の問 1）と、人と AI の扱いをそろえること（BGQA178）は、この CR に入れない。

## 0. 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-010`（AI との連携）。CR-994 は、`allowedEditorGroupName`（グループの名）を持つタスクグループを、人からも AI からも守った。グループの名は、だれが編集してよいかを決められない。名を ID の一覧に替え、「ユーザーが `allowedEditorIds` に入っているときだけ編集できる」の 1 つの決まりにする。サーバー版は、同じ決まりのまま、入っている人の編集を受け付けられる。

### ② レビュー観点のどの条項を当て、何が出たか

- R1b（指示代名詞）。画面の文の下書きは「この版の GRS」と書いていた。検査 108 が増えた分を赤にしたので、「現在の版の GRS」（英語は the current version of GRS）に直した。
- R2 の DRY。断る理由の名は、`edit-task-group.ts` の `READ_ONLY_TASK_GROUP_REFUSAL` の 1 か所から、型 `EditorGroupRefusalReason` を作る。
- OKPN（1 つの名前に 1 種類の値）。`allowedEditorIds` は ID の一覧だけを持つ。古い名（グループの名）を ID として読まない。
- OMPV（1 つの値に 1 つの意味）。`allowedEditorIds` が無いことは「だれでも編集できる」だけを表す。空の一覧は 2 通りに読めるので、スキーマが断る（`IMPS-1992`）。
- Naming。外に出る断りの理由を `userNotConfirmedAsAllowedEditor` の 1 つにそろえた。`applyCommands` の `reason` と、`readDelayDiagnosis` の `refusalReason` が同じ名を使う。コードの中だけの名（`READ_ONLY_TASK_GROUP_REFUSAL` など）は変えていない。
- R6（網羅）。命令 57 種の分け方のうち、`copyPlanToBaselineTasks` を「AI だけを判定する」から「判定しない」へ移した。21 種・1 種・35 種になった。

### ③ 持ち主に問わずに決めたこと（覆してよい）

決定 1。`allowedEditorIds` を持つタスクグループの `allowedEditorIds` を書く命令と消す命令は、人にも AI にも `userNotConfirmedAsAllowedEditor` で断る。持たないタスクグループへの書き込みは `notImplemented` で断る（BGQA177 の問 3）。

決定 2。合流を断る知らせは、書き込みに当たったタスクグループの名を 1 行に 1 つ並べる。次にすることは、タスクグループを丸ごと削除する道を案内する。編集できる人を限ったタスクグループでは、タスクだけの削除を GRS が断り（`GP-1`）、タスクグループごとの削除は人に許す（`GP-7`）からである。

決定 3。プロパティパネルの「編集できるグループ」の欄（`PR-33`）を、仕様の表 T-016 からも外す。サーバー版で、ID を入れる欄として改めて決める。

決定 4。ID の形は 1〜512 字の文字列とし、中身の形（メールアドレスかどうか）は確かめない。ID の例としてメールアドレスを説明に書く。

決定 5。変換器は、1.x のファイルの `allowedEditorGroupName` を落とし、落としたことを注に 1 行書く。JCS-1（アルファから凍結した早い β へ）は凍結した形を書くので変えず、JCS-3（1.x から 2.0.0 へ）が落とす。

決定 6。前回予定への書き込みは、タスクの編集に含めない（BGQA176 の問 2）。人と AI で同じ扱いになる。

決定 7。画面の文は「編集権限が無い」を軸にし、β では「だれが使っていても」の一言を必ず付ける。付けないと、編集を許された人が、自分だけ権限を失ったと読む（第 3 節の記録）。

## 1. 触ってよいファイルと編集計画

触ってよいファイル: `docs/spec` の第 1 部・4 章・8 章・付録と原稿、`src/use-case/edit-document`・`src/use-case/import-document`・遅延診断・合流の知らせの道、GRS JSON 変換器、関わる試験。台帳・`dist/`・版・検査の基準線は読むだけにする。

| 直す所 | 変更 |
| --- | --- |
| `erd.json`（表 T-058） | `TaskGroup.allowedEditorGroupName` を外し、`allowedEditorIds` を足す |
| `grs-json-changes.json` | 2.0.0 の変更に 1 行足す |
| `FR-111`・表 T-275（`GP-1`・`GP-2`・`GP-4`・`GP-5`・`GP-7`）・`IMPS-1992`・`IMPS-1994` | 「編集できる人を限ったタスクグループ」を定め、決まりを ID で書き直す。`copyPlanToBaselineTasks` を受け付ける |
| 表 T-015a の `HM-11`、表 T-032 の `MG-21`、`FR-022`・`FR-056`・`FR-155`・`FM-1`・`RW-18` | 言葉をそろえる。`MG-21` は当たったタスクグループの名を挙げる |
| 表 T-016 | `PR-33` を外す |
| 表 T-233 | `RS-62` を外す。`RS-61`・`RS-147` の場面と文を直す |
| 表 T-400 の `AV-4` | 理由を 2 つから 1 つにする |
| 表 T-037 の `NT-9` | `RS-147` の知らせでは、タスクグループの名を 1 つ 1 行で並べ、名の下に次の手段を置く。画面で見ると、名と次の手段が 1 行につながって読めなかったため |
| `CM-107`（`editTaskGroup`） | 説明を 1 つの決まりと、現在の版の制限で書き直す |
| `glossary.json` | `allowedEditorIds`・`reasonUserNotConfirmedAsAllowedEditor` を足し、`taskGroupEditPermissionField` を外す |
| 8 章 | `SCN-920`〜`SCN-924`・`SCN-945` の言葉を直し、`SCN-946` を「受け付ける」に書き直す。`SCN-956`〜`SCN-962` を足す |
| 付録 A.3 | `OPQ-96`・`OPQ-97`・`OPQ-99` を閉じる。`OPQ-98` は残す |
| 変換器の仕様 | `JCR-51` を足す |

予測は、要求・表・図の増減が各 0、表の行が `PR-33`・`RS-62`・`OPQ-96`・`OPQ-97`・`OPQ-99` の 5 減と `JCR-51` の 1 増、場面が 7 増。結果は予測どおり。

### 古い名の残り

`grep -rohF <名> docs/spec src tests tools | wc -l` で数えた（前は `9bfe7d220`）。

| 名 | 前 | 後 | 残した所 |
| --- | --- | --- | --- |
| `allowedEditorGroupName` | 121 | 26 | 変換器の入力の名と注、2.0.0 の変更の記録、用語集の改名の記録、SCN-961、関わる試験、名前の検査の基準線 |
| `taskGroupReadOnly` | 18 | 0 | — |
| `allowedEditorGroupNameUserOnly` | 7 | 0 | — |
| 編集できるグループ | 17 | 1 | SCN-957（欄が無いことを確かめる場面） |
| 読み取り専用のタスクグループ | 30 | 0 | — |
| `RS-62` | 24 | 0 | — |
| `PR-33` | 7 | 0 | — |

`dist/`・`dist-relay/`・`plugins/`・`docs/grs-beta.html` は統合役が組み直すので、古い名が残る。

### 使う人に見える所

- `allowedEditorIds` を持つタスクグループは、現在の版の GRS では、だれも編集できない。CR-994 と同じ強さの守りである。
- 1.x のファイルを変換すると、編集の制限が外れる。変換器の注が「Everyone can edit the task groups that had an allowedEditorGroupName」と伝える。
- AI は、編集できる人を限ったタスクグループのタスクも、`copyPlanToBaselineTasks` で前回予定に写せる。

## 2. 影響と閉路

`spec-graph-check` の `impact.py` と `induced.py` を、変更の前と後で使った。

| 対象 | 参照（前） | 参照（後） |
| --- | --- | --- |
| `FR-111` | 36 | 41 |
| `GP-1` | 21 | 17 |
| `GP-7` | 10 | 10 |
| `HM-11` | 7 | 7 |
| `MG-21` | 6 | 5 |
| `CM-107` | 1 | 2 |
| `RS-61` | 8 | 9 |
| `RS-147` | 4 | 4 |
| `AV-4` | 19 | 19 |

```text
before: seeds FR-111 GP-1 GP-4 GP-5 GP-7 HM-11 MG-21 PR-33 CM-107 RS-61 RS-62 RS-147 AV-4 FR-022 FR-056 FR-155
        edges inside the seed set 37, cycles 1, size 13
        AV-4 FR-022 FR-056 FR-111 GP-1 GP-4 GP-5 GP-7 MG-21 PR-33 RS-147 RS-61 RS-62
after : the same seeds without PR-33 and RS-62
        edges inside the seed set 33, cycles 1, size 13
        AV-4 CM-107 FR-022 FR-056 FR-111 GP-1 GP-4 GP-5 GP-7 HM-11 MG-21 RS-147 RS-61
```

閉路は 1 つのまま、大きさも 13 のままである。`PR-33` と `RS-62` が抜け、`FR-111` が定めた語を `CM-107` と `HM-11` が引くので、2 つが入った。閉路の中は 1 つの計画で一度に書き直した。

## 3. 確かめ

### 初見の読み手の確かめ

前提を知らない Sonnet と Haiku に、日本語か英語の文だけを渡し、「何が起きたか・なぜか・次に何をするか」を答えさせた。頼んだのは 51 人、答えが届いたのは 48 人。

| 回 | 届いた数 | 何が・なぜ・次に | 「自分は許された人だ」と思う読み手の受け取り |
| --- | --- | --- | --- |
| 1 | 12/12 | 全員が当てた | 知らせごとに 6 人中 約 4 人が食い違いを感じた |
| 2 | 11/12 | 全員が当てた | 「編集権限が無いので」と言い切ると、数人が誤りと受け取った |
| 3 | 5/6 | 全員が当てた | 日本語 1 人、英語 1 人が引っかかった |
| 4（編集の文） | 6/6 | 全員が当てた | 6 人中 2 人 |
| 5（合流の文とスキーマの説明） | 5/6 | 全員が当てた | 5 人中 1 人 |
| 6（短い案） | 6/6 | 全員が当てた | 編集 6 人中 3 人、合流 6 人中 5 人 |
| 7（言い換えた文。日本語 2 人、英語 1 人） | 3/3 | 全員が当てた | 3 人とも、聞いた話と食い違うと書き、理由は読み取った |

短い案は食い違いが増えたので、長い文を採った。確かめの後に、規則 07 に合わせて 2 か所だけ言い換えた。「この版の GRS」を「現在の版の GRS」に、「そのため」を「編集権限が無いため」に替えた（英語は this version を the current version に、For this reason を As a result に替えた）。言い換えた文は 7 回目で読ませ直し、3 人とも当てたので、言い換えた文で決めた。7 回目では、食い違いがあればその語を書くように頼んだので、ほかの回の人数とは比べられない。

### 試験

- `tests/unit/cr-998-who-can-edit-a-task-group.test.ts` が、SCN-956〜SCN-962 を確かめる。
- `tests/unit/cr-994-read-only-task-groups.test.ts` は、命令 57 種の分け方と、SCN-946（受け付けて前回予定に写す）を確かめる。`RS-62` の試験は、理由そのものが無くなったので外した。
- `tests/use-case/uc-read-only-task-groups-scenarios.test.ts` は、SCN-920〜SCN-924 を画面で確かめる。合流の知らせのタスクグループの名も見る。クラウドに msedge が無いので、`channel` を外して Chromium で流した。

最後の変更の後に流した結果は次のとおり。

- `npx vitest run`: 1054 files passed、90659 passed、29 expected fail、28 skipped、9 todo、失敗 0。
- `npm run gen:check`・`npm run typecheck`・`npm run build`: 合格。
- 画面の試験（組み直したページ、Chromium）: `uc-read-only-task-groups-scenarios` の 5 件と、合流・遅延診断・プロパティパネル・設定・変換のページの 167 件が合格。`NT-9` を直した後に、知らせに関わる 38 件を流し直して合格。
- `npm run check`: 赤は 37・58・66・85。58 は msedge が無いための赤で、変更の前からある。37・66・85 は、第 4 節で統合役に頼む基準線と台帳と日時の分である。

## 4. 台帳への追記案

| 台帳 | 文案 |
| --- | --- |
| `rulings.md` | BGQA174〜BGQA177 の答え（BGQA176 は問 2）を、統合時に採る番号で足す。用語集の改名の根拠は、仮に `JDG-3730` を指している。番号が決まった後に差し替える |
| `defects.md` の `DFC-730` | CR-998 で、編集できる人を ID の一覧で決める形に替えた。断る理由は `userNotConfirmedAsAllowedEditor` の 1 つ。`OPQ-98`（修正案の束）は答え待ち |
| CR-994 の文案の 1 行目（`RS-61` の「次にすること」に従っても編集できない） | CR-998 で直した。文はタスクだけのコピーを案内し、SCN-956 が最後まで進めることを確かめる |

検査の基準線で、統合役に頼むもの。

- 検査 37: `dictionary-table-pairing.txt` の `T-016 PR-33` の行を消す（`PR-33` が表 T-016 から抜けたため）。`T-037 NT-9` の指紋を、行と辞書を読み合わせた後に `608778ec80da516d` へ替える（この CR が `NT-9` に `RS-147` の並べ方を足した）。
- 検査 55: `comment-rules-baseline.txt` を 5 から 4 に下げられる。
- 検査 85: `grsApp` と `grSchedulerRelay` の日時を、組み直しのときに上げる。
- `tools/name-head-pairs-baseline.tsv`: 古い名の行が残っている。

`perf-pending.md` に足す行の中身: CR-998 は、画面を描く道の `display-words.json`・`screen-renderer.ts`・`notifications.ts` と、フレームの道の `frame-run.ts` を変えた。知らせを描く `notifications-drawing.ts` も変えた。フレームごとに、断った合流のタスクグループの名を 1 回読む。性能の測定は統合のときに行う（検査 66）。

`changelog.md` の文案（版と日付は統合時に採る）。

| 版 | 日付 | 変更内容 |
| --- | --- | --- |
| 統合時に採番 | 統合日 | 編集できる人を ID の一覧（`allowedEditorIds`）で決める形に替え、`allowedEditorGroupName` を外した。断る理由を `userNotConfirmedAsAllowedEditor` の 1 つにした。画面の文を「編集権限が無い」にそろえ、合流を断る知らせに当たったタスクグループの名を並べた。AI が前回予定に写すことを許した（`FR-111`、表 T-275、表 T-032 の `MG-21`、表 T-233 の `RS-61`・`RS-147`、表 T-400 の `AV-4`、SCN-946・956〜962、CR-998）。 |
