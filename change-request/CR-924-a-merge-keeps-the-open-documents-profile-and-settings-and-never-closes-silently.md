# CR-924 —— 合流は今の文書の基本情報と文書設定を保ち、黙って閉じない（仕様）

> 状態: ⭐ **仕様（Designer の PR）を書いた。持ち主の答え（BGQA113）を待つ。** 推奨の案（4 節の案 ア）で先に書き、書いた文に `（仮: OPQ-25）` を付けた。答えが別の案なら、本 CR の 5 節を改め直す。手で書く src と試験は 8 節の波 W1 の Implementer が当てる。2026-12-27、Projects の Designer のスレッド。
> 枝: `claude/project-thread-takvk9`。PR 200（`CR-920` の仕様、時差の換算）の頭 `8ed2aee0` から切った。
> 材料: 別のスレッドの再現（`/mnt/project-files/b-pr219-convert-verify/repro/zz-probe-mg4.test.ts`。commit していない）、BGQA111 の問 3 の表の ★「できるんじゃないの？ 機械的作業だろ？」（米国の文書の合流）。
> 新しい ID: 表 T-032 の `MG-16`、表 T-233 の `RS-115`。`CR-924`・`MG-16`・`RS-115`・`BGQA113` は、当てる直前（2026-12-27 00:08 UTC、木 `8ed2aee0`）に、origin の全部の枝（219 本）の木と、開いている PR の本文で 0 件だった（13 節の命令）。`RS-114` は `CR-923`（PR 216・218）が使う。
> 残る問い: BGQA113 の 2 問（`/mnt/project-files/bgqa113/goodrelax-qa-b113-merge-profile-and-settings.md`）。

