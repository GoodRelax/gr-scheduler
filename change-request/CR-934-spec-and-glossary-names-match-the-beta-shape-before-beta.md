# CR-934 —— 仕様と用語集の名を今の GRS JSON の形と辞書にそろえる（名前の問題 N6: DFC-4055・DFC-3780・DFC-3734。BGQA122）

> 状態: ⭐ **仕様の側を当てた（コードと試験は替えていない）。**  
> —— 2026-12-27、Projects の Designer のスレッド「仕様と用語集の名のずれを直す」。  
> 枝: `claude/project-thread-tjiz87`。  
> `develop` の `0686563a` から切った。  
> 当てる答え: BGQA122 の問 1 = a（名前の問題 N1〜N7 を凍結の前に入れる）。  
> オーナーの言葉: 「名前の問題はβリリース前に直せ。 名前の問題は大きな技術負債だ。」（BGQA119 の問 4）。  
> 新しい ID: `CR-934` だけ。  
> `CR-934` は、2026-12-27 に、`develop` の木・開いているすべての PR の題・リモートのすべての枝の名で 0 件だった（測った命令は 7 節）。  
> 外に出る名（画面の言葉、GRS JSON のキーと値、コマンド、AI 向けの名と説明、書き出すファイル名）は 1 つも変えない。  
> 本 CR は、仕様の文が、凍結したスキーマ（`grs-document.schema.json`）と `erd.json` が既に持つ名を書くように直す。  
> 入れない物: 表 T-064 とコンポーネントの外へ出る名（N7）、N5 の語（BGQA123）、`CR-932` の文書（PR 272）。  
> 残る問い: 4（オーナーへの問いの案は 5 節。GQA は作っていない）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-007` —— 1 つの物を 1 つの名で呼ぶ。  
仕様の文が α の名（`TaskGroupMember`・`carry`・`TaskOrigin`・`Project.outlineBase` など）で書いた物を、GRS JSON の β の形の名（`Task.grs.taskGroupId`・`passthrough`・`ImportOrigin`・`ScheduleData.importedTopTaskOutlineLevel` など）で書く。  
同じ物を仕様が α の名で、スキーマとコードが β の名で呼んでいた。
- 2027 年 1 月に β を触る他社の人が、仕様の名からスキーマのキーとコードの名へそのまま行ける（`JDG-4136`）。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の NDD（NEIM、用語集、機械が読む原本、名前の選び方）と、付録 A.2（改名の手順）・A.6（JSON のキー）。  
出たこと（数は 1 節）:

- 表 T-005 の `G-3`（`TaskGroupMember`）と `G-13`（`carry`）は α の名だった。  
β の形に `TaskGroupMember` の実体は無く、タスクは `grs.taskGroupId` でタスクグループを 1 つ指す。  
`carry` は `grs.passthrough` と 4 つの `passthrough…` の配列になった。
- 仕様の文の `` `実体.欄` `` のうち 25 か所が、`erd.json` に無い欄を指していた（`TaskGroup.color`・`Project.id`・`Project.sourceFormat`・`CommentBox.fillColor`・`TaskGroup.parentId` ほか）。
- 用語集の表 T-101・T-102 は、辞書の改名の印 `xAppliedToSpec: false` のために、前の名（`TaskOrigin`・`treeState`・`fillColor`・`strokeColor`・`strokeWidthPx`・`endpointSpan`）を刷り続けていた。  
T-101 の `N-3` は辞書に無い名 `TaskGroupMember` を、`N-13` はコードの前の名 `TaskVisual` を、`N-12` は依存の考えの名 `Dependency` を刷っていた（辞書で `N-12` の行の語は `PredecessorLink`）。
- 表 T-062 のコンポーネントの名のうち 17 が、辞書に無かった（`ItemHitArea` と UseCase の 16）。
- GRS JSON の意味の素の「JSON」が 16 か所あった（`G-14` に反する）。
- R2 の OKPN（1 つの名前に 1 種類の値）を、本 CR が触るデータの要素（用語集の 17 語と 6 語の改名の印、表 T-101・T-102 の 6 行、表 T-220 の 5 行、`settings.json` の 1 文）に当てた。  
  前の仕様は、同じ 1 つの値（タスクが載るタスクグループ、インポート元の控え、箱の色）を、仕様では α の名で、スキーマでは β の名で呼んでいた。  
  本 CR の後は、1 つの値を 1 つの名（スキーマの名）で呼ぶ。  
  17 語は、どれも 1 つのコンポーネントだけを指す。
- R2 の OMPV（1 つの値に 1 つの意味）を同じ要素に当てた。  
  本 CR は名だけを替え、値と値の意味を 1 つも替えない。  
  `N-26` の 4 値（`shown`・`hidden`・`automatic`・`hiddenUntilZoomIn`）は、辞書の `showMode` の定義のとおり、それぞれ 1 つの意味を持つ。  
  OMPV に反する値は出なかった。
- `checkedBasis` は、付録 A.6 が用語集の任意のキーとして名指すキーである。  
`x` を付けない今の名で正しいので、直さない（RVF-6 の小さい方の指摘は当たらない）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. **「外に出る名を変えない」を、出荷する物（画面の言葉、スキーマのキーと説明、Agent API と MCP の名と説明、display-words・notice-reasons・プロンプトの原稿）を 1 字も変えないことと読んだ。**  
仕様の文と用語集の表が書く名を、凍結したスキーマが既に持つ名へ直すことは、外の名を変えることに当たらないとした。  
新しい外の名は 1 つも足していない。
2. **表 T-005 は手で書いた表のまま、行の名を辞書と `erd.json` に合わせた。**  
DFC-3780 の①は「`glossary-tables.json` の placeholder で刷る」と書くが、刷るには `spec-ch1-3.md` の中へ書く生成器が要る。  
今の生成器はどれも `_assets/` へだけ書くので、仕組みを足す仕事は本 CR から外した（4 節の残り）。
3. **`IV-6` を、コードの判定（`schedule-invariants.ts` の `tasksLackingGrsKey(schedule, 'taskGroupId')`）と同じ形に書き直した。**  
「`grs.taskGroupId` に、載せるタスクグループをちょうど 1 つ持つこと」。  
`IV-23`（`grs.style` に `TaskStyle` をちょうど 1 つ）と同じ書き方にした。
4. **コードがまだ前の名を使う語は、仕様も替えなかった。**  
`linkType`（src 76 か所）・`fontSizeStep`（src 10 か所）・`zoomX`・`zoomY` などである（4 節の一覧）。  
替えるとコードと仕様が食い違うので、指示のとおり一覧にした。
5. **コンポーネントの 17 語の辞書のキーは、名の頭を小文字にした形にした**（`itemHitArea`・`placeTask`…`stepByTable`）。  
どのキーも辞書に無かった。  
定義は表 T-062 の責務の文を写し、末尾にフォルダーを書いた（既にある `applyDocumentChangeType` などと同じ形）。

---

## 1. 測り直した数（`develop` の `0686563a` と本枝）

| 物 | 前 | 後 | 測り方 |
|:---|---:|---:|:---|
| DFC-4055: 用語集の `scheduleGeometry` と `UF-230` の古い名 | 0（`CR-933` が PR 269 で消した） | 0 | 用語集の `scheduleGeometry`・`documentLayout` の定義と `UF-230` の行を、表 T-064 の `PI-5`・`PI-6` と読み比べた |
| DFC-3780 ②: 時間軸・グループの詳細度の日本語の名 | 0（`CR-855` が消した） | 0 | 用語集の `timeAxisLevelOfDetail`・`groupLevelOfDetail` の `label.ja` |
| `TaskGroupMember` と `TaskOrigin`（`docs/spec` の手で書く物） | 14 ＋ 9 | 0 | `grep -rnw "TaskGroupMember\|TaskOrigin" docs/spec --include=*.md --include=*.json`（`glossary.json` と `grs-json-changes.json` の改名の履歴を除く） |
| `erd.json` に無い `` `実体.欄` `` | 15 種 25 か所 | 0 | `erd.json` の実体と入れ子の欄の路を集め、仕様の `` `実体名.…` `` の頭がどれにも当たらない物を数えた（Python） |
| 表 T-062 の名で辞書に無い物 | 17 | 0 | 表 T-062 の 3 列目と、辞書の `key`・`label.en`（空白を除き小文字）を比べた |
| 用語集の改名の印 `xAppliedToSpec: false` | 22 | 16 | 辞書の `renames[]` を数えた（外した 6 は 2 節） |
| GRS JSON の意味の素の「JSON」 | 37 のうち 16 | 37 − 16 = 21（どれも一般の形式の意味） | 各 `docs/spec/*.md` で「GRS JSON」を除き、前後に英字・下線・ハイフン・ドット・斜線・逆引用符の無い「JSON」を数え、1 つずつ読んだ |
| 同じ英語の札を持つ語（RVF-2） | 英 107 組 276 語・和 101 組 259 語 | 変えない | 辞書の `label.en`・`label.ja` が 2 語以上で同じ物 |
| 番号の登録簿の空の `standsFor`（RVF-6） | 51 | 変えない | `row-id-prefixes.json` |
| 文書の名 `01-04-requirements.md`・`05-07-design.md`（RVF-8） | docs/spec 522、src 289、tests 531、tools 58、規則 22、`.claude` 51 | 変えない | `grep -rno` をそれぞれの木で数えた |

---

## 2. 当てたもの（物ごと。1 つの物に 1 回で当てた）

### 2.1 表 T-005（`spec-ch1-3.md`）と書き方の表

- `G-3` を `Task.grs.taskGroupId` にした。  
- `G-5` の「マルチバーガントの実体」を `TaskGroup` と `Task.grs.taskGroupId` にした。
- `G-13` を `passthrough`（要素ごとの `grs.passthrough` と 4 つの配列）にした。
- 表 T-006 の `W-7` の例と、その下の「所属を付ける」の例を `Task.grs.taskGroupId` にした。

### 2.2 タスクが載るタスクグループ（`TaskGroupMember` → `Task.grs.taskGroupId`）

`spec-ch4-01.md`（`TC-3` の注、`ST-6`）、`spec-ch4-04.md`（`IMPS-2001`、表 T-050 の `CD-1`、表 T-223 の `DU-1`）、`spec-ch4-13.md`（`MG-12`）、`spec-ch5-02.md`（縦の並びの 2 本の軸）、`spec-ch6-7.md`（`IV-6`）。

### 2.3 インポート元の控え（`TaskOrigin` → `ImportOrigin`）

`spec-ch4-04.md`（`CD-1`、`IMPS-296`、`IMPS-298`、`DU-1`、`CY-3`、`IMPS-296` の注）、`spec-ch6-7.md`（`IV-15` を `Task.grs.importOrigin.mspdiImportCountWhenLastIncluded` と `ScheduleData.mspdiImportCount` にした。コードの判定と同じ 2 つの欄）。

### 2.4 持ち越す MSPDI の値（`carry` → `passthrough`）

`spec-ch4-13.md`（`EX-10`、`EX-13`、`EX-14`）、`spec-ch5-01.md`（`UF-36`）、`spec-ch6-7.md`（6.2 の注、`IMPS-1339`、`IMPS-1379`）、`erd.json`（表の見出し「`passthrough` の器」と `DV-3`・`DV-13`〜`DV-15` の「`passthrough` に控えた原値」。`fig-erd-detail.md` を刷った）。

### 2.5 `erd.json` に無い欄

| 前 | 後 | 所 |
|:---|:---|:---|
| `TaskGroup.parentId`・`parentId` | `TaskGroup.parentTaskGroupId`・`parentTaskGroupId` | `IV-5`・`IV-18` |
| `TaskGroup.color` | `TaskGroup.style.color` | `CV-6`・`CV-9`（`spec-ch4-03.md`）、`spec-ch4-06.md` |
| `fillColor`・`strokeColor`・`HighlightBox.strokeColor` | `TaskStyle.fill.color`・`TaskStyle.stroke.color`・`HighlightBox.style.stroke.color` | `CV-6`、`IMPS-13` の注 |
| `CommentBox.fillColor`・`strokeColor`・`textColor` | `CommentBox.style.fill.color`・`style.stroke.color`・`style.font.color`（`AT-150`・`AT-148`・`AT-152` と同じ欄） | `CV-9`、`IMPS-854`、`IMPS-855` |
| `Project.id` | `Project.uid`（`AT-1`） | `DI-1`・`DI-2` と注（`spec-ch4-15.md`） |
| `Project.sourceFormat` | `ScheduleData.sourceFormat` | `IMPS-680`、`EX-11` |
| `Project.outlineBase` | `ScheduleData.importedTopTaskOutlineLevel` | `IMPS-873` |
| `Project.uidHighWaterMark` | `ScheduleData.highestIssuedUid`（`AT-20`） | `IMPS-733` |
| `Project.scheduleDataTimeZone` | `ScheduleData.scheduleDataTimeZone`（`AT-157`） | `FR-` の STATEMENT（`spec-ch4-11.md`） |
| `Project.themeHue` | `documentSettings.themeHue` | `IMPS-1377` |
| `importSequence`・`uidHighWaterMark`・`outlineBase` | `mspdiImportCount`（`ScheduleData.mspdiImportCount`）・`highestIssuedUid`・`importedTopTaskOutlineLevel` | `MG-13`、`FR-095` の注（`spec-ch4-15.md`）、`agent-api-members.json` の `createdUids` の意味（名だけ） |
| `components.json` の `Project.themeHue, AT-19`・`themeHue (AT-19)` | `documentSettings.themeHue, S-73` | 2 本の辺の説明（`AT-19` の行は無い） |
| ハイライトボックスの `start`・`finish`・`topTaskGroupId`・`bottomTaskGroupId` | `firstDay`・`lastDay`・`firstTaskGroupId`・`lastTaskGroupId` | 表 T-246 の `HB-3`・`HB-4`・`HB-6`、`IMPS-840`・`IMPS-841`・`IMPS-842`、`IV-19`、`WT-6`・`WT-7` |

### 2.6 用語集（`glossary.json`・`glossary-tables.json`）

- 改名の印 `xAppliedToSpec: false` を 6 語から外した: `paintColor`（`fillColor`）、`strokeColor`、`widthPx`（`strokeWidthPx`）、`showMode`（`treeState`）、`taskShapeDumbbell`（`endpointSpan`）、`importOriginType`（`TaskOrigin`）。  
仕様の手で書く物に、6 つの前の名は残っていない（`state-machines.json` の `$comment` の「the alpha TaskGroup.treeState」は履歴の文なので残す）。
- 表 T-101: `N-3` を `` `Task.grs.taskGroupId` ``（placeholder で刷る）、`N-12` を `PredecessorLink`、`N-13` を `TaskStyle` にした。  
`N-26` の日本語の欄の値を、α の 5 値から β の 4 値（`shown`・`hidden`・`automatic`・`hiddenUntilZoomIn`）にした。
- 表 T-102: `P-18` を `stroke.color` ／ `fill.color` ／ `stroke.widthPx` と刷る形にした。  
`P-19` の日本語の欄が書く欄の名を同じ形にした。
- 辞書にコンポーネントの 17 語を足した（`itemHitArea` は `entityComponents` の `layoutEngine` の子、ほかの 16 語は `usecaseComponents`）。
- `settings.json` の 1 文（`strokeColor` → `TaskStyle.stroke.color`）を直した。  
`npm run gen` で `_assets/tbl-glossary.md`・`_assets/tbl-settings.md`・`_source/source-relations.json` と、`studies/82-anms-ndd-apply-plan/glossary-review/` の 2 ファイルを刷った。

### 2.7 GRS JSON の意味の素の「JSON」（16 か所）

`08-10-test.md`（2）、`spec-ch4-06.md`（2）、`spec-ch4-12.md`（1）、`spec-ch4-14.md`（`WY-1`・`WY-2`・`WY-4` と注、9）、`spec-ch4-15.md`（`IMPS-1060`、2）。  
残る 21 か所は、一般の形式（RFC 8259・JSON Schema・JSON のオブジェクト・読めない JSON）を指すので残す。

---

## 3. 影響

- `induced.py`（`T-005 G-3 G-5 G-13 W-7 IV-5 IV-6 IV-15 IV-18 IV-19 CD-1 DU-1 CY-3 MG-12 T-101 T-102` ほか）: 輪 0。1 つずつ書いてよい。
- 振る舞いは変えない。  
直した名はどれも、スキーマとコードが既に使う名である。
- 検査 37 の 5 行（表 T-220 の `IV-5`・`IV-6`・`IV-15`・`IV-18`・`IV-19`）の指紋が変わる。  
5 行の画面の語（`display-words.json`）を行と読み合わせた。  
`IV-5`・`IV-15`・`IV-18`・`IV-19` の語は、行の言うことと合う。  
`IV-6` の語「（または 2 つ以上に載っている）」は、β の形では起きない（キーが 1 つ）。  
語は外に出る文なので本 CR では替えない（6 節）。

---

## 4. 変えない範囲と残り

### 4.1 コードがまだ前の名を使うので、仕様も替えなかった名

| 名 | 今の名（スキーマ） | 仕様の所 | src の数 |
|:---|:---|:---|---:|
| `linkType` | `PredecessorLink.type` | `spec-ch4-05.md`（2）、`spec-ch4-06.md`（1）、`spec-ch4-07.md`（5） | 76 |
| `fontSizeStep` | `fontSizePreset` | `spec-ch1-3.md`・`spec-ch4-03.md`・`spec-ch4-10.md`・`spec-ch4-11.md`・`spec-ch4-17.md`（7 行）、`settings.json` | 10 |
| `zoomX`・`zoomY`・`displayScale`・`isPlanVisible` ほか、表 T-104 の 14 行の名 | `dayWidthPx`・`verticalZoomRatio`・`displayScalePercent`・`isPlanBarVisible` ほか | 表 T-104 と各章 | `zoomX` 75、`zoomY` 50 ほか |

測った命令: `grep -rwo "<名>" src | wc -l`。  
`predecessorLinkType`・`fontSizePreset`・`additionalTimeZones`・`isTaskGroupGridLinesVisible`・`taskPlacementDirection` の改名の印は残した。

### 4.2 外に出る名なので触らなかった物

- 表 T-103 の画面の部品の名 21 行（`Resource List` → 辞書は `Resource List Window` ほか）。
- `display-words.json` の `IV-6` の語（3 節）と `linkType`。
- 表 T-064（N7）。

### 4.3 本 CR の外に残した物（仕様の側）

- 表 T-005 を辞書から刷る仕組み（DFC-3780 の①の後半）。  
生成器が `spec-ch1-3.md` の中へ書くか、表 T-005 を `_assets/` へ移すかの設計が要る。
- 番号の登録簿の接頭辞 `UC`・`FR`・`NFR`・`GL`・`SWS`・`ADR`（RVF-6）。  
今の生成器は表の行（`| XX-n |`）だけを数えるので、`**UID**: FR-016` の形を数える手直しが要る。  
登録簿を読む試験（`tests/contract/cr-751-…`・`tests/system/press/press-b5-relay.test.ts` ほか）が、足した接頭辞で変わるかを見る要がある。
- 5 節の 4 つの問い。

### 4.4 仕様の文をそのまま引く試験（Implementer が引用を直す）

本 CR の後に `npm test` を走らせると、仕様の文を前提としてそのまま引く 10 件が赤になる。  
どれも、引いている文が本 CR で今の名に変わったためである（振る舞いの試験ではない）。  
Implementer が、各試験の引用を本 CR の後の文に合わせる（試験を消す・弱めるのではなく、引く文を今の文にする）。

| 試験 | 引く行 | 変わった名 |
|:---|:---|:---|
| `tests/contract/cr-586-the-task-group-color-list-is-one-and-black-is-refused.test.ts` | `CV-9` | `TaskGroup.color`・`CommentBox.fillColor` |
| `tests/contract/cr-851-palette-names-and-no-ruler-rows.contract.test.ts` | `CV-6` | `fillColor`・`strokeColor`・`HighlightBox.strokeColor`・`TaskGroup.color` |
| `tests/contract/dfc-290-d-321-fr-033-copy-and-paste-reach-the-document.test.ts` | `DU-1` | `TaskOrigin` |
| `tests/contract/dfc-568-gr-14-corners-anchor-and-body.test.ts`（3 件） | `IV-19`、表 T-246 の `HB-1`〜`HB-6` | ハイライトボックスの `start`・`finish`・`topTaskGroupId`・`bottomTaskGroupId` |
| `tests/unit/cr-559-comment-box-leader-handle-bundles-and-look.test.ts` | `FR-019`（`IMPS-840`） | ハイライトボックスの 4 つの欄 |
| `tests/unit/cr-605-cm-39-carries-exceptions-and-makes-a-calendar.test.ts` | `IMPS-733` | `Project.uidHighWaterMark` |
| `tests/unit/cr-654-at-82-fr-054-ex-13-ex-14-the-one-off-exception-and-assignment-units.test.ts` | `EX-13`・`EX-14` | `carry` |
| `tests/unit/fr-021-the-outline-base-of-the-file-comes-back.test.ts` | `IMPS-873` | `Project.outlineBase` |

要約の行: `Test Files  8 failed | 919 passed (927)`、`Tests  10 failed | 72292 passed | 52 expected fail | 24 skipped | 10 todo (72388)`。

---

## 5. オーナーへの問いの案（GQA は作っていない。BOSS-Coordinator が束ねる）

1. **用語集の `schedule` の日本語の名を何にするか**（DFC-3780 の③）。  
今の辞書は「スケジュール」で、仕様は「日程」を 167 回、「スケジュール」を 398 回書く。  
案: a 辞書の名「スケジュール」に仕様をそろえる（推奨。画面の名と同じ。数が多い方）／ b 「日程」に替える ／ c 今のまま。
2. **文書の名 `01-04-requirements.md`・`05-07-design.md` をどうするか**（DFC-3734、RVF-8）。  
B9 でファイルを分けた後も、`spec-files.json` は 2 つの名を「文書全体の名」として残すと書く。  
けれども、2 つの名のファイルはどこにも無い。  
案: a 名を残し、名が文書全体を指すことを規則 02 に書く（推奨。β の前の手間が小さい）／ b 文書の UID（`DOC-REQUIREMENTS`・`DOC-DESIGN`）に道具で替える（約 1,470 か所）／ c 分けたファイルの名に替える。
3. **番号の登録簿の空の `standsFor`（51）を埋めるか**（RVF-6）。  
登録簿の決まりは「文書から読めない展開は空にし、推し量って埋めない」である。  
案: a 決まりのまま空にする（推奨）／ b 席が展開の案を出し、オーナーが決める。
4. **同じ英語の札を持つ語（英 107 組・和 101 組）のうち、考えが違う組に別の名を付けるか**（DFC-3734、RVF-2、`JDG-4160`）。  
決まり（考えを見せる欄・列・アイコン・状態は同じ名でよい）は辞書の `$comment` に書いてある。  
残りは「考えが違う組」を数えて名の案を出す仕事で、N5（BGQA123）の語と重なる。  
案: a BGQA123 の答えの後に、N5 の席が数えて名の案を出す（推奨）／ b 本 CR の続きとして今数える。

---

## 6. 台帳の候補（Integrator が書く）

- `DFC-4055`: `CR-933`（PR 269）で消えた。`fixed-defects.md` へ移す。
- `DFC-3780`: ①の α の名と④の素の JSON を本 CR が当てた。②は `CR-855` で消えた。残りは①の刷る仕組みと③（5 節の問い 1）。
- `DFC-3734`: コンポーネントの名を本 CR が当てた（17 語）。`checkedBasis` は付録 A.6 のキーで直す要が無い。残りは札（問い 4）・登録簿（4.3 と問い 3）・文書の名（問い 2）。
- 検査 37 の基準線: 表 T-220 の 5 行を読み合わせた後に `python .claude/skills/spec-graph-check/check-dictionary-table-covariance.py --write-baseline` を打つ（3 節）。
- 図 F の `fig-source-relations`（`.svg`）: `source-relations.json` が変わったので、手元の PC で draw.io で刷り直す（クラウドには draw.io が無い）。
- 外に出る文の候補: `display-words.json` の `IV-6` の語から「（または 2 つ以上に載っている）」「(or on more than one)」を外す（Opus 5.5 high の確かめと、要ればオーナーの裁定）。

---

## 6a. 確かめの所見を当てた（2026-12-27、PR 278 の 2 つ目の commit）

確かめの席が、α の名の残り 4 か所（`MG-13` の `importSequence`、`erd.json` の `carry`、`components.json` の `Project.themeHue`・`AT-19`、`agent-api-members.json` の `uidHighWaterMark`）を挙げた。  
4 か所と、同じ名が残っていた `FR-095` の注・`EX-10`・`UF-36`、試験の席が挙げた `IMPS-842`（ハイライトボックスの `start`・`finish`）を当てた（2.4・2.5 の表）。  
`agent-api-members.json` は Agent API の説明に入る文なので、名だけを替え、ほかの字は変えていない（英語の文には古い名が無かった）。  
残りの数: `grep -rnow 'importSequence\|uidHighWaterMark\|Project\.themeHue\|AT-19\|TaskGroupMember\|TaskOrigin\|topTaskGroupId\|bottomTaskGroupId\|outlineBase\|Project\.id\|TaskGroup\.parentId\|lastSeenImportSequence' docs/spec`（`glossary.json`・`grs-json-changes.json` を除く）は 3。  
3 つは表 T-104 の `K-86` の名 `importSequence`（`glossary-tables.json`・刷った `tbl-glossary.md`・画面の語 `display-words.json`）で、4.1 の設定の名の群として残す。  
`` `carry` ``・「carry に控え」・「carry の器」は 0。

## 7. 確かめ（本 CR の Designer が走らせた）

- `CR-934` が空いている: `grep -rn "CR-934" .`（0 件）、`gh api "repos/GoodRelax/gr-scheduler/pulls?state=all&per_page=100"` の題（0 件）、`git ls-remote origin`（枝の名に 0 件）。
- 結果の要約は PR の本文に貼る。
