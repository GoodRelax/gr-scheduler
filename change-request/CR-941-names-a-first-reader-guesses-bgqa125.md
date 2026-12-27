# CR-941 —— 初見の AI が当てられる名にする（BGQA125 の問 1〜5 の答え）

> 状態: ⭐ **対応表と当てる道具と当てる順を書き、文の直し（問 4・問 5・K2 の定義）を仕様に当てた。** 名の置き換え（問 1・問 2）は Implementer が 1 本のコードの PR で道具で当てる。仕様の名とコードの名は、その PR の中で一緒に替わる（`CR-939` と同じ形。理由は 0 節の ③-1）。  
> —— 2026-12-27、Projects の Designer のスレッド「用語 364 語を初見の AI に当てさせる」（BOSS-Coordinator の頼み）。  
> 枝: `claude/project-thread-y4pk3o`。土台: PR 283 の頭 `8293ec40`（`CR-934`・`CR-935`・`CR-936`・`CR-939` を含む）。  
> 当てる答え: GQA BGQA125（`docs/development-records/owner-qa/goodrelax-qa-b125-words-guessed-by-new-ai.md`。5 問とも a）。裁定の ID は、統合役の知らせで、問 1 = `JDG-4918`、問 2 = `JDG-4919`、問 3 = `JDG-4920`、問 4 = `JDG-4921`、問 5 = `JDG-4922`（rulings.md は 7 回目の束で develop に入る。入ったら突き合わせる。8 節）。  
> オーナーの添え書き（BGQA125 の最後の回答欄）: 「上記は、GRS JSONのスキーマや、APIの語を変える部分はないと思っているが、　もしあれば、再度問え。」 —— 確かめた結果は **0**（9 節）。再度問うことは無い。  
> 新しい ID: `CR-941` だけ。2026-12-27 17:01 UTC に、`search/issues` の `repo:GoodRelax/gr-scheduler "CR-941" is:pull-request` と `is:issue` が 0 件、`origin/develop` と本枝の木（`git grep -l CR-941`）が 0 件、リモートの `claude/*` の枝の木にも 0 件だった。  
> 動きは変えない。識別子・ファイル名・中の文字の値と、文の直し 4 種類（問 4・問 5・K2、`JDG-4897` の確かめの `readDrawnTasks` の説明。6 節）だけを替える。  
> 残る問い: 0。決めずに進めたことが 7 つある（0 節の ③）。どれも中の名か、答えの字のとおりの文の直しで、外に出る名は増やさない。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-007` —— 1 つの物を 1 つの名で呼ぶ。名だけを渡された初見の AI（Sonnet、2 回ずつ）が中身を当てられなかった中の名 39 語を、当てられた名に替える（問 1 の 27 語、問 2 の 12 語）。たとえば `serial` は「日の通し番号か、並べるための番号」（自信が低い）と読まれ、`daySerialOf` は「日付を、起点からの日数の整数にする」（自信が高い）と読まれた。
- `GL-007` —— 用語集の `schedule` の日本語の名は「スケジュール」で、仕様の文は同じ物を「日程」とも書いていた（問 4）。ひとりで schedule を指す語を「スケジュール」の 1 つにする。

### ② レビュー観点のどの条項を当て、何が出たか

| 観点 | 当てた所 | 出たこと |
| --- | --- | --- |
| R4 命名 | 対応表の 91 行の新しい名と、今の `src/`・`tests/`・`docs/spec/`・`tools/` の名 | 道具の検査 1〜4 で、新しい名が今ある名とぶつかる所を全部数えた（3 節）。本当にぶつかったのは 2 つ: `appHeaderMaxHeightPx`（同じ値をすでに運んでいる欄の名。同じ物なので `same thing as` にした）と、`fr-043-dummy-drawn.test.ts` の中の型 `TaskVisual`（試験が自分で持つ α の形の写し。`TaskStyle` を import しているので、替えると型が 2 つになる。範囲から外した） |
| 外に出る名（プロジェクトの決め） | GRS JSON のスキーマ・コマンドのスキーマ・Agent API の名の原稿・MCP の説明・画像から GRS JSON への指示・α の変換器・保存する値・アイコン・書き出すファイル名 | 名替えを当てた後の試しの木で、これらの原稿と生成物の名替えによる差は 0 行（9 節）。本 PR が文を直したのは、MCP と Agent API の `readDrawnTasks` の説明 1 文と `AV-8` の注（6.4 節。名は変えない）、画面の `IV-6` の文 1 つ（6.2 節）だけである。`display-words.json` の `settings` の英語の札は、名と同じ字なので名と一緒に替わる（画面には出ない。9 節） |
| R2 の OKPN（1 つの名前に 1 種類の値） | 本 CR が替えるデータの要素: 設定の行の名（`settings.json` の `S-` 行のうち 12 行、`glossary-tables.json` の `K-` 行）、画面の値の名（`propertyPanelWidth`）、状態機械の名と状態の名（`state-machines.json` の 2 つの機械）、公開エントリの名（`published-entries.json`）、パネルの持ち主の値 `taskVisual`／`TaskVisual` | 名だけが替わり、取る値は同じ。`TaskVisual` → `TaskStyle` は、パネルの持ち主の値と GRS JSON の型の名を 1 つにする（どちらも `task.grs.style` を指す） |
| R2 の OMPV（1 つの値に 1 つの意味） | 同じ要素 | 反する値は出なかった。`appHeaderMaxHeightPx` は、設定の値とそれを運ぶ欄とで同じ 1 つの値（App Header の高さの上限、px）である |
| 古い名の使い回し（`JDG-4817`） | 新しい名 91 と、用語集の `renames[].from` | 新しい名のどれも、ほかの用語の前の名ではない（`apply_glossary_renames.py --check` の前と後で、残りの数が変わらない。9 節）。`dumbbell` は `taskShapeDumbbell` の名なので、`endpointSpan` の行は作らなかった（③-4） |

### ③ 問わずに決めたこと（推奨と根拠）

1. **本 PR は名を替えない。替えるのは文の直しだけ。** 仕様の名（表 T-064 の公開エントリ、表 T-104 の `K-` 行、`S-` 行、状態機械）とコードの名を別の PR で替えると、間の develop で検査 26b（表 T-064 と出す名）ほかが赤になる。`CR-939` と同じく、Implementer が 1 本の PR で道具で一緒に当てる。文の直し（問 4 の 24 か所、問 5 の 1 文、K2 の定義）は名に触れないので、本 PR で当てた。
2. **派生の名も一緒に替える。** 古い名を一部に持つ名のうち、同じ物を指す名は替えた（例: `horizontalWholeOf` → `horizontalScrollExtentOf`、`reasonOfPlanRefusal` → `reasonOfChangeRefusal`、`collectWriteMoment` → `collectWriteReadiness`、生成器が状態機械の名から作る `currentOpenSurfaceState` → `currentDialogDisplayState`）。別の物を指す名は残した（2 節）。
3. **`serial` は、`calendar-day.ts` の関数だけを替える。** 「日の通し番号」の語（`dayFromSerial`・`firstSerial`・`serialOf` ほか 32 の名、注の文、Playwright の `mode: 'serial'`）は残す。オーナーが名指したのは関数だけで、通し番号そのものの名は「serial」のままで読める（問 1 の K13）。行の `keep` の正規表現が、関数を呼ぶ・import する・export する・引用する行のほかを全部残す。
4. **`shapeHeightOfEndpointSpan` だけを替え、`endpointSpan` は残す。** `shapeHeightOfEndpointSpan` は用語集と表 T-104 の `K-16` にだけある名で、`shapeHeightOfDumbbell` にする。`endpointSpan` は、試験の写しと `tools/generate_startup_template.py` と α の変換器が持つ α の形の値で、`dumbbell` は GRS JSON の今の値（用語集 `taskShapeDumbbell`）である。替えると α の値が消え、試験の写しが α と β を区別できなくなる。
5. **用語集の `taskVisual` の項は `taskStyleType` に畳む。** 項の定義は「コードはまだ TaskStyle の前の名前を使っている」で、名替えの後はコードが `TaskStyle` を使う。項を消し、`taskStyleType` の `renames[]` に `TaskVisual` を前の名として残す（道具が行う）。鍵を `taskStyle` に替えると、別の項 `taskStyle`（`grs.style` の欄）とぶつかる。
6. **ファイル名の古い語も替える。** `tests/unit/uf-48-write-moment.test.ts` → `uf-48-write-readiness.test.ts`、`tests/fixtures/field-edit-notices.ts` → `field-edit-phase-changes.ts`、状態機械の図 2 つ（1.1 節）。`CR-939` が試験のファイル名 `uf-233-delay-diagnostics-hold` を替えたのと同じ扱いにした。
7. **同じ綴りで別の物を指す名は、名指された方だけを替える。** 確かめの席の指摘で、`WriteMoment` が 2 つの物（今書いてよいか／保存したファイルを書く時点）の名であることが分かった。91 行の旧名のそれぞれについて、`src`・`tests` の宣言（`interface`・`type`・`function`・`const`）を数え、宣言が 2 つ以上のファイルにある名を読み直した。別の物だったのは `WriteMoment`（`document-codec`）と `weekDayOf`（`mspdi-calendars.ts`）の 2 つで、どちらも外した（2 節）。ほかの重なり（`TableVisibility` の試験の写し `cr-723-stage.ts`、`weekDayOf` の試験の写し `cr-710-w1-stage.ts`、`LABEL_COEF`・`FONT_SIZE_STEP_SIZES`・`EXPORT_CANVAS` の試験ごとの定数）は同じ物の写しで、一緒に替える。

---

## 1. 何を替えるか

対応表: `docs/review/cr-941-rename-map.tsv`（91 行）。残す名: `docs/review/cr-941-related.tsv`（37 行）。動かすファイル: `docs/review/cr-941-file-moves.tsv`（5 行）。道具: `tools/rename/cr941_rename.py`（`cr939_rename.py` と同じく `cr933_rename.py` の形をそのまま使う。変えたのは、表、`--group`、検査 4 の相手、用語集の前の名の行を替えないこと、`--apply` が先にファイルを動かし後で用語集の改名の記録を書くこと）。

| 組 | 問 | 裁定 | 行 | 当てた数（試しの木） | 主な名 |
| --- | --- | --- | ---: | ---: | --- |
| `Q1` | 1 | `JDG-4918` | 59 | 1,036 か所 | `resumeScaleInvalid` → `resumeScaleUndecided`、`TaskVisual` → `TaskStyle`、`openSurfaceStateMachine` → `dialogDisplayStateMachine`、`HorizontalWhole` → `HorizontalScrollExtent`、`propertyPanelWidth` → `propertiesPanelWidthPx`、`truncateUnits` → `truncateWidthInHalfWidthChars`、`viewRegionOf` → `viewTimeZoneInEffectOf`、`PlanRefusal` → `ChangeRefusal`、`baseTimeZoneDraftStateMachine` → `scheduleDataTimeZoneDraftStateMachine`、`serial` → `daySerialOf`、`labelCoef` → `halfWidthCharWidthOfFont`、`groupDepthLimit` → `drawnTaskGroupDepthLimit` ほか |
| `Q2` | 2 | `JDG-4919` | 32 | 433 か所 | `InstantOnSide` → `ReadInstantOnSide`、`customSideOf` → `customColorForThemeOf`、`isStandardTimeZoneKey` → `isNonDaylightTimeZoneKey`、`parentTaskResolutionsOf` → `statedOrDerivedParentsOf`、`weekDayOf` → `weekDayEntryOf`、`TableVisibility` → `TableRowVisibility`、`WriteMoment` → `WriteReadiness`、`FieldEditNotice` → `FieldEditPhaseChange`、`WindowShown` → `WindowSizeMode`、`isWindowStandingIn` → `isToolWindowOpenIn`、`carryMaxDepth` → `keptUnknownElementMaxDepth`、`taskGroupAnchorIn` → `taskGroupAtHeightIn` |

試しの木の合計は 1,469 か所・314 ファイル（`--apply` の `Total:` の行。本 PR の文の直しを当てた後の木）。用語集では、道具が `renames[]` の記録を 64 件足し、`taskVisual` の項を畳み（記録 2 件）、`armModeStateMachineNotArmed` の札を `notArmed` にした（K17、記録 2 件）。

### 1.1 動かすファイル（道具の `--apply` が `git mv` を先に打つ）

| 組 | 今 | 後 | 注 |
| --- | --- | --- | --- |
| `Q1` | `docs/spec/_assets/fig-sm-openSurfaceStateMachine.svg` | `docs/spec/_assets/fig-sm-dialogDisplayStateMachine.svg` | 図の描き直しは draw.io のある PC（統合役。8 節） |
| `Q1` | `docs/spec/_assets/fig-sm-baseTimeZoneDraftStateMachine.svg` | `docs/spec/_assets/fig-sm-scheduleDataTimeZoneDraftStateMachine.svg` | 同じ |
| `Q2` | `tests/unit/uf-48-write-moment.test.ts` | `tests/unit/uf-48-write-readiness.test.ts` | — |
| `Q2` | `tests/fixtures/field-edit-notices.ts` | `tests/fixtures/field-edit-phase-changes.ts` | `CR-938` の前の木 |
| `Q2` | `tests/fixtures/field-edit-notifications.ts` | `tests/fixtures/field-edit-phase-changes.ts` | `CR-938` が先に動かした木（5 節）。2 行のうち、木にある方だけが動く |

### 1.2 行ごとの注で、検査 1 を外した行

| 旧 | 新 | すでにある所 | 同じ物と言える理由 |
| --- | --- | --- | --- |
| `appHeaderMaxHeight` | `appHeaderMaxHeightPx` | `src` 5 本・試験 1 本 | `app-header-items.ts:238` の `appHeaderMaxHeightPx: SETTINGS_CONSTANTS.appHeaderMaxHeight` が示すとおり、欄 `appHeaderMaxHeightPx` は設定 `appHeaderMaxHeight` の値そのものを運ぶ |
| `TaskVisual` | `TaskStyle` | `properties-panel.ts` ほか | パネルの持ち主の値 `TaskVisual` は、`TASK_VISUAL_SHAPE: ShapedEntity = 'TaskStyle'`（`properties-panel.ts:413`）が示すとおり、GRS JSON の型 `TaskStyle`（`task.grs.style`）を指す |
| `taskVisual` | `taskStyle` | `src` と試験 | 同じ持ち主の小文字の値（`heldBy: 'taskVisual'`、`holder: 'taskVisual'`） |

---

## 2. 替えない名（`docs/review/cr-941-related.tsv` と `scope`・`keep` の欄）

| 何 | 数 | 理由 |
| --- | ---: | --- |
| 「日の通し番号」の語を持つ名（`dayFromSerial`・`firstSerial`・`serialOf`・`serialOfDay` ほか） | 32 | 0 節の ③-3 |
| `instantOnSide`・`instantOnSideAt`・`instantOnSideReader` と用語集の鍵 `instantOnSideType` | 4 | オーナーが替えたのは型 `InstantOnSide` だけ（問 2 の 2 行目: 関数 `instantOnSide` は名を残す）。用語集の鍵は残し、札 `InstantOnSide` だけが `ReadInstantOnSide` になる |
| `taskVisuals`（α の GRS JSON の鍵） | 1 | α の変換器・見本の生成器・AI が古い鍵を求めると断られる試験（`cr-919`）が読む、α の形の外の名 |
| `zoneClockOf`・`dataWallOfViewWall` | — | 問 1 の答え（名を残す）。`zoneClockOf` は日本語の定義だけ直した（6 節） |
| `GRS Relay`・`startSideOf` | — | 問 2 の答え（名を残し、文と注で補う。7 節） |
| `StandardTimeZoneKey`・`ParentTaskResolution` | — | 問 2 の表のとおり、型は名を残す |
| `OpenSurface`・`openSurfaceNameIn`・`openSurfaceOf` ほか | — | 「開いている面」（モーダル）の名で、状態機械 `openSurfaceStateMachine` ではない |
| `endpointSpan`・`endpointSpanIcon` | — | 0 節の ③-4。`endpointSpanIcon` はアイコンの項の鍵（札はすでに「Dumbbell／ダンベル」） |
| `DocumentCodec` の型 `WriteMoment`（`saved-file-encoding.ts:25`・`:40`、再輸出 `document-codec.ts:28`）と、その公開エントリ（`published-entries.json` の `DocumentCodec` の `WriteMoment`） | 3 か所と 1 行 | 保存したファイルを書く時点の値（刻印・書いた時刻・書く版）で、問 2 が名指した「今書いてよいか」（`document-change-plan.ts:37`）とは別の物。行の `scope` で `src/adapter/document-codec/` を外した。公開エントリの名の行は `ApplyDocumentChange` の行と字が同じなので、道具の `CONTEXT_KEEPS` が、下の注に `exportedText` を持つ 1 行だけを当てる間よけておく |
| `mspdi-calendars.ts` の `weekDayOf` | 2 | MSPDI の `WeekDay` の要素を読む、ファイルの中だけの関数。問 2 が名指した、暦の曜日の行を作る `working-calendar.ts` の関数（と試験の写し `cr-710-w1-stage.ts`）とは別の物。`scope` で外した |
| `SearchWindowShown`（`CR-938` が作る名） | — | 検索ウィンドウが出ているかの真偽で、ウィンドウの大きさの形 `WindowShown` とは別の物 |
| `fr-043-dummy-drawn.test.ts` の中の `TaskVisual`・`taskVisual` | — | 試験が自分で持つ α の形の写し（1 節の ②） |
| `press-b5-agent-api-in-page.test.ts` の `defs.TaskVisual`、`w3-t2-screen-clauses.test.ts` の `MAPPING TaskVisual` | 2 行 | α の名が GRS JSON のスキーマに無いことを確かめる行と、α の対応表を指す注（`keep`） |
| 用語集の `renames[].from`（`endpointSpan`・`editTaskVisual`・`taskVisualCountNotOne` ほか） | — | 前の名の記録。道具は `"from": "` の行を、どの行の対応でも替えない |
| `.claude/` の行・`tools/name-head-pairs-baseline.tsv` | `scope` で外した | 検査の基準線と、済んだ記録の注。基準線の行は 8 節（統合役） |
| α の文書の鍵（`tools/grs-json-converter/`・`tests/fixtures/alpha/`・`tests/unit/grs-json-converter/`・`docs/grs-json-converter/`） | `scope` で外した | α の GRS JSON の鍵。変換器が読む外の名 |
| `tools/generate_startup_template.py` の `TaskVisual` | `scope` で外した | α の形で見本を組み、変換器に渡す生成器 |
| 済んだ CR の題・履歴（`change-request/`・`docs/development-records/`・`studies/`） | 道具が読まない | 記録の名 |

---

## 3. 衝突の確かめ（本 CR の Designer が走らせた）

```
PYTHONIOENCODING=utf-8 python tools/rename/cr941_rename.py --check
  Rows: 91. Problems: 0
  Against docs/review/cr-933-rename-map.tsv: problems 0
  Against docs/review/cr-939-rename-map.tsv: problems 0
  Against docs/review/cr-938-rename-map.tsv: not in this tree
  （CR-938 の表 docs/review/cr-938-rename-map.tsv を枝 claude/project-thread-sy2g7k の頭 a19d707b から
    この木に置いて打っても problems 0。置いた写しは消した）
PYTHONIOENCODING=utf-8 python tools/rename/cr941_rename.py --survey
  Undecided: 0
```

- 検査 4 の相手は `CR-930`・`CR-933`・`CR-939` の表（どれも先に当たった）と、木にあれば `CR-938` の表。重なりは 0（`CR-938` と同じ旧名を持つ 6 行は、注に `CR-938` を書いて外した。5 節）。
- 新しい名 91 のうち、今の木にすでにある綴りは `appHeaderMaxHeightPx`・`TaskStyle`・`taskStyle` の 3 つで、3 つとも 1.2 の表の「同じ物」の行である（`git grep -c -w <新しい名> -- src tests docs/spec tools` で数えた）。
- 生成器が作る名: 状態機械の名を替えると、`npm run machines:types` が `currentOpenSurfaceState`・`OpenSurfaceState`・`currentBaseTimeZoneDraftState`・`BaseTimeZoneDraftState` を新しい名で刷り直す。最初の試しで、手で書いたコードの 21 か所がこの 4 つを読んで型検査が落ちた（`TS2339` ほか）。4 つと `openSurfaceSurfaceName`・`baseTimeZoneDraft`（同じ下書きの欄の持ち主）・`baseTimeZoneDraftEventOf` を表に足し、2 回目の試しで型検査は通った。

