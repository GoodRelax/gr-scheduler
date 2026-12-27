# CR-924 —— 合流は今の文書の基本情報と文書設定を保ち、黙って閉じない（仕様）

> 状態: ⭐ **仕様（Designer の PR）を書き、持ち主の答え（BGQA113 の問 1・問 2 とも a、2026-12-27）と Reviewer の所見（高 1・中 5・低 5、`/mnt/project-files/b-pr225-review/pr225-pr200-reviewer-findings.md`）を 13 節のとおり当てた。** `（仮: OPQ-25）` の印を外し、付録 A.3 の `OPQ-25` の行は、波 W1（PR 226）が src の印を外したので除いた（15 節）。手で書く src と試験は 8 節の波 W1 の Implementer が当てる。2026-12-27、Projects の Designer のスレッド。
> 枝: `claude/project-thread-takvk9`。PR 200（`CR-920` の仕様、時差の換算）の頭 `8ed2aee0` から切った。
> 材料: 別のスレッドの再現（`/mnt/project-files/b-pr219-convert-verify/repro/zz-probe-mg4.test.ts`。commit していない）、BGQA111 の問 3 の表の ★「できるんじゃないの？ 機械的作業だろ？」（米国の文書の合流）。
> 新しい ID: 表 T-024a の `OP-20`、表 T-233 の `RS-115`。`CR-924`・`MG-16`・`RS-115`・`BGQA113` は、当てる直前（2026-12-27 00:08 UTC、木 `8ed2aee0`）に、origin の全部の枝（219 本）の木と、開いている PR の本文で 0 件だった（12 節の命令）。`OP-20` は、2026-12-27 01:35 UTC（木 `f423e25b`）に同じ命令で 0 件だった。`RS-114` は `CR-923`（PR 216・218）が使う。初めの草案の `MG-16` は着地せずに `OP-20` へ移したので、`retired.py` に席を焼いた。
> 残る問い: 0。BGQA113（`/mnt/project-files/bgqa113/goodrelax-qa-b113-merge-profile-and-settings.md`）は閉じた。

