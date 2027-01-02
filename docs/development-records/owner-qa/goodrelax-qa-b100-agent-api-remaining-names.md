BGQA100

# Agent API の残りの名を、β の前に確かめる

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0（❓ で検索）

作成 2026-12-26（JST）。Agent API 2.0.0 の CR（BGQA97 の続き）に入れます。

## まとめて答える欄

問 1 の表が全部推奨でよいときは、下に「全部推奨どおり」とだけ書いてください。

回答:

## 見た範囲と結果

BGQA97 の総点検は、遅延診断の答えを「BGQA88・91 で名が決まった」として外しました。ところが BGQA88・91 が問うたのは、席が改めた名だけでした。改めなかった名と、決めた記録の無い 3 語を、今回 1 回で見ました。

| 見た物 | 数 |
|:---|---:|
| 遅延診断の答えの中で、名を改めなかった欄（同じ名が別の所にもあるものは 1 つに数えた） | 24 |
| 決めた記録が無い 3 語（`fileName`・`unknownCommand`・`PageOpeningOutcome`） | 3 |
| 計 | 27 |

- 当てた物差しは BGQA97 と同じです。GRS JSON の名の決まりの優先 1〜21 と、NEIM・OKPN・OMPV です。
- 初見の AI 6 体に、説明なしで答えの JSON だけを読ませました。3 体は今の名、3 体は変えた案の名です。
- 変える案を 8 個作り、読ませた結果で 4 個に絞りました。残りの 4 個の案は、今の名より読めないか、読みやすさが同じでした。
- GRS JSON のキーと値には触れません。

AI が見る答えの例（今の名。下の表に出る名だけを残して短くしました）:

```json
{
  "isDiagnosed": true,
  "statusDate": "2026-12-01T17:00:00",
  "unreliableCount": 1,
  "fixProposals": [
    { "key": "dependencyCycle:12:predecessorLinks:-",
      "before": { "type": "links", "links": [ { "predecessorUid": 15, "successorUid": 12, "linkType": 1, "linkLag": 0 } ] },
      "choices": [ { "key": "deleteDependency:15", "word": "deleteDependency", "dateTime": null } ],
      "causedBy": null }
  ],
  "fixLog": [ { "fixedBy": { "type": "agent", "name": "Claude" }, "isCascade": false } ]
}
```

## ✅ 問 1. 変える 4 個と、残す 23 個（まとめて答える）

変える 4 個:

| # | 今 | 推奨 | 何を担うか | 理由 | 初見の AI（確信の平均） |
|---:|:---|:---|:---|:---|:---|
| 1 | 修正案の択の `word` | `action` | 択がする直し（`deleteDependency`・`markStarted` ほか） | 優先 9（名は指すものを言う）。`word` は画面の文字に読める | 今 65% → 案 89%。今の名は 3 体とも「表示の文字か」と迷った |
| 2 | `unreliableCount` | `unreliableTaskCount` | 信用できないタスクの数 | 優先 15（個数は何を数えるかで終える）。兄弟の `stoppedTaskCount`・`reachedEndTaskCount` とそろう（OKPN） | 今 43% → 案 52%。今の名は 3 体とも「タスクか指摘か」と迷った |
| 3 | 依存の `linkType` | `type` | 依存の種類（MSPDI の数の符号） | 同じ物に同じ名（NEIM）。GRS JSON の依存は同じ値を `type` と書く（JDG-3628） | 今 77% → 案 80% |
| 4 | `fixLog` | `fixLogEntries` | 当てた修正の記録の並び | 優先 12（配列は複数形）。GRS JSON の `changeLogEntries` とそろう（OKPN）。部分の名も同じに変わる | 今 77% → 案 75%（同じ） |

変える案を作ったが、残す 4 個（読ませた結果で残す）:

| 今 | 試した案 | 初見の AI（確信の平均） | 残す理由 |
|:---|:---|:---|:---|
| 指摘の `values` | `evidenceValues` | 今 67% → 案 67% | 読みやすさが同じ。どの体も「指摘の根拠の値」と読んだ |
| 修正案の `causedBy` | `causedByFixProposalKey` | 今 68% → 案 48% | 長い名の方が迷った（「作られた・止められた・一緒に当てた」のどれか） |
| 修正の記録の `isCascade` | `isCascadedFix` | 今 72% → 案 72% | 読みやすさが同じ。優先 13（真偽は is で始める）に合う |
| 択の `dateTime` | `placedDateTime` | 今 85% → 案 68% | 「placed」がどの欄かを言わず、かえって迷った |

ほかに残す 19 個（物差しに当たらない）:

| 名 | 残す理由 |
|:---|:---|
| `statusDate` | MSPDI の名のまま（優先 3） |
| `findings`・`bottlenecks`・`derivedParentTasks`・`fixProposals`・`choices`・`relatedTaskUids`・`commands` | 配列は複数形（優先 12）。`commands` は `applyCommands` と同じ名 |
| 修正案の `key`・択の `key` | 持ち主の名を繰り返さない（優先 10）。`chosenChoiceKey`・`fixProposalKeys` が指す先と同じ語 |
| `before`・`after`・`fixedBy` | BGQA97 で、表の列の鍵の値として同じ名に決めた（同じ値に同じ名）。`fixedBy` の中の `type`・`name`（値 `user`・`agent`）は、文書の刻印の書き手と同じ形 |
| `isCheckable` | 真偽は is で始める（優先 13） |
| `predecessorUid`・`successorUid` | MSPDI の名のまま（優先 3）。命令の欄と同じ名 |
| `taskGroupName` | タスクグループの名そのもの |
| `fileName`（エクスポートの道具の保存先） | 6 体とも正しく読んだ（65〜72%）。4 体は「フォルダを含む所も受けるのに Name」と挙げた。変えると断りの理由 `badFileName` も変わる |
| `unknownCommand`（断りの理由） | ほかの断りの理由と同じ形。6 体とも「どの命令でもない type」と読んだ（78〜80%） |
| `PageOpeningOutcome` | AI に見えない型の名。`ExportOutcome`・`ImportOutcome` と同じ形 |

| 案 | 中身 |
|:---|:---|
| **a（推奨）** | 上の 4 個を変え、23 個を残す |
| b | 直したい名と、その名を回答に書く（書かない名は推奨のとおり） |

推奨の理由: 4 個は物差しに当たり、初見の AI が今の名と同じかよく読みます。ほかの案は、物差しには当たっても、読ませると今の名より迷うか同じでした。名で語れない所が残るのは `fileName` だけで、決まれば用語集の 78 語の不足もまとめて埋めます。

回答: a

## 自由欄

この GQA に無いことで伝えたいことがあれば、書いてください。

回答:
