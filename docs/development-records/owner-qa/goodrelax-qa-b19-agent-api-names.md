# BGQA19（閉じた） 第 4 回 —— 真偽の名の使い分けの指針（問 27、2026-12-05）

🔄 *2026-12-12 閉じた（JDG-4597）: 問いはどれも `rulings.md` に記録済みか、済んだ手順で要らなくなった。残る問いは無い*

> 「回答:」の後ろに答えを書いて保存し、1 行目の BGQA を切り取ってください。
> 凡例: ❓回答待 ✅回答済 🔄変化点 ★強調(ユーザー専用)

書き手: Agent API の名 2 の席。BOSS 10 代目の指示で書いた。
前提: 3 回目の答え「基本は a でよいが、使い分けの指針が欲しいな。is, has, can とそれ以外を使う場合で。再提案しろ。」（`JDG-4481`）。
残 2（❓ で検索）

***

## 決定事項

| 問い | 決まったこと | 裁定 |
|:---|:---|:---|
| 真偽の名の基準 | 例外の無い 1 本の基準にする。NDD の基準書に書き、GRS が参照する | `JDG-4480` |
| 基準の土台 | 案 a: 真偽の名は、主語の後に置くと、真のときに正しい文になる述語にする | `JDG-4481` |

***

## QA

### ❓ 問 27-3. 使い分けの指針

**1 本の基準（3 回目の a のまま）**

真偽の名は、主語（その物、またはその呼び出し）の後に置くと、真のときに正しい英文になる述語にする。

**4 つの形と、それぞれを使う場面**

| 形 | 真のとき言えること | 使う場面 | GRS の良い例 |
|:---|:---|:---|:---|
| `is`＋形容詞・過去分詞・名詞 | その物は今そうである | 物の状態・性質。起きた出来事の結果も、今の状態として言う | `isPlanBarVisible`（予定バーが見えている）、`isAccepted`（受け付けられた）、`isScheduleDataUpdated`（スケジュールデータが更新された） |
| `has`＋名詞 | その物は〜を持つ・含む | 数えられる物を持つか、中に含むか | `hasOneInput`（その行は入力を 1 つ持つ）、`hasPlanDates`（予定の日を持つ）、`hasGlyph` |
| `can`＋動詞の原形 | その物は〜できる・〜してよい | できるか（能力）、許されているか（許可） | `canUndo`（取り消せる）、`canAddChildTaskGroup`、`canOverwrite`（上書きしてよい） |
| 三人称の動詞＋目的語 | その呼び出しは〜する | 呼ぶ側が、その呼び出しの振る舞いを選ぶフラグ（その 1 回にだけ効く頼み） | `includesPassthrough`（MSPDI の持ち越しも含めて返す）、`followsScreenFiltersAndSort`（画面のフィルタと並べ替えに従う）、`returnsWholeSchema`（スキーマの全部を返す） |

**迷ったときに選ぶ順**（上から順に問い、最初に「はい」になった形を使う）

1. 真が「〜してよい」「〜できる」を言うか → `can`
2. 真が「数えられる物を持つ・含む」を言うか → `has`（「持つ物」が名詞で言えること。動詞の完了形 `has moved` は `has` を使わない —— 手順 4 へ）
3. 名が、呼ぶ側がその 1 回の呼び出しに頼む振る舞いか（答えや保存する値ではなく、引数のフラグ） → 三人称の動詞
4. それ以外（物の今の状態・性質、起きた出来事の結果） → `is`

**悪い例と直し方（GRS の今の名から）**

| 今の名 | どこが悪いか | 直した名 |
|:---|:---|:---|
| `overwrite`（書き出しの道具のフラグ） | 動詞の原形で、命令文にしか読めない。真が「上書きしてよい」を言う | `canOverwrite`（手順 1） |
| `hasUpdatedSchedule`（前の答えの欄） | `has` を完了形に使った。持つ物が無い | `isScheduleDataUpdated`（手順 4。持ち主が `JDG-3780` で改めた形と同じ） |
| `hasMoved`・`hasChoiceMoved`・`hasKeyActed`・`hasSavedOpenedFile`（コード） | 同上（完了形の `has`） | `isMoved`・`isChoiceMoved`・`isKeyActed`・`isOpenedFileSaved`（手順 4） |
| `canWriteOver`（コード） | 形は合うが、Agent API の `canOverwrite` と 1 つの物に 2 つの語（P-4） | `canOverwrite` |
| `monochrome`・`spent`・`shown`（コード） | 述語でない（形容詞・過去分詞だけ） | `isMonochrome`・`isSpent`・`isShown`（手順 4） |
| `dragInProgress`（コードの真偽） | `is` が抜けた | `isDragInProgress`（手順 4）。断りの理由の値 `dragInProgress`（文字列）は真偽ではないので、そのまま |

**範囲**（3 回目と同じ）: GRS が名を付ける真偽に当てる。外の規格が名を付けた物（MSPDI の `milestone`・`resumeValid`・`dayWorking`、ブラウザの `ctrlKey`・`checked` ほか）は写した名のまま。

**指針で今の名が替わるもの**（数え方: GRS JSON β とコマンドのスキーマの真偽のキー、Agent API の原本、src の `name: boolean` の宣言を grep で数え、席が上の順で 1 つずつ当てた）

| 所 | 替わる名 | 名 |
|:---|:---|:---|
| GRS JSON β（凍結）・コマンドのスキーマ | 0 | GRS が名付けた真偽は、どれも `is…` で、手順 4 に合う |
| Agent API の答え | 0 | `isAccepted`・`isScheduleDataUpdated`・`isEarlierWatchReplaced`・`isScrolled` |
| Agent API のフラグ | 4 | `includePassthrough` → `includesPassthrough`、`followScreenFiltersAndSort` → `followsScreenFiltersAndSort`、`returnWholeSchema` → `returnsWholeSchema`、`overwrite` → `canOverwrite` |
| コードの `has…` | 5（ほかに読み直し 2） | 16 名のうち、完了形の `has` が 5: `hasMoved`・`hasChoiceMoved`・`hasKeyActed`・`hasSavedOpenedFile`・`hasUpdatedSchedule`。`hasPersonsHideBelow`・`hasPlanEndsOnOneDay` の 2 つは名が文になっておらず、コードの席が意味を読んで直す。残る 9 名（`hasPlanDates`・`hasGlyph`・`hasManyRows` ほか）は物を持つ形で合う |
| コードの `can…` | 1 | `canWriteOver` → `canOverwrite` |
| コードの述語でない名 | 27 | 3 回目で数えた GRS の中の名（`monochrome`・`spent`・`shown`・`dragInProgress` ほか） |
| コードの `is…` | 0 | 243 名。`isFollowingHue`・`isShowing` のような進行形も「今の状態」で、手順 4 に合う |

コードの名（33、読み直しの 2 を除く）はコードの席が、Agent API の 4 つは席が道具で当てます。

| 案 | 内容 |
|:---|:---|
| **a（推奨）** | 上の指針（4 つの形、選ぶ順、例）を NDD の基準書の R2 に書き、GRS の方針 P-7 はそれを参照する |
| b | 指針を直す所がある（行を回答に書く） |

回答:a gr-sw-makerのBOSSにこの内容を伝えろ。 ただし、記載は上記の意図がAIに間違いなく伝わる程度にシンプルにすること。と伝えろ。

***

## ❓ 自由

回答:
