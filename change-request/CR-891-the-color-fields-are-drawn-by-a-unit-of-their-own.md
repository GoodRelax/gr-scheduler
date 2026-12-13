# CR-891 —— 色を見本で選ぶ欄を、`UF-106` から新しいユニット `UF-247`（`color-field-drawing.ts`）へ切り出す

> 状態: ⭐ **起草した（仕様にはまだ当てていない。コードもまだ）** —— 2026-12-13、Projects の Designer のスレッド「色の欄を別の部品に切り出す仕様を書く」（枝 `claude/project-thread-jf8wqg`、develop `a4efc831` から）。
> 当てる方針: オーナーの裁定 `JDG-4665`（2026-12-13「提案通りに進めろ。 ただしβ版のリリース前に直せ」）。不具合の行 `DFC-4041`（`仕様待ち`）を閉じる道の前半である。
> ⚠️ **本 CR は表 T-075 に行を足すが、仕様への当て込みはコードと同じ commit で行う**（`CR-743` と `CR-710` の波 3b と同じ形）。理由: 検査 18（`tools/generate_unit_tree.py --check`）と `tests/contract/units.contract.test.ts` は、表 T-075 の行の集合と `src/` のファイルの集合が一致することを見る。行だけを先に当てると、ファイルが出来るまで両方が赤くなる。⇒ 本 CR の 1 節の文を、Implementer が `src` の移しと同じ commit で `docs/spec/spec-ch5-01.md` に当てる。
> 新しい ID: ユニット `UF-247`、CR の番号 `CR-891`。2026-12-13 に develop `a4efc831` とリモートの枝 93 本のすべてで `git grep -E "UF-24[7-9]|CR-89[1-9]|color-field-drawing"` を打ち、0 件だった。`UF-` の最大は `UF-246`（develop）。`CR-` は develop の最大が `CR-885`、開いている PR が `CR-884`・`CR-886`〜`CR-890` を使う。
> ⛔ 当てる時に測り直すこと（02 の 2.5）: `UF-247` と `CR-891` が空いていること、表 T-075 の行数（`SU-3` の 224）、`properties-panel-drawing.ts` の行数（1548）。測り直した日付と commit をこの段に書き足さず、当てる commit の本文に書く（検査 62 は着地した CR の追記を赤にする）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 行は仮説 —— 反証した結果（`a4efc831`）

| 主張（台帳の行・指示） | 見たもの | 本 CR での扱い |
| --- | --- | --- |
| `properties-panel-drawing.ts` は 1548 行で、検査 100 の基準線も 1548（`DFC-4041`） | `grep -c "" src/framework/dom-screen-surface/properties-panel-drawing.ts` ＝ 1548。`.claude/skills/spec-graph-check/file-size-baseline.txt` の 7 行目 ＝ `1548 src/framework/dom-screen-surface/properties-panel-drawing.ts` | 正しい |
| 色の欄は 453〜790 行（`DFC-4041` の「PR 91 の席が測った」） | 色の欄の型・定数・関数は 453〜793 行（`type ColorField` から `swatchFieldElements` の終わりまで）と、810〜819 行の `forgetClosedCustomColor` にある。`pressElement`（794〜808 行、`FX-7`）は色の欄ではない | 範囲を 3 節で関数の名で数え直した |
| 色の欄は 1 つの欄（`CV-9`）だけ | `swatchFieldElements`（773〜793 行）はテーマ色の欄（`FR-041` の `IMPS-155`〜`IMPS-167`、`S-368`）を描き、色の欄と同じ見本の部品（`colorChoiceElement`・`colorGridStyle`・`holdColorFocusTarget`・`chosenOutline`）を使う。`S-530`・`S-531` の囲みは `IMPS-163`（テーマ色の欄）の値でもある | 2 つの欄を同じユニットへ移す（0.③-1） |
| 色の欄は `UF-106` のほかの部分と切れている | 2 つの関数が切れていない —— `letGoOnChange`（真偽の欄 `controlElement` も使う）と `commitOnPress`（`pressElement` と親のリンクの × も使う）。`commitOnPress` は押すたびに `openCustomColor.identity` を消す —— 色の欄ではない押しも、開いたカスタムカラーの入力を閉じる | 2 つを `UF-107` へ移し、色の状態を消す手を引数で渡す（0.③-2・0.③-3） |
| 定数 `FIELD_ROW_ATTRIBUTE`・`HOST_CHANGE`・`HOST_CLICK` は色の欄の定数 | 471〜477 行で色の欄と一緒に宣言されているが、担当者の欄・親のリンク・2 行の選択（868・1033・1049・1144・1156・1301・1333・1356・1364・1365 行）も読む | `UF-107` へ移し、`UF-106` と `UF-247` が import する（0.③-3） |
| 色の欄は外から直接呼ばれる | `tests/` が `properties-panel-drawing` から import する名は `fieldElement`・`fitPanelFields`・`propertiesPanelStyle`・`withPropertyLinkJump` の 4 つだけ（`grep -rhn "properties-panel-drawing'" tests`）。色の欄の関数を直接呼ぶ試験は無い。`src/` で `properties-panel-drawing` を import するのは `dom-screen-surface.ts` と `holiday-settings-drawing.ts`（`surfaceFieldElement`）だけ | 公開エントリ（表 T-064）は変わらない。試験の import も変わらない |
| `UF-106` を指す要求がある | `impact.py UF-106`: 要求 0 件 / 参照 0 箇所。`impact.py UF-107`: 同じく 0 件 | 影響は表 T-075 の 3 行（`UF-106`・`UF-107`・新しい `UF-247`）と、表 T-074 の `SU-3`、表 T-063 の `UT-12` に閉じる |

### 0.2 裁定の鎖（`rulings.md` を「検査 100」「1548」「properties-panel-drawing」「色の欄」「`UF-106`」で引いた）

| 裁定 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-4665`（2026-12-13） | 検査 100 の基準線を 1533 から 1548 へ一時的に上げる。色の欄の描画を `UF-106` から別の部品へ切り出す。Designer が表 T-075 の行を先に書き、Implementer が移す。β 版の前に終える | 本 CR が当てる（前半） |
| `JDG-695` | 手書きの行が 1,000 を超える `src` のファイルは割る。501〜1,000 行は責務が 2 つ以上のときだけ割る | 保つ。⚠️ 本 CR の後も `properties-panel-drawing.ts` は約 1,200 行で 1,000 を超える —— 本 CR は `JDG-4665` が求めた「1533 より下へ戻す」までを負い、1,000 行までの割りは負わない（6 節） |
| `JDG-520` | 基準線を下げるのは調整役が実測値へ直してよい。上げるのは持ち主に問う | 保つ。本 CR は基準線を下げるだけである。下げる書き込みは台帳の持ち主（Integrator）が行う |
| `JDG-778` | 実装の持ち場は基準線を一時的に上げてよい | 本 CR は上げない。⛔ Implementer も、本 CR の移しで検査 65 の数を上げない（5 節） |
| `JDG-410` | 色の欄に焦点を置くとき、値の見本、無ければ最初の見本（`MK-13`） | 保つ —— `holdColorFocusTarget` を形を変えずに移す |
| `JDG-635` | 単体試験は原則として書かない（表 UO が省ける場合を数える） | 保つ —— 移す関数のうち表 UO が覆わないものだけに単体試験を書く（5 節） |

覆す裁定は無い。

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

⚠️ **どの `CH-` も直には前へ進めない** —— 振る舞いを変えない構造の変更であり、表 T-054 と 1.6 には保守のしやすさを受ける `CH-` / `GL-` が無い。守るのは `CH-4`（`GL-006`、説明を読まずに操作できる）である: 色の欄は使い勝手の直しが続いている欄であり（`DFC-1333`・`DFC-2038`・`DFC-2170`・PR 91 の `CV-9`）、次の直しが入力の型ごとの入口のコードを巻き込まずに入るようにする。プロパティパネルの描き手が、入力の型ごとの入口と、色を見本で選ぶ欄という変わる理由の違う 2 つを 1 つのファイルに持っていた。分けると、色の欄の規則（表 T-017b の `CV-9`、`FR-041` の `IMPS-155`〜`IMPS-167`）が変わってもプロパティパネルのほかの欄のファイルは動かず、ほかの欄の規則（表 T-016）が変わっても色の欄のファイルは動かない。β 版の前に `DFC-4041` を閉じる。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R2**（SW 設計原則）と **NDD**（命名）と **R1b**（文の決まり）。

- 出たこと（R2 SRP の責務文）: 新しい `UF-247` の責務文は「色を見本で選ぶ欄を描く」の 1 句に、範囲の句（2 つの欄の名）と手順の句（入力を保つ間）が付く形である。手順・範囲の句を除くと 1 句が残る。`UF-106` の責務文は「欄を入力の型ごとの入口として描く」のまま残り、色を見本で選ぶ欄を `UF-247` が描くことを名指す文を 1 つ足す。
- 出たこと（R2 SRP、隠れた 2 つ目の責務）: `commitOnPress` は押しを確定として運ぶ手であり、同時に色の欄の状態（`openCustomColor`）を消していた。色の状態を消す手を引数で渡す形にし、押しを運ぶ手（`UF-107`）が色の欄を知らないようにした（0.③-2）。
- 出たこと（R2 LR-3・依存の向き）: 層の中の呼び出しを非巡回に保つ（表 T-061 の `LR-3`）。import の向きを `UF-106` → `UF-247` → `UF-107`、`UF-106` → `UF-107` の 1 方向に決めた。`UF-247` は `UF-106` を import しない。⚠️ `tools/check_layer_rules.py` の `LR-3` はコンポーネントの間の巡回を見る —— 同じコンポーネントの中のファイルの巡回は見ない。だから 4 節の EARS（`CS-3`）で縛り、Verifier が import の行を読んで確かめる。
- 出たこと（R2 DRY）: `fieldSizes()` は `UF-106` の中の関数である。`UF-247` は `fieldSizes()` を import せず、同じ 2 つの値（`S-186` と `S-191`）を生成された定数 `NOT_STORED_PROPERTY_FIELD_SIZES` から直に読む —— 値の家は生成物の 1 つのままである。属性の名の定数は写さず、`UF-107` に 1 か所だけ置く（0.③-3）。
- 出たこと（NDD・NEIM、名の衝突）: ファイルの名に `palette` を使わない。用語集で「パレット」は `Command Palette`（`U-26`、`command-palette-drawing.ts`）と `Palette Groups`（`U-34`）を指し、色のパレットの語はパレット色（表 T-294 の名）だけである。「色の欄」は `CV-9` の見出しの語で、画面の語の辞書も同じ語の区 `colorField`（`display-words.json`）を持つ。⚠️ 用語集の `taskGroupColorField`（`PR-19`）の `xIdentifier` も `colorField` だが、`PR-19` は色の欄の 1 つであり、指す物が食い違わない。0.③-4。
- 出たこと（外に出る名）: 画面の語・`GRS JSON` のキー・`Agent API`・MCP の道具名・書き出すファイル名は作らず、変えない。新しい名はファイルの名 `color-field-drawing.ts`、色の状態を消す内部の関数 1 つ（例 `forgetCustomColor`）、`commitOnPress` の引数 1 つ（0.③-2）だけで、どれも外に出ない。
- 出たこと（R1b 文の決まり）: 足す文は主語と動詞を持ち、代名詞を使わない。表 T-075 の責務の升は、ほかの行と同じく主語 `GRS` を略した体言止めの形にそろえた。否定の文（「`UF-106` を import しない」）は範囲を名指した。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **テーマ色の欄（`swatchFieldElements`）も色の欄と一緒に移した。** 指示の範囲は `CV-9` の色の欄だったが、テーマ色の欄は色の欄と同じ見本の部品 4 つを呼ぶ。残すと `UF-106` が `UF-247` の部品を import し直すか、部品を写すことになる。`S-530`・`S-531`（囲み）は `IMPS-163` の値でもあり、指示が名指した値がそもそも 2 つの欄にまたがっていた。
2. ⭐ **`commitOnPress` を `UF-107` へ移し、押しの前に呼ぶ手を引数（省略できる）で受ける形にした。** 色の欄の見本と、`UF-106` の押す入口（`FX-7`）と親のリンクの ×（`WL-16`）は、今と同じく押すたびに開いたカスタムカラーの入力を閉じる —— その手を `UF-247` が出し（`forgetCustomColor` 相当）、呼ぶ側が渡す。押しの処理の順（入力を閉じる → `change` を 1 回送る → 焦点を放す）は今と同じ 1 つの `click` の手の中に残る。⚠️ 代わりの案 —— `UF-106` に残して `UF-247` が `UF-106` を import する —— は、同じコンポーネントの中に巡回を作るので採らなかった。
3. ⭐ **`letGoOnChange` と定数 `FIELD_ROW_ATTRIBUTE`・`HOST_CHANGE`・`HOST_CLICK` も `UF-107` へ移した。** `UF-107` はパネルの `change` を聞いて確定を返す（`IF-9`、`field-editing.ts` の `keepFieldChange`）ので、押しや入力の変化を確定として運び焦点を放す手（`IF-9`・`MH-2`）は `UF-107` の責務に入る。`UF-107` は約 871 → 約 900 行で、1,000 を超えない。
4. ⭐ **ファイルの名を `color-field-drawing.ts` とした。** 兄弟の名の形（〈描く UI パーツ〉`-drawing.ts`）に倣い、`CV-9` の見出し「色の欄」を英語にした。テーマ色の欄も「〈何の〉色の欄」なので、同じ名に入る。`color-swatch-fields-drawing.ts` も考えたが、「見本」は欄の部品の名であって欄の名ではない。
5. ⭐ **移す関数の名は変えない**（`swatchFieldElements` を含む）。移しを名の変更と混ぜると、Verifier が「振る舞いが変わらない」ことを差分で読めなくなる。`swatchFieldElements` の名がテーマ色の欄を名指さないことは、別の CR で直してよい。
6. ⭐ **場面（`SCN-`）を仕様に足さない。** 振る舞いは変わらず、`CV-9`・`IMPS-155`〜`IMPS-167` の場面と試験が今のまま縛る。本 CR の Gherkin（4.2 節）は Verifier が当てる受け入れの場面で、`08-10-test.md` には入れない。

---

## 1. 対応（Implementer が `src` の移しと同じ commit で当てる文）

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | `UF-106` の責務の升に 1 文足す | 表 T-075 の `UF-106` | `docs/spec/spec-ch5-01.md`（今 627 行） |
| 2 | `UF-247` の行を `UF-106` の直後に足す | 表 T-075 の `UF-247`（新） | 同上 |
| 3 | `UF-107` の責務の升に 1 文足す | 表 T-075 の `UF-107` | 同上（今 628 行） |
| 4 | ユニットの数 224 → 225 | 表 T-074 の `SU-3` | 同上（今 284 行） |
| 5 | 色の欄を分けた理由を 1 文足す | 表 T-063 の `UT-12` | 同上（今 384 行） |
| 6 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md`（統合役が書く —— 9 節） |

### 1.1 `UF-106`（直した後の責務の升）

```
`Properties Panel` の欄を、表 T-016 の入力の型ごとの入口として描く（`U-25`・`FR-006`・`FR-072`）。<br>長い値を折り返して高さを伸ばし、出口の入口を最初の欄の行に置く。<br>色を見本で選ぶ欄（表 T-017b の `CV-9` の色の欄と、`FR-041` のテーマ色の欄）は `UF-247` が描く
```

### 1.2 `UF-247`（新しい行）

```
| UF-247 | `DomScreenSurface` | `color-field-drawing.ts` | `non-pure` | `Properties Panel` の、色を見本で選ぶ欄を描く —— 表 T-017b の `CV-9` の色の欄（表 T-294 の名の見本・テーマに戻す入口・透明の入口・カスタムカラーの入口、`S-335`〜`S-338`・`S-530`・`S-531`）と、`FR-041` のテーマ色の欄（`IMPS-155`〜`IMPS-167`、`S-368`）。<br>カスタムカラーの入口を押した欄の閲覧環境の色の入力を、その欄が描かれている間だけ保ち（`CV-9`・`CV-4`）、欄に焦点を置くときの見本を答える（`MK-13`） | — |
```

### 1.3 `UF-107`（足す 1 文。今の升の末尾に `<br>` で続ける）

```
押した入口と閲覧環境の入力の変化を、一覧から選んだのと同じ確定としてパネルへ運び、焦点を放す（`IF-9`・`MH-2`）
```

### 1.4 `SU-3`

`**224。<br>**` を `**225。<br>**` にする（当てる時に表 T-075 の行を数え直す —— 02 の 2.5）。

### 1.5 `UT-12`（足す 1 文。「欄の編集は UI パーツではなく…別のユニットにした。」の直後）

```
色を見本で選ぶ欄は、表 T-017b の `CV-9` と `FR-041` の `IMPS-155`〜`IMPS-167` が縛り、表 T-016 の入力の型が縛るほかの欄とは変更の理由が別なので、別のユニット（`UF-247`）にした。
```

---

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

```
impact.py UF-106 : 要求 0 件 / 参照 0 箇所
impact.py UF-107 : 要求 0 件 / 参照 0 箇所
impact.py CV-9   : 要求 5 件 / 参照 35 箇所（FR-006・FR-007・FR-041・FR-053・FR-322 と、表 T-206・表 T-064・表 T-016 の生成物）
  → CV-9 は読むだけで、文を 1 字も変えない。指す側の 35 箇所は変わらない
induced.py T-075 UF-106 UF-107 SU-3 T-063 : 種 5 / 5、種の間の辺 2、閉路 0
  → 閉路が無いので 1 つずつ書いてよい（1 節の 5 つは 1 回ずつ書く）
外部契約（GRS JSON・Agent API・MCP）: 変わらない
画面の語: 変わらない
公開エントリ（表 T-064）: 変わらない —— dom-screen-surface.ts が出す名は増えも減りもしない
コンポーネントと辺（components.json・表 T-061・表 T-065）: 変わらない —— 同じ DomScreenSurface の中のファイルの分けである
```

