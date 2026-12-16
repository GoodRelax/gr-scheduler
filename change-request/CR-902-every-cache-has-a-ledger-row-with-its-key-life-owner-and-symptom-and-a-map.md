# CR-902 —— キャッシュの全数を台帳に書き、鍵・作る時・捨てる時・持ち主・上限・壊れた時の症状と図を持たせる

> 状態: ⭐ **仕様を当てた（コードはまだ —— コメントの付け替えの波が残る）**。 —— 2026-12-16、Projects の Designer のスレッド（枝 `claude/project-thread-h413ux`、develop `94620bef` から）。
> 起こり: オーナーの問い（2026-12-15）「キャッシュについて仕様書にどこまで書くべきか。どこまで書いたのか。実装仕様や設計には図付きのキャッシュの仕様を書くべきではないか。初見のエンジニアや AI がコードと仕様書を見たときを想定しろ」。棚卸し（`/mnt/project-files/cache-spec-inventory/cache-spec-inventory.md`）と GQA BGQA73（`docs/development-records/owner-qa/goodrelax-qa-b73-cache-spec.md`）。
> オーナーの答え（BGQA73、2026-12-16）: 問 1 は a（台帳にキャッシュ 19 個とキャッシュではない物 8 個の全部を載せる）。問 2 は a（β の前に新しい `NFR` を足さない。レビュー観点 R5 の上限は台帳の「上限」の欄で満たす）。裁定の番号は、統合役が `rulings.md` に書くときに振る。
> 当てる方針: `JDG-2071`（仕様書が正）。画面の語・`GRS JSON`・`Agent API`・MCP の名を作らず、変えない。コードの振る舞いを変えない。
> 新しい ID: `CR-902`、表 T-071a・表 T-071b、行の頭字 `CE`・`NC`、行 `CA-5`〜`CA-7`・`CE-1`〜`CE-19`・`NC-1`〜`NC-8`・`IMPS-2082`・`IMPS-2083`、図 `F-046`〜`F-048`、UID `DOC-FIG-CACHES`。2026-12-16（UTC 18:56 ごろ）に develop `94620bef` と、リモートの枝 `claude/*` のすべてで `git grep` して測った —— CR は `CR-901`、`IMPS` は `IMPS-2081`、図は `F-045` まで使う。
> 測った命令: `for r in $(git branch -r | grep -v HEAD); do git grep -ohE 'CR-9[0-9]{2}' $r -- docs change-request; done | sort -t- -k2 -n -u | tail -1` と、同じ形で `'IMPS-20[0-9]{2}'` と `'図 F-0[0-9]{2}'` を `docs/spec` に。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-003`（ぬるサク）を守る作りを、初見の人が読めるようにする。キャッシュは速さのために置くが、鍵と捨てる時を誤ると古い絵や古い答えを見せる。仕様が 4 個しか数えていなかったので、残りの 15 個は、コードを読まないと鍵も捨てる時も分からなかった。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R2.20**（何をキャッシュするかが 5.6 に記録されているか。暗黙のキャッシュが見落とされていないか）、**R2** のキャッシュ方針の 4 点、**R5**（キャッシュに上限があるか）、**R1b**（文の決まり・重複と競合・親が子の ID を持たない）。

- 出たこと（R2.20、全数）: 表 T-071 の `CA-1` が数えるのは 4 個だった。コードには、フレームをまたいで持つ物が 16 個、1 回の計算の中だけで持つ物が 3 個あった（棚卸しの 1 節）。⇒ 表 T-071a に 19 行を書いた。`DFC-2540` の 3 個（ズームの入口が端か・親タスクの解き・3 つの表の表示の列）は `CE-6`・`CE-8`・`CE-9` である。
- 出たこと（R2、4 点の置き場）: 4 点が 表 T-071 の `CA-1` の ①〜④、`IMPS-2071`、`IMPS-2081` の 3 か所に散っていた。⇒ 1 個に 1 行の台帳に集め、`IMPS-2071`・`IMPS-2081` には「持ち越さない」規則だけを残して台帳を指した。`CA-1` の ③・④ の規則は、行を割らずに `IMPS-2082`・`IMPS-2083` へ字を変えずに移した（`決定 3`）。
- 出たこと（R5、上限）: 上限が仕様に無かった（コードの `HELD_ZOOM_X_COUNT = 4` だけ）。⇒ 台帳に「上限」の欄を立て、全行に書いた。`CA-5` に「上限の無いキャッシュを作らない」を ⛔ で書いた（BGQA73 の問 2 の a）。
- 出たこと（R2、キャッシュではない物）: 毎フレーム作り直す物（`ScheduleLayout`・`DrawnGeometry`・そのフレームの依存線）や、文書そのものを、キャッシュと読み違える余地があった（キャッシュの設計図のレビューの 軽-5）。⇒ 表 T-071b に 8 行を書き、なぜキャッシュではないかを書いた。
- 出たこと（R1b、親が子の ID を持たない）: 方針の行（`CA-2`・`CA-4`）が台帳の行の範囲を `CE-2`〜`CE-16` のように指す。方針と台帳は同じ表の組（親子ではなく兄弟）なので当たらないと読んだ。`UF` の行は台帳の行を指し、台帳の行は持ち主の `UF` を指す —— 閉路が出るので、⇒ 2 節で測った。
- 出たこと（R1b、文の決まり）: 主語を `GRS` か持ち主の名にし、指示代名詞を使わず、1 文に 1 つの動作で書いた（規則 07）。
- 出たこと（外に出る名）: 画面の語・`GRS JSON`・`Agent API`・MCP の名は作らず、変えない。⇒ オーナーの裁定は要らない。行の頭字 `CE`・`NC` は仕様の中の名である。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **図を 5.6 に置き、5.5 には置かない。** 5.5（フレームの順）は 表 T-078 と 図の F-0xx を既に持つ。キャッシュの地図はキャッシュの台帳と一緒に読む物なので、台帳の隣に置いた。大きい流れ図（20 個の箱）は規則どおり `_assets/fig-caches.md` に出し、5.6 の本文が 図 F-046 として指す。
2. ⭐ **行の頭字を `CE`（Cache Entry）と `NC`（Not a Cache）にした。** `CA` は方針の行が使い続ける。2 つの頭字は、2026-12-16（UTC 18:56 ごろ）に develop `94620bef` の `row-id-prefixes.json` も、リモートの枝 `claude/*` のどれも使っていなかった。
3. ⭐ **`CA-1` の ③（下の絵を組み直す契機 ⓐ・ⓑ）と ④（ズームの入口が端か）の規則を、字を変えずに `IMPS-2082`・`IMPS-2083` へ移した。** 台帳の 1 行は 1 個のキャッシュの要約であり、長い規則は実装仕様に置く。`published-entries.json` の 7 か所と、契約の試験 `cr-740-ca-1-…` は新しい置き場を指すように付け替えた（試験の期待する文は変えていない）。
4. ⭐ **`CA-1`〜`CA-4` の番号を残し、意味を方針の 4 点（何を・無効化・古さ・同時失効）に揃えた。** `CA-5`（上限）・`CA-6`（持ち主）・`CA-7`（壊れた時の症状）を足した。番号を残したので、`src/` のコメントの `CA-1` は解ける。ただし今の `CA-1` は「何をキャッシュするか」であり、コメントが言いたい個々のキャッシュは `CE-1`・`CE-5` などである —— 5 節のコメントの波で付け替える。
5. ⭐ **`CE-3` に、深さを文書ごとに 1 度だけ選ぶ振る舞い（JDG-3669）を書いた。** 今のコードの振る舞いを書き写しただけで、振る舞いは変えない。
6. ⭐ **`CE-19`（検索の道筋の索引）の持ち主を `UF-178` にした。** 索引を作るのは `UF-177` の関数だが、フレームをまたいで持つのは `UF-178` の作り置きである（`CA-6`: 持ち主は捨てる時を判じるユニット）。
7. ⭐ **`CE-12` の壊れた時の症状に、過去の不具合（パネルが古い中身のまま）を書いた。** 不具合の番号は書かず、症状だけを書いた（仕様は台帳の番号を持たない）。
8. ⭐ **`NFR` は足さない**（BGQA73 の問 2 の a）。図の `traces:` は既存の `NFR-002`・`NFR-003`・`NFR-014`・`NFR-016` を指す。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 表 T-071 を「キャッシュの 4 点」から「キャッシュの方針」（`CA-1`〜`CA-7`）にした | 表 T-071 | `docs/spec/spec-ch5-02.md`（5.6） |
| 2 | 表 T-071a（キャッシュの台帳、19 行・11 列）を足した | 表 T-071a | 同上 |
| 3 | 表 T-071b（キャッシュではない物、8 行）を足した | 表 T-071b | 同上 |
| 4 | 図 F-046（キャッシュの地図）を足した | 図 F-046、`DOC-FIG-CACHES` | `docs/spec/_assets/fig-caches.md`（新） |
| 5 | 図 F-047（1 フレームの中でキャッシュを読む順、sequenceDiagram）と 図 F-048（1 個のキャッシュの一生、stateDiagram）を足した | 図 F-047・F-048 | `docs/spec/spec-ch5-02.md`（5.6） |
| 6 | `ADR-001` の決定と本文の指し先を 表 T-071・T-071a・T-071b に直した | `ADR-001` | `docs/spec/spec-ch5-02.md` |
| 7 | `CA-1` の ③・④ を移した | 表 T-743 の `IMPS-2082`・`IMPS-2083`（新） | `docs/spec/spec-ch4-17.md` |
| 8 | 4 点を台帳へ集め、「持ち越さない」だけを残した | 表 T-743 の `IMPS-2071`・`IMPS-2081` | 同上 |
| 9 | `CA-1` の指し先を台帳の行に直した | 表 T-743 の `IMPS-2051`・`IMPS-2077`・`IMPS-2078`・`IMPS-2080` | 同上 |
| 10 | 持ち主のユニットの行から台帳の行を指した | 表 T-063 の `UT-6`、表 T-075 の `UF-5`・`UF-49`・`UF-71`・`UF-105`・`UF-128`・`UF-161`・`UF-167`・`UF-178`・`UF-182`・`UF-184`・`UF-197`・`UF-198`・`UF-201`・`UF-206`・`UF-230`・`UF-233`・`UF-234`・`UF-240`・`UF-250`・`UF-254` | `docs/spec/spec-ch5-01.md` |
| 11 | 行の頭字 `CE`・`NC` を登録した | — | `docs/spec/_source/row-id-prefixes.json` → `_assets/tbl-row-id-prefixes.md` |
| 12 | 公開の入口の注の `CA-1` を `CE-1`・`CE-5`・`IMPS-2082` に直した（7 か所） | 表 T-064 | `docs/spec/_source/published-entries.json` → `_assets/tbl-published-entries.md` |
| 13 | 契約の試験が読む行を `CE-5`・`IMPS-2082` に付け替えた（期待する文は同じ） | — | `tests/contract/cr-740-ca-1-the-picture-beneath-is-built-again-only-when-what-it-reads-changes.contract.test.ts` |
| 14 | 生成物の数（`source-relations.json`・`test-inventory.md`）を生成器で作り直した | — | `docs/spec/_source/source-relations.json`・`docs/development-records/test-inventory.md` |
| 15 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

- 直した後: `induced.py T-071 T-071a T-071b NFR-002 NFR-003 UF-206 UF-254 UF-161 UF-240 UF-128 UF-184 UF-230 IMPS-2081 IMPS-2071 IMPS-2082 IMPS-2083 ADR-001` —— 種 17 のうち 12 が仕様の物（`IMPS` と `ADR` はグラフの外）、種の間の辺 19、**閉路 1**（大きさ 5: `NFR-002`・`NFR-003`・`UF-206`・`UF-240`・`UF-254`）。
  - ⚠️ 閉路は、`UF` の行が `NFR-002`・`NFR-003` を指し、`NFR` の表が `UF` を指す従来の形である。本 CR は 5 つを 1 度に書いた（1 つの計画・1 回の当て）。
- `impact.py T-071 CA-1 CA-2 CA-3 CA-4`（直す前）—— `CA-1` を指す所は `UF-161`・`UF-167`・`UF-206`・`UF-230`・`UF-240`・`UF-254`・`UT-6`・`IMPS-2051`・`IMPS-2077`・`IMPS-2078`・`IMPS-2080` と `published-entries.json` の 7 か所。全部を台帳の行か `IMPS-2082`・`IMPS-2083` に付け替えた。`CA-2` を指す所は無かった。
- 裁定との突き合わせ: `rulings.md` を `CA-1`・`T-071`・`IMPS-2071`・`IMPS-2081` で grep した。当たるのは `JDG-4686`（BGQA70、b1・b2 は β の後）で、本 CR は b1・b2 を書かない（台帳は今の作りだけを書く）。
- 試験: `tests/contract/cr-740-ca-1-…` が 表 T-071 の `CA-1`〜`CA-4` の文を引く。`CA-1` の ③ の文が `CE-5`・`IMPS-2082` に移ったので、読む行を付け替えた。`CA-2`・`CA-4` の期待の文は、新しい行の同じ句（自分の鍵で失効するキャッシュをフレームの先頭で作り直さない／本行の外）を引く —— 弱めていない。`npx vitest run` で 20 個が通った（6 節）。
- コード: `src/` の 9 ファイル・34 か所のコメントが 表 T-071 か `CA-1`（と `CA-2`・`CA-4`）を指す（`grep -rnoE "CA-[0-9]|T-071" src --include=*.ts | wc -l`）。番号は解けるので検査 42 は緑だが、意味は個々のキャッシュ（`CE-1`・`CE-5`・`CE-6`）である。⇒ 5 節のコメントの波。

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| 表 T-071「キャッシュの 4 点」の `CA-1`（4 個のキャッシュの対象と ①〜④）・`CA-2`〜`CA-4` | 表 T-071「キャッシュの方針」の `CA-1`〜`CA-7`。4 個の中身は 表 T-071a の `CE-1`・`CE-2`・`CE-4`・`CE-5`・`CE-6` へ |
| `CA-1` の ③（下の絵の組み直しの契機 ⓐ・ⓑ） | `IMPS-2082`（字を変えずに移した） |
| `CA-1` の ④（ズームの入口が端か） | `IMPS-2083`（字を変えずに移した） |
| `IMPS-2071` の「1 回の診断の覚えの 4 点」 | 「1 回の診断の覚えを持ち越さない」＋ 表 T-071a の `CE-18` |
| `IMPS-2081` の 4 点の段 | 「索引を計算の中で作って捨て、次の計算へ持ち越さない」＋ 表 T-071a の `CE-17` |

## 4. 数

新しい表 2（表 T-071a・T-071b）、新しい図 3（図 F-046〜F-048）、新しい UID 1（`DOC-FIG-CACHES`）、新しい文書 1（`_assets/fig-caches.md`）。
新しい行 32（`CA-5`〜`CA-7` の 3、`CE-1`〜`CE-19` の 19、`NC-1`〜`NC-8` の 8、`IMPS-2082`・`IMPS-2083` の 2）。直した行 36（`CA-1`〜`CA-4`・`ADR-001`・`UT-6`・`UF` 20 行・`IMPS` 6 行 —— `IMPS-2051`・`IMPS-2071`・`IMPS-2077`・`IMPS-2078`・`IMPS-2080`・`IMPS-2081`）。新しい頭字 2（`CE`・`NC`）。
測った命令: `git diff -U0 docs/spec/spec-ch5-01.md docs/spec/spec-ch4-17.md docs/spec/spec-ch5-02.md | grep -oE '^\+\| [A-Z]+-[0-9]+' | sort -u`。

## 5. コードの波（Implementer へ。振る舞いは変えない）

コメントだけを付け替える。Sonnet 5.5 medium の定型の仕事。

- `src/` の `// Spec:`・`// File:`・`// Why:`・`// Trap:` が指す `CA-1`（と `table T-071 CA-1, carry-over 3` のような句）を、そのコードが持つキャッシュの台帳の行に付け替える: `view-place.ts` → `CE-3`、`beneath-picture-hold.ts`・`beneath-picture-pieces.ts` → `CE-5`・`IMPS-2082`、`drawn-picture-hold.ts`・`schedule-geometry.ts` → `CE-1`、`frame-run.ts` の `runAskedFrame`（ホイールの刻み）→ `CE-1`・`NC-4`、`frame-run.ts` の `zoomEntranceEndsHoldOf`（今は台帳の行を指さない）→ `CE-6`・`IMPS-2083`、`svg-renderer.ts`・`schedule-overlays.ts`・`schedule-task-figures.ts` → `CE-5`。`CA-2`・`CA-4` を指すコメントはそのままでよい（方針の行のまま）。
- `tests/contract/cr-740-stage.ts` のコメントの `T-071 CA-1 (3)` → `T-071a CE-5 (IMPS-2082)`。
- 台帳の行が名指す作り置きのうち、`// Spec:` に台帳の行が無いもの（`CE-7`〜`CE-19`）に、台帳の行を足す。
- ⭐ 付け替えると 検査 97 の below-unbuilt が 2 つ下がる見込み（`IMPS-2082`・`IMPS-2083` に実装が付く）。

## 6. 検査の赤と、統合役に頼むこと

当てる前（develop `94620bef`、本枝の木）は `red: 58` だけ（クラウドに `msedge` が無い）。

当てた後は 7 節の命令で測った赤を PR の本文に書く。本 CR のせいで残る赤は 97 だけの見込み:

- `97`（R1b の追跡の穴の数）: `below-unbuilt: 395 > 393 held`。増えた 2 は、本 CR が足した `IMPS-2082`（実装が無い）と `IMPS-2083`（実装と試験が無い）。どちらも中身は前からコードにあり、コードのコメントが古い `CA-1` を指すだけである。
  ⇒ **オーナーの OK が要る**（`JDG-520`。`CR-896` と同じ形）: 本 CR の仕様をコメントの波より先に develop へ入れ、`below-unbuilt` を 393 → 395 に一時上げ、5 節の波で 393 に戻す。⚠️ 数は develop の動きで変わるので、取り込むときに統合役が `npm run check` の 97 で測り直す。

## 7. 再現の手順

```bash
bash .claude/skills/spec-graph-check/check.sh                  # 直す前と後
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py T-071 T-071a T-071b NFR-002 NFR-003 UF-206 UF-254 UF-161 UF-240 UF-128 UF-184 UF-230 IMPS-2081 IMPS-2071 IMPS-2082 IMPS-2083 ADR-001
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-071 CA-1 CA-2 CA-3 CA-4
npm run gen:check
npx vitest run tests/contract/cr-740-ca-1-the-picture-beneath-is-built-again-only-when-what-it-reads-changes.contract.test.ts
```

## 8. 台帳に書いてほしい文（Integrator へ）

- `rulings.md`（新しい `JDG` 2 行）:
  - 「BGQA73 の問 1 —— a。キャッシュの台帳（表 T-071a）に、フレームをまたいで持つ 16 個と 1 回の計算の中で持つ 3 個の全部を載せ、キャッシュではない物 8 個を 表 T-071b に載せる。指示 —— `CR-902` が仕様に当てた（2026-12-16）。コードのコメントの付け替えが残る」
  - 「BGQA73 の問 2 —— a。β の前に、キャッシュのための新しい `NFR` を足さない。レビュー観点 R5 の上限は、台帳の「上限」の欄で満たす。指示 —— `CR-902` が当てた（2026-12-16）」
- `defects.md` → `fixed-defects.md`: `DFC-2540` を閉じる。「`CR-902` が 3 個を 表 T-071a の `CE-6`（ズームの入口が端か）・`CE-8`（親タスクの解き）・`CE-9`（3 つの表の表示の列）に書き、ほかに漏れていた 12 個も全数で書いた（2026-12-16）」
- `handoff.md`: 「`CR-902`（BGQA73）でキャッシュの台帳（表 T-071a、19 行）と地図（図 F-046〜F-048）を書いた。次はコメントの付け替えの波（`CR-902` の 5 節）。キャッシュの設計図のレビュー（`/mnt/project-files/cache-diagrams-review.md`）の 重-3（`PointerWalk` の行が無い → `CE-7`）・軽-5（`ScheduleLayout` の扱い → `NC-2`・`CE-1`）・参考-6（`UF-167` の上限 4 → `CE-4` の上限の欄）は `CR-902` で閉じた」
- `.claude/skills/spec-graph-check/trace-gaps-baseline.txt`: オーナーの OK が出たら、`below-unbuilt` を 393 → 395（6 節）。
- GQA: `docs/development-records/owner-qa/goodrelax-qa-b73-cache-spec.md` の見出しを ✅ にし、頭を「残 0」にして commit する（答え済みの版は `/mnt/project-files/cache-spec-inventory/goodrelax-qa-b73-cache-spec-answered.md`）。
