# CR-856 —— 語の裁定で変わる 5 つの振る舞い（文書の基本情報・休日設定ウィンドウ・終了見込みの列・修正者の列・クリティカルパスを範囲の外とする訳）

> 状態: ✅ **当てた** —— 2026-11-29、SUB「CR-856 の起草と当て」（起草は develop `83ba86a61`、当ては develop `1d495885b`（spec-a・spec-b の合流）の上）。仕様・原稿・src・試験に当てた。⚠️ `Agent API` の修正の記録の行に書き手を足すこと（決定 10、問 2）は持ち主の答え待ちで、当てていない。
> 当てる裁定: `JDG-3355`（プロパティパネルの文書の基本情報）・`JDG-3356`（休日の設定をツールウィンドウにする）・`JDG-3477`（遅延診断レポートの表に終了見込みの列）・`JDG-3502`（修正の記録に「だれが」の列）・`JDG-3510`（クリティカルパスは範囲の外、その訳を `SO-10`・`XO-5` に書く）。
> ⭐ 名（画面の語・用語集の確定名）は用語集の札の席（`CR-855`）と持ち主が決める。本 CR が足す語のうち持ち主が書いていない語は仮の語で扱い（仮: `OPQ-50`）、持ち主への問いを GQA に置く（12 節）。
> ⛔ GRS JSON の β のスキーマ（`JDG-3807`）は変えない。ただし `JDG-3477` の列は、文書に保存するレポートの表の見え方（`S-636`）の列の enum に値が 1 つ要る —— BOSS に問うた（12 節の問 1）。答えが来るまで、その 1 点（X-19）は当てない。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「基本情報」「FR-074」「休日の設定」「U-65」「T-347」「終了見込み」「T-374」「修正の記録」「クリティカルパス」「SO-10」「XO-5」で引いた）

| 裁定 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-3355` | `project.name` を Project Name（プロジェクト名）と呼び、ヘッダーの [三]（`IC-17`）からプロパティパネルの「文書の基本情報」に出して直せるようにする。`FR-074` のほかの欄も同じ所に出す。Project Name を直したら、上書きの前に同じ文書かを見る値（`DI-1`）も一緒に直す | 本 CR が振る舞いを当てる（画面の語は `CR-855` の席） |
| `JDG-3356` | 窓のたぐいを Windows の用語に合わせる。Holiday Settings は Tool Window にし、開いたまま日程を見て直せるようにする | 本 CR が振る舞いを当てる（名の末尾 Window は `CR-855` の席） |
| `JDG-3477` | 終了見込み（`estimatedFinish`）を Agent API の遅延診断の答えに出し、遅延診断レポートの表にも欄「終了見込み」を足す。表の欄は `CR-856` に置く | 本 CR が表の欄を当てる。Agent API の分は `CR-851` の持ち分（13 節の注 1） |
| `JDG-3502` | `fixLog` の意味は 表 T-374 の欄のとおり。「だれが」は今の仕様書に無く、新しい振る舞いなので `CR-856` へ回す | 本 CR が「だれが」の欄を当てる |
| `JDG-3510` | クリティカルパスは今のまま範囲の外に置き、その理由を仕様書に書く —— 日付は人が決める、文書に暦を 1 つだけ使う、工数を持たない。遅れの元は遅延診断のボトルネック経路で見る | 本 CR が `SO-10`・`XO-5` に理由を書く |
| `JDG-3807`・`JDG-4134` | β の GRS JSON のスキーマは確定。問題が見つかったら持ち主の裁定を仰ぐ。凍結した説明の文はバイト単位で変えない | 生かす —— スキーマは変えない。列の enum の 1 点は BOSS に問うた |
| `JDG-3754`（`CR-861`） | 3 つの表は「表示 → 状態 → 中身」の形 | 生かす —— 新しい列は中身の側（右）に置く |
| `XO-2`（表 T-009） | 利用者アカウントと認証を持たない | 生かす —— 「だれが」は人か AI かであり、人の名ではない（③ の決定 9） |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-4`（すぐわか、`GL-006`）—— 文書の基本情報を、ほかの文書の設定と同じ [三] の 1 か所で見て直せる（今は画面に入口が無い）。休日の設定を開いたまま日程を見て直せる（`JDG-3356`: 「他を見ながら決めないと休日の設定をできない」）。
- `CH-1`（構造化した日程データを出す）—— 遅延診断の表が終わりの見込みを出し、修正の記録が「いつ・だれが・何を・どう変えたか」を持つ（`JDG-3502`: 「知らん人がこっそり日程を変えるのはダメだろ」）。
- `CH-4` —— クリティカルパスを出さない訳が仕様に書かれ、初めて読む人が「なぜ無いのか」を問わずに済む（`JDG-3510`）。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1**（要求品質 —— 一貫性・完全性）と **NDD の OKPN**（1 つの名に 1 つの意味）、`docs/development-rules/usability-principles-ja.md`（覚えた形がほかでも効く）。
出たこと:

- R1（一貫性）: 休日の設定は 4 か所が「面」（開いている面、`S-99g`）として扱う —— 表 T-337 の `UZ-13`、`openSurfaceStateMachine`、`calendarDraftStateMachine` の捨てる時（`isLeavingHolidaySettings`）、表 T-335 の `WB-6`・`WB-7`・`WB-11` のウィンドウの名の並び。1 か所でも残すと、ツールウィンドウと面の両方に読める。すべてを 1 回で直す（4 節）。
- R1（完全性）: 面だった間は、ほかの面を開くと休日の設定が閉じ、下書きが捨てられた。開いたままにすると「下書きを持つあいだに文書の暦がほかで変わる」が新しく起きる。決めた（③ の決定 5）。
- R1（一貫性）: 表 T-347 の欄の順は 3 か所が言う —— 表 T-347 の行の順、`IMPS-639` の並べた語、表 T-346 の `RW-9` の幅の既定。3 か所を 1 回で直す。固定の列（`RW-10`、左の 5 列）は変えない。
- R1（一貫性）: 表 T-374 の修正の記録は 3 か所が中身を言う —— 表 T-374、表 T-317 の `DX-12`、表 T-346 の `RW-20`（.tsv は「表の欄の順」で書く）。`RW-20` と `RW-6` は欄の順を引くだけなので文を直さない。`DX-12` に 1 語足す。
- OKPN: 「基本情報の面」は今、独立した面として書かれている（`IMPS-1017`・`IMPS-1018`）。本 CR で面ではなくプロパティパネルの文書設定の面の 1 つの組になる。`FR-074` に「基本情報の面 ＝ 表 T-369 の `FO-18` の組」と 1 文で定める（X-4）。
- OKPN: 「だれが」の値は、文書の刻印の `lastEditedBy`（`Editor` —— `user`・`template`・`agent`）と同じ 3 つの書き手の分け方を使う。新しい分け方を作らない（③ の決定 9）。
- OMPV（1 つの値に 1 つの意味、07 の R2）: 足す値は 3 つで、どれも 1 つの意味だけを持つ —— 列の名 `estimatedFinish`（X-19）は「表 T-347 の `DT-10` の列」だけを指し、ほかの表の列に使い回さない。`fixedBy` の `type` は `user`（画面の修正の入口で当てた）か `agent`（Agent API で当てた）のどちらかで、`template` は修正の記録に現れない（同梱のテンプレートは修正を当てない）—— 1 つの値に「人か、名の分からない AI か」の 2 つの意味を持たせない。`DT-10` のセルは終了見込み 1 つだけを持ち、予定や実績の日をそこに詰めない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. 決定 1 —— ⭐ **文書の基本情報は、プロパティパネルの文書設定の面（`IC-17`）の先頭の組とする**（表 T-369 に `FO-18` を足し、`FO-1` の上に置く）。組の頭に見出しの 1 行（仮の語「文書の基本情報」、`OPQ-50`）を置き、その下に 表 T-224 の 9 項目を 表 T-224 の行の順に並べる。初めて開いた人が最初に探すのは「この文書は何か」なので、先頭に置く。⚠️ 読むだけの行の組（`IMPS-109`）のように畳む見出しにはしない —— 9 行と短く、直す欄だからである。
2. 決定 2 —— ⭐ **欄の種類**: `PF-1`〜`PF-7` は文字の欄、`PF-8` は日付の欄（基準日 `FO-8` と同じ —— 時刻を表示するときは 表 T-375 の `TX-3` の日時の欄）、`PF-9` は読むだけの行（編集できると示さない）。確定 1 回で 表 T-108 の `CM-104`（`editProject`）を 1 回発行する。文字の欄を空にして確定したら、その列を `clear` する（`AT-1`・`AT-2` ほか交換相手が省略できる列）。`PF-8` を空にして確定したら、欄を元の値に戻す（`CM-104` の `PF-8` の断り、今のコードの `PROJECT_RULES`）。
3. 決定 3 —— ⭐ **`DI-1` の `Project.name` は、書き出す時点の文書の値とする**（`JDG-3355` の「判定の値も一緒に直す」）。欄で直した名で比べるので、直した後に古い名のファイルへ書き出すときは問う（`DI-4`）。⚠️ 開いたファイルへの上書き保存（`DI-5`）は今どおり問わない。⚠️ 今のコードはすでにこの形である（`chosenFileSave` が今の `project.name` を渡す）—— 仕様の文に 1 文を足して書き表すだけである。
4. 決定 4 —— ⭐ **休日設定ウィンドウ（`U-65`）は、ほかの 3 つのツールウィンドウ（検索ウィンドウ・遅延診断レポートの窓・担当リスト）と同じ作りとする** —— 表 T-335 の `WB-1`〜`WB-11`（タイトルバーの `IC-129`・`IC-130`・`IC-52`、動かす・大きさを変える・最小化・最大化・前に出す）、表 T-337 の `UZ-6` の段、`Esc` と焦点は 表 T-330 の `SV-14` と同じ、ポインターとホイールは `SV-15` と同じ。既定の位置は `Schedule Canvas` の中央（今の面と同じ）、既定の大きさは中身の大きさ（`Schedule Canvas` に収まらなければ収まる大きさ）、大きさの下限は `S-423`・`S-424`（検索ウィンドウと同じ）。位置と大きさは同じ画面のあいだ覚える（`WB-6`）。入口 `IC-132` は、出ていれば前に出す（`IC-117` と同じ）。⭐ 新しい設定値の行を作らない —— 1 つ覚えた窓の作りが 4 つに効く（`CH-4`）。
5. 決定 5 —— ⭐ **下書きは、ウィンドウが出ているあいだ（最小化を含む）保ち、閉じたとき（`IC-52`・`Esc`）と文書を置き換えたとき（開く・新しく始める）に捨てる。** ほかの面（保存・開く・透かし ほか）を開いても捨てない —— ウィンドウは開いたままなので。⚠️ 下書きを持つあいだに文書の暦がほかで変わったら（取り消し・やり直し・AI の書き込み・合流）、下書きを保ち、当てる入口（`IC-138`）は下書きを `CM-39` で書く —— 取り消し 1 回で戻る（`UN-13`）。下書きを持たないあいだは、いつも今の文書の暦を見せる（今どおり）。
6. 決定 6 —— ⭐ **終了見込みの列 `DT-10` は、実績開始〜終了（`DT-6`）と理由（`DT-7`）のあいだに置く** —— 予定 → 実績 → 見込み → 理由 と、日付の 3 列が並んで読める。値は 表 T-314 の `DQ-1`（表 T-313 の `BD-1`）。解析が終了見込みを置かなかった `Task`（表 T-316 の壁が止めた範囲）は空。書き方は 1 つの日（yyyy/mm/dd、時刻を表示するときは 表 T-375 の `TX-7`）。フィルターは「いつから・いつまで」、並べ替えは瞬間で比べ、空は末尾（`SV-8`）。幅は中身の字の幅が決まる列として測る（`SV-18`、`DT-5`・`DT-6` と同じ）—— 設定値の行を足さない。固定の列（`RW-10`、左の 5 列）は変えない。
7. 決定 7 —— ⭐ **Agent API の遅延診断の答え（`readDelayDiagnosis`）の形は、本 CR では変えない。** レポートの表の行（`readTableRows`）は、表 T-347 の列の順で返るので、新しい列に付いてくる。答えの中の `estimatedFinish` は `CR-851` の持ち分である（`JDG-3477` の振り分け）—— 13 節の注 1。
8. 決定 8 —— ⭐ **「だれが」の列 `FM-10` は、修正の記録の表だけに置き、日時（`FM-2`）の右に置く** —— 「いつ・だれが・何を・どう変えたか」の順になる。修正案の表には置かない（まだ誰も直していない）。
9. 決定 9 —— ⭐ **「だれが」の値は、その行を当てた束の書き手とする** —— 画面の修正の入口（`IC-157`・`IC-158`・`IC-166` の後の当て）で当てた行は人、Agent API（`applyFixProposals`）で当てた行は AI。書き手の分け方は文書の刻印の `lastEditedBy`（`Editor`）の `user`・`agent` と同じである。AI が名乗る名（`Editor.name`）があれば添える。⚠️ 人の名は出さない —— `GRS` は利用者アカウントを持たない（表 T-009 の `XO-2`）。仮の語: 見出し「修正者」、値「人」「AI」「AI（{name}）」（`OPQ-50`）。
10. 決定 10 —— ⭐ **Agent API の修正の記録の行（`FixLogRow`）に、書き手を 1 つ足す**（`fixedBy` —— `Editor` と同じ形 `{ type, name? }`）。表 T-317 の `DX-12` に「書いた者」を足すと、Agent API は `DX-12` を返すので、同じ値が要る。⚠️ Agent API に 1 欄を足す変更であり、GRS JSON のスキーマではない。当ての前に BOSS に確かめる（12 節の問 2）。
11. 決定 11 —— ⭐ **`SO-10`・`XO-5` の理由は 3 つを並べ、遅れの元を見る道を添える**（`JDG-3510` の 3 つの理由と、用語集の `criticalPath` の定めと同じ）。

### ④ 持ち主に問うたこと

- 問 1（BOSS へ、2026-11-29）: 終了見込みの列のフィルターと並べ替えを文書に保存するため、凍結したスキーマの列の enum 3 か所に値 `estimatedFinish` を 1 つ足してよいか（12 節）。
- 問 2（BOSS へ、本 CR の報告で）: Agent API の `FixLogRow` に `fixedBy` を足してよいか（決定 10）。
- 仮の語（`OPQ-50`）は GQA に置く（12 節）。

---

## 1. 対応

| # | 裁定 | 何を変えるか |
| --- | --- | --- |
| A | `JDG-3355` | プロパティパネルの文書設定の面（`IC-17`）の先頭に「文書の基本情報」の組を足し、表 T-224 の 9 項目を見せて直せるようにする（決定 1・2）。`DI-1` の `Project.name` が書き出す時点の値であることを書く（決定 3） |
| B | `JDG-3356` | 休日の設定を、開いている面からツールウィンドウ（休日設定ウィンドウ）に変える（決定 4・5） |
| C | `JDG-3477` | 遅延診断レポートの表に「終了見込み」の列 `DT-10` を足す（決定 6・7） |
| D | `JDG-3502` | 修正の記録の表に「修正者」の列 `FM-10` を足し、`DX-12` と Agent API の修正の記録の行に書き手を足す（決定 8・9・10） |
| E | `JDG-3510` | `SO-10`・`XO-5` にクリティカルパスを計算しない理由を書く（決定 11） |

## 2. 影響（`impact.py` と `induced.py` で測った。10 節に再現の手順）

起草の時点（develop `83ba86a61`、2026-11-29）の測り。行番号は strictdoc が連ねた `01-04-requirements.md` の行。

```
表 T-347   9 行   指す要求 8 件・2 次 49 件・要求以外 6 件（5.3 File Structure 3・A.3 Open Questions 1・3. UI パーツ 1・8. アイコンの名簿 1・5. 画面の状態 2・8. 保存しないもの 3）
表 T-374   9 行   指す要求 5 件・2 次 41 件・要求以外 2 件（5.3 File Structure 1・8. アイコンの名簿 3）
表 T-224   9 行   指す要求 1 件（FR-074）・2 次 1 件
表 T-344  10 行   指す要求 5 件・2 次 34 件・要求以外 5 件
表 T-369  17 行   指す要求 9 件・2 次 52 件
SO-10・XO-5・DI-1   行 —— 指す所は各 1〜3 件（EX-11 が SO-10 を引く。文は変えない）
induced（16 の種: T-347 T-374 T-224 T-344 T-369 SO-10 XO-5 DI-1 FR-074 FR-088 FR-134 FR-155 FR-072 T-346 T-335 T-337）
           種の中の辺 15、閉路 1（大きさ 2: FR-134 FR-155）—— 1 回で一緒に書く（X-16〜X-24 を 1 つの波にする）
外部契約   GRS JSON のスキーマ: 変えない（X-19 だけ BOSS の答え待ち）。Agent API: FixLogRow に 1 欄（決定 10、BOSS に確かめる）
```

休日の設定の語の数（起草の時点、`grep -o`）: `U-65` 仕様 30・src 7 ファイル・試験 6 ファイル、「休日の設定」仕様 27、`Holiday Settings` 仕様 18・src 9 ファイル・試験 8 ファイル、`IC-132` 仕様 4。⚠️ 名を「休日設定ウィンドウ」「Holiday Settings Window」に改めるのは `CR-855` の席であり、本 CR は振る舞いの文だけを直す。

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| 表 T-337 の `UZ-13` の並びの `Holiday Settings`（`U-65`） | `UZ-6` の並びへ移す |
| `openSurfaceStateMachine` の面の 1 つとしての `U-65`（`IC-132` が `surfaceName` に `U-65` を運ぶ） | 新しい `holidaySettingsWindowDisplayStateMachine`（閉じている・通常・最小化・最大化 —— `searchPanelDisplayStateMachine` と同じ形） |
| `calendarDraftStateMachine` の、面が `U-65` でなくなるときに捨てる 5 つの遷移（`isLeavingHolidaySettings`） | ウィンドウを閉じたときに捨てる遷移（`IC-52`・`Esc`）と、文書を置き換えたときに捨てる遷移（今の `documentReplacedByOpenOrNew` のまま） |

## 4. 書き直す所（当ての段で行う）

| # | 置き場 | 中身 |
| --- | --- | --- |
| X-1 | `docs/spec/spec-ch1-3.md` の 表 T-002 の `SO-10` | 「クリティカルパス計算とスケジューラ。<br>日付は人が決める」の後に足す: 「クリティカルパスを計算しない理由は 3 つある —— 日付は人が決める・`GRS` は文書に暦を 1 つだけ使い、担当ごとの暦を使わない（`FR-054`）・工数を持たない（`SO-8`）。<br>この 3 つの下で計算したクリティカルパスは、本物の日程の連なりとずれる。<br>遅れの元は、遅延診断のボトルネック経路（`FR-133`）で見る」 |
| X-2 | 同 表 T-009 の `XO-5` | 「クリティカルパス計算は範囲外であり（表 T-002 の `SO-10` —— 理由もそこに書く）」と、理由の置き場を添える |
| X-3 | `docs/spec/spec-ch4-03.md` の 表 T-369 | 先頭（`FO-1` の上）に `FO-18`「文書の基本情報（見出しの 1 行と、表 T-224 の 9 項目の欄 —— `FR-074`）」を足す（決定 1） |
| X-4 | `docs/spec/spec-ch4-15.md` の `FR-074` の 表 T-661 | 行を 2 つ足す —— 「面と入口」（基本情報の面は、`IC-17` で出すプロパティパネルの文書設定の面の、表 T-369 の `FO-18` の組とする。見出しの語は辞書）と「欄と確定」（決定 2）。`IMPS-1017`・`IMPS-1018` の「基本情報の面」はそのまま読める |
| X-5 | 同 `FR-074` の RATIONALE | 2 つの行の理由を 1 文ずつ足す（先頭に置く訳、`PF-8` を空にできない訳） |
| X-6 | 同 表 T-227 の `DI-1` | 末尾に 1 文: 「比べる `Project.name` は、書き出す時点の文書の値である —— `FR-074` の欄で直したら、直した名で比べる」（決定 3） |
| X-7 | `docs/spec/spec-ch4-11.md` の `FR-088` の 表 T-602 の `IMPS-726`・`IMPS-727` | 面 → 休日設定ウィンドウ（ツールウィンドウ）。入口 `IC-132` は、出ていれば前に出す。下書きの捨てる時を決定 5 の形にする |
| X-8 | 同 表 T-344 | `WC-1` を「タイトルバーは 表 T-335 の `WB-7` の形」に直し、`WC-11`（ウィンドウの作り —— 決定 4）を末尾に足す |
| X-9 | 同 表 T-257 の `RR-6` | 「閉じる入口を右端に置く」を `WB-7` の並び（`IC-129`・`IC-130`・`IC-52`）に合わせる |
| X-10 | `docs/spec/spec-ch4-09.md` の 表 T-337 | `UZ-13` から `U-65` を除き、`UZ-6` に足す |
| X-11 | `docs/spec/spec-ch4-16.md` の 表 T-335 | `WB-6`・`WB-7`・`WB-11` のウィンドウの名の並びに休日設定ウィンドウを足す |
| X-12 | `docs/spec/_source/settings.json` の `S-99g`（開いている面）とその注 | 面の並びから `U-65` を除く。休日設定ウィンドウの出ている状態は保存しない（`WB-6`） |
| X-13 | `docs/spec/_source/state-machines.json` | 3 節のとおり（新しい状態機械 1 つ、`openSurfaceStateMachine`・`calendarDraftStateMachine`・ガードを直す） |
| X-14 | `docs/spec/_source/glossary-tables.json` / `glossary.json` の `U-65` の説明 | 「直す面」→「直すツールウィンドウ」（説明の文だけ。名は `CR-855` の席） |
| X-15 | `docs/spec/_source/display-words.json` | 文書の基本情報の見出しと 9 項目の名（仮の語、`OPQ-50`） |
| X-16 | `docs/spec/spec-ch4-07.md` の 表 T-347 | `DT-6` の行の後に `DT-10`「終了見込み」を足す（決定 6） |
| X-17 | 同 `IMPS-639` | 並べた語に「終了見込み」を足す（「…・実績開始〜終了・終了見込み・理由」） |
| X-18 | 同 表 T-346 の `RW-9` | 測る列の並びに `DT-10` を足す（設定値の行を持たない） |
| X-19 | `docs/spec/_source/grs-document.schema.json` の列の enum 3 か所 | 値 `estimatedFinish` を足す —— ⛔ **BOSS の答え（問 1）が a のときだけ** |
| X-20 | `docs/spec/_source/display-words.json` の `delayReportColumns` | `DT-10` の語を `DT-6` の後に足す（ja「終了見込み」・en「Estimated Finish」—— 用語集の `estimatedFinish` の名） |
| X-21 | `docs/spec/spec-ch4-07.md` の 表 T-374 | `FM-2` の行の後に `FM-10`「修正者」（修正の記録、値は決定 9、書き方は辞書の語、フィルターは値の一覧）を足す |
| X-22 | 同 表 T-317 の `DX-12` | 「日時、」の後に「書いた者（人か AI か、AI が名乗る名）、」を足す |
| X-23 | `docs/spec/_source/display-words.json` の `delayFixColumns` | `FM-10` の語を `FM-2` の後に足し、値の語 3 つ（仮、`OPQ-50`） |
| X-24 | `docs/spec/_source/agent-api-members.json` の `FixLogRow` の注 | `fixedBy` を足したことを書く（決定 10 —— BOSS の答え次第） |
| X-25 | `docs/spec/A-appendix.md` の未決の問い | `OPQ-50`（本 CR の仮の語）を足す |
| X-26 | `docs/development-records/changelog.md` | 末尾に 1 行（版はコミットの UTC の時刻、`docs/development-rules/10-versions.md`） |

## 5. 継ぎ目（コード）

| 項 | 置き場 | 直すこと |
| --- | --- | --- |
| A | `src/adapter/screen-renderer/properties-panel.ts` の `settingsFields` | 先頭に基本情報の組（見出しと 9 つの欄）を足す。欄は `statusDateField` と同じ作り（`holder: 'project'`）。`PF-9` は読むだけ |
| A | `src/adapter/input-command-translator/field-commit.ts`（`project` の分岐） | `PF-1`〜`PF-8` の確定を `editProject` の `set`／`clear` 1 回にする（`edit-project.ts` の `projectEdited` は既にある） |
| A | `src/framework/dom-screen-surface/properties-panel-drawing.ts` | 見出しの 1 行を描く（読むだけの行の組の見出しと同じ作り） |
| B | `src/adapter/screen-renderer/open-modals.ts`（`SURFACE_OF_ROW` の `U-65`）・`holiday-settings.ts` | 面から外し、ツールウィンドウの中身にする |
| B | `src/use-case/advance-screen-session/screen-values.ts`（`openSurfaceState`・`calendarDraftState`・`isLeavingHolidaySettings`・`Esc` の段）・`calendar-draft.ts` | 新しい表示の状態（検索ウィンドウの状態機械と同じ形）、下書きを捨てる時（決定 5） |
| B | `src/adapter/input-command-translator/screen-state-input.ts`・`input-command-translator.ts` | `IC-132` → 開く・前に出す、`IC-52`・`IC-129`・`IC-130`・`IC-131` |
| B | `src/framework/single-html-shell/frame-loop.ts`（`WindowPlaces`・`tableWindowsBackToFront`・前に出す・位置の確定）・`src/adapter/screen-renderer/window-box.ts`・`table-window.ts` | 4 つ目のツールウィンドウとして並べる |
| B | `src/framework/dom-screen-surface/holiday-settings-drawing.ts`・`window-frame-drawing.ts`・`open-modals-drawing.ts`・`dom-screen-surface.ts` | 面の枠からウィンドウの枠（`windowTitleRowElement`）へ。重ね順は `UZ-6` |
| C | `src/entity/document-model/schedule/delay-diagnostics.ts` | 各 `Task` の終了見込み（`Flow.estimatedFinish`）を、表の行を作る側へ渡す（Agent API の答えの形は変えない —— 決定 7） |
| C | `src/entity/document-model/schedule/delay-diagnostics-report-table.ts` の `DelayReportRow`・`rowOf` | `estimatedFinish` を足す |
| C | `src/adapter/screen-renderer/delay-diagnostics-report.ts`（列の定め・セルの字・フィルターと並べ替え・測る列） | `DT-10` を足す。`LAST_FIXED_COLUMN` は `DT-4` のまま |
| C | `src/framework/dom-screen-surface/dom-screen-surface.ts` の `SEARCH_COLUMN_WIDTH_ROWS` | 足さない（測る列） |
| C | 保存する見え方の列の名（`S-636`） | X-19 の答え次第 |
| D | `src/entity/document-model/schedule/delay-fixes.ts` の `FixLogRow`・`delayFixLogRowsOf` | 書き手を足す |
| D | `src/framework/single-html-shell/document-file-flow.ts` の `issueDelayFixBundle`・`landDelayFixes` と `src/adapter/agent-api/agent-api-members.ts` の `applyFixProposalsThrough` | 束の書き手（画面は `user`、Agent API は `agent` と名）を渡す —— 書き手の名は今の `editedBy`（`EDITED_BY_SCREEN`・`AGENT_API_WRITER`）から取る |
| D | `src/adapter/screen-renderer/delay-diagnostics-report.ts`（`LOG_COLUMNS`・`delayFixTableRows`・`.tsv`）・`delay-diagnostics-report-table.ts` の `delayFixLogCells` | `FM-10` を足す |

## 6. 試験

試験の観点（仕様だけを読む別のサブエージェントが書く。Gherkin）:

```gherkin
Scenario: [三] で文書の基本情報が出て、プロジェクト名を直せる
  Given Project.name が「新製品」の文書を開いている
  When 利用者がアプリヘッダーの IC-17 を押す
  Then プロパティパネルの文書設定の面の先頭に「文書の基本情報」の見出しと 表 T-224 の 9 項目が出る
  When 利用者がプロジェクト名の欄を「新製品 v2」にして確定する
  Then 文書の Project.name は「新製品 v2」になり、取り消し 1 回で戻る

Scenario: 作成日時は読むだけである
  Then 作成日時（PF-9）の欄は編集できると示されない

Scenario: 休日設定ウィンドウを開いたまま日程を操作できる
  Given 休日設定ウィンドウを開いている
  When 利用者がタスクを押して選ぶ
  Then 休日設定ウィンドウは開いたままで、タスクが選ばれる
  And 休日設定ウィンドウはタイトルバーで動かせ、最小化・最大化・閉じるの入口を持つ

Scenario: ほかの面を開いても休日の下書きは捨てられない
  Given 休日設定ウィンドウで月曜を休みにした下書きがある
  When 利用者が保存の面を開いて閉じる
  Then 休日設定ウィンドウは月曜を休みにした下書きを見せている

Scenario: 遅延診断レポートの表に終了見込みの列がある
  Given 着手済みで未完了のタスクが遅れている文書で遅延診断を行う
  Then レポートの表の列は、表示・ステータス・完了率・タスク種別・タスク・担当・予定開始〜終了・実績開始〜終了・終了見込み・理由 の順である
  And そのタスクの終了見込みは 基準日 ＋ 残り（BD-1）の日である

Scenario: 修正の記録は「だれが」を持つ
  Given 遅延診断の修正案を、画面で 1 行、Agent API で 1 行当てた
  Then 修正の記録の表の列は、日時・修正者・指摘・タスク種別・タスク・プロパティ・修正前・修正後 の順である
  And 画面で当てた行の修正者は「人」、Agent API で当てた行の修正者は「AI」である
  And .tsv の 1 行目の見出しにも修正者がある
```

直す今の試験（列の順・面としての休日の設定を言う所。当ての段で、仕様の文を引く所を 1 文字ずつ数えて直す）: 列の順を引く `tests/contract/cr-660-*`・`cr-731-am-19-rw-6-*`・`cr-731-jdg-1929-*`・`cr-796-s4b-*`・`cr-814-*`・`tests/unit/cr-813-the-fix-log-saves-as-tsv.test.ts`、休日の設定を面として引く `tests/contract/dfc-721-*`・`dfc-2280-*`・`state-machine-screen-values*`・`tests/unit/uf-71*`・`uf-123-session-effects*`。⚠️ 表の列を変えるので、当ての段で `npx playwright test --list` と、遅延診断レポートを開く system の試験を走らせる。

## 7. 台帳

| 台帳 | 行 |
| --- | --- |
| `rulings.md` | `JDG-3355`・`JDG-3356`・`JDG-3477`・`JDG-3502`・`JDG-3510` —— 当てた時に、状態に「`CR-856` が当てた」を足す（`JDG-3477` は「表の欄は `CR-856` が当てた」） |
| `defects.md` | 無し（13 節の注 1 は BOSS へ知らせる。欠陥かどうかは BOSS が決める） |

## 8. 数（予測 → 実測）

| 数 | 予測 | 実測（check.sh の頭の行、当てる前 → 当てた後） |
| --- | --- | --- |
| tables | 変わらない | 400 → 400 |
| rows | ＋6（`DT-10`・`FM-10`・`FO-18`・`WC-11`・表 T-661 の 2 行） | 3525 → 3530（＋5） |
| uids | 変わらない | 231 → 231 |
| figures | 変わらない | 30 → 30 |
| 状態機械の図（`tbl-state-machines.md`） | ＋1（`holidaySettingsWindowDisplayStateMachine`） | 31 → 31（作らなかった —— 11 節の X-13） |

⚠️ 実測の「当てる前」は、起草の木 `83ba86a61` ではなく、当てた木の基 develop `8d5e73883`（spec-a・spec-b の合流の後）で `md-checks.py` を回して測った（2026-11-29）。
⚠️ rows の予測は 1 つ外れた —— 2 つの数え落としが打ち消し合わずに残った: ① 数える器（`md-checks.py` の `ROW_ID`）は 4 文字の接頭辞の `IMPS` の行を数えない（表 T-661 の 2 行は数に入らない）、② `S-639`（設定値の表の行、当ての段で足した）を予測に入れていなかった。実測の ＋5 は `DT-10`・`FM-10`・`FO-18`・`WC-11`・`S-639` である。

## 9. 起草の席が先に直したこと

無し。

## 10. 測り方の再現

```bash
rm -rf output && bash .claude/skills/spec-graph-check/check.sh   # strictdoc の出力を作る（8 分）
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-347 T-374 T-224 T-344 T-369 SO-10 XO-5 DI-1 FR-074 FR-088
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py T-347 T-374 T-224 T-344 T-369 SO-10 XO-5 DI-1 FR-074 FR-088 FR-134 FR-155 FR-072 T-346 T-335 T-337
grep -o "U-65" docs/spec/*.md docs/spec/_assets/*.md | wc -l
grep -c '"enum"' docs/spec/_source/grs-document.schema.json
```

## 11. 反映記録

2026-11-29、develop `1d495885b` を取り込んだ木の上で当てた。持ち主は GQA（`temp/gqa/cr856-gqa-2026-11-29.md`）で 12 節の問 1・問 3 に答えた（`JDG-4213`〜`JDG-4215`）。問 2（`FixLogRow` の `fixedBy`）は BOSS の知らせで持ち主の答え待ちとなり、当てていない。

| # | 置き場 | 当てたこと |
| --- | --- | --- |
| X-1・X-2 | `docs/spec/spec-ch1-3.md` の `SO-10`・`XO-5` | 4 節のとおり |
| X-3 | `docs/spec/spec-ch4-03.md` の 表 T-369 | `FO-18` を足した（見出しの語は `JDG-4215` の「文書情報」）。⚠️ 起草と違う: `FO-1` の上ではなく `FO-1` の下・`FO-2` の上に置いた —— `FR-153` が GRS リセットの入口を面の頭に置くと定めており（全数の試験 `cr-607` が見つけた）、決定 1 の「先頭」は欄の先頭と読み直した |
| X-4・X-5 | `docs/spec/spec-ch4-15.md` の 表 T-661 | `IMPS-2009`・`IMPS-2010` を足し、RATIONALE に 3 行。語の区は `documentInfo`（見出し）と `documentInfoItems`（行 ID ごと）の 2 つにした —— 辞書の生成器は 1 つの区に 1 つの鍵の形しか持たない |
| X-6 | 同 表 T-227 の `DI-1` | 1 文を足した |
| X-7〜X-9 | `docs/spec/spec-ch4-11.md` | `IMPS-726`・`IMPS-727`・`WC-1`・`WC-11`（新）・`RR-6`、RATIONALE に 3 行 |
| X-10・X-11 | `spec-ch4-09.md` の `UZ-6`・`UZ-13`、`spec-ch4-16.md` の `WB-6`・`WB-7`・`WB-11` | 4 節のとおり |
| X-12 | `docs/spec/_source/settings.json` | ⚠️ 起草と違う: `S-99g` は面の名を並べていなかったので直していない。代わりに `S-639`（休日設定ウィンドウの表示の状態）を `S-545` の後に足した —— 担当リストのウィンドウと同じく、ステートマシンを持たず値が持つ |
| X-13 | `docs/spec/_source/state-machines.json` | ⚠️ 起草と違う: 新しい状態機械は作らなかった（`S-639` が持つ —— 遅延診断レポートの窓と担当リストのウィンドウの形）。`surfaceEntryPressed` から `IC-132` を、`openSurfaceStateMachine` の `open` の運ぶ行から `U-65` を除き、出来事 `holidaySettingsWindowClosed` を足し、`calendarDraftStateMachine` の 5 つの捨てる遷移を 1 つにし、ガード `isLeavingHolidaySettings` と、それだけが使っていたガードの関数 `after` を除き、`RG-16` に段の語 `holidaySettings` を足した |
| X-14 | `docs/spec/_source/glossary-tables.json` の `U-65` | 「直す面」→「直すツールウィンドウ」 |
| X-15・X-20・X-23 | `docs/spec/_source/display-words.json` と `tools/generate_display_words.py` | 区 `documentInfo`・`documentInfoItems` を足し（生成器に 2 区と 3 つの部分 `fixedByPerson`・`fixedByAgent`・`fixedByNamedAgent` を教えた）、`DT-10`・`FM-10` の語を足した。語は `JDG-4215` のとおりで、仮の印（`OPQ-50`）は置かない |
| X-16〜X-18 | `docs/spec/spec-ch4-07.md` | `DT-10`・`IMPS-639`・`RW-9` |
| X-19 | `docs/spec/_source/settings.json` の 3 か所の enum | `JDG-4213` で当てた。生成で `grs-document.schema.json`・`grs-commands.schema.json`・`src/adapter/document-codec/grs-json-schema.ts`・`document-settings.ts` の型が追いついた。凍結の写し `studies/76-grs-json-beta-shape/terms/grs-json-beta.schema.json` の 3 か所にも足し、`compare_schemas.py` は same。変更の帳（`grs-json-changes.json`）は足さない（`JDG-4213`） |
| X-21 | 同 表 T-374 | `FM-10` を足した。⭐ 当ての段で足した: `IMPS-691` の修正の記録の固定の列に「修正者」を足した —— 固定は左から続く列であり、`FM-10` が日時と指摘のあいだに来るので（コードの席が見つけた） |
| X-22 | 同 表 T-317 の `DX-12` | ⚠️ 当てていない —— `DX-12` は `Agent API` が返す中身なので、問 2 の答えを待つ |
| X-24・X-25 | `agent-api-members.json`・未決の問い | 当てていない（問 2 の答え待ち、仮の語は持ち主が確定した） |
| X-26 | `docs/development-records/changelog.md` | 末尾に 1 行 |
| — | `docs/development-records/rulings.md` | `JDG-4213`〜`JDG-4215` を記し、`JDG-3355`・`JDG-3356`・`JDG-3502`・`JDG-3510` と 3 つを適用済に、`JDG-3477` は表の欄を当てたことを足した（`Agent API` の分は `CR-851`） |

コード（3 つのサブエージェントが当て、席が継ぎ目を直した）:

- A: `properties-panel.ts`（`documentInfoFields`・`documentInfoGroupOf`）・`field-commit.ts`（`commandFromInfoColumn`・`commandsFromStartDate`）・`properties-panel-drawing.ts`（見出しの行と、`FO-1` の入口を組の後に置く）・`screen-renderer.ts`（`PropertiesPanel.documentInfoGroup`）。
- B: `holiday-settings.ts`・`holiday-settings-drawing.ts`（ウィンドウの描き手）・`screen-values.ts`・`screen-state.ts`・`screen-renderer.ts`・`open-modals.ts`・`open-modals-drawing.ts`・`window-frame-drawing.ts`・`dom-screen-surface.ts`・`input-command-translator.ts`・`screen-state-input.ts`・`frame-loop.ts`。
- C・D: `delay-diagnostics.ts`（`estimatedFinishesOf` —— 終了見込みはレポートの値に添え、`Agent API` の答えからは `answeredDiagnosisOf` が落とす）・`delay-diagnostics-report-table.ts`・`delay-fixes.ts`（`WrittenFixLogRow`・`fixLogWriterOf` —— 書き手は `FixLogRow` の型の外に置いた）・`delay-diagnostics-report.ts`・`search-table-filters.ts`・`table-window.ts`・`document-file-flow.ts`・`agent-api-members.ts`。⚠️ `readTableRows` と `exportFixLogTsv` は表の列に付いてくるので、`DT-10`・`FM-10` のセルが増える（新しい欄ではなく、表が見せるセル）。

開いたままのこと（BOSS へ）:

1. 最小化した休日設定ウィンドウで `IC-132` を押すと、前に出すが最小化のまま（`IMPS-726` は「前に出す」だけ。担当リストの `IC-62` は戻す）。
2. 文書を置き換えてもウィンドウは開いたまま、下書きだけを捨てる（仕様は閉じると言わない）。
3. AI が当てた行の修正者は、文書の刻印の `lastEditedBy` と同じ書き手の名を添える。出荷の殻は `Agent API` の書き手の名を固定の語 `agent` で渡すので、画面には「AI（agent）」と出る。MCP の呼び手の名（`clientInfo`）を取り次ぐのは別の仕事である。
4. コードの席が見つけた既存の食い違い（本 CR の外）: `dom-screen-surface.ts` は遅延診断レポートの層を鍵 `delayDiagnosticsReport` で並べるが、ウィンドウの名は `delayDiagnosisReport` である。
5. 表 T-224 の「項目」の欄の字（会社名・管理者名・改訂番号・全体の開始日・作成日時）は、画面の名（`JDG-4215`）と違うまま残した —— 用語集の札の席に回す。

試験:

- 新しい試験 `tests/contract/cr-856-a`〜`cr-856-e`（5 ファイル）—— 仕様だけを読む別のサブエージェントが書いた。
- 直した試験: `cr-541`・`cr-557`・`cr-561`・`cr-617`・`cr-648`・`cr-660`・`cr-666`・`cr-721-sv-18`・`cr-754`・`cr-760-c`・`cr-760-clauses`・`cr-767-wave-2`・`cr-767-wave-3`・`cr-796-s4b`・`cr-813`・`dfc-355`・`dfc-721`・`dfc-1287`・`display-words.contract`・`fr-020`・`fr-023`・`state-machine-screen-values`・`t-283`、system の `cr-660`・`cr-721-sv-18`（`RW-9` の引用）。

## 12. 問い（BOSS と持ち主へ）

| 問 | 誰へ | 中身 | 推奨 |
| --- | --- | --- | --- |
| 1 | BOSS（持ち主へ上げるかを含む） | `grs-document.schema.json` の `delayDiagnosisReportWindow` の `columnFilters.column`・`columnSort.column` と `ColumnFilter.column` の和の enum（3 か所）に値 `estimatedFinish` を 1 つ足してよいか。足さないと、新しい列だけフィルターと並べ替えを文書に保存できない（`S-636`）。案: a 足す ／ b 新しい列はフィルターと並べ替えを持たない ／ c 保存しない（画面のあいだだけ） | a |
| 2 | BOSS | Agent API の `FixLogRow` に `fixedBy`（`Editor` と同じ形）を足してよいか（決定 10）。GRS JSON のスキーマではない | 足す |
| 3 | 持ち主（GQA） | 仮の語（`OPQ-50`）: 基本情報の組の見出し「文書の基本情報」/「Document Information」、9 項目の en、修正者の列「修正者」/「Fixed By」、値「人」/「Person」・「AI」/「AI」・「AI（{name}）」/「AI ({name})」 | 表のとおり |

## 13. 注

1. `JDG-3477` は Agent API の遅延診断の答えにも `estimatedFinish` を出すと決め、その分を `CR-851` に振った。起草の時点（`83ba86a61`）の src では、`estimatedFinish` は `delay-diagnostics.ts` の中の `Flow` にだけあり、Agent API の答え（`DelayDiagnosticsReport`・`DelayQuantities`）は持たない。本 CR は答えの形を変えない（決定 7）。BOSS へ知らせる。