**触ってよいファイル（本 PR。ほかは読むだけ）**: 本 CR、`docs/development-records/changelog.md`（1 行足すだけ）、`docs/spec/spec-ch4-13.md`（表 T-032 の `MG-4`・`MG-12`・`MG-14`・`MG-16` と、表の後の注の 1 段落だけ）、`docs/spec/spec-ch4-15.md`（`FR-074` の RATIONALE の 1 文だけ）、`docs/spec/A-appendix.md`（`OPQ-25` の行だけ）、`docs/spec/_source/notice-reasons.json`（`RS-115` の 1 項）、`docs/spec/_source/display-words.json`（`RS-115` の語の 1 項）、`docs/spec/_source/glossary-tables.json`（`U-62` の 1 文）、`docs/spec/_source/state-machines.json`（`reportedCounts` の注の 1 文）と、それらの生成物（`docs/spec/_assets/tbl-notice-reasons.md`・`tbl-glossary.md`・`tbl-state-machines.md`・`tbl-row-id-prefixes.md`・`docs/spec/_source/source-relations.json`・`src/use-case/advance-screen-session/notice-values.ts` の生成の区・`src/adapter/screen-renderer/display-words.json`）、行の数と逐語を主張する試験 3 本（`tests/contract/t-233-reason-words-tell-the-row.contract.test.ts` の `RS-115` の指紋の 1 項、`tests/contract/cr-712-the-display-manner-of-every-task-group.contract.test.ts` の数と `REPORTED`、`tests/contract/w3-t4-a-merge-tells-no-reason-with-a-zero-count.test.ts` の `MG-14` の逐語の 1 行）と、生成物の `docs/development-records/test-inventory.md`（`npm run gen:tests`）。
⛔ **PR 200 が受け持つ所は変えない**: 表 T-606 の `IMPS-764`、表 T-032 の `MG-15`、表 T-233 の `RS-112`・`RS-113`（と、それらの語）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-11`（ファイルを開く・保存するの、日程管理の基本の機能）・`GL-012` —— 別々に作った 2 つの文書を合流させると、今は面が閉じるだけで何も起きない。合流という機能そのものが、ほぼすべての場面で動いていない。
- `CH-4`（すぐわか）—— 人が選んだ操作が、結果を告げずに消えないようにする（`MG-16`）。
- `CH-8`（AI 連携）—— AI が `importDocument`（`AM-8`）で渡した文書も、同じ道で着地する。

### ② レビュー観点のどの条項を当て、何が出たか

規則 01 の ⑤（仕様が正）と ⑧（問う作法）、規則 07 の文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）、R1 の観点「仕様の重複・競合の排除」、EARS、`docs/development-rules/user-wording.md`。

- 文の決まり: `MG-4`・`MG-12`・`MG-16` の文は、どれも主語 `GRS` と動詞を持つ。`RS-115` の語は「取り込んだ文書」「開いている文書」と名で指し、`RS-113`（PR 200）の語と同じ言い方にそろえた。代名詞（これ・それ・その値）を使っていない。
- R1 の重複・競合の排除: 基本情報の扱いの持ち主は `MG-4`、文書設定の扱いの持ち主は `MG-12`、告げ方の持ち主は `MG-14` と `RS-115`、黙って閉じない決まりの持ち主は `MG-16` の 1 つずつにした。`FR-074` の RATIONALE は `MG-4` を指すだけで、文を写していない。`MG-15` の換算の文は変えず、`MG-4` は「`MG-15` で換算する前の字の日付」と指すだけである。
- ⚠️ 覆す決まり: 今の `MG-4`（「上書き / 既存を保持 / インポートをやめる」から選ばせる）と、今の `MG-12` の文書設定の 2 文（同じ選択肢から選ばせる・`documentSettings` 全体について問う）。`MG-12` の 2 文は `JDG-300`（2026-09-22、「下記以外は推奨通りでOK」）で受けた問い（`CR-541`）から入った。`MG-4` を決めた裁定の番号は `rulings.md` に見つからない（`grep -n "MG-4" docs/development-records/rulings.md` で 0 件）。覆すかどうかを BGQA113 の問 1 で持ち主に問う。
- 外に出る名前: 新しい画面の語は `RS-115` の文と次の一手の 2 つ（日英）。`GRS JSON` のキーと値、`Agent API` の名、MCP の道具名は 1 つも足さず変えない。語の中の「文書設定」「文書情報」は、辞書の今の語（`Document Settings`・`Document Information`）を引いた。⇒ 新しい外の文なので、BGQA113 の問 2 で持ち主の裁定を取る。
- OKPN・OMPV（07 の NDD の節）: 本 PR はデータ要素の原稿（`erd.json`・`settings.json` ほか）に触れていない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **推奨の案（4 節の案 ア）で仕様を先に書いた。** 書いた文の末尾に `（仮: OPQ-25）` を付け、`OPQ-25` の行の「仮の扱い」を書き改めた。BGQA113 の答えが ア なら印と行を消す。
2. ⭐ **`PF-9`（作成）の違いは告げない。** 別々に作った文書では必ず違い、今の文書の作成を人が直す道も無い（`IMPS-2010`）。告げると、合流のたびに同じ 1 行が出る。
3. ⭐ **`PF-8`（プロジェクト開始）は、それぞれの文書が書いた値の日付で比べる（`MG-15` で換算する前）。** PR 219 の換算は `Project.startDate` と `creationDate` も動かすので、換算の後で比べると、タイムゾーンをまたぐ合流では元の日が同じでも必ず違って見える（別のスレッドの再現）。`PF-8` は基本情報の面で日付の欄なので（`IMPS-2010`）、人が見る日で比べる。
4. ⭐ **文書設定の違いは告げない。** `documentSettings` の鍵はどれも文書の見せ方である（スキーマの注「How GRS shows the schedule on opening」。鍵は `displayScaleRatio`・`fontSizePreset`・`isThemeMonochrome`・`themeHue`・`viewTimeZone`・`additionalTimeZones`・`isTimeOfDayVisible`・`dayWidthPx`・`fitDayRange`・`verticalZoom`・`taskGroupPanelWidthPx`・`isTaskGroupPanelWidthFixed`・`pinnedTaskGroupIds`・`taskPlacementDirection`・`scrollPosition`・`scheduleCanvasElements`・`delayDiagnosisSettings`・`tableWindows` の 18）。スクロールの位置は別々の文書でほぼ必ず違うので、告げると合流のたびに出る。今見ている文書の見え方が変わらないことは、画面で見える。
5. ⭐ **今の文書が値を持たない基本情報の項目には、入る文書の値を入れる。** 今のコード（`mergedProject` の `mine ?? theirs`）の動きを仕様に書いた。値を失わない側である。
6. ⭐ **黙って閉じない決まり（`MG-16`）を足した。** 案がどれになっても要る網である。理由に表 T-233 の行が無いときは、今ある落ち先 `RS-15`（「操作を終えられませんでした」）で告げる。新しい語は足さない。
7. ⭐ **`RS-115` の差し込む値 `items` は、`PF-n` の行 ID の列として運び、画面が辞書の語に引く。** 言語ごとの字を use-case が持たないためである（`RS-113` の `zone` が言語によらない字であるのと同じ筋）。

## 1. 版

| 何 | 今 | 後 | 理由 |
|:---|:---|:---|:---|
| GRS JSON | 1.1.0 | 変えない | キーと値を変えない |
| Agent API | 2.0.0 | 変えない | 名と形を変えない。`importDocument` の答えも変えない |
| `grsApp` の BuiltAt | — | Integrator が上げる（波 W1 の後） | 合流の動きが変わる。本 PR は仕様だけ |

## 2. 原因（木 `8ed2aee0` で確かめた）

- `src/framework/single-html-shell/document-file-flow.ts:845` に `// Unimplemented: OPQ-25`。846〜853 行は、`importDocument` の断りが `mappingNotChosen` のときだけ `U-61` を問い、`mergeAnswers` の `profileConflict` と `settingsConflict` を `null` のまま渡す。
- `src/use-case/import-document/import-document.ts:639`〜`668` の `conflictAnswersOrRefusalOf` は、基本情報の項目が違えば `profileConflictNotChosen`（`MG-4`）で、`GRS JSON` の `documentSettings` の鍵が違えば `settingsConflictNotChosen`（`MG-12`）で断る。
- 断りは `replaceHeldDocument` の `RD-3`（`document-change-plan.ts:458`）から `importRefused` として返り、`src/framework/single-html-shell/outcome-notices-and-questions.ts:81` の `importRefused: null` が知らせを立てない。`openDocumentIntoHold` は `false` を返し、面だけが閉じる。
- `Agent API` の `importDocument`（`agent-api-members.ts:1128`〜`1150`）は、人に `Open As Dialog` を問うた時点で `pendingQuestion` を返して終わる。合流が後で断られても、AI にも人にも何も届かない。

## 3. 「断られたのに何も告げない」道の全数（木 `8ed2aee0`、画面の開く道と `AM-8`）

| # | 断り（`ImportRefusal` の `reason`） | 画面で起きるか | 今の画面 | 本 CR の後 |
|---:|:---|:---|:---|:---|
| 1 | `profileConflictNotChosen`（`MG-4`） | 起きる。`PF-1`〜`PF-9` のどれか 1 つが両側で違えば必ず。別々に作った文書は `PF-9` でほぼ必ず違う | 黙って閉じる | 問わずに着地し、`PF-1`〜`PF-8` の違いを `RS-115` で告げる |
| 2 | `settingsConflictNotChosen`（`MG-12`） | 起きる（`GRS JSON` のとき）。`dayWidthPx` や `scrollPosition` だけの違いでも（再現で確かめた） | 黙って閉じる | 問わずに着地し、今の文書設定を保つ |
| 3 | `candidateNotDecided`（`MM-3`） | 起きない。`U-61` は `MM-3` の入口を持たず（`IMPS-906`）、`AM-8` は答えを渡せない（`IMPS-904`） | — | 起きたら `MG-16` で `RS-15` を告げる |
| 4 | `openInProgress`（`OP-8`）・`notValidated`（`OP-5`）・`unsavedEditsNotConfirmed`（`OP-4`） | 開く道は `false`・`true`・置き換えでは `true` を渡すので起きない | — | 同じ |
| 5 | `importCanceled`（`MG-6`） | 人が `IC-97` を選んだとき。画面は `replaceHeldDocument` の前に `false` を返す | 閉じる（人が選んだ） | 同じ（告げない） |
| 6 | 重ね（`IC-73`、`OP-9`） | `baselinedDocument` は断らない（再現でも着地した） | 着地する | 同じ |
| 7 | `AM-8` が合流にあたるとき | 1・2 と同じ道を通る（`takeInHandedDocument` → `openDocumentIntoHold`） | AI には「問うている」、着地せず、だれにも届かない | 1・2 と同じく着地する。AI の答えは今のまま（`pendingQuestion`） |

⇒ 画面で起きる黙った断りは 1・2・7 で、どれも同じ 1 か所（`importRefused: null`）を通る。

## 4. 案の比べ

例: 日本の文書（UTC+09:00、プロジェクト名「東京移転」、プロジェクト開始 2027-01-04）へ、米国の拠点が作った文書（UTC-08:00、プロジェクト名「Seattle Launch」、プロジェクト開始 2027-01-04、日の幅とスクロールの位置が違う）を合流させる。

| 案 | 中身 | 人の手数（例の場合） | 値を失わないか | 元に戻せるか | β の前に入る小ささ |
|:---|:---|:---|:---|:---|:---|
| **ア（推奨）** | 問わない。今の文書の値を保ち、違った基本情報の項目を `RS-115` で告げる。文書設定は保ち、告げない | 問い 0。インポート結果に 1 行「取り込んだ文書と値が違っていた プロジェクト名 は、開いている文書の値のままにしました」 | 失わない。入る文書の値は取り込んだファイルに残る。違った項目の名が出るので、使いたい人は文書情報の欄で直せる | 戻せる（合流は 1 段の「元に戻す」、`UN-6`） | 最も小さい。画面は今の答え（`keepExisting`）を渡すだけ。新しい面も問いも無い。語は 1 行 |
| イ | 項目ごとに、どちらの値を使うかを画面で問う | 問い 1 枚に、違った項目の数（例では 3〜4）と文書設定の鍵の数だけ選ぶ欄 | 失わない | 戻せる | 最も大きい。新しい面と欄が要る。⛔ `IMPS-906`（列ごとの選択を画面に作らない）と `MG-12`（項目ごとに問わない）に反する |
| ウ（今の `MG-4`・`MG-12`） | まとめて 1 度、「上書き / 既存を保持 / インポートをやめる」を問う（基本情報と文書設定で 1 度ずつ、または 1 枚に 2 つ） | 別々に作った文書なら、ほぼ毎回 1〜2 問増える（`PF-9` とスクロールの位置がほぼ必ず違う） | 「上書き」は今の文書のプロジェクト名・作成を入る文書の値で消す（「元に戻す」なら戻る） | 戻せる | 中くらい。新しい問い（3 択。`U-55` は 2 択なので使えない）と、答えの運び（`settleIncomingDocument`）と、`AM-8` が答えを待つ道が要る |

推奨の理由: 合流は今の文書へタスクを足す操作であり、文書が何であるか（プロジェクト名・開始）とどう見せるか（文書設定）は今の文書が決めるのが自然である。ウ は今の決まりどおりだが、別々に作った文書のほぼすべての合流で、答えがほぼ決まっている問いを増やす（`MG-5` が「問うと合流のたびに同じ確認が積み上がる」と退けた形）。ア は問いを増やさず、値も失わず、最も小さい。

## 5. 決めた形（推奨の案 ア。`（仮: OPQ-25）`）

本文は `spec-ch4-13.md` の 表 T-032。要点:

1. `MG-4`: 基本情報（`PF-1`〜`PF-9`）について問わない。今の文書の値を保つ。今の文書に無い項目は入る文書の値を入れる。両側が値を持ち違う `PF-1`〜`PF-8` を `RS-115` で、表 T-224 の行の順に告げる。`PF-9` の違いは告げない。`PF-1`〜`PF-7` は字で、`PF-8` はそれぞれの文書が書いた値の日付（`MG-15` の換算の前）で比べる。例は 4 節と同じ日本と米国の文書。
2. `MG-12`: 今の文書の `documentSettings` を保ち、入る文書の `documentSettings` を使わない。問わず、告げない。同じ id のタスクグループと注記の扱いは今のまま。
3. `MG-14`: 告げる行に `RS-115` を足した。
4. `MG-16`（新しい行）: 人が合流か重ねを選んだのに文書が書き換わらなかったとき、表 T-233 の行で（行が無ければ `RS-15` で）告げる。人が `IC-97` を選んだときと面を閉じたときは告げない。合流か重ねの面を、何も告げずに閉じない。
5. 表 T-233 の `RS-115`（`NT-5`、`U-62` に並べる）と語:

| | 日本語 | 英語 |
|:---|:---|:---|
| 文 | 取り込んだ文書と値が違っていた {items} は、開いている文書の値のままにしました | GRS kept the values of the open document for {items}, which held other values in the imported document. |
| 次の一手 | 取り込んだ文書の値を使うときは、文書設定の「文書情報」で直してください。取り込んだファイルは変わりません | To use the values of the imported document, edit the values under Document Information in Document Settings. The imported file does not change. |

`{items}` は表 T-224 の項目の名（辞書の `documentInfoItems`）を、日本語は「、」、英語は「, 」でつなぐ。例 ja「プロジェクト名、プロジェクト開始」、en「Project Name, Project Start」。

6. `U-62`（表 T-103）: 文に値を差し込む理由に `RS-115` を足した。表 T-290 の `reportedCounts` の注に `RS-115` の `items` を足した。
7. `FR-074` の RATIONALE の 1 文を `MG-4` の新しい形に合わせた。
8. 付録 A.3 の `OPQ-25`: 「仮の扱い」を本 CR の推奨に書き改めた。答えが出たら行と印を消す。

## 6. PR 200・PR 219 との継ぎ目

- 本枝は PR 200 の頭 `8ed2aee0` にある。`MG-15`・`IMPS-764`・`RS-112`・`RS-113` の文と語は変えていない。`U-62` の行と `reportedCounts` の注は、PR 200 が書いた文の後に `RS-115` を足しただけである。
- PR 219（`CR-920` の波 C1、時差の換算のコード）は、`Project.startDate` と `creationDate` を換算する。本 CR の `MG-4` は、`PF-8` を換算の前の字の日付で比べると決めたので、波 W1 は換算の前の入る文書の `startDate` の字を、比べるために残す（8 節）。
- ⚠️ PR 219 だけを先に入れると、タイムゾーンをまたぐ合流は `PF-8` でも必ず断られ、今より着地しない場面が増える。BOSS-Coordinator の指示どおり、本 CR の波 W1 と PR 219 は同じ取り込みに入れる。
- PR 219 の試験 `tests/contract/cr-920-c1-the-day-japan-india-and-the-us-share-runs-end-to-end.contract.test.ts` の 164 行と 240 行は、基本情報が違わない文書を選んで `MG-4` の問いを避けている（「the shell does not ask yet (MG-4, OPQ-25)」）。波 W1 の後は、その避け方の注を外し、プロジェクト名の違う文書でも着地することを足せる。

## 7. 影響（`impact.py` と `induced.py`。本枝の木）

- `impact.py MG-4`: 指す要求 2 件（`FR-056`・`FR-074`）と付録 A.3。`FR-074` の RATIONALE を直した。
- `impact.py MG-12`: 指す要求 5 件（`FR-032`・`FR-021`・`FR-056`・`FR-087`・`FR-027`）。読んだところ、どれも「合流は `MG-12` に従う」「同じ id を同じ物と見なす」と指すだけで、問うことには触れていない（`OP-6`・`IMPS-2001`・`IMPS-2107`・`IO-7`）。直していない。
- `impact.py MG-14`: `FR-056`、`U-62`、`RS-71`〜`RS-73`、`tbl-state-machines.md` のファイル操作の守り。`U-62` に `RS-115` を足した。
- `impact.py U-62`: 要求 5 件・参照 30 箇所。足したのは差し込む値を持つ理由の列だけで、ほかの文は変えていない。
- `impact.py OPQ-25`: `FR-056` だけ。
- `induced.py`（12 節に命令と結果）。

## 8. 波（Implementer が直せる形）

| 波 | 中身 | 触るファイル | 順 | 目安 |
|:---|:---|:---|:---|:---|
| W1 | 合流が着地する: ① `import-document.ts` の `conflictAnswersOrRefusalOf` は、基本情報も文書設定も断らない（`profileConflictNotChosen`・`settingsConflictNotChosen` の道を消す）。`mergedProject` は違う項目も今の文書の値を保つ（`overwrite` の枝を消す）。`mergedDocumentSettingsOf` は今の文書の `documentSettings` を返す。`MergeChoices` の `profileConflict`・`settingsConflict` と `ConflictChoice` は、使う所が無くなれば消す（`ImportRefusal` の 2 つの形も）。② `conflictingProfileRows` は `PF-1`〜`PF-8` だけを数え、`PF-8` は、入る文書の換算の前の `startDate` の字の日付（先頭 10 字）と今の文書の `startDate` の日付で比べる。換算の前の字は、PR 219 が換算する前に `ImportRequest` へ運ぶ（名は Implementer が決め、内部の名に留める）。③ 報告（`ImportReport`）に違った行 ID の列を足し、`SingleHtmlShell` がインポートの路で `reportedCounts` に `{ reason: 'RS-115', count: 項目の数, insertedValues: { items: 'PF-1,PF-8' } }` を載せる。`ScreenRenderer` は `items` を `documentInfoItems` の語に引き、ja は「、」、en は「, 」でつなぐ。④ `document-file-flow.ts` の `// Unimplemented: OPQ-25` を外す。⑤ `MG-16`: `outcome-notices-and-questions.ts` の `importRefused: null` をやめ、断りの `rule` が表 T-233 に行を持てばその行、持たなければ `RS-15` を立てる（`noticeCountsOfImportRefusals` と同じ落とし方）。人がやめた道（`choice === null`、`mapping.kind === 'cancelImport'`）は今のまま告げない。⑥ 試験: 9 節の S-1〜S-8 を契約の試験 1 本に。S-7 は本物の画面の試験（`tests/system`）にする | `src/use-case/import-document/import-document.ts`・`import-report.ts`、`src/framework/single-html-shell/document-file-flow.ts`・`outcome-notices-and-questions.ts`、`src/adapter/screen-renderer/` の `U-62` を描く所、試験 | PR 219 と同じ取り込み。PR 219 の後に切る | 4 時間 |

⚠️ 今の試験のうち、断りを期待するものは期待が変わる。`grep -rln "profileConflict\|settingsConflict" tests` で 9 本（木 `8ed2aee0`）: `tests/contract/t-032-import-sequence-and-one-by-one.test.ts`、`tests/contract/cr-586-a-merge-and-the-readers-follow-task-milestone.test.ts`、`tests/contract/cr-777-the-anchor-value-the-deleted-target-and-the-merge.contract.test.ts`、`tests/unit/cr-541-merge-replace-and-watchers.test.ts`、`tests/unit/uf-8-9-replace-document.test.ts`、`tests/unit/uf-51.test.ts`、`tests/unit/cr-646-grs-json-shape.test.ts`、`tests/unit/dfc-3773-two-incoming-tasks-on-one-current-task.test.ts`、`tests/unit/cr-848-a-custom-color-derives-its-other-theme-side.test.ts`。⛔ 断りを期待する試験は消さずに、`MG-4`・`MG-12` の新しい形（着地して今の値を保つ）を主張する形に改める。

## 9. 場面（Gherkin。波 W1 の試験と Verifier が照らす場面）

```gherkin
Feature: 合流は今の文書の基本情報と文書設定を保ち、黙って閉じない（MG-4, MG-12, MG-14, MG-16）

  Background:
    Given 日本の文書が開いている（タイムゾーン UTC+09:00、プロジェクト名「東京移転」、プロジェクト開始 2027-01-04T00:00:00、作成 2026-12-01T10:00:00、タスク UID 1 と 2）

  Scenario: S-1 プロジェクト名が違う文書を合流させると着地し、違った項目を告げる
    Given 米国の文書がある（UTC-08:00、プロジェクト名「Seattle Launch」、プロジェクト開始 2027-01-04T00:00:00、作成 2026-12-20T08:00:00、タスク UID 1・2・3）
    When 人が米国の文書を開き、合流させる（IC-72）を選び、差分確認で全件を同じものとして扱う（IC-95）を選ぶ
    Then 文書にタスク UID 3 が入る
    And プロジェクト名は「東京移転」のままである
    And 作成は 2026-12-01T10:00:00 のままである
    And インポート結果（U-62）に RS-115 の 1 行「取り込んだ文書と値が違っていた プロジェクト名 は、開いている文書の値のままにしました」が並ぶ
    And RS-115 の行は「作成」も「プロジェクト開始」も挙げない

  Scenario: S-2 プロジェクト開始は換算の前の日付で比べる
    Given 米国の文書のプロジェクト開始が 2027-01-04T00:00:00 で、MG-15 の換算で 2027-01-04T17:00:00 になる
    And ほかの基本情報の項目は日本の文書と同じである
    When 人が米国の文書を合流させる
    Then 合流は着地する
    And インポート結果に RS-115 の行は並ばない

  Scenario: S-3 プロジェクト開始の日付が違えば告げる
    Given 米国の文書のプロジェクト開始が 2027-02-01T00:00:00 で、ほかの基本情報の項目は日本の文書と同じである
    When 人が米国の文書を合流させる
    Then プロジェクト開始は 2027-01-04T00:00:00 のままである
    And RS-115 の行は「プロジェクト開始」だけを挙げる

  Scenario: S-4 今の文書に無い項目は、入る文書の値を入れ、告げない
    Given 日本の文書は件名を持たず、米国の文書は件名「Phase 2」を持ち、ほかの基本情報の項目は日本の文書と同じである
    When 人が米国の文書を合流させる
    Then 件名は「Phase 2」になる
    And インポート結果に RS-115 の行は並ばない

  Scenario: S-5 文書設定だけが違う文書を合流させると着地し、今の文書設定を保ち、告げない
    Given 米国の文書は日本の文書と、日の幅（dayWidthPx）とスクロールの位置（scrollPosition）だけが違う
    When 人が米国の文書を合流させる
    Then 合流は着地する
    And 日の幅とスクロールの位置は日本の文書の値のままである
    And インポート結果に RS-115 の行も、文書設定の違いを告げる行も並ばない

  Scenario: S-6 MSPDI を合流させても、基本情報で断らない
    Given MS Project で作った MSPDI のファイルがある（プロジェクト名「Vendor Plan」）
    When 人がファイルを開き、合流させる（IC-72）を選ぶ
    Then 合流は着地し、プロジェクト名は「東京移転」のままである
    And RS-115 の行は「プロジェクト名」を挙げる

  Scenario: S-7 AI が渡した文書も、人が合流を選べば着地する
    Given Agent API が有効である
    When AI が importDocument でプロジェクト名「Seattle Launch」の文書を渡す
    Then AI への答えは isAccepted true と pendingQuestion である
    When 人が合流させる（IC-72）を選び、差分確認があれば全件を同じものとして扱う（IC-95）を選ぶ
    Then 合流は着地し、インポート結果に RS-115 の行が並ぶ

  Scenario: S-8 合流が断られたら、黙って閉じない
    Given 合流の断りが、表 T-233 に行を持たない理由で返る（試験の差し替えで起こす）
    When 人が合流を選ぶ
    Then 通知の欄に RS-15「操作を終えられませんでした」が出る
    And 人が差分確認で「インポートをやめる」（IC-97）を選んだときは、何も告げない
```

## 10. 数の予測（2026-12-27、木 `8ed2aee0` で書いた。凍らせる）