---

## 4. 当て方（Implementer、Opus 5.5 high。命名に触る）

順は 5 節。どの組も、当てる前の木で `--check` と `--survey` を打ち直す（先に入った PR の名を道具が読み直す）。

1. `PYTHONIOENCODING=utf-8 python tools/rename/cr941_rename.py --check` と `--survey` が 0 であること。
2. `PYTHONIOENCODING=utf-8 python tools/rename/cr941_rename.py --apply`（1 本の PR で `Q1` と `Q2` を一緒に当てる。分けるなら `--group Q1` の後に `--group Q2`）。道具が 1.1 のファイルを `git mv` し、名を替え、用語集の `renames[]` を書く。
3. `npm run gen`。クラウドでは `machines`（図 3 枚の描き直し）・`gen:components`・`gen:relations` が draw.io の道具が無くて止まる。そのときは残りの生成を 1 つずつ打つ（試しでは 3 つのほかは全部通った）。`dist/` は統合役の仕事なので、`npm run build` が書いた `dist/` の差は commit しない。
4. 手で直す 1 か所（任意。動きは変わらない）: `src/adapter/svg-renderer/schedule-grid.ts:19` は `daySerialOf as serialOf` になる。別名を外して同じファイルの `serialOf` を `daySerialOf` にしてよい。
5. `startSideOf` に注を 1 行足す（問 2 の答え。7 節の文）。
6. `npm run typecheck`・`npm run build`・`npx vitest run`、`npm run gen:check`、`bash .claude/skills/spec-graph-check/check.sh`。

