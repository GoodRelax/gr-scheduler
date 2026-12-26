---
type: Study
title: ユースケースと src の UseCase の名の対応（B5、22 個へ直した版）
description: 仕様 3.2 のユースケース 22 個の英語の名（見出しの括弧）と、src/use-case の UseCase の対応を表で示す。名は持ち主が BGQA10 で決めた。1 対 1 にする仕事は src の席が持ち、本表は src に触らない。
tags: [anms, use-case, b5, b12]
phase: plan
status: draft
---

# ユースケースと src の UseCase の名の対応

- 作った日: 2026-11-25（B5）。22 個へ直した日: 2026-11-29（第 1 章を当てる席。基は `develop` の `68888546a`）。
- 名は持ち主が決めた: `JDG-4149`（`UC-018`〜`UC-022` を足し、ほかの名は BGQA10 の 3 回目の案のまま）、`JDG-4143`（`UC-015` は `DiagnoseDelay`）、`JDG-3887`（`UC-016`・`UC-017` を分ける）。
- ANMS v0.36 の第 2 章の決まり 1: 「4.2 の UseCase には、同じ英語の名前を付ける。UseCase の名には、接尾辞 `UseCase` か `Interactor` を付けてよい」。
- 今の 1 対 1 の組は 13 個である（`UC-013` は `OPQ-27` で止まり、`UC-011`・`UC-015` は改名の前の名、`UC-016`〜`UC-022` は UseCase を持たない —— 仕様の付録の `OPQ-26`）。数え方: 下の表の「1 対 1 か」が「はい」の行を数えた。契約の試験 `tests/contract/usecase-one-to-one.contract.test.ts` は、はいでない 10 個を待ち（`it.fails`）として数える。

## 1. ユースケースから UseCase へ

| UC | 見出し | 英語の名 | 今の UseCase（`src/use-case/`） | 1 対 1 か |
|:---|:---|:---|:---|:---|
| UC-001 | タスクを置いて期間を決める | PlaceTask | `place-task/` | はい |
| UC-002 | タスクグループを階層で組み立てる | ArrangeTaskGroups | `arrange-task-groups/` | はい |
| UC-003 | タスクの属性を編集する | EditTaskProperties | `edit-task-properties/` | はい |
| UC-004 | タスク間の依存を示す | LinkTasks | `link-tasks/` | はい |
| UC-005 | 実績を記録する | RecordActuals | `record-actuals/` | はい |
| UC-006 | 遅れを見つける | FindDelays | `find-delays/` | はい |
| UC-007 | 見たい範囲を出す | ShowRange | `show-range/` | はい |
| UC-008 | 注記で伝える | AnnotateSchedule | `annotate-schedule/` | はい |
| UC-009 | 秘密の日程を画面に出す | ShowConfidentialSchedule | `show-confidential-schedule/` | はい |
| UC-010 | 外部 WBS マスタとやりとりする | ExchangeWithWbsMaster | `exchange-with-wbs-master/` | はい |
| UC-011 | 文書を保存する | SaveDocument | `save-and-share-document/`（改名の前の名 `SaveAndShareDocument`） | いいえ。名を替える |
| UC-012 | AI エージェントに編集させる | OperateThroughAgentApi | `operate-through-agent-api/` | はい |
| UC-013 | AI と相談しながら日程を直す | ConsultAiOnSchedule | （無い。`OPQ-27`） | いいえ |
| UC-014 | 複数の日程を 1 つにまとめる | MergeSchedules | `merge-schedules/` | はい |
| UC-015 | 遅れの発生源を見つける | DiagnoseDelay | `run-delay-diagnostics/`（改名の前の名 `RunDelayDiagnostics`） | いいえ。名を替える |
| UC-016 | 表示と書式を整える | AdjustDisplay | （無い。`UC-003` から分けた） | いいえ |
| UC-017 | 日程表を画像で配る | ShareScheduleImage | （無い。`UC-011` から分けた） | いいえ |
| UC-018 | 文書を開く | OpenDocument | （無い。初めの文書は `choose-startup-document/`、取り込みは `import-document/` が持つ） | いいえ |
| UC-019 | 暦を決める | DefineCalendar | （無い） | いいえ |
| UC-020 | 日程全体を移す | ShiftWholeSchedule | （無い） | いいえ |
| UC-021 | タスクを探す | SearchTasks | （無い） | いいえ |
| UC-022 | 画像の日程を取り込む | ImportScheduleFromImage | （無い） | いいえ |

## 2. UseCase からユースケースへ（ユースケースの名を持たない UseCase）

| 今の UseCase | 受けるユースケース | 注 |
|:---|:---|:---|
| `AdvanceScreenSession` | `UC-007`、`UC-012` の一部 | 画面の 1 歩を進める器で、1 つのユースケースではない。ユースケースの UseCase から呼ばれる側 |
| `ApplyDocumentChange` | `UC-012`、`UC-013` | 文書の命令を当てる器。`UC-012` の UseCase から呼ばれる側 |
| `ChooseStartupDocument` | `UC-018` の一部（初めの文書） | `UC-018` の UseCase の候補 |
| `EditDocument` | `UC-001`〜`UC-005`・`UC-008`・`UC-016`・`UC-019`・`UC-020` の編集 | 呼ばれる側 |
| `ImportDocument` | `UC-010`・`UC-014`・`UC-018`・`UC-022` | 取り込みと合流を 1 つが持つ |
| `NotifyChangeWatchers` | `UC-012` の一部（監視） | 呼ばれる側 |
| `RedoEdit`・`UndoEdit` | 横断（`FR-031`） | ユースケースにしない操作（ANMS 第 2 章の決まり 9）。呼ばれる側のまま |
| `ValidateImportedDocument` | `UC-010`・`UC-014`・`UC-018` の一部 | 呼ばれる側 |
