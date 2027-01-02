# CR-919 —— Agent API 2.0.0: 決めた名を入れ、AI の縦ズームを命令にする

> 状態: ⭐ **仕様（Designer の PR）を当てた。** 手で書いた src と試験は 7 節の波 A・B・C が当てる。2026-12-26、Projects の Designer のスレッド。
> 枝: `claude/project-thread-q207zk`。PR 186（`CR-918` の段 1・段 2、頭 `cd78487c`）の上に切った。develop `4771f1b47`（2 回目の取り込み）を含む。
> レビューの後（2026-12-26）: PR 186（`115e2bf3`）・185（`a5e18c10`）・188（`991c7c23`）・189（`8ed9fb03`）・190（`48b3ffc5`）・196（`c10fdc2d`）を合流した（合流のコミット `42ff4f20`）。波 A・B はこの枝の頭から切る（7 節）。Reviewer の指摘（High 4・Medium 6・Low 7、`/mnt/project-files/b-pr195-review/pr195-reviewer-findings.md`）を全部当てた（M2 は 1.1.0 のまま、③ の 20）。PR 197 と波 A が見つけた仕様のずれ 7 つと、前の名の残りを当てた（③ の 21〜25）。
> 決まり: オーナーの答えは全部出た（BGQA87 の問 1、BGQA88 の 11 問、BGQA89 の問 1・6・11、BGQA91 の 5 問、BGQA92 の問 9〜11、BGQA94 の 3 問、BGQA95 の 2 問、BGQA97 の問 1、BGQA100 の問 1）。**残る問いは 0**（BGQA100 は 2026-12-26 にオーナーが a と答えた —— `JDG-4842`。4 個を変え 23 個を残す。③ の 26）。
> 新しい ID: 表 T-108 の `CM-117`〜`CM-120`、表 T-262 の `ZE-7`〜`ZE-12`、表 T-400 の `AV-25`〜`AV-43`（`AV-42`・`AV-43` はレビューの後に足した。足す前に `grep` で docs・src・tests・tools に無いことを確かめた）、表 T-035 の `AG-15`。当てる前（`aa69cebd` の木）に、どの ID も docs・src・tests・tools に書かれていないことを `grep` で確かめた（`CM-119` だけは `CR-918` の文が予定の番号として書いていた。`AG-13` は `docs/review/inventory/` が別の物に使っているので `AG-15` にした）。
> 下書き: `/mnt/project-files/b-agent-api-names/cr-draft.md`（名簿 `unapplied-names.tsv` 125 行、BGQA97 の総点検は 15 節）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の照らし合わせ（1 件 1 行。当てた所）

β の前の 7 件と、JDG-4771〜4837 のうち `CR-919` が当てるとした 21 件（`/mnt/project-files/b-unapplied-rulings/`）に、下書きの残りを足した。「原稿」は本 PR が当てた所、「波」は 7 節。

| # | 裁定 | 決めたこと | 当てた所（原稿・本 PR） | 波 |
|---:|:---|:---|:---|:---|
| 1 | `JDG-4780`（BGQA87 の問 1 の a） | 決めた Agent API の名を全部、β の前に 1 回で入れる | `agent-api-members.json` の `version` を `2.0.0`、`agent-api-revisions.json` に 2.0.0 の行（`refuse` を両向き）、`CR-822` の試験に 1 組 | A・B |
| 2 | `JDG-4797`〜`JDG-4800`（BGQA88 の問 1〜4 の a） | 席が方針で決めた名（タスクを指すキー、遅れの一覧と内訳、指摘の値、修正案と修正の記録） | 表 T-400 の `AV-9`・`AV-25`〜`AV-38`（名簿 `unapplied-names.tsv` の `policy` の行） | A |
| 3 | `JDG-4802`（BGQA88 の問 6 の a） | `bottlenecks[].path` → `bottleneckAncestorTaskUids` | `AV-27` | A |
| 4 | `JDG-4803`（BGQA88 の問 7 の a） | 指摘の行も修正案の行も `findingReason` | `AV-25`・`AV-34`・`AV-35` | A |
| 5 | `JDG-4804`（BGQA88 の問 8 の a） | 修正前・修正後の日付は日時 `dateTime`・`dateTimes` | `AV-34` の `before` の意味、`AV-37` の `dateTime` | A |
| 6 | `JDG-4805`（BGQA88 の問 9 の a） | 修正案の鍵を名で組む `<findingReason>:<taskUid>:<propertyField>:<相手のタスクの uid>`（③ の 22。問いの「択」は書き違いで、4 つ目はコードのとおり依存線のもう一方の端のタスクの `uid`） | `AV-34` の `key`、用語集 `fixProposalKeys` | A |
| 7 | `JDG-4808`（BGQA91 の問 1 の a） | 直す順の目安は `fixStageIndex`（0 が先、0〜5） | `AV-25`・`AV-34` | A |
| 8 | `JDG-4809`（BGQA91 の問 2 の a） | 真偽の修正前・修正後は `isResumeDateConfirmed` | `AV-34` の `before` の意味（`flag` の形） | A |
| 9 | `JDG-4810`（BGQA91 の問 3 の a） | 「疑義・記載漏れ」を「疑義」と「記載漏れ」に分ける。両方を持つタスクは疑義 | 表 T-347 の `DT-1`・`DT-7`、`RW-4`・`RW-6` の文（`spec-ch4-07.md`） | A（`display-words.json` の `delayReportStatuses` を 2 行に分ける —— 読む側と同じ巡、規則 02 の 3.5） |
| 10 | `JDG-4811`（BGQA91 の問 4 の a）／ `JDG-3674` | AI の縦ズームの命令を β の前に足す。出来事の名 | 表 T-108 の `CM-117`・`CM-118`・`CM-119`、表 T-262 の `ZE-7`〜`ZE-12`、`state-machines.json` の `verticalZoomInRequested` の元の行と注 | B |
| 11 | `JDG-4812`（BGQA91 の問 4-2 の a） | 引数は `targetRatio` | `CM-119` の値、用語集 `verticalZoomToTargetRatio` | B |
| 12 | `JDG-4833`〜`JDG-4835`（BGQA95 の問 1 の b）／ `JDG-3675` | `verticalZoomIn`・`verticalZoomOut` は引数なしの 1 押し、`verticalZoomTo` は `targetRatio` だけを受け、縦の倍率はちょうど `targetRatio`（範囲の外は端）。AI は深さを直に置かない | `CM-111` の `set` から `/verticalZoom/ratio`・`/verticalZoom/automaticallyShownDepth` を外す。画面の内の命令 `CM-120` `editVerticalZoom`（`agent: false`）。`ZE-7`〜`ZE-11`。英語の説明は 9 節 | B |
| 13 | `JDG-3676` | ズームインで帯が `hiddenUntilZoomIn` から `automatic` に変わったら元に戻すの 1 段。倍率と深さは段にしない | `ZE-4` に命令を足す、`ZE-12`、`AM-9` `undoEdit` の説明に 1 文 | B |
| 14 | `JDG-3671`・`JDG-3691` | 人にできることは AI にもできる。例外は JSON で持つ | `CM-120` の `agent: false`。`tools/generate_document_commands.py` が `agent: false` の行を AI に見える全部の形（命令のスキーマ、`type` の列挙、MCP の説明）から外す（今まで外していたのは 1 か所だけだった） | B |
| 15 | `JDG-4836`・`JDG-4837`（BGQA95 の問 2 の a）／ `JDG-3301` | やめた名を断る専用の理由を持たない。互換は版で守る。古い名はスキーマの点検が `malformedRequest` で断る | `AV-4` から `retiredName`、`AV-3`・`AV-22` から `sentName`・`replacementName`、用語集から 3 語。表 T-035 に `AG-15`（`deprecated` とリリースノートで告げる、台帳を作らない、古い版の振る舞いを残さない、猶予は公式運用の後だけ） | B（src の型と試験） |
| 16 | `JDG-3604` | 型 `Dependency` は `PredecessorLink` | `mcpInstructions` の `readSchema` の例、`AM-30` の `defs` の意味（ja・en） | 生成だけ |
| 17 | `JDG-4476`（＋ `JDG-3606`・`JDG-3748`） | MSPDI の持ち越しは `grs.passthrough` と `passthrough…` の群。`carry`・`carryElements` は無い | `AM-3` の `includesPassthrough` の意味と説明。あわせて、`taskUids` が絞る群を src のとおり 3 つ（`tasks`・`assignments`・`baselineTasks`）に、`parts` の例を `scheduleData` の鍵と `changeLogEntries` に直した | 生成だけ |
| 18 | `JDG-4790`（BGQA89 の問 6 の a）／ `JDG-3346` | 外に出る英語で it を使わない。`as it is` → `unchanged` | `erd.json` の `lagFormat` の英語の説明（生成で `grs-document.schema.json`・`grs-json-schema.ts`） | 生成だけ |
| 19 | `JDG-4795`（BGQA89 の問 11 の a） | WBS を保つ・作り直す説明の文 | ⭐ 既に入っていた（`erd.json` の `Passthrough` の英語の説明の末尾 3 文が GQA の案の文と同じ）。本 PR は何も変えない | 無し |
| 20 | `JDG-3285` | 外に出す値に行 ID を使わない | 表の列の鍵の値（`AV-17`・`AV-20` の意味、15 節の対応）、`AV-25`〜`AV-41` の値、`AM-19` と `AM-25` の説明から行 ID の読み方の文を消した | A・B |
| 21 | `JDG-3473`・`JDG-3476`・`JDG-4396`・`JDG-4397`・`JDG-4398`・`JDG-4475`・`JDG-3564`・`JDG-3776`・`JDG-3738` | 遅延診断の答えの名（末端タスクの遅れ・遅延寄与・診断阻害・`isDiagnosed`・`reachedEndTaskCount`・`diagnosisMarks`・観点の名・択の語・`findingType`・`…Index`・`…WorkingDays`） | `AV-9` を `extends` の無い形に書き下ろし、中の形を `AV-25`〜`AV-38`（`declaredElsewhere`。src の型の欄の名を生成の検査 `SameFieldNames` が照らす）。`AM-19` の説明と `parts` の意味（ja・en） | A |
| 22 | `JDG-3788` | 仮マークは決まった名を入れたら外す | `agent-api-members.json` の `AM-19`・`AV-9`・`AM-33` と `document-commands.json` の `CM-113`〜`CM-116`・`PressedTarget` の 15 個を外し、`agent-api-provisional-names.tsv` の印の付いた 15 行を消した。`python tools/apply_contract_renames.py marks` → `OK 0 mark(s) in the manuscripts, 0 marked line(s) in the tsv` | 無し |
| 23 | BGQA97 の問 1 の a（2026-12-26、チャットで「97OK」。BOSS-Coordinator は `JDG-4838` と知らせた。rulings.md への書き写しは Integrator） | 新しい名 17 個: `savedFileBytes`・`columnKey`（列とセルの 2 か所）・`rowKey`・`exportedContent`・`grsJsonText`・`saveFolderPath`・行のチェックの列の鍵 `isChecked`（3 表）・`selectedItems`・`isInSelectionOrder`・進捗ステータスマークの値 `notStarted`・`inProgress`・`finished`・`suspended`・`delay` | `AV-3`・`AV-5`・`AV-7`・`AV-17`・`AV-19`・`AV-20`・`AV-21`・`AV-39`・`AV-40`、`AM-8`・`AM-25` の説明、用語集 7 語（改名の記録つき） | B |
| 24 | BGQA97 の「決まったこと」（優先 8・優先 11・`JDG-3776`・`JDG-3742`・`JDG-4398`） | 選択と検索の答えの名（`type`・`index`・`taskUid`・`highlightBoxId`・`commentBoxId`・`childTaskUid`・`successorUid`、`taskName`・`resourceNames`・`start`・`finish`・`progressStatus`・`taskGroupPath`・`leaderTargetDay`・`progressStatusMark`、値 `suspendedWithoutResumeDate`・`suspendedWithResumeDate`・`unreliable`・`bottleneck`・`bottleneckPath`） | `AV-39`・`AV-40`・`AV-41`（`declaredElsewhere`）、`AM-25` の説明 | B |
| 25 | `JDG-3372`・`JDG-3742` | 画面の語は Progress Status Mark（進捗ステータスマーク）。Marker の語を使わない | `AM-31`・`AM-33` の説明（ja・en）の「進捗マーク」「progress markers」 | 生成だけ |
| 26 | `JDG-3376`・`JDG-3464`・`JDG-3741`（`CR-918` の 1.4 が渡した行） | 全体表示期間・プロジェクトカレンダー・追加のタイムゾーン | `agent-api-members.json` の `AM-13` と `calendarWithoutWorkingDay` の意味、`published-entries.json` の 5 か所 | 生成だけ |
| 27 | `JDG-4151`（`CR-918` の 1.4 が渡した 9 語） | 外に出る語は β の前に確かめた記録を持つ | 用語集 6 語に `checkedBasis`（`isPageConnected` `JDG-4582`、`pageConnection` `JDG-4587`、`reasonBrowserNotOpened` `JDG-4608`、`readPageUrl` `JDG-4581`、`openPageInBrowser` `JDG-4607`、`canOverwrite` `JDG-4482`） | 無し |
| 28 | `JDG-4294` | 内の名は席が決めてよい。名だけを見せた別の AI で確かめる | 内の名 `editVerticalZoom` と、`AV-28`〜`AV-33`・`AV-36` の形の名 6 つ（`EndTaskDelay`・`DelayContribution`・`DiagnosisBlocker`・`TaskDiagnosisMark`・`TaskDelay`・`ManualEditTarget`）。⚠️ 名だけを見せた確かめは波 A の前に Reviewer か波 A の席が行う（本 PR では行っていない） | A・B |

