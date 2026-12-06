# CR-873 —— 透かしを薄く・大きくし、暗いテーマだけ今の濃さを保つ

> 状態: ⭐ **仕様とコードを当てた** —— 2026-12-06、Projects のスレッド「透かしを薄くしても機械で読めるか確かめる」（枝 `claude/project-thread-o842mh`、PR 26。develop `b2473bb2` を取り込んだ上）。
> 当てる裁定: BGQA31 の問 1 と問 2 の答え（持ち主 2026-12-06）。JDG の番号は統合役が台帳に記録するときに付ける。
> 測った中身: `studies/87-watermark-machine-readability/README.md`（濃さ 9 段 × 字 4 段 × 明暗、Web 会議を模した劣化 5 通り、日時を変えて 2 回）。
> 新しい ID: `S-640`（表 T-207）と `WM-15`（表 T-242。GT-2 #52 の赤を受けて足した。`WM` の最大は develop でも開いている PR の枝でも `WM-14`）。2026-12-06 に develop `b2473bb2` と開いている PR の枝（PR 23・25・27・28・29・30）で測った: S の最大はどれも `S-639`（`grep -o '"id": "S-[0-9]*"' docs/spec/_source/settings.json`、PR は `gh api .../pulls/<n>/files` の `settings.json` の差分）。CR の番号は、開いている PR が `CR-869`〜`CR-872` を使うので `CR-873`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「透かし」「S-102」「watermarkOpacity」「S-221」で引いた）

