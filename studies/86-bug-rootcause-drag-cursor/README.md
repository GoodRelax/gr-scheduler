---
type: Study
title: ドラッグ中のカーソルが矢印に戻る不具合（タスクの移動・Ctrl のパン）の原因・対策・根本の対策
description: 持ち主の報告 2026-12-06 の 2 件を、画面に本当に出ているカーソルを読んで調べ、直接の原因・直し方・試験（Gherkin）・仕様の足りない所・入った経緯・NDD の命名の基準との照合を示す。
tags: [defect, five-whys, ndd, pointer-shape, tests]
phase: analysis
status: draft
---

# ドラッグ中のカーソルが矢印に戻る（study 86）

- 作った日: 2026-12-06。基は `develop` の `40801b11c`（出荷ビルド `dist/index.html` の md5 `095c3765…`。持ち主の手元の dist と同じ）。
- 書いたのは Debugger の席（クラウドのスレッド）。コードは直していない。直しは Implementer に回す。
- 問いは BGQA30（`docs/development-records/owner-qa/closed/goodrelax-qa-b30-drag-cursor.md`）。
- 数の測り方は 9 節。

## 1. 持ち主の報告

1. タスクをドラッグで動かすとき、動かし始めたらカーソルはグー（握った手）になるべきなのに、矢印になる。
2. 日程の背景で `Ctrl` ＋ドラッグでスクロール（パン）するとき、一瞬グーになるが、スクロールすると矢印に戻る。

⚠️ 2 は、2026-12-03 の `DFC-3854`（study 84 の不具合 2）と同じ症状である。`DFC-3854` は 12-04 に `実測済` になったが、そのとき測ったのは「捕まえた要素の CSS の値」で、画面に出ているカーソルではなかった（6 節）。

## 2. 結論

| | 報告 1（タスクの移動） | 報告 2（Ctrl のパン） |
|:---|:---|:---|
| 仕様が決めている形 | 押している間は押した時の形を保つ（`IMPS-1270`・`IMPS-1628`）。タスクの本体は てのひら（表 T-266 の `GA-9`／`GA-14` → 表 T-269 の `PK-8`）。⚠️ **グーにする決まりは仕様に無い**（4 節） | 握った手（表 T-028 の `IN-2`）。⚠️ 握った手は表 T-269 に行が無く、`IN-2` の散文だけが持つ |
| 画面に出た形（クラウドの Linux の Chromium 158、本物の入力） | **てのひら**のまま。仕様どおり。矢印は出ない | **握った手**のまま。仕様どおり。矢印は出ない |
| 画面に出た形（持ち主の Windows の Edge 158、目で見た、2026-12-06 22:36） | **てのひら（パー）**のまま。`html=grab`・`canvas=grab`・ポインターの下 `rect grab`。矢印は出ない | **握った手**のまま。`html=grabbing`・`canvas=grabbing`。矢印は出ない。持ち主: 「背景はグーで掴めていたので OK」 |
| 直接の原因 | **コードは仕様どおり、押した時のてのひらを保つ。** `pointer-shape.ts` 384〜388 行が押した時の形を押下ごとに 1 度だけ決めて保ち、416 行が本体の掴み代（`GA-9`・`GA-14` → `PK-8`）を `'grab'` にする。仕様（`IMPS-1270`・`IMPS-1628`）がそう決め、引いている間の形（グー）は仕様に無い。持ち主の期待（引き始めたらグー）と仕様が食い違っていた。BGQA30 の問 1 = a で仕様を直す | **今の出荷ビルドでは起きない**（持ち主の目と Linux の両方で握った手）。12-03 の `DFC-3854` の直しは効いている。報告の矢印は、直す前のビルドを開いていた時のものと見る（確かめられない） |
| 根本の原因 | ① **握った手とドラッグ中の形に、仕様の行と名前が無かった。** 「押している間は押した時の形を保つ」だけが書かれ、引いている間に掴んだ形へ替える決まりも `PK` の行も無い。コードは文字 `'grabbing'` を直に返し、タスクグループパネルのつまみだけが押している間グーに替わる —— 同じ画面で掴んだ形が揃わないことを、名前の無さが隠した（7 節の 7）。② 押している間の形の確かめが「作り手の渡した値」（CSS の値）に留まり、利用者の目で見た形と仕様の文を突き合わせる場が無かった。③ 名前が「出した」と言い、実際は「CSS に書いた」だけ（NEIM に反する、7 節の 1・2） | ① 12-03 の直しは「ブラウザーは捕まえた要素の形を出す」という仮説の上に立ち、画面を確かめないまま `実測済` にした。仮説は今回 Linux と Windows の両方で正しいと分かったが、確かめたのは今日である。② 試験の正解がその仮説そのもの（捕まえた要素の CSS の値）だった |

## 3. 再現 —— 画面に本当に出ているカーソルを読んだ

⭐ study 84 は「画面のカーソルそのものは Playwright から読めない」と書いた。**クラウドでは読める。** 仮想の画面（Xvfb）に本物の窓の Chromium を開き、X のマウス入力（XTest）で押して動かし、X が今出しているカーソルの絵（XFixes の `XFixesGetCursorImage`）を読む。先に、`cursor: default / grab / grabbing / pointer / move / copy` の箱の上でそれぞれの絵を読み、絵のハッシュと名前を対応させた（9 節）。

### 3.1 ブラウザーの決まり（GRS を使わない最小のページ）

`<html>` が押下でポインターを捕まえ、`<html>` の `cursor` を `grabbing` にする。子の箱は `cursor: pointer`。

| 時点 | 画面のカーソル |
|:---|:---|
| 何も無い箱の上 | 矢印 |
| 押す（`<html>` が捕まえる） | 握った手 |
| `cursor: pointer` の子の上へ動かす（押したまま） | **握った手**（捕まえた要素の形が勝つ） |
| 1 秒止める | 握った手 |
| 離す | 指 |

⭐ Linux の Chromium は「捕まえている間は捕まえた要素のカーソルを出す」。12-03 の直しの仮説は、ここでは正しい。

### 3.2 GRS の出荷ビルド（起動時の見本の文書）

| 操作 | 押す前 | 押した | 動かす（10〜120 px、途中で別の行へ） | 押したまま 1.5 秒止める | 離した |
|:---|:---|:---|:---|:---|:---|
| タスクの本体を引く | てのひら | てのひら | てのひら | てのひら | てのひら |
| 背景を `Ctrl` で引く | 矢印 | 握った手 | 握った手（日程が動く） | 握った手 | 矢印 |

⭐ このとき `<html>` と `Schedule Canvas` の `cursor` は、押している間ずっと `grab`（タスク）か `grabbing`（パン）で、ポインターの下の SVG の要素も同じ形を継いでいた。

⭐ **Linux の Chromium では、2 件とも仕様どおりの形が出る。** 持ち主の Windows の Edge でも同じだった（5 節）。報告 1 は「仕様どおりのてのひら」が持ち主の期待と違うこと、報告 2 は今のビルドでは起きないことが分かった。

## 4. 仕様にカーソルの決まりはあるか

| 決まり | 所 | 中身 |
|:---|:---|:---|
| `IN-2` | `spec-ch4-17.md` 表 T-028 | 何にも当たらない所は範囲選択の合図、`Ctrl` 併用と中ボタンのパン中は**握った手**、`PTD-7` のコピー中は `PK-16`、構えは `crosshair`、掴み代の上は 表 T-269 |
| `IMPS-1258`・`IMPS-1270` | 同 表 | 押している間は形を選び直さない。握った手も押した時点の形に保つ |
| `IMPS-1628`・`IMPS-1629` | `spec-ch4-09.md` 表 T-441 | 押している間、掴んだ時の形を保つ。どの掴み代でどの形かは 表 T-266、形そのものは 表 T-269 |
| 表 T-269 | 同 | `PK-1`〜`PK-18`。**握った手の行は無い**。てのひらは `PK-8` |

足りない所:

1. **握った手に行 ID が無い。** コードは `'grabbing'` を文字のまま返す（`pointer-shape.ts` 407 行）。ほかの形は `pointerImageOf(row)` を通る。
2. **タスクの本体を引いている間はてのひらのまま**、が今の仕様である。持ち主の言う「動かし始めたらグー」は仕様に無い。タスクグループパネルの行のつまみは、押している間 `grabbing` に替わる（`task-group-panel-drawing.ts` 327 行）ので、同じ画面の中で掴んだ時の形が揃っていない。
3. 仕様は「保つ」と言うが、**「ポインターが何の上にあっても、画面に出る形がそれである」とは言っていない。** 何の上でも、捕まえていてもいなくても同じ形が出ることを、要求として書いていない。

書くべき形（Designer に回す。BGQA30 の問 1 は a に決まった（2026-12-06）: 引き始めたらグー、押しただけはてのひら）:

- 表 T-269 に `PK-19` 握った手（閲覧環境の `grabbing`、環境のまま）を足し、`IN-2` の「握った手」を `PK-19` で名指す。
- `IMPS-1628` の次に足す（EARS）: 「掴み代の形が `PK-8` の所から、`S-208` を超えて引いたとき、`GRS` は、離すまでポインターの形を `PK-19` にすること。」
- `IMPS-1270` の次に足す（EARS）: 「人がポインターを押している間、`GRS` は、ポインターが `Schedule Canvas` の外やパネル・ウィンドウの上へ出ても、保っている形を画面に出すこと。」

## 5. 直接の原因（Windows で確かめた）

⭐ **結果（2026-12-06 22:36、持ち主が目で見た）:** ① ブラウザーだけのページで、押す前は矢印、押して青の箱（`cursor: pointer`）へ動かしてもグー、離すと指。Windows の Edge も捕まえた要素の形を出す（3.1 と同じ）。② 今の GRS に読み取りを足したページで、タスクを引くと `html=grab`・`canvas=grab`・下の要素 `rect grab`、形はてのひら。Ctrl のパンは `html=grabbing`・`canvas=grabbing`・下の要素 `rect grabbing`、形はグー。`dpr=2.625`。③ C1 の CSS を足したページも②と同じ（違いが分からない）。⇒ 道 A も道 B も起きていない。**C1・C2 は今の不具合の直しには要らない。** 直すのは報告 1 の形（C3 と仕様、BGQA30 の問 1 = a）だけである。C1 は、ポインターが何の上へ出ても同じ形を出す備えとして、R1 の試験と一緒に入れるかを Implementer の席で決めてよい。

経過: Linux の Chromium では再現しないので、持ち主の PC で同じ測り方をする道具を作った（[`cursor-probe.mjs`](cursor-probe.mjs)。Windows の `GetCursorInfo` で今出ているカーソルの持ち手を読み、`mouse_event` で本物のマウスを動かす。Linux では [`x11-cursor-shim.py`](x11-cursor-shim.py) を `powershell.exe` の名で `PATH` に置くと、同じ道具が XTest と XFixes で動く。3 節の数はこの道具でも取り直した。`--force-device-scale-factor=2.625`（持ち主の Edge の `devicePixelRatio`）でも Linux では正しい形が出た）。

⚠️ 2026-12-06 に持ち主の PC で 1 回走らせたが、無効だった。Remote Control から注入したマウスの動きがページに届かず（`pointermove` が 0）、`GetCursorInfo` の持ち手も 0（カーソルが隠れていた）だった。そこで、持ち主が目で見る 3 枚を用意した（`b30-1-bare.html` はブラウザーだけの確かめ、`b30-2-readout.html` は今の GRS に左下の読み取りを足したもの、`b30-3-trial-rule.html` は C1 の CSS を 1 行足したもの）。2 で矢印のときの `html=` が `grab`・`grabbing` なら道 B（直しは C1）、空か `default` なら道 A（直しは C2）、と読むつもりだった。測ったもの:

1. 3.1 の最小のページ —— Windows の Edge が捕まえた要素の形を出すか。
2. 3.2 の 2 つの操作 —— 矢印になる時点と、そのときの `<html>`・`Schedule Canvas`・ポインターの下の要素の `cursor`。
3. 2 を、試しの規則（`<html>` が形を持つ間、すべての要素がそれを継ぐ CSS を 1 行）を入れて、もう 1 度。

コードの上で、矢印が出うる道は 2 つしかない。

| 道 | 行 | 起きる条件 |
|:---|:---|:---|
| A. 形が書かれず空になる | `pointer-shape.ts` 409・410・422・423 行（`null` や `'default'` を返す）、`single-html-shell.ts` 494〜500 行（空なら `cursor` を消す） | 押している間に `readPressed()` が `null` を返したとき。そのとき `pointerShapeAt` は、今のポインターの位置で形を選び直し、背景なら `'default'`（矢印）を返す |
| B. ブラウザーが捕まえた要素の形を使わない | `dom-input-source.ts` 189・234 行（`<html>` が捕まえる）、`single-html-shell.ts` 499 行（`<html>` に書く） | 捕まえている間でも、ブラウザーがポインターの下の要素で形を決めるとき。Chromium は、要素の `cursor` が変わった 20 ms 後に、捕まえを無視してポインターの下を当たり判定し直す（Blink `event_handler.cc` の `UpdateCursor`）。ポインターの下の要素が自分の形（例: `cursor: default`・`pointer`）を持てば、それが出る |

直し方の候補（結果: 要るのは C3 だけ。C1 は備え、C2 は名前の直し R3 と一緒に行えばよい）:

| # | 直すもの | どこを | どう |
|:---|:---|:---|:---|
| C1 | 道 B を断つ | `src/framework/dom-screen-surface/dom-screen-surface.ts` 632 行の `POINTER_SHAPE_CSS`、`single-html-shell.ts` 491〜501 行の `pointerShapeWriter` | 押している間は `<html>` に印（属性）を立て、`html[印], html[印] *{cursor:inherit !important}` の規則で、**画面のどの要素も保っている形を継ぐ**ようにする。ブラウザーが捕まえた要素で決めても、ポインターの下の要素で決めても、同じ形になる |
| C2 | 道 A を断つ | `pointer-shape.ts` 372〜389 行の `pointerShapeAt`、398〜425 行の `pointerShapeUnder` | 押している間の形を、押した時に 1 度だけ決めて、押下の記録（`PointerPress`）に持たせる。押している間は位置で選び直す道を通らない。`pointerShapeUnder` が中で `readPressed()` を読み直すのをやめ、押下を引数で受ける |
| C3 | 握った手を行で持つ（BGQA30 の問 1 = a） | `pointer-shape.ts` 15〜33・261〜272・407 行 | 4 節の `PK-19` を足し、`'grabbing'` の文字を `pointerImageOf('PK-19')` に替える。`PK-8` の掴み代から `S-208` を超えて引いた後は `PK-19` を返す（押しただけの間は `PK-8`） |

### 5.1 足すべき試験（Gherkin）

⭐ 「画面のカーソル」は、Linux では XFixes が読む絵、Windows では `GetCursorInfo` の持ち手で読む。CSS の値は読まない（8 節 R1）。