| 29 | `JDG-4842`（BGQA100 の問 1 の a） | 名を 4 個変える（`word` → `action`、`unreliableCount` → `unreliableTaskCount`、依存線の `linkType` → `type`、`fixLog` → `fixLogEntries`）。ほかの 23 個は残す | `AV-9`・`AV-37`・`AV-38`・`AV-43`、`AM-19`・`AM-28`・`AM-32` の文、用語集、`tools/generate_agent_api.py` の `DIAGNOSIS_ALWAYS_KEPT`（③ の 26） | A・B |

⛔ **`CR-919` の持ち物でない物**:

- （`JDG-4786` は本 CR の持ち物に移した。③ の 13。表 T-310 の `VC-8` と 表 T-373 の `FA-8` を本 PR が欠番にし、波 A がコードを消す。）
- 用語集 `fileName`・`pageOpeningOutcome`・`reasonUnknownCommand` の 3 語（`JDG-4151` の 9 語の残り）: BGQA100 で残すと決まった（`JDG-4842`）。`checkedBasis` に `JDG-4842` を足すのは Integrator が番号を台帳に写した後（10 節）。

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-8`（人の画面と同じ操作を、取次を通して AI エージェントへ開く）—— AI が遅延診断・表・選択・検索の答えを、行 ID ではなく意味の名で読める。答えの形が仕様の表 T-400 に全部書かれ、src の型と生成の検査で照らされる。
- `CH-8` —— AI の縦ズームが人の操作と同じ道を通る。AI が作る絵は、いつも人にも作れる（`JDG-3675`）。
- `CH-12`（版の違う `GRS`・取次・文書を組み合わせても、AI エージェントとのつながりを保つ）—— 壊れる変更を β 版の前の 1 回（2.0.0）にまとめ、メジャーの違う取次とページはつながない。
- `CH-7`（遅れの発生源と、信用できないタスクを受け取れるようにする）—— 遅延診断の答えが、行 ID でなく意味の名で遅れの訳を言う。

### ② レビュー観点のどの条項を当て、何が出たか

規則 07 の NDD（NEIM・OKPN・OMPV・命名する人・仮の名前と一括置き換え・改名）、規則 07 の文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）、R2（互換性とバージョン、規則 10）、R4（出来事は過去形）、規則 02 の 1 節の 2 と 3.5。

- 命名する人: 外に出る名は全部オーナーが決めた（0.1 の表）。席が決めた名は内の名だけ（#28）。
- 改名: 用語集の 7 語に改名の記録（`version` `Agent API 2.0.0`）を足した。古い名を送った呼び出しは、スキーマの点検が `malformedRequest` で断る（`AG-15`）。
- 仮マーク: 15 個を外し 0 件。
- 出たこと（生成器）: `agent: false` の行は、`tools/generate_document_commands.py` の 3 か所のうち 1 か所（命令の形の並び）でしか外れず、`type` の列挙・MCP の説明・`grs-commands.schema.json` には出ていた。`CM-120` が最初の `agent: false` の行なので、ここで初めて見えた。関数 `agent_rows` 1 つに寄せた。
- 出たこと（説明の古さ）: `AM-3` の英語の説明が、もう無い群 `taskVisuals`・`taskGroupMembers`・`taskOrigins` と、部分の名 `changeLog` を AI に教えていた（src は `tasks`・`assignments`・`baselineTasks` を絞り、部分は `changeLogEntries`）。#17 で直した。
- 規則 02 の 3.5（原稿の行は読むコードと同じ巡で着地させろ）: 本 PR の生成物は、名の変わった型と新しい命令を src に出す。手で書いた src と試験が古い名のままなので、型検査は赤になる（6 節）。7 節の波 A・B を本 PR の枝の上に切り、Integrator が本 PR と波 A・B を同じ取り込みで入れる（下書きの 7 節の案。BOSS-Coordinator の決めを待つ）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

AI と画面から見て何が起きるかで書く。

1. ⭐ 答えの型を表 T-400 に書き下ろした（`AV-9`、`AV-25`〜`AV-41`）。欄の意味は日本語だけで書き、AI に見える英語の文は足していない。AI に返る答えの名は 0.1 の表のとおりで、書き下ろしは名を増やさない。
2. ⭐ 中の形（`AV-25`〜`AV-41`）は `declaredElsewhere` にした。src が型を持ち、生成の検査 `SameFieldNames` が欄の名を表 T-400 と照らす。形を 2 か所で持たないためである。和の形（修正前・修正後の値 `DelayFixValue`、選んだ物 `SelectedItem`）は欄の照らし方が無いので、形を親の欄の意味に書き、型の名を `externalTypes` に置いた。
3. ⭐ AI が `editDocumentSettings` で縦の倍率と深さを送ると、スキーマの点検が命令を断る（`malformedRequest`）。人の画面の縦ズームの動きは変わらない（画面は `CM-120` で書く）。
4. ⭐ `verticalZoomIn` は縦の (+) ボタンの 1 押しと同じだけ動く。ズームの中心もボタンと同じ。
5. ⭐ AI の命令で縦のズームが端に当たっても、画面に端のメッセージを出さない（`ZE-12`。人は押していない）。
6. ⭐ JDG-3674 の出来事の名のうち、`verticalZoomOutRequested`・`verticallyZoomedIn`・`verticallyZoomedOut` は本 PR では出来事の表に足していない。足すと、出来事を名指す状態遷移表の行が要り、`state_machines_json_to_md.py` が「どの表も名指さない出来事」として止めるからである。`ZE-12` は今ある `verticalZoomInRequested` だけを名指す。3 つの出来事は、読む遷移と一緒に足す（`JDG-3674` の「`CR-851` が当てる」のまま）。
7. ⭐ `targetRatio` の英語の説明（「The vertical ratio after the command.」）は、表 T-108 の値に英語の欄が無い（生成器が値の説明を刷らない）ので、スキーマに出ない。命令の説明の文が `targetRatio` を名指すので、AI は読める（初見の AI の読み 36/36 は、命令の説明の文で測った）。
8. ⭐ 疑義と記載漏れの画面の語（`display-words.json` の `delayReportStatuses`）は、波 A が読む側と一緒に 2 行に分ける。今の行は `DX-3` を鍵に読まれていて、原稿だけを先に分けると読む側が古い鍵を探す（規則 02 の 3.5）。

レビューの後に BOSS-Coordinator が決めたこと（2026-12-26。Reviewer の指摘への答え。どれも**覆してよい**）:

9. ⭐ （H2）`readDocument` と `readDelayDiagnosis` の `parts` は、MCP の道具の入力の形で、部分の名の列挙に閉じる（`readDelayDiagnosis` は 10 個、`readDocument` は 19 個）。列挙に無い名を送ると、GRS Relay がページを呼ばずに `malformedRequest` で断り、断りの文が列挙に無い名を名指す（`AG-15` に 1 文）。1.x の名（`markerStates` ほか）を覚えた AI は、黙って落ちた答えを「無い」と読み違えずに、断りを読む。部分の名は表 T-400 の 2 行、`AV-42` `DocumentPartName` と `AV-43` `DelayDiagnosisPartName`（文字列の値の並び）に名付け、引数の型は `readonly DocumentPartName[]`・`readonly DelayDiagnosisPartName[]` とした（表の印字は縦棒を持てないので、型の中に値を並べない）。⭐ 生成器が、2 行の値を `AV-9` の欄の名と GRS JSON のスキーマのキーから「いつも残す部分」を除いたものと照らす（`tools/generate_agent_api.py` の `check_part_names`）。MCP の入力の形は、表 T-400 の名の並びを文字列の `enum` の並びに刷る（`design-mcp-relay.md` の 3.1 に 1 文）。断るのが取次なのは、ページの `readDelayDiagnosis`・`readDocument` が拒否を返す形を持たず、答えの形を変えずに済むからである。
10. ⭐ （H1）選んだ依存線の後続の名は `successorUid` のまま残す（`successorTaskUid` にしない）。命令 `deleteDependencyAt`・`createDependency`・`deleteDependency`・`setDependencyLag` と、同じ 2.0.0 の答えの `AV-37`・`AV-38` が `successorUid` を使うので、同じ物に同じ名が付く。オーナーの裁定は要らない（名を変えない）。
11. ⭐ （H3）`verticalZoomIn`・`verticalZoomOut`・`verticalZoomTo` は、`zoomToFit` と同じく、そのバッチの前に描いた画面から深さの刻みと縦の倍率を数える（`ZE-12` に 3 文）。1 つのバッチに縦のズームが 2 つ以上あるとき、どれもバッチの前の画面から数え、縦の倍率と深さには後の命令の値を書く（2 つの `verticalZoomIn` は 1 押しと同じ）。どの命令が `automatic` に戻したタスクグループも `automatic` のまま残る。AI に見える英語の文（「行を変える編集の後に、それだけのバッチで送る」）は変えない。
12. ⭐ （L2、H3 と同じ行）`ZE-12` の出来事の条件を `ZE-9` と同じ「`targetRatio` がいまの縦の倍率より大きい」にした。上の端で倍率が変わらないときも `verticalZoomInRequested` を起こす（人の (+) の端の `ZE-3` と同じ）。
13. ⭐ （M1）`JDG-4786`（再開日確定を指摘しない、名も外す）は全部を本 CR が持つ。本 PR は 表 T-310 の `VC-8` と、直し方の 表 T-373 の `FA-8` を欠番にした（`tools/generate_entity_types.py` は欠番の行を指摘の層の表から外す）。波 A が `delay-diagnostics.ts` の指摘、`delay-fix-methods.ts` の `FA-8`、`delay-fixes.ts` の `CHAINING_FINDING_ROWS` の `VC-8`、`display-words.json` の `VC-8` の語と、それらの試験を消す。画面も Agent API も、実績の終了を持つ `Task` の `resumeValid` を指摘しなくなる。
14. ⭐ （H4）波 A と波 B は 2 人が並べて動かす。土台は本枝の頭（6 本の PR を合流した後）。触ってよいファイルを 7 節に名で並べ、2 つの波が受け渡す型の名と、どのファイルが export するかを表にした。`delay-diagnostics-report.ts` は波 A だけが持つ。⭐ 選択と検索の答え（`AV-39`〜`AV-41`）は、画面が使う中の型（`selection.ts` の `Selection`・`ItemRef`、`schedule-search.ts` の行）を改めずに、Agent API の口で答えの形に写す（波 B が新しいファイル 2 つを足す）。中の名の改めは `CR-918` の W5 の持ち分である。これで波 B は選択を読む画面のファイル（PR 196・190 と重なる 9 ファイルの多く）を触らない。
15. ⭐ （H4-5）波 A の `display-words.json` の直し（`delayReportStatuses` を 2 行に分ける、`VC-8` の語を消す）と生成物は、`CR-918` の W1・W2（枝 `claude/project-thread-11di7n`）を取り込んだ後に当てる。W1・W2 が同じ原稿と生成物を触るからである。波 A は、それより前に当てられる src の直しを先に進める。
16. ⭐ （M3）`readDocument` の `includesPassthrough` の英語の説明に、落とす 4 つの群（`passthroughCalendars`・`passthroughTasks`・`passthroughResources`・`passthroughAssignments`）と要素ごとの `grs.passthrough` を名で書いた。偽のとき答えはどれも持たず、文書は持ち続けることも書いた。GRS を知らない AI は、群が無い答えを「文書に無い」と取り違えない。
17. ⭐ （M4）`CR-918` の 1.4 が渡した用語集の鍵のうち、`readDelayDiagnosis`（`AM-19` の新しい英語の文と同じにした。日本語は短く）・`documentModelDelayDiagnosisReport`・`delayDiagnosisReport`（結果の別を `isDiagnosed` に）・`applyFixProposals`・`fixProposalKeys`（鍵の形 `findingReason:taskUid:propertyField:択の語`）・`bottleneckPath`（`bottleneckAncestorTaskUids` との違い）・`suspicion`・`omission`（レポートの表の別のステータスでもある）・`editDocumentSettings`（日本語だけ。縦の倍率と深さを書かない）を直した。用語集に語の無い新しい名は、BGQA100 の後に足した（③ の 27）。
18. ⭐ （M6）表 T-108 の値に英語の欄（`meaning.en`）を書けるようにし、命令の形のスキーマ（`grs-commands.schema.json`）に値の説明として刷る（`tools/generate_document_commands.py`。値の英語が無ければ、今までどおり列の説明）。`verticalZoomTo` の `targetRatio` に、オーナーが選んだ文「The vertical ratio after the command.」を入れた。`verticalZoomTo` の 1 文目の「and ends with the vertical ratio at exactly targetRatio, …」は、BGQA95 が「案 b を選ぶときは書き足す見込み」と書いた文で、そのまま残す（初見の AI の 3 体が「ちょうど止まるか、越えるか」を挙げた所への答え）。オーナーが確定の形で見ていないので、台帳の注に残す（10 節）。
19. ⭐ （L1・L3〜L7）用語集 `verticalZoomToTargetRatio` の `checkedBasis` に `JDG-4812` を足した。8 節に「AI が `editVerticalZoom` を送ると断る」「1 つのバッチに 2 つ」「バッチの前の画面から数える」の場面を足した。`AV-40` の `progressStatusMark` の意味に、Agent API の答えは 5 つだけと書いた。`AM-5` の説明（日本語と英語）を、`isInSelectionOrder` が偽のとき（範囲選択と全選択）と食い違わない文にした。`AV-40`・`AV-41` の `taskGroupId` と `AV-41` の `leaderTargetDay` を `string | null` にした（src の型と同じ）。6 節の試験の数を測り直した。
20. ⚠️ （M2）GRS JSON の版は **1.1.0 のまま**にした（BOSS-Coordinator の決めは 1.1.1。覆した訳を書く。BOSS-Coordinator が改めて決める）。訳は 2 つ。(1) 版の置き場は変更の台帳 `grs-json-changes.json` の最後の要素で、要素の `kind`（`added`・`removed`・`renamed`・`converted`・`refused`）に「説明だけを変えた」が無い。1.1.1 にするには、台帳の手書きの契約（`docs/development-rules/manuscript-schemas/grs-json-changes.schema.json`）・検査 76・Chapter 6.2 の文に新しい `kind` を足す仕様の変更が要り、本 CR の外に広がる。(2) 1.1.0 は `main` に出ていない（`git show origin/main:docs/spec/_source/grs-json-changes.json` に `1.1.0` の要素が無い）。`IMPS-1014` の「刊行するスキーマの説明が変わったとき」の刊行は `main` への合流であり、1.1.0 を刊行する前の説明の直しは 1.1.0 に乗る。保存済みの文書はどちらでも読める（メジャーが同じ。8 節に場面を足した）。⭐ 1.1.1 にすると決めるなら、台帳の `kind` を足す CR を先に立てる。

PR 197（JDG-3261、頭 `b978473b`）と波 A が見つけた仕様のずれへの答え（2026-12-26。BOSS-Coordinator の頼み。どれも名を変えない。どれも**覆してよい**）:

21. ⭐ （命令の日の形）`replaceCalendarRules` の `exceptions[].fromDate`・`toDate` は、日（`YYYY-MM-DD`）・命令の日時（`YYYY-MM-DDTHH:MM:SS`、時差を書かない）・その暦の例外日が同じ列に今持っている字を受ける。命令の形のスキーマの `pattern` は外した（今までは保存の形の日時だけ。③ の 33 で、日と日時の `pattern` から外すへ改めた）。日だけのときは表 T-350 の `WT-6`・`WT-7` の時刻で書く（`IMPS-910`）ので、保存の形（GRS JSON の `Exception.fromDate`・`toDate` は日時）とは食い違わない —— 命令は入れる形、保存は書いた後の形である。`shiftScheduleToStartDay.newStartDay` は日だけ（`pattern` `^\d{4}-\d{2}-\d{2}$`）。`beginTaskActual.releasedPlace` の `start`・`finish` は、日・命令の日時・そのタスクが日付の列に今持っている字を受ける。持っている字は形を決められないので、`pattern` を書かず、英語の説明に 3 つの形を書いた。どれも、ほかの字は `unusableDate` で断ると説明に書いた。⭐ 原稿 `document-commands.json` の値に `textPattern`（文字列の値の形）と `unpatternedFields`（列の値が持つ物の、保存の形の `pattern` を命令では外す欄）を足し、`tools/generate_document_commands.py` がスキーマの `pattern` を刷る・外す。実行時の形の点検は `pattern` を見ない（`SHAPE_NOT_JUDGED`）—— 断るのは命令の計画で、`pattern` は AI に形を告げるためにある。受ける形は PR 197 のコード（`isCommandDay`・`isCommandDateTime`・持っている字）と同じで、PR 197 の前のコードより狭い。
22. ⭐ （修正案の鍵）`AV-34` の `key` の 4 つ目を、コード（`delay-fixes.ts` の `rowKeyOf`）のとおり、依存線の指摘でもう一方の端のタスクの `uid` にした（同じタスクの 2 本の依存線の行を見分ける）。行が持たない所は `-`。例 `actualFinishWithoutActualStart:7:actualStartField:-`、`dependencyBetweenParentAndChild:12:-:15`。用語集 `fixProposalKeys` も同じ。⚠️ `JDG-4805`（BGQA88 の問 9）の案の文「観点の名:タスクの uid:欄の名:択」の「択」は問いの書き違いで、例は `-` だった。裁定の中身（行 ID を出さず名で組む）は変わらない。台帳に注を残す（10 節）。
23. ⭐ （断りの理由）`editDocumentSettings` の `scrollPosition.leftEdgeDay` が読めない日のとき、断りの理由を、ほかの日付・日時の値と同じ `unusableDate` にする（`AV-4` の `unusableDate` の意味に 1 文）。今のコード（PR 197）は、位置の形の規則 `S-630` で位置ごと断るので `commandRefused` を返す。AI は理由を見て直し方を選ぶので、日の読み違いは日の理由で返す。波 B が `edit-document-settings.ts` の `isScrollPosition` を、読めない `leftEdgeDay` を `S-77`（`unusableDate`）で断る形に直す（7.2）。
24. ⭐ （表 T-314・表 T-316）表 T-314 の「英（コード）」の列を `AV-26`・`AV-27` の名 `dependencyDelayMinutes`・`internalDelayMinutes`・`delayContributionMinutes` にした。表 T-316 の `DW-2` の `stoppedUids` を `AV-30` の `stoppedTaskUids` にした（試験 `cr-863` の引用も）。「英（コード）」の列を持つ表はほかに無い（`grep -rn "英（コード）" docs/spec`）。⚠️ `tests/unit/cr-618-same-day-links-hold.test.ts` は表 T-314 の列とコードの欄の名（試験の中の `QUANTITIES`）を突き合わせるので、波 A がコードの欄を改めるまで赤になる（7.1 に足した）。
25. ⭐ （前の名の残り）`CR-919` が改めた名と退けた名の「前の名」（名簿 `unapplied-names.tsv` の `currentName`、BGQA97 の 17 個の前の名、`retiredName`・`sentName`・`replacementName`、`carry`・`carryElements`）のうち、ほかの語と紛れない 57 個を、`docs/spec`（`_source`・`_assets` を含む）・`docs/guides`・`docs/development-rules`・`README.md`・`README-ja.md`・試験の仕様の引用で `grep -w` で探した。直したのは、用語集 `readDelayDiagnosisParts` の 2 文（`markerStates`・`lateDays`・`outcome`）、`carry`・`carryElements` の 12 か所（`spec-ch1-3.md` の `W-9` と注、`spec-ch4-06.md` の `IMPS-564`、`spec-ch4-13.md` の `MR-4`・`DF-2`・`DF-3`・`EX-6`・`EX-16`、`spec-ch4-15.md` の `BK-4`、`glossary-tables.json` の `N-7`、と試験 `dfc-667`・`w3-t2` の引用）と、③ の 24 の 4 か所。`DF-3` は今の GRS JSON の形（持ち主の `grs.passthrough`、行にならない要素は `passthrough…` の群、リストの中の行でない子は `Project` の `grs.passthrough` のリストと同じ名の鍵）に書き直した。わざと残した行は次の表のとおり。

| 残した所 | 前の名 | 訳 |
|:---|:---|:---|
| `display-words.json` の択の語の鍵 9 個（`deleteLinkBetween`・`keepThisLink`・`clearPauseValues`・`markAsStarted`・`finishChildrenOnParentFinish`・`finishPredecessorsOnMilestoneDate`・`deleteLink`・`markAsFinished`・`markAsStillInProgress`）と、診断阻害の語の鍵 `wall`（差し込み口 `{wall}`） | 択の語の前の値と、診断阻害の前の語。改める先は ③ の 36 の表 | 画面の辞書の鍵で、コードが択の語で引く。読む側と同じ巡で改める（規則 02 の 3.5）—— 波 A（7.1 に足した） |
| `display-words.json` の `delayReportSummary` の `notDiagnosed`、`spec-ch4-07.md` の `RW-4`・`RW-6`、試験 `cr-870` の引用 | `outcome` の値 `notDiagnosed` と同じ綴り | 画面の辞書の語の鍵で、Agent API の答えの値ではない（答えは `isDiagnosed` の真偽）。名を変えない |
| `published-entries.json` と `tbl-published-entries.md` の `planActualState` | 検索の答えの前のキー | 中の関数の名。`CR-918` の W5 ⑥ が改める（5 節の終わり） |
| `docs/development-rules/manuscript-schemas/erd.schema.json` の `carry_seat` の注 | `carryElements` | 原稿の手書きの契約の鍵の注で、生成器が読む。外に出ない。直すなら原稿の契約の変更として別に行う |
| `docs/grs-json-converter/index.html` の 8 か所 | `carryElements`・`parentTaskProgressToleranceDays` | α の文書を読む変換器で、前の形を読むのが仕事 |
| `docs/release-notes/` | 前の名 | 出した版の記録 |
| `tests/fixtures/alpha/` と試験のコードの前の名（`cr-571` の検索の行、遅延診断の欄を読む試験ほか） | 前の名 | 試験のコードはコードの名を読む。波 A・B がコードと一緒に改める（仕様の文の引用ではない） |

BGQA100 の答え（`JDG-4842`、2026-12-26。オーナーが a を選んだ）と、それに続けて BOSS-Coordinator が頼んだこと:

26. ⭐ （BGQA100 の 4 個）`AV-37` の `word` → `action`、`AV-9` の `unreliableCount` → `unreliableTaskCount`、`AV-38` の `linkType` → `type`、`AV-9` の `fixLog` → `fixLogEntries`（`AV-43` の部分の名も `fixLogEntries`）。`AM-19` の `parts` の意味、`AM-28`（`readTableRows`）と `AM-32`（`applyFixProposals`）の説明、用語集 `readDelayDiagnosisParts`・`readTableRows`・`applyFixProposals`、`tools/generate_agent_api.py` の `DIAGNOSIS_ALWAYS_KEPT` を直した。⭐ コードの振り分け: **波 A** が `delay-fix-methods.ts`・`delay-fixes.ts` の `DelayFixChoice.word` → `action` と `DelayFixLink.linkType` → `type`、`delay-diagnostics.ts` のレポートの `unreliableCount` → `unreliableTaskCount` と `fixLog` → `fixLogEntries`、それらを読む画面のファイル（7.1 の一覧）を持つ。**波 B** が `agent-api-members.ts` の手で書いた所（`KEPT_DIAGNOSIS_PARTS` の `unreliableTaskCount`、`fixLog` を読む 3 か所）を持つ。⭐ `linkType` → `type` が変わる範囲: Agent API の答えの依存線 `DelayFixLink`（修正案の `before`・`after` の `links` の項）だけ。命令の側に `linkType` の欄は無い（`createDependency` は `predecessorSide`・`successorSide` で種類を決める）。GRS JSON の依存は既に `type`（`JDG-3628`）。指摘の根拠の値 `values` の鍵 `linkType` は残す —— `values` は指摘の証拠を寄せ集めた値で、依存線の値ではない。裸の `type` にすると、何の種類かを鍵が言わなくなる（優先 10 は持ち主の名を繰り返すなと言うだけで、持ち主が依存線でない鍵には当たらない）。⚠️ 同じ答えに `AV-38` の `type` があるので、依存の種類が `type` と `linkType` の 2 つの形で現れる。代わりの名は GRS JSON の鍵と同じ `predecessorLinkType`。オーナーに問うほどではないので、Integrator が `JDG-4842` の注に 1 行残す（10 節）。仕様書の本文の `linkType`（表 T-018 の見出し・`IMPS-318`・`BD-2`・`FA-3`・表の `P-23`）は、GRS JSON の `PredecessorLink.type` の前の名で、用語集の `predecessorLinkType` が `xAppliedToSpec: false` で持つ（`JDG-3628` の仕様への当て込みは `CR-919` の外）。⭐ `readTableRows` の表の名 `fixLog`（`AM-28` の `table` の値）は残す —— 表の名で、並びの名ではない（優先 12 は配列の名に当たる）。
27. ⭐ （用語集）表 T-400 の `AV-9`・`AV-25`〜`AV-43` の名と欄の名のうち、用語集の `key` にも英語の見出しにも無い 63 個を、群 `valueTypes` に足した（`xSince` `2.0.0`、`checkedBasis` は名を決めた裁定と `JDG-4780`、`xUses` は `agentApi`・`spec`・`src`）。③ の 17 の「78 個」は、同じ名が別の形に出るのを重ねて数えていた（例 `taskName` は 6 つの形に出る）。形の名は小文字で始まる鍵にし、`diagnosisBlocker`・`manualEditTarget` は既にある語と欄の名と重なるので、形の鍵を `diagnosisBlockerShape`・`manualEditTargetShape` にした（見出しは `DiagnosisBlocker`・`ManualEditTarget`）。数え方: 表 T-400 の 20 行の名・欄の名・値を、用語集の `key` と `label.en` に照らした（`python3`、2026-12-26）。
28. ⭐ （PR 199 の Verifier の 2.5 節の 2〜4）用語集の Agent API の語 4 つ（`endTask`・`shiftScheduleByMinutes`・`shiftScheduleByMinutesMinutes`・`editDocumentSettings`）の定義の「日程」を「スケジュール」にした（`readDelayDiagnosis` は ③ の 17 で直した文に「日程」が無い）。群 `members`・`refusals`・`valueTypes` の日本語の定義の「版」26 か所と、`scheduleDocumentGrsJsonVersion` の「形式の版」を「バージョン」にした（数え直すと 27。Verifier の 17 は語の数）。`AM-4`（`readStamp`）の説明の「文書の刻印。」を「文書刻印。」にした（`JDG-3603`）。
29. ⭐ （表 T-064、検査 26b）画面の遅延診断レポート（`delay-diagnostics-report.ts`、波 A）が `Schedule` の外から読む 5 個の名を、表 T-064 の `PI-1` に足した: 型 `DelayFixChoiceWord`（`AV-37` の `action` の値）・型 `FindingReason`（`AV-25` の `findingReason`）・`findingRowOf`（観点の名 → 表 T-310・T-311・T-312 の行）・`blockerRowOf`（診断阻害の原因の別 → 表 T-316 の行）・`propertyRowOf`（`AV-34` の `propertyField` → 表 T-016 の行）。画面は行で語を引き、`Agent API` は名で答える（`JDG-4475`）。⚠️ 本枝のコードの `schedule.ts` は 4 個（`DelayFixChoiceWord` のほか）をまだ export しないので、検査 26b は波 A（PR 201）が入るまで赤になる。
30. ⭐ （表 T-310・T-311・T-312・T-316、検査 69）4 つの表に「名」の列を足し、行の ID と `Agent API` の名を 1 対 1 で書いた。名は `AV-25`（`findingReason`）と `AV-30`（`causeType`）が決めた名を写しただけで、新しい名は無い。`VC-13` は名が 2 つ（FS・FF は `successorFinishedPredecessorUnfinished`、SS・SF は `successorFinishedPredecessorNotStarted`）、`VC-8` は欠番のまま。`tools/generate_entity_types.py` の `FINDING_LAYERS` は触っていない（波 A が持つ）。
31. ⭐ （表 T-075、波 B の 2 ファイル）表 T-075 に `UF-295` `selection-answer.ts` と `UF-296` `search-answer.ts`（どちらも `AgentApiEndpoint`、`pure`）を足した。番号は、開いている PR 198・200 が `UF-258`〜`UF-294` を使うので、その次にした。表 T-063 の `UT-4` を 5 ファイルにして「一部は純粋性」とし、表 T-074 の `SU-3` のユニットの数を 237 に、変更履歴 0.29 の行の `AgentApiEndpoint` のユニットの数を 6 にした（検査 33）。開発の記録 `W4-adapter.md` に 2 行を ⬜ 未着手で足した（検査 24）。⚠️ 2 つのファイルは波 B が作るので、本枝では `npm run gen:check` の `tree:check` と検査 18 が `MISSING` を、検査 24 がファイルの読み込みで止まり、試験 `units.contract` が 6 件落ちる。波 B が 2 つのファイルを足すと消える。
32. ⭐ （`AV-16`）`SearchWindowPage` の `taskRows`・`commentBoxRows` の型を、中の型 `SearchRows` の部分から、2.0.0 で決めた答えの名 `readonly TaskSearchRow[]`（`AV-40`）・`readonly CommentBoxSearchRow[]`（`AV-41`）にした。`Agent API` の原稿の `externalTypes` から `SearchRows` を消した（もう答えの形が指さない）。用語集の `searchRows` は画面が使う中の型として残る。
33. ⭐ （再レビュー 163f43e4 の M-a・M-b）`replaceCalendarRules` の `exceptions` の `fromDate`・`toDate` の文（ja・en）を、PR 197 のコード（`edit-calendar.ts` の `stampedExceptions`・`writtenDayText`）の動きに合わせて書き直した —— `fromDate` はその日の 00:00:00、`toDate` はその日の 23:59:00 で書き、命令が時刻を書いても時刻は使わない。一覧の同じ位置の例外日が持っている字と日が同じなら、持っている字を残す。⭐ 公開スキーマ（`grs-commands.schema.json`）の `fromDate`・`toDate` の `pattern` を外した（原稿の `fieldPatterns` を `unpatternedFields` に替えた。保存の形の日時の `pattern` も命令では外す）。暦が今持っている読めない字も受け付けるので、`pattern` を付けると、スキーマで確かめる AI が、読めない字の例外日を持つ暦の一覧を送り直せない。`newStartDay` の `textPattern`（日だけ）は残す。
34. ⭐ （再レビューの Low）用語集の縦ズームの 5 語（`verticalZoomIn`・`verticalZoomOut`・`verticalZoomTo`・`verticalZoomToTargetRatio`・`editVerticalZoom`）の `xSince` を、ほかの新しい語と同じ `2.0.0` にした。名の裁定が `JDG-4780` だけだった 9 語の `checkedBasis` に名を決めた裁定を足した: BGQA97 の `JDG-4838`（`isChecked`・`selectedItems`・`isInSelectionOrder`・`resourceNames`・`taskSearchRow`・`commentBoxSearchRow`・`progressStatusMark`。番号は BOSS-Coordinator が知らせた。rulings.md への書き写しは Integrator）、`JDG-3776`（2 つの検索の行）、`JDG-3742`（`progressStatusMark`）、`JDG-4294`（`documentPartName`・`delayDiagnosisPartName`、席が決めて名だけを見せた AI で確かめた形の名）。
35. ⭐ （再レビュー H3 の注）`ZE-12`（1 束に縦ズームの命令が 2 つあるとき、束の前の画面から数え、後の命令の値を書く）は席が決めた振る舞いである。覆してよい。
36. ⭐ （画面の語の中の鍵、波 A の頼み）画面の辞書 `display-words.json` の択の語の鍵を、`AV-37` の `action` の名にそろえる。`deleteLinkBetween`（依存の循環 `FA-1` で「{predecessor} → {successor} を消す」と出す語）は、同じ `action` `deleteDependency` の別の語なので、`deleteDependency` に 2 つ目の鍵が要る。中の鍵なので席が決めた: `deleteDependencyBetween`（両端の名を言う語。ほかの択と同じく `action` の名を頭に置く）。診断阻害の語の鍵 `wall` と差し込み口 `{wall}` は、`AV-30` の名にそろえて `diagnosisBlocker` と `{diagnosisBlocker}` にする。どれも画面の辞書の鍵で、外に出ない（`JDG-4294`）。当てるのは**波 A**（`display-words.json` と生成物、`delay-diagnostics-report.ts` の `FIX_WORD_PART_OF_CHOICE`・`fixWordPartOf`）。⚠️ 群の名 `delayReportWalls` と、コードの `WALL_WORDS` にも前の語 wall が残る。本表の外とし、残す（波 A が同じ巡で改めてもよい）。

| 今の鍵 | 改める鍵 | 語（ja） |
| --- | --- | --- |
| `deleteLink` | `deleteDependency` | 依存線を消す |
| `deleteLinkBetween` | `deleteDependencyBetween` | {predecessor} → {successor} を消す |
| `keepThisLink` | `keepDependencyDeleteDuplicates` | 依存線を残す |
| `clearPauseValues` | `clearSuspensionValues` | 中断の値を外す |
| `markAsStarted` | `markStarted` | 着手したことにする |
| `finishChildrenOnParentFinish` | `finishChildrenAtParentActualFinish` | 未完了の子をすべて親の実績終了日で完了にする |
| `finishPredecessorsOnMilestoneDate` | `finishPredecessorsAtMilestoneActualFinish` | 未完了の先行をすべてマイルストーンの日で完了にする |
| `markAsFinished` | `markFinished` | 完了にする |
| `markAsStillInProgress` | `markStillInProgress` | まだ作業中とする |
| `wall`（差し込み口 `{wall}`） | `diagnosisBlocker`（差し込み口 `{diagnosisBlocker}`） | {wall}: {cause} |

37. ⭐ （`AV-4`、`JDG-4473`）断りの理由に `actualFinishBeforeActualStart`（実績の最後の日が `actualStart` より前、表 T-220 の `IV-21`）を足し、`finishBeforeStart` の意味を予定だけ（`IV-10`）にした。`JDG-4473` は日の前後が逆の断りを `finishBeforeStart`・`actualFinishBeforeActualStart`・`lastDayBeforeFirstDay` の 3 つに分けたが、原稿は 2 つで、`IV-21` も `finishBeforeStart` を返していた。用語集の `reasonEndBeforeStart`（ラベル `endBeforeStart`、`JDG-4473` で無くした名）を、`reasonFinishBeforeStart`・`reasonActualFinishBeforeActualStart`・`reasonLastDayBeforeFirstDay` の 3 語に分け、前の名を `renames` に残した。当てるのは**波 B**（`edit-document.ts` の `IV-21` の理由を `actualFinishBeforeActualStart` にする。`agent-api-members.ts` の和は生成）。画面の知らせ `RS-88` は語が別で、変わらない。
38. ⭐ （波 B の PR 202 の頼み）表 T-075 に `UF-297` `planned-batch.ts`（`AgentApiEndpoint`、`semi-pure-mutable`）を足した。`applyCommands` がページで展開する命令（`zoomToFit` と縦ズーム）と、展開した命令ごとの送った命令の位置（`AV-22`）を持つ。番号は PR 198・200 の `UF-258`〜`UF-294` と、本 PR の `UF-295`・`UF-296` の次。表 T-063 の `UT-4` を 6 ファイルに、`SU-3` を 238 に、変更履歴の `AgentApiEndpoint` を 7 にし、`W4-adapter.md` に 1 行を足した。表 T-064 に、波 B のコードが部品の外から読む名を足した: `PI-1`（`Schedule`）に型 12 個（`DelayFinding`・`DelayQuantities`・`Bottleneck`・`EndTaskDelay`・`DelayContribution`・`DiagnosisBlocker`・`TaskDiagnosisMark`・`DerivedParentTask`・`TaskDelay`・`ManualEditTarget`・`DelayFixLink`・`FixLogWriter`）、`PI-18`（`InputCommandTranslator`）に `agentVerticalZoomWrites`、`PI-37`（`ScreenRenderer`）に `storedColumnOf`。
39. ⭐ （検査 69、波 B の `COLUMN_KEY_OF_UNSTORED_ROW`）保存しない列の行 ID と `Agent API` の列の鍵の対を、新しい表 T-749（`spec-ch4-07.md`、表 T-374 の後。行 `UK-1`〜`UK-13`、欄は `列` と `列の鍵`）に 1 つにまとめた: `SQ-10`・`DT-8`・`RQ-1`・`FM-1` は `isChecked`、`FM-2` `fixedDateTime`、`FM-3` `fixType`、`FM-4` `findingReason`、`FM-5` `taskName`、`FM-6` `propertyField`、`FM-7` `before`、`FM-8` `after`、`FM-9` `taskType`、`FM-10` `fixedBy`。名は決まった `columnKey`（`AV-17`・`AV-34`・`AV-35`）を写しただけで、新しい名は無い。保存する列は列のフィルターの `column` の名なので載せない。行の頭 `UK`（Unstored column Key）を `row-id-prefixes.json` に足した。波 B は表 T-749 の `列` と `列の鍵` の欄から対を生成し、手で書いた表を消す。⭐ 初めは 4 つの表（T-331・T-347・T-371・T-374）に列を足したが、見出しの行が似て検査 11 が赤になったので、1 つの表にまとめて 4 つの表を元に戻した（基準線は上げない）。
40. ⭐ （`cr-822`）Agent API の呼び出しの形の指紋の 2.0.0 の組を、本 PR の最後の形（`AV-16`・`AV-4` の後）の指紋にした。2.0.0 は出していないので、組を足さずに直した（1.0.0 と同じ扱い。試験の注に書いた）。
41. ⭐ （波 A の頼み、`JDG-4810`）疑義と記載漏れに別々の行 ID を付けた。新しい表 T-750（`spec-ch4-07.md`、表 T-347 の後）に `DK-1`（疑義）と `DK-2`（記載漏れ）を置き、当たるタスクの条件を表 T-347 の `DT-1` から移した。`DT-1` は 2 つを `DK-1`・`DK-2` で指す。ほかのステータスは今の行（`DG-1`〜`DG-4`、`DX-9`）がそのまま指す。語は用語集の `suspicion`（疑義）・`omission`（記載漏れ）のままで、新しい語は無い。行の頭 `DK`（Diagnosis Kind）を `row-id-prefixes.json` に足した。画面の辞書の `delayReportStatuses` は `DX-3` の 1 行を `DK-1`・`DK-2` の 2 行に分け、生成器の `DELAY_REPORT_STATUSES` を `('DG-1', 'DK-1', 'DK-2', 'DG-2', 'DG-3', 'DG-4', 'DX-9')` にする —— **波 A**（読む側と同じ巡）。試験 `cr-716` の 3 つの文は、文が移った 表 T-750 の行を読むようにした。

BGQA98 の問 1（オーナーが a を選んだ）と BGQA104（問 1〜3 をオーナーが全部 a で答えた、2026-12-26）を当てた。どちらも BOSS-Coordinator が頼んだ:

42. ⭐ （BGQA98 の問 1 の a、PR 184 の頼み）表 T-373 の `FA-7`（`VC-7`、未着手なのに中断か再開の日を持つ）の修正方法を「同じ `Task` に `VC-6` が立っていなければ選ぶ、立っていれば手で修正」にした。`VC-6` が立つ間に中断の値を外すと、`actualFinish` が `actualStart` 無しに残り、表 T-019 のどの状態にも当たらないため。`FA-6` を当てると `Task` は完了（`PA-5`）になって `stop` が消え、`VC-7` も消える。命令・開く欄・traces は変えていない。試験 `cr-731-t-373-the-rows-that-mend-themselves` の 1 件（4 つの修正方法の数え方）は PR 184 の作り手が直す。src（`delay-fix-methods.ts`）も PR 184。
43. ⭐ （BGQA104、Verifier の指摘 M-1）遅延診断の指摘の文に出ていた鍵の名と保存の形（`childTaskUids=5,8`・`actualStart=null` など）を、画面の言葉にする仕様を書いた。新しい表 T-751（`spec-ch4-07.md`、表 T-750 の後。行 `FV-1`〜`FV-18`）が、文の形（日本語「観点の語（項目: 値、項目: 値）」、英語「aspect (Item: value; Item: value)」）、値の種類ごとの書き方（空・日付・タスク「名前（UID n）」・タスクの並び・百分率・依存の種別・ラグ）、鍵ごとの項目の名を持つ。新しい表 T-752（行 `FK-1`〜`FK-21`）が、観点ごとの項目の並びを持つ。項目の名は表 T-016 の語と用語集の `childTask` を使い、無い 10 個（中断日・親タスクの候補・子タスクの最も早い／遅い 4 つ・先行の 4 つ）を用語集の新しい群 `findingItems`（`findingItem…`）に足した。`milestone` は書かない（観点の語が言い切っている）。表 T-347 の `DT-7` は 表 T-751 を指す。行の頭 `FV`（Finding Value）と `FK`（Finding Keys）を `row-id-prefixes.json` に足した。`OPQ-17`（付録）から `DT-7` の文型と値の項目の名を外し、表 T-375 の `TX-7` に 表 T-751 の日付（と前から漏れていた `DT-10`）を足した（レビュー d0c0c47d の H1・M3）。コード（辞書の文型と群、生成器、`findingText`、試験）は**コードの波**が当てる（下の 11 節）。
   ⚠️ 記載漏れの指摘は、親が 1 つに決まらない指摘（`VO-4`）も「実績が入力されていない」で始まる。語は BGQA106 で決まり、③ の 44 が足した。
44. ⭐ （BGQA106 の問 1 の a）記載漏れの 4 つの指摘（表 T-312 の `VO-1`〜`VO-4`）に、行ごとの観点の語を足した。`VO-1`「実績開始が入力されていない」／「Actual start not entered」、`VO-2`「予定終了日を過ぎたのに、実績終了も中断も入力されていない」／「Past the planned finish but no actual finish or stop entered」、`VO-3`「後続が着手しているのに、実績終了が入力されていない」／「A successor has started but no actual finish entered」、`VO-4`「親タスクが 1 つに決まらない」／「The parent task cannot be determined」。辞書の `delayReportAspects` に 4 行を足し、生成器の名簿を表 T-312 まで広げた（`VO-5` は問いの語のまま）。`IMPS-569`・`IMPS-581`（`spec-ch4-06.md`）と 表 T-347 の `DT-7` を書き直した。辞書の `missingActual` は、コードが使い終えるまで残す。コードと試験は**コードの波**（11 節の末尾）。

---

## 1. 版

| 何 | 今 | 後 | 理由 |
|:---|:---|:---|:---|
| Agent API | 1.1.0 | **2.0.0** | 答えのキーと値を改め、`CM-111` の書ける所を減らし、理由と欄を外す壊れる変更（規則 10、`JDG-4780`）。`agent-api-revisions.json` の 2.0.0 の行は `whenRelayIsOlder` と `whenPageIsOlder` を `refuse` にした（メジャーが違う取次とページはつながない） |
| `CR-822` の試験 | 1.1.0 の組まで | 2.0.0 の組を 1 つ足した（指紋 `f162a5c8…8e7091`） | 1 つの CR で版を上げるのは 1 回（規則 10 の 2 節） |
| GRS JSON | 1.1.0 | 1.1.0 のまま | キーと値を変えない。スキーマの説明の文 1 か所（#18）だけ。説明の文の直しが版に効くかは Integrator が規則 10 で決める |
| `grsApp`・`grsRelay` の BuiltAt | — | Integrator が上げる | 生成物（`mcp-tool-descriptions.json`・`grs-commands.schema.json` ほか）が変わる |

## 2. 本 PR が当てたもの（原稿と生成物）

| ファイル | 中身 |
|:---|:---|
| `docs/spec/_source/document-commands.json` | `CM-111` の `set` と `carries`、`CM-117`〜`CM-120`、仮マーク 9 か所を外す |
| `docs/spec/_source/agent-api-members.json` | 版 2.0.0、`AV-3`・`AV-4`・`AV-5`・`AV-7`・`AV-9`・`AV-17`・`AV-19`〜`AV-22`、`AV-25`〜`AV-43`、`externalTypes`、`AM-3`・`AM-8`・`AM-9`・`AM-13`・`AM-19`・`AM-25`・`AM-30`・`AM-31`・`AM-33`、`mcpInstructions` の例、仮マーク 6 か所を外す |
| `docs/spec/_source/agent-api-revisions.json` | 2.0.0 の行 |
| `docs/spec/_source/state-machines.json` | `verticalZoomInRequested` の元の行（`ZE-7`・`ZE-9` を足す）と注（退いた `setZoom` の文を消す） |
| `docs/spec/_source/glossary.json` | 7 語の改名（記録つき）、3 語を外す、5 語を足す（`verticalZoomIn`・`verticalZoomOut`・`verticalZoomTo`・`verticalZoomToTargetRatio`・`editVerticalZoom`）、6 語に `checkedBasis` |
| `docs/spec/_source/published-entries.json` | 全体表示期間・追加のタイムゾーン（5 か所） |
| `docs/spec/_source/erd.json` | `lagFormat` の英語の説明 `as it is` → `unchanged` |
| `docs/spec/spec-ch4-08.md` | `ZE-4` に 1 文、`ZE-7`〜`ZE-12` |
| `docs/spec/spec-ch4-07.md` | `DT-1`・`DT-7`・`RW-4`・`RW-6` の疑義と記載漏れ |
| `docs/spec/spec-ch4-15.md` | 表 T-035 の `AG-15` |
| `tools/generate_document_commands.py` | `agent_rows`（`agent: false` の行を AI に見える全部の形から外す） |
| `tests/contract/cr-822-a-call-shape-change-raises-the-agent-api-version.contract.test.ts` | 2.0.0 の組 |
| 仕様の文を引く試験 11 本と `tests/system/cr-660-the-two-table-windows-on-the-shipped-build.test.ts` | 新しい文と版に合わせた引用（6 節） |
| `docs/development-rules/03-implementation.md` | 生成の定数の名簿に `EDIT_VERTICAL_ZOOM_CLEARS`（検査 30） |
| `studies/76-grs-json-beta-shape/terms/agent-api-provisional-names.tsv` | 印の付いた 15 行を消す |
| 生成物 | `npm run gen` の出力（`_assets/tbl-*.md`、`grs-commands.schema.json`、`grs-document.schema.json`、`source-relations.json`、`src` の生成の区画 4 ファイルと `mcp-tool-descriptions.json`、`docs/review/public-entry-index.md`、用語集の控え 2 つ） |

## 3. 影響（`impact.py` と `induced.py`。2026-12-26、本枝の木）

| 表 | 行（前 → 後） | 指す要求 | 2 次 |
|:---|:---|---:|---:|
| T-108 | 49 → 53 | 26 | 71 |
| T-262 | 6 → 12 | 5 | 54 |
| T-400 | 22 → 41（レビューの後に `AV-42`・`AV-43` を足した） | 1 | 1 |
| T-107 | 30 → 30 | 10 | 59 |
| T-035 | 13 → 14 | 17 | 78 |
| T-347 | 10 → 10 | 8 | 51 |
| T-315 | 4 → 4 | 12 | 43 |
| T-373 | 26 → 26（`FA-7` の中身だけ。③ の 42） | 3 | 13 |
| T-751 | 0 → 18（新しい表。③ の 43） | 2 | 30 |
| T-752 | 0 → 21（新しい表。③ の 43） | 1 | 12 |

`induced.py T-108 T-262 T-400 T-107 T-035 T-347` → 種 6、種の間の辺 0、閉路 0（前と同じ）。  
`induced.py T-751 T-752 T-347 T-373 T-374 T-375` → 種 6、種の間の辺 0、閉路 0。

## 4. 縦ズームの命令（表 T-108、表 T-262）

| ID | 確定名 | 運ぶ値 | 何を担うか |
|:---|:---|:---|:---|
| `CM-117` | `verticalZoomIn` | 無い | 縦の (+) ボタンの 1 押しと同じ（`ZE-7`） |
| `CM-118` | `verticalZoomOut` | 無い | 縦の (-) ボタンの 1 押しと同じ（`ZE-8`） |
| `CM-119` | `verticalZoomTo` | `targetRatio` | 縦の倍率が `targetRatio` に着くまでボタンを押したときと同じ。倍率はちょうど `targetRatio`、範囲の外なら端（`ZE-9`〜`ZE-11`） |
| `CM-120` | `editVerticalZoom`（`agent: false`） | `set` の `/verticalZoom/ratio`・`/verticalZoom/automaticallyShownDepth` | 画面の内の命令。人の入力・全体表示・`CM-117`〜`CM-119` の結果を書く |

## 5. 答えの形（表 T-400 に書き下ろした形）

| ID | 形 | 欄 |
|:---|:---|:---|
| `AV-9` | `DelayDiagnosisReport` | `isDiagnosed`・`statusDate`・`findings`・`bottlenecks`・`endTaskDelays`・`diagnosisBlockers`・`unreliableTaskCount`・`diagnosisMarks`・`finishedDelayContributions`・`derivedParentTasks`・`delays`・`fixProposals`・`fixLogEntries` |
| `AV-25` | `DelayFinding` | `findingReason`・`findingType`・`fixStageIndex`・`taskUid`・`taskName`・`values`・`suggestedActualFinish` |
| `AV-26` | `DelayQuantities` | `taskUid`・`taskName`・`dependencyDelayMinutes`・`internalDelayMinutes`・`delayContributionMinutes`・`reachedEndTaskCount` |
| `AV-27` | `Bottleneck` | `AV-26` の欄 ＋ `bottleneckAncestorTaskUids` |
| `AV-28` | `EndTaskDelay`（今の `TerminalPushOut`） | `taskUid`・`taskName`・`endTaskDelayMinutes`・`delayContributions` |
| `AV-29` | `DelayContribution`（今の `givenTo` の項） | `taskUid`・`delayContributionMinutes` |
| `AV-30` | `DiagnosisBlocker`（今の `AnalysisWall`） | `causeType`・`causeTaskUid`・`stoppedTaskCount`・`stoppedTaskUids` |
| `AV-31` | `TaskDiagnosisMark`（今の `DelayMarkerState`） | `taskUid`・`diagnosisMark` |
| `AV-32` | `DerivedParentTask` | `taskUid`・`parentTaskUid` |
| `AV-33` | `TaskDelay`（今の `LateDays`） | `taskUid`・`progressStatus`・`delayWorkingDays` |
| `AV-34` | `FixProposalRow` | `key`・`findingReason`・`taskUid`・`taskName`・`propertyField`・`before`・`after`・`fixType`・`choices`・`chosenChoiceKey`・`suggestedDay`・`isChecked`・`isCheckable`・`causedBy`・`refusalReason`・`manualEditTarget`・`relatedTaskUids`・`fixStageIndex`・`parentTaskDepth`・`applyIndex`・`commands`（`fixRow` は消す） |
| `AV-35` | `FixLogRow` | `findingReason`・`taskUid`・`taskName`・`propertyField`・`before`・`after`・`fixedDateTime`・`fixedBy`・`applyIndex`・`isCascade` |
| `AV-36` | `ManualEditTarget`（今の `DelayFixOpenField`） | `taskUid`・`propertyField` |
| `AV-37` | `DelayFixChoice` | `key`・`action`・`predecessorUid`・`successorUid`・`dateTime`・`taskGroupName`・`after`・`commands` |
| `AV-38` | `DelayFixLink` | `predecessorUid`・`successorUid`・`type`・`linkLag` |
| `AV-39` | `Selection` | `selectedItems`・`isInSelectionOrder` |
| `AV-40` | `TaskSearchRow` | `taskUid`・`taskName`・`resourceNames`・`start`・`finish`・`percentComplete`・`actualStart`・`actualFinish`・`progressStatus`・`progressStatusMark`・`milestone`・`taskGroupPath`・`taskGroupId` |
| `AV-41` | `CommentBoxSearchRow` | `commentBoxId`・`text`・`taskGroupName`・`leaderTargetDay`・`taskGroupId` |
| `AV-42` | `DocumentPartName`（文字列の値の並び。生成する） | `readDocument` の `parts` が名指せる 19 個（GRS JSON のキー） |
| `AV-43` | `DelayDiagnosisPartName`（文字列の値の並び。生成する） | `readDelayDiagnosis` の `parts` が名指せる 10 個（`AV-9` の欄の名） |

- 修正前・修正後の値 `DelayFixValue` は判別子 `type`: `empty` ／ `dateTime`（欄 `dateTime`）／ `dateTimes`（欄 `dateTimes`）／ `flag`（欄 `isResumeDateConfirmed`）／ `links`（欄 `links`）。
- 選んだ物 `SelectedItem` は判別子 `type`: `task`（`taskUid`）／ `dependency`（`successorUid`・`index`）／ `highlightBox`（`highlightBoxId`）／ `commentBox`（`commentBoxId`）／ `statusLine` ／ `parentTaskLink`（`childTaskUid`）。
- 表の列の鍵の値（`AV-17` の `columnKey`、`AV-20` の `columnKey`。今は仕様の行 ID）は、GRS JSON がその列を保存する名にする（`JDG-3285`、BGQA88 の問 1〜4、BGQA97）。行 ID と保存の名の対応は `search-table-filters.ts` の `STORED_COLUMN_OF_ROW` が既に持つ。画面と保存は行 ID のまま、Agent API の答えだけを置き換える。

| 表 | 今 → 後 |
|:---|:---|
| 検索（表 T-331） | `SQ-1` taskName・`SQ-2` resourceNames・`SQ-3` start・`SQ-4` finish・`SQ-5` progressStatus・`SQ-6` taskGroupPath・`SQ-10` isChecked・`SQ-11` percentComplete・`SQ-12` actualStart・`SQ-13` actualFinish・`SQ-14` taskType（コメントボックスの `SQ-7`〜`SQ-9` は text・taskGroupName・leaderTargetDay） |
| 遅延診断レポート（表 T-347） | `DT-1` diagnosisStatus・`DT-2` resourceNames・`DT-3` percentComplete・`DT-4` taskName・`DT-5` planDates・`DT-6` actualDates・`DT-7` diagnosisReason・`DT-8` isChecked・`DT-9` taskType・`DT-10` estimatedFinish |
| 担当リスト（表 T-371） | `RQ-1` isChecked・`RQ-2` resourceName・`RQ-3` resourceSelectionStatus・`RQ-4` assignedTaskCount・`RQ-5` assignedTaskNames |
| 修正案・修正の記録（表 T-374） | `FM-1` isChecked・`FM-2` fixedDateTime・`FM-3` fixType・`FM-4` findingReason・`FM-5` taskName・`FM-6` propertyField・`FM-7` before・`FM-8` after・`FM-9` taskType・`FM-10` fixedBy |

- 検索の答えのキー `planActualState` → `progressStatus` は本 CR が持つ。中の識別子（関数 `planActualState`、型 `PlanActualState`、`display-words.json` の鍵 `planActualStates`）は、本 CR のコードの後に `CR-918` の波 W5 が改める。

## 6. 検査（本 PR の頭）

検査の要約の行は PR の本文に貼る。③ の 42・43 と、そのレビュー（d0c0c47d）の直しの後の頭で測り直した（2026-12-26。土台は PR 201 の頭 `283f4c66` で、波 A・B が入っている）。

- 生成: `npm run gen:check` は緑（終わりの値 0）。
- 仕様の検査: `bash .claude/skills/spec-graph-check/check.sh` は `FAILURES ABOVE -- red: 23 37 55 58 66 85 97`。土台 `283f4c66` は `red: 23 37 55 58 66 85`。増えた 97 は、表 T-751・表 T-752 の 39 行にまだ実装が無いため（`below-unbuilt: 430 > 391 held`、増えた 39 は `FV-1`〜`FV-18` と `FK-1`〜`FK-21`）。コードの波が入ると消える。
  - 23・37・55・58・66・85 は土台からの赤（58 はクラウドに msedge が無い）。
- 型検査: `npm run typecheck` は緑。build: `npm run build` は緑。
- 単体と契約の試験: `npx vitest run` で `Test Files 1 failed | 875 passed (876)`、`Tests 1 failed | 66080 passed | 53 expected fail | 24 skipped | 10 todo (66168)`。落ちる 1 件は `cr-731-t-373-the-rows-that-mend-themselves` の「T-373 gives every row one of the four fix types, FA-3 alone by its content」で、③ の 42 の `FA-7` による。PR 184 の作り手が直す。
- ⭐ 仕様の文を一字一句で持つ試験は、本 PR が新しい文に合わせた（弱めていない。`cr-660`・`cr-670`・`cr-716`・`cr-561`・`cr-760-clauses`・`cr-856-f`・`cr-765-the-clauses`・`cr-423`・`uf-27-28-29` の版、`cr-882`・`uf-185` の下限の版、`cr-765-the-mcp-tool-inputs-are-the-printed-arguments` の 3.1 の文と導き方、`cr-731-t-373` の欠番の行、`cr-822` の 2.0.0 の指紋、`cr-716` の 表 T-750 へ移った文）。
- 合流で入れた 2 本の試験（PR 185 の `rvf-45-…`、PR 189 の `cr-918-w4b-…`）は、PR 196 が改めた `taskGroupLanesWidthWithoutTaskGroupPanel` の名に合わせた（合流のコミット）。

## 7. 分け方（Implementer 2 人が並べて直せる形）

⭐ 土台: 波 A と波 B は、本枝（`claude/project-thread-q207zk`）の頭から切る。本枝は PR 186（`115e2bf3`）・185・188・189・190・196 を合流した後の木である（2026-12-26、合流 `42ff4f20`）。⭐ Integrator は本 PR と波 A・B を同じ取り込みで入れる（本 PR だけでは型検査が赤）。波 C は A と B の後。

⭐ 完了の条件: 波 A と波 B を合流した木で、`npx tsc --noEmit` の `error TS` が 0、`npm test` の落ちる試験が本 PR の前の基準（`tests/` の `expected fail` を除く）と同じ。どちらの波も、ひとりでは型検査の緑を見られない（`agent-api-members.ts` の生成した型が両方の名を読む）。それぞれの波は、相手の枝ができたら手元で合流して確かめる。

### 7.1 波 A（遅延診断）

- 中身: `AV-9`・`AV-25`〜`AV-38` の名に、中の型と値をそろえる（観点の名・択の語・`propertyField` の値・`DG-` と `DL-` と `DW-` の値を名に、`fixStageIndex` を 0 から、鍵を名で組む、`fixRow` を消す）。疑義と記載漏れを 2 つの状態に分ける（`DT-1`・`DT-7`・`RW-4`・`RW-6`）。`actualFinishBeforeActualStart`（`JDG-4473`）。`scheduleWithCreatedTask` を消す（`JDG-4478`）。`VC-8` と `FA-8` を消す（③ の 13）。BGQA100 の 4 個のうち、`DelayFixChoice.word` → `action`、`DelayFixLink.linkType` → `type`、レポートの `unreliableCount` → `unreliableTaskCount`・`fixLog` → `fixLogEntries`（③ の 26）。表 T-314 の量の名 `dependencyDelayMinutes`・`internalDelayMinutes`・`delayContributionMinutes`（`AV-26`。③ の 24）。`display-words.json` の択の語の鍵 10 個を `action` の値に合わせる（③ の 25 の表。読む側と同じ巡）。
- 触ってよいファイル（これ以外は読むだけ）:
  - `src/entity/document-model/schedule/delay-diagnostics.ts`
  - `src/entity/document-model/schedule/delay-fixes.ts`
  - `src/entity/document-model/schedule/delay-fix-methods.ts`
  - `src/entity/document-model/schedule/delay-diagnostics-report-table.ts`
  - `src/entity/document-model/schedule/task-delay.ts`
  - `src/use-case/run-delay-diagnostics/run-delay-diagnostics.ts`
  - `src/use-case/edit-document/task-plan-actual.ts`
  - `src/use-case/validate-imported-document/validate-imported-document.ts`
  - `src/adapter/screen-renderer/delay-diagnostics-report.ts`（⛔ 波 A だけが持つ）
  - `src/framework/dom-screen-surface/delay-fix-cells-drawing.ts`
  - `src/framework/single-html-shell/delay-diagnostics-hold.ts`
  - `src/framework/single-html-shell/delay-diagnostics-report-window.ts`
  - `docs/spec/_source/display-words.json` の `delayReportStatuses` と `VC-8` の語だけ、と生成物 `src/adapter/screen-renderer/display-words.json`（⚠️ `CR-918` の W1・W2 を取り込んだ後。③ の 15）
  - `tests/unit/cr-618-same-day-links-hold.test.ts`（表 T-314 の列とコードの欄を突き合わせる。本 PR の後、波 A が欄を改めるまで赤。③ の 24）
  - 上のファイルを読む試験のうち、7.2 の試験の一覧に無いもの（`grep -rlE "delay-diagnostics|delay-fixes|delay-fix-methods|task-plan-actual|validate-imported-document|delay-fix-cells-drawing" tests` で 2026-12-26 に 36 ファイル）
- ⛔ 触らない: `src/adapter/agent-api-endpoint/` の下全部（波 B）。

### 7.2 波 B（Agent API の答えと縦ズーム）

- 中身: `agent-api-members.ts` の手で書いた所（型の import、`KEPT_DIAGNOSIS_PARTS` の `isDiagnosed`、列の鍵の値を 5 節の対応で GRS JSON の名に、`rowKey`・`columnKey`・`savedFileBytes`・`exportedContent`・`grsJsonText`・`saveFolderPath`、`retiredName` の型を外す）。選択と検索の答え（`AV-39`〜`AV-41`）を口で写す（③ の 14）。部分の名の列挙に無い名を GRS Relay で断る（③ の 9）。縦ズームの命令（`verticalZoomIn`・`verticalZoomOut`・`verticalZoomTo` を人のボタンと同じ道で、バッチの前の画面から展開する。③ の 11。`CM-111` の道を閉じ、人の縦ズームは `CM-120` で書く）。BGQA100 の 4 個のうち、`agent-api-members.ts` の `KEPT_DIAGNOSIS_PARTS` を `isDiagnosed`・`statusDate`・`unreliableTaskCount` に、`fixLog` を読む 3 か所を `fixLogEntries` に（③ の 26）。`scrollPosition.leftEdgeDay` の読めない日を `S-77`（`unusableDate`）で断る（`edit-document-settings.ts` の `isScrollPosition`。③ の 23。PR 197 の後に書く —— 7.4）。
- 触ってよいファイル（これ以外は読むだけ）:
  - `src/adapter/agent-api-endpoint/agent-api-members.ts`（手で書いた所。生成の所は `npm run gen` が書く）
  - `src/adapter/agent-api-endpoint/relayed-call.ts`（同じ。手で書いた import に `DocumentPartName`・`DelayDiagnosisPartName` を足す）
  - `src/adapter/agent-api-endpoint/selection-answer.ts`（新しく作る。下の表）
  - `src/adapter/agent-api-endpoint/search-answer.ts`（新しく作る。下の表）
  - ⭐ 2 つの新しいファイルの表 T-075 の行（`UF-295`・`UF-296`、`pure`）と `W4-adapter.md` の行は本 PR が書いた（③ の 31）。ファイルの頭の `@unit`・`@purity` はその行に合わせる。`W4-adapter.md` は段の欄だけを進める。
  - `src/framework/mcp-relay-server/mcp-relay-server.ts`（手で書いた所）
  - `src/use-case/edit-document/edit-document-settings.ts`
  - `src/use-case/edit-document/edit-document.ts`
  - `src/use-case/apply-document-change/document-change-plan.ts`
  - `src/adapter/input-command-translator/zoom-and-fit.ts`
  - 試験（型検査が名指す 14 本）: `tests/contract/cr-765-t-400-the-value-types.contract.test.ts`・`cr-765-the-agent-api-type-and-the-relayed-params.contract.test.ts`・`cr-766-the-command-unions-carry-the-printed-values.contract.test.ts`・`cr-796-s4-the-ai-reads-in-small-pieces.contract.test.ts`・`cr-851-day-fields-a-tip-on-a-task-jump-and-the-prompt-base.contract.test.ts`・`cr-851-vertical-zoom-steps-and-beta-files.contract.test.ts`・`cr-851-zoom-depth-and-agent-messages.contract.test.ts`・`cr-915-ex-17-19-a-note-key-never-reaches-mspdi.test.ts`・`dfc-378-a-write-that-changed-nothing-answers-the-same-document.test.ts`・`dfc-459-1701-hs-12-the-ai-reads-the-save-time-the-header-shows.test.ts`・`if-7-snapshot-source.test.ts`（以上 `tests/contract/`）、`tests/unit/t-390-the-resource-list-rows.test.ts`・`tests/unit/uf-27-28-29.test.ts`・`tests/unit/use-case.test.ts`
  - 試験（型検査は通るが落ちる 10 本。6 節）: `tests/contract/` の `cr-765-t-107-the-printed-call-shapes.contract.test.ts`・`cr-766-t-108-the-printed-commands-and-the-values-they-carry.contract.test.ts`・`cr-766-the-applycommands-input-is-one-choice-per-command.contract.test.ts`・`cr-766-the-generators-print-the-commands-from-the-manuscript.contract.test.ts`・`cr-796-s2-tool-inputs-every-client-keeps.contract.test.ts`・`cr-796-s3-the-ai-reads-english-without-row-ids.contract.test.ts`・`cr-806-m-the-commands-schema-has-defs-and-the-page-counts-the-fit.contract.test.ts`・`cr-593-a-held-field-keeps-its-text-while-the-zoom-moves.test.ts`・`w3-t4-a-saved-export-span-draws-one-picture.test.ts`・`dfc-2642-every-t-108-command-takes-the-values-its-manuscript-row-names.test.ts`
  - 新しい試験（8 節の場面）
- ⛔ 触らない: `src/entity/document-model/selection/selection.ts`・`src/entity/document-model/schedule/schedule-search.ts`・`src/adapter/screen-renderer/search-panel.ts`・`search-table-filters.ts`（読むだけ。中の名は `CR-918` の W5）と、7.1 のファイル全部。
- ⚠️ 波 B の試験の一覧にある試験が、遅延診断の答えの値（`readDelayDiagnosis` の欄や値）を持つとき、期待の値は表 T-400 の `AV-9`・`AV-25`〜`AV-38` に従って波 B が書く。値は仕様が決めるので、波 A のコードを待たない。

### 7.3 2 つの波が受け渡す型（名と export するファイル）

`agent-api-members.ts`（波 B）は、下の名を下のファイルから import する。⛔ 名と場所はこの表のとおりにする（2 人が別の名・別の場所を選ばない）。欄の名は表 T-400 のとおりで、生成の検査 `SameFieldNames` が照らす。

| 名（表 T-400） | export するファイル | 作る波 | 今の src |
|:---|:---|:---|:---|
| `DelayFinding`（`AV-25`）・`FindingValues`（`AV-25` の `values` の型。`Readonly<Record<string, FindingValue>>`） | `src/entity/document-model/schedule/delay-diagnostics.ts` | A | `DelayFinding` は在る（欄を改める）。`FindingValues` は新しい名 |
| `DelayQuantities`（`AV-26`）・`Bottleneck`（`AV-27`）・`EndTaskDelay`（`AV-28`）・`DelayContribution`（`AV-29`）・`DiagnosisBlocker`（`AV-30`）・`TaskDiagnosisMark`（`AV-31`）・`DerivedParentTask`（`AV-32`）・`TaskDelay`（`AV-33`） | `src/entity/document-model/schedule/delay-diagnostics.ts` | A | `DelayQuantities`・`Bottleneck`・`DerivedParentTask` は在る。ほかの 5 つは `TerminalPushOut`・`AnalysisWall`・`DelayMarkerState`・`LateDays` ほかを改めて作る |
| 遅延診断のレポート（`AV-9` と同じ欄。中の名は `DelayDiagnosticsReport` のまま、綴りは波 C） | `src/entity/document-model/schedule/delay-diagnostics.ts` | A | 在る（欄を改める） |
| `DelayFixLink`（`AV-38`）・`DelayFixValue`（`AV-34` の `before`）・`DelayFixChoice`（`AV-37`）・`ManualEditTarget`（`AV-36`） | `src/entity/document-model/schedule/delay-fix-methods.ts` | A | `ManualEditTarget` のほかは在る（`DelayFixOpenField` を改める） |
| `FixProposalRow`（`AV-34`）・`FixLogRow`（`AV-35`）・`FixLogWriter`（`AV-35` の `fixedBy`） | `src/entity/document-model/schedule/delay-fixes.ts` | A | 在る（欄を改める） |
| `Selection`（`AV-39`）・`SelectedItem`（`AV-39` の `selectedItems`）と、中の選択から写す関数 `selectionAnswerOf` | `src/adapter/agent-api-endpoint/selection-answer.ts` | B | 新しいファイル。中の `Selection`（`selection.ts`）は名を変えない |
| `TaskSearchRow`（`AV-40`）・`CommentBoxSearchRow`（`AV-41`）と、中の検索の行から写す関数 `searchAnswerOf` | `src/adapter/agent-api-endpoint/search-answer.ts` | B | 新しいファイル。中の行（`schedule-search.ts`）は名を変えない |

⚠️ 波 A の型を待つ間、波 B は上の表の名と場所に向けて書く。波 A は名と場所を変えない（変えるときは BOSS-Coordinator に告げ、本表を直す）。

### 7.4 開いている PR との重なり（2026-12-26 に合流した後）

PR 185・186・188・189・190・196 は本枝に合流したので、波 A・B はその上で書く（PR 196 が改めた `taskGroupLanes` の名ほか）。まだ合流していない PR:

| PR | 重なる波 | 重なるファイル | 扱い |
|:---|:---|:---|:---|
| 184（FA-14） | A | `delay-fix-methods.ts` | 波 A の前に取り込むか、波 A が後で合流する。Integrator が順を決める |
| `CR-918` の W1・W2（枝 `claude/project-thread-11di7n`） | A | `display-words.json` と生成物 | ③ の 15 |
| `CR-918` の W5 ⑥（`planActualState` の中の名） | A・B | 8 ファイル | `CR-919` のコードの後（`CR-918` の文のまま） |
| 197（JDG-3261、命令の日の形。頭 `b978473b`） | A・B | 波 A: `task-plan-actual.ts`。波 B: `edit-document.ts`・`edit-document-settings.ts`・`document-change-plan.ts`、試験 `use-case.test.ts` | ③ の 21・23 は PR 197 のコードを仕様に書いたもの。波 A・B は PR 197 を取り込んでから当てる（`leftEdgeDay` の理由は PR 197 の `isScrollPosition` の上で直す）。Integrator が順を決める |

### 7.5 波 C（綴り）

`Diagnostics` → `Diagnosis`（`JDG-3512`・`JDG-3698`）。手順は下書きの 12 節。触るファイル: src 33 ファイル、試験 70 ファイル（`grep -rlE "[Dd]elayDiagnostics" src tests` で数え直す）。A と B の後。

## 8. 場面（Gherkin。波 A・B の試験と、Verifier が照らす場面）

```gherkin
Feature: The delay diagnosis answer names what each value means

  Scenario: An AI reads the delay diagnosis with meaningful names
    Given a document with a status date and a chain of tasks that runs late
    When the AI calls readDelayDiagnosis with no parts
    Then the answer has isDiagnosed true
    And every entry of diagnosisMarks has taskUid and diagnosisMark
    And every finding has findingReason and a fixStageIndex from 0 to 5
    And no value in the answer matches the row id form "[A-Z]{2,3}-[0-9]+"

  Scenario: An AI sends a part name of Agent API 1.x
    When the AI calls readDelayDiagnosis with parts ["markerStates"]
    Then GRS Relay refuses the call with the reason malformedRequest without calling the page
    And the refusal message names markerStates

  Scenario: An AI sends an unknown part name to readDocument
    When the AI calls readDocument with parts ["tasks", "taskVisuals"]
    Then GRS Relay refuses the call with the reason malformedRequest without calling the page
    And the refusal message names taskVisuals

  Scenario: The part names are listed in the tool input
    When the AI lists the tools of GRS Relay
    Then the parts items of readDelayDiagnosis are the string enum of the ten part names
    And the parts items of readDocument are the string enum of the nineteen part names

Feature: Suspicion and Omission are two statuses

  Scenario: A saved filter that hides Suspicion keeps Omission visible
    Given a document saved with hiddenValues ["suspicion"] on the status column
    And a task with only an omission finding
    When the person opens the document and runs the Delay Diagnosis
    Then the report shows the task with the status Omission

Feature: The AI zooms the vertical axis the way a person does

  Scenario: verticalZoomTo to a larger ratio
    Given a drawn page with the vertical ratio 1 and task groups that can show deeper
    When the AI sends verticalZoomTo with targetRatio 3
    Then the automatically shown depth is the deepest depth that changes the drawn task groups
    And the vertical ratio is exactly 3
    And verticalZoomInRequested happened once

  Scenario: verticalZoomTo to a smaller ratio keeps the levels
    Given a drawn page with the vertical ratio 2.5 and four levels of task groups shown
    When the AI sends verticalZoomTo with targetRatio 0.01
    Then the vertical ratio is the smallest vertical ratio
    And four levels of task groups are still shown

  Scenario: verticalZoomTo to the current ratio changes nothing
    Given the vertical ratio 2 and task groups A1 and A2 that are hiddenUntilZoomIn
    When the AI sends verticalZoomTo with targetRatio 2
    Then the vertical ratio is 2
    And A1 and A2 are still hiddenUntilZoomIn
    And the edit history has no new step

  Scenario: verticalZoomIn takes no field
    When the AI sends verticalZoomIn with targetRatio 3
    Then the batch is refused with the reason malformedRequest

  Scenario: The AI can no longer write the vertical zoom directly
    When the AI sends editDocumentSettings with set verticalZoom ratio 3
    Then the batch is refused with the reason malformedRequest
    And the refusal message names the field /set/verticalZoom

  Scenario: The screen command is not offered to the AI
    When the AI reads the commands schema
    Then no command has the type editVerticalZoom

  Scenario: The AI sends the screen command
    When the AI sends applyCommands with a command of the type editVerticalZoom
    Then the batch is refused with the reason malformedRequest
    And the vertical ratio and the depth do not change

  Scenario: Two vertical zooms in one batch
    Given a drawn page with the vertical ratio 1
    When the AI sends verticalZoomIn and verticalZoomIn in one batch
    Then the vertical ratio and the depth are those of one verticalZoomIn
    And verticalZoomInRequested happened twice

  Scenario: A vertical zoom counts from the screen drawn before the batch
    Given a drawn page whose task groups show no deeper level
    When the AI sends createTask under a new task group and verticalZoomIn in one batch
    Then the depth step of verticalZoomIn reads the task groups drawn before the batch

  Scenario: A document saved before the change still opens
    Given a GRS JSON document saved with grsJsonVersion 1.1.0
    When the person opens the document
    Then GRS opens the document without a question

  Scenario: Undo after a zoom in that showed hidden task groups
    Given task groups A1 and A2 that are hiddenUntilZoomIn
    When the AI sends verticalZoomIn
    And the AI undoes its last edit
    Then A1 and A2 are hiddenUntilZoomIn again
    And the vertical ratio and the depth stay as the zoom in left them
