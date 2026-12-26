# CR-919 —— Agent API 2.0.0: 決めた名を入れ、AI の縦ズームを命令にする

> 状態: ⭐ **仕様（Designer の PR）を当てた。** 手で書いた src と試験は 7 節の波 A・B・C が当てる。2026-12-26、Projects の Designer のスレッド。
> 枝: `claude/project-thread-q207zk`。PR 186（`CR-918` の段 1・段 2、頭 `cd78487c`）の上に切った。develop `4771f1b47`（2 回目の取り込み）を含む。
> 決まり: オーナーの答えは全部出た（BGQA87 の問 1、BGQA88 の 11 問、BGQA89 の問 1・6・11、BGQA91 の 5 問、BGQA92 の問 9〜11、BGQA94 の 3 問、BGQA95 の 2 問、BGQA97 の問 1）。**残る問いは 0。**
> 新しい ID: 表 T-108 の `CM-117`〜`CM-120`、表 T-262 の `ZE-7`〜`ZE-12`、表 T-400 の `AV-25`〜`AV-41`、表 T-035 の `AG-15`。当てる前（`aa69cebd` の木）に、どの ID も docs・src・tests・tools に書かれていないことを `grep` で確かめた（`CM-119` だけは `CR-918` の文が予定の番号として書いていた。`AG-13` は `docs/review/inventory/` が別の物に使っているので `AG-15` にした）。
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
| 6 | `JDG-4805`（BGQA88 の問 9 の a） | 修正案の鍵を名で組む `<findingReason>:<taskUid>:<propertyField>:<択の語>` | `AV-34` の `key` | A |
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
| 23 | BGQA97 の問 1 の a（2026-12-26、チャットで「97OK」。JDG は Integrator が付ける） | 新しい名 17 個: `savedFileBytes`・`columnKey`（列とセルの 2 か所）・`rowKey`・`exportedContent`・`grsJsonText`・`saveFolderPath`・行のチェックの列の鍵 `isChecked`（3 表）・`selectedItems`・`isInSelectionOrder`・進捗ステータスマークの値 `notStarted`・`inProgress`・`finished`・`suspended`・`delay` | `AV-3`・`AV-5`・`AV-7`・`AV-17`・`AV-19`・`AV-20`・`AV-21`・`AV-39`・`AV-40`、`AM-8`・`AM-25` の説明、用語集 7 語（改名の記録つき） | B |
| 24 | BGQA97 の「決まったこと」（優先 8・優先 11・`JDG-3776`・`JDG-3742`・`JDG-4398`） | 選択と検索の答えの名（`type`・`index`・`taskUid`・`highlightBoxId`・`commentBoxId`・`childTaskUid`・`successorTaskUid`、`taskName`・`resourceNames`・`start`・`finish`・`progressStatus`・`taskGroupPath`・`leaderTargetDay`・`progressStatusMark`、値 `suspendedWithoutResumeDate`・`suspendedWithResumeDate`・`unreliable`・`bottleneck`・`bottleneckPath`） | `AV-39`・`AV-40`・`AV-41`（`declaredElsewhere`）、`AM-25` の説明 | B |
| 25 | `JDG-3372`・`JDG-3742` | 画面の語は Progress Status Mark（進捗ステータスマーク）。Marker の語を使わない | `AM-31`・`AM-33` の説明（ja・en）の「進捗マーク」「progress markers」 | 生成だけ |
| 26 | `JDG-3376`・`JDG-3464`・`JDG-3741`（`CR-918` の 1.4 が渡した行） | 全体表示期間・プロジェクトカレンダー・追加のタイムゾーン | `agent-api-members.json` の `AM-13` と `calendarWithoutWorkingDay` の意味、`published-entries.json` の 5 か所 | 生成だけ |
| 27 | `JDG-4151`（`CR-918` の 1.4 が渡した 9 語） | 外に出る語は β の前に確かめた記録を持つ | 用語集 6 語に `checkedBasis`（`isPageConnected` `JDG-4582`、`pageConnection` `JDG-4587`、`reasonBrowserNotOpened` `JDG-4608`、`readPageUrl` `JDG-4581`、`openPageInBrowser` `JDG-4607`、`canOverwrite` `JDG-4482`） | 無し |
| 28 | `JDG-4294` | 内の名は席が決めてよい。名だけを見せた別の AI で確かめる | 内の名 `editVerticalZoom` と、`AV-28`〜`AV-33`・`AV-36` の形の名 6 つ（`EndTaskDelay`・`DelayContribution`・`DiagnosisBlocker`・`TaskDiagnosisMark`・`TaskDelay`・`ManualEditTarget`）。⚠️ 名だけを見せた確かめは波 A の前に Reviewer か波 A の席が行う（本 PR では行っていない） | A・B |