**触ってよいファイル（本 PR。ほかは読むだけ）**: 本 CR、`docs/development-records/changelog.md`（1 行足すだけ）、`docs/spec/spec-ch4-13.md`（表 T-032 の `MG-4`・`MG-12`・`MG-14` と、表の後の注の 1 段落だけ）、`docs/spec/spec-ch4-14.md`（表 T-024a の `OP-20` の 1 行と、`OP-9` の末の前の 1 文だけ）、`docs/spec/spec-ch4-15.md`（`FR-074` の RATIONALE の 1 文だけ）、`.claude/skills/spec-graph-check/retired.py`（`MG-16` と `OPQ-25` の席）、`docs/spec/A-appendix.md`（`OPQ-25` の行だけ）、`docs/spec/_source/notice-reasons.json`（`RS-115` の 1 項）、`docs/spec/_source/display-words.json`（`RS-115` の語の 1 項）、`docs/spec/_source/glossary-tables.json`（`U-62` の 1 文）、`docs/spec/_source/state-machines.json`（`reportedCounts` の注の 1 文）、`docs/spec/_source/published-entries.json`（表 T-064 の `PI-10` と `PI-37` に、波 W1 が外へ出す名 3 つ）と、それらの生成物（`docs/spec/_assets/tbl-notice-reasons.md`・`tbl-published-entries.md`・`tbl-glossary.md`・`tbl-state-machines.md`・`tbl-row-id-prefixes.md`・`docs/spec/_source/source-relations.json`・`src/use-case/advance-screen-session/notice-values.ts` の生成の区・`src/adapter/screen-renderer/display-words.json`）、行の数と逐語を主張する試験 3 本（`tests/contract/t-233-reason-words-tell-the-row.contract.test.ts` の `RS-115` の指紋の 1 項、`tests/contract/cr-712-the-display-manner-of-every-task-group.contract.test.ts` の数と `REPORTED`、`tests/contract/w3-t4-a-merge-tells-no-reason-with-a-zero-count.test.ts` の `MG-14` の逐語の 1 行）と、生成物の `docs/development-records/test-inventory.md`（`npm run gen:tests`）。
⛔ **PR 200 が受け持つ所は変えない**: 表 T-606 の `IMPS-764`、表 T-032 の `MG-15`、表 T-233 の `RS-112`・`RS-113`（と、それらの語）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-11`（ファイルを開く・保存するの、日程管理の基本の機能）・`GL-012` —— 別々に作った 2 つの文書を合流させると、今は面が閉じるだけで何も起きない。合流という機能そのものが、ほぼすべての場面で動いていない。
- `CH-4`（すぐわか）—— 人が選んだ取り込みを `GRS` が断ったとき、断りを告げずに面を閉じないようにする（`OP-20`）。
- `CH-8`（AI 連携）—— AI が `importDocument`（`AM-8`）で渡した文書も、同じ道で着地する。

### ② レビュー観点のどの条項を当て、何が出たか

規則 01 の ⑤（仕様が正）と ⑧（問う作法）、規則 07 の文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）、R1 の観点「仕様の重複・競合の排除」、EARS、`docs/development-rules/user-wording.md`。

- 文の決まり: `MG-4`・`MG-12`・`OP-20` の文は、どれも主語 `GRS` と動詞を持つ。`RS-115` の語は「取り込んだ文書」「開いている文書」と名で指し、`RS-113`（PR 200）の語と同じ言い方にそろえた。代名詞（これ・それ・その値）を使っていない。
- R1 の重複・競合の排除: 基本情報の扱いの持ち主は `MG-4`、文書設定の扱いの持ち主は `MG-12`、告げ方の持ち主は `MG-14` と `RS-115`、断りを告げる決まりの持ち主は `OP-20` の 1 つずつにした。`RS-112` に数えない値の決まりは、`IMPS-2110`（PR 200 の持ち場）に触れず、合流の決まりとして `MG-4` に置いた。`FR-074` の RATIONALE は `MG-4` を指すだけで、文を写していない。`MG-15` の換算の文は変えず、`MG-4` は「`MG-15` で換算する前の字の日付」と指すだけである。
- ⚠️ 覆した決まり（BGQA113 の問 1 = a）: 今の `MG-4`（「上書き / 既存を保持 / インポートをやめる」から選ばせる）と、今の `MG-12` の文書設定の 2 文（同じ選択肢から選ばせる・`documentSettings` 全体について問う）。どちらもリポジトリの最初の commit `533ee2c3`（2026-10-18）に既にあった文で、決めた裁定の番号は `rulings.md` に見つからない（`git log --reverse -S"既存を保持"` と `git log --reverse -S"全体へ一括して適用する"` の最初が `533ee2c3`）。⚠️ 初めの草案は「`MG-12` の 2 文は `JDG-300`（`CR-541`）から入った」と書いたが誤りだった。`CR-541` の E-17 は、2 文をもとからある文（旧）として載せ、同じ id のタスクグループと注記の 1 文（Q13）だけを足した（Reviewer の M-4）。
- 外に出る名前: 新しい画面の語は `RS-115` の文と次の一手の 2 つ（日英）。`GRS JSON` のキーと値、`Agent API` の名、MCP の道具名は 1 つも足さず変えない。語の中の「文書設定」「文書情報」は、辞書の今の語（`Document Settings`・`Document Information`）を引いた。⇒ 新しい外の文なので、BGQA113 の問 2 で持ち主の裁定を取る。
- OKPN・OMPV（07 の NDD の節）: 本 PR はデータ要素の原稿（`erd.json`・`settings.json` ほか）に触れていない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ✅ **案 ア（4 節）は持ち主が選んだ**（BGQA113 の問 1 = a、問 2 = a）。席の決めではなくなった。
2. ⭐ **`PF-7`（改訂）と `PF-9`（作成）の違いは告げない。** `PF-7` は交換相手が保存するたびに上がる数（`AT-10`）で、同じ外部 WBS マスタを取り込み直すたびに違う（Reviewer の H-1、BOSS-Coordinator の決め）。`PF-9` は 別々に作った文書では必ず違い、今の文書の作成を人が直す道も無い（`IMPS-2010`）。告げると、合流のたびに同じ 1 行が出る。
3. ⭐ **`PF-8`（プロジェクト開始）は、それぞれの文書が書いた値の日付で比べる（`MG-15` で換算する前）。** PR 219 の換算は `Project.startDate` と `creationDate` も動かすので、換算の後で比べると、タイムゾーンをまたぐ合流では元の日が同じでも必ず違って見える（別のスレッドの再現）。`PF-8` は基本情報の面で日付の欄なので（`IMPS-2010`）、人が見る日で比べる。
4. ⭐ **文書設定の違いは告げない。** `documentSettings` の鍵はどれも文書の見せ方である（スキーマの注「How GRS shows the schedule on opening」。鍵は `displayScaleRatio`・`fontSizePreset`・`isThemeMonochrome`・`themeHue`・`viewTimeZone`・`additionalTimeZones`・`isTimeOfDayVisible`・`dayWidthPx`・`fitDayRange`・`verticalZoom`・`taskGroupPanelWidthPx`・`isTaskGroupPanelWidthFixed`・`pinnedTaskGroupIds`・`taskPlacementDirection`・`scrollPosition`・`scheduleCanvasElements`・`delayDiagnosisSettings`・`tableWindows` の 18）。スクロールの位置は別々の文書でほぼ必ず違うので、告げると合流のたびに出る。今見ている文書の見え方が変わらないことは、画面で見える。
5. ⭐ **今の文書が値を持たない基本情報の項目には、入る文書の値を入れる。** 今のコード（`mergedProject` の `mine ?? theirs`）の動きを仕様に書いた。値を失わない側である。
6. ⭐ **断りを告げる決まりを `OP-20`（表 T-024a）に置いた。** 条件は「人が選んだ取り込みを `GRS` が断ったとき」に絞り、置き換え・合流・重ねの 3 つに当てる。中身が変わらない取り込みは断りではない。理由に表 T-233 の行が無いときは、今ある落ち先 `RS-15`（「操作を終えられませんでした」）で告げる。新しい語は足さない（Reviewer の M-1、BOSS-Coordinator の決め）。
7. ⭐ **`RS-115` の差し込む値 `items` は、`PF-n` の行 ID の列として運び、画面が辞書の語に引く。** 言語ごとの字を use-case が持たないためである（`RS-113` の `zone` が言語によらない字であるのと同じ筋）。
8. ⭐ **`AM-8` で人に問うた後、取り込みが着地したかどうかを AI へ送らない。** AI は今ある読み出し（`readDocument`・`watchChanges`）で文書を読んで確かめる。新しい外の名は足さない（Reviewer の M-2、BOSS-Coordinator の決め）。
9. ⭐ **合流と重ねで文書に入らなかった入る文書の値は、`RS-112` の数にも例にも、`RS-113` のもとにも入れない。** `RS-112` と `RS-113` は文書に入った値を告げるので、タイムゾーンの差で換算した値が 1 つも文書に入らなければ `RS-113` を出さない。PR 200 の持ち場の `IMPS-2110`・`MG-15` には触れず、合流の決まりとして `MG-4` に、重ねの決まりとして `OP-9` に書いた（Reviewer の M-3 と、Implementer の PR 226 の問いを受けた BOSS-Coordinator の決め）。何が文書に入らないかは、本表の行（`MG-4`・`MG-5`・`MG-12`、重ねは `OP-9`・`IMPS-1455`）を指して書いた。
10. ⭐ **今の文書に無い `PF-8`・`PF-9` に入れる値は、`MG-15` で換算した後の値。空の字は値を持たないとみなす**（Reviewer の L-1・L-2）。空の字の扱いは、`IMPS-2010` で欄を空にして確定すると列を消すのと同じ筋にした。
11. ⭐ **取り込み直しに別の決まりを持たない。** 同じ外部 WBS マスタを取り込み直してプロジェクト開始が違うときも、今の文書の値を保ち、`RS-115` で告げる（BOSS-Coordinator の決め。持ち主には BOSS-Coordinator が伝える）。
12. ⭐ **`MG-12` の理由の文を正した。** `documentSettings` のうち `delayDiagnosisSettings` は遅延診断の許す幅を持つので、「どれも見せ方」と書かない（Reviewer の L-3）。保つ結論は変えない。
13. ⭐ **合流は、表 T-224 に無い `Project` の列（例 基準日 `statusDate`）と前回予定（`BaselineTask`）を今の文書のまま保つ。** 表 T-032 はこの 2 つを決めていなかった。今のコード（`mergedProject` が `{ ...current }` から始め、`builtMerge` が今の文書の `scheduleData` を広げて `baselineTasks` の部品を持たない）の動きで、BGQA113 の問 1（今の文書を保つ）と同じ側である。基準日は今の文書の遅延診断の基準、前回予定は今の文書に重ねる相手なので、合流で変えない。`RS-113` の決まり（9）が「何が文書に入るか」を指すために、規則として書いた。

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
| 1 | `profileConflictNotChosen`（`MG-4`） | 起きる。`PF-1`〜`PF-9` のどれか 1 つが両側で違えば必ず。別々に作った文書は `PF-9` でほぼ必ず違う | 黙って閉じる | 問わずに着地し、`PF-1`〜`PF-6`・`PF-8` の違いを `RS-115` で告げる |
| 2 | `settingsConflictNotChosen`（`MG-12`） | 起きる（`GRS JSON` のとき）。`dayWidthPx` や `scrollPosition` だけの違いでも（再現で確かめた） | 黙って閉じる | 問わずに着地し、今の文書設定を保つ |
| 3 | `candidateNotDecided`（`MM-3`） | 起きない。`U-61` は `MM-3` の入口を持たず（`IMPS-906`）、`AM-8` は答えを渡せない（`IMPS-904`） | — | 起きたら `OP-20` で `RS-15` を告げる |
| 4 | `openInProgress`（`OP-8`）・`notValidated`（`OP-5`）・`unsavedEditsNotConfirmed`（`OP-4`） | 開く道は `false`・`true`・置き換えでは `true` を渡すので起きない | — | 同じ |
| 5 | `importCanceled`（`MG-6`） | 人が `IC-97` を選んだとき。画面は `replaceHeldDocument` の前に `false` を返す | 閉じる（人が選んだ） | 同じ（告げない） |
| 6 | 重ね（`IC-73`、`OP-9`） | `baselinedDocument` は断らない（再現でも着地した） | 着地する | 同じ |
| 7 | `AM-8` が合流にあたるとき | 1・2 と同じ道を通る（`takeInHandedDocument` → `openDocumentIntoHold`） | AI には「問うている」、着地せず、だれにも届かない | 1・2 と同じく着地する。AI の答えは今のまま（`pendingQuestion`）で、着地したかどうかは AI へ送らない（`OP-20`）。AI は `readDocument`・`watchChanges` で確かめる |

⇒ 画面で起きる黙った断りは 1・2・7 で、どれも同じ 1 か所（`importRefused: null`）を通る。

## 4. 案の比べ

例: 日本の文書（UTC+09:00、プロジェクト名「東京移転」、プロジェクト開始 2027-01-04）へ、米国の拠点が作った文書（UTC-08:00、プロジェクト名「Seattle Launch」、プロジェクト開始 2027-01-04、日の幅とスクロールの位置が違う）を合流させる。

| 案 | 中身 | 人の手数（例の場合） | 値を失わないか | 元に戻せるか | β の前に入る小ささ |
|:---|:---|:---|:---|:---|:---|
| **ア（推奨）** | 問わない。今の文書の値を保ち、違った基本情報の項目を `RS-115` で告げる。文書設定は保ち、告げない | 問い 0。インポート結果に 1 行「取り込んだ文書と値が違っていた プロジェクト名 は、開いている文書の値のままにしました」 | 失わない。入る文書の値は取り込んだファイルに残る。違った項目の名が出るので、使いたい人は文書情報の欄で直せる | 戻せる（合流は 1 段の「元に戻す」、`UN-6`） | 最も小さい。画面は今の答え（`keepExisting`）を渡すだけ。新しい面も問いも無い。語は 1 行 |
| イ | 項目ごとに、どちらの値を使うかを画面で問う | 問い 1 枚に、違った項目の数（例では 3〜4）と文書設定の鍵の数だけ選ぶ欄 | 失わない | 戻せる | 最も大きい。新しい面と欄が要る。⛔ `IMPS-906`（列ごとの選択を画面に作らない）と `MG-12`（項目ごとに問わない）に反する |
| ウ（今の `MG-4`・`MG-12`） | まとめて 1 度、「上書き / 既存を保持 / インポートをやめる」を問う（基本情報と文書設定で 1 度ずつ、または 1 枚に 2 つ） | 別々に作った文書なら、ほぼ毎回 1〜2 問増える（`PF-9` とスクロールの位置がほぼ必ず違う） | 「上書き」は今の文書のプロジェクト名・作成を入る文書の値で消す（「元に戻す」なら戻る） | 戻せる | 中くらい。新しい問い（3 択。`U-55` は 2 択なので使えない）と、答えの運び（`settleIncomingDocument`）と、`AM-8` が答えを待つ道が要る |

推奨の理由: 合流は今の文書へタスクを足す操作であり、文書が何であるか（プロジェクト名・開始）とどう見せるか（文書設定）は今の文書が決めるのが自然である。ウ は今の決まりどおりだが、別々に作った文書のほぼすべての合流で、答えがほぼ決まっている問いを増やす（`MG-5` が「問うと合流のたびに同じ確認が積み上がる」と退けた形）。ア は問いを増やさず、値も失わず、最も小さい。

## 5. 決めた形（案 ア。BGQA113 の問 1・問 2 = a）

本文は `spec-ch4-13.md` の 表 T-032。要点:

1. `MG-4`: 基本情報（`PF-1`〜`PF-9`）について問わない。今の文書の値を保つ。今の文書に無い項目は入る文書の値（`PF-8`・`PF-9` は `MG-15` で換算した後の値）を入れる。空の字は値を持たないとみなす。両側が値を持ち違う `PF-1`〜`PF-6`・`PF-8` を `RS-115` で、表 T-224 の行の順に告げる。`PF-7`・`PF-9` の違いは告げない。`PF-1`〜`PF-6` は字で、`PF-8` はそれぞれの文書が書いた値の日付（`MG-15` の換算の前）で比べる。取り込み直しも同じ決まりで、変わったプロジェクト開始を `RS-115` で告げる。表 T-224 に無い `Project` の列と前回予定は今の文書のまま保つ。合流で文書に入らなかった入る文書の値は、`RS-112` の数にも例にも、`RS-113` のもとにも入れない（換算した値が 1 つも入らなければ `RS-113` を出さない）。例は 4 節と同じ日本と米国の文書。
2. `MG-12`: 今の文書の `documentSettings` を保ち、入る文書の `documentSettings` を使わない。問わず、告げない。同じ id のタスクグループと注記の扱いは今のまま。
3. `MG-14`: 告げる行に `RS-115` を足した。
3b. `OP-9`: 重ねで枠へ入れなかった値（`UID` が一致しないタスクの値と、タスク以外の値）を、`RS-112` の数にも例にも、`RS-113` のもとにも入れない。文書に入るのは、`UID` が一致したタスクの、重ねて描くのに要る値（`IMPS-1455`）だけである。
4. `OP-20`（表 T-024a の新しい行）: 人が選んだ取り込み（置き換え・合流・重ね）を `GRS` が断ったとき、表 T-233 の行で（行が無ければ `RS-15` で）告げる。人がやめたとき（`IC-97`、`OP-4` で捨てないと答えたとき、面を閉じたとき）と、中身が変わらない取り込みは告げない。`AM-8` で人に問うた後、着地したかどうかを AI へ送らない（AI は `readDocument`・`watchChanges` で確かめる）。
5. 表 T-233 の `RS-115`（`NT-5`、`U-62` に並べる）と語:

| | 日本語 | 英語 |
|:---|:---|:---|
| 文 | 取り込んだ文書と値が違っていた {items} は、開いている文書の値のままにしました | GRS kept the values of the open document for {items}, which held other values in the imported document. |
| 次の一手 | 取り込んだ文書の値を使うときは、文書設定の「文書情報」で直してください。取り込んだファイルは変わりません | To use the values of the imported document, edit the values under Document Information in Document Settings. The imported file does not change. |

`{items}` は表 T-224 の項目の名（辞書の `documentInfoItems`）を、日本語は「、」、英語は「, 」でつなぐ。例 ja「プロジェクト名、プロジェクト開始」、en「Project Name, Project Start」。

6. `U-62`（表 T-103）: 文に値を差し込む理由に `RS-115` を足した。表 T-290 の `reportedCounts` の注に `RS-115` の `items` を足した。
7. `FR-074` の RATIONALE の 1 文を `MG-4` の新しい形に合わせた。
8. 付録 A.3 の `OPQ-25`: BGQA113 の答えを本文に書き、仕様の印を消した。行は「答えが出た」に書き改めて残した —— src の印（`document-file-flow.ts:845` の `Unimplemented: OPQ-25`）と台帳の `PND-423`（「OPQ-25 に移した」）がまだ行を指すので、行を除くと検査 25 と 55 が赤になる（2026-12-27 に除いて測った）。波 W1 が src の印を外し、Integrator が `PND-423` の行き先を改めた後に、行を除いて `retired.py` に `OPQ-25` の席を焼く。⭐ 波 W1（PR 226）が src の印を外したので、行を除き、席を焼いた（15 節）。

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
| W1 | 合流が着地する: ① `import-document.ts` の `conflictAnswersOrRefusalOf` は、基本情報も文書設定も断らない（`profileConflictNotChosen`・`settingsConflictNotChosen` の道を消す）。`mergedProject` は違う項目も今の文書の値を保つ（`overwrite` の枝を消す）。`mergedDocumentSettingsOf` は今の文書の `documentSettings` を返す。`MergeChoices` の `profileConflict`・`settingsConflict` と `ConflictChoice` は、使う所が無くなれば消す（`ImportRefusal` の 2 つの形も）。② `conflictingProfileRows` は `PF-1`〜`PF-6` と `PF-8` だけを数え（`PF-7`・`PF-9` は数えない）、空の字（`''`）を値を持たないとみなし（`mergedProject` の `mine ?? theirs` も空の字を持たないとみなす）、`PF-8` は、入る文書の換算の前の `startDate` の字の日付（先頭 10 字）と今の文書の `startDate` の日付で比べる。換算の前の字は、PR 219 が換算する前に `ImportRequest` へ運ぶ（名は Implementer が決め、内部の名に留める）。今の文書に無い `PF-8`・`PF-9` に入れるのは換算の後の値である。②b `RS-112` と `RS-113`: PR 219 の `convertedAsLanding` が数える値と例、`RS-113` を立てるもとの値から、文書に入らなかった入る文書の値を除く（`MG-4` と `OP-9` の文）。合流では、今の文書の値を保った基本情報（`PF-8`・`PF-9` が入るのは今の文書が値を持たないときだけ）、`Project` の他の列（`statusDate` ほか）、入る文書の `baselineTasks`、`documentSettings`、同じ id で今の文書の中身を保ったタスクグループ・注記（コメントボックス・ハイライトボックス）、内容が同じで 1 つに統合したカレンダーが入らない。重ねでは、`UID` が今の文書にあるタスクの `start`・`finish`（と `name`・`milestone`）だけが入る。タイムゾーンの差で換算した値が 1 つも入らなければ `RS-113` を立てない。例を選ぶ順（`IMPS-2110`）は変えない。③ 報告（`ImportReport`）に違った行 ID の列を足し、`SingleHtmlShell` がインポートの路で `reportedCounts` に `{ reason: 'RS-115', count: 項目の数, insertedValues: { items: 'PF-1,PF-8' } }` を載せる。`ScreenRenderer` は `items` を `documentInfoItems` の語に引き、ja は「、」、en は「, 」でつなぐ。④ `document-file-flow.ts` の `// Unimplemented: OPQ-25` を外す。⑤ `OP-20`: `outcome-notices-and-questions.ts` の `importRefused: null` をやめ、置き換え（`RD-4`）・合流と重ね（`RD-3`）の断りについて、断りの `rule` が表 T-233 に行を持てば理由の行、持たなければ `RS-15` を立てる（`noticeCountsOfImportRefusals` と同じ落とし方）。人がやめた道（`choice === null`、`mapping.kind === 'cancelImport'`、`OP-4` で捨てない）は今のまま告げない。中身が変わらない合流は断りではないので告げない（`replaceHeldDocument` が真を返す）。`AM-8` の答え（`pendingQuestion`）と取次への知らせは変えない。⑥ 試験: 9 節の S-1〜S-12 を契約の試験 1 本に。S-7 は本物の画面の試験（`tests/system`）にする | `src/use-case/import-document/import-document.ts`・`import-report.ts`、`src/framework/single-html-shell/document-file-flow.ts`・`outcome-notices-and-questions.ts`、`src/adapter/screen-renderer/` の `U-62` を描く所、試験 | PR 219 と同じ取り込み。PR 219 の後に切る | 4 時間 |

