# CR-899 —— 点の下は縦の順に並べた `Task` から探し、ホイールのズームは翻訳を 1 度にして表示位置をフレームの割り付けから求め、暦の索引は 1 回の計算で 1 度だけ作る

> 状態: ⭐ **仕様を当てた（コードはまだ）**。 —— 2026-12-15、Projects の Designer のスレッド「ズームの残りの直しに要る仕様を書く」（枝 `claude/project-thread-mh53c6`、develop `100fe737` から切った。`d94265b07` を含む）。
> 当てる方針: オーナーの裁定 `JDG-4686`（BGQA70 の a —— 仕様が既に決めたのに実装が守っていない所だけを直して β を出す。新しいキャッシュは 0）と、同じ時のオーナーの言葉「無理しない方針でやれ。」。
> 材料: PR 121 の Implementer がまとめた案（プロジェクトの共有フォルダの `zoom-pg8-profile/spec-needs.md`）と測り（同じフォルダの `README.md`）。
> 新しい ID（2026-12-15 に develop `100fe737` と、リモートの枝 `claude/*` のすべてで `git grep` して測った）: 行 `IMPS-2078`〜`IMPS-2081`（`IMPS-` は `IMPS-2077` まで）・ユニット `UF-255`（`UF-254` まで）・場面 `SCN-128`・`SCN-129`（`SCN-127` まで）。CR の番号は、develop と開いている PR と枝が `CR-898` まで使うので `CR-899`。表・要求・接頭辞は作らない。⛔ 当てる直前に測り直すこと（規則 02 の 2.5）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖

| 裁定 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-4686` | ⭐ a —— 種類 (a) だけを直して β を出す。当たり判定の索引を入力ごとに全タスクで作り直さない（`IMPS-2052`）、ホイール 1 刻みの翻訳と割り付けを 1 フレームに 1 度にする（`IMPS-2057`）、描いた直後にヘッダーの高さを読まない（`IMPS-2055`）、暦の索引と日付の読みを 1 回の計算で 1 度にする。新しいキャッシュは 0 | 4 つの直しのうち、仕様の手当てが先に要る所を書く。`IMPS-2055` は 6 節の問いに回した |
| `JDG-2071`・`JDG-2127` | 仕様書が正。実装済みの項目を仕様に合わせて変えるときはオーナーが裁定する | `IMPS-2055` のヘッダーの高さ（6 節）がこれに当たる。本 CR は決めない |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-003`（ぬるサク）。`NFR-002`・`NFR-003` の表 T-743 に、ズーム（`MK-2`）と掴んで動かす（`PG-8`）の主スレッドを詰まらせている (a) の仕事を外す行を足す。

### ② レビュー観点のどの条項を当て、何が出たか

規則 07 の **R1b**（EARS・文の決まり・重複・食い違い）、**R2 の「キャッシュ方針」**（`R2.20`）、**R2 の部品の責務**（表 T-276 の `UD-1`、1 つの問いに 1 つの持ち主）、**R6**（Gherkin）。

- 出たこと（キャッシュ方針）: 新しいキャッシュは足していない。`IMPS-2078` の縦の順の並びは `ScheduleGeometry` の一部で、`CA-1` が `ScheduleGeometry` と一緒に持ち越す（`IMPS-2076` の端の並びと同じ形）。`IMPS-2080` で次のフレームへ渡す留める点は、入力が次のフレームに負うもの（表 T-075 の `UF-240` の「次のフレームに負うもの」）であり、1 フレームで消える。`IMPS-2081` の暦の索引は 1 回の計算の中で作って捨てる覚えで、`IMPS-2071` と同じく 4 点を行に書き、表 T-071 の後の 1 文から指した。
- 出たこと（部品の責務）: 掴み代の幾何（表 T-266）と応える順（表 T-267・表 T-268・表 T-023d）は、変わる理由が別なので、`ItemHitArea` の中で `task-grab-regions.ts`（`UF-255`）と `item-hit-area.ts`（`UF-7`）に分けた（表 T-063 の `UT-16`）。表示位置を留める規則（`IMPS-1589`・`IMPS-1484`）は今までどおり `InputCommandTranslator` の `zoom-and-fit.ts`（`UF-92`）が持ち、`SingleHtmlShell` は呼ぶだけにした（`PI-18` の `zoomHeldPlaceWrites`）。暦の数え方は `Schedule` が持ち、割り付けは数え手を受け取るだけにした（`PI-1` の `workingDayWalkerOf`）。
- 出たこと（食い違いの芽）: 表 T-064 の `PI-7` の `pointerWalkOf` の注は「タスクの形・掴みの領域・依存線の領域・期限の箱を 1 度に組む」と書いていた。`IMPS-2078` と食い違うので、`Task` の形と掴みの領域は点ごとに近くの `Task` だけについて作ると直した（PR 121 のコードは既にこの形）。
- 出たこと（EARS と文の決まり）: 新しい 4 行は、どれも主語 `GRS` と動詞を持つ。代名詞を使わず、指す物の名（`Task`・`DocumentLayout`・ズームの中心）を書いた。
- 出たこと（仕様がコードに権威を預けない、検査 81）: 行の文には src の関数の名を書かず、表 T-064 の公開の名と仕様の行 ID で指した。
- 出たこと（外に出る名）: 画面の語・`GRS JSON`・`Agent API`・MCP の名は作らず、変えない。新しい名 4 つ（`isWheelBrowserDefaultStopped`・`zoomHeldPlaceWrites`・`workingDayWalkerOf`・`WorkingDayWalker`）と新しいファイル名（`task-grab-regions.ts`）は、どれも `src/` の中の名で、製品の外へ出ない。⇒ オーナーの裁定は要らない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **`IMPS-2057` の直し方に案 A を選んだ**（`IMPS-2080`）。刻みは倍率と深さだけを書き、表示位置は次のフレームの先頭で、新しい倍率で作った `DocumentLayout` から求めて書く。`DocumentLayout` は表示位置を読まない（`IMPS-2051`）ので、表示位置を書く前に作れる。⇒ 1 フレームに 1 刻みしか届かない今の測りの場面でも、刻みごとの割り付けが消える。案 B（刻みを貯めて 1 度に翻訳する）は、1 フレームに 2 刻み以上届いたときしか効かず、翻訳とフレームで割り付けが 2 度残る。
2. ⭐ **案 A をホイールのズーム（`MK-2`〜`MK-4`）に限った。** ボタン・ショートカット・`Agent API` のズームは、命令を当てるときに表示位置まで書く今のまま。`Agent API` の呼び手は書いた直後に表示位置を読むからである。
3. ⭐ **1 フレームに 2 刻み以上届いたとき、留める点は最後の刻みの中心で読む**と決めた。留める日付とタスクグループは、閲覧者が見ている絵（画面に描いてある絵）から読む。中心が同じなら、1 つずつ当てたときと同じ所に留まる。
4. ⭐ **`IMPS-2052` の文を広げず、点の下の探し方を新しい行 `IMPS-2078` に置いた。** `IMPS-2052` の括弧の中の判定の並びは、描く範囲・依存線・帯・札・目盛で、ポインターの当たりを含まない。`IMPS-2076` が依存線の端について同じ形の行を持つので、`Task` について同じ形の行を足した。
5. ⭐ **表 T-071 の `CA-1` の文は変えなかった。** 縦の順の並びは `ScheduleGeometry` の一部なので、`CA-1` の「`ScheduleGeometry`」に含まれる。PR 122（CR-898）が `CA-1` の行を書き換えているので、同じ行に触らないことで食い違いを避けた。
6. ⭐ **縦の順に並べる物を、掴み代が立つ形（予定・実績・実績ダミー・進捗ステータスマーク・再開マーク）に限った。** 期限マークと基準の輪郭の説明（ヒント）を探す歩き方は本 CR の外で、今のまま残る（測っていない）。
7. ⭐ **`workingDayWalkerOf` を新しい名にし、同じ成分の中だけで使う `workingCalendarReaderOf` を公開しなかった。** `workingCalendarReaderOf` は遅延診断の覚え（日付の文字を読んだ答えの覚え）を持ち、`IMPS-2071` の 4 点に縛られている。割り付けに持ち込むと、覚えの持ち主が 2 つの要求に分かれる。新しい数え手は暦の索引だけを持ち、答えを覚えない（`workingTimeCounterOf` と同じ形）。
8. ⭐ **`isWheelBrowserDefaultStopped` の名は、`commandFromInput` の答えの欄 `isBrowserDefaultStopped` に `Wheel` を足した形にした。** 同じ真偽を答えることが名から読める。

---

## 1. 対応

| # | 直すこと（`spec-needs.md` の節） | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | `item-hit-area.ts` を分ける（1） | 表 T-075 の `UF-255`（新）・`UF-7`、表 T-063 の `UT-16`、表 T-074 の `SU-3`（232 → 233） | `docs/spec/spec-ch5-01.md` |
| 2 | 点の下の `Task` を縦の順で探す（2） | 表 T-743 の `IMPS-2078`（新）、表 T-064 の `PI-6` の `ScheduleGeometry`・`PI-7` の `pointerWalkOf` と `PointerAnswers` の後の注 | `docs/spec/spec-ch4-17.md`・`docs/spec/_source/published-entries.json` |
| 3 | ホイールの既定動作を翻訳せずに決める（3） | 表 T-743 の `IMPS-2079`（新）、表 T-064 の `PI-18` の `isWheelBrowserDefaultStopped`（新）、表 T-075 の `UF-91` | 同上・`docs/spec/spec-ch5-01.md` |
| 4 | ホイールのズームで留める表示位置をフレームで決める（4、案 A） | 表 T-743 の `IMPS-2080`（新）、表 T-064 の `PI-18` の `zoomHeldPlaceWrites`（新）、表 T-075 の `UF-92` | 同上 |
| 5 | ヘッダーの高さを描いた直後に読まない（5） | —— 仕様は直さない。6 節の問いに回した | —— |
| 6 | 暦の索引を 1 回の計算で 1 度だけ作る（6） | 表 T-743 の `IMPS-2081`（新）、表 T-064 の `PI-1` の `workingDayWalkerOf`・`WorkingDayWalker`（新）、表 T-071 の後の 1 文 | `docs/spec/spec-ch4-17.md`・`docs/spec/_source/published-entries.json`・`docs/spec/spec-ch5-02.md` |
| 7 | 場面 | `SCN-128`（`IMPS-2079`・`IMPS-2080`）・`SCN-129`（`IMPS-2078`） | `docs/spec/08-10-test.md` |

刷り物（`npm run gen:entries`・`gen:prefixes`・`gen:relations`・`gen:index`）: `_assets/tbl-published-entries.md`・`_assets/tbl-row-id-prefixes.md`・`_source/source-relations.json`・`docs/review/public-entry-index.md`。

---

## 2. 影響（spec-graph-check）

- 直す前: `python3 .claude/skills/spec-graph-check/induced.py UF-7 UT-16 UF-91 IMPS-2052 IMPS-2057 IMPS-2076 IMPS-2074 PI-18 PI-1 PI-6 PI-7 IMPS-1589 IMPS-1484 UN-8 CA-1 MK-10 OP-10 SCN-118` —— 仕様の物 11、物の間の辺 5、**閉路 0**（1 つずつ書いてよい）。
- 直す前: `python3 .claude/skills/spec-graph-check/impact.py T-743 T-075 PI-18 PI-1 PI-6 PI-7` —— `PI-18` を指す所 4、`PI-1` 8、`PI-6` 6、`PI-7` 3。どれも名を指すだけで、本 CR が足した名と注で答えが変わる所は無かった。
- 直す前と後の `bash .claude/skills/spec-graph-check/check.sh` の要約は PR の本文に貼る。

---

## 3. 実装の席へ渡すこと

1. ⚠️ **検査 26b（公開の名）は、本 CR の後、コードが名を書くまで赤になる。** `PI-18` の `isWheelBrowserDefaultStopped`・`zoomHeldPlaceWrites`、`PI-1` の `workingDayWalkerOf`・`WorkingDayWalker` の 4 つ。先例: PR 117（表 T-064 の `PI-5`）。
2. ⚠️ **検査 18（ユニットの木）は、`src/entity/layout-engine/item-hit-area/task-grab-regions.ts` ができるまで赤になる。** 本 CR は `src/` に触らない。
3. **検査 100（1,000 行の上限）**: `input-command-translator.ts`（基準 1461 行）に再公開を足すときは、既にある `export { … } from './zoom-and-fit'` の行に `zoomHeldPlaceWrites` を足せば行は増えない。`isWheelBrowserDefaultStopped` は `wheel-input.ts` からの再公開が 1 行要るので、入口のどこかの 1 行を減らすか、`spec-needs.md` の 3 節のとおり入口の分け方を Designer に戻す。
4. `item-hit-area.ts` から `task-grab-regions.ts` へ移す物は、`spec-needs.md` の 1 節のとおり（`shapeOf`・`TaskShape`・`planRegionsOf`〜`bodyRegionOf`・`regionsOfTask`・近さの判定）。型（`Region` ほか）をどちらに置くかは Implementer が決めてよい。兄弟が公開エントリから図形の算を読む形（`pulled-label-hit.ts` と同じ）でよい。
5. `IMPS-2080` の留める点を次のフレームへ運ぶ所は、`commandFromInput` の答えの欄（`verticalZoomEndShown` と同じ運び方）と、フレームの先頭（`frame-run.ts`、`UF-240`）を想定した。`UF-240` の行は PR 122 が書き換えているので、本 CR では触らない。
6. 試験: `SCN-128`・`SCN-129`。数える試験（割り付けの回数、点ごとに読む `Task` の数）と、全部を歩く答えとの突き合わせ（乱数の種から作る点の群）を勧める。

---

## 4. 他の PR との重なり

- PR 122（CR-898）: `spec-ch4-17.md` の `IMPS-2056`、`spec-ch5-02.md` の `CA-1`〜`CA-4`、`spec-ch5-01.md` の `UF-240`。本 CR は 3 つとも触らない。`spec-ch5-02.md` の表 T-071 の後の 1 文は、`CA-4` の行から空行 1 つ離れている。`changelog.md` の末尾は両方が足すので、取り込むときに並べ直す。
- PR 118: `spec-ch5-01.md` の `UT-12`・`UT-13`・`UF-182`・`UF-201`・`UF-250`〜`UF-253`。重ならない。
- PR 121（コード）: `item-hit-area.ts` だけ。`IMPS-2078` は PR 121 の近さの判定を縦の順の探し方に置き換える。

---

## 5. 決めずに残したこと

- `IMPS-2055`（ヘッダーの高さ）—— 6 節。
- 期限マークと基準の輪郭の説明を探す歩き方（③-6）。

---

## 6. オーナーへの問いの材料（BOSS-Coordinator へ。GQA の本書きは頼む）

- 事実: `IMPS-1759` は「`App Header` の高さを起動時（`BO-1`）に環境から確定させる」と書き、`IMPS-1777` は「中身から環境で確定させる値のままにする」と書く。コード（`dom-screen-surface.ts` の `reportHeaderHeight`）は、パレットか枠が変わるたび（ズームの毎フレームを含む）に、書いた直後に `getBoundingClientRect` で高さを読み直す。測り（`README.md` の Z3）では、ズームの CPU の約 5.6 %（その場の配置の計算を含む）、外すと 1 フレーム約 1 ms 減る。
- 実装済みの振る舞いを仕様に合わせて変えるので、`JDG-2127` によりオーナーの裁定が要る。
- 問いの芯の案: 「`App Header` の高さを、いつ測り直しますか？」
  - 択 1（推し）: 起動時と画面の寸法が変わったとき（`FT-3`）だけ測る。`IMPS-1759` のとおり。中身（パレットの最小化・言語の切り替え）が変わって高さが変わる場面が本当に無いかを、実装の席が確かめる。
  - 択 2: 中身を書き換えたフレームでも測る。ただし描いた直後には読まず、次の描画の機会の始めに読む（`IMPS-2055` と同じ読み方）。読んだ高さが前と違うときだけ、`FT-3` の続きとしてフレームを起こす。代償: 高さが変わったフレームで、パネルと通知の位置が 1 フレーム遅れる。`IMPS-1759`・`IMPS-1777` の文を直す。
  - 択 3: 今のまま（毎回書いた直後に読む）。ズームの約 1 ms は残る。
- 推しの理由: 択 1 は今の仕様の文のままで、ヘッダーの高さを読む所が起動時と寸法の変化の 2 つに減る。中身の変化で高さが変わる場面が見つかったら、択 2 に移る。