⛔ **`CR-919` の持ち物でない物**:

- `JDG-4786`（BGQA89 の問 1 の a、`JDG-3165`）: 「再開日確定を指摘しない。名も外す」。本 PR は名 `actualFinishWithResumeValid` を観点の名から外した（`AV-25` は 26 個）。表 T-310 の `VC-8` の行と、`delay-diagnostics.ts` が `VC-8` を出すコードを消すのは別の CR（どこにも無い 14 件の 1 つ）。⚠️ その CR が入るまで、src が `VC-8` の指摘を作れば、Agent API に返す観点の名が無い。波 A は、`VC-8` の指摘を Agent API の答えに入れない（画面だけに残す）か、その CR を先に入れる。
- 用語集 `fileName`・`pageOpeningOutcome`・`reasonUnknownCommand` の 3 語（`JDG-4151` の 9 語の残り）: 決めた JDG を台帳で見つけられなかった。`checkedBasis` は付けていない。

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

---

## 1. 版

| 何 | 今 | 後 | 理由 |
|:---|:---|:---|:---|
| Agent API | 1.1.0 | **2.0.0** | 答えのキーと値を改め、`CM-111` の書ける所を減らし、理由と欄を外す壊れる変更（規則 10、`JDG-4780`）。`agent-api-revisions.json` の 2.0.0 の行は `whenRelayIsOlder` と `whenPageIsOlder` を `refuse` にした（メジャーが違う取次とページはつながない） |
| `CR-822` の試験 | 1.1.0 の組まで | 2.0.0 の組を 1 つ足した（指紋 `c0975c3b…a198a1`） | 1 つの CR で版を上げるのは 1 回（規則 10 の 2 節） |
| GRS JSON | 1.1.0 | 1.1.0 のまま | キーと値を変えない。スキーマの説明の文 1 か所（#18）だけ。説明の文の直しが版に効くかは Integrator が規則 10 で決める |
| `grsApp`・`grsRelay` の BuiltAt | — | Integrator が上げる | 生成物（`mcp-tool-descriptions.json`・`grs-commands.schema.json` ほか）が変わる |

## 2. 本 PR が当てたもの（原稿と生成物）

| ファイル | 中身 |
|:---|:---|
| `docs/spec/_source/document-commands.json` | `CM-111` の `set` と `carries`、`CM-117`〜`CM-120`、仮マーク 9 か所を外す |
| `docs/spec/_source/agent-api-members.json` | 版 2.0.0、`AV-3`・`AV-4`・`AV-5`・`AV-7`・`AV-9`・`AV-17`・`AV-19`〜`AV-22`、`AV-25`〜`AV-41`、`externalTypes`、`AM-3`・`AM-8`・`AM-9`・`AM-13`・`AM-19`・`AM-25`・`AM-30`・`AM-31`・`AM-33`、`mcpInstructions` の例、仮マーク 6 か所を外す |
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
| `docs/development-records/owner-qa/goodrelax-qa-b97-agent-api-answer-names.md` | BGQA97（答え済み、残 0） |
| 生成物 | `npm run gen` の出力（`_assets/tbl-*.md`、`grs-commands.schema.json`、`grs-document.schema.json`、`source-relations.json`、`src` の生成の区画 4 ファイルと `mcp-tool-descriptions.json`、`docs/review/public-entry-index.md`、用語集の控え 2 つ） |

## 3. 影響（`impact.py` と `induced.py`。2026-12-26、本枝の木）

| 表 | 行（前 → 後） | 指す要求 | 2 次 |
|:---|:---|---:|---:|
| T-108 | 49 → 53 | 26 | 71 |
| T-262 | 6 → 12 | 5 | 54 |
| T-400 | 22 → 39 | 1 | 1 |
| T-107 | 30 → 30 | 10 | 59 |
| T-035 | 13 → 14 | 17 | 78 |
| T-347 | 10 → 10 | 8 | 51 |
| T-315 | 4 → 4 | 12 | 43 |

`induced.py T-108 T-262 T-400 T-107 T-035 T-347` → 種 6、種の間の辺 0、閉路 0（前と同じ）。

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
| `AV-9` | `DelayDiagnosisReport` | `isDiagnosed`・`statusDate`・`findings`・`bottlenecks`・`endTaskDelays`・`diagnosisBlockers`・`unreliableCount`・`diagnosisMarks`・`finishedDelayContributions`・`derivedParentTasks`・`delays`・`fixProposals`・`fixLog` |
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
| `AV-37` | `DelayFixChoice` | `key`・`word`・`predecessorUid`・`successorUid`・`dateTime`・`taskGroupName`・`after`・`commands` |
| `AV-38` | `DelayFixLink` | `predecessorUid`・`successorUid`・`linkType`・`linkLag` |
| `AV-39` | `Selection` | `selectedItems`・`isInSelectionOrder` |
| `AV-40` | `TaskSearchRow` | `taskUid`・`taskName`・`resourceNames`・`start`・`finish`・`percentComplete`・`actualStart`・`actualFinish`・`progressStatus`・`progressStatusMark`・`milestone`・`taskGroupPath`・`taskGroupId` |
| `AV-41` | `CommentBoxSearchRow` | `commentBoxId`・`text`・`taskGroupName`・`leaderTargetDay`・`taskGroupId` |

- 修正前・修正後の値 `DelayFixValue` は判別子 `type`: `empty` ／ `dateTime`（欄 `dateTime`）／ `dateTimes`（欄 `dateTimes`）／ `flag`（欄 `isResumeDateConfirmed`）／ `links`（欄 `links`）。
- 選んだ物 `SelectedItem` は判別子 `type`: `task`（`taskUid`）／ `dependency`（`successorTaskUid`・`index`）／ `highlightBox`（`highlightBoxId`）／ `commentBox`（`commentBoxId`）／ `statusLine` ／ `parentTaskLink`（`childTaskUid`）。
- 表の列の鍵の値（`AV-17` の `columnKey`、`AV-20` の `columnKey`。今は仕様の行 ID）は、GRS JSON がその列を保存する名にする（`JDG-3285`、BGQA88 の問 1〜4、BGQA97）。行 ID と保存の名の対応は `search-table-filters.ts` の `STORED_COLUMN_OF_ROW` が既に持つ。画面と保存は行 ID のまま、Agent API の答えだけを置き換える。

| 表 | 今 → 後 |
|:---|:---|
| 検索（表 T-331） | `SQ-1` taskName・`SQ-2` resourceNames・`SQ-3` start・`SQ-4` finish・`SQ-5` progressStatus・`SQ-6` taskGroupPath・`SQ-10` isChecked・`SQ-11` percentComplete・`SQ-12` actualStart・`SQ-13` actualFinish・`SQ-14` taskType（コメントボックスの `SQ-7`〜`SQ-9` は text・taskGroupName・leaderTargetDay） |
| 遅延診断レポート（表 T-347） | `DT-1` diagnosisStatus・`DT-2` resourceNames・`DT-3` percentComplete・`DT-4` taskName・`DT-5` planDates・`DT-6` actualDates・`DT-7` diagnosisReason・`DT-8` isChecked・`DT-9` taskType・`DT-10` estimatedFinish |
| 担当リスト（表 T-371） | `RQ-1` isChecked・`RQ-2` resourceName・`RQ-3` resourceSelectionStatus・`RQ-4` assignedTaskCount・`RQ-5` assignedTaskNames |
| 修正案・修正の記録（表 T-374） | `FM-1` isChecked・`FM-2` fixedDateTime・`FM-3` fixType・`FM-4` findingReason・`FM-5` taskName・`FM-6` propertyField・`FM-7` before・`FM-8` after・`FM-9` taskType・`FM-10` fixedBy |

- 検索の答えのキー `planActualState` → `progressStatus` は本 CR が持つ。中の識別子（関数 `planActualState`、型 `PlanActualState`、`display-words.json` の鍵 `planActualStates`）は、本 CR のコードの後に `CR-918` の波 W5 が改める。

## 6. 検査（本 PR の頭）

検査の要約の行は PR の本文に貼る。

- 型検査は**赤**（`error TS` 92 件）: 手で書いた src と試験が古い名のまま（規則 02 の 3.5、② の最後）。53 件が `agent-api-members.ts`、ほかは `edit-document-settings.ts`・`zoom-and-fit.ts`・`document-change-plan.ts`・`relayed-call.ts` と試験 17 本。7 節の波 A・B が 0 にする。
- 単体と契約の試験: 全体で `Test Files 24 failed | 836 passed (860)`。そのうち仕様の文を一字一句で持つ 11 本は、本 PR が新しい文に合わせた（弱めていない。`cr-660`・`cr-670`・`cr-716`・`cr-561`・`cr-760-clauses`・`cr-856-f`・`cr-765-the-clauses`・`cr-423`・`uf-27-28-29` の版、`cr-882`・`uf-185` の下限の版。`tests/system/cr-660-…` の引用も同じに直した）。直した後に落ちた 24 本を走らせ直して `Test Files 13 failed | 11 passed (24)`・`Tests 48 failed | 1264 passed | 3 skipped`。残る 13 本は波 B が当てる: `cr-765-t-107`・`cr-765-t-400`・`cr-765-the-agent-api-type-and-the-relayed-params`・`cr-766-t-108`・`cr-766-the-applycommands-input-is-one-choice-per-command`・`cr-766-the-command-unions-carry-the-printed-values`・`cr-766-the-generators-print-the-commands-from-the-manuscript`・`cr-796-s2`・`cr-796-s3`・`cr-806-m`・`dfc-2642`・`cr-593`（`setZoom` が `CM-111` で縦を動かす前提）・`w3-t4`（同じ前提）。命令の数・名の並び・答えの型の欄を src と照らす試験で、命令の展開と型の名がそろうまで赤のままになる。

## 7. 分け方（Implementer が並べて直せる形）

波 A と波 B は触るファイルが重ならないので並べて直せる。どちらも本 PR の枝の上に切る。波 C は A と B の後。⭐ Integrator は本 PR と波 A・B を同じ取り込みで入れる（本 PR だけでは型検査が赤）。