⚠️ 今の試験のうち、断りを期待するものは期待が変わる。`grep -rln "profileConflict\|settingsConflict" tests` で 9 本（木 `8ed2aee0`）: `tests/contract/t-032-import-sequence-and-one-by-one.test.ts`、`tests/contract/cr-586-a-merge-and-the-readers-follow-task-milestone.test.ts`、`tests/contract/cr-777-the-anchor-value-the-deleted-target-and-the-merge.contract.test.ts`、`tests/unit/cr-541-merge-replace-and-watchers.test.ts`、`tests/unit/uf-8-9-replace-document.test.ts`、`tests/unit/uf-51.test.ts`、`tests/unit/cr-646-grs-json-shape.test.ts`、`tests/unit/dfc-3773-two-incoming-tasks-on-one-current-task.test.ts`、`tests/unit/cr-848-a-custom-color-derives-its-other-theme-side.test.ts`。⛔ 断りを期待する試験は消さずに、`MG-4`・`MG-12` の新しい形（着地して今の値を保つ）を主張する形に改める。

## 9. 場面（Gherkin。波 W1 の試験と Verifier が照らす場面）

```gherkin
Feature: 合流は今の文書の基本情報と文書設定を保ち、人が選んだ取り込みの断りを黙らない（MG-4, MG-12, MG-14, OP-20）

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
    And GRS は、合流が着地したかどうかを AI へ送らない
    And AI は readDocument で文書を読み、タスク UID 3 が入ったことを確かめられる

  Scenario Outline: S-8 人が選んだ取り込みを GRS が断ったら、黙って閉じない
    Given 取り込みの断りが、表 T-233 に行を持たない理由で返る（試験の差し替えで起こす）
    When 人が <入れ方> を選ぶ
    Then 通知の欄に RS-15「操作を終えられませんでした」が出る

    Examples:
      | 入れ方               |
      | 置き換える（IC-71）  |
      | 合流させる（IC-72）  |
      | 重ねる（IC-73）      |

  Scenario: S-9 人がやめた取り込みは告げない
    When 人が合流を選び、差分確認で「インポートをやめる」（IC-97）を選ぶ
    Then 通知の欄にも、インポート結果にも、何も出ない

  Scenario: S-10 中身が変わらない合流は断りではない
    Given 米国の文書を 1 度合流させた後である
    When 人が同じ米国の文書をもう一度合流させ、差分確認で全件を同じものとして扱う（IC-95）を選ぶ
    Then 通知の欄に RS-15 は出ない

  Scenario: S-11 同じ外部 WBS マスタの取り込み直しでは、改訂を告げず、変わったプロジェクト開始を告げる
    Given 日本の文書は MS Project のファイル「vendor.xml」（改訂 7、プロジェクト開始 2027-01-04）を前に取り込んだ文書である
    And MS Project で保存し直した「vendor.xml」は、改訂 9、プロジェクト開始 2027-01-11 である
    And 「vendor.xml」の、改訂とプロジェクト開始のほかの基本情報の項目は、日本の文書と同じである
    When 人が「vendor.xml」を開き、合流させる（IC-72）を選ぶ
    Then 改訂は 7 のまま、プロジェクト開始は 2027-01-04 のままである
    And RS-115 の行は「プロジェクト開始」だけを挙げ、「改訂」を挙げない

  Scenario: S-12 合流で文書に入らなかった値は RS-112 に数えない
    Given 米国の文書のプロジェクト開始が 2027-01-04T00:00:00-08:00 と時差付きで書かれ、タスク UID 3 の予定開始が 2027-03-02T09:00:00-08:00 と時差付きで書かれている
    When 人が米国の文書を合流させる
    Then プロジェクト開始は日本の文書の値のままである
    And RS-112 は 1 個を数え、例はタスク UID 3 の予定開始である

  Scenario: S-13 換算した値が文書に 1 つも入らない合流では RS-113 を出さない
    Given 米国の文書（UTC-08:00）は、プロジェクト開始 2027-01-04T00:00:00 と作成 2026-12-01T10:00:00 と基準日 2027-02-01T17:00:00 を時差なしで持ち、タスクを持たない
    And 日本の文書（UTC+09:00）は、プロジェクト開始と作成を持つ
    When 人が米国の文書を合流させる
    Then プロジェクト開始・作成・基準日は日本の文書の値のままである
    And インポート結果（U-62）に RS-113 の行は並ばない

  Scenario: S-14 重ねで UID の一致するタスクが無ければ RS-113 を出さない
    Given 米国の文書（UTC-08:00）のタスクの UID は、日本の文書のどのタスクとも一致しない
    When 人が米国の文書を重ねる（IC-73）
    Then 重ねの枠は空になる
    And インポート結果（U-62）に RS-113 の行は並ばない

  Scenario: S-15 重ねで UID の一致したタスクの日時を換算したときは RS-113 を出す
    Given 米国の文書（UTC-08:00）のタスク UID 3 の予定開始は 2027-01-12T09:00:00 と時差なしで書かれ、日本の文書にもタスク UID 3 がある
    When 人が米国の文書を重ねる（IC-73）
    Then タスク UID 3 の重ねの輪郭は 2027-01-13T02:00:00 から始まる
    And インポート結果（U-62）に RS-113 の行が並び、UTC-08:00 と UTC+09:00 を告げる
```

## 10. 数の予測（2026-12-27、木 `8ed2aee0` で書いた。凍らせる）

| 何 | 予測 | 内訳 |
|:---|:---|:---|
| tables | 0 | 新しい表は無い |
| rows | +2 | 表 T-032 の `MG-16`、表 T-233 の `RS-115`。`tbl-row-id-prefixes.md` の数が `MG` 17 → 18、`RS` 99 → 100 になる |
| uids | 0 | 要求は足さない |
| figures | 0 | 図は変えない |
| 語 | +1 | `display-words.json` の `reasons` に `RS-115` の 1 項（文と次の一手、日英） |

⭐ レビューの巡（13 節）で `MG-16` を表 T-024a の `OP-20` へ移した。rows は +2 のまま（`OP-20`・`RS-115`）で、`tbl-row-id-prefixes.md` の数は `MG` 17 のまま、`OP` 20 → 21、`RS` 99 → 100 になった。`OPQ` は 24 のまま（`OPQ-25` の行は「答えが出た」に書き改めて残した。5 節の 8）。予測の rows（+2）は当たり、行の顔ぶれだけが `MG-16` から `OP-20` に変わった。

## 11. 台帳の候補（Integrator が書く。席は書かない）

- `defects.md`: 「別々に作った 2 つの文書を合流させると、基本情報（`MG-4`）か文書設定（`MG-12`）の違いで `importDocument` が断り、画面は面を閉じるだけで何も告げない（`document-file-flow.ts:845` の `Unimplemented: OPQ-25`、`outcome-notices-and-questions.ts:81` の `importRefused: null`）。`AM-8` でも同じ。CR-924 の仕様と波 W1 で直す」
- `rulings.md`: BGQA113 の問 1 = a（合流は問わずに今の文書の基本情報と文書設定を保ち、違った `PF-1`〜`PF-6`・`PF-8` を `RS-115` で告げる。覆した決まりは `MG-4` と `MG-12` の文書設定の 2 文で、どちらも最初の commit `533ee2c3` より前からの文、裁定の番号は無い）、問 2 = a（`RS-115` の日英の文）。BOSS-Coordinator の決め 4 つ（`PF-7` を告げない・取り込み直しに別の決まりを持たない・`OP-20` は断りだけに絞り 3 つの入れ方に当てる・`AM-8` の後は着地を AI へ送らない）は、BOSS-Coordinator が持ち主に伝える。
- ⛔ `pending-decisions.md`（本 PR と同じ取り込みで書く）: `PND-423` の状態の欄「移した —— OPQ-25」を `裁定済` に改める（ほかの閉じた行と同じ値。答えは BGQA113 の問 1 = a、CR-924）。本 PR は付録 A.3 の `OPQ-25` の行を除いたので、この 1 欄が無いと検査 25 が「PND-423 says it moved to OPQ-25, but no | OPQ-25 | row of docs/spec holds it」で赤になる（15 節）。
- `perf-pending.md`: 「CR-924 は `display-words.json` に `RS-115` の語を足した。検査 66 が 11 → 12 件。性能に触れない（知らせの語の 1 項）」（Reviewer の L-5）。

## 12. 検査（本枝で走らせた。要約の行は PR の本文に貼る）

初めの巡（commit `5842ad34`）:

- 前: `bash .claude/skills/spec-graph-check/check.sh` —— `FAILURES ABOVE -- red: 23 26b 37 58 66 85 97`（仕様を触る前。本 CR のせいではない赤の基準線）。
- `impact.py MG-4`・`MG-12`・`MG-14`・`OPQ-25`・`U-62`・`RS-15`（7 節）。
- 後: 同じ赤の組。赤の組は同じだが、検査 66 は 11 → 12 件（本 CR が `display-words.json` に触れた。11 節の `perf-pending.md` の候補）、検査 97 の below-unbuilt は 406 → 407（新しい行に実装と試験がまだ無い。波 W1 で戻る）になった（Reviewer の L-5）。途中で検査 46 が 2 件の文の終わりで赤になり、文を割って直した。

レビューと答えの巡、`RS-113` の巡（13 節。PR 200 の頭 `b8811815` を合流した木）:

- `impact.py OP-9` —— 届く先は `FR-015`・`FR-031`・`FR-087`・`FR-100`・`FR-344` ほか。
- 後: `bash .claude/skills/spec-graph-check/check.sh` —— `FAILURES ABOVE -- red: 23 26b 37 58 66 85 97`（土台と同じ組。検査 97 は `below-unbuilt: 407 > 391 held`）。
- `check-line-breaks.py` —— `OK       2 sentence end(s) carry no break (0 of them inside a quotation a test reads), which is the baseline`。
- `induced.py MG-4 MG-12 MG-14 OP-9 OP-20 RS-115 RS-15 U-62 FR-056 FR-074 FR-015 T-224 OPQ-25` —— 種 13 / 13、種の間の辺 30、循環 2（大きさ 2: `FR-015` `OP-9`、大きさ 7: `FR-056` `FR-074` `MG-12` `MG-14` `MG-4` `RS-115` `U-62`）。どちらの循環も、本 PR の 1 回の編集で書いた（規則 02 の 1 の 3）。
- `npm run gen:check` —— 終了 0、`FAIL` 0 行。⚠️ `npm run gen` は `gen:components` と `gen:relations` の中の図の描き手（`drawio-uml` の `draw.py`）がクラウドに無いので止まる。本 PR は `components.json` に触れていないので図は動かない。残りの段は 1 つずつ走らせた。
- `npx vitest run`（全体、`RS-113` の文を足す前の木）—— `Test Files  13 failed | 848 passed (861)`、`Tests  48 failed | 65342 passed | 53 expected fail | 24 skipped | 10 todo (65477)`。落ちた 13 ファイル 48 件は、土台の PR 200 の頭 `8ed2aee0` でも同じ 13 ファイル 48 件が落ちる（同じファイルを `8ed2aee0` の worktree で走らせて確かめた）。本 PR で落ち始めた試験は 0。
- `RS-113` の文を足した後、`OP-9`・`MG-4`・`RS-115` の文を読む試験 8 本: `npx vitest run`（`t-233`・`cr-712`・`w3-t4-a-merge`・`cr-588` 2 本・`dfc-784`・`cr-619`・`uf-47-48`）—— `Test Files  8 passed (8)`、`Tests  262 passed (262)`。`tests/system` と `tests/use-case` の 3 本は `vitest.config.ts` の対象の外なので走らない。
- `npm run typecheck` —— `error TS` 92 件。土台 `8ed2aee0` でも 92 件。`npm run build` —— 通った。後の巡は `.ts` に触れていない。
- 当てる直前の ID の確かめ（2026-12-27 00:08 UTC）:

```bash
git fetch origin '+refs/heads/*:refs/remotes/origin/*'
for r in $(git for-each-ref --format='%(refname)' refs/remotes/origin); do
  git grep -l -E "RS-115|CR-924|MG-16[^0-9]|MG-16\`|BGQA113" $r -- docs change-request src tests
done   # 219 本で 0 件
gh api "repos/GoodRelax/gr-scheduler/pulls?state=open&per_page=100" --jq '.[].body' | grep -c -E "RS-115|CR-924|MG-16|BGQA113"   # 0
```

## 13. レビューと持ち主の答えを当てた巡（2026-12-27）

| 所見・答え | 当てた所 |
|:---|:---|
| BGQA113 の問 1 = a・問 2 = a（持ち主、2026-12-27） | `（仮: OPQ-25）` の印を外し、`MG-4`・`MG-12`・`RS-115` の文に「BGQA113 の問 1」を書いた。付録 A.3 の `OPQ-25` は「答えが出た」に書き改めた（5 節の 8）。GQA は閉じた |
| H-1 改訂（`PF-7`）は取り込み直しのたびに違う | `PF-7` を `RS-115` に挙げない（③ の 2）。取り込み直しも同じ決まり（③ の 11、場面 S-11） |
| M-1 `MG-16` の条件が曖昧で波 W1 ⑤ と合わない | `MG-16` を除き、表 T-024a の `OP-20`「人が選んだ取り込みを `GRS` が断ったとき」に移した。置き換え・合流・重ねに当てる（③ の 6、波 W1 ⑤）。`MG-16` の席は `retired.py` に焼いた |
| M-2 AI の `importDocument` は着地しなかったことを知る道を持たない | 新しい外の名は足さず、`OP-20` に「`AM-8` で人に問うた後、着地の結果を AI へ送らない。AI は `readDocument`・`watchChanges` で確かめる」と書いた（③ の 8）。`AM-8` の AI 向けの説明の直し案は BOSS-Coordinator に示した（本 PR では変えない） |
| M-3 `RS-112` に合流が捨てる値が入る | `MG-4` に「文書に入らなかった値は `RS-112` に数えない」を書いた（`IMPS-2110` は PR 200 の持ち場なので触れない）。⭐ 後に Implementer の PR 226 の問いから、`RS-113` にも同じ決まりを当て、重ねの側を `OP-9` に書き、合流が保つ `Project` の他の列と前回予定を `MG-4` に書いた（③ の 9・13、場面 S-13〜S-15） |
| M-4 `MG-12` の 2 文の出自が事実と違う | ② と 11 節を「最初の commit `533ee2c3` より前からの文、裁定の番号は無い」に正した |
| M-5 `RS-115` の英語の which | 持ち主が問 2 で今の英語を選んだので変えない |
| L-1・L-2 | `MG-4` に「今の文書に無い `PF-8`・`PF-9` には換算した後の値を入れる」「空の字は値を持たない」を書いた（③ の 10） |
| L-3 | `MG-12` の理由の文から「どれも見せ方」を外し、`delayDiagnosisSettings` を別に書いた（③ の 12） |
| L-4 GQA の問 1 の表の b 行 | GQA は答えが出て閉じたので当てない |
| L-5 12 節の「同じ組」 | 12 節に検査 66 と 97 の数の動きを書き、11 節に `perf-pending.md` の候補を足した |

⭐ Implementer の「文書に入る値」の読みは、本表の行と今のコードに合っていた（合流: `PF-8`・`PF-9` は今の文書が値を持たないときだけ入る、`statusDate` と `baselineTasks` は入らない、同じ id のコメントボックスとハイライトボックスは入らない。重ね: `UID` が今の文書にあるタスクの `start`・`finish` だけが入る）。読みに無かった 1 つ —— 内容が同じで 1 つに統合したカレンダー（`MG-5`）も入らない —— を `MG-4` の列に足した。`statusDate` と `baselineTasks` を保つ決まりは表 T-032 に無かったので、`MG-4` に書いた（③ の 13）。


## 14. レビューの 2 回目を当てた巡（2026-12-27、`/mnt/project-files/b-pr225-review/pr225-round2-reviewer-findings.md`）

| 所見 | 当てた所 |
|:---|:---|
| M-1 「文書に入った値だけを数える」が PR 200 の `IMPS-764`・`MG-15`・`IMPS-2110` の文と食い違う | 本 PR では直さない（PR 200 の持ち場）。BOSS-Coordinator が PR 200 の Designer に、3 つの行へ `MG-4`・`OP-9` を指す 1 句を足すよう頼む |
| M-2 場面 S-13〜S-15 が `RS-113` を通知の欄で確かめる | 3 つの場面を「インポート結果（`U-62`）に `RS-113` の行が並ばない / 並ぶ」に直した（`RS-113` は表 T-233 で `U-62` に並べる） |
| L-1 `MG-4` の「文書に入らない値」の列が閉じていて足りない | 列を「例」として開き、指す先のタスクグループかタスクが文書に入らないので捨てた注記と割当を足した |
| L-2 場面 S-11 は「vendor.xml」のほかの基本情報を書いていない | Given に「改訂とプロジェクト開始のほかの基本情報の項目は、日本の文書と同じ」を足した |
| L-3 `MG-4` の題が中身に合わない | 題を「合流で、基本情報が違い、今の文書が値を保つ」に改めた |

## 15. 付録 A.3 の `OPQ-25` の行を除いた巡（2026-12-27）

波 W1（PR 226、頭 `d72691c6`）が `document-file-flow.ts` の `// Unimplemented: OPQ-25` を外したので、PR 226 の木では検査 25 が「OPQ-25 has a row (docs/spec/A-appendix.md) but no mark names it」で赤になった（5 節の 8 の予告どおり）。本 PR は付録 A.3 の `OPQ-25` の行を除き、`retired.py` に `OPQ-25` の席を焼き、`tbl-row-id-prefixes.md`（`OPQ` 24 → 23）と `source-relations.json` を作り直した。

- 残る条件は台帳の 1 欄である: `PND-423` の状態の欄を `裁定済` に改める（11 節。Integrator が同じ取り込みで書く）。
- 確かめ: PR 226 の頭（本枝の `651c550a` を含む）に本巡の直しを重ね、`PND-423` の欄を `裁定済` に替えた木（commit しない作業の木）で、`check-pending-decisions.py` が `OK       23 open question(s) (OPQ) in docs/spec, and every OPQ mark matches its row` を返した。`PND-423` の欄を替えないと、同じ命令が `PROBLEM  PND-423 says it moved to OPQ-25, but no | OPQ-25 | row of docs/spec holds it` を返す。

## 16. 波 W1 が外へ出す名を表 T-064 に足した巡（2026-12-27）

PR 226（頭 `d72691c6`）の木で、検査 26b が、表 T-064 に無い名がコンポーネントの外へ出ると 3 件告げた。3 つとも `src` の中の境をまたぐ名で、画面の語・`GRS JSON`・`Agent API` には出ない。名の形は表の隣の行と同じ（関数は名詞句、型は大文字で始まる）なので、本 PR の表 T-064 に足した。

| 行 | 名 | 何か | 読む所 |
|:---|:---|:---|:---|
| `PI-10` `ImportDocument` | `annotationIdsDroppedByMerge` | 合流で、指す先が文書に入らないので捨てる注記の id の集合（`MG-4`） | `SingleHtmlShell` が `RS-112`・`RS-113` から除く |
| `PI-10` `ImportDocument` | `calendarContentKey` | カレンダーの `uid` を除いた中身の字（`MG-5` の比べ方） | 同じ |
| `PI-37` `ScreenRenderer` | `InsertedValues` | `reportedCounts` の `insertedValues` の型（`RS-112` の値か `RS-115` の項目の列） | `SingleHtmlShell` のインポートの路 |

確かめ: PR 226 の頭に本巡までの直しを重ね、台帳の `PND-423` の欄を替えた作業の木で、検査 26b の「crosses out of its folder」は 0 件になった。同じ木で検査 27 が `docs/review/public-entry-index.md` の作り直しを求めた。`src` と表の両方から作る索引なので、PR 225 と 226 を合わせた木で作り直す（Integrator の取り込み。本枝だけの木では差が無い）。

