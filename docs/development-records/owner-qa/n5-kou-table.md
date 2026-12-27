# N5 外に出ない用語 425 語の点検: 甲の表（席が決めてよい直し）

作成 2026-12-27（Designer）。もとは PR 264（頭 `efbf5789`）の `docs/spec/_source/glossary.json`。数は PR 265（頭 `a17ab914`）の木で数えた。

## 425 語の内訳

| 分類 | 語の数 | 中身 |
|:---|:---|:---|
| 既に直ると決まった | 40 | CR-930・CR-933 の対応表の語 38（N2 の単位 37 と `actualInitialDuration` ほか）と、`scheduleLayout`（N3）・`scheduleGeometry`（DFC-4055） |
| 既に残すと決まった | 7 | `drawnSettings`・`drawnSettingsOf`（CR-933 の drawn の読み分けで「描いた」に残す）、ジャンプ先の 5 語 `landingMarkDisplayStateMachine` と状態 2 つ・`landedTarget`・`landedShapeBoxOf`（BGQA119 の問 1 の ②） |
| 甲（席が決めてよい） | 29 | 下の表の K1〜K17 |
| 乙（オーナーに問う） | 14 | BGQA123 の問 2〜4（Search Window の内側の名 8・スロープの内側の名 2・画面の通知の内側の名 4） |
| 問題が無い | 335 | 5 つの問題のどれにも当たらない |
| 合計 | 425 | |

- 用語集で `checkedBasis` の無い項目は 426 ある。そのうち `openAsQuestion` は Agent API と MCP の文に出る（`xUses` に `agentApi`）ので、外に出ない 425 語から外した。
- 語ごとの分類は `n5-425-words.tsv`（プロジェクトのライブラリの bgqa123/ にあり、リポジトリには置かない） にある。

## 甲の表

5 つの問題: ①名が中身と違う ②1 つの語が 2 つの物を指す ③2 つの語が 1 つの物を指す ④作った語で読んで意味が分からない ⑤英語と日本語がずれる。「決まった規則」は規則 07 の NEIM・単位の規則と、確かめ済みの用語集の語。

