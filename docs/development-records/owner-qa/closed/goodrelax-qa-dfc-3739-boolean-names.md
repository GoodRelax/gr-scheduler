# BGQA27（閉じた） —— 中の真偽の名を基準に合わせる（DFC-3739、作る席から、2026-12-06）

🔄 *2026-12-12 閉じた（JDG-4597）: 問いはどれも `rulings.md` に記録済みか、済んだ手順で要らなくなった。残る問いは無い*

> 「回答:」の後ろに答えを書いて保存し、1 行目の BGQA27 を切り取ってください。
> 凡例: ❓回答待 ✅回答済 🔄変化点 ★強調(ユーザー専用)

書き手: Projects のスレッド「内部の真偽の名を基準に合わせる」（作る席）。調整役の指示で書いた。
前提: BGQA19 問 27-3 の答え a（`JDG-4481`。真偽の名は、主語の後に置くと真のときに正しい文になる述語にする）。
残 2（❓ で検索）

***

## 決定事項

| 問い | 決まったこと | 裁定 |
|:---|:---|:---|
| 中の名の直し方 | 一覧（`agent-api-boolean-renames.tsv`）の 29 個のうち 27 個を、この PR で直した。`canWriteOver` は CR-851 で直し済み。外に出る名は 0 件変えていない | 作る席（中の名なので席が決める） |
| 意味を読んで付けた名 | `hasPersonsHideBelow` → `hasPersonHiddenTaskGroupBelow`、`hasPlanEndsOnOneDay` → `isPlanOnOneDay`、`followScreen` → `followsScreenFiltersAndSort`（Agent API のフラグと同じ語）、`leftRight`・`topBottom` → `hasLeftRightPair`・`hasTopBottomPair`（入れ物の `hasSideHandles` は真偽でないので `sideHandles`） | 作る席 |
| 一覧と違う名にしたもの | `predecessor`・`successor`（依存の線のどちらの端が見えているか）を、一覧の `isPredecessor` ではなく `isPredecessorEndSeen`・`isSuccessorEndSeen` にした。`isPredecessor` は「その端が先行である」と読めてしまう | 作る席 |

***

## QA

### ❓ 問 1. 取次の設定の名 `confirmBeforeOverwrite` を基準に合わせるか

**場面:** GRS Relay（MCP の取次）には、利用者が Claude Desktop の拡張の設定で選ぶ「上書きの前に確認する」の入切がある（既定は入。`JDG-2761`〜`JDG-2763`、設計書 `design-mcp-relay.md` の 263 行目）。

- **今の名:** 拡張の設定のキーが `confirmBeforeOverwrite`。取次の起動の引数も `--confirmBeforeOverwrite`。中のコードの名も、同じ `confirmBeforeOverwrite`。
- **基準との差:** 動詞の原形なので、命令文にしか読めない。基準の 4 つの形では「呼ぶ側が振る舞いを選ぶフラグ」に当たり、`confirmsBeforeOverwrite`（取次は上書きの前に確かめる）になる。
- **この PR で変えなかった理由:** 設定のキーと引数は外に出る名である。中の名だけ変えると、1 つの物に 2 つの語が付く（P-4）。だから中の名も今のまま残した。
- **変えたときに起きること:** すでに入切を「切」にしていた人の設定は読まれなくなり、既定の「入」（上書きの前に確かめる）に戻る。安全な側に倒れる。β 版の前なので、利用者はまだ少ない。

| 案 | 中身 | 変わること |
|:---|:---|:---|
| **a（推奨）** | β 版の前に、別の CR で外の名（拡張の設定のキー・起動の引数・設計書）と中の名を、そろって `confirmsBeforeOverwrite` にする | 基準の例外が 0 になる。「切」にしていた人は、一度だけ設定し直す |
| b | 外の名は今のまま凍結し、中の名も外に合わせて今のまま。基準の例外として 1 行記録する | 何も変わらない。基準に例外が 1 つ残る（`JDG-4480` の「例外の無い 1 本の基準」に反する） |
| c | 中の名だけ `confirmsBeforeOverwrite` にする | 1 つの設定に 2 つの語が付く（P-4 に反する）。推さない |

回答:a

***

## ❓ 自由

回答:
