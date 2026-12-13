# CR-888 —— 左端に寄せた名前の前に、左を指す三角の印を描く

> 状態: ⭐ **仕様を当てた（コードはまだ）**。 —— 2026-12-13、Projects の Designer のスレッド「拡大で消えるタスク名を左端に出す仕様を書く」（枝 `claude/project-thread-kqprnt`、`CR-887` の続き）。
> 当てる方針: オーナーの答え BGQA61 の問 1「a」（2026-12-13 05:05Z に保存。答えは別のスレッドが読み、逐語で「a」と伝えた）。問 2〜5 も「a」で、`CR-887` が推奨の a で書いた行がそのまま当たる。
> 新しい ID: 行 `IMPS-2043` と設定値 `S-646`。2026-12-13 に develop `5feda695` とリモートの枝で引いた —— `IMPS-` は本枝の `IMPS-2042` まで、`S-` は develop が `S-643` まで、ほかの枝が `S-644`・`S-645` を使う。CR の番号は、開いている PR が `CR-884`〜`CR-887` を使うので `CR-888`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖

| 裁定 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| BGQA61 の問 1「a」 | 寄せた名前の前に左向きの小さな三角を付ける | 本 CR が当てる |
| BGQA61 の問 2〜5「a」 | 左端に留まり棒を越えてはみ出す・担当 : 進捗 → マーカー → 名前・ピン止めの帯でも寄せる・掛かる間は描かない | `CR-887` の `IMPS-2035`〜`IMPS-2040` のまま。直さない |
| `JDG-3078` | 寄せた名前の印は、触れる見本を作ってから問う | BGQA61 の見本 `dfc-3397-q1.png` で問うた |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-001` と `GL-002`。左端は「始まり」に見える場所なので、印が無いと、寄せた名前と、そこから始まる形の名前を見分けられない。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**。
出たこと（食い違い）: 印を足すと寄せの幅が変わる。`IMPS-2034` の寄せの幅に印の幅と `S-32` を足し、`IMPS-2035` の並びの注を 印 → 担当 : 進捗 → マーカー → 名前 にした。片方だけ直すと、印と担当の札が重なる。
出たこと（重複）: 印の大きさは新しい比 `S-646` だけが持ち、高さは進捗ステータスマークの径をそのまま使う（期限マークの `S-365`〜`S-367` と同じ形）。
出たこと（文の決まり）: 足した文は主語（`GRS`）と動詞を持ち、代名詞を使わない。
出たこと（OKPN / OMPV、`S-646` に当てた）: `S-646` は 1 種類の値（進捗ステータスマークの径に対する比、0 より大きい数）だけを取り、1 つの意味（寄せた名前の印の幅）だけを持つ。高さは径そのもので、別の値を作らない。期限マークの比 `S-365`〜`S-367` とは名前も意味も分けた —— 同じ 0.5 でも `S-366`（期限マークの矢じりの高さ）を使い回さない。
出たこと（外に出る名）: 画面の語・`GRS JSON`・`Agent API`・MCP の名は作らず、変えない。`S-646` は保存しない値である。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **印の高さは進捗ステータスマークの径、幅は径の 0.5 倍（`S-646`、🔎）。** 見本の三角に近い比である。測って決めた値ではない。
2. ⭐ **印の後ろの隙間は `S-32`（マーカーと名前の隙間）。** 新しい隙間の値を作らない。
3. ⭐ **印は名前と同じ字の色と地の色の縁で描く。** どの地の上でも読める（`IMPS-1725` と同じ理由）。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 寄せた名前の印 | 表 T-444 の `IMPS-2043`（新） | `docs/spec/spec-ch4-09.md` |
| 2 | 寄せの幅に印を足す・並びの注 | 表 T-444 の `IMPS-2034`・`IMPS-2035` | `docs/spec/spec-ch4-09.md` |
| 3 | 指す範囲を `IMPS-2043` まで広げる | `FR-109` の RATIONALE・表 T-273 の注 | `docs/spec/spec-ch4-09.md` |
| 4 | 印の幅の比 | 表 T-206 の `S-646`（新） | `docs/spec/_source/settings.json`（`npm run gen` が `tbl-settings.md` を書く） |
| 5 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

## 2. 影響

```
induced.py（T-273 FR-109 T-444 T-206 T-271 XS-4 S-22 S-31 S-32 S-302 S-646）: 種 11 / 11、辺 15、閉路 1
  大きさ 3 : FR-109 S-646 XS-4
  → 値の行（S-646）が規則を持つ要求（FR-109）を指す作法の閉路である（S-646 を足す前も FR-109 と XS-4 の大きさ 2 の閉路が在った）。
    本 CR は FR-109 の表 T-444 と S-646 を 1 つの計画で 1 度に書いた。XS-4 は読んだだけで変えていない
外部契約（GRS JSON・Agent API・MCP）: 変わらない（S-646 は保存しない）
画面の語: 変わらない
```

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| `IMPS-2034` の「寄せの幅は、`S-31` に、担当と進捗のラベルを出すときはそのラベルの幅と `S-302` を足した幅である。」 | 印の幅と `S-32` を足す |
| `IMPS-2035` の「担当と進捗のラベルは、寄せても 担当 : 進捗 → マーカー → 名前 の順に並ぶ」 | 印 → 担当 : 進捗 → マーカー → 名前 |

## 4. 数（予測 → 実測）

| 数 | 予測 | 当てる前（`CR-887` の後） | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| rows | ＋1（`S-646`。`IMPS-` は数えない） | 3617 | 3618 | 当たり |
| uids | 変わらない | 232 | 232 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |

## 5. 試験（Implementer が足す場面）

```gherkin
Scenario: a pulled name carries a left-pointing mark
  Given a rectangle task "開発フェーズ" whose start is left of the Task Group Lanes
  When the schedule is drawn
  Then a left-pointing triangle is drawn S-31 right of the lanes' left edge
  And its height is the progress marker diameter and its width is that diameter times S-646
  And the name label starts right of the triangle

Scenario: a name that is not pulled carries no mark
  Given a rectangle task whose start is inside the Task Group Lanes
  When the schedule is drawn
  Then no left-pointing triangle is drawn for the task
```

## 6. 検査の赤

`check.sh` の赤は `58 97`。`97` の below-unbuilt は `CR-887` の後の 396 から 397 へ、`IMPS-2043` の分だけ増えた。Integrator に、基準線を 397 へ上げるよう頼む。

## 7. 再現の手順

```bash
python .claude/skills/spec-graph-check/induced.py T-273 FR-109 T-444 T-206 T-271 XS-4 S-22 S-31 S-32 S-302 S-646
bash .claude/skills/spec-graph-check/check.sh
```

## 8. 残すもの（本 CR の外）

- コード: `S-646` を生成器の群に足すのは、読む側と同じコードの波で行う（`tools/generate_entity_types.py` の群は、読む側が無いと使われない定数になり、型検査が拒む。`NOT_STORED_DEADLINE_MARK_SIZES` の注と同じ）。
- 台帳: BGQA61 の答えの行（下書きは PR の本文）。書くのは Integrator。
