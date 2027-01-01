# ステートマシン — 出来事・状態・状態遷移表

**UID**: DOC-TBL-STATE-MACHINES
**Version**: 0.2

> ⛔ 本書は生成物である。  
> 手で直さない —— 直しても次の `npm run gen` で消える。
> **ステートマシンの唯一の正は `_source/state-machines.json` である。**  
> 本書はそれを `_source/state_machines_json_to_md.py` が印字したものである。
> **作り直す**: `npm run gen` ／ **ズレを検出する**: `npm run gen:check`。

本書は、保存しない状態のステートマシン（`05-07-design.md` の 5.6 の ADR-002）を、領域ごと・ステートマシンごとに印字したものである。  
⚠️ 例外はタスクグループの木（`taskGroupTree`）の 1 つだけであり、その状態は文書に保存する値である（`05-07-design.md` の 表 T-250 の `SD-5`）。  
原稿が持つもの・持たないものは `05-07-design.md` の 表 T-250 が、ステートマシンの形は 表 T-249 が持つ。  
名前の読み方は `05-07-design.md` の 5.5 が持つ。

⭐ **状態遷移表の升の凡例** —— `→ 状態` は遷移であり、`[...]` はそのガードである。  
`—` は無視（`ignore`）の升であり、出来事を受けても状態を変えない（同じ参照のまま。`SD-3`）。  
`エラー` はエラー（`error`）の升であり、起きてはならない組である。  
`それ以外 → —` は、遷移の升でどのガードにも当たらないとき、状態を変えないことである。  
無視とエラーの升は、原稿の `unhandled[]` が 1 つずつ持つ（NDD レビュー基準の付録 A.6）。

## ガードの条件の書き方

各領域のガードの一覧の条件は、次の項・演算・関数だけで書く式である。  
生成器は条件を 1 つずつ読み、読む値が在ることを確かめる（`_source/state_machines_json_to_md.py` の `load()`）。

### 項

| 項 | 意味 |
| --- | --- |
| `event.<carry>` | 升の出来事が運ぶ値（`SD-2`）。ガードを使うどの升の出来事も、その値を運ぶ。後ろに続く `.欄` はコードの型の欄であり、生成器は引かない |
| `root.<carry>` | 領域の根が運ぶ値 |
| `<machine>.<carry>` | 同じ領域のそのステートマシンの、いまの状態が運ぶ値。いまの状態がその値を運ばなければ `null` |
| `taskGroup.<column>` | 文書に保存する値を持つ領域（`SD-5`）だけ: 升が木の状態を決めるタスクグループの列（`_assets/fig-erd-detail.md` の `TaskGroup`）。根の升にはタスクグループが無く、`null` を読む |
| `in(<machine>.<state>)` | 同じ領域のそのステートマシンが、いまその状態か、その下の状態にいる |
| `<function>(<argument>, ...)` | 下の関数の値。引数の数は関数ごとに決まっている |
| `'text', 0, true, false, null, [a, b, ...]` | 字・整数・真偽・値が無いこと・並び。`null` の欄は `null` である |

### 演算

| 演算 | 意味 |
| --- | --- |
| `!x` | x でない |
| `x && y` | x かつ y |
| <code>x &#124;&#124; y</code> | x または y |
| `x == y, x != y` | 等しい ・ 等しくない |
| `x < y, x <= y, x > y, x >= y` | 数の大小。どちらかが `null` なら偽 |
| `x in y` | x が並び y のどれかに等しい |
| `x.length` | 並び x の長さ。x が `null` なら `null` |
| `( x )` | 先に結ぶ。結ぶ強さは `!` ＞ 比較と `in` ＞ `&&` ＞ <code>&#124;&#124;</code> |

### 関数

| 関数 | 意味 | 根拠 |
| --- | --- | --- |
| `ancestors(taskGroupId)` | その `id` のタスクグループの親、親の親……と最上位までの `id` の並び（自身は含まない）。その `id` のタスクグループが無ければ空 | `HR-3` ・ `HR-1a` ・ `SJ-2` |
| `calendarDraftRefusals(calendarDraft)` | 休日設定の下書きが当てられない断りの並び（`WC-10` の 1 件 1 行）。`null` を受けると空 | `WC-10` ・ `WC-7` |
| `notificationDisplay(reason)` | 表 T-233 の、その理由の表示の仕方（`_source/notification-reasons.json` の `display`。`'hide'` は「出さない」、`'autoDismiss'` は「時間で消す」）。表に無い理由なら `null` | `FR-076` ・ `NT-2` |
| `reasonsOf(standing)` | 立っている通知の並びの、1 枚ずつの理由（表 T-233 の行）の並び。`null` を受けると空 | `NT-8` ・ `NT-2` |
| `relayRetryDelayAfter(triesMade)` | 繋ぎ直しを `triesMade` 回始めた後、次の試みまで待つミリ秒 —— `_assets/design-mcp-relay.md` の 5 節の待ちの並びの、0 から数えて `triesMade` 番目。並びを使い切っていれば `null`。並びはコードが 1 か所に持つ | `AG-12` |
| `standingKey(reason, callerName)` | 立っている通知の 1 枚を見分ける組 —— 表 T-233 で、その理由が語を借りる行（まとめ方の「語は …」。借りなければその理由自身）と、呼び手の名（`RS-106`・`RS-107` だけが持つ。無ければ `null`）の組（`AG-12` の ②、CR-916） | `NT-3` ・ `FR-076` ・ `AG-12` |
| `standingKeysOf(standing)` | 立っている通知の並びの、1 枚ずつの `standingKey` の並び。`null` を受けると空 | `NT-3` ・ `AG-12` |

## 領域をまたぐ優先順

**表 T-283 — 領域をまたぐ優先順**

本表は、2 つ以上の領域が同じ入力を奪い合うとき、どの段が先に消費するかを並べる（`05-07-design.md` の 表 T-250 の `SD-4`）。  
同じ出来事の行は、上ほど先に消費する。  
段ごとの状態のキーは、その段に当たる状態であり、名は本書の各領域の状態の一覧に在る。  
⭐ 順そのものの正は、各行の「順を決めた行」が名指す要求の行である —— `Esc` の段の語と並びは `IN-4` の「消費する階層は」の並びと 1 対 1 で一致し、生成器がそれを確かめる。

| 行 ID | 奪い合う出来事 | 段 | 段ごとの状態のキー | 順を決めた行 | 注 |
| --- | --- | --- | --- | --- | --- |
| RG-1 | `Esc` | 出ている通知 | `notificationDisplayStateMachine.shown` | `IN-4` ・ `NT-8` | 消すものが無いときは消費しない（`NT-8`） |
| RG-2 | `Esc` | 確定していないその場の編集 | フレームの値（焦点が文字入力を受ける欄の中にあるか —— `IF-9`） | `IN-4` ・ `IF-9` | 段が当て、面は欄を戻して焦点を入れ物へ移す（`IF-9`） |
| RG-3 | `Esc` | 開いている面 | `confirmationStateMachine.questionAsked` ／ `dialogDisplayStateMachine.open` | `IN-4` ・ `FR-070` | 同じ段の中は、問い → 面の順。問いか面が立っているあいだは `SK-19` の 2 段目を当てない（`FR-070`）。ヘルプはこの段に立たない —— 開いているウィンドウの段に立つ（`IN-4`） |
| RG-4 | `Esc` | 進行中のドラッグ・引きかけの矢印 | `pointerPressStateMachine.changingDocument` ／ `pointerPressStateMachine.viewingDocument` | `IN-4` | — |
| RG-16 | `Esc` | 開いているウィンドウ | `searchWindowDisplayStateMachine.shown.normal` ／ `searchWindowDisplayStateMachine.shown.maximized` ／ `helpDisplayStateMachine.shown.normal` ／ `helpDisplayStateMachine.shown.maximized` と、フレームの値（焦点がどのウィンドウの中にあるか、焦点がプロパティパネルの中にあるか）。遅延診断レポートの窓は `delayDiagnosisReportWindowDisplayStateMachine` の `shown.normal` か `shown.maximized`（`S-451`）のときに立つ。担当リストのウィンドウは `resourceListWindowDisplayStateMachine`（`S-545`）、休日設定ウィンドウは `holidaySettingsWindowDisplayStateMachine`（`S-639`）の同じ状態のときに立つ | `IN-4` ・ `SV-14` ・ `HN-2` ・ `FR-152` ・ `RW-1` ・ `RO-1` ・ `WC-11` | 1 度の `Esc` で 1 つだけ閉じる。焦点がその中にあるウィンドウが先、ほかは 表 T-337 の手前から（`IN-4`）。焦点がプロパティパネルの中にあるあいだは立たない —— `RG-14` が先に受ける（`IN-4`）。最小化したウィンドウは立たない。検索ウィンドウは、列のフィルターが開いていればフィルターだけを閉じる（`SV-14`）。遅延診断レポートの窓は窓だけを閉じ、診断の表示は終えない（`RW-1`）。担当リストのウィンドウを閉じると担当リストの表の日程抽出を解除する（`RO-1`）。`escapePressed` の `rung` の語は `searchWindow` ・ `helpWindow` ・ `delayDiagnosisReport` ・ `resourceList` ・ `holidaySettings`。休日設定ウィンドウを閉じると下書きを捨てる（`holidaySettingsWindowClosed`） |
| RG-14 | `Esc` | プロパティパネル | `propertiesPanelContentStateMachine`（`hidden` 以外） | `IN-4` | 面ではない（`S-99g`、`S-99h`）。進行中のドラッグと開いているウィンドウの後に置く（`IN-4`）。番号は最後の次を採り、並びは表の上下が持つ。`escapePressed` の `rung` の語は `propertiesPanel` —— 開いている面（`RG-3`）の `surface` とは別の語 |
| RG-5 | `Esc` | 構えている図形 | `armModeStateMachine.armed` | `IN-4` | — |
| RG-6 | `Esc` | 選択 | `selectionStateMachine.objectsSelected` と、根の値 `chosenTaskGroups`（空でないとき）のどちらか —— タスクグループパネルのタスクグループだけを選んでいるときも立つ（`FR-085`） | `IN-4` ・ `FR-085` | 構えより前に置かない（`IN-4`） |
| RG-7 | `Esc` | `Dual Cursor` モード | `dualCursorModeStateMachine.on` | `IN-4` | — |
| RG-8 | `Esc` | 出ている説明 | `tooltipDisplayStateMachine.allowed` と、フレームの値（描いた説明がある） | `IN-4` ・ `IN-3` | 状態だけでは決まらない段（`SF-5`） |
| RG-17 | `Esc` | 全画面表示 | `fullScreenModeStateMachine.full` | `IN-4` ・ `FR-071` | 最後の段。全画面表示を出ることをブラウザーに求める（`FR-071` の入口の押下と同じ求め）。閲覧環境が Keyboard Lock を持たないときはブラウザーが先に取る（`IN-4a`）。番号は最後の次を採り、並びは表の上下が持つ |
| RG-9 | `Enter` | 出ている通知 | `notificationDisplayStateMachine.shown` | `SK-19` ・ `NT-8` | — |
| RG-10 | `Enter` | その場の編集の確定 | `fieldEditStateMachine.editingField` ／ `createdTaskNamingStateMachine.createdNameEnded` | `SK-19` ・ `FR-091` | 面も問いも立っていないとき |
| RG-11 | `Enter` | プロパティパネルを出すのをやめる | `propertiesPanelContentStateMachine`（`hidden` 以外） | `SK-19` | 面も問いも立っておらず、確定していないその場の編集も無く、`Tab` で移ったボタンに焦点も無いとき（`IMPS-2370`） |
| RG-12 | `Enter` | 選択を解除する | `selectionStateMachine.objectsSelected` と、根の値 `chosenTaskGroups`（空でないとき）のどちらか —— タスクグループパネルのタスクグループだけを選んでいるときも立つ（`FR-085`） | `SK-19` ・ `FR-085` | プロパティパネルも出しておらず、`Tab` で移ったボタンに焦点も無いとき（`IMPS-2370`） |
| RG-13 | `y` ／ `n` | 問いに答える | `confirmationStateMachine.questionAsked` | `NT-7` | `NT-8` の消去の次、`IN-4` と `SK-19` の階層より先 |

## 画面の値（`screen`）

**表 T-280 — 画面の値のステートマシン**

本表は、出来事の定義・根の値・ステートマシンごとの状態遷移表と状態の一覧からなる。  
状態遷移表の行はそのステートマシンを動かす出来事、列はそのステートマシンの葉の状態、升は「→ 次の状態 [ガード] / 副作用」である。  
ガードは名と条件を「`名`（`条件`）」と刷り、条件は同じ領域のガードの一覧と同じである。  
状態に entry ／ exit の副作用があるステートマシンは、出来事の行の上に `entry` ／ `exit` の行を置く —— その状態へ入る遷移・出る遷移が、出 → 遷移の副作用 → 入の順に起こし、自己への遷移（「→ 自己」）は起こさない。  
升の「—」は変化なし（同じ参照）を表す。  
ガードの付いた枝がすべての場合を覆わない升には「それ以外 → —」を添え、どの場合に何が起きるかを升ごとに言い切る。  
親の状態に置いた升は、その子のすべての列に同じ升を刷り、「親 … の升」と書き添える。

### 画面の値の出来事

| 出来事 | どこから来るか | 運ぶ値 | 動かすもの |
| --- | --- | --- | --- |
| `screen/paletteToggled` | 入力: `IC-7` ・ `SK-14` | — | `paletteDisplayStateMachine` |
| `screen/paletteMinimizeToggled` | 入力: `IC-75` | — | `paletteDisplayStateMachine` |
| `screen/milestoneListToggled` | 入力: `IC-50` | — | `milestoneListDisplayStateMachine` |
| `screen/fullScreenEntryPressed` | 入力: `IC-11` ・ `SK-15` | — | `fullScreenModeStateMachine` |
| `screen/fullScreenChanged` | 副作用の結果（ブラウザーの `fullscreenchange`）: `FR-071` | `isFullScreen` | `fullScreenModeStateMachine` |
| `screen/surfaceEntryPressed` | 入力: `IC-2` ・ `SK-12` | `surfaceName` | `dialogDisplayStateMachine` |
| `screen/surfaceRaisedByFlow` | 副作用の結果（ファイルの領域が面を立てる）: `OP-3` ・ `U-56` ・ `U-61` ・ `U-62` ・ `U-72` ・ `U-73` ・ `OP-24` | `surfaceName` | `dialogDisplayStateMachine` |
| `screen/flowSurfaceAnswered` | 入力（`U-56` ・ `U-61` の答えと、`U-72`・`U-73` の OK（`NT-8`）の入口。呼び手は同じ入力から領域 `fileFlow` の答えの出来事（`U-72`・`U-73` では `limitationsAccepted`）も作り、`flowSurfaceAnswered` を先に送って面を閉じてから答えの出来事を送る —— 答えの出来事が立てる次の面（`U-56`・`U-61`）が、答えを待つ面に断られない。`U-72` のキャンセルは `U-56` の取りやめ（`OP-16`）と同じく `IC-52` の入口であり、`×` と同じ `surfaceCloseAsked` になる。`Esc` は `escapePressed` になる。どちらの出来事でも、`tellFlowSurfaceClosed` が領域 `fileFlow` に `flowSurfaceClosed` を返す）: `IC-71` ・ `IC-72` ・ `IC-73` ・ `IC-95` ・ `IC-96` ・ `IC-97` ・ `IC-170` ・ `OP-3` ・ `FR-022` ・ `OP-24` ・ `NT-8` | `surfaceName` | `dialogDisplayStateMachine` |
| `screen/surfaceCloseAsked` | 入力（閉じる入口の押下。別の文書への置き換え（`IMPS-2376`）を反映したときも、プロパティパネルが選択物を出していれば、呼び手が `target` を `panel` にして送る（`IMPS-2377`））: `IC-52` | `target`（閉じる対象。語は `surface`（開いている面、`S-99g`）・`panel`（プロパティパネル、`S-99h`）・`helpWindow`（ヘルプ、`U-30`）の 3 つ） | `dialogDisplayStateMachine` ・ `propertiesPanelContentStateMachine` ・ `helpDisplayStateMachine` |
| `screen/escapePressed` | 入力（`Esc`）: `IN-4` | `rung`（消費する `IN-4` の段の語。呼び手が詰める） | `armModeStateMachine` ・ `dialogDisplayStateMachine` ・ `propertiesPanelContentStateMachine` ・ `dualCursorModeStateMachine` ・ `tooltipDisplayStateMachine` ・ `searchWindowDisplayStateMachine` ・ `helpDisplayStateMachine` ・ `delayDiagnosisReportWindowDisplayStateMachine` ・ `resourceListWindowDisplayStateMachine` |
| `screen/armEntryPressed` | 入力: `IC-23` ・ `IC-24` ・ `IC-25` ・ `IC-26` ・ `IC-27` ・ `IC-61` ・ `IC-35` ・ `IC-36` ・ `IC-142` ・ `FR-016` | `armKind` ／ `shapeKind` ／ `glyph` | `armModeStateMachine` |
| `screen/watermarkEntryPressed` | 入力: `IC-41` ・ `WM-10` | — | `dialogDisplayStateMachine` ・ `watermarkDisplayStateMachine` |
| `screen/watermarkUnlockAnswered` | 入力（`U-60` の答え）: `U-60` ・ `WM-6` ・ `WM-7` | `isProceeding` | `dialogDisplayStateMachine` |
| `screen/watermarkUnlockMatched` | 副作用の結果（照合）: `WM-6` ・ `WM-8` | — | `dialogDisplayStateMachine` ・ `watermarkDisplayStateMachine` |
| `screen/watermarkUnlockMismatched` | 副作用の結果（照合）: `WM-8` | — | `dialogDisplayStateMachine` |
| `screen/relayDialogAsked` | 副作用の結果（`storeAgentApiEnabling` の後、`IC-20` の押しで `Agent API` が有効になり、ページの URL が断片に鍵を持たないか口を持たない。シェルが送る（CR-882））: `AG-14` ・ `IC-20` | — | `dialogDisplayStateMachine` |
| `screen/relayDialogAnswered` | 入力（`U-69` の答え（接続する・キャンセル））: `U-69` ・ `AG-14` | `isProceeding` | `dialogDisplayStateMachine` |
| `screen/relayAddressMatched` | 副作用の結果（照合。シェルは送る前に、取次の宛先を窓のアドレスに据える）: `AG-14` | — | `dialogDisplayStateMachine` |
| `screen/relayAddressMismatched` | 副作用の結果（照合）: `AG-14` ・ `RS-99` | — | `dialogDisplayStateMachine` |
| `screen/relayDialogWithdrawn` | 副作用の結果（Agent API が有効から無効に変わったとき、シェルが送る）: `AG-14` | — | `dialogDisplayStateMachine` |
| `screen/settingsEntryPressed` | 入力: `IC-17` ・ `FR-072` | — | `propertiesPanelContentStateMachine` |
| `screen/propertiesOfChoiceAsked` | 入力（パネルを出すことを要求が名指した押下。員数は各要求が持つ）: `FR-072` | `subject` | `propertiesPanelContentStateMachine` |
| `screen/selectionMoved` | ほかの領域の結果（選択）: `FR-072` | `subject`（空もありうる） | `propertiesPanelContentStateMachine` |
| `screen/documentSettingsLeft` | 同じ領域の状態の出入り（プロパティパネルが文書設定を出さなくなった（`propertiesPanelContentStateMachine` が `documentSettingsDisplayed` を出た。その状態の exit が起こす））: `FR-072` ・ `FR-156` | — | `scheduleDataTimeZoneDraftStateMachine` ・ `timeShiftDraftStateMachine` ・ `wholeScheduleShiftDraftStateMachine` |
| `screen/createdNameSettled` | 入力（作った直後の名前の欄の編集が終わった後の `Enter` —— 表 T-292 の `createdTaskNamingStateMachine` が `createdNameEnded` に居るとき（表 T-283 の `RG-10`）。名前付けのあいだでも、ほかの欄の編集を終えた `Enter` では送らない）: `FR-091` ・ `SK-19` | — | `propertiesPanelContentStateMachine` |
| `screen/settleKeyPressed` | 入力（`SK-19` の 2 段目）: `SK-19` ・ `FR-070` | `hasSurfaceOrConfirmation` ／ `hasUnsettledEntry` | `propertiesPanelContentStateMachine` |
| `screen/dualCursorEntryPressed` | 入力: `IC-45` ・ `DC-1` ・ `DC-4` | `date`（置く日付） ／ `hasDaysToPlace` | 根 ・ `armModeStateMachine` ・ `dualCursorModeStateMachine` |
| `screen/guideCursorEntryPressed` | 入力: `IC-47` ・ `IC-48` ・ `DC-9` | `guideCursor`（押したガイドカーソルの値（`S-66`）） | 根 ・ `dualCursorModeStateMachine` |
| `screen/dualCursorPlaced` | 入力（`Task Group Lanes` のクリック）: `DC-2` ・ `PTD-2` | `date`（置く日付） | `dualCursorModeStateMachine` |
| `screen/displayScaleStepped` | 副作用の結果（倍率を書いた後にシェルが送る。運ぶ `percent` は書いた後に立っている値であり、入力の翻訳係は知らない（書き込みが拒まれたときは立っている値のまま））: `IC-104` ・ `IC-105` ・ `SK-22` ・ `SK-23` ・ `SE-1` | `percent` ／ `end` | `scaleMessageDisplayStateMachine` |
| `screen/verticalZoomEndReached` | 副作用の結果（縦軸のズームが端に当たった）: `ZE-5` | `percent` ／ `end` | `scaleMessageDisplayStateMachine` |
| `screen/scaleMessageTimeElapsed` | 時間: `S-244` ・ `SE-3` | — | `scaleMessageDisplayStateMachine` |
| `screen/screenLanguageChosen` | 入力: `IC-21` ・ `FR-038` | `screenLanguage` | 根 |
| `screen/helpLanguageChosen` | 入力: `IC-128` ・ `FR-038` | `helpLanguage` | 根 |
| `screen/themePreferenceChosen` | 入力: `IC-16` ・ `FR-039` | `themePreference` | 根 |
| `screen/propertiesPanelWidthPxSettled` | 入力（プロパティパネルの境界を離した）: `GR-22` ・ `IN-1` ・ `FR-052` | `propertiesPanelWidthPx` | 根 |
| `screen/progressMarkerPressed` | 入力（進捗ステータスマークの押下が離れた（`GA-18`）。押下の最中には送らない —— 副作用の書き込みが `WS-2` に拒まれる）: `GA-18` ・ `FR-107` ・ `PV-4` ・ `PV-5` | `taskUid` ／ `rememberedActual`（画面は `PV-4`・`PV-5` で外した実績を覚え、`PV-1`・`PV-5` で `actualToRestore` に渡す。） ／ `writes`（文書に書く命令。入力の翻訳係が作る。書くものが無ければ空） | 根 |
| `screen/hintTargetChanged` | 入力: `EZ-2` ・ `EZ-6` ・ `FR-037` ・ `IN-3` | — | `tooltipDisplayStateMachine` |
| `screen/searchEntryPressed` | 入力: `IC-117` ・ `SK-24` | — | `searchWindowDisplayStateMachine` |
| `screen/searchWindowMinimizeToggled` | 入力（検索ウィンドウのタイトルバーの最小化の入口）: `IC-129` | — | `searchWindowDisplayStateMachine` |
| `screen/searchWindowMaximizeToggled` | 入力（検索ウィンドウのタイトルバーの最大化と元に戻す入口）: `IC-130` ・ `IC-131` | — | `searchWindowDisplayStateMachine` |
| `screen/searchWindowClosePressed` | 入力（検索ウィンドウの閉じる入口）: `IC-52` | — | `searchWindowDisplayStateMachine` |
| `screen/searchHitJumped` | 入力（検索の表の行を押して飛んだ）: `SJ-1` | — | `searchWindowDisplayStateMachine` |
| `screen/helpEntryPressed` | 入力: `IC-22` ・ `SK-13` | — | 根 ・ `helpDisplayStateMachine` |
| `screen/helpMinimizeToggled` | 入力（ヘルプのタイトルバーの最小化の入口）: `IC-129` | — | `helpDisplayStateMachine` |
| `screen/helpMaximizeToggled` | 入力（ヘルプのタイトルバーの最大化と元に戻す入口）: `IC-130` ・ `IC-131` | — | `helpDisplayStateMachine` |
| `screen/continuationMarkClicked` | 入力（続きマークを押して離した（動かさない））: `PE-12` ・ `EL-16` | `landedLink` ／ `landedTarget` | `landingMarkDisplayStateMachine` |
| `screen/landingMarkClearAsked` | 入力（印が出ているあいだの押下・キーの押下。見る位置と倍率だけを動かす操作と修飾キーだけの押下（EL-17 の ⭐）、印を付けた押下の 2 回目（EL-18）を除く。別の文書への置き換え（`IMPS-2376`）を反映したときも、呼び手が送る）: `EL-17` | — | `landingMarkDisplayStateMachine` |
| `screen/searchJumpLanded` | 入力（押して飛ぶ入口（SJ-1 のセル・FR-134 の行・RW-13 の修正案の行・PTL-16 の親の名・PR-37 / PR-38 の名）を押して離し、飛んで画面に出した。AM-16 が寄せたときも送る。SJ-8 で出せなかったときは送らない）: `SJ-10` ・ `AM-16` ・ `RW-13` | `landedTarget` ／ `landedRelatedTasks` | `landingMarkDisplayStateMachine` |
| `screen/fileDragEntered` | 入力（ファイルを持つドラッグ（`dataTransfer.types` に `Files`）がウィンドウに入った。ウィンドウの中の UI パーツから UI パーツへ移るだけのものは送らない）: `OP-17` | `isOpenAccepted` | `dropCueDisplayStateMachine` |
| `screen/fileDragLeft` | 入力（ファイルを持つドラッグがウィンドウの外へ出た、またはドロップした）: `OP-17` | — | `dropCueDisplayStateMachine` |
| `screen/baseTimeZoneChosen` | 入力（表示の基準タイムゾーンの選ぶ欄でタイムゾーンを選んだ。選んだだけでは当てない）: `FO-14` ・ `FR-156` | `chosenRegion`（`FR-156`。表 T-376 の種が標準時の行の鍵） ／ `isOtherThanShownBase`（`FR-156` ・ `S-574`。選んだタイムゾーンが、いまの見せる基準（`S-574`、空なら `AT-157`）と違うか） | `scheduleDataTimeZoneDraftStateMachine` |
| `screen/baseChangeEntryPressed` | 入力（答え 換算して適用する ／ 換算しない の 1 つを押した）: `FO-14` ・ `FR-156` | `chosenWay`（`keepGlobalTime`（換算して適用する）／ `keepLocalTime`（換算しない）） | `scheduleDataTimeZoneDraftStateMachine` |
| `screen/baseChangeCancelPressed` | 入力（答え キャンセル を押した）: `FO-14` ・ `FR-156` | — | `scheduleDataTimeZoneDraftStateMachine` |
| `screen/timeShiftAmountSettled` | 入力（タイムシフトの量の欄を確定した（`Enter` か欄を離れる）。確定しただけでは問わない）: `FO-16` ・ `IN-6` ・ `SK-19` | `shiftMinutes`（`FR-157`。正負の分） | `timeShiftDraftStateMachine` |
| `screen/timeShiftEntryPressed` | 入力: `IC-162` ・ `FR-157` | — | `timeShiftDraftStateMachine` |
| `screen/timeShiftApplied` | 副作用の結果（タイムシフトの書き込み（`CM-98`）が受け入れられた）: `FR-157` ・ `CM-98` | — | `timeShiftDraftStateMachine` |
| `screen/wholeScheduleShiftDateSettled` | 入力（全体日程シフトの新しい開始日の欄を確定した（`Enter` か欄を離れる）。確定しただけでは問わない）: `FO-17` ・ `IN-6` ・ `SK-19` | `newStartDate`（`FR-159` ・ `WH-2`。入れた新しい開始日（日だけ、`yyyy-mm-dd`）。空は空の字） | `wholeScheduleShiftDraftStateMachine` |
| `screen/wholeScheduleShiftEntryPressed` | 入力: `WH-12` ・ `FR-159` | — | `wholeScheduleShiftDraftStateMachine` |
| `screen/wholeScheduleShiftApplied` | 副作用の結果（全体日程シフトの書き込み（`CM-99`）が受け入れられた）: `FR-159` ・ `CM-99` | — | `wholeScheduleShiftDraftStateMachine` |
| `screen/calendarDraftEdited` | 入力（休日設定の入口を押した、または欄を確定した（`IN-6`）。呼び手が、直した後の下書きの全部を詰める —— `untouched` からはプロジェクトカレンダーから組んだ下書きに直しを当てたもの）: `IC-133` ・ `IC-134` ・ `IC-135` ・ `IC-136` ・ `IC-137` ・ `IC-163` ・ `IC-164` ・ `IC-165` ・ `WC-4` | `calendarDraft`（`WC-2` ・ `WC-3` ・ `WC-4` ・ `WC-8`。直した後の下書きの全部） | `calendarDraftStateMachine` |
| `screen/calendarApplyEntryPressed` | 入力: `IC-138` ・ `WC-7` | — | `calendarDraftStateMachine` |
| `screen/holidaySettingsWindowClosed` | 入力（休日設定ウィンドウを閉じた —— タイトルバーの `IC-52` か、`Esc` が `IN-4` の開いているウィンドウの段（`RG-16`）で休日設定ウィンドウを閉じた）: `IC-52` ・ `IN-4` | — | `calendarDraftStateMachine` ・ `holidaySettingsWindowDisplayStateMachine` |
| `screen/documentReplacedByOpenOrNew` | 副作用の結果（文書を置き換えて開いた（`RD-4`）か、新しく始めた（`RD-7`）差し替えが受け入れられた。「元に戻す」・やり直し・合流と重ね・画面と `Agent API` の書き込みでは送らない —— 領域 `notifications` の同じ鍵（書き込みの毎巡）とは別の出来事である）: `RD-4` ・ `RD-7` | — | `scheduleDataTimeZoneDraftStateMachine` ・ `timeShiftDraftStateMachine` ・ `wholeScheduleShiftDraftStateMachine` ・ `calendarDraftStateMachine` |
| `screen/documentReplacedByAnother` | 副作用の結果（別の文書への置き換え（`IMPS-2376`）を文書に反映した。読み直しでは送らない（`IMPS-2379`））: `FR-081` ・ `FR-107` | — | 根 |
| `screen/delayDiagnosisRunAsked` | 入力（診断を始める、またはやり直す —— 窓が閉じているときの `IC-107`、窓の `IC-168`、AI の `AM-31`、遅延診断レポートの表で日程抽出している文書が開いたとき（`OP-18`）。シェルが送る）: `IC-107` ・ `IC-168` ・ `AM-31` ・ `OP-18` | — | `delayDiagnosisDisplayStateMachine` |
| `screen/delayDiagnosisEnded` | 入力（診断の表示を終える —— 診断を出している間の `IC-40`と、遅延診断レポートの表で日程抽出していない文書に差し替えたとき（`OP-18`）。シェルが送る）: `IC-40` ・ `OP-18` | — | `delayDiagnosisDisplayStateMachine` |
| `screen/delayDiagnosisReportWindowOpened` | 入力（遅延診断レポートの窓を開く —— 診断を始めた・やり直したとき、出している診断のマークを押して行へ送ったとき（`RW-19`）。シェルが送る）: `IC-107` ・ `IC-168` ・ `RW-19` ・ `AM-31` ・ `OP-18` | — | `delayDiagnosisReportWindowDisplayStateMachine` |
| `screen/delayDiagnosisReportWindowMinimizeToggled` | 入力（遅延診断レポートの窓のタイトルバーの最小化の入口。最小化した窓を元に戻すとき（`IC-168`・`RW-19`）と、日程抽出が入って最小化で開くとき（`OP-18`）もシェルが送る）: `IC-129` | — | `delayDiagnosisReportWindowDisplayStateMachine` |
| `screen/delayDiagnosisReportWindowMaximizeToggled` | 入力（遅延診断レポートの窓のタイトルバーの最大化・元に戻すの入口。表の行から飛んで最大化を元に戻すとき（`SJ-3`）もシェルが送る）: `IC-130` ・ `IC-131` | — | `delayDiagnosisReportWindowDisplayStateMachine` |
| `screen/delayDiagnosisReportWindowClosed` | 入力（遅延診断レポートの窓を閉じる —— 窓の `IC-52`、窓が開いているときの `IC-107`、診断の表示を終えたとき、AI の `AM-33`。シェルが送る）: `IC-52` ・ `IC-107` ・ `IC-40` ・ `AM-33` | — | `delayDiagnosisReportWindowDisplayStateMachine` |
| `screen/resourceListWindowOpened` | 入力（担当リストのウィンドウを開く —— 担当リストの外で押した `IC-62`、担当リストの表の日程抽出が入って開くとき（`OP-18`）。シェルが送る）: `IC-62` ・ `OP-18` | — | `resourceListWindowDisplayStateMachine` |
| `screen/resourceListWindowMinimizeToggled` | 入力（担当リストのウィンドウのタイトルバーの最小化の入口。最小化したウィンドウを `IC-62` で元に戻すときと、日程抽出が入って最小化で開くとき（`OP-18`）もシェルが送る）: `IC-129` | — | `resourceListWindowDisplayStateMachine` |
| `screen/resourceListWindowMaximizeToggled` | 入力（担当リストのウィンドウのタイトルバーの最大化・元に戻すの入口）: `IC-130` ・ `IC-131` | — | `resourceListWindowDisplayStateMachine` |
| `screen/resourceListWindowClosed` | 入力（担当リストのウィンドウの閉じる入口）: `IC-52` | — | `resourceListWindowDisplayStateMachine` |
| `screen/holidaySettingsWindowOpened` | 入力（休日設定ウィンドウを開く `IC-132`）: `IC-132` | — | `holidaySettingsWindowDisplayStateMachine` |
| `screen/holidaySettingsWindowMinimizeToggled` | 入力（休日設定ウィンドウのタイトルバーの最小化の入口。最小化したウィンドウを `IC-132` で元に戻すときもシェルが送る）: `IC-129` | — | `holidaySettingsWindowDisplayStateMachine` |
| `screen/holidaySettingsWindowMaximizeToggled` | 入力（休日設定ウィンドウのタイトルバーの最大化・元に戻すの入口）: `IC-130` ・ `IC-131` | — | `holidaySettingsWindowDisplayStateMachine` |
| `screen/parentTaskLinksToggled` | 入力（親タスク表示の入口）: `IC-141` | — | `parentTaskLinksDisplayStateMachine` |

### 画面の値のガード

升が名で引くガードと、その条件（本書の頭の「ガードの条件の書き方」で書く）。

| ガード | 条件 | 根拠 |
| --- | --- | --- |
| `hasCalendarDraftRefusal` | `calendarDraftRefusals(calendarDraftStateMachine.calendarDraft).length > 0` | `WC-10` ・ `WC-7` |
| `hasChoice` | <code>event.subject.selection.items.length &gt; 0 &#124;&#124; event.subject.taskGroupIds.length &gt; 0</code> | `FR-072` |
| `hasDaysToPlace` | `event.hasDaysToPlace`（画面の中央（`Task Group Lanes` の横の中点）に置く日付があるかは、呼び手が判じて運ぶ） | `DC-1` |
| `hasSurfaceOrConfirmation` | `event.hasSurfaceOrConfirmation`（`Enter` の時点で面か問いが立っているかは、呼び手が判じて運ぶ） | `SK-19` ・ `FR-070` |
| `hasUnsettledEntry` | `event.hasUnsettledEntry`（`Enter` の時点で確定していないその場の編集があるかは、呼び手が判じて運ぶ） | `SK-19` |
| `isAnotherSurface` | `in(dialogDisplayStateMachine.open) && dialogDisplayStateMachine.surfaceName != event.surfaceName` | `S-99g` |
| `isFlowAwaitingAnswer` | `dialogDisplayStateMachine.surfaceName in ['U-56', 'U-61', 'U-72', 'U-73']` | `OP-3` ・ `U-56` ・ `U-61` ・ `U-72` ・ `U-73` ・ `RS-27` |
| `isFullScreen` | `event.isFullScreen` | `FR-071` |
| `isHelpTarget` | `event.target == 'helpWindow'` | `IC-52` ・ `FR-036` |
| `isNewStartDateEmpty` | `event.newStartDate == ''` | `FO-17` ・ `WH-12` |
| `isOpenAccepted` | `event.isOpenAccepted`（いまファイルを開けるか（領域 `fileFlow` の `fileOperationStateMachine.idle` で、問いが立っていない）は、呼び手が判じて運ぶ） | `OP-17` |
| `isOtherThanShownBase` | `event.isOtherThanShownBase`（選んだタイムゾーンが、いまの見せる基準と違うかは、呼び手が判じて運ぶ） | `FO-14` |
| `isPanelTarget` | `event.target == 'panel'` | `IC-52` ・ `FR-072` |
| `isProceeding` | `event.isProceeding` | `WM-6` ・ `WM-9` ・ `AG-14` |
| `isRungArmed` | `event.rung == 'armed'` | `IN-4` ・ `FR-016` |
| `isRungDelayDiagnosisReport` | `event.rung == 'delayDiagnosisReport'` | `IN-4` ・ `RW-1` |
| `isRungDualCursor` | `event.rung == 'dualCursorMode'` | `IN-4` ・ `DC-7` |
| `isRungHelp` | `event.rung == 'helpWindow'` | `IN-4` ・ `HN-2` |
| `isRungPropertiesPanel` | `event.rung == 'propertiesPanel'` | `IN-4` |
| `isRungResourceList` | `event.rung == 'resourceList'` | `IN-4` ・ `RO-1` |
| `isRungSearchWindow` | `event.rung == 'searchWindow'` | `IN-4` ・ `SV-14` |
| `isRungSurface` | `event.rung == 'surface'` | `IN-4` |
| `isRungTooltip` | `event.rung == 'tooltip'` | `IN-4` ・ `IN-3` |
| `isSameArm` | <code>event.armKind == 'taskShapeArmed' &amp;&amp; in(armModeStateMachine.armed.taskShapeArmed) &amp;&amp; event.shapeKind == armModeStateMachine.shapeKind &#124;&#124; event.armKind == 'milestoneShapeArmed' &amp;&amp; in(armModeStateMachine.armed.milestoneShapeArmed) &amp;&amp; event.glyph == armModeStateMachine.glyph &#124;&#124; event.armKind == 'dependencyArmed' &amp;&amp; in(armModeStateMachine.armed.dependencyArmed) &#124;&#124; event.armKind == 'commentBoxArmed' &amp;&amp; in(armModeStateMachine.armed.commentBoxArmed) &#124;&#124; event.armKind == 'highlightBoxArmed' &amp;&amp; in(armModeStateMachine.armed.highlightBoxArmed) &#124;&#124; event.armKind == 'parentTaskArmed' &amp;&amp; in(armModeStateMachine.armed.parentTaskArmed)</code>（押した入口が、いま構えている入口そのもの —— 種類が同じで、形（`shapeKind`）・記号（`glyph`）を運ぶ種類ではそれも同じ） | `SP-4` ・ `FR-016` ・ `PTL-2` |
| `isShiftZero` | `event.shiftMinutes == 0` | `FO-16` ・ `FR-157` |
| `isSurfaceTarget` | `event.target == 'surface'` | `IC-52` |
| `isWatermarkUnlockSurface` | `dialogDisplayStateMachine.surfaceName == 'U-60'` | `U-60` ・ `WM-6` |
| `isRelayDialogSurface` | `dialogDisplayStateMachine.surfaceName == 'U-69'` | `U-69` ・ `AG-14` |

### 根 `screen` の値

運ぶ値: `screenLanguage` ／ `helpLanguage` ／ `rememberedActuals` ／ `themePreference` ／ `guideCursorMode` ／ `propertiesPanelWidthPx`。  
根拠: `CP-36` ・ `S-99` ・ `S-434` ・ `PV-4` ・ `S-72` ・ `S-66` ・ `S-171`。

| 出来事 | `screen` |
| --- | --- |
| `screen/screenLanguageChosen` | → 自己 / `storeScreenLanguage`（`screenLanguage` を書き換える） |
| `screen/helpLanguageChosen` | → 自己 / `writeHelpLanguage`（`helpLanguage` を書き換える。残さない） |
| `screen/progressMarkerPressed` | → 自己 / `writeProgressStep`（画面は `CM-15` の結果で `rememberedActuals` を更新し、`writes` だけを文書に反映する。） |
| `screen/documentReplacedByAnother` | → 自己（`rememberedActuals` を空にする（`IMPS-2379`）） |
| `screen/themePreferenceChosen` | → 自己 / `storeThemePreference`（`themePreference` を書き換える） |
| `screen/guideCursorEntryPressed` | → 自己 / `storeGuideCursorMode`（`guideCursorMode` を書き換える） |
| `screen/propertiesPanelWidthPxSettled` | → 自己 / `storePropertiesPanelWidthPx`（`propertiesPanelWidthPx` を書き換える） |
| `screen/helpEntryPressed` | → 自己 [`helpDisplayStateMachine.hidden` にいる]（`helpLanguage` に `screenLanguage` を写す —— ヘルプを開くたびに、画面の言語から始める。残すのは升の副作用 `seedHelpLanguage`）<br>それ以外 → — |
| `screen/dualCursorEntryPressed` | → 自己 [`dualCursorModeStateMachine.off` にいる & `hasDaysToPlace`（`event.hasDaysToPlace`）]（`guideCursorMode` を `'none'` に書き換える —— 本モードに入るとき、ガイドカーソルを消す。残すのは升の副作用 `storePlacedDualCursorClearingGuide`）<br>それ以外 → — |

**図 F-026 — 画面の値の状態遷移**

ステートマシンごとに 1 つの図に分け、そのステートマシンの節に置く。ステートマシンどうしは直交する。  
図は UML のステートマシン図である —— 矢印のラベルは「出来事 [ガード] / 副作用」、同じ 2 つの状態を結ぶ遷移は 1 本の矢印に 1 行ずつ並べる。ガードは名で書き、条件は同じ領域のガードの一覧が持つ。  
行き先が運ぶ値で決まる升は選択の擬似状態（◇）で分ける。entry ／ exit は状態の箱の中に書く。  
⭐ 遷移の全数は 表 T-280 の状態遷移表が持つ。図と表はどちらも原稿から刷る。

### ステートマシン `armModeStateMachine`

[![armModeStateMachine](fig-sm-armModeStateMachine.svg)](fig-sm-armModeStateMachine.svg)

| 出来事 | `notArmed` | `armed.taskShapeArmed` | `armed.milestoneShapeArmed` | `armed.dependencyArmed` | `armed.commentBoxArmed` | `armed.highlightBoxArmed` | `armed.parentTaskArmed` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `screen/escapePressed` | — | → `notArmed` [`isRungArmed`（`event.rung == 'armed'`）]<br>それ以外 → —（親 `armed` の升） | → `notArmed` [`isRungArmed`（`event.rung == 'armed'`）]<br>それ以外 → —（親 `armed` の升） | → `notArmed` [`isRungArmed`（`event.rung == 'armed'`）]<br>それ以外 → —（親 `armed` の升） | → `notArmed` [`isRungArmed`（`event.rung == 'armed'`）]<br>それ以外 → —（親 `armed` の升） | → `notArmed` [`isRungArmed`（`event.rung == 'armed'`）]<br>それ以外 → —（親 `armed` の升） | → `notArmed` [`isRungArmed`（`event.rung == 'armed'`）]<br>それ以外 → —（親 `armed` の升） |
| `screen/armEntryPressed` | → `armed.{armKind}` | → `notArmed` [`isSameArm`（<code>event.armKind == 'taskShapeArmed' &amp;&amp; in(armModeStateMachine.armed.taskShapeArmed) &amp;&amp; event.shapeKind == armModeStateMachine.shapeKind &#124;&#124; event.armKind == 'milestoneShapeArmed' &amp;&amp; in(armModeStateMachine.armed.milestoneShapeArmed) &amp;&amp; event.glyph == armModeStateMachine.glyph &#124;&#124; event.armKind == 'dependencyArmed' &amp;&amp; in(armModeStateMachine.armed.dependencyArmed) &#124;&#124; event.armKind == 'commentBoxArmed' &amp;&amp; in(armModeStateMachine.armed.commentBoxArmed) &#124;&#124; event.armKind == 'highlightBoxArmed' &amp;&amp; in(armModeStateMachine.armed.highlightBoxArmed) &#124;&#124; event.armKind == 'parentTaskArmed' &amp;&amp; in(armModeStateMachine.armed.parentTaskArmed)</code>）]<br>→ `armed.{armKind}` [not `isSameArm`（<code>event.armKind == 'taskShapeArmed' &amp;&amp; in(armModeStateMachine.armed.taskShapeArmed) &amp;&amp; event.shapeKind == armModeStateMachine.shapeKind &#124;&#124; event.armKind == 'milestoneShapeArmed' &amp;&amp; in(armModeStateMachine.armed.milestoneShapeArmed) &amp;&amp; event.glyph == armModeStateMachine.glyph &#124;&#124; event.armKind == 'dependencyArmed' &amp;&amp; in(armModeStateMachine.armed.dependencyArmed) &#124;&#124; event.armKind == 'commentBoxArmed' &amp;&amp; in(armModeStateMachine.armed.commentBoxArmed) &#124;&#124; event.armKind == 'highlightBoxArmed' &amp;&amp; in(armModeStateMachine.armed.highlightBoxArmed) &#124;&#124; event.armKind == 'parentTaskArmed' &amp;&amp; in(armModeStateMachine.armed.parentTaskArmed)</code>）]（親 `armed` の升） | → `notArmed` [`isSameArm`（<code>event.armKind == 'taskShapeArmed' &amp;&amp; in(armModeStateMachine.armed.taskShapeArmed) &amp;&amp; event.shapeKind == armModeStateMachine.shapeKind &#124;&#124; event.armKind == 'milestoneShapeArmed' &amp;&amp; in(armModeStateMachine.armed.milestoneShapeArmed) &amp;&amp; event.glyph == armModeStateMachine.glyph &#124;&#124; event.armKind == 'dependencyArmed' &amp;&amp; in(armModeStateMachine.armed.dependencyArmed) &#124;&#124; event.armKind == 'commentBoxArmed' &amp;&amp; in(armModeStateMachine.armed.commentBoxArmed) &#124;&#124; event.armKind == 'highlightBoxArmed' &amp;&amp; in(armModeStateMachine.armed.highlightBoxArmed) &#124;&#124; event.armKind == 'parentTaskArmed' &amp;&amp; in(armModeStateMachine.armed.parentTaskArmed)</code>）]<br>→ `armed.{armKind}` [not `isSameArm`（<code>event.armKind == 'taskShapeArmed' &amp;&amp; in(armModeStateMachine.armed.taskShapeArmed) &amp;&amp; event.shapeKind == armModeStateMachine.shapeKind &#124;&#124; event.armKind == 'milestoneShapeArmed' &amp;&amp; in(armModeStateMachine.armed.milestoneShapeArmed) &amp;&amp; event.glyph == armModeStateMachine.glyph &#124;&#124; event.armKind == 'dependencyArmed' &amp;&amp; in(armModeStateMachine.armed.dependencyArmed) &#124;&#124; event.armKind == 'commentBoxArmed' &amp;&amp; in(armModeStateMachine.armed.commentBoxArmed) &#124;&#124; event.armKind == 'highlightBoxArmed' &amp;&amp; in(armModeStateMachine.armed.highlightBoxArmed) &#124;&#124; event.armKind == 'parentTaskArmed' &amp;&amp; in(armModeStateMachine.armed.parentTaskArmed)</code>）]（親 `armed` の升） | → `notArmed` [`isSameArm`（<code>event.armKind == 'taskShapeArmed' &amp;&amp; in(armModeStateMachine.armed.taskShapeArmed) &amp;&amp; event.shapeKind == armModeStateMachine.shapeKind &#124;&#124; event.armKind == 'milestoneShapeArmed' &amp;&amp; in(armModeStateMachine.armed.milestoneShapeArmed) &amp;&amp; event.glyph == armModeStateMachine.glyph &#124;&#124; event.armKind == 'dependencyArmed' &amp;&amp; in(armModeStateMachine.armed.dependencyArmed) &#124;&#124; event.armKind == 'commentBoxArmed' &amp;&amp; in(armModeStateMachine.armed.commentBoxArmed) &#124;&#124; event.armKind == 'highlightBoxArmed' &amp;&amp; in(armModeStateMachine.armed.highlightBoxArmed) &#124;&#124; event.armKind == 'parentTaskArmed' &amp;&amp; in(armModeStateMachine.armed.parentTaskArmed)</code>）]<br>→ `armed.{armKind}` [not `isSameArm`（<code>event.armKind == 'taskShapeArmed' &amp;&amp; in(armModeStateMachine.armed.taskShapeArmed) &amp;&amp; event.shapeKind == armModeStateMachine.shapeKind &#124;&#124; event.armKind == 'milestoneShapeArmed' &amp;&amp; in(armModeStateMachine.armed.milestoneShapeArmed) &amp;&amp; event.glyph == armModeStateMachine.glyph &#124;&#124; event.armKind == 'dependencyArmed' &amp;&amp; in(armModeStateMachine.armed.dependencyArmed) &#124;&#124; event.armKind == 'commentBoxArmed' &amp;&amp; in(armModeStateMachine.armed.commentBoxArmed) &#124;&#124; event.armKind == 'highlightBoxArmed' &amp;&amp; in(armModeStateMachine.armed.highlightBoxArmed) &#124;&#124; event.armKind == 'parentTaskArmed' &amp;&amp; in(armModeStateMachine.armed.parentTaskArmed)</code>）]（親 `armed` の升） | → `notArmed` [`isSameArm`（<code>event.armKind == 'taskShapeArmed' &amp;&amp; in(armModeStateMachine.armed.taskShapeArmed) &amp;&amp; event.shapeKind == armModeStateMachine.shapeKind &#124;&#124; event.armKind == 'milestoneShapeArmed' &amp;&amp; in(armModeStateMachine.armed.milestoneShapeArmed) &amp;&amp; event.glyph == armModeStateMachine.glyph &#124;&#124; event.armKind == 'dependencyArmed' &amp;&amp; in(armModeStateMachine.armed.dependencyArmed) &#124;&#124; event.armKind == 'commentBoxArmed' &amp;&amp; in(armModeStateMachine.armed.commentBoxArmed) &#124;&#124; event.armKind == 'highlightBoxArmed' &amp;&amp; in(armModeStateMachine.armed.highlightBoxArmed) &#124;&#124; event.armKind == 'parentTaskArmed' &amp;&amp; in(armModeStateMachine.armed.parentTaskArmed)</code>）]<br>→ `armed.{armKind}` [not `isSameArm`（<code>event.armKind == 'taskShapeArmed' &amp;&amp; in(armModeStateMachine.armed.taskShapeArmed) &amp;&amp; event.shapeKind == armModeStateMachine.shapeKind &#124;&#124; event.armKind == 'milestoneShapeArmed' &amp;&amp; in(armModeStateMachine.armed.milestoneShapeArmed) &amp;&amp; event.glyph == armModeStateMachine.glyph &#124;&#124; event.armKind == 'dependencyArmed' &amp;&amp; in(armModeStateMachine.armed.dependencyArmed) &#124;&#124; event.armKind == 'commentBoxArmed' &amp;&amp; in(armModeStateMachine.armed.commentBoxArmed) &#124;&#124; event.armKind == 'highlightBoxArmed' &amp;&amp; in(armModeStateMachine.armed.highlightBoxArmed) &#124;&#124; event.armKind == 'parentTaskArmed' &amp;&amp; in(armModeStateMachine.armed.parentTaskArmed)</code>）]（親 `armed` の升） | → `notArmed` [`isSameArm`（<code>event.armKind == 'taskShapeArmed' &amp;&amp; in(armModeStateMachine.armed.taskShapeArmed) &amp;&amp; event.shapeKind == armModeStateMachine.shapeKind &#124;&#124; event.armKind == 'milestoneShapeArmed' &amp;&amp; in(armModeStateMachine.armed.milestoneShapeArmed) &amp;&amp; event.glyph == armModeStateMachine.glyph &#124;&#124; event.armKind == 'dependencyArmed' &amp;&amp; in(armModeStateMachine.armed.dependencyArmed) &#124;&#124; event.armKind == 'commentBoxArmed' &amp;&amp; in(armModeStateMachine.armed.commentBoxArmed) &#124;&#124; event.armKind == 'highlightBoxArmed' &amp;&amp; in(armModeStateMachine.armed.highlightBoxArmed) &#124;&#124; event.armKind == 'parentTaskArmed' &amp;&amp; in(armModeStateMachine.armed.parentTaskArmed)</code>）]<br>→ `armed.{armKind}` [not `isSameArm`（<code>event.armKind == 'taskShapeArmed' &amp;&amp; in(armModeStateMachine.armed.taskShapeArmed) &amp;&amp; event.shapeKind == armModeStateMachine.shapeKind &#124;&#124; event.armKind == 'milestoneShapeArmed' &amp;&amp; in(armModeStateMachine.armed.milestoneShapeArmed) &amp;&amp; event.glyph == armModeStateMachine.glyph &#124;&#124; event.armKind == 'dependencyArmed' &amp;&amp; in(armModeStateMachine.armed.dependencyArmed) &#124;&#124; event.armKind == 'commentBoxArmed' &amp;&amp; in(armModeStateMachine.armed.commentBoxArmed) &#124;&#124; event.armKind == 'highlightBoxArmed' &amp;&amp; in(armModeStateMachine.armed.highlightBoxArmed) &#124;&#124; event.armKind == 'parentTaskArmed' &amp;&amp; in(armModeStateMachine.armed.parentTaskArmed)</code>）]（親 `armed` の升） | → `notArmed` [`isSameArm`（<code>event.armKind == 'taskShapeArmed' &amp;&amp; in(armModeStateMachine.armed.taskShapeArmed) &amp;&amp; event.shapeKind == armModeStateMachine.shapeKind &#124;&#124; event.armKind == 'milestoneShapeArmed' &amp;&amp; in(armModeStateMachine.armed.milestoneShapeArmed) &amp;&amp; event.glyph == armModeStateMachine.glyph &#124;&#124; event.armKind == 'dependencyArmed' &amp;&amp; in(armModeStateMachine.armed.dependencyArmed) &#124;&#124; event.armKind == 'commentBoxArmed' &amp;&amp; in(armModeStateMachine.armed.commentBoxArmed) &#124;&#124; event.armKind == 'highlightBoxArmed' &amp;&amp; in(armModeStateMachine.armed.highlightBoxArmed) &#124;&#124; event.armKind == 'parentTaskArmed' &amp;&amp; in(armModeStateMachine.armed.parentTaskArmed)</code>）]<br>→ `armed.{armKind}` [not `isSameArm`（<code>event.armKind == 'taskShapeArmed' &amp;&amp; in(armModeStateMachine.armed.taskShapeArmed) &amp;&amp; event.shapeKind == armModeStateMachine.shapeKind &#124;&#124; event.armKind == 'milestoneShapeArmed' &amp;&amp; in(armModeStateMachine.armed.milestoneShapeArmed) &amp;&amp; event.glyph == armModeStateMachine.glyph &#124;&#124; event.armKind == 'dependencyArmed' &amp;&amp; in(armModeStateMachine.armed.dependencyArmed) &#124;&#124; event.armKind == 'commentBoxArmed' &amp;&amp; in(armModeStateMachine.armed.commentBoxArmed) &#124;&#124; event.armKind == 'highlightBoxArmed' &amp;&amp; in(armModeStateMachine.armed.highlightBoxArmed) &#124;&#124; event.armKind == 'parentTaskArmed' &amp;&amp; in(armModeStateMachine.armed.parentTaskArmed)</code>）]（親 `armed` の升） |
| `screen/dualCursorEntryPressed` | — | → `notArmed` [`dualCursorModeStateMachine.off` にいる & `hasDaysToPlace`（`event.hasDaysToPlace`）]<br>それ以外 → —（親 `armed` の升） | → `notArmed` [`dualCursorModeStateMachine.off` にいる & `hasDaysToPlace`（`event.hasDaysToPlace`）]<br>それ以外 → —（親 `armed` の升） | → `notArmed` [`dualCursorModeStateMachine.off` にいる & `hasDaysToPlace`（`event.hasDaysToPlace`）]<br>それ以外 → —（親 `armed` の升） | → `notArmed` [`dualCursorModeStateMachine.off` にいる & `hasDaysToPlace`（`event.hasDaysToPlace`）]<br>それ以外 → —（親 `armed` の升） | → `notArmed` [`dualCursorModeStateMachine.off` にいる & `hasDaysToPlace`（`event.hasDaysToPlace`）]<br>それ以外 → —（親 `armed` の升） | → `notArmed` [`dualCursorModeStateMachine.off` にいる & `hasDaysToPlace`（`event.hasDaysToPlace`）]<br>それ以外 → —（親 `armed` の升） |

- `armModeStateMachine.notArmed` —— 初期。根拠 `AR-1`
- `armModeStateMachine.armed` —— 根拠 `FR-016` ・ `IN-4`
- `armModeStateMachine.armed.taskShapeArmed` —— 親 `armModeStateMachine.armed`。運ぶ値 `shapeKind`（`SH-1` ・ `SH-2` ・ `SH-3` ・ `SH-4`）。根拠 `AR-2` ・ `IC-23` ・ `IC-24` ・ `IC-25` ・ `IC-26`
- `armModeStateMachine.armed.milestoneShapeArmed` —— 親 `armModeStateMachine.armed`。運ぶ値 `glyph`（`SH-5`）。根拠 `AR-3` ・ `IC-27`
- `armModeStateMachine.armed.dependencyArmed` —— 親 `armModeStateMachine.armed`。根拠 `AR-4` ・ `IC-61`
- `armModeStateMachine.armed.commentBoxArmed` —— 親 `armModeStateMachine.armed`。根拠 `AR-5` ・ `IC-35`
- `armModeStateMachine.armed.highlightBoxArmed` —— 親 `armModeStateMachine.armed`。根拠 `AR-6` ・ `IC-36`
- `armModeStateMachine.armed.parentTaskArmed` —— 親 `armModeStateMachine.armed`。根拠 `AR-7` ・ `IC-142`

表に無い出来事は `armModeStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 21（葉の状態 7 × 出来事 3）、ガードの枝ごとに数えて 39。

### ステートマシン `paletteDisplayStateMachine`

[![paletteDisplayStateMachine](fig-sm-paletteDisplayStateMachine.svg)](fig-sm-paletteDisplayStateMachine.svg)

| 出来事 | `shown.expanded` | `shown.minimized` | `hidden` |
| --- | --- | --- | --- |
| `screen/paletteToggled` | → `hidden`（親 `shown` の升） | → `hidden`（親 `shown` の升） | → `shown` |
| `screen/paletteMinimizeToggled` | → `shown.minimized` | → `shown.expanded` | — |

- `paletteDisplayStateMachine.shown` —— 初期。根拠 `S-99e`
- `paletteDisplayStateMachine.shown.expanded` —— 初期。親 `paletteDisplayStateMachine.shown`。根拠 `S-200` ・ `FR-053`
- `paletteDisplayStateMachine.shown.minimized` —— 親 `paletteDisplayStateMachine.shown`。根拠 `S-200` ・ `IC-75`
- `paletteDisplayStateMachine.hidden` —— 根拠 `S-99e`

表に無い出来事は `paletteDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 6（葉の状態 3 × 出来事 2）、ガードの枝ごとに数えて 6。

### ステートマシン `milestoneListDisplayStateMachine`

[![milestoneListDisplayStateMachine](fig-sm-milestoneListDisplayStateMachine.svg)](fig-sm-milestoneListDisplayStateMachine.svg)

| 出来事 | `closed` | `open` |
| --- | --- | --- |
| `screen/milestoneListToggled` | → `open` | → `closed` |

- `milestoneListDisplayStateMachine.closed` —— 初期。根拠 `S-142` ・ `FR-053`
- `milestoneListDisplayStateMachine.open` —— 根拠 `S-142` ・ `IC-50`

表に無い出来事は `milestoneListDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 2（葉の状態 2 × 出来事 1）、ガードの枝ごとに数えて 2。

### ステートマシン `fullScreenModeStateMachine`

[![fullScreenModeStateMachine](fig-sm-fullScreenModeStateMachine.svg)](fig-sm-fullScreenModeStateMachine.svg)

| 出来事 | `normal` | `full` |
| --- | --- | --- |
| `screen/fullScreenEntryPressed` | → 自己 / `askBrowserForFullScreen` | → 自己 / `askBrowserForFullScreen` |
| `screen/fullScreenChanged` | → `full` [`isFullScreen`（`event.isFullScreen`）]<br>それ以外 → — | → `normal` [not `isFullScreen`（`event.isFullScreen`）]<br>それ以外 → — |

- `fullScreenModeStateMachine.normal` —— 初期。根拠 `S-99f`
- `fullScreenModeStateMachine.full` —— 根拠 `S-99f` ・ `FR-071`

表に無い出来事は `fullScreenModeStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 4（葉の状態 2 × 出来事 2）、ガードの枝ごとに数えて 6。

### ステートマシン `dialogDisplayStateMachine`

[![dialogDisplayStateMachine](fig-sm-dialogDisplayStateMachine.svg)](fig-sm-dialogDisplayStateMachine.svg)

| 出来事 | `closed` | `open` |
| --- | --- | --- |
| `screen/surfaceEntryPressed` | → `open` | → 自己 [`isAnotherSurface`（`in(dialogDisplayStateMachine.open) && dialogDisplayStateMachine.surfaceName != event.surfaceName`） & not `isFlowAwaitingAnswer`（`dialogDisplayStateMachine.surfaceName in ['U-56', 'U-61', 'U-72', 'U-73']`）] / `tellFlowSurfaceClosed`（開いている面を閉じて、押した入口の面に差し替える。`surfaceName` を書き換える）<br>→ 自己 [`isAnotherSurface`（`in(dialogDisplayStateMachine.open) && dialogDisplayStateMachine.surfaceName != event.surfaceName`） & `isFlowAwaitingAnswer`（`dialogDisplayStateMachine.surfaceName in ['U-56', 'U-61', 'U-72', 'U-73']`）] / `raiseNotification`（`RS-27`）（ファイルの道の答えを待つ面（`flowSurfaceAnswered` で答える `U-56`・`U-61`・`U-72`・`U-73`）は差し替えない。押した入口が効かない理由として運ぶ）<br>それ以外 → — |
| `screen/surfaceRaisedByFlow` | → `open` | → 自己 [`isAnotherSurface`（`in(dialogDisplayStateMachine.open) && dialogDisplayStateMachine.surfaceName != event.surfaceName`） & not `isFlowAwaitingAnswer`（`dialogDisplayStateMachine.surfaceName in ['U-56', 'U-61', 'U-72', 'U-73']`）] / `tellFlowSurfaceClosed`（開く道が立てる面も、開いている面を差し替える。答えを待つ面が開いているあいだ、開く道は次の面を立てない）<br>それ以外 → — |
| `screen/flowSurfaceAnswered` | — | → `closed`（`tellFlowSurfaceClosed` を返さない —— 答えた後に「閉じた」が戻らない） |
| `screen/surfaceCloseAsked` | — | → `closed` [`isSurfaceTarget`（`event.target == 'surface'`）] / `tellFlowSurfaceClosed`<br>それ以外 → — |
| `screen/escapePressed` | — | → `closed` [`isRungSurface`（`event.rung == 'surface'`）] / `tellFlowSurfaceClosed`<br>それ以外 → — |
| `screen/watermarkEntryPressed` | → `open` [`watermarkDisplayStateMachine.shown` にいる]（`surfaceName` は `U-60`）<br>それ以外 → — | → 自己 [`watermarkDisplayStateMachine.shown` にいる & not `isWatermarkUnlockSurface`（`dialogDisplayStateMachine.surfaceName == 'U-60'`） & not `isFlowAwaitingAnswer`（`dialogDisplayStateMachine.surfaceName in ['U-56', 'U-61', 'U-72', 'U-73']`）] / `tellFlowSurfaceClosed`（開いている面を閉じて、押した入口の面に差し替える。`surfaceName` を書き換える（`U-60`））<br>→ 自己 [`watermarkDisplayStateMachine.shown` にいる & not `isWatermarkUnlockSurface`（`dialogDisplayStateMachine.surfaceName == 'U-60'`） & `isFlowAwaitingAnswer`（`dialogDisplayStateMachine.surfaceName in ['U-56', 'U-61', 'U-72', 'U-73']`）] / `raiseNotification`（`RS-27`）（ファイルの道の答えを待つ面（`flowSurfaceAnswered` で答える `U-56`・`U-61`・`U-72`・`U-73`）は差し替えない。押した入口が効かない理由として運ぶ）<br>それ以外 → — |
| `screen/watermarkUnlockAnswered` | — | → 自己 [`isWatermarkUnlockSurface`（`dialogDisplayStateMachine.surfaceName == 'U-60'`） & `isProceeding`（`event.isProceeding`）] / `matchWatermarkUnlock`<br>→ `closed` [`isWatermarkUnlockSurface`（`dialogDisplayStateMachine.surfaceName == 'U-60'`） & not `isProceeding`（`event.isProceeding`）]<br>それ以外 → — |
| `screen/watermarkUnlockMatched` | — | → `closed` [`watermarkDisplayStateMachine.shown` にいる & `isWatermarkUnlockSurface`（`dialogDisplayStateMachine.surfaceName == 'U-60'`）]<br>それ以外 → — |
| `screen/watermarkUnlockMismatched` | — | → 自己 [`isWatermarkUnlockSurface`（`dialogDisplayStateMachine.surfaceName == 'U-60'`）] / `raiseNotification`（`RS-41`）（面を閉じない）<br>それ以外 → — |
| `screen/relayDialogAsked` | → `open`（`surfaceName` は `U-69`） | → 自己 [not `isRelayDialogSurface`（`dialogDisplayStateMachine.surfaceName == 'U-69'`） & not `isFlowAwaitingAnswer`（`dialogDisplayStateMachine.surfaceName in ['U-56', 'U-61', 'U-72', 'U-73']`）] / `tellFlowSurfaceClosed`（開いている面を閉じて、窓に差し替える。`surfaceName` を書き換える（`U-69`））<br>→ 自己 [not `isRelayDialogSurface`（`dialogDisplayStateMachine.surfaceName == 'U-69'`） & `isFlowAwaitingAnswer`（`dialogDisplayStateMachine.surfaceName in ['U-56', 'U-61', 'U-72', 'U-73']`）] / `raiseNotification`（`RS-27`）（ファイルの道の答えを待つ面（`U-56`・`U-61`・`U-72`・`U-73`）は差し替えない。`Agent API` は有効のまま）<br>それ以外 → — |
| `screen/relayDialogAnswered` | — | → 自己 [`isRelayDialogSurface`（`dialogDisplayStateMachine.surfaceName == 'U-69'`） & `isProceeding`（`event.isProceeding`）] / `checkRelayAddress`（シェルが入力欄の文字を取次のアドレスの形と照らす）<br>→ `closed` [`isRelayDialogSurface`（`dialogDisplayStateMachine.surfaceName == 'U-69'`） & not `isProceeding`（`event.isProceeding`）]（キャンセル。`Agent API` は有効のまま、取次へ繋がない）<br>それ以外 → — |
| `screen/relayAddressMatched` | — | → `closed` [`isRelayDialogSurface`（`dialogDisplayStateMachine.surfaceName == 'U-69'`）]（シェルが `relayLinkCloseAsked` と、`isAimedByDialog` を真にした `relayLinkOpenAsked` を送る）<br>それ以外 → — |
| `screen/relayAddressMismatched` | — | → 自己 [`isRelayDialogSurface`（`dialogDisplayStateMachine.surfaceName == 'U-69'`）] / `raiseNotification`（`RS-99`）（窓を閉じない）<br>それ以外 → — |
| `screen/relayDialogWithdrawn` | — | → `closed` [`isRelayDialogSurface`（`dialogDisplayStateMachine.surfaceName == 'U-69'`）]（ほかの面が開いているときは受け流す。ほかの面を閉じない）<br>それ以外 → — |

- `dialogDisplayStateMachine.closed` —— 初期。根拠 `S-99g`
- `dialogDisplayStateMachine.open` —— 運ぶ値 `surfaceName`（`U-54` ・ `U-56` ・ `U-60` ・ `U-61` ・ `U-62` ・ `U-69` ・ `U-72` ・ `U-73`）。根拠 `S-99g` ・ `IC-52`

表に無い出来事は `dialogDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 28（葉の状態 2 × 出来事 14）、ガードの枝ごとに数えて 47。

### ステートマシン `watermarkDisplayStateMachine`

[![watermarkDisplayStateMachine](fig-sm-watermarkDisplayStateMachine.svg)](fig-sm-watermarkDisplayStateMachine.svg)

| 出来事 | `shown` | `hidden` |
| --- | --- | --- |
| `screen/watermarkEntryPressed` | — | → `shown` |
| `screen/watermarkUnlockMatched` | → `hidden` [`dialogDisplayStateMachine.open` にいる & `isWatermarkUnlockSurface`（`dialogDisplayStateMachine.surfaceName == 'U-60'`）]<br>それ以外 → — | — |

- `watermarkDisplayStateMachine.shown` —— 初期。根拠 `S-144`
- `watermarkDisplayStateMachine.hidden` —— 根拠 `WM-8`

表に無い出来事は `watermarkDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 4（葉の状態 2 × 出来事 2）、ガードの枝ごとに数えて 5。

### ステートマシン `propertiesPanelContentStateMachine`

[![propertiesPanelContentStateMachine](fig-sm-propertiesPanelContentStateMachine.svg)](fig-sm-propertiesPanelContentStateMachine.svg)

| 出来事 | `hidden` | `selectionDisplayed` | `documentSettingsDisplayed` |
| --- | --- | --- | --- |
| exit | — | — | / 出来事 `documentSettingsLeft` を起こす（どの出方でも、文書設定の下書きを捨てさせる） |
| `screen/surfaceCloseAsked` | — | → `hidden` [`isPanelTarget`（`event.target == 'panel'`）]<br>それ以外 → — | → `hidden` [`isPanelTarget`（`event.target == 'panel'`）]<br>それ以外 → — |
| `screen/escapePressed` | — | → `hidden` [`isRungPropertiesPanel`（`event.rung == 'propertiesPanel'`）]<br>それ以外 → — | → `hidden` [`isRungPropertiesPanel`（`event.rung == 'propertiesPanel'`）]<br>それ以外 → — |
| `screen/settingsEntryPressed` | → `documentSettingsDisplayed` | → `documentSettingsDisplayed` | → `hidden`（直前の選択物の有無を問わない） |
| `screen/propertiesOfChoiceAsked` | → `selectionDisplayed` | → 自己（`subject` を書き換える） | → `selectionDisplayed` |
| `screen/selectionMoved` | — | → 自己 [`hasChoice`（<code>event.subject.selection.items.length &gt; 0 &#124;&#124; event.subject.taskGroupIds.length &gt; 0</code>）]（`subject` を書き換える）<br>それ以外 → — | → `selectionDisplayed` [`hasChoice`（<code>event.subject.selection.items.length &gt; 0 &#124;&#124; event.subject.taskGroupIds.length &gt; 0</code>）]（`subject` を書き換える。設定を出していても、選んだものへ移る）<br>それ以外 → — |
| `screen/createdNameSettled` | → 自己 / `clearSelection` | → `hidden` / `clearSelection` | → `hidden` / `clearSelection` |
| `screen/settleKeyPressed` | — | → `hidden` [not `hasSurfaceOrConfirmation`（`event.hasSurfaceOrConfirmation`） & not `hasUnsettledEntry`（`event.hasUnsettledEntry`）]<br>それ以外 → — | → `hidden` [not `hasSurfaceOrConfirmation`（`event.hasSurfaceOrConfirmation`） & not `hasUnsettledEntry`（`event.hasUnsettledEntry`）]<br>それ以外 → — |

- `propertiesPanelContentStateMachine.hidden` —— 初期。根拠 `S-99h`
- `propertiesPanelContentStateMachine.selectionDisplayed` —— 運ぶ値 `subject`（選択とタスクグループの集合）。根拠 `S-99h` ・ `IR-2` ・ `FR-072`
- `propertiesPanelContentStateMachine.documentSettingsDisplayed` —— exit / 出来事 `documentSettingsLeft` を起こす。根拠 `S-99h` ・ `FR-072` ・ `IC-17`

表に無い出来事は `propertiesPanelContentStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 21（葉の状態 3 × 出来事 7）、ガードの枝ごとに数えて 29。

### ステートマシン `dualCursorModeStateMachine`

[![dualCursorModeStateMachine](fig-sm-dualCursorModeStateMachine.svg)](fig-sm-dualCursorModeStateMachine.svg)

| 出来事 | `off` | `on.placingCursorA` | `on.placingCursorB` |
| --- | --- | --- | --- |
| exit | — | / `storeClearedDualCursor`（どの出方でも、二重カーソルを消したことを覚える）（親 `on` の升） | / `storeClearedDualCursor`（どの出方でも、二重カーソルを消したことを覚える）（親 `on` の升） |
| `screen/escapePressed` | — | → `off` [`isRungDualCursor`（`event.rung == 'dualCursorMode'`）]<br>それ以外 → —（親 `on` の升） | → `off` [`isRungDualCursor`（`event.rung == 'dualCursorMode'`）]<br>それ以外 → —（親 `on` の升） |
| `screen/dualCursorEntryPressed` | → `on` [`hasDaysToPlace`（`event.hasDaysToPlace`）] / `storePlacedDualCursorClearingGuide`<br>それ以外 → — | → `off`（親 `on` の升） | → `off`（親 `on` の升） |
| `screen/guideCursorEntryPressed` | — | → `off`（親 `on` の升） | → `off`（親 `on` の升） |
| `screen/dualCursorPlaced` | — | → `on.placingCursorB` / `storeFixedCursorADate` | → `on.placingCursorA` / `storeFixedCursorBDate` |

- `dualCursorModeStateMachine.off` —— 初期。根拠 `DC-1`
- `dualCursorModeStateMachine.on` —— 運ぶ値 `dualCursor`。exit / `storeClearedDualCursor`。根拠 `DC-1` ・ `PTD-2` ・ `S-65`
- `dualCursorModeStateMachine.on.placingCursorA` —— 初期。親 `dualCursorModeStateMachine.on`。根拠 `DC-1`
- `dualCursorModeStateMachine.on.placingCursorB` —— 親 `dualCursorModeStateMachine.on`。根拠 `DC-2` ・ `DC-8`

表に無い出来事は `dualCursorModeStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 12（葉の状態 3 × 出来事 4）、ガードの枝ごとに数えて 15。

### ステートマシン `scaleMessageDisplayStateMachine`

[![scaleMessageDisplayStateMachine](fig-sm-scaleMessageDisplayStateMachine.svg)](fig-sm-scaleMessageDisplayStateMachine.svg)

| 出来事 | `hidden` | `shown` |
| --- | --- | --- |
| entry | — | / `startScaleMessageTimer` |
| `screen/displayScaleStepped` | → `shown` | → 自己 / `restartScaleMessageTimer`（中身を書き換える） |
| `screen/verticalZoomEndReached` | → `shown` | → 自己 / `restartScaleMessageTimer`（中身を書き換える） |
| `screen/scaleMessageTimeElapsed` | — | → `hidden` |

- `scaleMessageDisplayStateMachine.hidden` —— 初期。根拠 `SE-1`
- `scaleMessageDisplayStateMachine.shown` —— 運ぶ値 `percent` ／ `end`（`max` ・ `min` ・ なし）。entry / `startScaleMessageTimer`。根拠 `SE-2` ・ `ZE-5` ・ `S-244`

表に無い出来事は `scaleMessageDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 6（葉の状態 2 × 出来事 3）、ガードの枝ごとに数えて 6。

### ステートマシン `tooltipDisplayStateMachine`

[![tooltipDisplayStateMachine](fig-sm-tooltipDisplayStateMachine.svg)](fig-sm-tooltipDisplayStateMachine.svg)

| 出来事 | `allowed` | `dismissed` |
| --- | --- | --- |
| `screen/escapePressed` | → `dismissed` [`isRungTooltip`（`event.rung == 'tooltip'`）]<br>それ以外 → — | — |
| `screen/hintTargetChanged` | — | → `allowed` |

- `tooltipDisplayStateMachine.allowed` —— 初期。根拠 `IN-3`
- `tooltipDisplayStateMachine.dismissed` —— 根拠 `IN-3` ・ `IN-4`

表に無い出来事は `tooltipDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 4（葉の状態 2 × 出来事 2）、ガードの枝ごとに数えて 5。

### ステートマシン `searchWindowDisplayStateMachine`

[![searchWindowDisplayStateMachine](fig-sm-searchWindowDisplayStateMachine.svg)](fig-sm-searchWindowDisplayStateMachine.svg)

| 出来事 | `hidden` | `shown.normal` | `shown.minimized` | `shown.maximized` |
| --- | --- | --- | --- | --- |
| `screen/searchEntryPressed` | → `shown.normal` / `focusSearchWord` | → 自己 / `focusSearchWord` | → `shown.normal` / `focusSearchWord` | → 自己 / `focusSearchWord` |
| `screen/searchWindowMinimizeToggled` | — | → `shown.minimized` | → `shown.normal` | → `shown.minimized` |
| `screen/searchWindowMaximizeToggled` | — | → `shown.maximized` | → `shown.maximized` | → `shown.normal` |
| `screen/searchWindowClosePressed` | — | → `hidden`（親 `shown` の升） | → `hidden`（親 `shown` の升） | → `hidden`（親 `shown` の升） |
| `screen/escapePressed` | — | → `hidden` [`isRungSearchWindow`（`event.rung == 'searchWindow'`）]<br>それ以外 → — | — | → `hidden` [`isRungSearchWindow`（`event.rung == 'searchWindow'`）]<br>それ以外 → — |
| `screen/searchHitJumped` | — | — | — | → `shown.normal` |

- `searchWindowDisplayStateMachine.hidden` —— 初期。根拠 `S-442`
- `searchWindowDisplayStateMachine.shown` —— 根拠 `S-442` ・ `FR-151`
- `searchWindowDisplayStateMachine.shown.normal` —— 初期。親 `searchWindowDisplayStateMachine.shown`。根拠 `S-442` ・ `SV-9`
- `searchWindowDisplayStateMachine.shown.minimized` —— 親 `searchWindowDisplayStateMachine.shown`。根拠 `S-442` ・ `SV-12` ・ `IC-129`
- `searchWindowDisplayStateMachine.shown.maximized` —— 親 `searchWindowDisplayStateMachine.shown`。根拠 `S-442` ・ `SV-13` ・ `IC-130`

表に無い出来事は `searchWindowDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 24（葉の状態 4 × 出来事 6）、ガードの枝ごとに数えて 26。

### ステートマシン `helpDisplayStateMachine`

[![helpDisplayStateMachine](fig-sm-helpDisplayStateMachine.svg)](fig-sm-helpDisplayStateMachine.svg)

| 出来事 | `hidden` | `shown.normal` | `shown.minimized` | `shown.maximized` |
| --- | --- | --- | --- | --- |
| `screen/helpEntryPressed` | → `shown.normal` / `seedHelpLanguage` | — | → `shown.normal` | — |
| `screen/helpMinimizeToggled` | — | → `shown.minimized` | → `shown.normal` | → `shown.minimized` |
| `screen/helpMaximizeToggled` | — | → `shown.maximized` | → `shown.maximized` | → `shown.normal` |
| `screen/surfaceCloseAsked` | — | → `hidden` [`isHelpTarget`（`event.target == 'helpWindow'`）]<br>それ以外 → —（親 `shown` の升） | → `hidden` [`isHelpTarget`（`event.target == 'helpWindow'`）]<br>それ以外 → —（親 `shown` の升） | → `hidden` [`isHelpTarget`（`event.target == 'helpWindow'`）]<br>それ以外 → —（親 `shown` の升） |
| `screen/escapePressed` | — | → `hidden` [`isRungHelp`（`event.rung == 'helpWindow'`）]<br>それ以外 → — | — | → `hidden` [`isRungHelp`（`event.rung == 'helpWindow'`）]<br>それ以外 → — |

- `helpDisplayStateMachine.hidden` —— 初期。根拠 `S-435`
- `helpDisplayStateMachine.shown` —— 根拠 `S-435` ・ `FR-036`
- `helpDisplayStateMachine.shown.normal` —— 初期。親 `helpDisplayStateMachine.shown`。根拠 `S-435` ・ `WB-1`
- `helpDisplayStateMachine.shown.minimized` —— 親 `helpDisplayStateMachine.shown`。根拠 `S-435` ・ `WB-2` ・ `IC-129`
- `helpDisplayStateMachine.shown.maximized` —— 親 `helpDisplayStateMachine.shown`。根拠 `S-435` ・ `WB-3` ・ `IC-130`

表に無い出来事は `helpDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 20（葉の状態 4 × 出来事 5）、ガードの枝ごとに数えて 25。

### ステートマシン `landingMarkDisplayStateMachine`

[![landingMarkDisplayStateMachine](fig-sm-landingMarkDisplayStateMachine.svg)](fig-sm-landingMarkDisplayStateMachine.svg)

| 出来事 | `hidden` | `shown` |
| --- | --- | --- |
| `screen/continuationMarkClicked` | → `shown` | → 自己（中身を書き換える） |
| `screen/landingMarkClearAsked` | — | → `hidden` |
| `screen/searchJumpLanded` | → `shown` | → 自己（中身を書き換える） |

- `landingMarkDisplayStateMachine.hidden` —— 初期。根拠 `EL-17`
- `landingMarkDisplayStateMachine.shown` —— 運ぶ値 `landedBy`（印を付けたもの —— `continuationMark`（続きマーク、`EL-16`） ／ `jump`（飛び方、`SJ-10`）） ／ `landedLink`（印を付けた依存線の先行と後続の `UID`。`landedBy` が `continuationMark` のときだけ持ち、`jump` では `null`） ／ `landedTarget`（印の先の `Task` の `UID`、またはコメントボックスの id） ／ `landedRelatedTasks`（遅延診断の修正案の行から飛んだとき（表 T-346 の `RW-13`）の、行の関係するタスクの `UID` の列 —— `S-573` の色の囲みを描く。ほかの飛び方と続きマークでは空）。根拠 `EL-16` ・ `EL-19` ・ `SJ-10` ・ `RW-13`

表に無い出来事は `landingMarkDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 6（葉の状態 2 × 出来事 3）、ガードの枝ごとに数えて 6。

### ステートマシン `dropCueDisplayStateMachine`

[![dropCueDisplayStateMachine](fig-sm-dropCueDisplayStateMachine.svg)](fig-sm-dropCueDisplayStateMachine.svg)

| 出来事 | `hidden` | `shown` |
| --- | --- | --- |
| `screen/fileDragEntered` | → `shown` [`isOpenAccepted`（`event.isOpenAccepted`）]（`isOpenAccepted` は、表 T-290 の `fileOperationStateMachine` が `idle` で、`confirmationStateMachine` が `notAsked` のとき真 —— 偽なら `fileFlow/documentOpenAsked` が `RS-27` で断るので、案内を出さない）<br>それ以外 → — | — |
| `screen/fileDragLeft` | — | → `hidden` |

- `dropCueDisplayStateMachine.hidden` —— 初期。根拠 `OP-17`
- `dropCueDisplayStateMachine.shown` —— 根拠 `OP-17` ・ `U-68`

表に無い出来事は `dropCueDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 4（葉の状態 2 × 出来事 2）、ガードの枝ごとに数えて 5。

### ステートマシン `scheduleDataTimeZoneDraftStateMachine`

[![scheduleDataTimeZoneDraftStateMachine](fig-sm-scheduleDataTimeZoneDraftStateMachine.svg)](fig-sm-scheduleDataTimeZoneDraftStateMachine.svg)

| 出来事 | `untouched` | `drafted` |
| --- | --- | --- |
| `screen/baseTimeZoneChosen` | → `drafted` [`isOtherThanShownBase`（`event.isOtherThanShownBase`）]（いまの見せる基準と同じタイムゾーンを選んだときは移らない）<br>それ以外 → — | → 自己 [`isOtherThanShownBase`（`event.isOtherThanShownBase`）]（`chosenRegion` を書き換える）<br>→ `untouched` [not `isOtherThanShownBase`（`event.isOtherThanShownBase`）]（いまの見せる基準を選び直したので、下書きを捨てる） |
| `screen/baseChangeEntryPressed` | — | → `untouched` / `issueBaseChangeCommand`（`keepGlobalTime` は `CM-111`（`editDocumentSettings`、見せる基準を変える）を、`keepLocalTime` は `CM-94` と `CM-111`（見せる基準をスケジュールデータのタイムゾーンへ戻す）を、1 回の書き込みで出す。確認を取らない） |
| `screen/baseChangeCancelPressed` | — | → `untouched`（何も書かない） |
| `screen/documentSettingsLeft` | — | → `untouched`（プロパティパネルが文書設定を出さなくなったので、下書きを捨てる） |
| `screen/documentReplacedByOpenOrNew` | — | → `untouched` |

- `scheduleDataTimeZoneDraftStateMachine.untouched` —— 初期。根拠 `FO-14` ・ `FR-156`
- `scheduleDataTimeZoneDraftStateMachine.drafted` —— 運ぶ値 `chosenRegion`（`FR-156`。表 T-376 の種が標準時の行の鍵。いまの見せる基準と違う）。根拠 `FR-156` ・ `FO-14`

表に無い出来事は `scheduleDataTimeZoneDraftStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 10（葉の状態 2 × 出来事 5）、ガードの枝ごとに数えて 12。

### ステートマシン `timeShiftDraftStateMachine`

[![timeShiftDraftStateMachine](fig-sm-timeShiftDraftStateMachine.svg)](fig-sm-timeShiftDraftStateMachine.svg)

| 出来事 | `empty` | `amountHeld` |
| --- | --- | --- |
| `screen/timeShiftAmountSettled` | → `amountHeld` [not `isShiftZero`（`event.shiftMinutes == 0`）]<br>それ以外 → — | → 自己 [not `isShiftZero`（`event.shiftMinutes == 0`）]（`shiftMinutes` を書き換える）<br>→ `empty` [`isShiftZero`（`event.shiftMinutes == 0`）] |
| `screen/timeShiftEntryPressed` | — | → 自己 / `raiseTimeShiftQuestion`（下書きの量で `QN-14` を問う。続けると答えたら `CM-98` を 1 回出す。量が 0 か空のあいだは `IC-162` が薄い（`FR-029`）） |
| `screen/timeShiftApplied` | — | → `empty` |
| `screen/documentSettingsLeft` | — | → `empty`（プロパティパネルが文書設定を出さなくなったので、下書きを捨てる） |
| `screen/documentReplacedByOpenOrNew` | — | → `empty` |

- `timeShiftDraftStateMachine.empty` —— 初期。根拠 `FO-16`
- `timeShiftDraftStateMachine.amountHeld` —— 運ぶ値 `shiftMinutes`（`FR-157`。正負の分）。根拠 `FR-157` ・ `IC-162`

表に無い出来事は `timeShiftDraftStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 10（葉の状態 2 × 出来事 5）、ガードの枝ごとに数えて 12。

### ステートマシン `wholeScheduleShiftDraftStateMachine`

[![wholeScheduleShiftDraftStateMachine](fig-sm-wholeScheduleShiftDraftStateMachine.svg)](fig-sm-wholeScheduleShiftDraftStateMachine.svg)

| 出来事 | `empty` | `dateHeld` |
| --- | --- | --- |
| `screen/wholeScheduleShiftDateSettled` | → `dateHeld` [not `isNewStartDateEmpty`（`event.newStartDate == ''`）]<br>それ以外 → — | → 自己 [not `isNewStartDateEmpty`（`event.newStartDate == ''`）]（`newStartDate` を書き換える）<br>→ `empty` [`isNewStartDateEmpty`（`event.newStartDate == ''`）] |
| `screen/wholeScheduleShiftEntryPressed` | — | → 自己 / `raiseWholeScheduleShiftQuestion`（下書きの日で `QN-15` を問う。続けると答えたら `CM-99` を 1 回出す。適用のボタンが押せないあいだ（`WH-12`）は何もしない） |
| `screen/wholeScheduleShiftApplied` | — | → `empty` |
| `screen/documentSettingsLeft` | — | → `empty`（プロパティパネルが文書設定を出さなくなったので、下書きを捨てる） |
| `screen/documentReplacedByOpenOrNew` | — | → `empty` |

- `wholeScheduleShiftDraftStateMachine.empty` —— 初期。根拠 `FO-17`
- `wholeScheduleShiftDraftStateMachine.dateHeld` —— 運ぶ値 `newStartDate`（`FR-159` ・ `WH-2`。入れた新しい開始日（日だけ、`yyyy-mm-dd`）。空は空の字）。根拠 `FR-159` ・ `WH-12`

表に無い出来事は `wholeScheduleShiftDraftStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 10（葉の状態 2 × 出来事 5）、ガードの枝ごとに数えて 12。

### ステートマシン `calendarDraftStateMachine`

[![calendarDraftStateMachine](fig-sm-calendarDraftStateMachine.svg)](fig-sm-calendarDraftStateMachine.svg)

| 出来事 | `untouched` | `drafted` |
| --- | --- | --- |
| `screen/calendarDraftEdited` | → `drafted`（翻訳がプロジェクトカレンダーから組んだ下書きに直しを当てたものを運ぶ） | → 自己（`calendarDraft` を書き換える） |
| `screen/calendarApplyEntryPressed` | — | → `untouched` [not `hasCalendarDraftRefusal`（`calendarDraftRefusals(calendarDraftStateMachine.calendarDraft).length > 0`）] / `issueCalendarCommand`（下書きで `CM-39` を 1 回出す。`CM-39` が文書を変え、当てた 1 組の合計が `Project.minutesPerDay`（空なら `S-128`）と違えば `RS-89` を 1 度告げる。面は開いたまま、当てた後の文書を見せる）<br>それ以外 → — |
| `screen/holidaySettingsWindowClosed` | — | → `untouched`（ウィンドウを閉じたときだけ、下書きを捨てる。ほかの面を開いても、最小化しても捨てない） |
| `screen/documentReplacedByOpenOrNew` | — | → `untouched` |

- `calendarDraftStateMachine.untouched` —— 初期。根拠 `FR-088` ・ `WC-7`
- `calendarDraftStateMachine.drafted` —— 運ぶ値 `calendarDraft`（`WC-2` ・ `WC-3` ・ `WC-4` ・ `WC-8`。稼働する曜日の集合（`AT-73` の符号）・週の始まり（`AT-17` の符号）・時間帯の行の並び（各行は始まりと終わりの字）・例外日の行の並び（`Exception` の形。足した行の `ordinal` は文書の最大 ＋ 1 から）・例外日の行ごとの、下書きを開いた時の `AT-81`（文書から組んだ行だけが持ち、行に付いて動く。足した行は持たない。`FR-054` の `IMPS-2117` が休みから稼働への切り替えを見分けるのに使う））。根拠 `FR-088` ・ `WC-2` ・ `WC-4` ・ `WC-8`

表に無い出来事は `calendarDraftStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 8（葉の状態 2 × 出来事 4）、ガードの枝ごとに数えて 9。

### ステートマシン `delayDiagnosisDisplayStateMachine`

[![delayDiagnosisDisplayStateMachine](fig-sm-delayDiagnosisDisplayStateMachine.svg)](fig-sm-delayDiagnosisDisplayStateMachine.svg)

| 出来事 | `hidden` | `shown` |
| --- | --- | --- |
| `screen/delayDiagnosisRunAsked` | → `shown` | → 自己（診断をやり直す。シェルが持っている診断を捨て、いまの文書で作り直す） |
| `screen/delayDiagnosisEnded` | — | → `hidden`（シェルが持っている診断と、実行のときに読んだ修正の記録を捨てる。窓は `delayDiagnosisReportWindowClosed` で閉じる） |

- `delayDiagnosisDisplayStateMachine.hidden` —— 初期。根拠 `S-445` ・ `FR-130`
- `delayDiagnosisDisplayStateMachine.shown` —— 根拠 `S-445` ・ `FR-133`

表に無い出来事は `delayDiagnosisDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 4（葉の状態 2 × 出来事 2）、ガードの枝ごとに数えて 4。

### ステートマシン `delayDiagnosisReportWindowDisplayStateMachine`

[![delayDiagnosisReportWindowDisplayStateMachine](fig-sm-delayDiagnosisReportWindowDisplayStateMachine.svg)](fig-sm-delayDiagnosisReportWindowDisplayStateMachine.svg)

| 出来事 | `hidden` | `shown.normal` | `shown.minimized` | `shown.maximized` |
| --- | --- | --- | --- | --- |
| exit | — | / `letDelayDiagnosisReportScheduleFilterGo`（どの閉じ方でも、遅延診断レポートの表の日程抽出を編集として解除する（`TV-8`）。入っていなければ何も書かない）（親 `shown` の升） | / `letDelayDiagnosisReportScheduleFilterGo`（どの閉じ方でも、遅延診断レポートの表の日程抽出を編集として解除する（`TV-8`）。入っていなければ何も書かない）（親 `shown` の升） | / `letDelayDiagnosisReportScheduleFilterGo`（どの閉じ方でも、遅延診断レポートの表の日程抽出を編集として解除する（`TV-8`）。入っていなければ何も書かない）（親 `shown` の升） |
| `screen/delayDiagnosisReportWindowOpened` | → `shown.normal`（診断を始めたとき・窓だけを閉じた後に診断をやり直したとき・マークを押して行へ送ったときに窓を開く。位置と大きさは閉じる前のまま（`WB-6`）） | — | → `shown.normal` | — |
| `screen/delayDiagnosisReportWindowMinimizeToggled` | — | → `shown.minimized` | → `shown.normal` | → `shown.minimized` |
| `screen/delayDiagnosisReportWindowMaximizeToggled` | — | → `shown.maximized` | → `shown.maximized` | → `shown.normal` |
| `screen/delayDiagnosisReportWindowClosed` | — | → `hidden`（窓だけを閉じても `delayDiagnosisDisplayStateMachine` は動かない（`S-451` の注））（親 `shown` の升） | → `hidden`（窓だけを閉じても `delayDiagnosisDisplayStateMachine` は動かない（`S-451` の注））（親 `shown` の升） | → `hidden`（窓だけを閉じても `delayDiagnosisDisplayStateMachine` は動かない（`S-451` の注））（親 `shown` の升） |
| `screen/escapePressed` | — | → `hidden` [`isRungDelayDiagnosisReport`（`event.rung == 'delayDiagnosisReport'`）]<br>それ以外 → — | — | → `hidden` [`isRungDelayDiagnosisReport`（`event.rung == 'delayDiagnosisReport'`）]<br>それ以外 → — |

- `delayDiagnosisReportWindowDisplayStateMachine.hidden` —— 初期。根拠 `S-451` ・ `RW-1`
- `delayDiagnosisReportWindowDisplayStateMachine.shown` —— exit / `letDelayDiagnosisReportScheduleFilterGo`。根拠 `S-451` ・ `FR-134`
- `delayDiagnosisReportWindowDisplayStateMachine.shown.normal` —— 初期。親 `delayDiagnosisReportWindowDisplayStateMachine.shown`。根拠 `S-451` ・ `WB-1`
- `delayDiagnosisReportWindowDisplayStateMachine.shown.minimized` —— 親 `delayDiagnosisReportWindowDisplayStateMachine.shown`。根拠 `S-451` ・ `WB-2` ・ `IC-129`
- `delayDiagnosisReportWindowDisplayStateMachine.shown.maximized` —— 親 `delayDiagnosisReportWindowDisplayStateMachine.shown`。根拠 `S-451` ・ `WB-3` ・ `IC-130`

表に無い出来事は `delayDiagnosisReportWindowDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 20（葉の状態 4 × 出来事 5）、ガードの枝ごとに数えて 22。

### ステートマシン `resourceListWindowDisplayStateMachine`

[![resourceListWindowDisplayStateMachine](fig-sm-resourceListWindowDisplayStateMachine.svg)](fig-sm-resourceListWindowDisplayStateMachine.svg)

| 出来事 | `hidden` | `shown.normal` | `shown.minimized` | `shown.maximized` |
| --- | --- | --- | --- | --- |
| exit | — | / `letResourceListScheduleFilterGo`（どの閉じ方でも、担当リストの表の日程抽出を編集として解除する（`TV-8`）。入っていなければ何も書かない）（親 `shown` の升） | / `letResourceListScheduleFilterGo`（どの閉じ方でも、担当リストの表の日程抽出を編集として解除する（`TV-8`）。入っていなければ何も書かない）（親 `shown` の升） | / `letResourceListScheduleFilterGo`（どの閉じ方でも、担当リストの表の日程抽出を編集として解除する（`TV-8`）。入っていなければ何も書かない）（親 `shown` の升） |
| `screen/resourceListWindowOpened` | → `shown.normal`（位置と大きさは閉じる前のまま（`WB-6`）） | — | → `shown.normal` | — |
| `screen/resourceListWindowMinimizeToggled` | — | → `shown.minimized` | → `shown.normal` | → `shown.minimized` |
| `screen/resourceListWindowMaximizeToggled` | — | → `shown.maximized` | → `shown.maximized` | → `shown.normal` |
| `screen/resourceListWindowClosed` | — | → `hidden`（親 `shown` の升） | → `hidden`（親 `shown` の升） | → `hidden`（親 `shown` の升） |
| `screen/escapePressed` | — | → `hidden` [`isRungResourceList`（`event.rung == 'resourceList'`）]<br>それ以外 → — | — | → `hidden` [`isRungResourceList`（`event.rung == 'resourceList'`）]<br>それ以外 → — |

- `resourceListWindowDisplayStateMachine.hidden` —— 初期。根拠 `S-545` ・ `RO-1`
- `resourceListWindowDisplayStateMachine.shown` —— exit / `letResourceListScheduleFilterGo`。根拠 `S-545` ・ `FR-099`
- `resourceListWindowDisplayStateMachine.shown.normal` —— 初期。親 `resourceListWindowDisplayStateMachine.shown`。根拠 `S-545` ・ `WB-1`
- `resourceListWindowDisplayStateMachine.shown.minimized` —— 親 `resourceListWindowDisplayStateMachine.shown`。根拠 `S-545` ・ `WB-2` ・ `IC-129`
- `resourceListWindowDisplayStateMachine.shown.maximized` —— 親 `resourceListWindowDisplayStateMachine.shown`。根拠 `S-545` ・ `WB-3` ・ `IC-130`

表に無い出来事は `resourceListWindowDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 20（葉の状態 4 × 出来事 5）、ガードの枝ごとに数えて 22。

### ステートマシン `holidaySettingsWindowDisplayStateMachine`

[![holidaySettingsWindowDisplayStateMachine](fig-sm-holidaySettingsWindowDisplayStateMachine.svg)](fig-sm-holidaySettingsWindowDisplayStateMachine.svg)

| 出来事 | `hidden` | `shown.normal` | `shown.minimized` | `shown.maximized` |
| --- | --- | --- | --- | --- |
| `screen/holidaySettingsWindowOpened` | → `shown.normal`（位置と大きさは閉じる前のまま（`WB-6`）） | — | → `shown.normal` | — |
| `screen/holidaySettingsWindowMinimizeToggled` | — | → `shown.minimized` | → `shown.normal` | → `shown.minimized` |
| `screen/holidaySettingsWindowMaximizeToggled` | — | → `shown.maximized` | → `shown.maximized` | → `shown.normal` |
| `screen/holidaySettingsWindowClosed` | — | → `hidden`（同じ出来事で `calendarDraftStateMachine` が下書きを捨てる（`WC-11`））（親 `shown` の升） | → `hidden`（同じ出来事で `calendarDraftStateMachine` が下書きを捨てる（`WC-11`））（親 `shown` の升） | → `hidden`（同じ出来事で `calendarDraftStateMachine` が下書きを捨てる（`WC-11`））（親 `shown` の升） |

- `holidaySettingsWindowDisplayStateMachine.hidden` —— 初期。根拠 `S-639` ・ `WC-11`
- `holidaySettingsWindowDisplayStateMachine.shown` —— 根拠 `S-639` ・ `FR-088`
- `holidaySettingsWindowDisplayStateMachine.shown.normal` —— 初期。親 `holidaySettingsWindowDisplayStateMachine.shown`。根拠 `S-639` ・ `WB-1`
- `holidaySettingsWindowDisplayStateMachine.shown.minimized` —— 親 `holidaySettingsWindowDisplayStateMachine.shown`。根拠 `S-639` ・ `WB-2` ・ `IC-129`
- `holidaySettingsWindowDisplayStateMachine.shown.maximized` —— 親 `holidaySettingsWindowDisplayStateMachine.shown`。根拠 `S-639` ・ `WB-3` ・ `IC-130`

表に無い出来事は `holidaySettingsWindowDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 16（葉の状態 4 × 出来事 4）、ガードの枝ごとに数えて 16。

### ステートマシン `parentTaskLinksDisplayStateMachine`

[![parentTaskLinksDisplayStateMachine](fig-sm-parentTaskLinksDisplayStateMachine.svg)](fig-sm-parentTaskLinksDisplayStateMachine.svg)

| 出来事 | `hidden` | `shown` |
| --- | --- | --- |
| `screen/parentTaskLinksToggled` | → `shown` | → `hidden` |

- `parentTaskLinksDisplayStateMachine.hidden` —— 初期。根拠 `S-484` ・ `FR-135`
- `parentTaskLinksDisplayStateMachine.shown` —— 根拠 `S-484` ・ `IC-141` ・ `FR-135`

表に無い出来事は `parentTaskLinksDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 2（葉の状態 2 × 出来事 1）、ガードの枝ごとに数えて 2。

## 通知（`notifications`）

**表 T-286 — 通知のステートマシン**

本表は、出来事の定義・根の値・ステートマシンごとの状態遷移表と状態の一覧からなる。  
状態遷移表の行はそのステートマシンを動かす出来事、列はそのステートマシンの葉の状態、升は「→ 次の状態 [ガード] / 副作用」である。  
ガードは名と条件を「`名`（`条件`）」と刷り、条件は同じ領域のガードの一覧と同じである。  
状態に entry ／ exit の副作用があるステートマシンは、出来事の行の上に `entry` ／ `exit` の行を置く —— その状態へ入る遷移・出る遷移が、出 → 遷移の副作用 → 入の順に起こし、自己への遷移（「→ 自己」）は起こさない。  
升の「—」は変化なし（同じ参照）を表す。  
ガードの付いた枝がすべての場合を覆わない升には「それ以外 → —」を添え、どの場合に何が起きるかを升ごとに言い切る。  
親の状態に置いた升は、その子のすべての列に同じ升を刷り、「親 … の升」と書き添える。

### 通知の出来事

| 出来事 | どこから来るか | 運ぶ値 | 動かすもの |
| --- | --- | --- | --- |
| `notifications/notificationRaised` | 副作用の結果（副作用 `raiseNotification` の実行。ほかの領域の遷移とシェルの流れが返す）: `FR-076` ・ `NT-3` | `reason`（表 T-233 の `RS-` の行、または 表 T-220 の行） ／ `affectedCount`（無いこともある） ／ `callerName`（無いこともある。表 T-233 の `RS-106` と `RS-107` だけが持つ、取次が MCP の初期化で受けた呼び手の名（表 T-229 の `ED-2`、表 T-035 の `AG-12` の ②、CR-916）。名の無い呼び手では空であり、語は辞書の `defaultNames` の `caller` が補う） ／ `fieldName`（`FR-396` ・ `RS-130` ・ `RS-131` ・ `RS-132`。無いこともある。表 T-233 の `RS-130`〜`RS-132` だけが持つ、字を入れなかった欄の項目名（描いた言語の語）） ／ `characterLimit`（`FR-396` ・ `RS-130` ・ `RS-131` ・ `RS-132`。無いこともある。表 T-233 の `RS-130`〜`RS-132` だけが持つ、欄の列の上限（表 T-768 の `IMPS-2220`）） | `notificationDisplayStateMachine` |
| `notifications/notificationTimeElapsed` | 副作用の結果（シェルが数えた `_assets/tbl-settings.md` の 表 T-206 の `S-542` が経った。ポインターが箱の上にある間の止めと、離れたときの数え直しはシェルの時計の仕事であり、本機械は期限が来たことだけを受ける）: `NT-2` ・ `FT-4` | `reason`（期限が来た 1 枚の理由） | `notificationDisplayStateMachine` |
| `notifications/newestNotificationDismissAsked` | 入力（`Esc`（`IN-4` の第 1 段）／ `Enter`（`SK-19` の第 1 段）。段は呼び手が決め、同じ入力のほかの何よりも先に進める）: `NT-8` ・ `IN-4` ・ `SK-19` | — | `notificationDisplayStateMachine` |
| `notifications/notificationDismissPressed` | 入力（1 つの通知の `OK` の入口を押して離した）: `NT-8` | `reason`（押された通知の理由。`NT-3` の束ねで 1 つの理由に 1 枚なので、理由が通知を 1 つに決める。ただし `RS-106` と `RS-107` は呼び手の名ごとに 1 枚なので、理由と `callerName` の組が決める（`AG-12` の ②、CR-916）） ／ `callerName`（押された通知が持つ呼び手の名。無いこともある（`notificationRaised` の `callerName` と同じ）） | `notificationDisplayStateMachine` |
| `notifications/documentReplaced` | 副作用の結果（`WS-6` の差し替えが済み、`WS-7` の配りが始まる）: `WS-6` ・ `WS-7` | — | `changeDeliveryStateMachine` |
| `notifications/changeDelivered` | 副作用の結果（`WS-7` の配りが終わった）: `WS-7` ・ `AG-6` | `silentWatchers`（答えを返さなかった配り先の数） | `changeDeliveryStateMachine` |

### 通知のガード

升が名で引くガードと、その条件（本書の頭の「ガードの条件の書き方」で書く）。

| ガード | 条件 | 根拠 |
| --- | --- | --- |
| `hasSilentWatcher` | `event.silentWatchers > 0` | `RS-23` ・ `AG-6` |
| `isHiddenReason` | `notificationDisplay(event.reason) == 'hide'` | `FR-076` |
| `isLeavingNone` | `event.reason in reasonsOf(notificationDisplayStateMachine.standing) && notificationDisplayStateMachine.standing.length == 1` | `NT-8` |
| `isLeavingSome` | `event.reason in reasonsOf(notificationDisplayStateMachine.standing) && notificationDisplayStateMachine.standing.length > 1` | `NT-8` |
| `isOnlyOneStanding` | `notificationDisplayStateMachine.standing.length == 1` | `NT-8` ・ `NT-2` |
| `isSameReasonStanding` | `standingKey(event.reason, event.callerName) in standingKeysOf(notificationDisplayStateMachine.standing)` | `NT-3` ・ `FR-076` ・ `AG-12` |
| `isTimedCard` | `notificationDisplay(event.reason) == 'autoDismiss' && event.reason in reasonsOf(notificationDisplayStateMachine.standing)` | `NT-2` |

### 根 `notifications` の値

運ぶ値: —。  
根拠: `FR-076`。

根の運ぶ値だけを書き換える出来事は無い。

**図 F-029 — 通知の状態遷移**

ステートマシンごとに 1 つの図に分け、そのステートマシンの節に置く。ステートマシンどうしは直交する。  
図は UML のステートマシン図である —— 矢印のラベルは「出来事 [ガード] / 副作用」、同じ 2 つの状態を結ぶ遷移は 1 本の矢印に 1 行ずつ並べる。ガードは名で書き、条件は同じ領域のガードの一覧が持つ。  
行き先が運ぶ値で決まる升は選択の擬似状態（◇）で分ける。entry ／ exit は状態の箱の中に書く。  
⭐ 遷移の全数は 表 T-286 の状態遷移表が持つ。図と表はどちらも原稿から刷る。

### ステートマシン `notificationDisplayStateMachine`

[![notificationDisplayStateMachine](fig-sm-notificationDisplayStateMachine.svg)](fig-sm-notificationDisplayStateMachine.svg)

| 出来事 | `hidden` | `shown` |
| --- | --- | --- |
| `notifications/notificationRaised` | → 自己 [`isHiddenReason`（`notificationDisplay(event.reason) == 'hide'`）]（立てない（表 T-233 の表示の仕方が「出さない」））<br>→ `shown` [not `isHiddenReason`（`notificationDisplay(event.reason) == 'hide'`）]（1 枚） | → 自己 [`isHiddenReason`（`notificationDisplay(event.reason) == 'hide'`）]（変えない）<br>→ 自己 [not `isHiddenReason`（`notificationDisplay(event.reason) == 'hide'`） & `isSameReasonStanding`（`standingKey(event.reason, event.callerName) in standingKeysOf(notificationDisplayStateMachine.standing)`）]（その 1 枚の件数を増やし、いちばん新しい位置へ動かす。相乗りする理由どうし（表 T-233 のまとめ方）は同じ理由と数える。呼び手の名が違う `RS-106`・`RS-107` は同じ理由と数えず、立っている 1 枚の名を書き換えない（`AG-12` の ②、CR-916））<br>→ 自己 [not `isHiddenReason`（`notificationDisplay(event.reason) == 'hide'`） & not `isSameReasonStanding`（`standingKey(event.reason, event.callerName) in standingKeysOf(notificationDisplayStateMachine.standing)`）]（いちばん新しいものとして足す。枚数に上限を置かない） |
| `notifications/notificationTimeElapsed` | — | → `hidden` [`isTimedCard`（`notificationDisplay(event.reason) == 'autoDismiss' && event.reason in reasonsOf(notificationDisplayStateMachine.standing)`） & `isOnlyOneStanding`（`notificationDisplayStateMachine.standing.length == 1`）]<br>→ 自己 [`isTimedCard`（`notificationDisplay(event.reason) == 'autoDismiss' && event.reason in reasonsOf(notificationDisplayStateMachine.standing)`） & not `isOnlyOneStanding`（`notificationDisplayStateMachine.standing.length == 1`）]（その 1 枚を除く）<br>それ以外 → — |
| `notifications/newestNotificationDismissAsked` | — | → `hidden` [`isOnlyOneStanding`（`notificationDisplayStateMachine.standing.length == 1`）]<br>→ 自己 [not `isOnlyOneStanding`（`notificationDisplayStateMachine.standing.length == 1`）]（いちばん新しいものを除く） |
| `notifications/notificationDismissPressed` | — | → `hidden` [`isLeavingNone`（`event.reason in reasonsOf(notificationDisplayStateMachine.standing) && notificationDisplayStateMachine.standing.length == 1`）]<br>→ 自己 [`isLeavingSome`（`event.reason in reasonsOf(notificationDisplayStateMachine.standing) && notificationDisplayStateMachine.standing.length > 1`）]（押されたものを除く）<br>それ以外 → — |

- `notificationDisplayStateMachine.hidden` —— 初期。根拠 `NT-8` ・ `IN-4`
- `notificationDisplayStateMachine.shown` —— 運ぶ値 `standing`（出ている通知の列。古い順。1 つは理由と件数と、`RS-106`・`RS-107` では立てたときの呼び手の名（`AG-12` の ②、CR-916）、`RS-130`〜`RS-132` では欄の項目名と上限（CR-951））。根拠 `FR-076` ・ `NT-3` ・ `NT-8` ・ `IN-4` ・ `SK-19` ・ `IR-3`

表に無い出来事は `notificationDisplayStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 8（葉の状態 2 × 出来事 4）、ガードの枝ごとに数えて 16。

### ステートマシン `changeDeliveryStateMachine`

[![changeDeliveryStateMachine](fig-sm-changeDeliveryStateMachine.svg)](fig-sm-changeDeliveryStateMachine.svg)

| 出来事 | `idle` | `delivering` |
| --- | --- | --- |
| `notifications/documentReplaced` | → `delivering` | — |
| `notifications/changeDelivered` | — | → `idle` [not `hasSilentWatcher`（`event.silentWatchers > 0`）]<br>→ `idle` [`hasSilentWatcher`（`event.silentWatchers > 0`）] / `raiseNotification`（`RS-23`） |

- `changeDeliveryStateMachine.idle` —— 初期。根拠 `WS-7`
- `changeDeliveryStateMachine.delivering` —— 根拠 `WS-2` ・ `RS-9` ・ `CA-3`

表に無い出来事は `changeDeliveryStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 4（葉の状態 2 × 出来事 2）、ガードの枝ごとに数えて 5。

## 身振り（`gesture`）

**表 T-289 — 身振りのステートマシン**

本表は、出来事の定義・根の値・ステートマシンごとの状態遷移表と状態の一覧からなる。  
状態遷移表の行はそのステートマシンを動かす出来事、列はそのステートマシンの葉の状態、升は「→ 次の状態 [ガード] / 副作用」である。  
ガードは名と条件を「`名`（`条件`）」と刷り、条件は同じ領域のガードの一覧と同じである。  
状態に entry ／ exit の副作用があるステートマシンは、出来事の行の上に `entry` ／ `exit` の行を置く —— その状態へ入る遷移・出る遷移が、出 → 遷移の副作用 → 入の順に起こし、自己への遷移（「→ 自己」）は起こさない。  
升の「—」は変化なし（同じ参照）を表す。  
ガードの付いた枝がすべての場合を覆わない升には「それ以外 → —」を添え、どの場合に何が起きるかを升ごとに言い切る。  
親の状態に置いた升は、その子のすべての列に同じ升を刷り、「親 … の升」と書き添える。

### 身振りの出来事

| 出来事 | どこから来るか | 運ぶ値 | 動かすもの |
| --- | --- | --- | --- |
| `gesture/pointerPressed` | 入力（ポインターを押した。入力の源は、身振りを持つあいだ次の押下を報告しない）: `CS-2` ・ `IN-1` | `pressRow`（`PTD-7` ・ `PTD-1` ・ `PTD-2` ・ `PTD-3` ・ `PTD-4` ・ `PTD-4a` ・ `PTD-5`。押下の行。呼び手が構え・`Dual Cursor`・選択から詰める。`PTD-7`（選択をコピーする）は文書を変える押下である） ／ `pressedOn`（押したもの —— 当たった掴みか、画面の場所（入口・グリップ・パネルの境界・タスクグループの掴み代・スクロールつまみ）。座標は運ばない） | `pointerPressStateMachine` ・ `taskGroupGrabStateMachine` |
| `gesture/pointerReleased` | 入力（押していたボタンを離した）: `IN-1` ・ `CS-2` | — | `pointerPressStateMachine` ・ `taskGroupGrabStateMachine` |
| `gesture/pressInterrupted` | 入力（`Esc`（`IN-4` の進行中のドラッグの段。段は呼び手が決める）／ 離す前にポインターが失われた（`IN-1a`））: `IN-1` ・ `IN-1a` ・ `IN-4` | — | `pointerPressStateMachine` ・ `taskGroupGrabStateMachine` |
| `gesture/taskGroupGrabTravelPassed` | 入力（タスクグループを掴んだまま、押した点から初めて `S-208` を超えて動いた）: `HF-15` ・ `S-208` | — | `taskGroupGrabStateMachine` |
| `gesture/entryRepeatTimeElapsed` | 時間（`startEntryRepeat` の待ち（`S-172`）か、`repeatHeldEntry` の待ち（`S-173`）が明けた）: `FR-018` ・ `S-172` ・ `S-173` | — | `pointerPressStateMachine` |

### 身振りのガード

升が名で引くガードと、その条件（本書の頭の「ガードの条件の書き方」で書く）。

| ガード | 条件 | 根拠 |
| --- | --- | --- |
| `isDocumentChangingPress` | <code>(event.pressedOn == null &#124;&#124; event.pressedOn.kind == 'grab') &amp;&amp; !(event.pressRow in ['PTD-1', 'PTD-5']) &#124;&#124; event.pressedOn != null &amp;&amp; !(event.pressedOn.kind in ['grab', 'scrollbarThumb']) &amp;&amp; !(event.pressedOn.kind == 'entry' &amp;&amp; event.pressedOn.entry in ['IC-12', 'IC-13', 'IC-14', 'IC-15'])</code>（押下の先を先に問い、押下の行は後に問う —— 描いた入口の押下は `PTD-5` に落ちるので、行を先に問うとパレットのどの押下も `AG-9` から外れる。文書を変えない押下は、見るだけの押下行（`PTD-1`・`PTD-5`）、スクロールつまみ（`UN-8`）、押し続けると繰り返す入口（`UN-8`）である。⚠️ 式は今の判定を書いた —— パネルの境界（`UN-16`）・パレットのグリップ（`FR-053`）・`PTD-2`・`PTD-4a`・繰り返さない入口を「元に戻す」の対象（表 T-027）と突き合わせると外れうる。どちらが正かは決めていない） | `AG-9` ・ `UN-8` ・ `UN-9` ・ `UN-16` ・ `PTD-1` ・ `PTD-5` ・ `FR-018` ・ `FR-053` |
| `isHeldOnRepeatingEntry` | `pointerPressStateMachine.pressedOn.kind == 'entry' && pointerPressStateMachine.pressedOn.entry in ['IC-12', 'IC-13', 'IC-14', 'IC-15']`（押し続けている押下が、押し続けると繰り返す入口の上にある（刻みの出来事は押下の先を運ばない）） | `FR-018` ・ `S-173` |
| `isOnPaletteBand` | `pointerPressStateMachine.pressedOn.kind == 'paletteBand'` | `FR-053` ・ `GR-19` |
| `isOnRepeatingEntry` | `event.pressedOn.kind == 'entry' && event.pressedOn.entry in ['IC-12', 'IC-13', 'IC-14', 'IC-15']` | `FR-018` ・ `S-172` |
| `isTaskGroupGrabStrip` | `event.pressedOn.kind == 'taskGroupGrabStrip'` | `HF-15` ・ `GR-20` |

### 根 `gesture` の値

運ぶ値: —。  
根拠: `CS-2`。

根の運ぶ値だけを書き換える出来事は無い。

**図 F-035 — 身振りの状態遷移**

ステートマシンごとに 1 つの図に分け、そのステートマシンの節に置く。ステートマシンどうしは直交する。  
図は UML のステートマシン図である —— 矢印のラベルは「出来事 [ガード] / 副作用」、同じ 2 つの状態を結ぶ遷移は 1 本の矢印に 1 行ずつ並べる。ガードは名で書き、条件は同じ領域のガードの一覧が持つ。  
行き先が運ぶ値で決まる升は選択の擬似状態（◇）で分ける。entry ／ exit は状態の箱の中に書く。  
⭐ 遷移の全数は 表 T-289 の状態遷移表が持つ。図と表はどちらも原稿から刷る。

### ステートマシン `pointerPressStateMachine`

[![pointerPressStateMachine](fig-sm-pointerPressStateMachine.svg)](fig-sm-pointerPressStateMachine.svg)

| 出来事 | `notPressed` | `changingDocument` | `viewingDocument` |
| --- | --- | --- | --- |
| `gesture/pointerPressed` | → `changingDocument` [`isDocumentChangingPress`（<code>(event.pressedOn == null &#124;&#124; event.pressedOn.kind == 'grab') &amp;&amp; !(event.pressRow in ['PTD-1', 'PTD-5']) &#124;&#124; event.pressedOn != null &amp;&amp; !(event.pressedOn.kind in ['grab', 'scrollbarThumb']) &amp;&amp; !(event.pressedOn.kind == 'entry' &amp;&amp; event.pressedOn.entry in ['IC-12', 'IC-13', 'IC-14', 'IC-15'])</code>）]<br>→ `viewingDocument` [not `isDocumentChangingPress`（<code>(event.pressedOn == null &#124;&#124; event.pressedOn.kind == 'grab') &amp;&amp; !(event.pressRow in ['PTD-1', 'PTD-5']) &#124;&#124; event.pressedOn != null &amp;&amp; !(event.pressedOn.kind in ['grab', 'scrollbarThumb']) &amp;&amp; !(event.pressedOn.kind == 'entry' &amp;&amp; event.pressedOn.entry in ['IC-12', 'IC-13', 'IC-14', 'IC-15'])</code>） & `isOnRepeatingEntry`（`event.pressedOn.kind == 'entry' && event.pressedOn.entry in ['IC-12', 'IC-13', 'IC-14', 'IC-15']`）] / `startEntryRepeat`（前の待ちを捨てて張り直す）<br>→ `viewingDocument` [not `isDocumentChangingPress`（<code>(event.pressedOn == null &#124;&#124; event.pressedOn.kind == 'grab') &amp;&amp; !(event.pressRow in ['PTD-1', 'PTD-5']) &#124;&#124; event.pressedOn != null &amp;&amp; !(event.pressedOn.kind in ['grab', 'scrollbarThumb']) &amp;&amp; !(event.pressedOn.kind == 'entry' &amp;&amp; event.pressedOn.entry in ['IC-12', 'IC-13', 'IC-14', 'IC-15'])</code>） & not `isOnRepeatingEntry`（`event.pressedOn.kind == 'entry' && event.pressedOn.entry in ['IC-12', 'IC-13', 'IC-14', 'IC-15']`）] | — | — |
| `gesture/pointerReleased` | — | → `notPressed` | → `notPressed` |
| `gesture/pressInterrupted` | — | → `notPressed` [`isOnPaletteBand`（`pointerPressStateMachine.pressedOn.kind == 'paletteBand'`）] / `restorePaletteCorner`（パレットを押した時点の角へ戻す）<br>→ `notPressed` [not `isOnPaletteBand`（`pointerPressStateMachine.pressedOn.kind == 'paletteBand'`）] | → `notPressed` [`isOnPaletteBand`（`pointerPressStateMachine.pressedOn.kind == 'paletteBand'`）] / `restorePaletteCorner`（パレットを押した時点の角へ戻す）<br>→ `notPressed` [not `isOnPaletteBand`（`pointerPressStateMachine.pressedOn.kind == 'paletteBand'`）] |
| `gesture/entryRepeatTimeElapsed` | — | — | → 自己 [`isHeldOnRepeatingEntry`（`pointerPressStateMachine.pressedOn.kind == 'entry' && pointerPressStateMachine.pressedOn.entry in ['IC-12', 'IC-13', 'IC-14', 'IC-15']`）] / `repeatHeldEntry`（入口の命令をもう 1 度実行し、`S-173` の待ちを張る）<br>それ以外 → — |

- `pointerPressStateMachine.notPressed` —— 初期。根拠 `IN-1` ・ `AG-9`
- `pointerPressStateMachine.changingDocument` —— 運ぶ値 `pressRow`（押した時点の押下の行） ／ `pressedOn`（押したもの）。根拠 `AG-9` ・ `WS-2` ・ `CS-2` ・ `IN-4` ・ `UN-4`
- `pointerPressStateMachine.viewingDocument` —— 運ぶ値 `pressRow`（押した時点の押下の行） ／ `pressedOn`（押したもの）。根拠 `AG-9` ・ `UN-8` ・ `UN-9` ・ `IN-4` ・ `FR-018`

表に無い出来事は `pointerPressStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 12（葉の状態 3 × 出来事 4）、ガードの枝ごとに数えて 17。

### ステートマシン `taskGroupGrabStateMachine`

[![taskGroupGrabStateMachine](fig-sm-taskGroupGrabStateMachine.svg)](fig-sm-taskGroupGrabStateMachine.svg)

| 出来事 | `notGrabbed` | `grabbed.grabPressed` | `grabbed.carrying` |
| --- | --- | --- | --- |
| `gesture/pointerPressed` | → `grabbed` [`isTaskGroupGrabStrip`（`event.pressedOn.kind == 'taskGroupGrabStrip'`）]<br>それ以外 → — | — | — |
| `gesture/pointerReleased` | — | → `notGrabbed`（親 `grabbed` の升） | → `notGrabbed`（親 `grabbed` の升） |
| `gesture/pressInterrupted` | — | → `notGrabbed`（親 `grabbed` の升） | → `notGrabbed`（親 `grabbed` の升） |
| `gesture/taskGroupGrabTravelPassed` | — | → `grabbed.carrying` | — |

- `taskGroupGrabStateMachine.notGrabbed` —— 初期。根拠 `HF-15`
- `taskGroupGrabStateMachine.grabbed` —— 根拠 `HF-15`
- `taskGroupGrabStateMachine.grabbed.grabPressed` —— 初期。親 `taskGroupGrabStateMachine.grabbed`。根拠 `HF-15` ・ `GR-20` ・ `S-208`
- `taskGroupGrabStateMachine.grabbed.carrying` —— 親 `taskGroupGrabStateMachine.grabbed`。根拠 `HF-15`

表に無い出来事は `taskGroupGrabStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 12（葉の状態 3 × 出来事 4）、ガードの枝ごとに数えて 13。

## ファイル操作と問い（`fileFlow`）

**表 T-290 — ファイル操作と問いのステートマシン**

本表は、出来事の定義・根の値・ステートマシンごとの状態遷移表と状態の一覧からなる。  
状態遷移表の行はそのステートマシンを動かす出来事、列はそのステートマシンの葉の状態、升は「→ 次の状態 [ガード] / 副作用」である。  
ガードは名と条件を「`名`（`条件`）」と刷り、条件は同じ領域のガードの一覧と同じである。  
状態に entry ／ exit の副作用があるステートマシンは、出来事の行の上に `entry` ／ `exit` の行を置く —— その状態へ入る遷移・出る遷移が、出 → 遷移の副作用 → 入の順に起こし、自己への遷移（「→ 自己」）は起こさない。  
升の「—」は変化なし（同じ参照）を表す。  
ガードの付いた枝がすべての場合を覆わない升には「それ以外 → —」を添え、どの場合に何が起きるかを升ごとに言い切る。  
親の状態に置いた升は、その子のすべての列に同じ升を刷り、「親 … の升」と書き添える。

### ファイル操作と問いの出来事

| 出来事 | どこから来るか | 運ぶ値 | 動かすもの |
| --- | --- | --- | --- |
| `fileFlow/documentOpenAsked` | 入力（開く入口・`Ctrl` ＋ `O`、ファイルをドロップした、`Ctrl` ＋ `R`、重ねる予定が無いときの前回予定の入口）: `IC-1` ・ `SK-10` ・ `OP-2` ・ `CHN-1` ・ `SK-21` ・ `OP-13` ・ `IC-4` ・ `OP-15` | `openRoute`（`OP-2` ・ `OP-13` ・ `OP-15`。`chooser`（開く入口・`Ctrl` ＋ `O`）／ `drop`（ファイルをドロップした）／ `reopen`（`Ctrl` ＋ `R`）／ `baseline`（重ねる予定が無いときの前回予定の入口。`OP-3` を問わずに重ねる）） | `fileOperationStateMachine` |
| `fileFlow/agentDocumentHanded` | 入力（`Agent API` が文書を渡した（`openRoute` は `handed`））: `AM-8` ・ `FR-022` | — | `fileOperationStateMachine` |
| `fileFlow/agentReopenAsked` | 入力（`Agent API` が、開いているファイルの読み直しを求めた（`openRoute` は `agentReopen`））: `AM-38` ・ `OP-22` | — | `fileOperationStateMachine` |
| `fileFlow/documentFileWriteAsked` | 入力（`Ctrl` ＋ `S`、エクスポートフォーマットを選んだ、遅延診断の修正案の `IC-157` ・ `IC-158` を押した、遅延診断レポートの `IC-140`（`.md`）・`IC-169`（`.tsv`）を押した）: `SK-11` ・ `FR-060` ・ `SK-12` ・ `FR-096` ・ `U-54` ・ `IC-157` ・ `IC-158` ・ `FR-155` ・ `IC-140` ・ `FR-134` ・ `IC-169` | `writeForm`（`FR-060` ・ `FR-096` ・ `FR-155` ・ `SX-3` ・ `FR-134` ・ `RW-20`。保存（`Ctrl` ＋ `S`）か、`U-54` で選んだエクスポートフォーマットか、直す前の保存。形は `kind`（`save`・`export`・`beforeFixOverwrite`・`beforeFixBackup`・`delayReportExport`・`delayFixRecordExport`）を持つ組であり、`export` は選んだ形式の行 ID（表 T-024 の `IO-n`）を `format` に持つ —— `beforeFixOverwrite`（`IC-157`。`SK-11` と同じ道で `GRS JSON` を書く）／ `beforeFixBackup`（`IC-158`。`RW-15` の選択面でバックアップを書く —— `SX-3`）／ `delayReportExport`（`IC-140`。遅延診断レポートを 表 T-024 の `IO-8` で書く —— 表 T-346 の `RW-7`）／ `delayFixRecordExport`（`IC-169`。修正の記録の表を `IO-9` で書く —— `RW-20`）。⭐ どの形も同じ書き込みの状態を通るので、上書きの問い（`QN-4`）への答えが書き込みに届き、答えの後に次の保存を受ける。⭐ `delayReportExport`・`delayFixRecordExport` が書く中身（レポートと修正の記録の表）は、入口を押した時点の窓の中身で取る —— 保存（`CS-4`）が押した時点の文書を書くのと同じであり、上書きの問いに答えるまでの間に窓が数え直しても、書く中身は変わらない） ／ `fixBundle`（`FR-155` ・ `UN-21`。`writeForm` が `beforeFixOverwrite` ／ `beforeFixBackup` のときだけ持つ —— チェックの入った行の直し（表 T-373 の命令の列）。ほかでは `null`） | `fileOperationStateMachine` |
| `fileFlow/openChoiceAnswered` | 入力（`U-56` の 3 つの入口）: `IC-71` ・ `IC-72` ・ `IC-73` ・ `OP-3` | `openChoice`（`OP-3`。置き換え ／ 合流 ／ 重ね） ／ `question`（`QN-5`。置き換えを選んだときに立てる問い。挙げる名前は操作を始めた時点の文書（`CS-4`）。呼び手が詰める） | `fileOperationStateMachine` ・ `confirmationStateMachine` |
| `fileFlow/mergeMappingAnswered` | 入力（`U-61` の 3 つの入口。壊れた所の問い（`FR-382`）では `IC-97` だけが出る）: `IC-95` ・ `IC-96` ・ `IC-97` ・ `FR-022` ・ `FR-382` | `mergeMapping`（`MM-1` ・ `MM-2` ・ `MM-4`） | `fileOperationStateMachine` |
| `fileFlow/confirmationAnswered` | 入力（`Yes` / `No`、`y` / `n`、`Esc`）: `NT-7` ・ `IN-4` | `isProceeding`（`NT-7`。`Esc`（`IN-4` の段 `confirmation`）は偽。段は呼び手が決める） | `fileOperationStateMachine` ・ `confirmationStateMachine` |
| `fileFlow/changeQuestionRaised` | 入力（確認を要る書き込みのバッチ（タスクグループの削除・配下のタスクを持つ `Task` の削除・すべてのタスクグループの削除）、担当の削除、掴んで運んだタスクグループの移動と深すぎる配下の引き上げ（表 T-051 の `HF-15`）、AI がファイルを開くよう求めた（`AM-29`、`QN-17`）、取次がバージョンで断った（`AG-12` の ②。GoodRelax Scheduler Relay が古いときは `QN-18`、ページが古いときは `QN-19`。`agentApi` の副作用 `raiseRelayVersionQuestion`・`raisePageVersionQuestion` の後にシェルが送る））: `FR-032` ・ `FR-099` ・ `QN-1` ・ `QN-2` ・ `QN-3` ・ `QN-10` ・ `IC-66` ・ `IC-106` ・ `HF-20` ・ `HF-15` ・ `QN-16` ・ `AM-29` ・ `QN-17` ・ `AG-12` ・ `QN-18` ・ `QN-19` | `question`（`QN-1` ・ `QN-2` ・ `QN-3` ・ `QN-10` ・ `QN-16` ・ `QN-17` ・ `QN-18` ・ `QN-19`） ／ `owedAction`（「続ける」で行う書き込みのバッチ —— `QN-17` では、`IC-1` と同じ道でファイルを選ぶダイアログを開くこと —— `QN-18` では、ダウンロードページ（`S-350`）を新しいタブで開くこと —— `QN-19` では、取次が配るページのアドレスを新しいタブで開くこと） | `confirmationStateMachine` |
| `fileFlow/newDocumentEntryPressed` | 入力（新しく始める入口・`N`）: `IC-98` ・ `SK-25` ・ `FR-095` | `question`（`QN-5`。いまの文書を捨てる問い。呼び手が詰める） | `confirmationStateMachine` |
| `fileFlow/grsResetEntryPressed` | 入力（GRS リセットの入口）: `IC-139` ・ `FR-153` | `question`（`QN-11`。GRS をリセットする問い。挙げる名前は、未保存の編集があるときだけ、いまの文書。呼び手が詰める） | `confirmationStateMachine` |
| `fileFlow/flowSurfaceClosed` | ほかの領域の結果（画面の値の副作用 `tellFlowSurfaceClosed`。人が `×`・`Esc`・`U-72`・`U-73` のキャンセル（`IC-52`）で面を閉じた）: `IC-52` ・ `IN-4` | `surfaceName`（`U-56` ・ `U-61` ・ `U-62` ・ `U-72` ・ `U-73`） | 根 ・ `fileOperationStateMachine` |
| `fileFlow/documentFileRead` | 副作用の結果（`readDocumentFile` が読み、形式を判じ、検証を通した）: `OP-5` ・ `OP-12` ・ `FR-023` | `question`（`QN-5`。読み直すときに立てる問い。挙げる名前は操作を始めた時点の文書（`CS-4`）。副作用の実行が詰める） ／ `incomingFile`（`OP-16`。読んだファイルの名前（ファイルを持たずに渡された文書では無い）と、読んだ中身のバイト数と、読んだ文書の文書名（`AT-3`。無いこともある）。`Open As Dialog` が出す。副作用の実行が詰める） ／ `isReplacePermitted`（`AM-38` ・ `OP-22` ・ `OP-4` ・ `QN-22` ・ `QN-30`。`openRoute` が `agentReopen` のときだけ読む —— `OP-22` の⑤と⑥を、読み終えた時点で満たせば真。ほかの道では偽を運ぶ。読んだ MSPDI が `MR-16` で取り込める前回予定を持ち、`reopenFile` が `appliesMspdiBaseline` を持たないときは偽 —— `OP-4` は、画面に問いを出さず、`importNotApplied`（訳 `mspdiBaselineChoiceNeeded`）で読み直しを断る（BGQA137 の問 8 の b）。読んだファイルのタスクが取り込むタスクに無いタスクを親か先行として指し、`reopenFile` が `removesMissingReferences` を持たないときも偽 —— `IMPS-2320` は、画面に問いを出さず、`importNotApplied`（訳 `missingReferenceChoiceNeeded`）で読み直しを断る（BGQA143 の問 8 の a）。2 つが同時に当たるときは `missingReferenceChoiceNeeded` を運ぶ） ／ `documentFormat`（`OP-12` ・ `IO-1`。`OP-12` が判じた形式。`IO-1`（MSPDI XML）のときだけ、人が開く道で `OP-24` の制限事項の画面を出す） | `fileOperationStateMachine` ・ `confirmationStateMachine` |
| `fileFlow/documentOpenFailed` | 副作用の結果（読めない・選ばなかった・検証が拒んだ・読み直す相手が無い・反映を拒まれた・重ねる MSPDI が前回予定を持たなかった（`RS-122`）・重ねの問い `QN-23` に No と答えた（`OP-9`） —— 告げるのは副作用の中身）: `OP-5` ・ `OP-13` ・ `FR-023` ・ `OP-9` ・ `RS-122` ・ `QN-23` | — | `fileOperationStateMachine` |
| `fileFlow/mergeMappingAsked` | 副作用の結果（`importIncomingDocument` が対応付けを問うことになった）: `FR-022` ・ `U-61` ・ `FR-073` | `mergeCandidates`（`U-61`） ／ `unreadColumns`（`FR-073`） | `fileOperationStateMachine` |
| `fileFlow/brokenSpotsAsked` | 副作用の結果（`readDocumentFile` が、バージョンが同じ文書に壊れた所（表 T-660 の `IMPS-2012`）を見つけた。開き方を問う前に問う）: `FR-382` ・ `U-61` | `unreadColumns`（`FR-382`。捨てる知らない列の名） ／ `leftOutTaskNames`（`FR-382`。続けたときに捨てる `Task` の名前（配下のタスクを含む）。副作用の実行が詰める） ／ `cutTexts`（`FR-382` ・ `FR-396`。続けたときに後ろを切る文（表 T-660 の `IMPS-2012` の ③）。1 つにつき、物の種類・物の名前（名前の無い物は並びの順）・列の鍵・今の字の数・上限） ／ `leftOutHyperlinkUrls`（`FR-382` ・ `FR-396`。続けたときに外す、上限を超えたハイパーリンクの URL。形は `cutTexts` と同じ） | `fileOperationStateMachine` |
| `fileFlow/brokenSpotsAccepted` | 入力（`U-61` の「続けて開く」）: `IC-170` ・ `FR-382` | — | `fileOperationStateMachine` |
| `fileFlow/limitationsAccepted` | 入力（`MSPDI Import Limitations Dialog`（`U-72`）と `MSPDI Export Limitations Dialog`（`U-73`）の OK）: `OP-24` ・ `FR-057` ・ `NT-8` | — | `fileOperationStateMachine` ・ `confirmationStateMachine` |
| `fileFlow/documentOpenApplied` | 副作用の結果（`GRS` がインポートを文書に反映した。起動時に渡された文書を読み終えたとき（`OP-14`）も、`reportedCounts` を運ぶために送る）: `RD-3` ・ `RD-4` ・ `FR-023` ・ `FR-101` ・ `OP-14` | `droppedTaskNames`（`RS-50`） ／ `skippedPredecessorLinks`（`RS-121`。イベントは除いた先行の指定ごとに、後続タスクの名前（`successorName`。名前を持たないタスクでは `null`）と先行タスクの `UID`（`predecessorUid`）の組を運ぶ —— `U-62` に並べる中身（`MR-18`）と同じである。指定を一つも除かなかったとき、イベントは空の配列を運ぶ。） ／ `removedParentReferences`（`RS-142`。イベントは除いた親の指定ごとに、子タスクの名前（`childName`。名前を持たないタスクでは `null`）と親の `UID`（`parentUid`。すぐ上の深さに親になる行が無い子では `null`）の組を運ぶ —— `U-62` に並べる中身（`MR-18`・`IMPS-2320`）と同じである。指定を一つも除かなかったとき、イベントは空の配列を運ぶ。） ／ `skippedBaselines`（`RS-141`。イベントは取り込まなかった前回予定ごとに、タスクの名前（`taskName`。名前を持たないタスクでは `null`）と、使えなかった開始の字（`start`）と終了の字（`finish`）の組を運ぶ —— 使えた方は `null`。`U-62` に並べる中身（`MR-16`・`MR-18`）と同じである。作成者が `QN-22` に No と答えたときと、取り込まなかった前回予定が無いとき、イベントは空の配列を運ぶ。） ／ `missingTaskNames`（`RS-73` ・ `MG-11`。合流で、前回のインポートでは届いていて今回届かなかった `Task` の名前。合流でなければ空） ／ `exceptionDaysWithUnreadTimes`（`RS-114`。置き換え（表 T-024a の `OP-3`）で MSPDI を文書にしたとき、プロジェクトカレンダーの繰り返しの無い稼働の例外日のうち、`GRS` が持てない時間帯を持ち回る例外日の始まりの日（`fromDate`）と名前（`name`、空なら `null`）の組の列。始まりの日の順。置き換えでなければ空） ／ `reportedCounts`（`FR-076` ・ `U-62`。インポートの中で上がった、表 T-233 の表示の仕方が「`U-62` に並べる」の理由と件数 —— `reason`（表 T-233 の行）と `count`（件数）と `insertedValues`（理由の文に差し込む値。差し込み先の名と字の組で、差し込む値を持たない理由では無い）の組の列。`RS-112` は `zone`・`place`・`value`・`converted`、`RS-113` は `fromZone`・`zone` を運ぶ（`count` は `RS-112` では換算した値の個数、`RS-113` では文書のタイムゾーンの差で換算した値の個数で、0 の理由を並べないために数え、`RS-113` の文には出さない）。`RS-115` は `items` を運ぶ —— 違っていた基本情報の項目の行 ID（`PF-1`〜`PF-6` と `PF-8`）を 表 T-224 の行の順に `,` でつないだ字で、画面が辞書の `documentInfoItems` の語に引き、日本語は「、」、英語は「, 」でつないで文に差し込む（`count` は違っていた項目の数で、文には出さない）。相乗りする理由は同じ理由に数える。`GRS` が文書に反映しなかったインポートの件数は運ばない） ／ `openedFileName`（`FR-101`。無いこともある） ／ `openChoice`（`OP-3` ・ `RD-3` ・ `RD-4`。置き換え（`RD-4`）か、合流・重ね（`RD-3`）か） ／ `isHandedDocument`（`AM-8` ・ `OP-14` ・ `FR-100`。反映した文書が `Agent API` の `importDocument` から渡された文書（`agentDocumentHanded`）なら真。ファイルを読んだ道（`chooser`・`drop`・`reopen`・`baseline`・`agentReopen`）と起動時に渡された文書（`OP-14`）では偽。`unsavedEditsStateMachine` が、置き換えた文書をどのファイルにも書かれていない文書とみなすかを判じる（`FR-100` の `IMPS-2123`）） | 根 ・ `fileOperationStateMachine` ・ `unsavedEditsStateMachine` |
| `fileFlow/overwriteQuestionRaised` | 副作用の結果（`writeDocumentFile` の途中で、上書きを問う相手を見つけた（文書は作成者が同じとみなせない相手、文書でないファイルは中身がある相手 —— `DI-4`。開いたファイルは、中身が画面の文書のもとになった中身と違う相手 —— `IMPS-2140`） —— `fileOperationStateMachine` が `writingDocumentFile` にいる間だけ来る（ファイルへ書くどの入口も `documentFileWriteAsked` を通る））: `DI-4` ・ `QN-4` ・ `QN-20` ・ `QN-21` | `question`（`QN-4` ・ `QN-20` ・ `QN-21`） | `confirmationStateMachine` |
| `fileFlow/baselineQuestionRaised` | 副作用の結果（`importingDocument` の途中で、開く MSPDI に `MR-16` が取り込める前回予定を見つけた —— `fileOperationStateMachine` が `importingDocument` にいる間だけ来る。置き換えでは `QN-5` の答えの後、合流では `U-61` の答えの後に `QN-22` を運んで来る（BGQA136 の問 3-1）。重ねでは、今の文書が前回予定を持つときだけ `QN-23` を運んで来る（`OP-9`、BGQA137 の問 7-1）。`agentReopen` では来ない（`appliesMspdiBaseline` が無ければ `isReplacePermitted` が偽で読み直しをやめ、有れば問わずに引数どおり反映する））: `OP-4` ・ `OP-9` ・ `MR-16` ・ `QN-22` ・ `QN-23` | `question`（`QN-22` ・ `QN-23`） | `confirmationStateMachine` |
| `fileFlow/missingReferenceQuestionRaised` | 副作用の結果（`importingDocument` の途中で、読んだファイルのタスクが、取り込むタスクに無いタスクを親か先行として指すのを見つけた（`IMPS-2320`）—— 置き換えと合流で、前回予定の問い（`QN-22`）より先に `QN-30` を運んで来る。前回予定の重ねでは来ない。`agentReopen` では来ない（`removesMissingReferences` が無ければ `isReplacePermitted` が偽で読み直しをやめ、有れば問わずに引数どおり進む —— `IMPS-2320`、`OP-22` の⑨）。開く経路は問いを 1 つずつ出すので、この問いは、ほかの問いが答えを待つ間には来ない。前の問い（`QN-5`・`U-61` の答えや `FR-382` の問い）の答えと同じ入力で来て、`confirmationStateMachine` が答えを受ける前に着いたときだけ `questionAsked` で受け、自己遷移で問いを `QN-30` に差し替える（`baselineQuestionRaised` と同じ））: `FR-023` ・ `MR-15` ・ `QN-30` | `question`（`QN-30`） | `confirmationStateMachine` |
| `fileFlow/documentFileSaved` | 副作用の結果（`GRS JSON` が書けた（表 T-340 の `SX-1`。`SK-11` でも `IC-2` でも保存である））: `FR-060` ・ `FR-101` ・ `SX-1` | `openedFileName`（`FR-101`。無いこともある） | 根 ・ `fileOperationStateMachine` ・ `unsavedEditsStateMachine` |
| `fileFlow/diagnosticFixBackupSaved` | 副作用の結果（直す前のバックアップの `GRS JSON` が書けた（表 T-340 の `SX-3`）。保存ではない —— 上書きする先・未保存の編集・ヘッダーのファイルの状態を変えない）: `SX-3` ・ `FR-155` ・ `RW-15` | — | `fileOperationStateMachine` |
| `fileFlow/documentFileWriteEnded` | 副作用の結果（`GRS JSON` 以外の形式のエクスポート（遅延診断レポートの `IO-8` と修正の記録の `IO-9` を含む）が終わった（表 T-340 の `SX-2`）、保存・エクスポートが書けなかった（告げるのは副作用の中身）、または上書きの問い（`QN-4`）に `No` か `Esc` で答えて書くのを取りやめた（何も書かず、何も告げない）。⛔ `delayReportExport`・`delayFixRecordExport` の書き込みは、書けても書けなくても取りやめても、必ず本イベントで終わり、`documentFileSaved` を送らない —— `documentFileSaved` は `unsavedEditsStateMachine` を `nothingUnsaved` にするので、取り違えると文書の未保存の印が消える（`FR-100`））: `FR-096` ・ `CS-4` ・ `SX-2` ・ `QN-4` ・ `IO-8` ・ `IO-9` | — | `fileOperationStateMachine` |
| `fileFlow/documentEditApplied` | 副作用の結果（画面か `Agent API` からの書き込み（表 T-067 の 1 巡）か、「元に戻す」・やり直しの差し替えが受け入れられた。合流・重ね（`RD-3`）では送らない。受け入れられて文書が変わったときだけ送る（`FR-100`） —— 文書を変えなかった書き込み（「元に戻す」の手を積まない書き込み）では送らない。中身は比べ直さず、書き込みの後の文書が前の文書そのもの（同じ参照）かで判じる）: `WS-6` ・ `RD-1` ・ `RD-2` ・ `FR-100` | `isBackToSavedDocument`（`FR-100` ・ `RD-1` ・ `RD-2`。差し替えた後の文書が、未保存の印を下ろした時点（保存・置き換え・新しく始める・起動）に持っていた文書そのもの（同じ参照）なら真。中身を比べ直さない。機械も根も文書を持たないので、印を下ろした時点の文書を持つ `SingleHtmlShell` が判じて詰め、ガードはこの値を読むだけである（`isProceeding` と同じ形）） | `unsavedEditsStateMachine` |
| `fileFlow/newDocumentApplied` | 副作用の結果（`carryOutOwedAction`（新しく始めること）の差し替えが受け入れられた）: `FR-095` ・ `RD-7` | — | 根 ・ `unsavedEditsStateMachine` |
| `fileFlow/startupDocumentHeld` | 副作用の結果（起動時の文書の差し替えが受け入れられた）: `FR-062` ・ `RD-6` | — | `unsavedEditsStateMachine` |

### ファイル操作と問いのガード

升が名で引くガードと、その条件（本書の頭の「ガードの条件の書き方」で書く）。

| ガード | 条件 | 根拠 |
| --- | --- | --- |
| `hasAnythingToReport` | <code>event.droppedTaskNames.length &gt; 0 &#124;&#124; event.skippedPredecessorLinks.length &gt; 0 &#124;&#124; event.removedParentReferences.length &gt; 0 &#124;&#124; event.skippedBaselines.length &gt; 0 &#124;&#124; event.missingTaskNames.length &gt; 0 &#124;&#124; event.exceptionDaysWithUnreadTimes.length &gt; 0 &#124;&#124; event.reportedCounts.length &gt; 0</code> | `FR-023` ・ `MG-14` ・ `U-62` ・ `FR-076` ・ `RS-121` ・ `RS-114` ・ `RS-141` ・ `RS-142` |
| `isBackToSavedDocument` | `event.isBackToSavedDocument`（「元に戻す」・やり直しの反映で、文書が印を下ろした時点の文書そのものに戻ったかは、呼び手が判じて運ぶ） | `FR-100` |
| `isAgentReopenRoute` | `fileOperationStateMachine.openRoute == 'agentReopen'` | `AM-38` ・ `OP-22` |
| `isBaselineRoute` | `fileOperationStateMachine.openRoute == 'baseline'` | `OP-15` |
| `isDifferenceReviewSurface` | `event.surfaceName == 'U-61'` | `U-61` ・ `MG-6` |
| `isFileOperationQuestion` | `confirmationStateMachine.owedAction == null`（ファイル操作が自ら立てた問い（`OP-4`・`DI-4`）は、答えた後に果たす操作を運ばない） | `OP-4` ・ `DI-4` ・ `NT-7` |
| `isImportCanceled` | `event.mergeMapping.kind == 'cancelImport'` | `MM-4` ・ `MG-6` |
| `isImportReportSurface` | `event.surfaceName == 'U-62'` | `U-62` |
| `isOpenChooserSurface` | `event.surfaceName == 'U-56'` | `U-56` ・ `OP-3` |
| `isOverwriteQuestion` | `confirmationStateMachine.question.question in ['QN-4', 'QN-20', 'QN-21']` | `DI-4` ・ `QN-4` ・ `QN-20` ・ `QN-21` |
| `isBaselineQuestion` | `confirmationStateMachine.question.question in ['QN-22', 'QN-23']` | `OP-4` ・ `OP-9` ・ `QN-22` ・ `QN-23` |
| `isMissingReferenceQuestion` | `confirmationStateMachine.question.question in ['QN-30']` | `FR-023` ・ `QN-30` |
| `isProceeding` | `event.isProceeding` | `NT-7` |
| `isReplaceChoice` | `event.openChoice == 'replace'` | `OP-3` ・ `OP-4` |
| `isHandedDocument` | `event.isHandedDocument` | `AM-8` ・ `FR-100` |
| `isReplacePermitted` | `event.isReplacePermitted` | `AM-38` ・ `OP-22` ・ `OP-4` |
| `isReplaceWithoutChooser` | <code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>（読み直す（`OP-13`）か、ファイルをドロップした（`OP-19`）。どちらも `Open As Dialog` を出さずに置き換えに定める） | `OP-13` ・ `OP-19` |
| `isLimitationsSurface` | `event.surfaceName in ['U-72', 'U-73']` | `U-72` ・ `U-73` ・ `OP-24` ・ `FR-057` |
| `isMspdiDocument` | `event.documentFormat == 'IO-1'` | `OP-12` ・ `OP-24` ・ `IO-1` |
| `isMspdiExport` | `event.writeForm.kind == 'export' && event.writeForm.format == 'IO-1'` | `FR-057` ・ `IO-1` |

### 根 `fileFlow` の値

運ぶ値: `openedFileName`（`U-58` ・ `FR-101`） ／ `droppedTaskNames`（`U-62` ・ `RS-50`） ／ `skippedPredecessorLinks`（`U-62` ・ `RS-121`） ／ `removedParentReferences`（`U-62` ・ `RS-142`） ／ `skippedBaselines`（`U-62` ・ `RS-141`） ／ `missingTaskNames`（`U-62` ・ `RS-73` ・ `MG-11`） ／ `exceptionDaysWithUnreadTimes`（`U-62` ・ `RS-114`） ／ `reportedCounts`（`U-62` ・ `FR-076`）。  
根拠: `OP-8` ・ `CS-4`。

| 出来事 | `fileFlow` |
| --- | --- |
| `fileFlow/documentFileSaved` | → 自己（`openedFileName` を書き換える（名が運ばれたときだけ）） |
| `fileFlow/documentOpenApplied` | → 自己 [`hasAnythingToReport`（<code>event.droppedTaskNames.length &gt; 0 &#124;&#124; event.skippedPredecessorLinks.length &gt; 0 &#124;&#124; event.removedParentReferences.length &gt; 0 &#124;&#124; event.skippedBaselines.length &gt; 0 &#124;&#124; event.missingTaskNames.length &gt; 0 &#124;&#124; event.exceptionDaysWithUnreadTimes.length &gt; 0 &#124;&#124; event.reportedCounts.length &gt; 0</code>）] / `raiseFlowSurface`（`U-62`）（`GRS` は `droppedTaskNames`・`skippedPredecessorLinks`・`removedParentReferences`・`skippedBaselines`・`missingTaskNames`・`exceptionDaysWithUnreadTimes`・`reportedCounts` を更新する。イベントがファイル名を持つときだけ、`GRS` は `openedFileName` を更新する。）<br>→ 自己 [not `hasAnythingToReport`（<code>event.droppedTaskNames.length &gt; 0 &#124;&#124; event.skippedPredecessorLinks.length &gt; 0 &#124;&#124; event.removedParentReferences.length &gt; 0 &#124;&#124; event.skippedBaselines.length &gt; 0 &#124;&#124; event.missingTaskNames.length &gt; 0 &#124;&#124; event.exceptionDaysWithUnreadTimes.length &gt; 0 &#124;&#124; event.reportedCounts.length &gt; 0</code>）]（`openedFileName` を書き換える（名が運ばれたときだけ）） |
| `fileFlow/flowSurfaceClosed` | → 自己 [`isImportReportSurface`（`event.surfaceName == 'U-62'`）]（`GRS` は `droppedTaskNames`・`skippedPredecessorLinks`・`removedParentReferences`・`skippedBaselines`・`missingTaskNames`・`exceptionDaysWithUnreadTimes`・`reportedCounts` を空にする。）<br>それ以外 → — |
| `fileFlow/newDocumentApplied` | → 自己（`openedFileName` を空にする（新しく始めた文書はどのファイルにも無い —— `FR-095`）） |

**図 F-036 — ファイル操作と問いの状態遷移**

ステートマシンごとに 1 つの図に分け、そのステートマシンの節に置く。ステートマシンどうしは直交する。  
図は UML のステートマシン図である —— 矢印のラベルは「出来事 [ガード] / 副作用」、同じ 2 つの状態を結ぶ遷移は 1 本の矢印に 1 行ずつ並べる。ガードは名で書き、条件は同じ領域のガードの一覧が持つ。  
行き先が運ぶ値で決まる升は選択の擬似状態（◇）で分ける。entry ／ exit は状態の箱の中に書く。  
⭐ 遷移の全数は 表 T-290 の状態遷移表が持つ。図と表はどちらも原稿から刷る。

### ステートマシン `fileOperationStateMachine`

[![fileOperationStateMachine](fig-sm-fileOperationStateMachine.svg)](fig-sm-fileOperationStateMachine.svg)

| 出来事 | `idle` | `readingDocumentFile` | `awaitingImportLimitationsAcceptance` | `awaitingOpenChoice` | `awaitingDiscardAnswer` | `importingDocument` | `awaitingMergeMapping` | `awaitingBrokenSpotsAnswer` | `leavingOutBrokenSpots` | `awaitingExportLimitationsAcceptance` | `writingDocumentFile` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| entry | — | / `readDocumentFile` | — | — | — | / `importIncomingDocument` | — | — | — | — | — |
| `fileFlow/documentOpenAsked` | → `readingDocumentFile` [`confirmationStateMachine.notAsked` にいる]<br>→ 自己 [`confirmationStateMachine.questionAsked` にいる] / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） |
| `fileFlow/agentDocumentHanded` | → `readingDocumentFile` [`confirmationStateMachine.notAsked` にいる]（`openRoute` は `handed`）<br>それ以外 → — | — | — | — | — | — | — | — | — | — | — |
| `fileFlow/agentReopenAsked` | → `readingDocumentFile` [`confirmationStateMachine.notAsked` にいる]（`openRoute` は `agentReopen`）<br>それ以外 → — | — | — | — | — | — | — | — | — | — | — |
| `fileFlow/documentFileWriteAsked` | → `writingDocumentFile` [`confirmationStateMachine.notAsked` にいる & not `isMspdiExport`（`event.writeForm.kind == 'export' && event.writeForm.format == 'IO-1'`）] / `writeDocumentFile`<br>→ 自己 [`confirmationStateMachine.questionAsked` にいる] / `raiseNotification`（`RS-27`）<br>→ `awaitingExportLimitationsAcceptance` [`confirmationStateMachine.notAsked` にいる & `isMspdiExport`（`event.writeForm.kind == 'export' && event.writeForm.format == 'IO-1'`）] / `raiseFlowSurface`（`U-73`）（`U-54` で `MSPDI XML`（`IO-1`）を選んだ。書く前に制限事項を示す（BGQA136 の問 2）） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`） | → 自己 / `raiseNotification`（`RS-27`）（了承を待つあいだの別の書き出しは断る。選んだ形式（`writeForm`）は、新しい要求の形式で上書きせずに保つ） | → 自己 / `raiseNotification`（`RS-27`） |
| `fileFlow/documentFileRead` | — | → `awaitingDiscardAnswer` [`isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & `unsavedEditsStateMachine.editsUnsaved` にいる & not `isMspdiDocument`（`event.documentFormat == 'IO-1'`）]<br>→ `importingDocument` [`isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & `unsavedEditsStateMachine.nothingUnsaved` にいる & not `isMspdiDocument`（`event.documentFormat == 'IO-1'`）]（保存していない編集が無いので問わずに置き換える（表 T-234 の `QN-5` の問うか））<br>→ `importingDocument` [`isBaselineRoute`（`fileOperationStateMachine.openRoute == 'baseline'`） & not `isMspdiDocument`（`event.documentFormat == 'IO-1'`）]<br>→ `importingDocument` [`isAgentReopenRoute`（`fileOperationStateMachine.openRoute == 'agentReopen'`） & `isReplacePermitted`（`event.isReplacePermitted`）]（画面に問いを出さずに置き換える）<br>→ `idle` [`isAgentReopenRoute`（`fileOperationStateMachine.openRoute == 'agentReopen'`） & not `isReplacePermitted`（`event.isReplacePermitted`）]（画面の文書を変えずにやめ、`Agent API` に拒否を返す。画面に問いも通知も出さない）<br>→ `awaitingOpenChoice` [not `isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & not `isBaselineRoute`（`fileOperationStateMachine.openRoute == 'baseline'`） & not `isAgentReopenRoute`（`fileOperationStateMachine.openRoute == 'agentReopen'`） & not `isMspdiDocument`（`event.documentFormat == 'IO-1'`）] / `raiseFlowSurface`（`U-56`）<br>→ `awaitingImportLimitationsAcceptance` [`isMspdiDocument`（`event.documentFormat == 'IO-1'`） & not `isAgentReopenRoute`（`fileOperationStateMachine.openRoute == 'agentReopen'`）] / `raiseFlowSurface`（`U-72`）（人が開く道で MSPDI を読んだ。取り込み方法を選ぶ前と文書に反映する前に制限事項を示す（BGQA136 の問 2）） | — | — | — | — | — | — | → `awaitingDiscardAnswer` [`isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & `unsavedEditsStateMachine.editsUnsaved` にいる]<br>→ `importingDocument` [`isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & `unsavedEditsStateMachine.nothingUnsaved` にいる]（保存していない編集が無いので問わずに置き換える（表 T-234 の `QN-5` の問うか））<br>→ `importingDocument` [`isBaselineRoute`（`fileOperationStateMachine.openRoute == 'baseline'`）]<br>→ `awaitingOpenChoice` [not `isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & not `isBaselineRoute`（`fileOperationStateMachine.openRoute == 'baseline'`）] / `raiseFlowSurface`（`U-56`） | — | — |
| `fileFlow/documentOpenFailed` | — | → `idle` | — | — | — | → `idle` | — | — | → `idle` | — | — |
| `fileFlow/openChoiceAnswered` | — | — | — | → `awaitingDiscardAnswer` [`isReplaceChoice`（`event.openChoice == 'replace'`） & `unsavedEditsStateMachine.editsUnsaved` にいる]<br>→ `importingDocument` [`isReplaceChoice`（`event.openChoice == 'replace'`） & `unsavedEditsStateMachine.nothingUnsaved` にいる]（保存していない編集が無いので問わずに置き換える（表 T-234 の `QN-5` の問うか））<br>→ `importingDocument` [not `isReplaceChoice`（`event.openChoice == 'replace'`）] | — | — | — | — | — | — | — |
| `fileFlow/confirmationAnswered` | — | — | — | — | → `importingDocument` [`isProceeding`（`event.isProceeding`）]<br>→ `idle` [not `isProceeding`（`event.isProceeding`）] / `discardIncomingDocument` | → 自己 [`isBaselineQuestion`（`confirmationStateMachine.question.question in ['QN-22', 'QN-23']`）] / `answerBaselineQuestion`（`QN-22` では、Yes なら今回の予定と MSPDI の前回予定を、No なら今回の予定だけを反映し、どちらの答えでも取り込みを続ける（BGQA136 の問 3-1）。`QN-23` では、Yes なら前回予定を置き換えて取り込みを続け、No なら重ねをやめる —— やめたときは副作用が `documentOpenFailed` を作る（`OP-9`、BGQA137 の問 7-1））<br>→ 自己 [`isMissingReferenceQuestion`（`confirmationStateMachine.question.question in ['QN-30']`）] / `answerMissingReferenceQuestion`（`QN-30` では、Yes ならファイルに無いタスクを指す参照を除いて取り込みを続け、No なら開くのをやめる —— やめたときは副作用が `documentOpenFailed` を作る（`IMPS-2320`、BGQA143 の問 4-2））<br>それ以外 → — | — | — | — | — | → 自己 [`isOverwriteQuestion`（`confirmationStateMachine.question.question in ['QN-4', 'QN-20', 'QN-21']`）] / `answerOverwriteQuestion`<br>それ以外 → — |
| `fileFlow/mergeMappingAsked` | — | — | — | — | — | → `awaitingMergeMapping` / `raiseFlowSurface`（`U-61`） | — | — | — | — | — |
| `fileFlow/mergeMappingAnswered` | — | — | — | — | — | — | → `idle` [`isImportCanceled`（`event.mergeMapping.kind == 'cancelImport'`）] / `discardIncomingDocument`<br>→ `importingDocument` [not `isImportCanceled`（`event.mergeMapping.kind == 'cancelImport'`）] | → `idle` / `discardIncomingDocument`（この状態で出る合流の入口は `IC-97` だけなので、どの答えもインポートをやめる） | — | — | — |
| `fileFlow/flowSurfaceClosed` | — | — | → `idle` [`isLimitationsSurface`（`event.surfaceName in ['U-72', 'U-73']`）] / `discardIncomingDocument`（キャンセル・`×`・`Esc`。いまの文書を変えずに開く道を終える）<br>それ以外 → — | → `idle` [`isOpenChooserSurface`（`event.surfaceName == 'U-56'`）] / `discardIncomingDocument`<br>それ以外 → — | — | — | → `idle` [`isDifferenceReviewSurface`（`event.surfaceName == 'U-61'`）] / `discardIncomingDocument`<br>それ以外 → — | → `idle` [`isDifferenceReviewSurface`（`event.surfaceName == 'U-61'`）] / `discardIncomingDocument`<br>それ以外 → — | — | → `idle` [`isLimitationsSurface`（`event.surfaceName in ['U-72', 'U-73']`）]（キャンセル・`×`・`Esc`。何も書かずにエクスポートを終える）<br>それ以外 → — | — |
| `fileFlow/documentOpenApplied` | — | — | — | — | — | → `idle` | — | — | — | — | — |
| `fileFlow/documentFileSaved` | — | — | — | — | — | — | — | — | — | — | → `idle` / `issueDelayFixBundle`（運んだ `fixBundle` があれば 1 つのバッチとして発行する（`writeForm` が `beforeFixOverwrite` のとき）。バッチのどれかを命令が断ったら何も当てず、断った行と理由を告げる） |
| `fileFlow/diagnosticFixBackupSaved` | — | — | — | — | — | — | — | — | — | — | → `idle` / `issueDelayFixBundle`（運んだ `fixBundle` を 1 つのバッチとして発行する。`unsavedEditsStateMachine` とヘッダーのファイルの状態は動かさない（`SX-3`）） |
| `fileFlow/documentFileWriteEnded` | — | — | — | — | — | — | — | — | — | — | → `idle`（運んだ `fixBundle` は捨てる —— 書けなかったときは直さない（`FR-155`）） |
| `fileFlow/brokenSpotsAsked` | — | → `awaitingBrokenSpotsAnswer` / `raiseFlowSurface`（`U-61`） | — | — | — | — | — | — | — | — | — |
| `fileFlow/brokenSpotsAccepted` | — | — | — | — | — | — | — | → `leavingOutBrokenSpots` / `importIncomingDocument`（答えは「壊れた所を捨てる」。副作用の実行が壊れた所を捨て、開く手順の残りを進める（ファイルは読み直さない —— `readingDocumentFile` へ戻すと入場の `readDocumentFile` が読み直す）） | — | — | — |
| `fileFlow/limitationsAccepted` | — | — | → `awaitingDiscardAnswer` [`isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & `unsavedEditsStateMachine.editsUnsaved` にいる]<br>→ `importingDocument` [`isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & `unsavedEditsStateMachine.nothingUnsaved` にいる]（保存していない編集が無いので問わずに置き換える（表 T-234 の `QN-5` の問うか））<br>→ `importingDocument` [`isBaselineRoute`（`fileOperationStateMachine.openRoute == 'baseline'`）]<br>→ `awaitingOpenChoice` [not `isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & not `isBaselineRoute`（`fileOperationStateMachine.openRoute == 'baseline'`） & not `isAgentReopenRoute`（`fileOperationStateMachine.openRoute == 'agentReopen'`）] / `raiseFlowSurface`（`U-56`）<br>それ以外 → — | — | — | — | — | — | — | → `writingDocumentFile` / `writeDocumentFile`（運んだ `writeForm` で書く。`fixBundle` は `null`） | — |

- `fileOperationStateMachine.idle` —— 初期。根拠 `OP-8` ・ `CS-4`
- `fileOperationStateMachine.readingDocumentFile` —— 運ぶ値 `openRoute`（`OP-2` ・ `OP-13` ・ `OP-15`）。entry / `readDocumentFile`。根拠 `OP-2` ・ `OP-5` ・ `OP-8` ・ `OP-12` ・ `OP-13` ・ `CS-4`
- `fileOperationStateMachine.awaitingImportLimitationsAcceptance` —— 運ぶ値 `openRoute`（`OP-2` ・ `OP-13` ・ `OP-15`。OK のときに続ける開く道） ／ `incomingFile`（`OP-16`） ／ `question`（`QN-5`。OK の後に置き換えで立てる問い）。根拠 `OP-24` ・ `U-72`
- `fileOperationStateMachine.awaitingOpenChoice` —— 運ぶ値 `incomingFile`（`OP-16`）。根拠 `OP-3` ・ `U-56` ・ `OP-5` ・ `CS-4`
- `fileOperationStateMachine.awaitingDiscardAnswer` —— 根拠 `OP-4` ・ `QN-5` ・ `OP-13`
- `fileOperationStateMachine.importingDocument` —— entry / `importIncomingDocument`。根拠 `RD-3` ・ `RD-4` ・ `OP-9` ・ `FR-022`
- `fileOperationStateMachine.awaitingMergeMapping` —— 運ぶ値 `mergeCandidates`（`U-61`） ／ `unreadColumns`（`FR-073`）。根拠 `FR-022` ・ `U-61` ・ `FR-073`
- `fileOperationStateMachine.awaitingBrokenSpotsAnswer` —— 運ぶ値 `openRoute`（`OP-2` ・ `OP-13`。続けたときに戻る `readingDocumentFile` の開く道） ／ `unreadColumns`（`FR-382`） ／ `leftOutTaskNames`（`FR-382`） ／ `cutTexts`（`FR-382` ・ `FR-396`） ／ `leftOutHyperlinkUrls`（`FR-382` ・ `FR-396`）。根拠 `FR-382` ・ `U-61`
- `fileOperationStateMachine.leavingOutBrokenSpots` —— 運ぶ値 `openRoute`（`OP-2` ・ `OP-13`。読んだときの開く道。開く手順の残りの分かれ道に使う）。根拠 `FR-382`
- `fileOperationStateMachine.awaitingExportLimitationsAcceptance` —— 運ぶ値 `writeForm`（`FR-096` ・ `FR-057`。OK のときに書く形式 —— `kind` が `export` で `format` が `IO-1` の `writeForm`（`documentFileWriteAsked` が運んだ組のまま））。根拠 `FR-057` ・ `U-73`
- `fileOperationStateMachine.writingDocumentFile` —— 運ぶ値 `fixBundle`（書けたら 1 つのバッチとして発行する直し（`FR-155`）。直す前の保存でなければ `null`）。根拠 `FR-060` ・ `FR-096` ・ `DI-4` ・ `CS-4` ・ `FR-155`

表に無い出来事は `fileOperationStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 198（葉の状態 11 × 出来事 18）、ガードの枝ごとに数えて 228。

### ステートマシン `confirmationStateMachine`

[![confirmationStateMachine](fig-sm-confirmationStateMachine.svg)](fig-sm-confirmationStateMachine.svg)

| 出来事 | `notAsked` | `questionAsked` |
| --- | --- | --- |
| `fileFlow/changeQuestionRaised` | → `questionAsked` | — |
| `fileFlow/newDocumentEntryPressed` | → `questionAsked` [`unsavedEditsStateMachine.editsUnsaved` にいる]<br>→ 自己 [`unsavedEditsStateMachine.nothingUnsaved` にいる] / `carryOutOwedAction`（保存していない編集が無いので問わずに新しく始める（表 T-234 の `QN-5` の問うか）） | → 自己 / `raiseNotification`（`RS-27`） |
| `fileFlow/grsResetEntryPressed` | → `questionAsked` | → 自己 / `raiseNotification`（`RS-27`） |
| `fileFlow/openChoiceAnswered` | → `questionAsked` [`isReplaceChoice`（`event.openChoice == 'replace'`） & `fileOperationStateMachine.awaitingOpenChoice` にいる & `unsavedEditsStateMachine.editsUnsaved` にいる]<br>それ以外 → — | → 自己 [`isReplaceChoice`（`event.openChoice == 'replace'`） & `fileOperationStateMachine.awaitingOpenChoice` にいる & `unsavedEditsStateMachine.editsUnsaved` にいる]<br>それ以外 → — |
| `fileFlow/documentFileRead` | → `questionAsked` [`isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & `fileOperationStateMachine.readingDocumentFile` にいる & `unsavedEditsStateMachine.editsUnsaved` にいる & not `isMspdiDocument`（`event.documentFormat == 'IO-1'`）]<br>→ `questionAsked` [`isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & `fileOperationStateMachine.leavingOutBrokenSpots` にいる & `unsavedEditsStateMachine.editsUnsaved` にいる]（壊れた所を捨てて開く手順の残り（`FR-382`）でも、置き換える前に `QN-5` を問う —— `fileOperationStateMachine` の `leavingOutBrokenSpots` から `awaitingDiscardAnswer` へ移る行と対になる）<br>それ以外 → — | → 自己 [`isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & `fileOperationStateMachine.readingDocumentFile` にいる & `unsavedEditsStateMachine.editsUnsaved` にいる & not `isMspdiDocument`（`event.documentFormat == 'IO-1'`）]<br>→ 自己 [`isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & `fileOperationStateMachine.leavingOutBrokenSpots` にいる & `unsavedEditsStateMachine.editsUnsaved` にいる]<br>それ以外 → — |
| `fileFlow/limitationsAccepted` | → `questionAsked` [`isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & `fileOperationStateMachine.awaitingImportLimitationsAcceptance` にいる & `unsavedEditsStateMachine.editsUnsaved` にいる]（MSPDI を読み直すか落としたときは、制限事項の画面（`U-72`）の OK の後に `QN-5` を問う —— `fileOperationStateMachine` の `awaitingImportLimitationsAcceptance` から `awaitingDiscardAnswer` へ移る行と対になる。`U-72` と `QN-5` を同時に立てない）<br>それ以外 → — | → 自己 [`isReplaceWithoutChooser`（<code>fileOperationStateMachine.openRoute == 'reopen' &#124;&#124; fileOperationStateMachine.openRoute == 'drop'</code>） & `fileOperationStateMachine.awaitingImportLimitationsAcceptance` にいる & `unsavedEditsStateMachine.editsUnsaved` にいる]（問いを `QN-5` に組み直す —— `limitationsAccepted` は `question` を運ばないので、元の状態から写すと元の問いが残り、元の問いの答えが置き換えの答えに使われる（`openChoiceAnswered`・`documentFileRead` は `question` を運ぶので写せば足りる））<br>それ以外 → — |
| `fileFlow/overwriteQuestionRaised` | → `questionAsked` | → 自己 |
| `fileFlow/baselineQuestionRaised` | → `questionAsked` | → 自己 |
| `fileFlow/missingReferenceQuestionRaised` | → `questionAsked` | → 自己 |
| `fileFlow/confirmationAnswered` | — | → `notAsked` [`isProceeding`（`event.isProceeding`） & not `isFileOperationQuestion`（`confirmationStateMachine.owedAction == null`）] / `carryOutOwedAction`<br>→ `notAsked` [`isProceeding`（`event.isProceeding`） & `isFileOperationQuestion`（`confirmationStateMachine.owedAction == null`）]<br>→ `notAsked` [not `isProceeding`（`event.isProceeding`）] |

- `confirmationStateMachine.notAsked` —— 初期。根拠 `NT-7` ・ `U-55`
- `confirmationStateMachine.questionAsked` —— 運ぶ値 `question`（`QN-1` ・ `QN-2` ・ `QN-3` ・ `QN-4` ・ `QN-5` ・ `QN-10` ・ `QN-11` ・ `QN-16` ・ `QN-17`） ／ `owedAction`（「続ける」で行う書き込みのバッチか、新しく始めることか、GRS リセット（`FR-153`）か、ファイルを選ぶダイアログを開くこと（`QN-17`）。ファイル操作の問いでは無い）。根拠 `NT-7` ・ `U-55` ・ `QN-1` ・ `QN-2` ・ `QN-3` ・ `QN-4` ・ `QN-5` ・ `QN-10` ・ `QN-11` ・ `QN-16` ・ `QN-17`

表に無い出来事は `confirmationStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 20（葉の状態 2 × 出来事 10）、ガードの枝ごとに数えて 31。

### ステートマシン `unsavedEditsStateMachine`

[![unsavedEditsStateMachine](fig-sm-unsavedEditsStateMachine.svg)](fig-sm-unsavedEditsStateMachine.svg)

| 出来事 | `nothingUnsaved` | `editsUnsaved` |
| --- | --- | --- |
| `fileFlow/documentEditApplied` | → `editsUnsaved` | → `nothingUnsaved` [`isBackToSavedDocument`（`event.isBackToSavedDocument`）]（「元に戻す」・やり直しが、印を下ろした時点（保存・置き換え・新しく始める・起動）に持っていた文書そのものへ戻した）<br>それ以外 → — |
| `fileFlow/documentOpenApplied` | → `editsUnsaved` [not `isReplaceChoice`（`event.openChoice == 'replace'`）]（合流・重ねは、ファイルに無い文書を作る。重ねも、重ねた予定と `S-69` を文書に書くので数える）<br>→ `editsUnsaved` [`isReplaceChoice`（`event.openChoice == 'replace'`） & `isHandedDocument`（`event.isHandedDocument`）]（`Agent API` が渡した文書の置き換えは、どのファイルにも書かれていない文書にする（`IMPS-2123`））<br>それ以外 → — | → `nothingUnsaved` [`isReplaceChoice`（`event.openChoice == 'replace'`） & not `isHandedDocument`（`event.isHandedDocument`）]（置き換えは、開いたファイルと同じ文書にする。`Agent API` が渡した文書の置き換えは、どのファイルにも書かれていないので、未保存の編集を残す（`IMPS-2123`））<br>それ以外 → — |
| `fileFlow/documentFileSaved` | — | → `nothingUnsaved` |
| `fileFlow/newDocumentApplied` | — | → `nothingUnsaved` |
| `fileFlow/startupDocumentHeld` | — | → `nothingUnsaved` |

- `unsavedEditsStateMachine.nothingUnsaved` —— 初期。根拠 `FR-100` ・ `ZE-4`
- `unsavedEditsStateMachine.editsUnsaved` —— 根拠 `FR-100` ・ `LM-11`

表に無い出来事は `unsavedEditsStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 10（葉の状態 2 × 出来事 5）、ガードの枝ごとに数えて 14。

## 名前付けと入力欄（`fieldEntry`）

**表 T-292 — 名前付けと入力欄のステートマシン**

本表は、出来事の定義・根の値・ステートマシンごとの状態遷移表と状態の一覧からなる。  
状態遷移表の行はそのステートマシンを動かす出来事、列はそのステートマシンの葉の状態、升は「→ 次の状態 [ガード] / 副作用」である。  
ガードは名と条件を「`名`（`条件`）」と刷り、条件は同じ領域のガードの一覧と同じである。  
状態に entry ／ exit の副作用があるステートマシンは、出来事の行の上に `entry` ／ `exit` の行を置く —— その状態へ入る遷移・出る遷移が、出 → 遷移の副作用 → 入の順に起こし、自己への遷移（「→ 自己」）は起こさない。  
升の「—」は変化なし（同じ参照）を表す。  
ガードの付いた枝がすべての場合を覆わない升には「それ以外 → —」を添え、どの場合に何が起きるかを升ごとに言い切る。  
親の状態に置いた升は、その子のすべての列に同じ升を刷り、「親 … の升」と書き添える。

### 名前付けと入力欄の出来事

| 出来事 | どこから来るか | 運ぶ値 | 動かすもの |
| --- | --- | --- | --- |
| `fieldEntry/fieldFocusAsked` | 入力（欄に焦点を置くことを要求が名指した押下（名称・タスクグループ名・担当・注記の本文・枠の色・文書名））: `MK-13` ・ `FR-035` ・ `FR-097` | `fieldRow`（`PR-1` ・ `AT-53` ・ `PR-16` ・ `PR-21` ・ `PR-22` ・ `U-27`） | `fieldEditStateMachine` |
| `fieldEntry/creationApplied` | 副作用の結果（作る書き込みが文書に反映され、作ったものが文書に在る）: `TC-9` ・ `FR-091` ・ `HF-14` ・ `HF-17` | `created`（作ったタスクの UID か、足したタスクグループの ID） | 根 ・ `createdTaskNamingStateMachine` ・ `fieldEditStateMachine` |
| `fieldEntry/fieldFocusWithdrawn` | 入力（`Esc`、欄の外の押し、パネルを閉じたこと、人が焦点を別の所へ動かしたこと、選択が変わったこと、求めた欄がパネルに無いこと。呼び手が決める）: `IN-5a` ・ `IN-5b` ・ `IN-4` | — | `fieldEditStateMachine` |
| `fieldEntry/fieldEditBegan` | 入力（宿主が知らせる: 文字入力の欄で編集が始まった（焦点が入った）。人の押下・キーで入っても、求めた焦点が入っても同じ）: `IF-9` ・ `IN-5b` ・ `AG-9` | `fieldRow`（`IF-9` ・ `PR-1` ・ `AT-53` ・ `PR-16` ・ `PR-21` ・ `U-27` ・ `U-60` ・ `U-69`。編集が始まった欄が名乗る行 ID） | `createdTaskNamingStateMachine` ・ `fieldEditStateMachine` |
| `fieldEntry/fieldEditEnded` | 入力（宿主が知らせる: その欄の編集が終わった（確定・取り消し・欄が消えた —— どれでも））: `IF-9` ・ `SK-19` ・ `IN-4` ・ `IN-6` ・ `FR-091` | `fieldRow`（`IF-9` ・ `PR-1` ・ `AT-53` ・ `PR-16` ・ `PR-21` ・ `U-27` ・ `U-60` ・ `U-69`。編集が終わった欄が名乗る行 ID） | `createdTaskNamingStateMachine` ・ `fieldEditStateMachine` |
| `fieldEntry/choiceMoved` | ほかの領域の結果（選択。作ったものを選んだ変化は `creationApplied` が運ぶので送らない）: `FR-091` ・ `FR-072` | — | `createdTaskNamingStateMachine` |

### 名前付けと入力欄のガード

升が名で引くガードと、その条件（本書の頭の「ガードの条件の書き方」で書く）。

| ガード | 条件 | 根拠 |
| --- | --- | --- |
| `isCreatedTask` | `event.created.kind == 'task'` | `TC-9` ・ `FR-091` ・ `HF-17` |
| `isEditedField` | `in(fieldEditStateMachine.editingField) && fieldEditStateMachine.fieldRow == event.fieldRow` | `IF-9` ・ `IN-5b` |
| `isNameField` | `event.fieldRow == 'PR-1'` | `FR-091` ・ `PR-1` |

### 根 `fieldEntry` の値

運ぶ値: —。  
根拠: `FR-091` ・ `IN-5b`。

| 出来事 | `fieldEntry` |
| --- | --- |
| `fieldEntry/creationApplied` | → 自己 [not `isCreatedTask`（`event.created.kind == 'task'`）] / `bringCreatedTaskGroupIntoSight`（足したタスクグループが描かれていないときだけ送る。描かれているかはシェルが次のレイアウトで判じる）<br>それ以外 → — |

**図 F-038 — 名前付けと入力欄の状態遷移**

ステートマシンごとに 1 つの図に分け、そのステートマシンの節に置く。ステートマシンどうしは直交する。  
図は UML のステートマシン図である —— 矢印のラベルは「出来事 [ガード] / 副作用」、同じ 2 つの状態を結ぶ遷移は 1 本の矢印に 1 行ずつ並べる。ガードは名で書き、条件は同じ領域のガードの一覧が持つ。  
行き先が運ぶ値で決まる升は選択の擬似状態（◇）で分ける。entry ／ exit は状態の箱の中に書く。  
⭐ 遷移の全数は 表 T-292 の状態遷移表が持つ。図と表はどちらも原稿から刷る。

### ステートマシン `createdTaskNamingStateMachine`

[![createdTaskNamingStateMachine](fig-sm-createdTaskNamingStateMachine.svg)](fig-sm-createdTaskNamingStateMachine.svg)

| 出来事 | `idle` | `namingCreatedTask` | `createdNameEnded` |
| --- | --- | --- | --- |
| `fieldEntry/creationApplied` | → `namingCreatedTask` [`isCreatedTask`（`event.created.kind == 'task'`）]<br>それ以外 → — | → 自己 [`isCreatedTask`（`event.created.kind == 'task'`）]（`createdTaskUid` を書き換える）<br>それ以外 → — | → `namingCreatedTask` [`isCreatedTask`（`event.created.kind == 'task'`）]（`createdTaskUid` を書き換える（次に作ったタスクの名前付けが始まる））<br>それ以外 → — |
| `fieldEntry/fieldEditEnded` | — | → `createdNameEnded` [`isNameField`（`event.fieldRow == 'PR-1'`）]（終わった欄が名前の欄（`PR-1`）。確定でも取り消しでも同じ —— 次の `Enter` が名前を確定する押下である）<br>それ以外 → — | — |
| `fieldEntry/fieldEditBegan` | — | — | → `namingCreatedTask`（欄の編集がまた始まった —— 名前の編集の終わりは最後の出来事ではなくなる） |
| `fieldEntry/choiceMoved` | — | → `idle` | → `idle` |

- `createdTaskNamingStateMachine.idle` —— 初期。根拠 `FR-091` ・ `FR-072`
- `createdTaskNamingStateMachine.namingCreatedTask` —— 運ぶ値 `createdTaskUid`（`TC-9`）。根拠 `FR-091` ・ `TC-9` ・ `FR-001`
- `createdTaskNamingStateMachine.createdNameEnded` —— 運ぶ値 `createdTaskUid`（`TC-9`）。根拠 `FR-091` ・ `SK-19`

表に無い出来事は `createdTaskNamingStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 12（葉の状態 3 × 出来事 4）、ガードの枝ごとに数えて 16。

### ステートマシン `fieldEditStateMachine`

[![fieldEditStateMachine](fig-sm-fieldEditStateMachine.svg)](fig-sm-fieldEditStateMachine.svg)

| 出来事 | `idle` | `fieldFocusWanted` | `editingField` |
| --- | --- | --- | --- |
| `fieldEntry/fieldFocusAsked` | → `fieldFocusWanted` | → 自己（`fieldRow` を書き換える） | → `fieldFocusWanted` [not `isEditedField`（`in(fieldEditStateMachine.editingField) && fieldEditStateMachine.fieldRow == event.fieldRow`）]（求めた欄が編集中の欄なら求めは既に満ちている）<br>それ以外 → — |
| `fieldEntry/creationApplied` | → `fieldFocusWanted`（`fieldRow` はタスクなら `PR-1`、タスクグループなら `AT-53`） | → 自己（`fieldRow` を書き換える） | → `fieldFocusWanted`（`fieldRow` はタスクなら `PR-1`、タスクグループなら `AT-53`） |
| `fieldEntry/fieldEditBegan` | → `editingField` | → `editingField`（求めた欄なら焦点が入った。別の欄なら人が焦点を動かした —— どちらも求めは終わる） | → 自己（`fieldRow` を書き換える（編集する欄が替わった）） |
| `fieldEntry/fieldEditEnded` | — | — | → `idle` [`isEditedField`（`in(fieldEditStateMachine.editingField) && fieldEditStateMachine.fieldRow == event.fieldRow`）]<br>それ以外 → — |
| `fieldEntry/fieldFocusWithdrawn` | — | → `idle` | — |

- `fieldEditStateMachine.idle` —— 初期。根拠 `IN-5a` ・ `IN-5b` ・ `AG-9`
- `fieldEditStateMachine.fieldFocusWanted` —— 運ぶ値 `fieldRow`（`PR-1` ・ `AT-53` ・ `PR-16` ・ `PR-21` ・ `PR-22` ・ `U-27`）。根拠 `IN-5a` ・ `IN-5b` ・ `MK-13` ・ `HF-14` ・ `FR-091` ・ `FR-035`
- `fieldEditStateMachine.editingField` —— 運ぶ値 `fieldRow`（`IF-9` ・ `PR-1` ・ `AT-53` ・ `PR-16` ・ `PR-21` ・ `U-27` ・ `U-60` ・ `U-69`）。根拠 `AG-9` ・ `IN-5a` ・ `IN-4` ・ `IN-6` ・ `SK-19` ・ `IF-9`

表に無い出来事は `fieldEditStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 15（葉の状態 3 × 出来事 5）、ガードの枝ごとに数えて 17。

## 選択（`selection`）

**表 T-293 — 選択のステートマシン**

本表は、出来事の定義・根の値・ステートマシンごとの状態遷移表と状態の一覧からなる。  
状態遷移表の行はそのステートマシンを動かす出来事、列はそのステートマシンの葉の状態、升は「→ 次の状態 [ガード] / 副作用」である。  
ガードは名と条件を「`名`（`条件`）」と刷り、条件は同じ領域のガードの一覧と同じである。  
状態に entry ／ exit の副作用があるステートマシンは、出来事の行の上に `entry` ／ `exit` の行を置く —— その状態へ入る遷移・出る遷移が、出 → 遷移の副作用 → 入の順に起こし、自己への遷移（「→ 自己」）は起こさない。  
升の「—」は変化なし（同じ参照）を表す。  
ガードの付いた枝がすべての場合を覆わない升には「それ以外 → —」を添え、どの場合に何が起きるかを升ごとに言い切る。  
親の状態に置いた升は、その子のすべての列に同じ升を刷り、「親 … の升」と書き添える。

### 選択の出来事

| 出来事 | どこから来るか | 運ぶ値 | 動かすもの |
| --- | --- | --- | --- |
| `selection/objectsPicked` | 入力（対象を選ぶ押下・範囲・`Shift` での増減・全選択・端のドラッグで絞ること。新しい選択は呼び手（入力の翻訳係）が組み、値が変わったときだけ送る。⭐ `Ctrl` ドラッグのコピー（表 T-308 の `CY-8`）だけは、コピーが文書に反映されたあとに殻が組んで送る —— コピーの `UID` は書き込みが払い出す）: `SL-2` ・ `SL-3` ・ `SL-4` ・ `SK-2` ・ `SL-7a` ・ `CY-8` | `pickedObjects`（`SL-1` ・ `SL-7b`） | 根 ・ `selectionStateMachine` |
| `selection/emptyAreaClicked` | 入力（何にも当たらない場所での素の左クリック（構えなし））: `MK-11` ・ `SL-6` | — | `selectionStateMachine` |
| `selection/selectionEscapePressed` | 入力（`Esc`。画面の値の `escapePressed` と同じ押下から呼び手が作る）: `IN-4` | `rung`（消費する `IN-4` の段の語。呼び手が詰める） | 根 ・ `selectionStateMachine` |
| `selection/selectionSettleKeyPressed` | 入力（`Enter`。通知も確定していないその場の編集も無く、プロパティパネルも出していないときだけ呼び手が送る）: `SK-19` | — | 根 ・ `selectionStateMachine` |
| `selection/selectionCleared` | 副作用の結果（画面の値の副作用 `clearSelection` の結果）: `FR-091` | — | `selectionStateMachine` |
| `selection/selectionPruned` | 副作用の結果（書き込みが文書に反映され、文書に無くなった対象を刈った。または、表示の切り替え・タスクグループの折りたたみと格納・縦軸の倍率で描かれなくなったタスクを刈った。⭐ 同じ反映で、文書に無くなったタスクグループもタスクグループの選択から刈る（`FR-085`）。別の文書への置き換え（`IMPS-2376`）を反映したときは、残す対象もタスクグループも無しで送る（`IMPS-2375`））: `FR-081` ・ `UN-9` ・ `FR-049` ・ `FR-018` ・ `HR-1a` ・ `HR-6` ・ `FR-085` | `remainingObjects` ／ `chosenTaskGroups`（`FR-085`。刈ったあとに残るタスクグループ。文書から消えたタスクグループを除いたタスクグループの選択） | 根 ・ `selectionStateMachine` |
| `selection/createdTaskSelected` | 副作用の結果（作る書き込みが文書に反映され、作ったタスクが文書に在る）: `FR-001` ・ `FR-091` ・ `TC-9` | `createdTaskUid`（`TC-9`） | 根 ・ `selectionStateMachine` |
| `selection/createdCommentBoxSelected` | 副作用の結果（置く書き込みが文書に反映され、置いたコメントボックスが文書に在る）: `FR-019` ・ `AR-5` | `createdCommentBoxId`（`AT-110`） | 根 ・ `selectionStateMachine` |
| `selection/taskGroupsPicked` | 入力（タスクグループパネルでタスクグループを選ぶ・増減する）: `FR-085` ・ `FR-042` | `chosenTaskGroups` | 根 ・ `selectionStateMachine` |
| `selection/createdTaskGroupSelected` | 副作用の結果（タスクグループを足す書き込みが文書に反映され、足したタスクグループが文書に在る）: `HF-14` | `createdTaskGroupId` | 根 ・ `selectionStateMachine` |
| `selection/resourcesPicked` | 入力（担当リストで選ぶ・すべて選択・選択をすべて解除・増減する。別の文書への置き換え（`IMPS-2376`）を反映したときは、呼び手が空の選択で送る（`IMPS-2375`））: `FR-099` ・ `AS-6` | `chosenResources` | 根 |
| `selection/copyTaken` | 入力（コピーできる選び方のときだけ呼び手が送る。コピーできないときは `RS-27` で断り、出来事を作らない。例外として、別の文書への置き換え（`IMPS-2376`）を反映したとき、呼び手は `copiedForPaste` を「無い」にして送る（`IMPS-2378`））: `SK-4` ・ `FR-033` | `copiedForPaste` | 根 |

### 選択のガード

升が名で引くガードと、その条件（本書の頭の「ガードの条件の書き方」で書く）。

| ガード | 条件 | 根拠 |
| --- | --- | --- |
| `hasPickedObjects` | `event.pickedObjects.items.length > 0` | `SL-3` ・ `SL-4` |
| `hasRemainingObjects` | `event.remainingObjects.items.length > 0` | `FR-081` ・ `UN-9` |
| `isRungSelection` | `event.rung == 'selection'` | `IN-4` |
| `hasChosenTaskGroups` | `event.chosenTaskGroups.length > 0` | `FR-085` |

### 根 `selection` の値

運ぶ値: `chosenTaskGroups`（`FR-085`） ／ `chosenResources`（`FR-099` ・ `AS-6`） ／ `copiedForPaste`（`FR-033`。無いこともある。`Task` をコピーしたときは、選ばれていた `Task` をすべて持つ）。  
根拠: `FR-081` ・ `FR-085` ・ `FR-099` ・ `FR-033` ・ `UN-9` ・ `IN-4` ・ `SK-19`。

| 出来事 | `selection` |
| --- | --- |
| `selection/taskGroupsPicked` | → 自己（`chosenTaskGroups` を書き換える） |
| `selection/createdTaskGroupSelected` | → 自己（`chosenTaskGroups` を作ったタスクグループ 1 つにする） |
| `selection/resourcesPicked` | → 自己（`chosenResources` を書き換える） |
| `selection/copyTaken` | → 自己（`copiedForPaste` を書き換える） |
| `selection/objectsPicked` | → 自己 [`hasPickedObjects`（`event.pickedObjects.items.length > 0`）]（`chosenTaskGroups` を空にする —— 人が描画領域で対象を選ぶと、タスクグループの選択を解く）<br>それ以外 → — |
| `selection/createdTaskSelected` | → 自己（`chosenTaskGroups` を空にする —— 作ったタスクを選ぶので、タスクグループの選択を解く） |
| `selection/createdCommentBoxSelected` | → 自己（`chosenTaskGroups` を空にする —— 置いたコメントボックスを選ぶので、タスクグループの選択を解く） |
| `selection/selectionEscapePressed` | → 自己 [`isRungSelection`（`event.rung == 'selection'`）]（`chosenTaskGroups` を空にする —— 段「選択」は対象とタスクグループの両方を解く）<br>それ以外 → — |
| `selection/selectionSettleKeyPressed` | → 自己（`chosenTaskGroups` を空にする —— 対象とタスクグループの両方を解く） |
| `selection/selectionPruned` | → 自己（`chosenTaskGroups` を、運ぶ `chosenTaskGroups`（文書に在るタスクグループだけ）に置き換える） |

**図 F-039 — 選択の状態遷移**

ステートマシンごとに 1 つの図に分け、そのステートマシンの節に置く。ステートマシンどうしは直交する。  
図は UML のステートマシン図である —— 矢印のラベルは「出来事 [ガード] / 副作用」、同じ 2 つの状態を結ぶ遷移は 1 本の矢印に 1 行ずつ並べる。ガードは名で書き、条件は同じ領域のガードの一覧が持つ。  
行き先が運ぶ値で決まる升は選択の擬似状態（◇）で分ける。entry ／ exit は状態の箱の中に書く。  
⭐ 遷移の全数は 表 T-293 の状態遷移表が持つ。図と表はどちらも原稿から刷る。

### ステートマシン `selectionStateMachine`

[![selectionStateMachine](fig-sm-selectionStateMachine.svg)](fig-sm-selectionStateMachine.svg)

| 出来事 | `nothingSelected` | `objectsSelected` |
| --- | --- | --- |
| `selection/objectsPicked` | → `objectsSelected` [`hasPickedObjects`（`event.pickedObjects.items.length > 0`）]<br>それ以外 → — | → 自己 [`hasPickedObjects`（`event.pickedObjects.items.length > 0`）]（`selectedObjects` を書き換える）<br>→ `nothingSelected` [not `hasPickedObjects`（`event.pickedObjects.items.length > 0`）] |
| `selection/emptyAreaClicked` | — | → `nothingSelected` |
| `selection/selectionEscapePressed` | — | → `nothingSelected` [`isRungSelection`（`event.rung == 'selection'`）]<br>それ以外 → — |
| `selection/selectionSettleKeyPressed` | — | → `nothingSelected` |
| `selection/selectionCleared` | — | → `nothingSelected` |
| `selection/selectionPruned` | — | → 自己 [`hasRemainingObjects`（`event.remainingObjects.items.length > 0`）]（`selectedObjects` を書き換える）<br>→ `nothingSelected` [not `hasRemainingObjects`（`event.remainingObjects.items.length > 0`）] |
| `selection/createdTaskSelected` | → `objectsSelected`（`selectedObjects` は作ったタスク 1 つ） | → 自己（`selectedObjects` を作ったタスク 1 つに置き換える） |
| `selection/createdCommentBoxSelected` | → `objectsSelected`（`selectedObjects` は置いたコメントボックス 1 つ） | → 自己（`selectedObjects` を置いたコメントボックス 1 つに置き換える） |
| `selection/taskGroupsPicked` | — | → `nothingSelected` [`hasChosenTaskGroups`（`event.chosenTaskGroups.length > 0`）]（人がタスクグループを選ぶと、描画領域の選択を解く）<br>それ以外 → — |
| `selection/createdTaskGroupSelected` | — | → `nothingSelected`（足したタスクグループを選ぶので、描画領域の選択を解く） |

- `selectionStateMachine.nothingSelected` —— 初期。根拠 `SP-1` ・ `MK-11` ・ `SL-6`
- `selectionStateMachine.objectsSelected` —— 運ぶ値 `selectedObjects`（`SL-1` ・ `SL-7b`）。根拠 `SP-2` ・ `SP-3` ・ `SL-1` ・ `IN-4`

表に無い出来事は `selectionStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 20（葉の状態 2 × 出来事 10）、ガードの枝ごとに数えて 25。

## 操作の記録（`interactionRecord`）

**表 T-295 — 操作の記録のステートマシン**

本表は、出来事の定義・根の値・ステートマシンごとの状態遷移表と状態の一覧からなる。  
状態遷移表の行はそのステートマシンを動かす出来事、列はそのステートマシンの葉の状態、升は「→ 次の状態 [ガード] / 副作用」である。  
ガードは名と条件を「`名`（`条件`）」と刷り、条件は同じ領域のガードの一覧と同じである。  
状態に entry ／ exit の副作用があるステートマシンは、出来事の行の上に `entry` ／ `exit` の行を置く —— その状態へ入る遷移・出る遷移が、出 → 遷移の副作用 → 入の順に起こし、自己への遷移（「→ 自己」）は起こさない。  
升の「—」は変化なし（同じ参照）を表す。  
ガードの付いた枝がすべての場合を覆わない升には「それ以外 → —」を添え、どの場合に何が起きるかを升ごとに言い切る。  
親の状態に置いた升は、その子のすべての列に同じ升を刷り、「親 … の升」と書き添える。

### 操作の記録の出来事

| 出来事 | どこから来るか | 運ぶ値 | 動かすもの |
| --- | --- | --- | --- |
| `interactionRecord/interactionRecordToggled` | 入力（`IC-76` を押して離した。記録していないときは始め、記録しているときは止める —— 開始と停止は同じ 1 つの入口である）: `IC-76` ・ `FR-102` | — | `interactionRecordingStateMachine` |
| `interactionRecord/interactionRecordHandOutFailed` | 副作用の結果（記録の文をクリップボードへ渡せなかった（書き込みが拒まれたか、クリップボードの口が無い）。止めの遷移の後に答えが来るので、記録をまた始めた後に届くこともある）: `FR-102` ・ `CHN-9` ・ `RS-15` | — | `interactionRecordingStateMachine` |

### 根 `interactionRecord` の値

運ぶ値: —。  
根拠: `FR-102` ・ `S-206`。

根の運ぶ値だけを書き換える出来事は無い。

**図 F-041 — 操作の記録の状態遷移**

ステートマシンごとに 1 つの図に分け、そのステートマシンの節に置く。ステートマシンどうしは直交する。  
図は UML のステートマシン図である —— 矢印のラベルは「出来事 [ガード] / 副作用」、同じ 2 つの状態を結ぶ遷移は 1 本の矢印に 1 行ずつ並べる。ガードは名で書き、条件は同じ領域のガードの一覧が持つ。  
行き先が運ぶ値で決まる升は選択の擬似状態（◇）で分ける。entry ／ exit は状態の箱の中に書く。  
⭐ 遷移の全数は 表 T-295 の状態遷移表が持つ。図と表はどちらも原稿から刷る。

### ステートマシン `interactionRecordingStateMachine`

[![interactionRecordingStateMachine](fig-sm-interactionRecordingStateMachine.svg)](fig-sm-interactionRecordingStateMachine.svg)

| 出来事 | `notRecording` | `recordingInteractions` |
| --- | --- | --- |
| `interactionRecord/interactionRecordToggled` | → `recordingInteractions` / `beginInteractionRecord`（記録の溜めを空にし、始めた時刻を取り、始めたことを 1 行目に書く） | → `notRecording` / `handInteractionRecordToClipboard`（止めたことを書き、記録の文を組んでクリップボードへ渡し、渡せたときに溜めを空にする（渡せなければ `interactionRecordHandOutFailed`）） |
| `interactionRecord/interactionRecordHandOutFailed` | → 自己 / `raiseNotification`（`RS-15`）（故障の遷移。記録の溜めを空にせず、渡せなかったことを通知で告げる） | → 自己 / `raiseNotification`（`RS-15`）（故障の遷移。記録の溜めを空にせず、渡せなかったことを通知で告げる） |

- `interactionRecordingStateMachine.notRecording` —— 初期。根拠 `S-206` ・ `FR-102`
- `interactionRecordingStateMachine.recordingInteractions` —— 根拠 `FR-102` ・ `S-206` ・ `IC-76`

表に無い出来事は `interactionRecordingStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 4（葉の状態 2 × 出来事 2）、ガードの枝ごとに数えて 4。

## `Agent API`（`agentApi`）

**表 T-296 — `Agent API` のステートマシン**

本表は、出来事の定義・根の値・ステートマシンごとの状態遷移表と状態の一覧からなる。  
状態遷移表の行はそのステートマシンを動かす出来事、列はそのステートマシンの葉の状態、升は「→ 次の状態 [ガード] / 副作用」である。  
ガードは名と条件を「`名`（`条件`）」と刷り、条件は同じ領域のガードの一覧と同じである。  
状態に entry ／ exit の副作用があるステートマシンは、出来事の行の上に `entry` ／ `exit` の行を置く —— その状態へ入る遷移・出る遷移が、出 → 遷移の副作用 → 入の順に起こし、自己への遷移（「→ 自己」）は起こさない。  
升の「—」は変化なし（同じ参照）を表す。  
ガードの付いた枝がすべての場合を覆わない升には「それ以外 → —」を添え、どの場合に何が起きるかを升ごとに言い切る。  
親の状態に置いた升は、その子のすべての列に同じ升を刷り、「親 … の升」と書き添える。

### `Agent API` の出来事

| 出来事 | どこから来るか | 運ぶ値 | 動かすもの |
| --- | --- | --- | --- |
| `agentApi/agentApiEntryPressed` | 入力（`IC-20` を押した。無効のときは有効にし、有効のときは無効にする —— 有効にするのと無効にするのは同じ 1 つの入口である）: `IC-20` ・ `FR-065` | — | 根 ・ `agentApiEnablingStateMachine` |
| `agentApi/rememberedEnablingLoaded` | 副作用の結果（起動のとき、シェルがブラウザー（オリジン）の記憶を読んだ結果）: `FR-065` ・ `S-99b` | `isRememberedEnabled`（`S-99b`。記憶が有効を指すか） | `agentApiEnablingStateMachine` |
| `agentApi/relayLinkOpenAsked` | 副作用の結果（`storeAgentApiEnabling` の後か起動のとき、`Agent API` が有効で、ページの URL が取次の口と鍵（断片）を持つ。シェルが送る）: `AG-12` ・ `FR-065` | `isAimedByDialog`（`AG-14`。窓（`U-69`）で渡したアドレスへ繋ぐか。URL の断片の鍵へ繋ぐときは偽） | `agentApiRelayLinkStateMachine` |
| `agentApi/relayLinkCloseAsked` | 副作用の結果（`Agent API` の有効・無効が変わった。シェルが、`relayLinkOpenAsked` の前にも必ず送る）: `AG-12` ・ `FR-065` | — | `agentApiRelayLinkStateMachine` |
| `agentApi/relayLinkOpened` | 副作用の結果（`openRelaySocket` が作った WebSocket が開いた。鍵を差し出すのはシェルである）: `AG-12` | — | `agentApiRelayLinkStateMachine` |
| `agentApi/relayLinkAdmitted` | 副作用の結果（いまの WebSocket で、取次がページを受け入れたと告げた（`_assets/design-mcp-relay.md` の 4 の 4。CR-890））: `AG-12` | — | `agentApiRelayLinkStateMachine` |
| `agentApi/relayLinkClosed` | 副作用の結果（いまの WebSocket の最初の close。WebSocket を作れなかった（例外）ときも送る）: `AG-12` ・ `RS-90` | `isRefusedByRelay`（`AG-12`。閉じる符号が 1008（取次が断った）か） ／ `isRefusedForVersion`（`AG-12`。閉じる符号が 4000（GoodRelax Scheduler Relay が古い）か 4001（ページが古い）か —— 取次がバージョンで断った（CR-905）） ／ `isRefusedForPageVersion`（`AG-12`。閉じる符号が 4001（ページが古いので取次が断った）か（CR-905）） | `agentApiRelayLinkStateMachine` |
| `agentApi/relayRetryDelayPassed` | 時間（`startRelayRetryTimer` が始めた待ち（`relayRetryDelayAfter`）が明けた）: `AG-12` | — | `agentApiRelayLinkStateMachine` |

### `Agent API` のガード

升が名で引くガードと、その条件（本書の頭の「ガードの条件の書き方」で書く）。

| ガード | 条件 | 根拠 |
| --- | --- | --- |
| `isRememberedEnabled` | `event.isRememberedEnabled` | `FR-065` ・ `S-99b` |
| `isRefusedByRelay` | `event.isRefusedByRelay` | `AG-12` |
| `hasRetryLeft` | `relayRetryDelayAfter(agentApiRelayLinkStateMachine.triesMade) != null` | `AG-12` ・ `RS-90` |
| `isTryAimedByDialog` | `agentApiRelayLinkStateMachine.isAimedByDialog == true` | `AG-14` |
| `isRefusedForVersion` | `event.isRefusedForVersion` | `AG-12` ・ `QN-18` |
| `isRefusedForPageVersion` | `event.isRefusedForPageVersion` | `AG-12` ・ `QN-19` |

### 根 `agentApi` の値

運ぶ値: —。  
根拠: `FR-065` ・ `S-99b`。

| 出来事 | `agentApi` |
| --- | --- |
| `agentApi/agentApiEntryPressed` | → 自己 / `storeAgentApiEnabling`（押した後の有効・無効をブラウザー（オリジン）の記憶に書く） |

**図 F-042 — `Agent API` の状態遷移**

ステートマシンごとに 1 つの図に分け、そのステートマシンの節に置く。ステートマシンどうしは直交する。  
図は UML のステートマシン図である —— 矢印のラベルは「出来事 [ガード] / 副作用」、同じ 2 つの状態を結ぶ遷移は 1 本の矢印に 1 行ずつ並べる。ガードは名で書き、条件は同じ領域のガードの一覧が持つ。  
行き先が運ぶ値で決まる升は選択の擬似状態（◇）で分ける。entry ／ exit は状態の箱の中に書く。  
⭐ 遷移の全数は 表 T-296 の状態遷移表が持つ。図と表はどちらも原稿から刷る。

### ステートマシン `agentApiEnablingStateMachine`

[![agentApiEnablingStateMachine](fig-sm-agentApiEnablingStateMachine.svg)](fig-sm-agentApiEnablingStateMachine.svg)

| 出来事 | `disabled` | `enabled` |
| --- | --- | --- |
| `agentApi/agentApiEntryPressed` | → `enabled` | → `disabled` / `raiseNotification`（`RS-20`） |
| `agentApi/rememberedEnablingLoaded` | → `enabled` [`isRememberedEnabled`（`event.isRememberedEnabled`）] / `raiseNotification`（`RS-105`）（人が `IC-20` を押さずに有効になったことを告げる（BGQA83 の問 7）。`rememberedEnablingLoaded` はシェルが起動のときに 1 度だけ送り、ほかのときには来ない。加えて `enabled` の升は本イベントを捨てるので、`RS-105` は 1 つのページで高々 1 度である）<br>それ以外 → — | — |

- `agentApiEnablingStateMachine.disabled` —— 初期。根拠 `FR-065` ・ `CP-17`
- `agentApiEnablingStateMachine.enabled` —— 根拠 `FR-065` ・ `S-99b`

表に無い出来事は `agentApiEnablingStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 4（葉の状態 2 × 出来事 2）、ガードの枝ごとに数えて 5。

### ステートマシン `agentApiRelayLinkStateMachine`

[![agentApiRelayLinkStateMachine](fig-sm-agentApiRelayLinkStateMachine.svg)](fig-sm-agentApiRelayLinkStateMachine.svg)

| 出来事 | `unlinked` | `opening` | `linked` | `waitingToRetry` | `retrying` | `relinked` | `admitted` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| entry | — | / `openRelaySocket` | — | / `startRelayRetryTimer` | / `openRelaySocket` | — | — |
| `agentApi/relayLinkOpenAsked` | → `opening` | — | — | — | — | — | — |
| `agentApi/relayLinkOpened` | — | → `linked` | — | — | → `relinked`（`triesMade` を運ぶ） | — | — |
| `agentApi/relayLinkClosed` | — | → `unlinked` [`isTryAimedByDialog`（`agentApiRelayLinkStateMachine.isAimedByDialog == true`） & not `isRefusedForVersion`（`event.isRefusedForVersion`）] / `raiseNotification`（`RS-100`）（窓で渡したアドレスへの初めの試みが開く前に閉じた: 繋ぎ直さずに告げる。`Agent API` は有効のまま。シェルは貼った文字を持ったまま `screen/relayDialogAsked` を送り、窓を開き直す（CR-882、BGQA49））<br>→ `unlinked` [not `isTryAimedByDialog`（`agentApiRelayLinkStateMachine.isAimedByDialog == true`） & not `isRefusedForVersion`（`event.isRefusedForVersion`）]（一度も開かなかった最初の試みは、告げず、繋ぎ直さない（CR-796））<br>→ `unlinked` [`isRefusedForVersion`（`event.isRefusedForVersion`） & not `isRefusedForPageVersion`（`event.isRefusedForPageVersion`）] / `raiseRelayVersionQuestion`（取次が「GoodRelax Scheduler Relay が古い」の 4000 で断った: 繋ぎ直さずに問い `QN-18` を出す。シェルが `fileFlow/changeQuestionRaised` を送る（CR-882、CR-905））<br>→ `unlinked` [`isRefusedForVersion`（`event.isRefusedForVersion`） & `isRefusedForPageVersion`（`event.isRefusedForPageVersion`）] / `raisePageVersionQuestion`（取次が「ページが古い」の 4001 で断った: 繋ぎ直さずに問い `QN-19` を出す。シェルが `fileFlow/changeQuestionRaised` を送る（CR-905）） | → `unlinked` [`isRefusedForVersion`（`event.isRefusedForVersion`） & not `isRefusedForPageVersion`（`event.isRefusedForPageVersion`）] / `raiseRelayVersionQuestion`（取次が「GoodRelax Scheduler Relay が古い」の 4000 で断った: 繋ぎ直さずに問い `QN-18` を出す。シェルが `fileFlow/changeQuestionRaised` を送る（CR-882、CR-905））<br>→ `unlinked` [`isRefusedForVersion`（`event.isRefusedForVersion`） & `isRefusedForPageVersion`（`event.isRefusedForPageVersion`）] / `raisePageVersionQuestion`（取次が「ページが古い」の 4001 で断った: 繋ぎ直さずに問い `QN-19` を出す。シェルが `fileFlow/changeQuestionRaised` を送る（CR-905））<br>→ `waitingToRetry` [not `isRefusedForVersion`（`event.isRefusedForVersion`） & not `isRefusedByRelay`（`event.isRefusedByRelay`）]（`triesMade` を 0 にする。待つ長さは `relayRetryDelayAfter(triesMade)`）<br>→ `unlinked` [not `isRefusedForVersion`（`event.isRefusedForVersion`） & `isRefusedByRelay`（`event.isRefusedByRelay`）] / `raiseNotification`（`RS-104`）（最初のリンクを取次が断った: 繋ぎ直さずに告げる（CR-796）） | — | → `unlinked` [`isRefusedForVersion`（`event.isRefusedForVersion`） & not `isRefusedForPageVersion`（`event.isRefusedForPageVersion`）] / `raiseRelayVersionQuestion`（取次が「GoodRelax Scheduler Relay が古い」の 4000 で断った: 繋ぎ直さずに問い `QN-18` を出す。シェルが `fileFlow/changeQuestionRaised` を送る（CR-882、CR-905））<br>→ `unlinked` [`isRefusedForVersion`（`event.isRefusedForVersion`） & `isRefusedForPageVersion`（`event.isRefusedForPageVersion`）] / `raisePageVersionQuestion`（取次が「ページが古い」の 4001 で断った: 繋ぎ直さずに問い `QN-19` を出す。シェルが `fileFlow/changeQuestionRaised` を送る（CR-905））<br>→ `waitingToRetry` [not `isRefusedForVersion`（`event.isRefusedForVersion`） & `hasRetryLeft`（`relayRetryDelayAfter(agentApiRelayLinkStateMachine.triesMade) != null`）]（`triesMade` を運ぶ）<br>→ `unlinked` [not `isRefusedForVersion`（`event.isRefusedForVersion`） & not `hasRetryLeft`（`relayRetryDelayAfter(agentApiRelayLinkStateMachine.triesMade) != null`）] / `raiseNotification`（`RS-90`） | → `unlinked` [`isRefusedForVersion`（`event.isRefusedForVersion`） & not `isRefusedForPageVersion`（`event.isRefusedForPageVersion`）] / `raiseRelayVersionQuestion`（取次が「GoodRelax Scheduler Relay が古い」の 4000 で断った: 繋ぎ直さずに問い `QN-18` を出す。シェルが `fileFlow/changeQuestionRaised` を送る（CR-882、CR-905））<br>→ `unlinked` [`isRefusedForVersion`（`event.isRefusedForVersion`） & `isRefusedForPageVersion`（`event.isRefusedForPageVersion`）] / `raisePageVersionQuestion`（取次が「ページが古い」の 4001 で断った: 繋ぎ直さずに問い `QN-19` を出す。シェルが `fileFlow/changeQuestionRaised` を送る（CR-905））<br>→ `waitingToRetry` [not `isRefusedForVersion`（`event.isRefusedForVersion`） & `hasRetryLeft`（`relayRetryDelayAfter(agentApiRelayLinkStateMachine.triesMade) != null`）]（受け入れの前に切れた繋ぎ直しは、断られたかどうかによらず、繋がらなかった 1 回に数える。`triesMade` を運ぶ（CR-890））<br>→ `unlinked` [not `isRefusedForVersion`（`event.isRefusedForVersion`） & not `hasRetryLeft`（`relayRetryDelayAfter(agentApiRelayLinkStateMachine.triesMade) != null`）] / `raiseNotification`（`RS-90`） | → `waitingToRetry`（受け入れられた後に切れた。取次は受け入れた後には断らないので、断りの区別をしない。`triesMade` を 0 にする（CR-890）） |
| `agentApi/relayRetryDelayPassed` | — | — | — | → `retrying`（`triesMade` に 1 を足す） | — | — | — |
| `agentApi/relayLinkAdmitted` | — | — | → `admitted`（取次が鍵とバージョンを照らして受け入れた。`IC-20` を押された見た目にする（CR-890）） | — | — | → `admitted` / `raiseNotification`（`RS-106`）（繋ぎ直しを取次が受け入れた。`triesMade` を捨てる（CR-890）。人が押さずに繋がったので、どの AI が繋がったかを告げる（BGQA83 の問 5、CR-916）） | — |
| `agentApi/relayLinkCloseAsked` | — | → `unlinked` / `closeRelayLink`（待ちを止め、いまの WebSocket を閉じる。その close は切れたことに数えない） | → `unlinked` / `closeRelayLink` | → `unlinked` / `closeRelayLink` | → `unlinked` / `closeRelayLink` | → `unlinked` / `closeRelayLink` | → `unlinked` / `closeRelayLink` |

- `agentApiRelayLinkStateMachine.unlinked` —— 初期。根拠 `AG-12` ・ `FR-065`
- `agentApiRelayLinkStateMachine.opening` —— 運ぶ値 `isAimedByDialog`（`relayLinkOpenAsked` が運んだ値）。entry / `openRelaySocket`。根拠 `AG-12` ・ `AG-14`
- `agentApiRelayLinkStateMachine.linked` —— 根拠 `AG-12`
- `agentApiRelayLinkStateMachine.waitingToRetry` —— 運ぶ値 `triesMade`（繋ぎ直しの試みを始めた数）。entry / `startRelayRetryTimer`。根拠 `AG-12`
- `agentApiRelayLinkStateMachine.retrying` —— 運ぶ値 `triesMade`。entry / `openRelaySocket`。根拠 `AG-12`
- `agentApiRelayLinkStateMachine.relinked` —— 運ぶ値 `triesMade`。根拠 `AG-12`
- `agentApiRelayLinkStateMachine.admitted` —— 根拠 `AG-12` ・ `FR-065`

表に無い出来事は `agentApiRelayLinkStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 42（葉の状態 7 × 出来事 6）、ガードの枝ごとに数えて 54。

## タスクグループの木（`taskGroupTree`）

**表 T-328 — タスクグループの木のステートマシン**

本表は、出来事の定義・根の値・ステートマシンごとの状態遷移表と状態の一覧からなる。  
状態遷移表の行はそのステートマシンを動かす出来事、列はそのステートマシンの葉の状態、升は「→ 次の状態 [ガード] / 副作用」である。  
ガードは名と条件を「`名`（`条件`）」と刷り、条件は同じ領域のガードの一覧と同じである。  
状態に entry ／ exit の副作用があるステートマシンは、出来事の行の上に `entry` ／ `exit` の行を置く —— その状態へ入る遷移・出る遷移が、出 → 遷移の副作用 → 入の順に起こし、自己への遷移（「→ 自己」）は起こさない。  
升の「—」は変化なし（同じ参照）を表す。  
ガードの付いた枝がすべての場合を覆わない升には「それ以外 → —」を添え、どの場合に何が起きるかを升ごとに言い切る。  
親の状態に置いた升は、その子のすべての列に同じ升を刷り、「親 … の升」と書き添える。

⭐ 本領域の状態は文書に保存する値である（`05-07-design.md` の 表 T-250 の `SD-5`） —— 状態の型は `_assets/fig-erd-detail.md` の `AT-153` の列挙が持ち、状態のキーはその値と同じ並びである。  
値が変われば、起こしたものによらず未保存の編集であり、「元に戻す」の 1 段である（`01-04-requirements.md` の `FR-018`）。

### タスクグループの木の出来事

| 出来事 | どこから来るか | 運ぶ値 | 動かすもの |
| --- | --- | --- | --- |
| `taskGroupTree/expandOneLevelPressed` | 入力（∨ 1 階層展開ボタンを押した（帯は `IC-90`、パネルの頭は `IC-92` で根を押したもの）。押しが何かを行うときだけ（`FR-029`）。パネルの頭のすべてを 1 階層展開するボタン（`IC-172`）の 1 回の押しは、`HR-9` が選んだ物のそれぞれを押したものとして、本出来事を物ごとに 1 つ起こす —— `pressedTarget` は選んだタスクグループか根であり、`GRS` は選んだタスクグループと道をもう木で描いているので、`isOnPathToPressedTaskGroup` の升は値を変えない）: `IC-90` ・ `IC-92` ・ `IC-172` ・ `HF-13` ・ `HF-16` ・ `HF-22` ・ `HR-7` ・ `HR-9` | `pressedTarget`（押した物。帯のボタンでは `{ "type": "taskGroup", "taskGroupId": <押したタスクグループの id> }`、パネルの頭のボタンでは根を押したので `{ "type": "root" }`（根を `null` で表さない）） | `showModeStateMachine` |
| `taskGroupTree/expandBelowPressed` | 入力（∨∨ 配下展開ボタンを押した（帯は `IC-58`、パネルの頭は `IC-74` で根を押したもの）。押しが何かを行うときだけ）: `IC-58` ・ `IC-74` ・ `HF-2` ・ `HF-10` ・ `HR-3` ・ `HR-1` | `pressedTarget`（押した物。帯のボタンでは `{ "type": "taskGroup", "taskGroupId": <押したタスクグループの id> }`、パネルの頭のボタンでは根を押したので `{ "type": "root" }`（根を `null` で表さない）） | `showModeStateMachine` |
| `taskGroupTree/collapseBelowPressed` | 入力（∧∧ 配下折りたたみボタンを押した（帯は `IC-77`、パネルの頭は `IC-78` で根を押したもの）。押しが何かを行うときだけ。パネルの頭のすべてを 1 階層折りたたむボタン（`IC-173`）の 1 回の押しは、`HR-10` が選んだ物のそれぞれを押したものとして、本出来事を物ごとに 1 つ起こす —— `pressedTarget` は選んだタスクグループか根である）: `IC-77` ・ `IC-78` ・ `IC-173` ・ `HF-11` ・ `HF-12` ・ `HF-23` ・ `HR-4` ・ `HR-2` ・ `HR-10` | `pressedTarget`（押した物。帯のボタンでは `{ "type": "taskGroup", "taskGroupId": <押したタスクグループの id> }`、パネルの頭のボタンでは根を押したので `{ "type": "root" }`（根を `null` で表さない）） | `showModeStateMachine` |
| `taskGroupTree/retractIntoParentPressed` | 入力（∧ 親に格納ボタンを押した。根には無いので、押した物はいつもタスクグループ）: `IC-59` ・ `HF-3` ・ `HR-6` | `pressedTarget`（押した物。帯のボタンでは `{ "type": "taskGroup", "taskGroupId": <押したタスクグループの id> }`、パネルの頭のボタンでは根を押したので `{ "type": "root" }`（根を `null` で表さない）） | `showModeStateMachine` |
| `taskGroupTree/childTaskGroupAddPressed` | 入力（タスクグループの配下に足すボタン（`IC-91`）か、パネルの頭の足すボタン（`IC-93`、根を押したもの）を押した。足したタスクグループ自身の値（`shown`）は、立てる書き込み（`CM-26`）が持つ）: `IC-91` ・ `IC-93` ・ `HF-14` ・ `HF-17` ・ `HR-8` | `pressedTarget`（押した物。帯のボタンでは `{ "type": "taskGroup", "taskGroupId": <押したタスクグループの id> }`、パネルの頭のボタンでは根を押したので `{ "type": "root" }`（根を `null` で表さない）） | `showModeStateMachine` |
| `taskGroupTree/taskGroupDropped` | 入力（タスクグループを掴んで離し、親か並びを変えた（`HF-15`））: `HF-15` ・ `CM-73` | `taskGroupId`（落としたタスクグループの id） ／ `isReparent`（親が変わったか（並びだけを変えたときは偽）） ／ `isIntoFoldedParent`（折りたたまれたタスクグループ（子を 1 つも描いていない）の末子として落としたか（`HF-15`）） | `showModeStateMachine` |
| `taskGroupTree/fitPressed` | 入力（全体表示を求めた。深さ（`automaticallyShownDepth`）と縦の比は、値を戻した後の木で全体表示が選ぶ）: `IC-10` ・ `SK-18` ・ `FR-055` ・ `HF-8` | — | `showModeStateMachine` |
| `taskGroupTree/verticalZoomInRequested` | 入力（縦軸を拡げる入力。拡げる側の端で倍率を書き換えないとき（`ZE-3`）も送る。`Agent API` の `verticalZoomIn`（`ZE-7`）と、縦の倍率を上げる `verticalZoomTo`（`ZE-9`）でも、1 つの命令で 1 回送る（`ZE-12`）。縮める入力・日付の軸だけのズームでは送らない）: `MK-2` ・ `MK-4` ・ `IC-15` ・ `SK-16a` ・ `ZE-3` ・ `ZE-7` ・ `ZE-9` | — | `showModeStateMachine` |
| `taskGroupTree/taskGroupRevealAsked` | 入力（検索ウィンドウの表の行を押して飛ぶ（`SJ-1`）か、`Agent API` の `focusTask`（`AM-16`）が飛ぶか、依存線の続きマークを押して隠れた配下の端へ送る（`EL-21`）か、日程抽出しているあいだに表の行を「非表示」から「表示」にする（`FR-151` の 表 T-353 の `TV-6`）。⭐ 日程抽出することでは見せない（同行）。⭐ 飛ぶ先がピン止めのため描かれていれば、この出来事を起こさない）: `SJ-1` ・ `AM-16` ・ `EL-21` ・ `TV-6` | `revealTargetId`（飛ぶ先のタスクグループの id） | `showModeStateMachine` |

### タスクグループの木のガード

升が名で引くガードと、その条件（本書の頭の「ガードの条件の書き方」で書く）。

| ガード | 条件 | 根拠 |
| --- | --- | --- |
| `isAtOrBelowPressedTaskGroup` | <code>event.pressedTarget.type == 'taskGroup' &amp;&amp; (taskGroup.id == event.pressedTarget.taskGroupId &#124;&#124; event.pressedTarget.taskGroupId in ancestors(taskGroup.id))</code> | `HR-6` ・ `HF-3` |
| `isBelowPressedTarget` | <code>event.pressedTarget.type == 'root' &#124;&#124; event.pressedTarget.type == 'taskGroup' &amp;&amp; event.pressedTarget.taskGroupId in ancestors(taskGroup.id)</code> | `HR-3` ・ `HR-4` ・ `HF-10` ・ `HF-12` ・ `HR-1a` |
| `isChildOfPressedTarget` | <code>event.pressedTarget.type == 'root' &amp;&amp; taskGroup.parentTaskGroupId == null &#124;&#124; event.pressedTarget.type == 'taskGroup' &amp;&amp; taskGroup.parentTaskGroupId == event.pressedTarget.taskGroupId</code> | `HR-7` ・ `HF-13` ・ `HF-16` |
| `isOnPathToPressedTaskGroup` | <code>event.pressedTarget.type == 'taskGroup' &amp;&amp; (taskGroup.id == event.pressedTarget.taskGroupId &#124;&#124; taskGroup.id in ancestors(event.pressedTarget.taskGroupId))</code> | `TD-2` ・ `TD-3` ・ `FR-098` ・ `HF-13` ・ `HF-14` |
| `isDroppedTaskGroup` | `taskGroup.id == event.taskGroupId` | `HF-15` |
| `isReparent` | `event.isReparent == true` | `HF-15` |
| `isIntoFoldedParent` | `event.isIntoFoldedParent == true` | `HF-15` ・ `HM-6` |
| `isRevealTarget` | `taskGroup.id == event.revealTargetId` | `SJ-2` |
| `isAncestorOfRevealTarget` | `taskGroup.id in ancestors(event.revealTargetId)` | `SJ-2` |

### 根 `taskGroupTree` の値

運ぶ値: —。  
根拠: `AT-153`。

根の運ぶ値だけを書き換える出来事は無い。

**図 F-043 — タスクグループの木の状態遷移**

ステートマシンごとに 1 つの図に分け、そのステートマシンの節に置く。ステートマシンどうしは直交する。  
図は UML のステートマシン図である —— 矢印のラベルは「出来事 [ガード] / 副作用」、同じ 2 つの状態を結ぶ遷移は 1 本の矢印に 1 行ずつ並べる。ガードは名で書き、条件は同じ領域のガードの一覧が持つ。  
行き先が運ぶ値で決まる升は選択の擬似状態（◇）で分ける。entry ／ exit は状態の箱の中に書く。  
⭐ 遷移の全数は 表 T-328 の状態遷移表が持つ。図と表はどちらも原稿から刷る。

### ステートマシン `showModeStateMachine`

[![showModeStateMachine](fig-sm-showModeStateMachine.svg)](fig-sm-showModeStateMachine.svg)

| 出来事 | `shown` | `hidden` | `automatic` | `hiddenUntilZoomIn` |
| --- | --- | --- | --- | --- |
| `taskGroupTree/expandOneLevelPressed` | — | → `shown` [`isChildOfPressedTarget`（<code>event.pressedTarget.type == 'root' &amp;&amp; taskGroup.parentTaskGroupId == null &#124;&#124; event.pressedTarget.type == 'taskGroup' &amp;&amp; taskGroup.parentTaskGroupId == event.pressedTarget.taskGroupId</code>）]（押した物の子を出す。頭の ∨ では最上位のタスクグループが当たる）<br>→ `automatic` [`isOnPathToPressedTaskGroup`（<code>event.pressedTarget.type == 'taskGroup' &amp;&amp; (taskGroup.id == event.pressedTarget.taskGroupId &#124;&#124; taskGroup.id in ancestors(event.pressedTarget.taskGroupId))</code>）]（押した帯がピン止めのために描かれ（`FR-098`）、自分か道（祖先）が隠れているときは、先に道と自分の `hidden`・`hiddenUntilZoomIn` を `automatic` に戻す。押した結果が見えるように（`HF-13`・`HF-14`）。同じ「元に戻す」の 1 段）<br>それ以外 → — | → `shown` [`isChildOfPressedTarget`（<code>event.pressedTarget.type == 'root' &amp;&amp; taskGroup.parentTaskGroupId == null &#124;&#124; event.pressedTarget.type == 'taskGroup' &amp;&amp; taskGroup.parentTaskGroupId == event.pressedTarget.taskGroupId</code>）]<br>それ以外 → — | → `shown` [`isChildOfPressedTarget`（<code>event.pressedTarget.type == 'root' &amp;&amp; taskGroup.parentTaskGroupId == null &#124;&#124; event.pressedTarget.type == 'taskGroup' &amp;&amp; taskGroup.parentTaskGroupId == event.pressedTarget.taskGroupId</code>）]<br>→ `automatic` [`isOnPathToPressedTaskGroup`（<code>event.pressedTarget.type == 'taskGroup' &amp;&amp; (taskGroup.id == event.pressedTarget.taskGroupId &#124;&#124; taskGroup.id in ancestors(event.pressedTarget.taskGroupId))</code>）]（押した帯がピン止めのために描かれ（`FR-098`）、自分か道（祖先）が隠れているときは、先に道と自分の `hidden`・`hiddenUntilZoomIn` を `automatic` に戻す。押した結果が見えるように（`HF-13`・`HF-14`）。同じ「元に戻す」の 1 段）<br>それ以外 → — |
| `taskGroupTree/expandBelowPressed` | — | → `shown` [`isBelowPressedTarget`（<code>event.pressedTarget.type == 'root' &#124;&#124; event.pressedTarget.type == 'taskGroup' &amp;&amp; event.pressedTarget.taskGroupId in ancestors(taskGroup.id)</code>）]（押した物の配下をすべて出す。頭の ∨∨ ではすべてのタスクグループが当たる）<br>→ `automatic` [`isOnPathToPressedTaskGroup`（<code>event.pressedTarget.type == 'taskGroup' &amp;&amp; (taskGroup.id == event.pressedTarget.taskGroupId &#124;&#124; taskGroup.id in ancestors(event.pressedTarget.taskGroupId))</code>）]（押した帯がピン止めのために描かれ（`FR-098`）、自分か道（祖先）が隠れているときは、先に道と自分の `hidden`・`hiddenUntilZoomIn` を `automatic` に戻す。押した結果が見えるように（`HF-13`・`HF-14`）。同じ「元に戻す」の 1 段）<br>それ以外 → — | → `shown` [`isBelowPressedTarget`（<code>event.pressedTarget.type == 'root' &#124;&#124; event.pressedTarget.type == 'taskGroup' &amp;&amp; event.pressedTarget.taskGroupId in ancestors(taskGroup.id)</code>）]<br>それ以外 → — | → `shown` [`isBelowPressedTarget`（<code>event.pressedTarget.type == 'root' &#124;&#124; event.pressedTarget.type == 'taskGroup' &amp;&amp; event.pressedTarget.taskGroupId in ancestors(taskGroup.id)</code>）]<br>→ `automatic` [`isOnPathToPressedTaskGroup`（<code>event.pressedTarget.type == 'taskGroup' &amp;&amp; (taskGroup.id == event.pressedTarget.taskGroupId &#124;&#124; taskGroup.id in ancestors(event.pressedTarget.taskGroupId))</code>）]（押した帯がピン止めのために描かれ（`FR-098`）、自分か道（祖先）が隠れているときは、先に道と自分の `hidden`・`hiddenUntilZoomIn` を `automatic` に戻す。押した結果が見えるように（`HF-13`・`HF-14`）。同じ「元に戻す」の 1 段）<br>それ以外 → — |
| `taskGroupTree/collapseBelowPressed` | → `hiddenUntilZoomIn` [`isBelowPressedTarget`（<code>event.pressedTarget.type == 'root' &#124;&#124; event.pressedTarget.type == 'taskGroup' &amp;&amp; event.pressedTarget.taskGroupId in ancestors(taskGroup.id)</code>）]（押した物の配下を、次の縦のズームインまで隠す。`hidden` の帯には触れない。頭の ∧∧ では最上位も含めすべてが当たる）<br>それ以外 → — | — | → `hiddenUntilZoomIn` [`isBelowPressedTarget`（<code>event.pressedTarget.type == 'root' &#124;&#124; event.pressedTarget.type == 'taskGroup' &amp;&amp; event.pressedTarget.taskGroupId in ancestors(taskGroup.id)</code>）]<br>それ以外 → — | — |
| `taskGroupTree/retractIntoParentPressed` | → `hidden` [`isAtOrBelowPressedTaskGroup`（<code>event.pressedTarget.type == 'taskGroup' &amp;&amp; (taskGroup.id == event.pressedTarget.taskGroupId &#124;&#124; event.pressedTarget.taskGroupId in ancestors(taskGroup.id))</code>）]（押したタスクグループと配下をしまう。縦のズームでも全体表示でも戻らない）<br>それ以外 → — | — | → `hidden` [`isAtOrBelowPressedTaskGroup`（<code>event.pressedTarget.type == 'taskGroup' &amp;&amp; (taskGroup.id == event.pressedTarget.taskGroupId &#124;&#124; event.pressedTarget.taskGroupId in ancestors(taskGroup.id))</code>）]<br>それ以外 → — | → `hidden` [`isAtOrBelowPressedTaskGroup`（<code>event.pressedTarget.type == 'taskGroup' &amp;&amp; (taskGroup.id == event.pressedTarget.taskGroupId &#124;&#124; event.pressedTarget.taskGroupId in ancestors(taskGroup.id))</code>）]<br>それ以外 → — |
| `taskGroupTree/childTaskGroupAddPressed` | — | → `automatic` [`isOnPathToPressedTaskGroup`（<code>event.pressedTarget.type == 'taskGroup' &amp;&amp; (taskGroup.id == event.pressedTarget.taskGroupId &#124;&#124; taskGroup.id in ancestors(event.pressedTarget.taskGroupId))</code>）]（押した帯がピン止めのために描かれ（`FR-098`）、自分か道（祖先）が隠れているときは、先に道と自分の `hidden`・`hiddenUntilZoomIn` を `automatic` に戻す。押した結果が見えるように（`HF-13`・`HF-14`）。同じ「元に戻す」の 1 段）<br>それ以外 → — | — | → `automatic` [`isOnPathToPressedTaskGroup`（<code>event.pressedTarget.type == 'taskGroup' &amp;&amp; (taskGroup.id == event.pressedTarget.taskGroupId &#124;&#124; taskGroup.id in ancestors(event.pressedTarget.taskGroupId))</code>）]（押した帯がピン止めのために描かれ（`FR-098`）、自分か道（祖先）が隠れているときは、先に道と自分の `hidden`・`hiddenUntilZoomIn` を `automatic` に戻す。押した結果が見えるように（`HF-13`・`HF-14`）。同じ「元に戻す」の 1 段）<br>それ以外 → — |
| `taskGroupTree/taskGroupDropped` | → `hiddenUntilZoomIn` [`isDroppedTaskGroup`（`taskGroup.id == event.taskGroupId`） & `isReparent`（`event.isReparent == true`） & `isIntoFoldedParent`（`event.isIntoFoldedParent == true`）]<br>それ以外 → — | → `shown` [`isDroppedTaskGroup`（`taskGroup.id == event.taskGroupId`） & `isReparent`（`event.isReparent == true`） & not `isIntoFoldedParent`（`event.isIntoFoldedParent == true`）]（別の親へ落としたタスクグループは見える。兄弟と配下は値を保つ。並びだけを変えたときは値を変えない。折りたたまれたタスクグループの末子として落としたときは次の 3 行が持つ（`hiddenUntilZoomIn` は値を保つ））<br>→ `hiddenUntilZoomIn` [`isDroppedTaskGroup`（`taskGroup.id == event.taskGroupId`） & `isReparent`（`event.isReparent == true`） & `isIntoFoldedParent`（`event.isIntoFoldedParent == true`）]（折りたたまれたタスクグループの末子として落としたタスクグループは描かない。親を折りたたんだまま保つ（`HF-15`・`HM-6`）。「折りたたまれた」は、子がみな `hiddenUntilZoomIn` であること）<br>それ以外 → — | → `shown` [`isDroppedTaskGroup`（`taskGroup.id == event.taskGroupId`） & `isReparent`（`event.isReparent == true`） & not `isIntoFoldedParent`（`event.isIntoFoldedParent == true`）]<br>→ `hiddenUntilZoomIn` [`isDroppedTaskGroup`（`taskGroup.id == event.taskGroupId`） & `isReparent`（`event.isReparent == true`） & `isIntoFoldedParent`（`event.isIntoFoldedParent == true`）]<br>それ以外 → — | → `shown` [`isDroppedTaskGroup`（`taskGroup.id == event.taskGroupId`） & `isReparent`（`event.isReparent == true`） & not `isIntoFoldedParent`（`event.isIntoFoldedParent == true`）]<br>それ以外 → — |
| `taskGroupTree/fitPressed` | → `automatic`（全体表示は `shown` と `hiddenUntilZoomIn` を `automatic` へ戻し、`hidden` は残す） | — | — | → `automatic` |
| `taskGroupTree/verticalZoomInRequested` | — | — | — | → `automatic`（縦を拡げる入力で溶ける。範囲の端でも変わる。値が変われば「元に戻す」の 1 段） |
| `taskGroupTree/taskGroupRevealAsked` | — | → `shown` [`isRevealTarget`（`taskGroup.id == event.revealTargetId`）]（飛ぶ先のタスクグループを出す）<br>→ `automatic` [`isAncestorOfRevealTarget`（`taskGroup.id in ancestors(event.revealTargetId)`）]（飛ぶ先の道（祖先）の隠しを戻す。道の `automatic`・`shown` と兄弟には触れない）<br>それ以外 → — | → `shown` [`isRevealTarget`（`taskGroup.id == event.revealTargetId`）]<br>それ以外 → — | → `shown` [`isRevealTarget`（`taskGroup.id == event.revealTargetId`）]<br>→ `automatic` [`isAncestorOfRevealTarget`（`taskGroup.id in ancestors(event.revealTargetId)`）]<br>それ以外 → — |

- `showModeStateMachine.shown` —— 根拠 `AT-153` ・ `HF-13`
- `showModeStateMachine.hidden` —— 根拠 `AT-153` ・ `HF-3` ・ `HR-6`
- `showModeStateMachine.automatic` —— 初期。根拠 `AT-153` ・ `FR-018`
- `showModeStateMachine.hiddenUntilZoomIn` —— 根拠 `AT-153` ・ `HF-11` ・ `HR-4`

表に無い出来事は `showModeStateMachine` を変えない（同じ参照）。

試験の数の見積もり: 交点 36（葉の状態 4 × 出来事 9）、ガードの枝ごとに数えて 64。
