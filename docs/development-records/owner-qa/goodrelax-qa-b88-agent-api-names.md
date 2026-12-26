BGQA88

# Agent API の名で、オーナーがまだ見ていない名

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0（❓ で検索）

作成 2026-12-26（JST）。BGQA87 の問 1 の続きです。AI が `readDelayDiagnosis` を呼んで読む、遅延診断の答えの名を聞きます。画面の言葉は変わりません。

## まとめて答える欄

全部の問を推奨でよいときは、下に「全部推奨どおり」とだけ書いてください。違う問だけ、問の回答欄に書いてください。

回答:

## 決まったこと

| 問い | 決まり |
|:---|:---|
| BGQA87 の問 1 | 決めた名を全部、Agent API 2.0.0 で一度に入れる。ほかの入れ忘れも探して一緒に入れる |
| オーナーが前に決めた名 65 個 | 聞き直さずに入れる。例: `isDiagnosed`・`diagnosisMarks`・`reachedEndTaskCount`・`endTaskDelays`・`diagnosisBlockers`・観点の名 27 個（JDG-3473・3476・3564・3738・4396〜4398・4473・4475） |
| 調べた結果 | 遅延診断の答えの名は、ほぼ全部が古いまま。遅延診断のほかの入れ忘れは、断りの理由 `actualFinishBeforeActualStart` の 1 つ。GRS JSON のキーは凍結のとおり |

全部の名の表は `b-agent-api-names/unapplied-names.md` にあります（プロジェクトのファイル）。

## ✅ 問 1. タスクを指すキー（10 行）

場面: 遅延診断の答えは、タスクを今 `uid` で指します。下の名は、オーナーに 1 つずつ見せずに、席が方針（参照は相手の名＋`Uid`）で決めた名です。新しい規則 07 は、外に出る名を人が決めると定めます。

| 今の名 | 案の名 | 責務 | どこに出るか | 違う案（書く欄） |
|:---|:---|:---|:---|:---|
| `uid` | `taskUid` | どのタスクか | 7 つの一覧の各行（`findings`・`bottlenecks`・`finishedDelayContributions`・`endTaskDelays`・`diagnosisMarks`・`derivedParentTasks`・`delays`） | |
| `name` | `taskName` | タスクの名 | 4 つの一覧の各行（`findings`・`bottlenecks`・`finishedDelayContributions`・`endTaskDelays`） | |
| `childUids` | `childTaskUids` | 指摘の判定に使った子タスク | `findings[].values` | |
| `candidateUids` | `candidateParentTaskUids` | 親が 1 つに決まらないときの、親の候補のタスク | `findings[].values` | |
| `leftmostUid`・`rightmostUid` | `leftmostTaskUid`・`rightmostTaskUid` | 進捗の点がいちばん左・いちばん右の子孫タスク | `findings[].values` | |
| `givenTo[].uid` | `taskUid` | 末端タスクの遅れを生んだタスク | `endTaskDelays[]` の内訳 | |
| `causeUid` | `causeTaskUid` | 診断が止まった原因のタスク | `diagnosisBlockers[]` | |
| `stoppedUids` | `stoppedTaskUids` | 診断しなかったタスク（原因のタスクが先頭） | `diagnosisBlockers[]` | |
| `stoppedCount` | `stoppedTaskCount` | 診断しなかったタスクの数 | `diagnosisBlockers[]` | |
| `parentUid` | `parentTaskUid` | 遅延診断が導いた親タスク | `derivedParentTasks[]` | |

| 案 | 中身 |
|:---|:---|
| **a（推奨）** | 表の案の名で決める |
| b | 「違う案」の欄に書いた行だけ、書いた名にする |

推奨の理由: 名を読めば、指す物がタスクだと分かります。名だけを見せた別の AI も、10 行とも意図どおりに読みました。

回答:a

## ✅ 問 2. 遅れの一覧と、遅れの内訳（7 行）

場面: 席が方針で決めた名です。量の名は単位で終わり、一覧の名は複数形です。

| 今の名 | 案の名 | 責務 | どこに出るか | 違う案（書く欄） |
|:---|:---|:---|:---|:---|
| `lateDays` | `delays` | 基準日に対して遅れたタスクの一覧 | 答えの根 | |
| `lateDays[].row` | `progressStatus` | どの状態のまま予定を過ぎたか（値 `inProgress`・`notStarted`・`suspendedWithResumeDate` は決定済み） | `delays[]` | |
| `lateDays[].days` | `delayWorkingDays` | 遅れの稼働日の数 | `delays[]` | |
| `givenTo` | `delayContributions` | 末端タスクの遅れを生んだタスクと分の一覧 | `endTaskDelays[]` | |
| `givenTo[].minutes` | `delayContributionMinutes` | 内訳のタスクが、末端タスクの遅れに占める分 | `endTaskDelays[]` の内訳 | |
| `walls[].row` | `causeType` | 診断が止まった訳の種類 | `diagnosisBlockers[]` | |
| 値 `DW-1` | `contradiction` | 値が矛盾するタスクで診断が止まった | `causeType` の値 | |

| 案 | 中身 |
|:---|:---|
| **a（推奨）** | 表の案の名で決める |
| b | 「違う案」の欄に書いた行だけ、書いた名にする |

推奨の理由: 語は用語集の「遅れ」「遅延寄与」「矛盾」と同じです。`delayContributionMinutes` は、オーナーが決めた量の名と同じ名です。

回答:a

## ✅ 問 3. 指摘が使った値（3 行）

場面: 指摘の行は、判定に使った値を `values` に持ちます。席が方針で決めた名です。

| 今の名 | 案の名 | 責務 | どこに出るか | 違う案（書く欄） |
|:---|:---|:---|:---|:---|
| `proposedActualFinish` | `suggestedActualFinish` | マイルストーンの達成日の候補 | `findings[]` | |
| `lag` | `linkLag` | 依存線のラグ（GRS JSON の `linkLag` と同じ値） | `findings[].values`、修正前・修正後の依存線 | |
| `parentPoint`・`leftmostPoint`・`rightmostPoint` | `parentPointDay`・`leftmostPointDay`・`rightmostPointDay` | 親・いちばん左・いちばん右の進捗の点の日 | `findings[].values` | |

| 案 | 中身 |
|:---|:---|
| **a（推奨）** | 表の案の名で決める |
| b | 「違う案」の欄に書いた行だけ、書いた名にする |

推奨の理由: 候補は `suggested`、日だけの値は `…Day` と、ほかの名と同じ形にそろいます。

回答:a

## ✅ 問 4. 修正案と修正の記録（13 行）

場面: 遅延診断レポートの修正案の行と、修正の記録の行です。席が方針で決めた名です。

| 今の名 | 案の名 | 責務 | どこに出るか | 違う案（書く欄） |
|:---|:---|:---|:---|:---|
| `fixRow`（値 `FA-1`〜`FA-26`） | 無くす | 修正のしかたの行 ID。観点と 1 対 1 なので、`findingReason` で足りる | `fixProposals[]`・`fixLog[]` | |
| `column` | `propertyField` | 直す欄 | `fixProposals[]`・`fixLog[]` | |
| `column` の値 `PR-3`・`PR-47`・`PR-35`・`PR-4`・`PR-6`・`PR-36`・`PR-8`・`PR-15` | `plannedStartField`・`plannedFinishField`・`plannedDateField`・`actualStartField`・`actualFinishField`・`actualDateField`・`resumeDateConfirmedField`・`parentTaskField` | 予定開始日・予定終了日・予定日・実績開始日・実績終了日・実績日・再開日確定・親タスクの欄 | `propertyField` の値 | |
| `openField.field` | `propertyField` | 手で直す所の欄 | `manualEditTarget` の中 | |
| `fixKind` | `fixType` | 修正のしかた（`automatic`・`choose`・`suggestedDate`・`byHand`） | `fixProposals[]` | |
| `chosen` | `chosenChoiceKey` | 選んだ択の鍵 | `fixProposals[]` | |
| `suggested` | `suggestedDay` | 日付の候補の日 | `fixProposals[]` | |
| `checked` | `isChecked` | チェックが入っているか | `fixProposals[]` | |
| `refusal` | `refusalReason` | 修正を当てられない訳（値 `readOnly`） | `fixProposals[]` | |
| `applyOrder`・`fixLog[].order` | `applyIndex` | 当てる順・当てた順（0 から） | `fixProposals[]`・`fixLog[]` | |
| `fixedAt` | `fixedDateTime` | 直した時刻（時差を書かない） | `fixLog[]` | |
| 値 `clearPauseValues` | `clearSuspensionValues` | 中断の値を外す択 | 択の語 | |
| `choices[].date` | `day`（値が時刻を持つなら `dateTime`。問 6 に従う） | 択の文に入る日 | `choices[]` | |

| 案 | 中身 |
|:---|:---|
| **a（推奨）** | 表の案の名で決める |
| b | 「違う案」の欄に書いた行だけ、書いた名にする |

推奨の理由: 行 ID（`FA-`・`PR-`）が外に出なくなります（JDG-3285）。真偽は `is…`、何番目かは 0 から `…Index` と、決めた規則に合います。

回答:a

## ✅ 問 5. 直す順の目安 `layer` の名 —— 名だけでは責務が読めなかった

場面: 指摘の行と修正案の行は、直す順の目安を持ちます。依存の構造の誤りを 1、マイルストーンの形を 2、タスク自身の実績を 3、親と子の食い違いを 4、依存の向きを 5、基準日との比べを 6 とし、小さい数の指摘から直します。

事実: 席は方針で `layerIndex` と名を決めました。名だけを見せた別の AI は、`layerIndex` を「階層（タスクの木の段）の番号」と読み、責務を当てられませんでした。

```json
今      "findings": [ { "row": "VC-1", "layer": 1, ... } ]
案 a    "findings": [ { "reason": "dependencyCycle", "fixStageIndex": 0, ... } ]
```

| 案 | 中身 | 何が起きるか |
|:---|:---|:---|
| **a（推奨）** | `fixStageIndex`（直す段。0 が先） | 名が「直す」と「順」を言う。値は 0〜5 になる |
| b | `layerIndex`（席の名のまま） | 木の段と読み違える AI が出る |
| c | `fixPriority`（1 が先） | 値は 1〜6 のまま。「何番目かは 0 から `…Index`」の規則（JDG-3776）に合わない |

推奨の理由: 名を読めば、直す順の目安だと分かります。

回答: Stage がいいの？ Stepじゃなくて？ 用語集はどうなってる？ NEIMにしろ。

## ✅ 問 6. ボトルネックの上の親タスク `path` の名 —— 名だけでは責務が読めなかった

場面: ボトルネックの行は、ボトルネックの上にある親タスクを、いちばん上の親から順に持ちます。画面は、上の親タスクをボトルネック経路（ピンク）として描きます。依存線をたどった道ではありません。

事実: 席は方針で `bottleneckPathTaskUids` と名を決めました。名だけを見せた別の AI は、「ボトルネックから末端タスクへ依存線をたどった道」と読み、責務を当てられませんでした。

```json
今      "bottlenecks": [ { "uid": 42, "path": [3, 17] } ]
案 a    "bottlenecks": [ { "taskUid": 42, "bottleneckAncestorTaskUids": [3, 17] } ]
```

| 案 | 中身 | 何が起きるか |
|:---|:---|:---|
| **a（推奨）** | `bottleneckAncestorTaskUids` | 名が「上の親タスク」を言う。用語集の語「ボトルネック経路」とは語が違う |
| b | `bottleneckPathTaskUids`（席の名のまま） | 用語集の語と同じ。依存線の道と読み違える AI が出る |

推奨の理由: AI が読み違えると、遅れの原因を違うタスクに求めます。用語集の「ボトルネック経路」の説明に、`bottleneckAncestorTaskUids` が経路のタスクを持つと書き足します。

回答:a

## ✅ 問 7. 指摘の観点のキー `reason` —— 1 つの名に 2 種類の値

場面: オーナーは JDG-4475 で、指摘の観点のキーを `reason`、修正案の行では `findingReason` と決めました。同じ Agent API の断りも `reason` を持ち、断りの理由の値を入れます。

```json
指摘    "findings": [ { "reason": "dependencyCycle", ... } ]
断り    "refusal":  { "reason": "staleStamp", ... }
```

食い違い: 新しい規則 07 の OKPN は、1 つの名に 1 種類の値と定めます。`reason` は観点の名と断りの理由の、2 種類の値を取ります。

| 案 | 中身 | 何が起きるか |
|:---|:---|:---|
| **a（推奨）** | 指摘の行も `findingReason` にする | 修正案の行と同じ名になり、1 つの名に 1 種類の値になる |
| b | JDG-4475 のまま `reason` | 名は短い。規則 07 の例外を 1 つ書く |

推奨の理由: 修正案の行がもう `findingReason` を使うので、AI は 1 つの名で指摘と修正案を結べます。

回答:a

## ✅ 問 8. 修正前・修正後の日付の形 —— 決まっていない

場面: 修正案は、直す欄の修正前と修正後の値を持ちます。日付の値は今 `text`（1 つ）か `texts`（並び）で、日時の字（`2026-12-07T08:00:00`）と日の字（`2026-12-07`）が混ざります。

```json
今      "before": { "kind": "date", "text": "2026-12-07T08:00:00" }
        "after":  { "kind": "date", "text": "2026-12-09" }
案 a    "before": { "type": "dateTime", "dateTime": "2026-12-07T08:00:00" }
        "after":  { "type": "dateTime", "dateTime": "2026-12-09T08:00:00" }
```

