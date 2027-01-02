# CR-927 —— AI が渡した文書の取り込みが思いがけない理由で途中で失敗したとき、`GRS` は差し替える前なら `RS-15` で告げて今の文書を保ち、AI には拒否の値で答える（仕様）

> 状態: ⭐ **仕様（Designer の PR）。** 表 T-024a の `OP-20` に EARS を足し、場面 `SCN-183`〜`SCN-186` を足した。Reviewer の所見（頭 `9889721c`、高 1・中 2・低 6）と、Verifier の高 1 件（PR 238 の確かめ、`/mnt/project-files/b-pr238-verify/findings.md` の H1）を 7 節のとおり当てた。src と試験は 4 節の表の Implementer が当てる。2026-12-27、Projects の Designer のスレッド。
> 枝: `claude/project-thread-cs7a9f`。PR 226（`CR-924` 波 W1）の頭 `d72691c6` から切った。`integ/batch-4` への draft で、PR 226 の後に取り込む。
> 材料: `CR-924` 波 W1 の Implementer の調べ（`takeInHandedDocument` に受けが無い）。BOSS-Coordinator の決め（`RS-15` で告げる・`OP-20` に足す・`RS-75` は変えない・画面の文と外の名を増やさない、所見の後の直し方）。
> 新しい ID: `CR-927`、場面 `SCN-183`〜`SCN-186`。`CR-927` と `SCN-183` は、当てる直前（2026-12-27 06:05 UTC）に、開いている PR 47 本（PR 142〜234）の頭と origin の `claude/*` の枝（新しい 60 本）と `integ/batch-4` の木で 0 件だった。`SCN-184`・`SCN-185` は、2026-12-27 06:45 UTC に、開いている PR の頭（本 PR を除く）と同じ枝の木で 0 件だった。`SCN-186` は、2026-12-27 07:32 UTC に、開いている PR の頭（本 PR を除く）と `integ/batch-4` の木で 0 件だった。`CR-925`（PR 231）と `CR-926`（PR 232・233）は開いた PR が使う。表の行 ID・画面の語・`Agent API` の名は 1 つも足さない。
> 残る問い: 2（8 節の ❓。持ち主へ出すかは BOSS-Coordinator が決める）。

**触ってよいファイル（本 PR。ほかは読むだけ）**: 本 CR、`docs/spec/spec-ch4-14.md`（表 T-024a の `OP-20` の 1 行だけ）、`docs/spec/08-10-test.md`（`Feature: UC-012` の末に場面 `SCN-183`〜`SCN-186` を足すだけ）、`docs/development-records/changelog.md`（仕様の変更履歴の表の末に 1 行足すだけ）。
⛔ **触らない**: 台帳（`handoff.md`・`rulings.md`・`defects.md`・`fixed-defects.md`・検査の基準線）、版、src、tests、表 T-233 の行（`RS-15`・`RS-75`）と画面の語（`display-words.json`）、表 T-107 の `AM-8` と表 T-400 の `AV-4`・`AV-15`（`AM-8` は PR 232 の `CR-926` が書き換える。6 節）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-4`（すぐわかる）—— AI が渡した文書を取り込む途中で思いがけない例外が起きると、今の `GRS` は人に何も告げずに終わる。人は、取り込みが進んでいるのか終わったのかを読めない。
- `CH-8`（AI 連携）—— `importDocument`（`AM-8`）の道を、ファイルから開く道（`RS-75` で告げる）と同じく黙らない道にする。人に問う前の失敗で、AI への答えが JSON-RPC の内部の誤りになる今の動きを、`AV-15` の拒否の値にそろえる（`IMPS-1057`）。

### ② レビュー観点のどの条項を当て、何が出たか

規則 01 の ⑤（仕様が正）、規則 07 の文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）、R1 の観点「仕様の重複・競合の排除」、EARS、Gherkin、`docs/development-rules/user-wording.md`。

- 文の決まり: 足した文は、どれも主語 `GRS` と動詞を持つ（「`GRS` は…保つこと」「…告げること」「…残すこと」「…返すこと」「…告げないこと」「…立てないこと」「…送らないこと」）。条件は「差し替える前に取り込みが失敗したとき」「人に問う前に取り込みが失敗したとき」「差し替えた後に取り込みが失敗したとき」と毎回名で書き、「その場合」のような指す語を使っていない。`RS-75` の次の一手を「`RS-75` の次の一手」と名で書いた。
- R1 の重複・競合の排除: 取り込みの断りと失敗を人に告げる決まりの持ち主は `OP-20` の 1 つのままにした。`RS-75` の行（表 T-233）と `IF-3`（表 T-065）の文は変えず、`OP-20` から指すだけにした。例外を投げない決まりは `IMPS-1057` を指し、写していない。AI へ送らない決まりは `OP-20` の既にある文を指す。
- 外に出る名前: 足さない・変えない。画面の語は今ある `RS-15` の文と次の一手をそのまま使う。人に問う前の失敗の AI への答えは、今ある `AV-15` の「拒んだとき」と、今ある理由 `importNotApplied` を使う。`GRS JSON` のキーと値、`Agent API` の名、MCP の道具名は変えない。⇒ 新しい外の名は無い。⚠️ ただし `importNotApplied` の今の説明の文（`AV-4` の語と、コードの `message`）は、思いがけない失敗を挙げていない。文は変えず、変える案を 8 節の ❓1 に書いた。
- OKPN・OMPV（07 の NDD の節）: 本 PR はデータ要素の原稿（`erd.json`・`settings.json` ほか）に触れていない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **AI が渡した文書の思いがけない失敗は `RS-15` で告げる**（BOSS-Coordinator の決め）。`RS-15` の文は「操作を終えられませんでした」／「The operation could not be completed.」、次の一手は「もう一度行ってください。続くときは、直前の操作を控えてください」／「Try again; if the failure keeps happening, note what you did.」（`src/adapter/screen-renderer/display-words.json` の `RS-15` の項、木 `d72691c6`）。どちらもファイルを名指さないので、ファイルを持たない文書に当てても嘘にならない。⇒ BOSS-Coordinator の「`RS-15` の実際の文が合わないと分かったら書かずに報告する」に当たらないと判じた。⚠️ 次の一手の「もう一度行ってください」は、AI が始めた取り込みには合わない（人に問う前の失敗では、人は何もしていない。Reviewer の L6）。語を替えるなら新しい外の文になるので、本 CR では替えない。BOSS-Coordinator が次の GQA の候補として預かった。
2. ⭐ **`RS-75` で告げない。** `RS-75` の文は「ファイルを開く途中で、思いがけない理由で失敗しました」、次の一手は「もう一度開いてください。…」で、`AM-8` で渡された文書には開き直すファイルが無い。`RS-75` の行（表 T-233）も「ファイルを読む操作（開く・開き直す）」に絞っている。
3. ⭐ **ファイルを読む操作は `RS-75` のまま変えない。** `beginReadingDocumentFile`（`document-file-flow.ts:572`〜`578`）の今の動きであり、`IF-3`（表 T-065）が持つ。`OP-20` では「ファイルを読む操作（表 T-233 の `RS-75` の行）」と書き、範囲を `RS-75` の行にそろえた（Reviewer の L3）。
4. ⭐ **境目は「文書を差し替える前か後か」（表 T-230 の `RD-3`・`RD-4`）とした**（Reviewer の M1、BOSS-Coordinator の決め）。前か後かは、取り込み自身が文書を差し替えたかどうかで判じる。画面の文書が取り込みを始めた時と違うかどうかでは判じない —— 取り込みの問い（`Open As Dialog`・`U-61`）の間も AI の書き込みは受け付けられ、画面の文書を替えるので、比べると差し替える前の失敗を後と取り違える（Verifier の H1。d7d76576 の「比べる」決めは、`RS-74` が問いの間の書き込みを止めるという誤った前提に立っていた。`RS-74` が止めるのは `NT-7` の確認の問いだけである）。差し替える前の失敗は、取り込みで文書を変えず、`RS-15` で告げる。差し替えた後の失敗は、文書が画面に着き、`watchChanges` も着いた文書を知らせた後なので、`RS-15` を告げない。表 T-233 に事実の合う行が無いので、新しい知らせも立てない（新しい行の案は 8 節の ❓2）。
5. ⭐ **人に問う前の失敗では、`AM-8` の呼び出しを例外で終わらせず、`AV-15` の「拒んだとき」を理由 `importNotApplied` で返す**（Reviewer の H1、`IMPS-1057`）。`cause` は省く（`AV-3` の `cause` の 3 つの値のどれにも当たらない）。初めの版の「例外を投げ直す」（JSON-RPC の内部の誤りで答える）は `IMPS-1057` に反するので取り下げた。人に問うた後の失敗は、`OP-20` の既にある文のとおり AI へ送らない。
6. ⭐ **差し替える前の失敗では、失敗の前に立てた知らせ（例 `handedReadingOf` の `RS-52`、換算の知らせ）を残す**（Reviewer の L2）。消すと、人が既に読んだかもしれない知らせが黙って消え、何が起きたかを人が後から追えない。
7. ⭐ **取り込みが変えない物を、画面の文書・未保存の編集・上書きする先の 3 つとした。** 「取り込みを始める前のまま保つ」とは書かない —— 問いの間に AI が書いた変更は取り込みの変更でないので、取り込みが失敗した後も残る（Verifier の H1）。 `CR-922`（PR 207 の `IMPS-2115`）が、ファイルを読む操作の途中の失敗に保たせる 3 つと同じにそろえた。⚠️ 本枝（PR 226 の頭）はまだ `CR-922` を持たないので、`OP-20` からは `IMPS-2115` を指していない。指すと、本枝で行き先の無い参照になる。

## 1. 版

| 何 | 今 | 後 | 理由 |
|:---|:---|:---|:---|
| GRS JSON | 1.1.0 | 変えない | キーと値を変えない |
| Agent API | 2.0.0 | 変えない | 名と形を変えない。人に問う前の失敗の答えは、今ある `AV-15` の「拒んだとき」と理由 `importNotApplied` を使う |
| `grsApp` の BuiltAt | — | Integrator が上げる（4 節の実装の後） | 失敗の告げ方が変わる。本 PR は仕様だけ |

## 2. 原因（木 `d72691c6` で確かめた）

- `src/framework/single-html-shell/document-file-flow.ts:931`〜`956` の `takeInHandedDocument` は、`try` と `finally`（`endFileOperation(DOCUMENT_OPEN_FAILED)`）だけを持ち、`catch` を持たない。`openDocumentIntoHold` の中で思いがけない例外が起きると、約束（Promise）が拒まれたまま呼ぶ側へ戻る。
- 呼ぶ側の `importHandedDocument`（`src/adapter/agent-api-endpoint/agent-api-members.ts:1130`〜`1151`）は、`Promise.race([asked, settled])` で答える。人に問う前の失敗では、`race` が拒まれ、`relayed-call.ts:175`〜`176` が JSON-RPC の内部の誤り（INTERNAL_ERROR）を返す。この答えは `IMPS-1057`（`Agent API` の呼び出しで例外を投げない）に反し、`AV-15` の 3 つの形のどれにも当たらない。人に問うた後の失敗では、`asked` が先に `pendingQuestion` で決まっているので、AI には何も届かない。どちらの時点でも、人には知らせが立たない。
- 差し替えの後に走る手順: `replaceThenTell`（`src/use-case/apply-document-change/apply-document-change.ts:71`〜`79`）は、`holder.replace` と `audience.deliver`（`watchChanges` への知らせ）を先に済ませる。その後に、`replaceHeldDocumentAt` の後半（`document-write-gate.ts:293`〜`306`）、置き換えでは `landReplacedDocument` と `tellOpenedCalendar`（`document-file-flow.ts:793`〜`794`）、合流と重ねでは `landImportedDocument`（`:843`、`importDocument` の 2 回目を含む）が走る。ここで例外が起きると、文書は既に着いている。
- ファイルから開く道（同じファイルの `beginReadingDocumentFile`、`:572`〜`578`）は、`.catch` で `writePageLog` を書き、`RS-75`（`READING_BROKE_REASON`）を告げる。
- 仕様: `RS-75`（表 T-233）と `IF-3`（表 T-065）はファイルを読む操作だけを言う。`AM-8` の文書は `FileStore` を通らない。`OP-20` は、人が選んだ取り込みを `GRS` が断ったとき（表 T-233 の行か `RS-15`）だけを言い、思いがけない例外による途中の失敗を言わない。⇒ Implementer は、今の仕様では告げる行を決められなかった。

## 3. 変えた所

### 3.1 表 T-024a の `OP-20`（`docs/spec/spec-ch4-14.md`）

- 見出しの条件を「人が選んだ取り込みを `GRS` が断ったとき、または `AM-8` で渡された文書の取り込みが途中で失敗したとき」に広げた。
- 既にある末の文「…で文書を読んで確かめる」の後に「。」を足した（Reviewer の L4）。
- 末に次の EARS と注を足した。
  - もし `AM-8` で渡された文書の取り込みが、文書を差し替える（表 T-230 の `RD-3`・`RD-4`）前に、思いがけない理由で途中で失敗した場合、`GRS` は、取り込みで画面の文書・未保存の編集・上書きする先を変えないこと。
  - ⚠️ 取り込みの問いの間に AI が書いた変更は残る（取り込みの問いは AI の書き込みを止めない）。
  - `GRS` は、差し替える前か後かを、取り込み自身が文書を差し替えたかどうかで判じること（画面の文書を比べない）。
  - 差し替える前に取り込みが失敗したとき、`GRS` は、`RS-15` で人に告げること。
  - 差し替える前に取り込みが失敗したとき、`GRS` は、失敗の前に立てた知らせを消さずに残すこと。
  - 人に問う前に取り込みが失敗したとき、`GRS` は、`AM-8` の呼び出しに `AV-15` の「拒んだとき」を理由 `importNotApplied` で返すこと（`IMPS-1057`）。
  - もし差し替えた後に失敗した場合、`GRS` は、`RS-15` を告げないこと。表 T-233 に事実の合う行が無いので、差し替えた後に取り込みが失敗したとき、`GRS` は、新しい知らせを立てないこと。
  - ⚠️ 「思いがけない理由」の範囲と、`RS-75` で告げない理由。ファイルを読む操作（`RS-75` の行）は今どおり `RS-75`（`IF-3`）。
  - 人に問うた後に失敗したときも、`GRS` は、失敗したことを AI へ送らないこと。

### 3.2 場面（`docs/spec/08-10-test.md` の `Feature: UC-012`）

| 場面 | 時点 | 確かめること |
|:---|:---|:---|
| `SCN-183`（`@UC-012.RJ1 @FR-087 @FR-064`） | 人に問うた後、差し替える前 | `RS-15` が 1 枚、`RS-75` が無い、画面の文書が「基本設計」の変えた終了日を持ち「結合試験」を持たない、変えた終了日が未保存の編集のまま、AI へ送らない。⚠️ 初めの版の「上書きする先を plan.json のまま保つ」は、取り込みが着いても成り立つ（名の無い着地は名を保つ。DFC-574）ので外した（Reviewer の L5）。1 つの `And` に主張を 1 つだけ置いた |
| `SCN-184`（`@UC-012.RJ1 @FR-087 @FR-028`） | 人に問う前 | 呼び出しが例外で終わらない、答えが理由 `importNotApplied` の拒否の値、`RS-15` が 1 枚、`Open As Dialog` を出さない、画面の文書が変わらない（Reviewer の M2） |
| `SCN-185`（`@UC-012.OK @FR-087`） | 差し替えた後 | 画面の文書が渡した文書になる、`RS-15` も `RS-75` も出ない（Reviewer の M1 の境目） |
| `SCN-186`（`@UC-012.RJ1 @FR-087 @FR-064`） | 問いの間に AI が書いた後、差し替える前 | `RS-15` が 1 枚、AI が `applyCommands` で変えたプロジェクト名が残る、渡した文書は着かない（Verifier の H1） |

## 4. コードと試験の側で直す所（Implementer が当てる）

| # | ファイル | 直す所 | 仕様 |
|---:|:---|:---|:---|
| 1 | `src/framework/single-html-shell/document-file-flow.ts` | `takeInHandedDocument`（`:931`〜`956`）に `catch` を足す。`writePageLog('error', …)` を書く。差し替える前の失敗なら `hands.raiseNotice(UNLISTED_REASON, null)`（`:151` の `RS-15`。新しい定数を作らない）を告げ、`false` を返す。差し替えた後の失敗なら、知らせを立てずに `true` を返す。例外は投げ直さない（`IMPS-1057`）。差し替えたかどうかは、1a の「差し替えた」印で判じる。`takeInHandedDocument` は、`openDocumentIntoHold` に渡す `hands` の `replaceHeldDocument` を包み、印を受け取る手を渡す（例 `try` の前に `let isReplaced = false` を置き、印の手で `true` にする）。⚠️ 画面の文書を取り込みの前と受けの中で比べて判じない —— 取り込みの問いの間も AI の書き込みは受け付けられ、画面の文書を替えるので、差し替える前の失敗を後と取り違える（Verifier の H1。d7d76576 の決めを取り下げた）。⚠️ `replaceHeldDocument` が `true` を返したかどうかでも判じない —— 1a の `audience.deliver` と後半の手順の例外は、`true` を返す前に `catch` へ来る。`finally` の `endFileOperation(DOCUMENT_OPEN_FAILED)` は今のまま。`// Spec:` の行に `OP-20` を足す | `OP-20`・`RS-15`・`IMPS-1057` |
| 1a | `src/framework/single-html-shell/document-write-gate.ts` | `replaceHeldDocumentAt`（`:280`〜`306`）で、`replaceDocument` に渡す `holder`（`parts.documentHolder`、`:289`）を包み、包んだ `replace` が `parts.documentHolder.replace(next)` を呼んだ直後に「差し替えた」印を立てる手を呼ぶ。⚠️ `replaceDocument` が `ok` を返した後では遅い —— `replaceThenTell`（`apply-document-change.ts:71`〜`79`）は `holder.replace` の後に `audience.deliver` を呼ぶので、`audience.deliver` が例外を投げると、文書は差し替わっているのに `ok` が返らず、印が立たない（読み直しの M4）。手は呼ぶ側が渡す（例 `replaceHeldDocument(parts, call, onReplaced?)` と `replaceHeldDocumentAt(parts, call, expectedStamp, onReplaced?)` に省いてよい引数を足し、手が無いときは `holder` を包まない）。⛔ 印を `parts` やモジュールの変数に持たない —— 取り込みごとに `takeInHandedDocument` の中の変数（1）に持つ。`parts` やモジュールに持つと、別の書き込みや次の取り込みが印を読み違える。手を渡さない今の呼び手（`frame-loop.ts:552`・`:653`・`:768`）は変えない。`// Spec:` の行に `OP-20` を足す | `OP-20` |
| 1b | `src/framework/single-html-shell/frame-loop.ts`・`document-file-flow.ts` の `DocumentFileFlowHands` | 1a の手を `hands.replaceHeldDocument` から渡せるよう、`frame-loop.ts:404` の型と `:653` の結びに省いてよい引数を足す（`frame-loop.ts:653` の `(call) => replaceHeldDocument(parts, call)` を `(call, onReplaced) => replaceHeldDocument(parts, call, onReplaced)` に） | `OP-20` |
| 2 | 同上（差し替えの前と後の手順） | 差し替える前に走る手順（`handedReadingOf`・`validateImportedDocument`・`withUnusableDatesDropped`・`noWorkingWeekdayReason`・`askHowToOpen`・`convertedAsLanding`・`convertedWithinRange`・合流の `importDocument` の 1 回目と `askWhichFileToTakeFrom`・`replaceDocument` の計画）で例外が起きたとき、取り込みが画面の文書・未保存の編集・上書きする先を変えていないことを確かめる。差し替えた後に走る手順は、`replaceThenTell`（`apply-document-change.ts:71`〜`79`）の `holder.replace` と `audience.deliver` の後の、`replaceHeldDocumentAt` の後半（`document-write-gate.ts:293`〜`306`）、`landReplacedDocument`（`document-file-flow.ts:685`〜`698`）、`tellOpenedCalendar`（`:889`〜`891`）、`landImportedDocument`（`:668`〜`680`、`importDocument` の 2 回目を含む）である。この手順は着いた文書を要るので、着地を最後の 1 手に動かさない | `OP-20` |
| 3 | `src/adapter/agent-api-endpoint/agent-api-members.ts` | `importHandedDocument`（`:1130`〜`1151`）は、1 の後は `road(...)` が拒まずに `false` を返すので、人に問う前の失敗では `importLandingOutcome(false, …)`（`:1113`〜`1125`）が `importNotApplied` の拒否の値を作る。`cause` は付けない。`// Spec:` の行（`:1127`）に `OP-20` と `IMPS-1057` を足す。⚠️ `message`（`:1120`）の文は変えない（8 節の ❓1） | `OP-20`・`AV-15`・`IMPS-1057` |
| 4 | `tests/contract/`（新しいファイル。例 `cr-927-scn-183-185-an-ai-handed-import-that-breaks-is-told.contract.test.ts`） | `describe('Scenario: SCN-183 …')`・`SCN-184`・`SCN-185` で、差し替える前・人に問う前・差し替えた後のそれぞれで例外を投げさせ、(a) `GRS` が `RS-15` を 1 枚だけ出し、`RS-75` を出さないこと（差し替えた後は `RS-15` も出さないこと）、(b) 取り込みが画面の文書・未保存の編集・上書きする先を変えていないこと（差し替える前。問いの間に書き込みが無い場合は前のままと同じ）、(c) 人に問う前の失敗で `importDocument` の答えが例外でなく `isAccepted: false` と `reason: 'importNotApplied'` であること、(d) 人に問うた後の失敗で AI の答えが `pendingQuestion` のまま変わらないこと、(e) 失敗の後にファイルの操作の状態が「進行中でない」に戻り、次の開く操作を受け付けること（`OP-8`、`endFileOperation`）、(f) `describe('Scenario: SCN-186 …')` で、`Open As Dialog` の間に AI が `applyCommands` で文書を変えた後、置き換え・合流・重ね（`IC-71`〜`IC-73`）のそれぞれで差し替える前に例外を投げさせ、`RS-15` が 1 枚出て、AI の変更が残り、渡した文書が着かず、`importDocument` の答えが `pendingQuestion` のまま変わらないこと、(g) 1a の印が `holder.replace` の直後に立つこと（`audience.deliver` で例外を投げさせたときと、後半の手順の最初（`forgetPreview`）で例外を投げさせたときの両方で、差し替えた後と判じること）を確かめる。Verifier の再現 `/mnt/project-files/b-pr238-verify/zz-probe-cr927-ai-write-during-question.contract.test.ts` の `probe 2` を材料にしてよい | `SCN-183`〜`SCN-186`・`OP-8` |
| 5 | `docs/development-records/test-inventory.md` | 4 の試験を足した後に `npm run gen`（`gen:tests`）で作り直す。手で書かない | — |
| 6 | `tests/contract/cr-924-op-20-a-refused-import-is-told.contract.test.ts` | 変えない。断りの道（表 T-233 の行か `RS-15`）が今のまま緑であることを走らせ直して確かめる | `OP-20` |
| 7 | ファイルから開く道の試験（`RS-75` を確かめる今の試験） | 変えない。`RS-75` のまま緑であることを走らせ直して確かめる | `IF-3`・`RS-75` |

## 5. 影響（前の `spec-graph-check`）

- 初めの版: `induced.py OP-20 RS-15 RS-75 AM-8 FR-087 FR-064` は循環 0（種の 6 つの中の辺 4）。`impact.py OP-20` は、`OP-20` が表 T-024a（塊「開くと合流」）に属し、`OP-20` を指す要求が 0 件。
- 所見の後: `induced.py OP-20 RS-15 RS-75 RS-52 AM-8 AM-17 AV-15 AV-4 IMPS-1057 RD-3 RD-4 FR-087 FR-028` は、種 12（`IMPS-1057` は仕様の物でないと出た）の中の辺 15、循環 1（大きさ 2: `AM-8` と `AV-15`）。本 PR は `AM-8` と `AV-15` のどちらも書かないので、2 行を一度に書く必要は生じない。8 節の ❓1 で `AV-4` の語を変えるときも、`AM-8`・`AV-15` を同じ 1 回で見ること。
- 前の `check.sh` の赤（23 25 26b 37 58 66 85 97）は、どれも本 PR の前から赤である（PR 226 の頭のまま、何も変えずに走らせた）。

## 6. ほかの PR との関わり

- PR 226（`CR-924` 波 W1）: 本枝の元。本 PR は PR 226 の後に取り込む。
- PR 207（`CR-922`、`IMPS-2115`）: 入った後は、`OP-20` から `IMPS-2115` を指すとよい（Reviewer の Info）。本枝はまだ `IMPS-2115` を持たないので、今は指さない。
- PR 232（`CR-926`）: `AM-8` に「人がやめたとき、または GRS が取り込みを断ったとき、GRS は何も書かず、watchChanges は何も知らせない」と書く。差し替える前の途中の失敗も「何も書かず、何も知らせない」場合に当たる。差し替えた後の途中の失敗は、着地した取り込みと同じく `watchChanges` が知らせる。⇒ PR 232 が入った後に、`AM-8` のその文へ「差し替える前に途中で失敗したとき」を足す小さな直しが要る。`AM-8` は PR 232 の持ち場なので、本 PR では触らない（BOSS-Coordinator に預ける）。

## 7. Reviewer の所見の当て方（頭 `9889721c`）

| 所見 | 当て方 |
|:---|:---|
| H1 例外で終わる | 0 節③5。`IMPS-1057` のとおり `importNotApplied` で返す。4 節の 1・3 |
| M1 差し替えた後に保てない | 0 節③4。境目を `RD-3`・`RD-4` の差し替えの前と後に決めた。4 節の 2 に後の手順を名指した。`SCN-185` |
| M2 問う前の場面が無い | `SCN-184` と 4 節の 4 の (c) |
| L1 受けられない拒みの前提の誤り | 初めの 4 節の 3 と 4 の (d) を消した。2 節の誤った文を直した |
| L2 前に立てた知らせ | 0 節③6。残す |
| L3 「ファイルを選んで開いた」の範囲 | 「ファイルを読む操作（表 T-233 の `RS-75` の行）」に直した |
| L4 「。」が無い | 足した |
| L5 `SCN-183` の上書きする先 | 外し、1 つの `And` に 1 つの主張にした |
| L6 `RS-15` の次の一手 | BOSS-Coordinator が次の GQA の候補として預かった。0 節③1 に書き残した |
| Verifier H1（PR 238 の確かめ）問いの間の AI の書き込みで前後を取り違える | 0 節③4・③7。見分け方を「取り込み自身が差し替えた」印に変え、印を `replaceHeldDocumentAt` の中で `holder.replace` の直後に立てると決めた（4 節の 1・1a・1b。読み直しの M4 で `ok` の直後から 1 か所ずらした）。`OP-20` の「前のまま保つ」を「取り込みで変えない。問いの間の AI の変更は残る」に直した。`SCN-186` と 4 節の 4 の (f)・(g) を足した。⚠️ 取り込みの問いの間の AI の書き込みを断る道（Verifier の案 b）は、外に出る振る舞いが変わるので本 CR では取らない |
| 4 節に足すとよい所 | 4 節の 4 の (c)・(e)、3 の `// Spec:`、5 の `npm run gen` |

## 8. ❓ 持ち主への問いの案（文は変えていない）

1. ❓ **`importNotApplied` の説明の文に、思いがけない失敗を足すか。** 今の文は、表 T-400 の `AV-4` の語が「インポートが着かなかった（人が取り消した・開く途中だった・検証を通らなかった）」、コードの `message`（`agent-api-members.ts:1120`）が「the import did not land: the person canceled it, an open was in progress, or it was held」で、どちらも思いがけない失敗を挙げていない。人に問う前の失敗で `importNotApplied` を返すと、AI は 3 つのどれかが起きたと読む。
   - 案 a（推す）: `AV-4` の語を「インポートが着かなかった（人が取り消した・開く途中だった・検証を通らなかった・途中で思いがけない理由で失敗した）」に、思いがけない失敗のときの `message` を「the import broke partway for an unexpected reason, and the document did not change」にする。新しい理由の名を作らずに、AI が事実を読める。
   - 案 b: 文を変えない。AI は `readStamp` と `readDocument` で文書が変わっていないことを確かめられるが、拒んだ訳を読み違える。
2. ❓ **差し替えた後の途中の失敗に、表 T-233 の新しい行を足すか**（本 CR は「立てない」と決めた）。案として「取り込んだ文書は着いたが、取り込みの後の知らせの一部を出せなかった」の行がある。人は着いた文書を画面で見るので、本 CR は足さない側を推す。新しい外の文になるので、足すなら持ち主の裁定が要る。

## 9. 検査

本 PR の報告（PR の本文）に、前後の `check.sh`・`npm run gen:check`・関係する試験の要約の行を貼る。
