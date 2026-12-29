# CR-949 —— 完了率を日付から数え、MSPDI の進捗をタスクごとに控える

> 状態: 仕様だけを当てた。実装と試験は別の作業で行う。  
> 根拠: 2026-12-29、持ち主の裁定（`_cr949-draft.md` の付録 A・B）。  
> 新しい ID: `CR-949`、表 T-762〜T-764、`MR-5`〜`MR-8`、`EX-21`〜`EX-43`、`RS-118`・`RS-119`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-004` —— `GRS` が日付から進捗を数えても、編集していないタスクは交換相手が書いた進捗のまま往復する。
- `CH-8` —— 人と AI が同じ日付とカレンダーから同じ完了率を読む。

### ② レビュー観点のどの条項を当て、何が出たか

- R1b —— `FR-012` と `FR-021` の両方を満たすため、完了率の計算と、エクスポートする値の選択を分けた。
- R2 の OKPN・OMPV —— ファイルの字と `GRS` の値を別の控えにした。要素が無かったことと値が 0 だったことを区別する。
- R4 —— 表 T-762 にインポートの規則を値ごとに 4 行にまとめた。
  進捗ステータスの判別順は表 T-019a に残した。

### ③ 持ち主に問わずに決めたこと（覆してよい）

- `GRS` は、`ActualFinish` があるタスクには `stop` を補わない。
- 端数の分は四捨五入する。稼働時間の境界では `IMPS-421` を当てる。
- 2 つの通知は `U-62` に並べる。件数は受け付けたタスクを理由ごとに 1 回ずつ数える。

## 1. 目的

`MSPDI` を読んだ直後だけ、ファイルの完了率（`PercentComplete`）が日付から数えた完了率に勝っていた。
日付を変えずに `GRS JSON` へ保存して開き直しても、完了率が変わり得た。
持ち主は `JDG-1196` の `MSPDI` の扱いを改めた。`GRS` は常に日付から完了率を数える。

## 2. 決めたことと、表を分けた理由

### 表 T-762 —— インポート

交換相手は完了率（`PercentComplete`）だけを書き、実績の開始や止まりを書かないことがある。
`GRS` は、`ActualStart` が無く、完了率（`PercentComplete`）が 1 以上のときだけ、予定の開始日で `actualStart` を補う。
`GRS` は、`Stop` が無く、`actualFinish` が空で、`actualStart` が決まっていれば、完了率（`PercentComplete`）の値や有無にかかわらず `ActualDuration` から `stop` を補う。
`GRS` は、`ActualDuration` が無い場合に限り、1 以上の完了率（`PercentComplete`）から `stop` を補う。
`GRS` は、完了率（`PercentComplete`）が 100 でも実績の終了を補わない。
`GRS` は、中断の明示を表 T-019a の順で判じる。
`RS-118` は日付を補った事実を、`RS-119` はファイルの完了率（`PercentComplete`）と実績の終了の組を告げる。
日付を補った結果、完了率が変わっても、`RS-119` の件数は変わらない。

### 表 T-763 —— 進捗の変更の判別

`GRS` は、`MSPDI` から作った `Task` だけに `grs.mspdiImport` を保存する。
`progressInMspdiFile` は書き戻す字を持つ。`grsProgressAtImport` は比較する値を持つ。
ファイルの字と今の値を比べると、インポートで補った日付や数え直した完了率が編集に見える。
編集の履歴で判じると、元の値へ戻したタスクまで変更ありになる。

人と AI の編集は日付・マイルストーン・再開の値で分かる。
カレンダーの編集は、日付が変わらなくても完了率か実績の稼働時間を変え得る。
丸めた完了率が同じでも実績の稼働時間が変われば `ActualDuration` を作り直す必要がある。

予定の稼働時間は控えに足さない。
`FR-012` の分母と `DV-8` は端が非稼働日のときに違う長さを数える。
予定の長さだけが変わったときの `Duration` は `EX-12` が受け持つ。

### 表 T-764 —— エクスポート

`GRS` は表 T-763 の判定をタスクとその全割り当てに当てる。
変更なしなら `EX-26`〜`EX-32` は `progressInMspdiFile` から、ほかの対象要素は各 `grs.passthrough` から原値を戻す。`Units` は `EX-14` に従う。

変更ありなら `EX-26`〜`EX-32` に現在の進捗を書く。`PercentComplete` は 100 を超えてもそのまま書く。
経過した稼働時間だけでは担当者の工数や費用は決まらない。`GRS` は計算しない次の値を省く。

- `Task`（`EX-33`・`EX-34`）—— `RemainingDuration`・`PercentWorkComplete`・`PhysicalPercentComplete`。
- `Task` と `Assignment`（`EX-35`・`EX-38`）—— `ActualWork`・`RemainingWork`・`ActualOvertimeWork`・`RemainingOvertimeWork`。
- `Assignment`（`EX-39`・`EX-40`）—— `PercentWorkComplete`・`ActualStart`・`ActualFinish`・`Stop`・`Resume` と、残り・実績・時間外実績の工数の `TimephasedData`（`Type` は順に `1`・`2`・`3`）。
- `Task` と `Assignment`（`EX-42`）—— `ActualCost`・`RemainingCost`・`ActualOvertimeCost`・`RemainingOvertimeCost`。

`EX-37`・`EX-41`・`EX-43` は割り当て自体、`Units`、予定工数・予定費用（時間外を含む）、固定費用とその計上方法、基準計画、予定の `TimephasedData` を保つ。
省いた原値も文書に残し、進捗を復元すれば書き戻す。

`EX-36` は変更ありのタスクまたはその割り当てで、原値が 0 でない `ActualWork`・`ActualOvertimeWork`・`ActualCost`・`ActualOvertimeCost` のいずれかを省いたときに限り、エクスポート後に `RS-77` を 1 回出す。
原値が無い場合、0 の場合、ほかの要素だけを省いた場合は数えない。掲載中の文と次の操作は変えない。

## 3. 控えの扱い

- `GRS JSON` の保存と読み直しで、インポート直後の控えを保つ。エクスポートでも控えを更新しない。
- 命令は控えを書かない。`readDocument` は既定で控えを答えに含めない。
- `#StopCountedFrom` は書かない。以前の文書は従来どおり読み、ファイルの原値を作らない。

## 4. 別の不具合（付録 B.4）

月曜 09:00 から水曜 17:00 まで、1 日 8 時間の予定を考える。
火曜を休みにすると `Duration` は 24 時間から 16 時間に変わる。
日付を編集したときだけ `Duration` を作り直すと、交換相手に 24 時間が戻る。
`EX-12` にカレンダーの編集の 1 文を足した。進捗の変更の判別には加えない。

## 5. 影響する所

- `FR-010`・`FR-011`・`FR-012`・`FR-021`・`FR-057`・`FR-107`・`FR-131`、表 T-005・T-033・T-059・T-233・T-350・T-748・T-762〜T-764、`ADR-004`・`JDG-1196`。
- `DocumentCodec`、完了率と稼働時間の計算、カレンダーの編集、合流、複製、元に戻す操作、保存と読み直し。
- インポートの報告、エクスポートの通知、`Agent API`、GRS CLI、GRS Relay。
- 後続の作業で、スキーマと命令の説明、実装、生成物、互換の判定と試験を合わせる。版の規則は `docs/development-rules/10-versions.md` が持つ。
- 試験は表 T-762 の全組、表 T-763 の各値の単独の変更と復元、表 T-764 の両列、元の要素の有無、通知の 0 件・1 件・複数件・両方、以前の文書、予定の長さだけが変わる例を含める。
- `EX-33`〜`EX-35`・`EX-38`〜`EX-40`・`EX-42` は各要素の有無、数値と工数の 0・非 0、変更時の省略と復元後の書き戻しを試す。同じタスクの複数の割り当てと別のタスクを混ぜる。
- `EX-37`・`EX-41`・`EX-43` は両列で原値を保つことと `Units` の既定値を試す。`TimephasedData` は `Type` が `1`・`2`・`3` の各要素とほかの種類を混ぜ、基準計画の中身も照合する。
- `RS-77` は対象の実績が無い、すべて 0、変更なしのタスクだけに非 0 の実績がある、残りの期間・工数・費用や完了率・日時・`TimephasedData` だけを省く場合に出ないことを試す。
- `RS-77` は対象の 4 要素をタスクと割り当てで 1 つずつ単独で非 0 にして試す。複数の要素・割り当て・タスクが該当しても 1 回だけ出ることを試す。

## 6. 注記

### RS-77 の文（オーナー承認済み 2026-12-29）

- ja — 進捗が変わった {count} 件のタスクで、GRS は実績の作業時間と費用を MSPDI ファイルに書きませんでした。必要なら、MSPDI ファイルを開いたアプリで入れ直してください
- en — GRS left the actual work and actual cost out of the MSPDI file for {count} tasks with changed progress. If you need the values, enter the values again in the app that opens the MSPDI file.
- 件数 {count} を渡すコードと、`display-words.json` の文は、後続の実装の席が合わせる。この CR では文を `display-words.json` に入れたが、`{count}` を渡すコードはまだ無い。