| 案 | 中身 | 何が起きるか |
|:---|:---|:---|
| **a（推奨）** | いつも日時で書く。名は `dateTime`・`dateTimes` | GRS JSON のタスクの日時と同じ形。AI はそのまま命令に使える |
| b | 日時と日を分ける。名は `dateTime` と `day`（並びは `dateTimes` と `days`） | 値の形が 2 つ残る |
| c | 今のまま `text`・`texts` | 名から値の形が読めない |

推奨の理由: GRS JSON は「日だけの値は日時ではない」と決めています。直す欄はどれもタスクの日時です。

回答:a

## ✅ 問 9. 修正案の鍵の形 —— 行 ID が出ている

場面: 修正案の行は鍵 `key` を持ち、AI は `applyFixProposals` の `fixProposalKeys` に鍵を渡して修正を当てます。鍵は今、仕様書の行 ID を含みます。JDG-3285 は外に出す値に行 ID を使わないと決めましたが、鍵の形の裁定はありません。

```json
今      "key": "VC-1:12:PR-4:-"
案 a    "key": "dependencyCycle:12:actualStartField:-"
```

| 案 | 中身 | 何が起きるか |
|:---|:---|:---|
| **a（推奨）** | 鍵を名で組む（観点の名:タスクの uid:欄の名:択） | 鍵を読めば何の修正か分かる。行 ID が出ない |
| b | 鍵を意味の無い番号にする | 短い。AI は鍵から何も読めない |
| c | 今のまま | JDG-3285 に反する |

推奨の理由: 同じ指摘には、診断をやり直しても同じ鍵が付きます。人が「この修正を当てて」と言ったとき、AI は鍵を読んで確かめられます。

回答:a

## ✅ 問 10. 修正前・修正後の真偽の値 `value`

場面: 修正前・修正後の値が真偽（再開日確定のチェック）のとき、値は `value` に入ります。BGQA19 の問 24 で今のままにしました。新しい規則 07 の「真偽の名」は、例外を作らないと定めます。

```json
今      "before": { "kind": "flag", "value": true }
案 a    "before": { "type": "flag", "isOn": true }
```

| 案 | 中身 | 何が起きるか |
|:---|:---|:---|
| **a（推奨）** | `isOn` | 規則 07 の形（`is`＋形容詞）に合う |
| b | 今のまま `value` | 規則 07 の例外を 1 つ書く |

推奨の理由: 規則 07 は真偽の名に例外を作りません。

回答: isOn って何がOnなのかわかるの？  enabled とか selected とかもあるよね？  ってかこれって何の話か分からんので裁定できん。

## ✅ 問 11. GRS JSON に保存する「疑義・記載漏れ」の値

場面: 遅延診断レポートの窓で、人が状態の列の「疑義・記載漏れ」を隠すと、GRS JSON の `documentSettings.tableWindows.delayDiagnosisReportWindow.columnFilters[].hiddenValues` に値が保存されます。

食い違い: オーナーは JDG-3762 で、隠す値を `suspicion`（疑義）と `omission`（記載漏れ）の 2 つに分けると決めました。スキーマは 2 つの値を持ちます。画面の状態「疑義・記載漏れ」は 1 つで、アプリは `suspicion` だけを保存し、`omission` を保存しません。

```json
今      "hiddenValues": ["suspicion"]
案 a    "hiddenValues": ["suspicion", "omission"]
```

| 案 | 中身 | 既に保存した文書 | GRS JSON の版 |
|:---|:---|:---|:---|
| **a（推奨）** | 人が「疑義・記載漏れ」を隠すと、2 つの値を両方保存する。画面は変わらない | 今の `["suspicion"]` も、開くと「疑義・記載漏れ」を隠したまま読める | 1.1.0 のまま（キーと値の組は変わらない） |
| b | 画面の状態を「疑義」と「記載漏れ」の 2 つに分ける | 同じく読める | 1.1.0 のまま。画面の UAT が要る |
| c | 今のまま | 保存した値が、決めた意味より少ない | 1.1.0 のまま |

推奨の理由: GRS JSON のスキーマは変えずに、決めた形のとおりに保存できます（JDG-3807）。

回答: NEIM, OKPN, OMPVなど、NDDの基準に合わせろ。  1/4のAMがマジでラストチャンスなんだってば。

## 自由欄

この GQA に無いことで伝えたいことがあれば、書いてください。

回答:
