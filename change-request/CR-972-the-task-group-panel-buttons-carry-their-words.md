# CR-972 —— タスクグループパネルのボタンは、内部の番号ではなく画面の言葉を名に持つ

> 状態　コードと試験を直した。仕様は変えない。統合役の取り込みを待つ。
>
> 根拠　`CR-966` の後の調べ（2026-12-31）で見つけ、統括の席が直すように頼んだ。オーナーの裁定は要らない —— 新しい言葉を足さず、辞書に在る言葉を使う。
>
> 土台　develop `4d4c4b6cb`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-006` —— ボタンの名を読む道具（支援技術、画面の自動操作）が、押すボタンを言葉で見つけられる。

### ② レビュー観点のどの条項を当て、何が出たか

- R1b（食い違い）—— ほかの面のアイコンのボタンは、`FR-038` の辞書の `label` を名に持つ。タスクグループパネルの 14 種類だけが `IC-93` のような行 ID を名に持っていた。
- R1b —— 支援技術による読み上げは対象外である（表 T-004 の `LM-2`）。この CR は対象を広げない。ほかのボタンの今の持ち方にそろえるだけである。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— 名には、辞書の説明文（`hint`）ではなく短い言葉（`label`）を使う。ヘッダーとコマンドパレットのボタンと同じ持ち方である。

### 扱わないこと

- パネルの頭のボタンとタスクグループごとのボタンの 3 組（`IC-74` と `IC-58`、`IC-78` と `IC-77`、`IC-92` と `IC-90`）は、辞書の言葉が同じなので、名も同じになる。名で見分けるには新しい言葉が要るので、この CR では変えない。
- タスクグループごとのボタンの名に、タスクグループの名前は添えない。添え方の新しい言葉が要る。
- キーボードの `Enter` と `Space` でボタンを押すことは、この CR では扱わない。

---

## 1. 対応

| 所 | 変えたこと |
| --- | --- |
| `src/adapter/screen-renderer/task-group-panel.ts` | パネルの記述に、画面の言語の言葉（`entryNames`）を 14 種類ぶん載せる |
| `src/adapter/screen-renderer/screen-renderer.ts` | `TaskGroupPanel` が `entryNames` を持つ |
| `src/framework/dom-screen-surface/task-group-panel-drawing.ts` | ボタンの `aria-label` に `entryNames` の言葉を書く。画面の言語が変わったときは、行を組み直す |

### 1.1 ボタンの名（言葉はどれも `display-words.json` に在ったもの）

| 行 | 前 | 後（ja） | 後（en） |
| --- | --- | --- | --- |
| `IC-78` | IC-78 | 配下を折りたたみ | Collapse Below |
| `IC-92` | IC-92 | 1 階層展開 | Expand One Level |
| `IC-74` | IC-74 | 配下を展開 | Expand Below |
| `IC-173` | IC-173 | すべて 1 階層折りたたみ | Collapse All One Level |
| `IC-172` | IC-172 | すべて 1 階層展開 | Expand All One Level |
| `IC-93` | IC-93 | 最も浅い段に追加 | Add Top Task Group |
| `IC-106` | IC-106 | すべてのタスクグループを削除 | Delete All Task Groups |
| `IC-58` | IC-58 | 配下を展開 | Expand Below |
| `IC-59` | IC-59 | 親へしまう | Retract Into Parent |
| `IC-77` | IC-77 | 配下を折りたたみ | Collapse Below |
| `IC-90` | IC-90 | 1 階層展開 | Expand One Level |
| `IC-82` | IC-82 | タスクグループを削除 | Delete Task Group |
| `IC-91` | IC-91 | 配下に追加 | Add Below |
| `IC-60` | IC-60 | ピン止め | Pin |

### 1.2 数の見込み

要求 0、表 0、図 0、表の行 0、場面 0。設定値・命令・`Agent API`・GRS JSON・画面の言葉の変更は 0。

## 2. 影響

`docs/spec` に触れない。画面の見た目とツールチップは変わらない。

## 3. 名の対応（NDD）

外に出る名は足さない。内側の名は 2 つ足す —— `TaskGroupPanelEntryNames`（パネルのボタンの名を持つ型）と、その中の `entryNames`（行 ID から言葉を引く表）。

## 4. 場面と試験

```gherkin
Scenario Outline: タスクグループパネルのボタンは、画面の言語の言葉を名に持つ
  Given 画面の言語が <言語> で、タスクグループが在る
  When GRS がタスクグループパネルを描く
  Then 表 T-109 のタスクグループパネルのボタンは、どれも辞書の <言語> の言葉を名に持つ
  Examples:
    | 言語 |
    | ja   |
    | en   |
```

試験は `tests/contract/cr-972-the-task-group-panel-buttons-carry-their-words.contract.test.ts` である。

## 5. 統合役に書いてほしい台帳の文

- `changelog.md` —— タスクグループパネルの 14 種類のボタンは、行 ID ではなく辞書の言葉を名（`aria-label`）に持つ（`FR-038`、`CR-972`）。
