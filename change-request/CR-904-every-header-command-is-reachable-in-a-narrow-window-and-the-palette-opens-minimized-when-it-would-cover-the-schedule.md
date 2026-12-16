# CR-904 —— 狭い窓と高い倍率でも、閲覧者はすべての `Header Commands` に届き、`Project Title` に幅が残り、`Command Palette` は小さい窓では最小化して開く

> 状態: ⭐ **仕様を当てる（コードはまだ）**。 —— 2026-12-17、Projects の Designer のスレッド「狭い窓と倍率 500 % の不具合を直す」（枝 `claude/project-thread-4mmglm`、develop `82a0b160b` から）。
> 起こり: β の計画の仕事「狭い窓・500% の 4 件」（BOSS-Coordinator の指示）。4 件は、GQA BGQA71 の r4 の調べ 3（`docs/development-records/owner-qa/closed/goodrelax-qa-b71-header-height-remeasure.md`）が測って見つけた。
> 当てる方針: `JDG-2071`（仕様書が正）。オーナーは夜まで不在なので、BOSS-Coordinator の指示で、問いを出さずに推しで決めた（0 節 ④）。画面の語・`GRS JSON`・`Agent API`・MCP の名を作らず、変えない。
> 新しい ID: `CR-904`、`IMPS-2087`〜`IMPS-2092`、`S-648`・`S-649`、場面 `SCN-140`〜`SCN-143`。2026-12-16（UTC 23:20 ごろ）に、リモートの枝のすべてで測った —— CR は `CR-903`、`IMPS` は `IMPS-2086`、場面は `SCN-139`、`S-` は `S-647` まで使う。
> 測った命令: `for r in $(git branch -r | grep -v HEAD); do git grep -ohE 'IMPS-[0-9]+' $r -- docs/spec; done | sort -t- -k2 -n -u | tail -1`（`CR-9[0-9]{2}`・`SCN-[0-9]+` も同じ形。`S-` は `docs/spec/_assets/tbl-settings.md` を `grep -ohE '\bS-[0-9]+[a-z]?\b'` で）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-003`（ぬるサク）と、画面が崩れないこと。ブラウザーの倍率を上げた閲覧者、狭い窓やスマートフォンほどの窓で開いた閲覧者が、`App Header` の入口に届かない穴と、`Command Palette` が日程を大きく覆う穴を閉じる。

### ② 測ったこと（BGQA71 の r4 の調べ 2・3、クラウドのヘッドレス Chromium、OS の拡大率 150 %、develop `b1d32e7b` の出荷の `dist/index.html`）

| 4 件 | 測った数 | 今の仕様 |
|:---|:---|:---|
| 1. `Header Commands` が帯の外で切れ、押せない | 27 個のうち、幅 640 CSS px 以下で切れる入口が出た。倍率 500 % と同じ大きさ（256 × 125）で 18 個が全部は見えない（200 % で 2 個） | 決まりが無い。帯は `white-space:nowrap` と `overflow:hidden` で、切れた入口を押す手段が無い |
| 2. `Project Title` が見えなくなる | 幅 731 CSS px 以下で題の見える幅が 0 | 表 T-341 の `HS-9`・`HS-10` は題とファイル名の分け合いだけを書き、`Header Commands` が幅を先に取ることを止めない |
| 3. `Command Palette` が窓の下にはみ出す | 高さ 209 px と 125 px の窓で、パレットの下端（241 px）が窓の外 | `IMPS-1815` が帯のほかを窓の外へ出してよいとし、開いたときに最小化するかの決まりが無い（`IMPS-1837` は既定を最小化しない） |
| 4. `Command Palette` が図を大きく覆う | 図の領域を覆う割合が、最大化 5.0 %・半分の幅 10.2 %・スマートフォンほどの縦長 25.2 %・200 % 相当 25.8 %・300 % 相当 60.5 %・500 % 相当 37.4 % | 同上。パレットは中身の大きさ（`IMPS-1845`）で、窓が小さくなっても縮まない |

撮った絵: 共有フォルダの `bgqa71/r4-shots/open-<幅>x<高さ>.png`。測った命令: `NODE_PATH=$(npm root -g) node /mnt/project-files/bgqa71/probe/window.cjs <develop の dist/index.html> 1.5 /mnt/project-files/bgqa71/r4-shots`。

- `OKPN`・`OMPV`（07 の R2）—— 足す 2 つの設定値は、1 つの名に 1 つの意味の値だけを持つ。`S-648` は幅の下限（px）だけ、`S-649` は覆う割合の境（%）だけであり、どちらも文書に保存しない（表 T-206）。`GRS JSON` のキーと値は足さず、変えない。

⚠️ 本 CR は、新しく測り直していない。Windows の Edge の実機（Ctrl+[+] での 500 %）は確かめていない —— BGQA71 の r4 は、倍率の代わりに同じ大きさのページの領域で測った。

### ③ レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・EARS・重複と競合・完全性）。

- 出たこと（R1b、競合）: `IMPS-1837`（既定は最小化しない）と新しい `IMPS-2092`（開いたときに最小化する場合）がぶつかる。⇒ `IMPS-1837` から `IMPS-2092` を例外として指した。
- 出たこと（R1b、競合）: `IMPS-1843`（非表示から表示へ変えたときは最小化しない側へ戻す）と `IMPS-2092` がぶつかりうる。⇒ `IMPS-2092` に、`IMPS-1843` の戻しでは判定しないと書いた。
- 出たこと（R1b、競合）: 表 T-341 の `HS-9` は、題と 2 段の箱が `Branding` の縦線から `Header Commands` の左までを分け合うと書く。`IMPS-2091` はその幅の下限を決める。⇒ `HS-9` から `IMPS-2091` を指した。
- 出たこと（R1b、完全性）: `IMPS-1777`（帯の高さは中身から決まる値のまま）を保つために、並びを送るスクロールバーを描かないと書いた。描くと、スクロールバーの太さだけ帯が高くなる。
- 出たこと（R1b、完全性）: `Ctrl` を押したホイールはブラウザーの倍率の操作なので、並びを送らないと書いた。

### ④ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **溢れた `Header Commands` は、帯の中で横に送る（`IMPS-2087`）。** 新しい入口と語が要らない。代わりの案と退けた理由:
   - 溢れた入口を 1 つの入口（「…」など）の下の一覧に畳む —— 新しい入口の名と説明（外に出る名前）が要り、オーナーの裁定が要る。β の前に入れるなら送る形が早い。β の後に畳む形へ替えてもよい。
   - 2 段に折り返す —— 帯の高さが `S-116`（56 px）を超え、`Schedule Canvas` がさらに高さを失う。
   - 入口の数を減らす —— どの入口を外すかの決まりが新しく要り、外した入口に届かなくなる。
2. ⭐ **ホイールの縦の回しを横の送りに替える（`IMPS-2088`）。** ブラウザーは、縦の回しを横に送らない。替えないと、マウスで送る手段が `Shift` ＋ ホイールだけになる。
3. ⭐ **隠れた側に濃淡を重ね、押せる矢印は足さない（`IMPS-2089`）。** 矢印を足すと、説明の語（外に出る名前）が要る。⚠️ ホイールも触れる画面もキーも使わない閲覧者は、隠れた入口に届かない（RATIONALE に書いた）。
4. ⭐ **題と 2 段の箱に残す幅を 180 px（`S-235` を掛けて 120 px、`S-648`）にした（`IMPS-2091`）。** 最大化した窓で題が使う幅 275 px のおよそ半分である。
5. ⭐ **パレットは、開いたときだけ、窓の下に出るか `Task Group Lanes` の 20 % を超えて覆うなら最小化して出す（`IMPS-2092`・`S-649`）。** 20 % は、最大化と半分の幅の窓では今までどおりにし、スマートフォンほどの窓と倍率 200 % 以上の窓で最小化する境である。開いた後の窓の大きさの変化では畳まない —— 閲覧者が選んだ最小化と復帰を覆さない。
6. ⭐ **DFC-4059・DFC-4060 は本 CR に入れない。** 2 件は `CR-903` のコード（PR 131、develop `82a0b160b`）が直し、defects.md で `実測待ち` である。残りは出荷の build を押すことだけで、仕様は要らない。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 溢れた `Header Commands` を帯の中で横に送る | 表 T-447 の `IMPS-2087`（新） | `docs/spec/spec-ch4-09.md` |
| 2 | 送る操作（ホイール・`Shift`・`Ctrl`・指・キーの焦点） | 表 T-447 の `IMPS-2088`（新） | 同上 |
| 3 | 隠れた側の濃淡 | 表 T-447 の `IMPS-2089`（新） | 同上 |
| 4 | 書き直しても送った位置を保つ | 表 T-447 の `IMPS-2090`（新） | 同上 |
| 5 | 題と 2 段の箱に残す幅 | 表 T-447 の `IMPS-2091`（新）、表 T-341 の `HS-9` | 同上、`docs/spec/spec-ch4-14.md` |
| 6 | 測った数と理由 | `FR-051` の RATIONALE | `docs/spec/spec-ch4-09.md` |
| 7 | 狭い窓で開いたときのパレットの最小化 | 表 T-449 の `IMPS-2092`（新）、`IMPS-1837`、`FR-053` の RATIONALE | `docs/spec/spec-ch4-10.md` |
| 8 | 設定値 2 つ | 表 T-206 の `S-648`・`S-649`（新） | `docs/spec/_source/settings.json`（`npm run gen:settings` で `_assets/tbl-settings.md`） |
| 9 | 持ち主の役目 | 表 T-075 の `UF-104`・`UF-108` | `docs/spec/spec-ch5-01.md` |
| 10 | 場面 `SCN-140`〜`SCN-143` | UC-007 | `docs/spec/08-10-test.md` |
| 11 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

## 2. 影響（`impact.py` と `induced.py`。7 節に再現の手順）

PR の本文に、直す前と後の数を書く。

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| `IMPS-1837` の「既定を最小化していない状態にすること。」 | 「既定を最小化していない状態にすること —— 頁を開いたときの例外は `IMPS-2092` が持つ。」 |

ほかは足すだけで、消す文は無い。

## 4. 数

新しい行 8（`IMPS-2087`〜`IMPS-2092`、`S-648`・`S-649`）、直した行 4（`IMPS-1837`・`HS-9`・`UF-104`・`UF-108`）、直した RATIONALE 2（`FR-051`・`FR-053`）、新しい場面 4。

## 5. 試験（Implementer と Verifier へ）

- `SCN-140`・`SCN-141`・`SCN-142` —— e2e は、ページの領域の大きさを変えて代わりにできる（`bgqa71/probe/window.cjs` の形）。Edge の実機の 500 % は、使い捨てのプロファイルの `Default/Preferences` の `partition.default_zoom_level` を書いてから起動する（`CR-903` の 5 節と同じ）。
- 単体試験で、`Header Commands` の上の `wheel`（`deltaY` だけ・`shiftKey`・`ctrlKey`）が、並びの `scrollLeft` を変えるか変えないかを確かめる。溢れていない並びでは、ホイールの既定動作を止めないことも確かめる。
- 単体試験で、`App Header` の中身を書き直した後も `scrollLeft` が保たれ、届く範囲の端に寄ることを確かめる。
- `SCN-143` —— 単体試験で、パレットの帯の大きさ（`IMPS-2085` の知らせ）と `Task Group Lanes` の矩形を与え、`S-200` が最小化に決まる境（20 % の前後と、窓の下端を越える場合）を確かめる。開いた後の `resize` で `S-200` が変わらないことと、最小化していない形が 1 フレームも出ないことも確かめる。

## 6. 検査の赤と、統合役に頼む基準線

PR の本文に書く。本 CR は基準線に行を足さない。検査 97（below-unbuilt）は、新しい行のコードがまだ無いので上がる —— `CR-903` と同じく、基準線は上げず、コードの波を待つ。

## 7. 再現の手順

```bash
bash .claude/skills/spec-graph-check/check.sh                  # 直す前と後
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py FR-051 FR-053 FR-101 T-447 T-449 T-341 T-206 IMPS-1837 HS-9 UF-104 UF-108
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-447 T-449 T-206
```

## 8. 台帳に書いてほしい文（Integrator へ）

- `handoff.md`: 「`CR-904`（狭い窓・500 % の 4 件）の仕様を当てた。コードの波（`Header Commands` の並びを送る・濃淡・題に残す幅・開いたときのパレットの最小化）が次」
- `defects.md`（新しい行を 4 つ。コードの波が閉じる）:
  - 「`Header Commands` が `App Header` の帯の外で切れ、押せない（BGQA71 の r4。幅 640 CSS px 以下、500 % 相当で 27 個のうち 18 個）。`CR-904` のコードの波が直す（`IMPS-2087`〜`IMPS-2090`、`app-header-drawing.ts`・`dom-screen-surface.ts` の `STYLE.appHeader`）」
  - 「幅 731 CSS px 以下で `Project Title` が見えなくなる。`CR-904` のコードの波が直す（`IMPS-2091`・`S-648`）」
  - 「高さ 209 px 以下の窓で、`Command Palette` が窓の下にはみ出す。`CR-904` のコードの波が直す（`IMPS-2092`）」
  - 「小さい窓と倍率 200 % 以上で、`Command Palette` が図の領域の 25〜60 % を覆う。`CR-904` のコードの波が直す（`IMPS-2092`・`S-649`）」
- `rulings.md`: 本 CR の 0 節 ④ の 6 つを、オーナーが覆してよい BOSS-Coordinator の決めとして 1 行に（オーナーが夜に見る）。