---

## 5. 当てる順と、ほかの仕事とのぶつかり

- **`CR-938`（面の名を画面の名に、枝 `claude/project-thread-sy2g7k`）と同じファイルを多く通る。** 今の木で、両方の表の旧名を持つ手書きのファイルは 233 本（`CR-938` 772 本、本 CR 373 本。`base.scan()` で数えた）。2 つのコードの PR を同じ土台から並べて作ると、ほとんどのファイルでぶつかる。**どちらかを develop に入れてから、もう一方の道具をその後の木で当て直す。**
- **`FieldEditNotice` の仲間は両方が替える。** `CR-938`（BGQA123 の問 4）は `FieldEditNotice` → `FieldEditNotification` ほか 5 つ、本 CR（BGQA125 の問 2、後の答え）は `FieldEditPhaseChange` にする。本 CR の表は、`CR-938` の前の名と後の名の両方の行を持つ（6 行ずつ。ファイルの動きも 2 行）。だから順はどちらでもよく、どちらの順でも `FieldEditPhaseChange` で終わる:
  - `CR-938` が先: `CR-938` が `FieldEditNotification` にし、本 CR がそれを `FieldEditPhaseChange` にする。用語集の記録は 2 段（`FieldEditNotice` → `FieldEditNotification` → `FieldEditPhaseChange`）になる。
  - 本 CR が先: 本 CR が `FieldEditPhaseChange` にし、`CR-938` の 6 行は当たる物が無い。
  - 推奨は **`CR-938` が先**（先に裁定された BGQA123 を先に当て、本 CR の後の名で上書きする方が、記録が答えの順に並ぶ）。
- `CR-936`・`CR-939` は土台（`8293ec40`）に入っている。重なりは 0（3 節の検査 4）。

---

## 6. 本 PR で当てた文の直し（問 4・問 5・K2）

### 6.1 問 4: ひとりで schedule を指す「日程」を「スケジュール」に（`JDG-4921`）

答えの a のとおり、画面の名の中の「日程」（「チェックで日程抽出」「全体日程シフト」「日程の画像をデータ化するプロンプト」）は残し、ひとりで schedule を指す「日程」と「日程管理」を替えた。数は土台の木で数え直した（GQA の数 24 は `b2fefa1e` の木で、土台では 23。用語集の定義の 1 か所を足して 24）。

| ファイル | 今 | 後 | 数 |
| --- | --- | --- | ---: |
| `docs/spec/spec-ch1-3.md` | 日程管理（ソフト） | スケジュール管理（ソフト） | 9 |
| `docs/spec/spec-ch1-3.md` | 全体日程（`PLM-4`、`GL-002` の見出しと本文） | スケジュールの全体 | 3 |
| `docs/spec/spec-ch1-3.md` | 日程要素（`Task` の行） | スケジュールの要素 | 1 |
| `docs/spec/spec-ch4-06.md` | 詳細日程を開いて | 詳しいスケジュールを開いて | 1 |
| `docs/spec/spec-ch4-11.md` | 日程そのものの値 | スケジュールそのものの値 | 1 |
| `docs/spec/spec-ch4-12.md` | 日程側のタスクグループ、（全体日程を 1 画面で見られる） | スケジュール側の…、（スケジュールの全体を…） | 2 |
| `docs/spec/spec-ch4-13.md` | MSPDI の日程に効く値（`IMPS-2108` の題）ほか | スケジュールに効く値・スケジュールを使う・スケジュールが変わらない | 6 |
| `docs/spec/_source/glossary.json` | `onePage` の定義「全体日程を 1 画面に収める」 | 「スケジュールの全体を 1 画面に収める」 | 1 |

- 残した「日程」: `spec-ch4-15.md:371` の例「新製品の日程 v2」（ファイル名の例の字。語ではない）、用語集の「日程表」2 か所（複合語）。
- 範囲の外で見つけた「日程管理」: `README-ja.md:5`・`docs/about/index.html:488`・`:544`（外に出る文）、用語集の `X-1` の注「日本の日程管理で定着した語」。どれも仕様の `docs/spec/*.md` ではないので替えていない。替えるなら外に出る文の確かめが要る（8 節の候補）。
- 数えた命令: `python3` で `docs/spec/*.md` の各行の「日程」を数え、前後に「日程抽出」「全体日程シフト」「日程の画像」「日程表」がある物を除いた（直した後は 1 か所、上の例だけが残る）。

### 6.2 問 5: `IV-6` の文から起きない場合を外す（`JDG-4922`）

| 所 | 今 | 後 |
| --- | --- | --- |
| `docs/spec/_source/display-words.json`・`src/adapter/screen-renderer/display-words.json` の `IV-6`（日本語） | どのタスクグループにも載っていない（または 2 つ以上に載っている）タスクがあるので、このファイルは開けません | どのタスクグループにも載っていないタスクがあるので、このファイルは開けません |
| 同じ（英語） | A task sits on no task group (or on more than one), so GRS cannot open the file. | A task sits on no task group, so GRS cannot open the file. |
| `tests/contract/cr-712-the-words-and-the-hidden-rows.contract.test.ts:77` | 今の文の引用 | 後の文の引用 |

次の手（「保存したときのファイルをそのまま開いてください」）は変えない。新しい言い回しは足さない（語を消しただけ）。規則 07 の文の決まり: 後の文は、主語（タスク・GRS）と動詞があり、代名詞も受け身も無い。

### 6.3 K2: `zoneClockOf` の定義（問 1、`JDG-4918`）

| | 今 | 後 |
| --- | --- | --- |
| 日本語 | タイムゾーンの鍵の時計（オフセット）。 | タイムゾーンのキーの時計（ZoneClock）。時計は、オフセットと、瞬間と壁時計の分を互いに変える 2 つの関数を持つ。 |
| 英語 | The clock (the offset) of a time zone key. | The clock of a time zone key (ZoneClock): its offset, and two functions that turn an instant into the wall-clock minutes and back. |

答えの表は日本語の定義を名指した。英語の定義も同じ誤り（時計をオフセットだけと書く）を持つので、同じ中身に直した。

### 6.4 `readDrawnTasks` と `drawnTaskUids` の説明、用語集の札 2 つ（`JDG-4897` の確かめ。名は変えない）

`JDG-4897` は、Agent API の「drawn」の名の意味を 12-28 中に確かめると決めた。確かめた結果、今の説明「the tasks the schedule draws now」は、画面に映るタスクだけと読み違える。コードで事実を確かめた: `readDrawnTasks` の答え（`shown-tasks-hold.ts:301`）は `shownTaskUidsOf`（`schedule-filter.ts:66`）の集合をそのまま返す。この関数は文書のタスク全部（`taskUidsOf(schedule)`）を、3 つの表のチェック（と、日程抽出の間に作ったタスク）だけで絞る。スクロールの位置もタスクグループの折りたたみも読まない。だから、画面の外のタスクと、折りたたんだタスクグループの中のタスクも入る。

| 所 | 今 | 後 |
| --- | --- | --- |
| `agent-api-members.json` の `AM-26`（英語。MCP の道具の説明 `mcp-tool-descriptions.json` に刷られる） | When a table filters the schedule, drawnTaskUids lists the uids of the tasks the schedule draws now; when no table filters the schedule, the answer leaves drawnTaskUids out. | When a table filters the schedule, drawnTaskUids lists the uids of every task the filter lets the schedule draw, including tasks scrolled out of view and tasks on a folded task group; when no table filters the schedule, the answer leaves drawnTaskUids out. |
| 同じ（日本語。表 T-107 に刷られる） | 日程抽出している表が 1 つでもあるとき、GRS は、いまスケジュールキャンバスに描いているタスクの uid の並び（…の積）を drawnTaskUids に入れて返す。 | 日程抽出している表が 1 つでもあるとき、GRS は、日程抽出がスケジュールキャンバスに描かせるタスク全部の uid の並び（…の積）を drawnTaskUids に入れて返す。スクロールで画面の外にあるタスクと、折りたたんだタスクグループの中のタスクも入る。 |
| `agent-api-members.json` の `AV-8` の `drawnTaskUids` の注（日本語） | 絵に描いているタスクの `uid` —— 表が日程を絞っているときだけ持ち、空でも書く | 日程抽出が絵に描かせるタスク全部の `uid`（画面の外のタスクと、折りたたんだタスクグループの中のタスクも入る） —— 表が日程を絞っているときだけ持ち、空でも書く |
| 用語集の `drawnTaskUids` の定義（英語・日本語） | The uids of the tasks the schedule draws now, …／いま日程表に描いているタスクの uid の並び。 | The uids of every task the filter lets the schedule draw, including tasks scrolled out of view and tasks on a folded task group, …／日程抽出がスケジュールキャンバスに描かせるタスク全部の uid の並び。スクロールで画面の外にあるタスクと、折りたたんだタスクグループの中のタスクも入る。 |
| 用語集の `readShownTasks` の定義（英語・日本語） | `AM-26` の今の文と同じ | `AM-26` の後の文と同じ |
| 用語集の `readShownTasks` の札 | readShownTasks | readDrawnTasks（鍵は残す。`renames[]` に前の札を英語・日本語の 2 件で記録、根拠 `JDG-4897`） |
| 用語集の `shownTasks` の札と定義 | ShownTasks ／ The answer of readShownTasks: the tasks drawn now and the tables that filter them.／readShownTasks の答え。いま描いているタスクと、それを日程抽出している表。 | DrawnTasks（鍵は残す。記録 2 件）／ The answer of readDrawnTasks: the tasks the filter lets the schedule draw and the tables that filter them.／readDrawnTasks の答え。日程抽出がスケジュールキャンバスに描かせるタスクと、それを日程抽出している表。 |

