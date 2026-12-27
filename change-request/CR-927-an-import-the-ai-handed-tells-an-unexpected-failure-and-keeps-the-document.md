# CR-927 —— AI が渡した文書の取り込みが思いがけない理由で途中で失敗したとき、`GRS` は `RS-15` で告げ、今の文書を保つ（仕様）

> 状態: ⭐ **仕様（Designer の PR）。** 表 T-024a の `OP-20` に EARS を足し、場面 `SCN-183` を 1 つ足した。src と試験は 4 節の表の Implementer が当てる。2026-12-27、Projects の Designer のスレッド。
> 枝: `claude/project-thread-cs7a9f`。PR 226（`CR-924` 波 W1）の頭 `d72691c6` から切った。`integ/batch-4` への draft で、PR 226 の後に取り込む。
> 材料: `CR-924` 波 W1 の Implementer の調べ（`takeInHandedDocument` に受けが無い）。BOSS-Coordinator の決め（`RS-15` で告げる・`OP-20` に足す・`RS-75` は変えない・画面の文と外の名を増やさない）。
> 新しい ID: `CR-927`、場面 `SCN-183`。どちらも、当てる直前（2026-12-27 06:05 UTC）に、開いている PR 47 本（PR 142〜234）の頭と origin の `claude/*` の枝（新しい 60 本）と `integ/batch-4` の木で 0 件だった。`CR-925`（PR 231）と `CR-926`（PR 232・233）は開いた PR が使う。表の行 ID・画面の語・`Agent API` の名は 1 つも足さない。
> 残る問い: 0。

**触ってよいファイル（本 PR。ほかは読むだけ）**: 本 CR、`docs/spec/spec-ch4-14.md`（表 T-024a の `OP-20` の 1 行だけ）、`docs/spec/08-10-test.md`（`Feature: UC-012` の末に場面 `SCN-183` を 1 つ足すだけ）、`docs/development-records/changelog.md`（仕様の変更履歴の表の末に 1 行足すだけ）。
⛔ **触らない**: 台帳（`handoff.md`・`rulings.md`・`defects.md`・`fixed-defects.md`・検査の基準線）、版、src、tests、表 T-233 の行（`RS-15`・`RS-75`）と画面の語（`display-words.json`）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-4`（すぐわかる）—— AI が渡した文書を取り込む途中で思いがけない例外が起きると、今の `GRS` は人に何も告げずに終わる。人は、取り込みが進んでいるのか終わったのかを読めない。
- `CH-8`（AI 連携）—— `importDocument`（`AM-8`）の道を、ファイルから開く道（`RS-75` で告げる）と同じく黙らない道にする。

### ② レビュー観点のどの条項を当て、何が出たか

規則 01 の ⑤（仕様が正）、規則 07 の文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）、R1 の観点「仕様の重複・競合の排除」、EARS、Gherkin、`docs/development-rules/user-wording.md`。

- 文の決まり: 足した文は、どれも主語 `GRS` と動詞を持つ（「`GRS` は…保つこと」「`GRS` は…告げること」「`GRS` は…告げない」「`GRS` は…送らないこと」）。「その場合」は直前の EARS の条件を指す決まった言い方で、物を指す代名詞（これ・それ・その値）は使っていない。`RS-75` の次の一手を「`RS-75` の次の一手」と名で書いた。
- R1 の重複・競合の排除: 取り込みの断りと失敗を人に告げる決まりの持ち主は `OP-20` の 1 つのままにした。`RS-75` の行（表 T-233）と `IF-3`（表 T-065）の文は変えず、`OP-20` から指すだけにした。AI へ送らない決まりは `OP-20` の既にある文を指し、写していない。
- 外に出る名前: 足さない・変えない。画面の語は今ある `RS-15` の文と次の一手をそのまま使う。`GRS JSON` のキーと値、`Agent API` の名、MCP の道具名、`importDocument` の答えの形は変えない。⇒ 新しい外の名が無いので、持ち主の裁定は要らない。
- OKPN・OMPV（07 の NDD の節）: 本 PR はデータ要素の原稿（`erd.json`・`settings.json` ほか）に触れていない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **AI が渡した文書の思いがけない失敗は `RS-15` で告げる**（BOSS-Coordinator の決め）。`RS-15` の文は「操作を終えられませんでした」／「The operation could not be completed.」、次の一手は「もう一度行ってください。続くときは、直前の操作を控えてください」／「Try again; if the failure keeps happening, note what you did.」（`src/adapter/screen-renderer/display-words.json` の `RS-15` の項、木 `d72691c6`）。どちらもファイルを名指さないので、ファイルを持たない文書に当てても嘘にならない。⇒ BOSS-Coordinator の「`RS-15` の実際の文が合わないと分かったら書かずに報告する」に当たらないと判じた。⚠️ 次の一手の「もう一度行ってください」は、人が自分で取り込みをやり直す道を持たず、AI に頼み直すことになる。語を替えるなら新しい外の文になるので、本 CR では替えない。
2. ⭐ **`RS-75` で告げない。** `RS-75` の文は「ファイルを開く途中で、思いがけない理由で失敗しました」、次の一手は「もう一度開いてください。…」で、`AM-8` で渡された文書には開き直すファイルが無い。`RS-75` の行（表 T-233）も「ファイルを読む操作（開く・開き直す）」に絞っている。
3. ⭐ **ファイルから開いた道は `RS-75` のまま変えない。** `beginReadingDocumentFile`（`document-file-flow.ts:572`〜`578`）の今の動きであり、`IF-3`（表 T-065）が持つ。
4. ⭐ **失敗の時点を、人に問う前と後で分けない。** 人に告げる決まり（`RS-15`）と、文書を保つ決まりは、どちらの時点でも当てる。人に問う前の失敗では、今のコードは AI の呼び出しに JSON-RPC の内部の誤り（`relayed-call.ts:175`〜`176`）を返す。本 CR はその答えを変えず、仕様にも書き足さない（外の名を増やさないため）。人に問うた後の失敗は、`OP-20` の既にある文のとおり AI へ送らない。
5. ⭐ **保つ物を、画面の文書・未保存の編集・上書きする先の 3 つとした。** `CR-922`（PR 207 の `IMPS-2115`）が、ファイルを読む操作の途中の失敗に保たせる 3 つと同じにそろえた。⚠️ 本枝（PR 226 の頭）はまだ `CR-922` を持たないので、`OP-20` からは `IMPS-2115` を指していない。指すと、本枝で行き先の無い参照になる。

## 1. 版

| 何 | 今 | 後 | 理由 |
|:---|:---|:---|:---|
| GRS JSON | 1.1.0 | 変えない | キーと値を変えない |
| Agent API | 2.0.0 | 変えない | 名と形を変えない。`importDocument` の答えも変えない |
| `grsApp` の BuiltAt | — | Integrator が上げる（4 節の実装の後） | 失敗の告げ方が変わる。本 PR は仕様だけ |

## 2. 原因（木 `d72691c6` で確かめた）

- `src/framework/single-html-shell/document-file-flow.ts:931`〜`956` の `takeInHandedDocument` は、`try` と `finally`（`endFileOperation(DOCUMENT_OPEN_FAILED)`）だけを持ち、`catch` を持たない。`openDocumentIntoHold` の中で思いがけない例外が起きると、約束（Promise）が拒まれたまま呼ぶ側へ戻る。
- 呼ぶ側の `importHandedDocument`（`src/adapter/agent-api-endpoint/agent-api-members.ts:1130`〜`1151`）は、`Promise.race([asked, settled])` で答える。人に問うた後は `asked` が先に `pendingQuestion` で決まっているので、`settled` の拒みはだれにも受けられない。人には知らせが立たず、AI にも届かない。
- ファイルから開く道（同じファイルの `beginReadingDocumentFile`、`:572`〜`578`）は、`.catch` で `writePageLog` を書き、`RS-75`（`READING_BROKE_REASON`）を告げる。
- 仕様: `RS-75`（表 T-233）と `IF-3`（表 T-065）はファイルを読む操作だけを言う。`AM-8` の文書は `FileStore` を通らない。`OP-20` は、人が選んだ取り込みを `GRS` が断ったとき（表 T-233 の行か `RS-15`）だけを言い、思いがけない例外による途中の失敗を言わない。⇒ Implementer は、今の仕様では告げる行を決められなかった。

## 3. 変えた所

### 3.1 表 T-024a の `OP-20`（`docs/spec/spec-ch4-14.md`）

- 見出しの条件を「人が選んだ取り込みを `GRS` が断ったとき、または `AM-8` で渡された文書の取り込みが途中で失敗したとき」に広げた。
- 末に次の EARS と注を足した。
  - もし `AM-8` で渡された文書を取り込む途中で、思いがけない理由で取り込みが失敗した場合、`GRS` は、画面の文書・未保存の編集・上書きする先を、取り込みを始める前のまま保つこと。
  - その場合、`GRS` は、取り込みが失敗したことを 表 T-233 の `RS-15` で人に告げること。
  - ⚠️ 「思いがけない理由」の範囲（表 T-233 に行を持つ断りにも、人が取り込みをやめたときにも当たらない失敗）。
  - ⚠️ `RS-75` で告げない理由と、ファイルを選んで開いた道は今どおり `RS-75`（`IF-3`）であること。
  - `AM-8` で渡された文書について人に問うた後に取り込みが途中で失敗したときも、`GRS` は、取り込みが着地しなかったことを AI へ送らないこと。

### 3.2 場面 `SCN-183`（`docs/spec/08-10-test.md` の `Feature: UC-012`）

`@UC-012.RJ1 @FR-087 @FR-064`。ファイル「plan.json」を開いて未保存の編集を持つ人が、AI の渡した文書を置き換えで取り込み、途中で思いがけない失敗が起きたとき、`RS-15` を 1 枚出し、未保存の編集と上書きする先を保ち、`RS-75` を出さず、AI へ送らない。

## 4. コードと試験の側で直す所（Implementer が当てる）

| # | ファイル | 直す所 | 仕様 |
|---:|:---|:---|:---|
| 1 | `src/framework/single-html-shell/document-file-flow.ts` | `takeInHandedDocument`（`:931`〜`956`）に `catch` を足す。`writePageLog('error', …)` を書き、`hands.raiseNotice('RS-15', null)` を告げてから、受けた例外を投げ直す（`false` を返さない。返すと、人に問う前の失敗で AI の答えが `importNotApplied` に変わり、その説明「the person canceled it, an open was in progress, or it was held」が事実と合わない）。`finally` の `endFileOperation(DOCUMENT_OPEN_FAILED)` は今のまま。`RS-15` は同じファイルの `UNLISTED_REASON`（`:151`）を使い、新しい定数を作らない。`// Spec:` の行に `OP-20` を足す | `OP-20`・`RS-15` |
| 2 | 同上（`openDocumentIntoHold` とその下） | 失敗の時点がどこでも、画面の文書・未保存の編集・上書きする先が取り込みの前のまま残るかを確かめる。置き換えで `OP-4` の確認の後に失敗したとき、捨てる前の文書が残ること。残らない道があれば、着地を最後の 1 手にそろえる | `OP-20` |
| 3 | `src/adapter/agent-api-endpoint/agent-api-members.ts` | `importHandedDocument`（`:1130`〜`1151`）で、`settled` の拒みが受けられずに残らないよう受けを足す（例 `race` に渡すのとは別に `settled.catch(() => undefined)`）。`race` には今どおり `settled` を渡すので、人に問う前の失敗は今どおり `relayed-call.ts:175`〜`176` の JSON-RPC の内部の誤りで AI に返る。人に問うた後の失敗は、`race` が既に `pendingQuestion` で決まっているので AI へ届かない（`OP-20` の今の文のとおり）。AI 向けの名と説明の文は変えない | `OP-20`・`AM-8` |
| 4 | `tests/contract/`（新しいファイル。例 `cr-927-scn-183-an-ai-handed-import-that-breaks-is-told.contract.test.ts`） | `describe('Scenario: SCN-183 …')` で、`openDocumentIntoHold` の道に例外を投げさせ、(a) 知らせが `RS-15` の 1 枚で `RS-75` が無いこと、(b) 画面の文書・未保存の編集・上書きする先が前のままであること、(c) 人に問うた後の失敗で AI の答えが `pendingQuestion` のまま変わらないこと、(d) 拒まれた約束が残らないこと（受けられない拒みが無いこと）を確かめる | `SCN-183` |
| 5 | `tests/contract/cr-924-op-20-a-refused-import-is-told.contract.test.ts` | 変えない。断りの道（表 T-233 の行か `RS-15`）が今のまま緑であることを走らせ直して確かめる | `OP-20` |
| 6 | ファイルから開く道の試験（`RS-75` を確かめる今の試験） | 変えない。`RS-75` のまま緑であることを走らせ直して確かめる | `IF-3`・`RS-75` |

## 5. 影響（前の `spec-graph-check`）

- `induced.py OP-20 RS-15 RS-75 AM-8 FR-087 FR-064`: 循環 0（種の 6 つの中の辺 4）。1 つずつ書いてよい。
- `impact.py OP-20`: `OP-20` は表 T-024a（塊「開くと合流」）に属し、`OP-20` を指す要求は 0 件。⇒ 本 CR は `OP-20` の 1 行と場面 1 つで閉じ、ほかの行を動かさない。
- 前の `check.sh` の赤（23 25 26b 37 58 66 85 97）は、どれも本 PR の前から赤である（PR 226 の頭のまま、何も変えずに走らせた）。

## 6. 検査

本 PR の報告（PR の本文）に、前後の `check.sh`・`npm run gen:check`・関係する試験の要約の行を貼る。