```gherkin
Feature: 押している間のポインターの形（IN-2, IMPS-1270, IMPS-1628, PK-19）

  Background:
    Given 出荷ビルドの GRS を本物の窓で開き、本物のマウス入力で操作する
    And 画面のカーソルを、ブラウザーの外（XFixes か GetCursorInfo）から読む

  Scenario: Ctrl のパンの間、日程が動いても握った手のまま
    Given ポインターが日程の何も無い所にある
    When Ctrl を押したまま左ボタンを押す
    Then 画面のカーソルは握った手（PK-19）である
    When 押したまま 10 px ずつ 12 回動かし、途中で別のタスクグループの行に入る
    Then どの時点でも画面のカーソルは握った手である
    When 押したまま 1.5 秒止める
    Then 画面のカーソルは握った手のままである
    When 離す
    Then 画面のカーソルはポインターの下の形（範囲選択の合図）に戻る

  Scenario: タスクの本体を引き始めたら握った手、離すまで保つ（BGQA30 の問 1 = a）
    Given ポインターがタスクの本体（GA-9）の上にあり、画面のカーソルはてのひら（PK-8）である
    When 左ボタンを押す
    Then 画面のカーソルはてのひらのままである
    When S-208 を超えて動かす
    Then 画面のカーソルは握った手（PK-19）である
    When 押したまま別のタスクグループの行まで動かし、1.5 秒止める
    Then 画面のカーソルは握った手のままである
    When 離す
    Then 画面のカーソルはポインターの下の掴み代の形に戻る

  Scenario: 押したままパネルやウィンドウの上へ出ても、保っている形を出す
    Given 左ボタンで背景を Ctrl で押して、日程をパンしている
    When 押したままタスクグループパネルの上へ動かす
    Then 画面のカーソルは握った手のままである
    When 押したまま浮いているパレットの上へ動かす
    Then 画面のカーソルは握った手のままである

  Scenario: 端を引いている間は押した時の画像の形を保つ（回帰）
    Given ポインターが予定の終了の掴み代（GA-2）の上にあり、画面のカーソルは箱の矢印（PK-1）である
    When 押して、右へ 40 px、下へ 0・20・45・70 px 動かす
    Then どの時点でも画面のカーソルは押した時の箱の矢印である
```

## 6. 入った commit と経緯

| 日 | commit | 何が起きたか |
|:---|:---|:---|
| 2026-08-20 | `4715c3165` | 捕まえる先を `<html>` にした（SVG の木は毎回描き直され、捕まえが外れるため） |
| 2026-08-25 | `1d37a8ed4` | 形を `Schedule Canvas` の要素に書くようにした。`<html>` には書かない |
| 2026-12-03 | `669667e91` | 持ち主の報告で `DFC-3854`。`<html>` にも形を書いた。試験 2 件は「捕まえた要素の計算済みの `cursor`」を読む。study 84 の 10 節に「画面のカーソルは Playwright から読めないので、持ち主の目で確かめる」と書いた |
| 2026-12-04 | （出荷ビルド `1563094dc`） | `DFC-3854` を `実測済` にした。証拠は Playwright の `press-a3-cursors.test.ts` の「capture holder HTML; shape after 3 moves: grabbing」。**画面のカーソルではない** |
| 2026-12-04〜06 | `01efc9a5`・`2a8f4edc`・`5bc7f00e` ほか | 入力と画面の状態を状態機械へ移す大きな組み替え（DFC-3742）。押している間の形の道（`readPressed`）にも触れた |
| 2026-12-06 | — | 持ち主が同じ症状を報告（本書） |

⭐ `DFC-3854` は、仮説（捕まえた要素の形が出る）を試験の正解にした。仮説は Linux の Chromium では正しいが、持ち主の画面では矢印が出ている。**「持ち主の目で確かめる」と書いた確認が、行の状態に入らないまま `実測済` になった。**

## 7. NDD の基準（規則 07）に照らして —— 守っていたか

結論: **守っていなかった所がある。** 依存の向きや型は守れている。外れていたのは NEIM（名は体を表す）と、「1 つの物に 1 つの名」と、「名前を最初に決める」（仕様の行）である。とくに 1 は、2 回続けて同じ症状を生んだ考え違い（書けば出る）を名前が隠した。

| # | 名前 | どこ | 名前が言うこと | 実際 | 外れた観点 |
|:---|:---|:---|:---|:---|:---|
| 1 | `showPointerShape`・型 `ShowPointerShape`・`showPointerShapeOver` | `single-html-shell.ts` 494 行、`frame-loop.ts`、`dom-screen-surface.ts` 635 行 | 形を**出す**（画面に見せる） | 3 つの要素の CSS の `cursor` に**書く**だけ。画面に出るかはブラウザーの当たり判定と捕まえで決まる。`showPointerShapeOver` は書いた値を返しもする（命令と問い合わせが混ざる） | NEIM。R2 の命名の品詞（コマンドは動詞＋目的語。動詞が中身と違う） |
| 2 | `pointerShapeShown`・属性 `data-pointer-shape-shown` | `single-html-shell.ts` 492 行、`dom-screen-surface.ts` 630 行 | 出ている形 | 最後に**書いた**値。画面に出ている形と食い違っても気づけない（同じ値なら書き直さない） | NEIM |
| 3 | `pointerShapeAt(frame, x, y, on, hit)` | `pointer-shape.ts` 372 行 | 点 (x, y) の形 | 押している間は x, y を**読まず**、押した点の形を返す | NEIM（引数が意味を持たない時がある） |
| 4 | `pointerShapeUnder(hands, frame, point, on, hit)` | `pointer-shape.ts` 398 行 | ポインターの下の形 | 押した点でも呼ばれ、中で `readPressed()` を読み直して `PTD-1` を決める。入力の一部を引数でなく中で読む | NEIM、R7 の外部読取の引き上げ |
| 5 | 押下を指す名が 4 つ: `pressed`・`heldPress`・`readPressed()`・`pointerPress.pressed()` | `input-reception.ts` 513 行、`pointer-shape.ts` 379・405 行ほか | — | 同じ「押している押下」を 4 つの名で呼ぶ。読む人は同じ物か確かめなければならない | NEIM の細目「同じ対象を 1 つの名前で」 |
| 6 | `pointerRowOf(hit, isArmed)` | `pointer-shape.ts` 340 行 | 構えている（何でも）なら形を当てない | 呼び手は依存線を構えているときだけ真を渡す（415 行の `isArmedDependency`）。親タスクの構えでは偽 | NEIM（名が中身より広い） |
| 7 | 握った手 | 表 T-269・コード 407 行 | — | 仕様に行 ID も用語も無く、コードは文字 `'grabbing'` を直に返す。ほかの形はみな `PK-n` を通る | NDD の「名前を最初に決める」。用語集に「ポインターの形」も無い |

⭐ 1 と 2 が根に近い。名前が「出す」「出ている」と言うので、書いた値を確かめれば出たことになる、と作り手も試験も読んだ。12-03 の試験も「捕まえた要素の書いた値」を正解にした。名前が「書く」（`writePointerShape`・`pointerShapeWritten`）なら、「書いた値と出た形は別」という問いが名前から立つ。

## 8. 根本の対策

### 8.1 このプロジェクトの側