## 3. 境界と移すもの（`a4efc831` の行番号）

### 3.1 `properties-panel-drawing.ts`（`UF-106`）から `color-field-drawing.ts`（`UF-247`、新）へ

| 移すもの | 今の行 | 備考 |
| --- | --- | --- |
| 型 `ColorField`・`ColorName`・`ColorEntrance` | 453〜457 | |
| `checkerColor` | 459〜464 | `S-336`・`S-337` |
| 定数 `UNSET_COLOR_VALUE`・`TRANSPARENT_PAINT`・`CHECKER_TILE_SPAN`・`SWATCH_BORDER_PX`・`COLOR_CHOICE_ATTRIBUTE`・`PRESSED_ATTRIBUTE`・`PRESSED_VALUE`・`CHOSEN_ATTRIBUTE` | 466〜477 のうち | `FIELD_ROW_ATTRIBUTE`・`HOST_CHANGE`・`HOST_CLICK` は 3.2 へ |
| `checkerPattern`・`swatchPaint`・`choiceSwatchBorder`・`swatchBox`・`choiceSide`・`chosenOutline`・`markChosen`・`paletteNamesOf` | 479〜535 | `choiceSide` は `fieldSizes().controlMinHeight` の代わりに `NOT_STORED_PROPERTY_FIELD_SIZES['S-186']` を読む（同じ値） |
| 定数 `UNSEEN_COLOR_INPUT`・状態 `openCustomColor`・`colorFieldIdentity`・`hostColorInput`・`openHostPicker` | 537〜573 | |
| `swatchButton`・`colorChoiceElement`・`paletteOrderOf`・`transparentOf`・`colorSlotElement`・`colorGridStyle`・`glyphSwatchStyle`・`customEntryElement`・`themeEntryElement`・`transparentEntryElement`・`holdColorFocusTarget`・`colorFieldElements`・`swatchFieldElements` | 598〜793 | `colorGridStyle` は `fieldSizes().taskGroupGap` の代わりに `NOT_STORED_PROPERTY_FIELD_SIZES['S-191']` を読む（同じ値） |
| `forgetClosedCustomColor` | 809〜819 | |
| 色の状態を消す手（新しい関数 1 つ。名は Implementer が NEIM で付ける。例 `forgetCustomColor`） | — | `openCustomColor.identity = null` の 1 行を包む。今 `commitOnPress` が中で行っている |

`UF-247` が export する名: `colorFieldElements`・`swatchFieldElements`・`forgetClosedCustomColor`・色の状態を消す手。ほかは export しない。
`UF-247` のファイルの頭は兄弟と同じ 4 行（`// File:`・`// @unit      UF-247  (docs/spec/05-07-design.md, table T-075)`・`// @component DomScreenSurface, layer Framework (table T-062)`・`// @purity    non-pure`）。各関数の `// Spec:`・`// Why:`・`// Trap:` の注と `@purity` の札は、そのまま移す。

### 3.2 `properties-panel-drawing.ts`（`UF-106`）から `field-editing.ts`（`UF-107`）へ

| 移すもの | 今の行 | 備考 |
| --- | --- | --- |
| 定数 `FIELD_ROW_ATTRIBUTE`・`HOST_CHANGE`・`HOST_CLICK` | 472・473・476 | export する。`UF-106` と `UF-247` が import する |
| `letGoOnChange` | 574〜582 | export する。形を変えない |
| `commitOnPress` | 584〜597 | export する。⭐ 中の `openCustomColor.identity = null` を除き、省略できる引数（押しの前に呼ぶ手）を足す。手は `click` の手の最初に呼ぶ —— 今と同じ順（入力を閉じる → `change` を送る → 焦点を放す） |

### 3.3 `UF-106` に残るもの・直すもの

- 残る: `fieldSizes`（`colorMinHeight` を含む）、`propertyColorStyle` と `controlStyleOf`（入力の型 `color` の入口の見た目。表 T-016 の型ごとの入口なので `UF-106` の責務）、`pressElement`、担当者の欄・親のリンク・2 行の選択・読むだけの群・`fieldElement`・`fillPropertiesPanel` ほか。
- 直す: `controlElementsOf` は `colorFieldElements`・`swatchFieldElements` を `UF-247` から import して呼ぶ。`fillPropertiesPanel` は `forgetClosedCustomColor` を `UF-247` から import して呼ぶ。`pressElement` と `linkFieldElements` の ×（今 1158 行）は、`commitOnPress` に `UF-247` の色の状態を消す手を渡す。

### 3.4 import の向き

```
UF-106 properties-panel-drawing.ts ──→ UF-247 color-field-drawing.ts ──→ UF-107 field-editing.ts
          │                                                             ↑
          └─────────────────────────────────────────────────────────────┘
（3 つとも dom-screen-surface.ts の公開の語彙 —— made・PAINT・SCREEN_COLORS・NOT_STORED_PROPERTY_FIELD_SIZES —— を今までどおり import してよい）
```

## 4. 要求（EARS）と受け入れの場面（Gherkin）

### 4.1 EARS（本 CR の受け入れの条件。仕様の表には入れない —— 0.③-6）

| ID | 種類 | 文 |
| --- | --- | --- |
| CS-1 | 常時 | `GRS` は、`fillPropertiesPanel` が描くプロパティパネルの要素・属性・見た目の文字列・並びを、切り出しの前と 1 字も違わない形で描くこと。 |
| CS-2 | 事象 | 色の欄の名の見本・テーマに戻す入口・透明の入口・テーマ色の欄の見本・押す入口（`FX-7`）・親のリンクの × のどれかを押したとき、`GRS` は、開いたカスタムカラーの入力を閉じ、`change` を 1 回送り、焦点を放すことを、この順で行うこと。 |
| CS-3 | 常時 | `color-field-drawing.ts` は、`properties-panel-drawing.ts` を import しないこと。`field-editing.ts` は、`properties-panel-drawing.ts` と `color-field-drawing.ts` を import しないこと。 |
| CS-4 | 常時 | `properties-panel-drawing.ts` の手書きの行は、1533 行以下であること。⭐ 目安は約 1,200 行（3 節を移した残りの見積もり ＝ 1548 − 352 ＋ 約 6）。 |
| CS-5 | 常時 | `color-field-drawing.ts` と `field-editing.ts` の手書きの行は、どちらも 1,000 行以下であること。 |
| CS-6 | 望まない事象 | もし検査 65（`check-unit-test-or-omission.py`）の数が移しで上がる場合、`Implementer` は、表 UO が覆わない export された関数に単体試験を書くこと。基準線は上げないこと（`JDG-520`）。 |
| CS-7 | 常時 | 表 T-075 の `UF-247` の行と `src/framework/dom-screen-surface/color-field-drawing.ts` は、同じ commit で入ること（検査 18）。 |

### 4.2 Gherkin（Verifier が当てる）

```gherkin
Feature: 色を見本で選ぶ欄を別のユニットで描いても、プロパティパネルは変わらない

  Background:
    Given develop の切り出し前の造り（a4efc831 以降、本 CR の前）と、切り出し後の造りがある
    And 同じ見本の文書 sample-schedule の 1 つを開いている

  Scenario: CS-1 タスクの色の欄が同じに描かれる
    When タスクを 1 つ選んでプロパティパネルを出す
    Then 2 つの造りで、パネルの outerHTML が 1 字も違わない
    And 色の欄の 1 段目に S-338 個の名の見本とテーマに戻す入口「T」が並ぶ
    And 2 段目に残りの名の見本と、市松の透明の入口と、カスタムカラーの入口「O」が並ぶ

  Scenario: CS-1 テーマ色の欄が同じに描かれる
    When 文書設定（IC-17）を押してプロパティパネルに文書設定を出す
    Then 2 つの造りで、パネルの outerHTML が 1 字も違わない
    And テーマ色の欄に表 T-305 の行が 1 段に S-368 個ずつ並ぶ

  Scenario: CS-2 カスタムカラーの入力が名の見本を押すと閉じる
    Given タスクの色の欄でカスタムカラーの入口「O」を押し、閲覧環境の色の入力が欄の下に置かれている
    When 同じ欄の名の見本を 1 つ押す
    Then 選んだ名の色の命令が 1 回だけ出る
    And パネルを描き直した後、閲覧環境の色の入力は欄の下に無い

  Scenario: CS-2 カスタムカラーの入力が押す入口を押しても閉じる
    Given タスクの色の欄でカスタムカラーの入口「O」を押し、閲覧環境の色の入力が欄の下に置かれている
    When 同じパネルの押す入口（FX-7）を押す
    Then パネルを描き直した後、閲覧環境の色の入力は欄の下に無い

  Scenario: CS-2 欄が描かれている間はカスタムカラーの入力が残る
    Given タスクの色の欄でカスタムカラーの入口「O」を押した
    When パネルが同じ選択のまま描き直される
    Then 閲覧環境の色の入力は欄の下に残る

  Scenario: MK-13 色の欄の焦点
    When ハイライトボックスをダブルクリックする
    Then 枠の色の欄（PR-22）の、値の見本に焦点が置かれる
```

## 5. 試験と検査（Implementer が走らせ、Verifier が走らせ直す）

- 走らせて緑のままであること（どれも 1 字も変えない）: `tests/unit/cr-439-properties-panel-fields.test.ts`・`tests/unit/cr-551-*.test.ts`（色の欄に触れる 5 本）・`tests/unit/wl-16-the-parent-link-answers-a-press-as-a-jump.test.ts`・`tests/contract/cr-557-the-theme-hue-field-heads-the-settings-panel.test.ts`・`tests/contract/dfc-806-double-clicking-a-highlight-box-focuses-its-frame-color.test.ts`・`tests/contract/cr-787-*.test.ts`・`tests/contract/cr-754-*.test.ts`・`tests/contract/units.contract.test.ts`・`tests/use-case/uc-002-*.test.ts`・`tests/use-case/uc-003-*.test.ts`。一覧は `grep -rln "data-color-custom\|data-color-palette\|data-color-choice\|properties-panel-drawing" tests` で測った（2026-12-13、`a4efc831`、24 本 —— うち `tests/system/` の 12 本は統合役の e2e で走る）。
- `CS-1` の比べ方: 同じ見本の文書で、切り出しの前と後の造りの `fillPropertiesPanel` の出力（タスクの色の欄と文書設定のテーマ色の欄の 2 つ）の `outerHTML` を比べ、ハッシュを PR の本文に貼る。比べる道具は試験として commit しない（使い捨ての探り針）。
- 検査: `bash .claude/skills/spec-graph-check/check.sh`。⭐ 18（ユニットの木）・65（単体試験か省く行）・100（ファイルの大きさ）・60（関数の大きさ）を名指して要約の行を貼る。100 は `properties-panel-drawing.ts` が縮んだので「基準線を下げよ」と言う —— 下げるのは統合役（6 節）。
- `npm run typecheck`・`npx vitest run`（クラウドで走る分）。

## 6. 検査の赤と、統合役に頼む基準線

- 本 CR の PR（仕様の CR だけ）: 当てる前と後で、赤は `58` だけ（クラウドに `msedge` が無い）。本 CR は `docs/spec` にも `src` にも触れない。
- Implementer の PR（移し）: 検査 100 の基準線の行 `1548 src/framework/dom-screen-surface/properties-panel-drawing.ts` を、移した後に測った行数へ下げる（統合役が書く。`JDG-520` が下げを許す）。⭐ 1533 より下になること（`JDG-4665` の戻し）。
- ⚠️ 1,000 を超えたまま残る（約 1,200 行）。`JDG-695` は 1,000 を超えるファイルを割ると決めている。残りの割り（担当者の欄 821〜1093 行、約 270 行、`AS-` の規則が縛る）は本 CR の外であり、BOSS-Coordinator に次の仕事の候補として出す（8 節）。
- 版: `src` が変わるので、移しの PR が入ると検査 85（公開物の版が入力と一緒に動く）が `grsApp` の bump を求める。bump は統合役の仕事である。

## 7. 再現の手順

```bash
export PYTHONIOENCODING=utf-8
bash .claude/skills/spec-graph-check/check.sh          # 先に走らせる（impact.py が export を読む）
python3 .claude/skills/spec-graph-check/impact.py UF-106 UF-107 CV-9
python3 .claude/skills/spec-graph-check/induced.py T-075 UF-106 UF-107 SU-3 T-063
grep -c "" src/framework/dom-screen-surface/properties-panel-drawing.ts
grep -rhn "properties-panel-drawing'" tests | sed 's/.*import/import/' | sort | uniq -c
```

## 8. 数（予測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数。当てる前の値は develop `a4efc831`（2026-12-13）。

| 数 | 予測 | 当てる前 |
| --- | --- | --- |
| tables | 変わらない | 400 |
| rows | ＋1（`UF-247`） | 3619 |
| uids | 変わらない | 232 |
| figures | 変わらない | 30 |

⚠️ 本 CR の PR は仕様に当てないので、この PR の後も 400 / 3619 / 232 / 30 のままである。予測は移しの PR で突き合わせる。

## 9. 残すもの（本 CR の外）と、統合役に頼む台帳の行

- コード: 3 節の移しは Implementer の仕事である（1 スレッド、Opus 5.5 high —— 命名を含むので）。
- `swatchFieldElements` の名（0.③-5）と、`properties-panel-drawing.ts` を 1,000 行台より下へ割る次の CR（6 節）は、BOSS-Coordinator が次の仕事として選ぶ。
- 台帳の行の文案は PR の本文に置いた（`DFC-4041` の状態、`handoff.md` の 1 行、`changelog.md` の 1 行は移しの PR が入るとき）。