| 裁定・記録 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| BGQA31 の問 1 | 「aとbの間。 文字を大きく。 ダークモードだけ今のコントラストにする。 とにかくWeb会議でキャプチャーされてもぎりぎり分かるラインを狙え。」（a は濃さ 0.04・字 25.9px、b は濃さ 0.06・字 25.9px） | 本 CR が当てる |
| BGQA31 の問 2 | 「b ってか確かめる方法がないし。 一旦提案通りでベータ版を出すよ。」（本物の Web 会議と Windows の書体では確かめない） | 本 CR は模しの測りだけで値を決める |
| BGQA21 の問 5 | 「d」と、もう一段薄くできないか・字を 1 段大きくすれば Web 会議の後も機械で判別できないかを別のスレッドで確かめよ | 確かめた結果が study 87。`WM-1` の 2 文目を消す方は `CR-870`（PR 27）が当てる |
| 利用者の裁定 2026-09-04（`tests/contract/fr-020-...` の注） | 透かしは「ぎりぎり判別できる」濃さにし、読ませる濃さにはしない | 生かす —— 判別するのが人の目でなく機械であることを `WM-14` に足した |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-007`（証跡）。透かしは撮られたときの証跡（`LM-1`）であり、いまの値（濃さ `0.06`・字 21.6px）は「測って決めた値ではない」（🔎）ままだった。study 87 で、Web 会議で共有され受け側で撮られた絵から機械が日時を判別できる線を測り、その線に値を寄せた。目立ちは明るいテーマで下がる（字の 1 画素の色差 CIEDE2000 が、明るいテーマの帯の 2 色の上で 1.82〜1.87 から 1.50〜1.56 へ。どちらも study 87 の `tools/visibility.py` で、描いた絵から測った —— `results/visibility.jsonl`・`results/visibility-light-0.05.jsonl`）ので、日程を読む邪魔も減る。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1**（要求品質）と **`R2`**（規則の在り処が 1 つ）。
出たこと（R1、検証可能性）: `S-102` は「よく見れば分かるが通常は気にならない」を狙うとだけ書き、何で確かめるかが無かった。狙いを「Web 会議の後に機械がぎりぎり判別できる」に替え、測った条件（1280 × 720 の H.264 と JPEG）を値の行の備考に書いた。
出たこと（`R2`）: 明暗で濃さを分ける規則は `FR-020` の `WM-14` が持ち、値は 表 T-207 の `S-102` と `S-640` が持つ。値の行の備考は規則を書き写さない（`S-102` の「⛔ その規則は `FR-020` が持つ」を `S-640` にも置いた）。
出たこと（OKPN / OMPV、`R2`）: 足した値の要素は `S-640`（暗いテーマの透かしの濃さ）1 つ、値を変えた要素は `S-102` と `S-221`。OKPN: `S-640` は濃さ（0 から 1 の数）の 1 種類だけを取り、`S-102` も同じ。鍵の名 `watermarkOpacity` は `S-102` の 1 行だけが持ち、`S-640` は鍵の名を持たないので、1 つの名前が明と暗の 2 種類の値を取ることはない。OMPV: `S-102` の値は明暗テーマが `'dark'` でないときの濃さ、`S-640` の値は `'dark'` のときの濃さで、1 つの値が両方の意味を持たない。`S-221` は係数（字の大きさ ÷ エクスポートする絵の幅）の 1 つの意味のまま。
出たこと（整合）: `S-131`（実績ダミーの濃さ）は「狙いも適合範囲の外し方も `S-102` と同じ」と書いていた。`S-102` の狙いが替わるので、`S-131` には元の狙いの文をそのまま移し、外し方だけ `S-102` を指すようにした。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **「aとbの間」を、明るいテーマの濃さ `0.05` と読んだ。** 間の 0.045 も測り、`0.05` と同じく 1280 × 720 の H.264 と JPEG の後に 2 回とも 14 桁を全部読めた。より薄い 0.045 にせず `0.05` にしたのは、問 2 で本物の会議と Windows の書体（Yu Gothic UI は線が細い）で確かめないと決まったので、1 段ぶんの余裕を残すためである。
2. ⭐ **「文字を大きく」を、1 段（1.2 倍、`S-221` を `0.0135`、1920 幅で 25.92px）と読んだ。** a と b の字の大きさであり、study 87 で 2 段・3 段は、繰り返しの間隔（`S-222`）が字に比例して広がり、繰り返しの数が減るので、1 段より良い場面と悪い場面が混ざった。
3. ⭐ **「ダークモードだけ今のコントラスト」を、暗いテーマの濃さを今の `0.06` のまま保つことと読み、新しい行 `S-640` に置いた。** インクの色（`S-223`、`S-148` を継ぐ）は替えない。濃さの行を 1 つ足すほうが、`S-223` の「読む字と同じ色」の理由を崩さずに済む。
4. ⭐ **新しい行 `S-640` の名は日本語だけ（「暗いテーマの透かしの濃さ」）にし、コードの鍵の名を作らない。** 外に出る名（`GRS JSON`・画面の語・`Agent API`）は増えない。生成した定数 `WATERMARK_MARKS['S-640']` で読む（`S-220`〜`S-222` と同じ形）。
5. ⭐ **用語集の `K-101`（`watermarkOpacity` ＝「透かしの濃さ」）は替えない。** 鍵は明るいテーマの濃さだけを持つことになるが、鍵の名と語は外に出たものであり、意味の狭まりは `S-102` の備考が書く。
6. ⭐ **明暗テーマが `'dark'` でないときは、単色のテーマでも `S-102` を使う。** 単色かどうかは濃さを分けない（`svgFromSchedule` の `dark` が判じる）。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 濃さ `0.06` → `0.05`。🔎 を外す（測った）。備考: 暗いテーマは `S-640`、狙いは Web 会議の後に機械がぎりぎり判別できる濃さ、測った条件と結果 | 表 T-207 の `S-102` | `docs/spec/_source/settings.json` |
| 2 | 新しい行: 暗いテーマの透かしの濃さ `0.06`（下限 0.02・上限 0.30） | 表 T-207 の `S-640` | 同 |
| 3 | 字の大きさの係数 `0.01125` → `0.0135`。備考の古い実測（21.6px・18px、係数は変えない）を、1 段大きくした理由と実測に替える | 表 T-207 の `S-221` | 同 |
| 4 | 備考に `S-221` が `0.0135` のときのラベルの幅と間隔を足す | 表 T-207 の `S-222` | 同 |
| 5 | 「狙いも … `S-102` と同じ」を、外し方だけ `S-102` を指し、狙いは元の文を持つ形に | `S-131` | 同 |
| 6 | 備考の濃さの指し先に `S-640` を足す | 表 T-236 の `S-223` | 同 |
| 7 | 濃さの指し先に「暗いテーマでは `S-640`」を足す | `FR-020` の STATEMENT | `docs/spec/spec-ch4-13.md` |
| 8 | 生成した定数として読む濃さに `S-640` を足す | `FR-020` の 表 T-242 の `WM-13` | 同 |
| 9 | 判別するのは機械である（Web 会議で撮られた絵から判別できればよい）、と、明暗テーマで `S-640` と `S-102` を分ける 2 文と理由。持ち主の「ぎりぎり分かる」に合わせ、「人の目に見えなくてもよい」とは書かない | 同 `WM-14` | 同 |
| 10 | 濃さの指し先に `S-102` と `S-640` | `LM-13` | `docs/spec/spec-ch1-3.md` |
| 10a | 新しい行: 透かしの層はポインターの出来事を受けない。字を大きくしたので、掴み点や図形の上に字が乗り、押す・引くを横取りした（GT-2 #52 の playwright の赤 2 件: `t-435` の強調の箱の掴み点、`uc-008` の `SCN-29` のドラッグ） | `FR-020` の 表 T-242 の `WM-15` | `docs/spec/spec-ch4-13.md` |
| 11 | `WATERMARK_MARKS` に `S-640` を載せる | 生成器 | `tools/generate_entity_types.py` |

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

```
S-102 を指す要求        1 件: FR-020（ほかに tbl-settings.md の 2 か所 —— S-131 と S-223 の備考）
S-221 を指す要求        1 件: FR-020
FR-020 を指す要求       7 件: FR-110 FR-086 FR-080 FR-025 FR-076 NFR-007 と 1.10 節 —— 濃さと字の大きさの値は引かないので、読むだけで足りる
誘導部分グラフの閉路    1 つ（大きさ 3）: FR-020 LM-13 S-102 —— 3 つとも本 CR で 1 回で書いた
外部契約（GRS JSON・Agent API・画面の語） 変わらない。watermarkOpacity は文書に保存しない（S-102 は表 T-207）
試験が逐語で引く文     tests/contract/fr-020-the-four-values-live-in-the-tables-not-in-src.test.ts の FR_020_LAYS_IT_ON・FR_020_OPACITY_SAME_TREATMENT・FR_020_BARELY_LEGIBLE と、S-221・S-102 の値 —— 本 CR で直した
```

## 3. 消すもの（旧 → 新）

| 消す文 | 置き場 | 後継 |
| --- | --- | --- |
| `GRS` は、透かしを、ぎりぎり判別できる濃さ（表 T-207 の `S-102`）で描くこと | `WM-14` | 1 節の 9（濃さの指し先は明暗の 2 文へ） |
| 実測（出荷ビルド、1920 × 1080、`S-81` の幅 1600）: 画面で 21.6px、エクスポートする絵で 18px。… 係数は変えない。 | `S-221` の備考 | 1 節の 3 |
| ⭐ **薄いほうがよい、が狙いである**。⛔ **測って決めた値ではない** （🔎） | `S-102` の備考 | 1 節の 1 |

## 4. 数（予測 → 実測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数と、検査 12・13・14 の数、検査 27 の `prefixes/rows walked: spec` を、当てる前（develop `b2473bb2` を取り込んだ枝）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |
| rows | +2（`S-640`・`WM-15`） | 3555 | 3557 | 当たり |
| uids | 変わらない | 232 | 232 | 当たり |
| 行 ID の登録簿（spec） | +2 | 5450 | 5452 | 当たり |
| 検査 12 | 0 のまま | 0 | 0 | 当たり |
| 検査 13（助言） | 変わらない | 3 | 3 | 当たり |
| 検査 14（助言） | 変わらない | 105 | 105 | 当たり |

検査の赤: 当てる前は `58` だけ（クラウドに `msedge` が無い）。当てた後は `58`・`66`・`85`。`66` は、`src/` の毎フレームの道（`schedule-overlays.ts`）に触れた CR が `perf-pending.md` に載っていない、という赤で、コミットが入ってから出る。`perf-pending.md` は統合役の台帳なので、6 節の行を統合役に頼む。`85` は、成果物の入力（`src/`）が変わったのに版（`grsAppBuiltAt`・`grsRelayBuiltAt`）が動いていない、という赤で、版の bump は統合役の仕事なので本 CR では動かしていない。検査 11 の重なり（`S-102` と `S-640` の実測の文、`S-640` と `WM-14` の理由の文）は、`S-640` の備考を指すだけの形に直して 0 にした。

## 5. 継ぎ目（コード）と試験

| 置き場 | 直したこと |
| --- | --- |
| `src/adapter/svg-renderer/svg-renderer.ts` の `WATERMARK_MARKS`（生成） | `S-221` `0.0135`、`S-102` `0.05`、`S-640` `0.06` |
| `src/entity/document-model/document-settings/document-settings.ts` の `SETTINGS_CONSTANTS`（生成） | `watermarkOpacity` `0.05` |
| `src/adapter/svg-renderer/schedule-overlays.ts` の `watermarkSvg` | 引数 `isDarkTheme` を足し、濃さを `watermarkOpacityOf`（暗いなら `S-640`、そうでなければ `S-102`）で選ぶ |
| `src/adapter/svg-renderer/svg-renderer.ts` の `watermarkParts` | `svgFromSchedule` の `dark` を渡す |
| `src/adapter/svg-renderer/schedule-overlays.ts` の `watermarkSvg` の外の `<g>` | `pointer-events="none"` を足す（`WM-15`）。SVG ではこの性質が子へ継がれるので、中の `text` もポインターを受けない |
| `tests/unit/cr-873-the-watermark-opacity-follows-the-theme.test.ts`（新） | 暗いテーマで `S-640`、そうでなければ `S-102`、`S-640` が `S-102` より濃いこと、字が `S-221` × 幅であること。`svgFromSchedule` に `themePreference` の `'dark'` と `'light'` を渡し、絵全体の透かしの濃さが `S-640` と `S-102` になること。透かしの層が `pointer-events="none"` を持ち、中に別の値が無いこと（`watermarkSvg` 単体と `svgFromSchedule` の絵全体の両方） |
| `tests/contract/fr-020-the-four-values-live-in-the-tables-not-in-src.test.ts` | 逐語の文と値を新しい仕様に合わせ、`WM-14` の明暗の 2 文と `S-640` の行を確かめる場面を足した |

試験の場面（Gherkin）:

- Given 明暗テーマが `'dark'`、When 透かしを描く、Then 濃さは `S-640`。
- Given 明暗テーマが `'dark'` でない、When 透かしを描く、Then 濃さは `S-102`。
- Given 幅 1920 の絵、When 透かしを描く、Then 字の大きさは `S-221` × 1920（どちらのテーマでも）。
- Given 見る人の明暗の好み（`themePreference`）が `'dark'`、When `svgFromSchedule` で透かし付きの絵全体を描く、Then 透かしの濃さは `S-640`（`'light'` なら `S-102`）。
- Given 透かしが出ている（明暗どちらのテーマでも）、When 透かし付きの絵全体を描く、Then 透かしの層は `pointer-events="none"` を持ち、中の字も別の値を持たない。

## 6. 台帳（統合役に頼む文）

| 台帳 | 行 |
| --- | --- |
| `rulings.md` | BGQA31 の問 1 —— 逐語「aとbの間。 文字を大きく。 ダークモードだけ今のコントラストにする。 とにかくWeb会議でキャプチャーされてもぎりぎり分かるラインを狙え。」（2026-12-06。示した案: a 0.04・25.9px（推奨）／ b 0.06・25.9px ／ c 0.02・25.9px ／ d 今のまま）。読み: 明るいテーマの濃さ `S-102` を `0.05`、暗いテーマは新しい行 `S-640` で今の `0.06`、字の大きさの係数 `S-221` を `0.0135`（1 段大きく）。判別するのは機械。着地先 `S-102`・`S-640`・`S-221`・`WM-14`。状態 適用済（PR 26）。⭐ 当てる席が問わずに決めたこと: `CR-873` の ③ |
| `rulings.md` | BGQA31 の問 2 —— 逐語「b ってか確かめる方法がないし。 一旦提案通りでベータ版を出すよ。」（2026-12-06。示した案: a β の前に手元の PC で本物の会議と Yu Gothic UI で確かめる（推奨）／ b 確かめない）。読み: 本物の Web 会議と Windows の書体では確かめず、study 87 の模しで決めた値で β を出す。着地先 `S-102`（備考に、測った字が Liberation Sans であることを書いた）。状態 適用済（PR 26） |
| `perf-pending.md` | 次の番号で —— `CR-873`（透かしの濃さを明暗テーマで選び、字を 1 段大きくする。毎フレームの仕事の変わり: 透かしを描くときに明暗の真偽で 2 つの定数のどちらかを読むだけ。字が大きくなり繰り返しの間隔も広がるので、描く `text` は 1920 × 1080 で 49 から 36 に減る）／ `088aa8d4` と修正のコミット ／ `src/adapter/svg-renderer/schedule-overlays.ts`・`svg-renderer.ts` |
| `defects.md` | 無し |

## 7. 測り方の再現

```bash
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py S-102
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py S-221
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py FR-020
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py S-102 S-221 S-222 S-223 S-131 FR-020 LM-13 T-207 T-242
grep -rn "S-102\|S-221\|watermarkOpacity\|WATERMARK_MARKS" docs/spec src tests
# 値の測り: studies/87-watermark-machine-readability/README.md の「作り直し」
GRS_WATERMARK_SIZES=0.0135 GRS_WATERMARK_OPACITIES=0.05,0.045 studies/87-watermark-machine-readability/tools/run-all.sh /tmp/grs-wm-b31-1 "user 2026-12-06T09:10:35Z"
GRS_WATERMARK_SIZES=0.0135 GRS_WATERMARK_OPACITIES=0.05,0.045 studies/87-watermark-machine-readability/tools/run-all.sh /tmp/grs-wm-b31-2 "user 2027-03-18T14:52:07Z"
```