| # | 今の語（用語集のキー） | 何が困るか | 勧める語 | 変わる所の数 |
|:---|:---|:---|:---|:---|
| K1 | `resumeScaleInvalid`・`resumeOpacityInvalid` | ① 値は「再開日が未定」のときの縮小率と濃さで、「無効」のときの値ではない | `resumeScaleUndecided`・`resumeOpacityUndecided` | 33 か所・12 ファイル |
| K2 | `zoneClockOf`（型 `ZoneClock`） | ① 関数はタイムゾーンのオフセットを返し、時計を返さない。⑤ 日本語の定義が time zone key を「鍵」と訳す | `zoneOffsetOf`・`ZoneOffset`。日本語の定義は「タイムゾーンのキー」 | 43 か所・15 ファイル |
| K3 | `taskVisual`（`TaskVisual`）・`blankTaskVisual` | ③ GRS JSON の `TaskStyle` の古い名。src の関数は既に `blankTaskStyle` で、用語集の `blankTaskVisual` が古い。残りはプロパティパネルの持ち主の値 `'taskVisual'` | `TaskStyle`・`blankTaskStyle`。持ち主の値は `'taskStyle'` | 70 か所・21 ファイル |
| K4 | `openSurfaceStateMachine` と状態 2 つ | ① 中身は「ダイアログが開いているか」。② `surface` は `ScreenSurface`・`SvgSurface`（ページに絵を出すインターフェース）にも使う | `openDialogStateMachine` | 270 か所・47 ファイル |
| K5 | `horizontalWhole`・`verticalWhole` | ④ 「横の全体」では何の全体か読めない。中身は、スクロールバーが使う、中身とビューを合わせた広がり | `horizontalScrollExtent`・`verticalScrollExtent` | 26 か所・7 ファイル |
| K6 | `appHeaderMaxHeight`・`exportCanvasHeightCap`・`exportCanvas`・`fontSizeStepSizes`・`propertyPanelWidth` | 単位の規則: 5 つの値は px を持つのに、名に単位が無い。N2 は表 T-201 だけを数え、5 つは表 T-204 ほかにある。③ `propertyPanelWidth` は画面の名 Properties Panel と綴りも違う | `appHeaderMaxHeightPx`・`exportCanvasHeightCapPx`・`exportCanvasSizePx`・`fontSizeStepSizesPx`・`propertiesPanelWidthPx` | 17＋27＋73＋75＋141＝333 か所 |
| K7 | `truncateUnits`・`commentBoxWrapUnits` | 単位の規則: 名の `Units` から単位が読めない。値の単位は半角の文字数（全角 1 字は 2） | `truncateHalfWidthChars`・`commentBoxWrapHalfWidthChars` | 35 か所・14 ファイル |
| K8 | `labelBaseline` | ② 用語集の baseline は「前回予定」（Baseline）。中身は文字のベースラインの補正で、定義が「前回予定のことではない」と断っている | `labelTextBaselineShift` | 14 か所・10 ファイル |
| K9 | `viewRegionOf` | ② `region` は画面の区分（`ScreenRegions`・`regionAtPointer`）にも使う。中身は画面を出すタイムゾーン | `viewTimeZoneInEffectOf` | 25 か所・12 ファイル |
| K10 | `planRefusal`（`PlanRefusal`） | ② 用語集の plan は「予定」。中身は、当てる前に変更を断った理由 | `changeRefusal`（`ChangeRefusal`） | 17 か所・6 ファイル |
| K11 | `baseTimeZoneDraftStateMachine` と状態 2 つ | ③ 中身はスケジュールデータのタイムゾーンで、確かめ済みのキーは `scheduleDataTimeZone`。② base time zone は、確かめ済みの「表示の基準タイムゾーン」（`viewTimeZone`）とも読める | `scheduleDataTimeZoneDraftStateMachine` | 71 か所・16 ファイル |
| K12 | `dataWallOfViewWall` | ④ `wall` が壁時計の時刻だと読めない。中身は、見せるタイムゾーンの壁時計の分を、スケジュールデータのタイムゾーンの壁時計の分に変える関数 | `scheduleDataWallClockOf` | 11 か所・7 ファイル |
| K13 | `serial` | ④ 名だけでは何の通し番号か読めない。中身は日の計算のための日の通し番号 | `daySerialOf` | `serial(` の呼び出し 67 か所・22 ファイル |
| K14 | `labelCoef` | NEIM の汎用の名: 何の係数か読めない。中身は「半角 1 文字の幅 = 文字の大きさ × 係数」の係数 | `halfWidthCharWidthOfFont`（比の名の形 `labelHaloOfFont` に合わせる） | 91 か所・26 ファイル |
| K15 | `groupDepthLimit` | ② に近い: `maxGroupDepth`（タスクグループの入れ子の上限）と名が似るのに、中身は「今の縦の大きさで描く深さ」 | `drawnTaskGroupDepthLimit`（drawn は CR-933 が残した「描いた」の意味） | 29 か所・10 ファイル |
| K16 | `shapeHeightOfEndpointSpan`（と tests の `endpointSpan`） | ③ 形の名は GRS JSON の値 `dumbbell`。兄弟の語は形の名で引く（`shapeHeightOfRectangle` ほか） | `shapeHeightOfDumbbell`。tests の `endpointSpan` も `dumbbell` に | 23 か所・17 ファイル（src は 0） |
| K17 | `armModeStateMachineNotArmed` の札 | ⑤ ほかの状態の札は状態の名（`armed`・`shown` など）なのに、この札だけ画面の言葉「None (Default)｜なし（既定）」 | 札を `notArmed` にそろえる | 用語集の 1 か所 |
| 参考 | `scheduleGeometry` の日本語の定義 | ⑤ 「変更前予定輪郭」と書き、確かめ済みの語「前回予定輪郭」と違う（語の数は「既に直ると決まった」に入る） | 「前回予定輪郭」 | 用語集の 1 か所 |

- 勧める語の 29 個は、どれも今の src・tests・docs/spec に無い（`git grep` で 0 を確かめた）。K2 は既にある `zoneOffsetTextOf` と並ぶ。
- 表の今の語は外に出ない: GRS JSON のスキーマ・Agent API のメンバー・ブラウザーに保存するキー（`browser-stored-values.ts` の 4 つ）のどれにも、上の今の語は無い。
- 甲の直しは、名を付けた席と別の Opus が確かめる（規則 07 の「AI が決める」と付録 A.2）。

## 数えた命令

```bash
# 425 語: glossary.json の terms のうち checkedBasis が無く、xUses に agentApi を持たない項目
python3 -c "import json;t=json.load(open('docs/spec/_source/glossary.json'))['terms'];print(sum(1 for x in t if not x.get('checkedBasis') and 'agentApi' not in x['xUses']))"
# 変わる所の数（例: K1）
git grep -o -w -E 'resumeScaleInvalid|resumeOpacityInvalid' a17ab914 -- src tests docs/spec | wc -l
git grep -l -w -E 'resumeScaleInvalid|resumeOpacityInvalid' a17ab914 -- src tests docs/spec | wc -l
```