| # | 何をするか | どこ | 効く相手 |
|:---|:---|:---|:---|
| R1 | 画面に出ているカーソルを読む試験を持つ（BGQA30 の問 2 は a に決まった: クラウドの CI で PR ごとに Linux の画面を読み、Windows は版の前に 1 回）。クラウド（Linux）は Xvfb ＋ XTest ＋ XFixes で読める（本書 3 節で動いた）。手元（Windows）は `GetCursorInfo`。「捕まえた要素の CSS の値」を読む `shownCursorAt` は、名前を `capturedCursorStyleAt` に改め、「出ている形」の証拠に使わない | `tests/system/`、`tests/system/live-app.ts` 132 行 | 仮説を正解にした試験（6 節） |
| R2 | 台帳の `実測済` は、利用者が見る物を測ったときだけにする。代わりの物（CSS の値）を測ったときは `実測待ち` に留め、何を測っていないかを書く | 規則 05 の 7 節（台帳の状態） | `DFC-3854` の誤った `実測済` |
| R3 | 7 節の名前を改める（1・2・3・4・5・6）。中の名前なので外に出る名前の裁定は要らないが、命名の仕事なので Opus high が作り、Opus high が確かめる | `pointer-shape.ts`・`single-html-shell.ts`・`dom-screen-surface.ts`・`input-reception.ts`・`frame-loop.ts`（src で 50 か所ほど、9 節） | 名前が考え違いを隠した |
| R4 | 4 節の仕様の行を足す（`PK-19`、引いている間の形、何の上でも同じ形が出る） | `spec-ch4-09.md` 表 T-269・T-441、`spec-ch4-17.md` 表 T-028 | 名の無い形、決まりの無い振る舞い |
| R5 | 「ブラウザーの決まりに頼る所」（捕まえ・焦点・当たり判定）は、決まりを Linux と Windows の両方の画面で確かめるまで、仮説として注に書く（`Trap:` でなく `Assumes:` のように別の印にする案） | 規則 03 の注の書き方 | 確かめていない仮説が事実の顔をする |

### 8.2 NDD の基準の側（規則 07 に足す案）

| # | 場所 | 足す文 |
|:---|:---|:---|
| N8 | 「NEIM」の細目 | 「`show`・`display`・`render` のように**利用者が見ること**を言う動詞を、値を書くだけの関数に付けていないか。見えるかどうかを宿主（ブラウザー・OS）が決めるなら、関数の名は `write`・`set` にし、見えたことは別に確かめる」 |
| N9 | R6 の「モック・スタブが過剰に…」の次（study 84 の N4 を強める） | 「試験の正解が、作り手の仮説（例: ブラウザーは捕まえた要素の形を出す）そのものになっていないか。利用者が見る結果を、宿主が出した物で確かめたか」 |

## 9. 測り方

| 数・結果 | 測り方 |
|:---|:---|
| 画面のカーソル（Linux） | `xvfb-run -s "-screen 0 1600x1000x24"` の下で Playwright の Chromium 158（`--ozone-platform=x11`、本物の窓）を開き、`libXtst` の `XTestFakeMotionEvent`・`XTestFakeButtonEvent`・`XTestFakeKeyEvent` で押して動かし、`libXfixes` の `XFixesGetCursorImage` の絵の md5 を読んだ。名前との対応は `cursor:` の箱 9 つの上で先に読んだ（default `883b4b3b`、grab `a82703e7`、grabbing `0e62adca`、pointer `9fe58561` ほか） |
| `<html>`・`Schedule Canvas` の `cursor` | 各時点で `document.documentElement.style.cursor` と `[data-role="Schedule Canvas"]` の `style.cursor` を読んだ |
| dist が持ち主と同じ | `md5sum dist/index.html` を両方で取った（`095c37655faf4b30cbddbb0a9f6a39ac`） |
| 入った commit | 持ち主の手元の全履歴で `git show 4715c3165`・`git show 1d37a8ed4`（`scheduleCanvas.style.cursor = spelling` が足された）。クラウドの clone は 2026-10-18 より前を持たない |
| Chromium の `UpdateCursor` | `chromium/chromium` の `third_party/blink/renderer/core/input/event_handler.cc`（main）の `UpdateCursor`・`GetMouseEventTarget`、`layout_object.cc` の `ScheduleCursorUpdate` を読んだ |
| 名前の数 | `grep -rF -- <name> src \| wc -l`。`showPointerShape` 11、`ShowPointerShape` 7、`pointerShapeShown` 3、`showPointerShapeOver` 3、`pointerShapeAt` 6、`pointerShapeUnder` 3、`readPressed` 6、`pointerPress.pressed()` 11 |