| 何 | 予測 | 内訳 |
|:---|:---|:---|
| tables | 0 | 新しい表は無い |
| rows | +2 | 表 T-032 の `MG-16`、表 T-233 の `RS-115`。`tbl-row-id-prefixes.md` の数が `MG` 17 → 18、`RS` 99 → 100 になる |
| uids | 0 | 要求は足さない |
| figures | 0 | 図は変えない |
| 語 | +1 | `display-words.json` の `reasons` に `RS-115` の 1 項（文と次の一手、日英） |

## 11. 台帳の候補（Integrator が書く。席は書かない）

- `defects.md`: 「別々に作った 2 つの文書を合流させると、基本情報（`MG-4`）か文書設定（`MG-12`）の違いで `importDocument` が断り、画面は面を閉じるだけで何も告げない（`document-file-flow.ts:845` の `Unimplemented: OPQ-25`、`outcome-notices-and-questions.ts:81` の `importRefused: null`）。`AM-8` でも同じ。CR-924 の仕様と波 W1 で直す」
- `rulings.md`: BGQA113 の答えが出たら、問 1 と問 2 の答えを 1 行ずつ。問 1 が ア なら、覆した決まりとして `MG-4` と `MG-12` の文書設定の 2 文（`JDG-300`・`CR-541` で入った）を書く。

## 12. 検査（本枝で走らせた。要約の行は PR の本文に貼る）

- 前: `bash .claude/skills/spec-graph-check/check.sh` —— `FAILURES ABOVE -- red: 23 26b 37 58 66 85 97`（仕様を触る前。本 CR のせいではない赤の基準線）。
- `impact.py MG-4`・`MG-12`・`MG-14`・`OPQ-25`・`U-62`・`RS-15`（7 節）。
- 後: `bash .claude/skills/spec-graph-check/check.sh` —— `FAILURES ABOVE -- red: 23 26b 37 58 66 85 97`（前と同じ組。途中で検査 46 が 2 件の文の終わりで赤になり、文を割って直した）。
- `induced.py MG-4 MG-12 MG-14 MG-16 RS-115 RS-15 U-62 FR-056 FR-074 T-224 OPQ-25` —— 種 11 / 11、種の間の辺 32、循環 1（大きさ 9: `FR-056` `FR-074` `MG-12` `MG-14` `MG-16` `MG-4` `OPQ-25` `RS-115` `U-62`）。循環の 9 つは本 PR の 1 回の編集で書いた（規則 02 の 1 の 3）。
- `npm run gen:check` —— 終了 0、`FAIL` 0 行。⚠️ `npm run gen` は `gen:components` と `gen:relations` の中の図の描き手（`drawio-uml` の `draw.py`）がクラウドに無いので止まる。本 PR は `components.json` に触れていないので図は動かない。残りの段は 1 つずつ走らせた。
- `npx vitest run` —— `Test Files  13 failed | 848 passed (861)`、`Tests  48 failed | 65342 passed`。落ちた 13 ファイル 48 件は、土台の PR 200 の頭 `8ed2aee0` でも同じ 13 ファイル 48 件が落ちる（同じファイルを `8ed2aee0` の worktree で走らせて確かめた。`CR-919` の命令と `Agent API` 2.0.0 の試験がコードより先にある）。本 PR で落ち始めた試験は 0。
- `npm run typecheck` —— `error TS` 92 件。土台 `8ed2aee0` でも 92 件（`tests/unit/use-case.test.ts` の `verticalZoom` ほか）。`npm run build` —— 通った。
- 当てる直前の ID の確かめ（2026-12-27 00:08 UTC）:

```bash
git fetch origin '+refs/heads/*:refs/remotes/origin/*'
for r in $(git for-each-ref --format='%(refname)' refs/remotes/origin); do
  git grep -l -E "RS-115|CR-924|MG-16[^0-9]|MG-16\`|BGQA113" $r -- docs change-request src tests
done   # 219 本で 0 件
gh api "repos/GoodRelax/gr-scheduler/pulls?state=open&per_page=100" --jq '.[].body' | grep -c -E "RS-115|CR-924|MG-16|BGQA113"   # 0
```
