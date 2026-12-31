# CR-971 —— 材料と費用の割当の量を元の値のまま書き戻し、人の割合の配分に数えない

> 状態　下書き。オーナーの答え（BGQA164）を待つ。答えが出るまで取り込まない。
>
> 根拠　不具合 `DFC-4190`。GRS は、材料資源の割当を人と同じに数え、「期間 × 割合」の時間を `Assignment/Work` に書く。MSPDI は、材料資源の割当の `Work` に使う量を書くので、量が変わる。
>
> 土台　PR 350 の頭 `6a14fced5`（CR-964）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-004` —— 外部 WBS マスタとの往復。材料と費用の資源を持つファイルを往復したとき、材料の量と、人の割合と作業時間が変わらない。

### ② レビュー観点のどの条項を当て、何が出たか

- R1a（要求の完全さ）—— `EX-14` は「現在の担当の人数」と書き、材料資源と費用資源を数えるかを書いていなかった。`EX-38` は、材料資源の `Work` が量であることを書いていなかった。
- R1b（要求どうしの矛盾）—— `IMPS-878` は全行の `Work` を読む時に除く。除くと、`EX-38` が書き戻す量が無くなる。
- NDD の OKPN と OMPV（R2）—— GRS JSON の列は足さず、変えない。材料の量は、割当の `grs.passthrough` の `Units` と `Work` だけが持つ。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— 作業資源でない担当は、`Resource.type` が 0 の担当と、`isCostResource` が真の担当とする。`type` の無い担当は、今までどおり人に数える。
- 決定 2 —— タスクの期間を変えても、材料の量は変えない。MS Project には、期間に比例する量（1 日に 10 など）もある。GRS は 2 つを見分けず、元の量を書く。
- 決定 3 —— 実績の量は、量に、期間に対する実績の期間の比を掛ける。
- 決定 4 —— `Units` と `Work` の原値が無い材料の割当（GRS で材料を付けた場合と、CR-961 の後の版が保存した GRS JSON）は、`Units` に 1 を書き、作業時間を書かない。

### 持ち主に問うこと（BGQA164）

- `BGQA156` の「作業時間は読み込む時に消す」に、材料と費用の割当の例外を作ってよいか。

### 残る限界

- 費用の金額と単価は、`BGQA156` のとおり書き戻さない。費用資源の割当は残るが、金額は残らない。
- MS Project が材料の量をどう書くかは、MS Project が書いたファイルではまだ確かめていない。

---

## 1. 対応

| 所 | 変えたこと |
| --- | --- |
| `spec-ch4-13.md` の `EX-14`・`EX-38`・`EX-52`・`IMPS-878` | 上の決定を書く |
| `spec-ch5-01.md` の `UF-273`、`erd.json` の `DV-15`・`DV-22`〜`DV-24` | 同じ決定を写す |
| `_source/mspdi-read-omissions.json` とスキーマ | `Assignment` の `Units` と `Work` に `isKeptForNonWorkResource` を付ける |
| `08-10-test.md` | `SCN-706`〜`SCN-708` を足す |
| `mspdi-codec.ts`・`mspdi-tasks.ts`・`mspdi-progress-writing.ts`・`read-omissions.ts` | 読み込みと書き出し。`writtenAssignmentColumns` は `mspdi-tasks.ts` に移した（`mspdi-codec.ts` が 1,000 行を越えるため） |
| `tools/grs-json-converter/` と変換ページ | 古い文書の材料と費用の割当に `Units` と `Work` を残す |

### 1.1 PR 350 の確かめで出た低い指摘 2 件（CR-964）

- `summaryContactOf` は、`omittedRows` に当たる割当を数えない。2.0.0 の GRS JSON に、要約タスクを指す `-65535` の割当だけが残るとき、要約タスクの `Contact` が消えていた。
- `SCN-705` の「GRS は変換した文書を開く」を見る試験を足した。

### 1.2 数の見込み

要求 0、表 0、図 0、表の行 0、場面 3。画面の言葉・設定値・命令・`Agent API`・GRS JSON のキーと説明の変更は 0。

### 1.3 新しい ID が空いていること（2027-01-01、新しい順に 40 本の枝で測った）

- `CR-971`・`DFC-4190`・`SCN-706`〜`SCN-708` —— 0 件。番号の `CR-971`・`DFC-4190`・`BGQA164` は BOSS-Coordinator が渡した。

## 2. 名の対応（NDD）

外に出る名は足さない。画面の言葉は変えない。

## 3. 場面と試験

| 場面 | 試験 |
| --- | --- |
| `SCN-706`・`SCN-707` | `tests/contract/cr-971-material-and-cost-assignments-keep-their-amount.contract.test.ts` |
| `SCN-708` | `tests/unit/grs-json-converter/mspdi-omissions.test.ts`・`alpha-to-beta.test.ts` |

仕様の文を引く試験 `tests/unit/cr-654-at-82-fr-054-ex-13-ex-14-the-one-off-exception-and-assignment-units.test.ts` は、`EX-14` と `DV-15` の新しい文に合わせた。見る事は減らしていない。