```

⭐ 部分の名は、道具の入力の形で列挙に閉じ、列挙に無い名は取次が `malformedRequest` で断る（`AG-15` に 1 文、Reviewer の H2。③ の 9）。

## 9. AI に見える英語の文（BGQA92 の問 9〜11、BGQA94、BGQA95 の答え。表 T-108 と `AM-9` に入れた）

```text
verticalZoomIn   Zooms the vertical axis in by one press of the vertical (+) button. Send verticalZoomIn alone in a batch, after the edits that change the rows.
verticalZoomOut  Zooms the vertical axis out by one press of the vertical (-) button. At the smallest vertical ratio, one press shows one level of task groups fewer. Send verticalZoomOut alone in a batch, after the edits that change the rows.
verticalZoomTo   Presses the vertical (+) or (-) button until the vertical ratio reaches targetRatio, and ends with the vertical ratio at exactly targetRatio, or at the end of the range when targetRatio is outside the range. Send verticalZoomTo alone in a batch, after the edits that change the rows.
undoEdit         Zooms are not steps of the edit history, except that a zoom in that makes hiddenUntilZoomIn task groups appear writes one step for those task groups.
```

初見の AI の読み（Sonnet、毎回新しい読み手）: 案 b 27/27、ちょうど `targetRatio` の文 36/36（`/mnt/project-files/bgqa95/blind/`）。

`AM-19` の英語の説明は、名を新しい名に替え、行 ID の数の読み方の 2 文を下の 2 文に替えた（下書きの 3 節）。

```text
delays lists every task that is Delayed against the status date, one entry per task: taskUid, delayWorkingDays (the working days of the delay) and progressStatus (inProgress: In progress past the planned finish; notStarted: Not started past the planned start; suspendedWithResumeDate: suspended past the planned resume date).
diagnosisMarks gives the diagnosis mark of each task: taskUid and diagnosisMark (unreliable: Unreliable, fix needed; bottleneck: Bottleneck; bottleneckPath: Bottleneck path; delay: Delayed).
```

## 10. 台帳に写す文（Integrator へ）

| 台帳 | 写す文 |
|:---|:---|
| `rulings.md`（BGQA97 の問 1 の a） | ⭐ 「97OK」（2026-12-26 14:54 JST。GQA BGQA97 の問 1「新しい名 17 個」。`docs/development-records/owner-qa/goodrelax-qa-b97-agent-api-answer-names.md`）: 表のとおり全部。`columns[].key` と `cells[].column` はどちらも `columnKey`（同じ値に同じ名）。当てる所 `agent-api-members.json`（`CR-919`）。JDG の番号が付いたら、用語集の 7 語の `checkedBasis` と改名の記録の `basis`（今は `JDG-4780`・`JDG-4807`）に足す |
| `rulings.md`（JDG-4833〜4835 の注） | ⭐ BGQA95 の問 1 の b で、`JDG-3675` の「向きに逆らう数は断る」は無くなり、「今と同じ数は断らず、何も変えない（帯も出さない）」に改まった。目標が小さい `verticalZoomTo` は下限で止まり、段を減らさない |
| `rulings.md`（JDG-4836・4837 の注） | ⭐ `JDG-3301` の「やめた名は専用の理由で断り代わりの名を返す」の 1 文を改めた（表 T-035 の `AG-15`）。ほかの決まりは残す |
| `rulings.md`（JDG-4786 の注） | ⭐ `CR-919` が全部を当てる: 名 `actualFinishWithResumeValid` を Agent API から外し、表 T-310 の `VC-8` と 表 T-373 の `FA-8` を欠番にした（PR 195）。src の `VC-8` と `FA-8` は波 A が消す |
| `rulings.md`（JDG-4833 の注） | ⚠️ `verticalZoomTo` の英語の 1 文目に「and ends with the vertical ratio at exactly targetRatio, or at the end of the range when targetRatio is outside the range」を足した（BGQA95 が「案 b を選ぶときは書き足す見込み」と書いた文。オーナーは確定の形を見ていない）。`targetRatio` の説明「The vertical ratio after the command.」は案 b のとおりスキーマに出る（CR-919 の ③ の 18） |
| `defects.md` 候補（Reviewer の判断。Integrator が番号を付ける） | 「`CR-918` の 1.3 の『W5 ②〜⑤ はほかの波と同じファイルを触らない』は、`CR-919` の波 B と 9 ファイル重なる（PR 196 と PR 195 の 7 節、2026-12-26 の Reviewer）」。⭐ PR 195 は PR 196 を合流し、選択と検索の答えを Agent API の口で写すので、波 B が重なるのは `agent-api-members.ts`・`zoom-and-fit.ts`・`edit-document-settings.ts` の 3 ファイルで、合流した後の木の上で書く |
| `rulings.md`（JDG-4805 の注） | ⚠️ BGQA88 の問 9 の案の文「観点の名:タスクの uid:欄の名:択」の「択」は問いの書き違いだった（例は `-`）。鍵の 4 つ目はコードのとおり、依存線の指摘でもう一方の端のタスクの `uid`（`CR-919` の ③ の 22）。裁定の中身（行 ID を出さず名で組む）は変わらない |
| `rulings.md`（JDG-4842 の当てた所） | `CR-919`（PR 195）: 4 個を `agent-api-members.json` と用語集に当てた。src は波 A・B（③ の 26）。用語集 `fileName`・`pageOpeningOutcome`・`reasonUnknownCommand` と、残す 23 個のうち用語集に語のある物の `checkedBasis` に `JDG-4842` を足すのは、番号を写した後の Integrator か次の席 |
| `defects.md` 候補（Integrator が番号を付ける） | 「仕様がコードより古かった 4 つ: 表 T-314 の英（コード）の列、表 T-316 の `DW-2` の `stoppedUids`、`AV-34` の鍵の 4 つ目、命令の形のスキーマの `exceptions[].fromDate`・`toDate` の `pattern`（PR 197 と波 A が見つけた）。PR 195 が仕様を直した」。「`scrollPosition.leftEdgeDay` の読めない日を `commandRefused` で断る（ほかの日付は `unusableDate`）。仕様は PR 195 が `unusableDate` に決めた。波 B がコードを直す」 |
| `rulings.md`（JDG-4842 の注） | 指摘の根拠の値 `values` の鍵は `linkType` のまま残す —— `values` は指摘の証拠を寄せ集めた値で、裸の `type` にすると何の種類かを鍵が言わなくなる。依存の種類は答えの中で `AV-38` の `type` と `values.linkType` の 2 つの形になる。代わりの名は `predecessorLinkType`（③ の 26） |
| `rulings.md`（JDG-4473 の当てた所） | `CR-919`（PR 195）: `AV-4` に `actualFinishBeforeActualStart` を足し、`finishBeforeStart` を予定だけにした。用語集の `endBeforeStart` を 3 語に分けた。src は波 B（`edit-document.ts` の `IV-21`、③ の 37） |
| `defects.md` 候補（再レビュー、Integrator が番号を付ける） | 「`check-development-record.py`（spec-graph-check の 24）は、表 T-075 に載って src に無いファイルで `FileNotFoundError` を出して落ちる。報告して続けるべき」 |
| 名簿（CR の一覧） | `CR-919` を open で足し、0.1 の表の 29 行の裁定を「`CR-919` が当てる」に写す |
| `handoff.md` | 本 PR と波 A・B は同じ取り込みで入れる（型検査）。`grsApp`・`grsRelay` の BuiltAt を上げる |
| `rulings.md`（BGQA98 の問 1 の a の当てた所） | `CR-919`（PR 195）: 表 T-373 の `FA-7` を「同じ `Task` に `VC-6` が立っていなければ選ぶ、立っていれば手で修正」にした（③ の 42）。src と試験は PR 184 |
| `rulings.md`（BGQA104 の問 1〜3 の a の当てた所） | `CR-919`（PR 195）: 表 T-751（`FV-1`〜`FV-18`）と 表 T-347 の `DT-7`、用語集の群 `findingItems` の 10 語（③ の 43）。用語集の 10 語の `checkedBasis` には、Integrator が付けた BGQA104 の JDG の番号を足す。コードは 11 節 |
| `rulings.md`（BGQA106 の問 1 の a の当てた所） | `CR-919`（PR 195）: 表 T-312 の `VO-1`〜`VO-4` の観点の語を辞書に足し、`IMPS-569`・`IMPS-581`・表 T-347 の `DT-7` を直した（③ の 44）。コードは 11 節 |

## 11. コードの波に渡す直す所（BGQA104、③ の 43）

仕様は 表 T-751（項目の名と値の書き方）と 表 T-752（観点ごとの並び）である。

- `docs/spec/_source/display-words.json`: `delayReportReasons` の `finding` の文型を、日本語「{aspect}（{values}）」、英語「{aspect} ({values})」にする。項目の名の群を足し、**値の鍵ごとに 1 語**持つ（`start`・`childStart` など 23 個。`milestone` は語を持たない）。表 T-751 の `FV-17`・`FV-18` は 1 行に 4 つの鍵を持つので、群の鍵は行 ID ではなく値の鍵にする。語は 表 T-751 の「項目の名」の列のとおり。
- `tools/generate_display_words.py`: 足した群の名簿を、表 T-751 の「値の鍵」の列から読む（1 つのセルの `・` で区切った鍵を 1 つずつ数える）。生成物 `src/adapter/screen-renderer/display-words.json` を作り直す。
- `src/adapter/screen-renderer/delay-diagnostics-report.ts` の `findingText`:
  - 鍵と値を `key=value` で並べるのをやめ、表 T-752 の並びで、表 T-751 の項目の名と書き方で並べる。項目の区切りは日本語「、」・英語「; 」、タスクの並びは日本語「、」・英語「, 」。
  - タスクの名前を UID から引くために、`findingText` に文書（`Schedule`）を渡す。「名前（UID n）」は辞書の `dependencyEnd` の文型を使い回す。名前が空か、UID のタスクが文書に無いときは「（名前なし）」を名前に入れる（今の `nameWithUid` は空の名を替えないので、替える所を足す）。
  - ラグは、`Task.predecessorLinks` から、`predecessorUid`・`linkType`・`linkLag` の 3 つが指摘の値と同じ依存を引き（同じ先行から 2 本の依存がある文書でも、別の依存のラグを書かない）、`linkLag` と `lagFormat` で書く。時刻を表示しない文書の形式 `7` は `lagDays` の語に符号の `+` を付けずに入れる（リードは「-2日」）。形式 `5`・`3` は「3h」・「30m」、ほかの形式は `IMPS-361` の字面、時刻を表示する文書は `TX-10` の綴り。時刻を表示しない文書では **0 も空も「0日」 ／ 「0d」**（`IMPS-360`）。時刻を表示する文書の 0 のラグは `TX-10` のとおり「0h」で、空のラグに「（空白）」を使わない。
  - 日付は yyyy/mm/dd（時刻を表示するときは 表 T-375 の `TX-7`）、空の値と空の並びは「（空白）」、完了率は「30%」、種別は略号、`milestone` は書かない。
  - 値を持たない指摘（`FM-4` の連鎖の行）は、観点の語だけを書き、括弧を書かない。
  - ⛔ Agent API の答えの `values` に鍵を足さない（名前やラグの形式を `values` に入れて運ばない）。`values` は Agent API の外の名である（JDG-4838・JDG-4842）。
  - 同じ文を使う 4 か所（理由の欄 `DT-7`・修正案と修正の記録の「指摘」`FM-4`・断りのお知らせ・コピーとエクスポート `RW-6`）が一緒に変わる。
- 試験: 指摘の文を引く試験を新しい文に合わせる（`cr-670` ほか、`t-423-t-424-the-diagnosis-reads-days-dates-and-words` —— `finding` の文型を読み、注に「{aspect}: {values}」と書く）。表 C の観点ごとに、日本語と英語の文を確かめる場面を足す。少なくとも `VC-6`、`VC-9`（タスクの並び）、`VC-15`（ラグ 2日・0日・リード・`3h`）、`VO-4`（空の親と、候補が 0 の空の並び）、名前の無いタスク、文書に無い UID、連鎖の行（括弧なし）。
- ⚠️ `linkLag` の単位は 0.1 分である（`IMPS-354`）。1 日 480 分で 2 日は `9600` である。BGQA104 の表 C の「今の画面の文」の `linkLag=2880` は誤りなので、試験の数に写さない。
- 見込み: 約 2〜3 時間（Implementer 1 人）。

BGQA106（③ の 44）でコードの波が足す所:

- `src/adapter/screen-renderer/delay-diagnostics-report.ts`: 記載漏れの観点の語を、`word('missingActual')` ではなく、ほかの指摘と同じく `delayReportAspects` の行の語（`findingRowOf` の行 ID）で引く（406 行の `findingText` と、975 行の `fixFindingWordOf` の 2 か所）。`VO-5` は今のまま問いの語。
- 使い終えたら、辞書の `delayReportReasons` の `missingActual` を消し、`tools/generate_display_words.py` の `DELAY_REPORT_REASON_PARTS` からも外す。
- 試験: `t-423-t-424-the-diagnosis-reads-days-dates-and-words`（「an omission other than VO-5 is told by the missingActual word alone」の 3 件）と `tests/system/press/press-c1-delay-report.test.ts` を、`VO-1`〜`VO-4` の語を確かめる形に直す。`VO-4` の場面を足す。
- 見込み: 約 30 分（BGQA104 のコードの仕事と同じ PR でよい）。