| 波 | 中身 | 触るファイル（これ以外は読むだけ） |
|:---|:---|:---|
| A（遅延診断） | `AV-9`・`AV-25`〜`AV-38` の名に src の型と値をそろえる（観点の名・択の語・`propertyField` の値・`DG-` と `DL-` と `DW-` の値を名に、`fixStageIndex` を 0 から、鍵を名で組む、`fixRow` を消す）。疑義と記載漏れを分ける（`display-words.json` の 2 行と読む側）。`actualFinishBeforeActualStart`（`JDG-4473`）。`scheduleWithCreatedTask` を消す（`JDG-4478`）。`VC-8` の扱い（0.1 の「持ち物でない物」） | `src/entity/document-model/schedule/delay-diagnostics.ts`・`delay-fixes.ts`・`delay-fix-methods.ts`・`delay-diagnostics-report-table.ts`、`src/use-case/run-delay-diagnostics/run-delay-diagnostics.ts`、`src/use-case/edit-document/task-plan-actual.ts`、`src/use-case/validate-imported-document/validate-imported-document.ts`、`src/adapter/screen-renderer/delay-diagnostics-report.ts`、`src/framework/dom-screen-surface/delay-fix-cells-drawing.ts`、`src/framework/single-html-shell/delay-diagnostics-hold.ts`・`delay-diagnostics-report-window.ts`、`docs/spec/_source/display-words.json`（`delayReportStatuses` だけ）と生成物、それぞれの試験 |
| B（Agent API の答えと縦ズーム） | `agent-api-members.ts` の手で書いた所（型の import、`KEPT_DIAGNOSIS_PARTS` の `isDiagnosed`、列の鍵の値を 15 節の対応で GRS JSON の名に、`rowKey`・`columnKey`・`savedFileBytes`・`exportedContent`・`grsJsonText`・`saveFolderPath`、`retiredName` の型）、選択と検索の答えの名（`selection.ts`・`schedule-search.ts` と使う側）、縦ズームの命令（`verticalZoomIn`・`verticalZoomOut`・`verticalZoomTo` を人のボタンと同じ道で展開、`CM-111` の道を閉じ `CM-120` で書く） | `src/adapter/agent-api-endpoint/agent-api-members.ts`・`relayed-call.ts`、`src/framework/mcp-relay-server/mcp-relay-server.ts`、`src/use-case/edit-document/edit-document-settings.ts`・`edit-document.ts`、`src/use-case/apply-document-change/document-change-plan.ts`、`src/adapter/input-command-translator/zoom-and-fit.ts`・`wheel-input.ts`、`src/entity/document-model/selection/selection.ts`、`src/entity/document-model/schedule/schedule-search.ts`、`src/adapter/screen-renderer/search-panel.ts`・`search-table-filters.ts`、選択を読む src（`grep -rlE "isOrdered\|\.items\b" src` で 14 ファイル）、型検査が名指す試験 17 本（6 節）と `tests/contract/cr-765-t-400-the-value-types.contract.test.ts` の理由の一覧 |
| C（綴り） | `Diagnostics` → `Diagnosis`（`JDG-3512`・`JDG-3698`）。手順は下書きの 12 節 | src 33 ファイル、試験 70 ファイル（`grep -rlE "[Dd]elayDiagnostics" src tests` で数え直す） |

⚠️ 波 A と波 B が両方とも読む所: `agent-api-members.ts` は遅延診断の答えを `AV-9` の名で組む。波 B は `AV-9` の名に向けて書き、波 A は src の型を `AV-9`・`AV-25`〜`AV-38` の名にする。2 つの波がそろって初めて型検査が通る。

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
    Then the answer keeps only isDiagnosed, statusDate and unreliableCount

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

  Scenario: Undo after a zoom in that showed hidden task groups
    Given task groups A1 and A2 that are hiddenUntilZoomIn
    When the AI sends verticalZoomIn
    And the AI undoes its last edit
    Then A1 and A2 are hiddenUntilZoomIn again
    And the vertical ratio and the depth stay as the zoom in left them
```

⚠️ 下書きの場面「1.x の部分の名を送ると `malformedRequest`」は、src が知らない部分の名を黙って落とす（`keptPartsOf`）ので、上の形に改めた。部分の名を断るかは仕様に無い。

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
| `rulings.md`（JDG-4786 の注） | ⚠️ `CR-919` は名 `actualFinishWithResumeValid` を Agent API から外した。表 T-310 の `VC-8` の行と src の `VC-8` を消す CR は、まだ無い |
| 名簿（CR の一覧） | `CR-919` を open で足し、0.1 の表の 28 行の裁定を「`CR-919` が当てる」に写す |
| `handoff.md` | 本 PR と波 A・B は同じ取り込みで入れる（型検査）。`grsApp`・`grsRelay` の BuiltAt を上げる |