生成し直した物: `docs/spec/_assets/tbl-agent-api-members.md`（`npm run gen:members`）、`src/adapter/mcp-tool-translator/mcp-tool-descriptions.json`（`python tools/generate_mcp_tool_descriptions.py`）、用語集の生成物（`npm run glossary`）。⚠️ MCP の道具の説明は GRS Relay の中にも入る（`tools/build_relay_bundle.mjs` が読む）。`dist-relay/` の組み直しは統合役（8 節）。名（`readDrawnTasks`・`DrawnTasks`・`drawnTaskUids`）は 1 字も変えない。

---

## 7. 名を残す 2 つの補い（問 2）

### 7.1 `GRS Relay` の説明に MCP を書く（外に出る文。本 PR では当てず、名を替えるコードの PR で一緒に当てる）

外に出る文なので、本 PR は文を並べるだけにする。別の席が規則 07 の文の決まりと `user-wording.md` に照らして確かめた後に、名を替えるコードの PR で一緒に当てる（BOSS-Coordinator の決め）。下の「後」は、確かめの指摘（2026-12-27 17:40 UTC）を当てた文である。用語集の定義（`grsRelay`）と `README.md:24`・`README-ja.md:24`・`docs/download/index.html:544` は、すでに MCP を書いている。

| 所 | 今 | 後 |
| --- | --- | --- |
| `docs/download/index.html:278`（英語） | GRS Relay: the small program that lets Claude Desktop reach the GRS page in your browser. | GRS Relay: the small MCP server that lets Claude Desktop reach the GRS page in your browser. |
| `docs/download/index.html:455`（日本語） | GRS Relay（中継）: Claude Desktop からブラウザーの GRS のページへ届くようにする小さなプログラムです。 | GRS Relay: Claude Desktop からブラウザーの GRS のページへ届くようにする、小さな MCP サーバーです。 |
| `README.md:12` | `grs-relay.mcpb` -- GRS Relay, which lets an AI assistant work on the schedule you have open (see below). | `grs-relay.mcpb` -- GRS Relay, the MCP server that lets an AI app work on the schedule you have open (see below). |
| `README-ja.md:12` | `grs-relay.mcpb` —— GRS Relay。開いているスケジュールを AI に扱わせるためのものです（下を参照）。 | `grs-relay.mcpb` —— GRS Relay。開いているスケジュールを AI に扱わせる MCP サーバーです（下を参照）。 |
| `tools/build_relay_bundle.mjs:131`（MCP バンドルの説明。Claude Desktop の拡張機能の画面に出る） | Lets an AI app call the Agent API of a GoodRelax Scheduler page. The relay serves the page on 127.0.0.1 and carries each tool call to it; the page stays the only copy of the document. | An MCP server that lets an AI app call the Agent API of a GoodRelax Scheduler page. GRS Relay serves the page on 127.0.0.1 and carries each tool call to it; the page stays the only copy of the document. |

### 7.2 `startSideOf` に注を足す（中の注。名を替えるコードの PR で足す）

`CR-940`（終了日の直し）が `startSideOf` を `src/entity/document-model/schedule/calendar-day.ts` へ移した。そのファイルは注の割合の上限（規則 03、`check-comment-rules.py`。225 行のコードに注 25 行）にちょうど届いているので、新しい行を足さず、すぐ上の型 `DateTimeSide` の注の前に足した:

```ts
// Why: startSideOf is the side a task's start text is read on, not where a bar or a line starts; a milestone's start side is a finish-side date-time (T-350 WT-5), so 00:00:00 closes the day before (IMPS-766).
```

（初見の AI は 2 回とも「依存線か棒の始点の側」と読んだ。注はその読みを名指して退ける。）

---

## 8. 統合役に頼む行（本 CR からは書かない）

当てる PR が入るときに、統合役が書く・行う:

- rulings.md の `JDG-4918`〜`JDG-4922` の着地先を本 CR にする。状態は、`JDG-4920`（問 3、名を残す）・`JDG-4921`（問 4）・`JDG-4922`（問 5）が本 PR で「適用済」、`JDG-4918`・`JDG-4919` が「名替えの PR 待ち」。⚠️ 道具の `BASIS`（`Q1` = `JDG-4918`、`Q2` = `JDG-4919`）と用語集の記録の根拠は、統合役の知らせの番号で書いた。7 回目の束で番号が違えば、道具の `BASIS` を直す。
- 状態機械の図 3 枚の描き直し（draw.io のある PC で `npm run machines`）: `fig-sm-dialogDisplayStateMachine.svg`・`fig-sm-scheduleDataTimeZoneDraftStateMachine.svg`（名が替わる）、`fig-sm-watermarkDisplayStateMachine.svg`（見張りの条件に `openSurfaceStateMachine.open` の名を持つ。試しの木で `machines:check` が古いと告げた）。
- 検査の基準線の行（名の綴りを持つ物）: `.claude/skills/spec-graph-check/crossing-names-baseline.txt` の 32 行（`PlanRefusal` → `ChangeRefusal`）・37 行（`WriteMoment` → `WriteReadiness`）、`literal-restatement-baseline.txt` の 48・49 行（`fontSizeStepSizes` → `fontSizeStepSizesPx`）、`comment-rules-tests-baseline.txt`・`old-review-numbers-baseline.txt` の `uf-48-write-moment`（ファイル名が `uf-48-write-readiness` になる）、`tools/name-head-pairs-baseline.tsv` の `task	taskVisual`（1649 行）と `fontSizeStepSizes`・`propertyPanelWidth` の行（当てた後に `tools/name_heads.py` が告げる行）。
- 版の bump と `dist/` の組み直し（検査 85）。
- `dist-relay/` の組み直し: 本 PR が MCP の道具の説明（`readDrawnTasks`）を直したので、GRS Relay の中の説明も組み直す（6.4 節）。
- 検査 37 の基準線（表 T-104 の `K-25`・`K-30`・`K-33`・`K-35`・`K-72`・`K-87`・`K-100`・`K-105`・`K-116`・`K-118`・`K-119`・`K-129` の指紋）: 名替えで、行の名と画面の語（英語の札は名と同じ字）が一緒に替わった。行と語を読み合わせ、語が行の名と同じであることを確かめた上で `--write-baseline` を打つ。
- 検査 23 の数（`glossary.json` の `/terms[]/renames[]/from` の免除 116 → 117）: ⚠️ 件数が増える行なので、オーナーの了承が要る（`JDG-520`、規則 04 の 6.3）。K17 の札を `notArmed` に替えたので、規則 02 の 2.6 の手順 2（用語集の `renames[]` に前の名を書く）に従い、前の日本語の札 `なし（既定）` を `renames[].from` に記録した。この記録は前の名で、文ではない。記録を消すと規則 02 に反するので、仕様の側では無くせない。オーナーが了承したら、数を 1 上げ、理由に「117 on 2026-12-27: CR-941 renamed the Japanese label of K17 to notArmed (JDG-4918)」と書く。
- 検査 69 の基準線（`literal-restatement-baseline.txt` の `PRESET_STEP | values | generated SETTINGS_CONSTANTS.fontSizeStepSizes keys`）: 名が替わっただけで、件数は同じ（土台も頭も、基準線が持つ言い直しは 6）。`fontSizeStepSizes` を `fontSizeStepSizesPx` に付け替える（上の 48・49 行と同じ）。
- 検査 11（重複）: 土台も頭も `A=30 (new 1)` で、本 CR は A の組を増やさない（`python docs/review/dup-check.py 0.45 <report> docs/review/duplication-baseline.txt`）。名が長くなって、表 T-206 の `S-171`・`S-602`〜`S-606` の頭「`propertiesPanelWidthPx` の初期値 ——」が数える長さ（24 字）を越え、A の組が 1 つ増えた。そこで、6 行の頭を「`propertiesPanelWidthPx` ——」にした（同じ行の「既定の幅」が初期値を言う）。B の組（名の表と値の表が同じ名を持つ、作りどおりの組）は 3 つ増えた（`K-30` と `S-30`、`K-35` と `S-35`、`K-118` と `S-133`）。名が長くなって似る度合いが閾値を越えただけで、基準線には入らない。
- 検査 37 の基準線（`IV-6` の指紋）: 本 PR が `IV-6` の画面の語を表 T-220 の行に合わせて直した。行と語を読み合わせた上で `--write-baseline` を打つ（土台ですでに `IV-5`・`IV-15`・`IV-18`・`IV-19` と一緒に赤）。
- `docs/development-records/changelog.md` に 1 行: 「BGQA125 の答えの名替えの対応表と道具を書き、仕様の文 3 種類を直した（`CR-941`、`docs/review/cr-941-rename-map.tsv` 91 行、`tools/rename/cr941_rename.py`）。外に出る名は変えない」。
- 候補（問いではない。席の勧め）: 範囲の外の「日程管理」（6.1 節の 4 か所）を、外に出る文を直す次の機会に「スケジュール管理」にそろえる。

---

## 9. 確かめ（本 CR の Designer が走らせた）

### 9.1 外に出る名に触れないこと（オーナーの添え書きへの答え）

- 当てる前: 問 1 の 27 語と問 2 の 12 語を、GRS JSON のスキーマ（`grs-document.schema.json`）、コマンドのスキーマ（`grs-commands.schema.json`・`document-commands.json`）、Agent API（`agent-api-members.json`・`agent-api-revisions.json`）、MCP（`src/adapter/mcp-tool-translator/`・`src/framework/mcp-relay-server/`）、保存する値（`browser-stored-values.ts`）、画像から GRS JSON への指示（`image-to-grs-json-prompt.*`）、アイコン（`icons.json`）、ERD（`erd.json`）、書き出し（`svg-renderer`・`image-exporter`・`document-codec` の文字の値）に `git grep -w` で探し、0 件だった。
- 当てた後: 試しの木で `git diff --numstat` を打ち、`grs-document.schema.json`・`grs-commands.schema.json`・`agent-api-members.json`・`document-commands.json`・`docs/spec/_assets/tbl-agent-api-members.md`・`src/adapter/document-codec/grs-json-schema.ts`・`src/adapter/mcp-tool-translator/`・`src/framework/mcp-relay-server/`・`image-to-grs-json-prompt.json`・`tools/grs-json-converter/`・`browser-stored-values.ts`・`icons.json` の差は、どれも 0 行だった。
- `display-words.json` の `settings` の英語の札（`resumeScaleInvalid` ほか 12 行）は名と同じ字で、名と一緒に替わる。札を引く `settingsWordOf` は、保存する文書の設定の欄（`document-settings-fields.ts`・`time-zone-fields.ts`・`read-only-settings-fields.ts`）からだけ呼ばれ、12 行のどれも画面に出ない。

### 9.2 試しに当てた（捨ての作業木。本 PR には入れない）

土台 `8293ec40` に本 PR の文の直しを当て、4 節の手順 1〜3 を打った木。

| 検査 | 結果 |
| --- | --- |
| `cr941_rename.py --apply` | `Moved: 4 files`・`Total: 1469 occurrences in 314 files`・`Glossary renames recorded: 64` |
| `npm run gen` を 1 つずつ | `machines`・`gen:components`・`gen:relations` のほかは全部通った（3 つは draw.io の道具が無い） |
| `npm run typecheck` | エラー 0 |
| `npm run build` | `✓ built in 511ms` |
| `npx vitest run` | `Test Files  932 passed (932)`・`Tests  72370 passed \| 28 expected fail \| 24 skipped \| 10 todo (72432)`（502 秒） |
| `python tools/apply_glossary_renames.py --check` | 当てる前と後で同じ `FAIL     11 rename(s) checked (11 pending): 9 delimited former name(s) left, 0 in src by hand, 360 loose, 0 held`（前からの保留。本 CR の記録は増やさない） |
| `npm run gen:check` | 図 3 枚が古い（8 節）のほかは OK |

### 9.3 本 PR の木

- `npm run typecheck`: エラー 0。`npm run build`: `✓ built in 461ms`（`dist/` の差は commit しない）。
- `npm run gen:check`: 全部 OK（`SKIPPED`・`NOT CHECKED` はクラウドに XSD と draw.io の道具が無い物だけ）。用語集の定義と札を直したので `npm run glossary` を打ち（Agent API の原稿は `npm run gen:members` と `python tools/generate_mcp_tool_descriptions.py`）、生成物 `studies/82-anms-ndd-apply-plan/glossary-review/glossary-terms.tsv`・`glossary-review-base.md` が替わった。
- 試験: `npx vitest run` で、`IV-6` の文を引く `cr-712-the-words-and-the-hidden-rows`・`display-words` と、用語集を読む試験 4 本: `Test Files  6 passed (6)`・`Tests  2864 passed (2864)`。直した仕様の章を読む試験 3 本: `Test Files  3 passed (3)`・`Tests  54 passed (54)`。Agent API の名の原稿と MCP の説明を読む試験（`agent-api-members`・`mcp-tool-descriptions`・`readDrawnTasks` を名指す 27 本）: `Test Files  27 passed (27)`・`Tests  1035 passed (1035)`。
- `spec-graph-check`（`bash .claude/skills/spec-graph-check/check.sh`）: 本 PR の前（土台 `8293ec40` の木）も後も `red: 26b 37 58 66 69 85 107` で、赤の組は変わらない。後で中身が変わったのは 2 つ: 検査 37 の `T-220 IV-6: fingerprint changed`（表の行と画面の語を一緒に読み、語が行の言うことだけを言うように直した。基準線の書き直しは統合役。8 節）と、検査 85 の版の時刻（`src/` の画面の語を替えたため。統合役）。検査 22（CR の ①②⑧）は緑。
- 本 PR の直しは文の字だけで、行の ID・表の番号・名を足しも消しもしない（`impact.py`・`induced.py` は、名を替える当てる PR で、表 T-064・表 T-104・状態機械の行を種にして走らせる）。

---

## 10. コードを当てた（2026-12-27、本枝）

BOSS-Coordinator の頼みで、本 CR の席がコードも当てた。土台は `origin/integ/batch-8`（`75e82966d`、PR 285・289 と台帳を含む）に PR 288 の頭 `a5cfcfec`（`CR-940` のコード、PR 286 を含む）を merge した木（merge `c4a35936`、親 `75e82966d` と `a5cfcfec`）。そこへ本 CR の紙（PR 287 の頭 `0761e413`）を merge した（`96af5f8d`）。どちらの merge もぶつからなかった。

| commit | 中身 |
| --- | --- |
| `82372284` | 道具: `CR-938` の後の木では、用語集が `FieldEditNotice` を `FieldEditNotification` の前の名として記録する。`--apply` は前の名の行を替えないので、`--check` もその行を数えない（数えると検査 2 が `FieldEditPhaseChange <- FieldEditNotice, FieldEditNotification` と誤って告げた）。`CR-938` が作った検索ウィンドウの 3 つの名（`SearchWindowShown`・`isSearchWindowShown`・`isSearchWindowShownBefore`）を残す名に足した |
| `fccd164a` | 名の替え（問 1・問 2）。`--check` は `Rows: 91. Problems: 0`（`CR-938` の表に対しても 0）、`--survey` は `Undecided: 0`。`--apply`: `Moved: 4 files`・`Total: 1474 occurrences in 315 files`・`Glossary renames recorded: 64`。`FieldEditNotice` の仲間は `CR-938` の後の名（`FieldEditNotification` ほか）から替わった。続けて `npm run gen` の各段（`machines`・`gen:components`・`gen:relations` のほか）と `python tools/generate_mcp_tool_descriptions.py` を打った |
| 文の commit | 7.1 節の GRS Relay の説明 5 か所と、7.2 節の `startSideOf` の注 |

確かめ（本枝の頭）:

- `npm run typecheck`: エラー 0。`npm run build`: `✓ built in 459ms`（`dist/` の差は commit しない）。
- `npx vitest run`: `Test Files  934 passed (934)`・`Tests  72444 passed | 28 expected fail | 24 skipped | 10 todo (72506)`。
- `npm run gen:check`: 状態機械の図 3 枚が古い（8 節。draw.io の PC で描き直す）のほかは OK。
- 外に出る名と文の差（`git diff 82372284 fccd164a`）: GRS JSON のスキーマ・コマンドのスキーマ・`document-commands.json`・Agent API の原稿と表・`grs-json-schema.ts`・MCP の説明・MCP の中継・画像から GRS JSON への指示・α の変換器・保存する値・アイコン・download のページ・README は、どれも 0 行。画面の語 `display-words.json` は、名と同じ字の `settings` の英語の札 12 行だけ（9.1 節）。Agent API と MCP の `readDrawnTasks` の説明（6.4 節）と画面の `IV-6` の文（6.2 節）は、紙の commit で替わった分である。
- `spec-graph-check`: 土台 `c4a35936` は `red: 11 25 26b 58 66 85`、名替えの後は `red: 11 23 25 27 26b 37 58 66 69 85`。新しい赤 4 つの分け方（8 節）:
  - 名の付け替えか読み合わせで、件数は同じ（統合役が直してよい）: 27（図 3 枚の描き直し）、37（`K-` 行 12 と `IV-6` の指紋）、69（`fontSizeStepSizes` → `fontSizeStepSizesPx`）。
  - 件数が増える: 23（`renames[].from` の免除 116 → 117）。規則 02 が前の名の記録を求めるので無くせない。数を上げるにはオーナーの了承が要る。
  - 検査 11 は、名替えで A の組が 1 つ増えたので、表 T-206 の 6 行の頭を直して無くした（土台と同じ `A=30 (new 1)`）。

