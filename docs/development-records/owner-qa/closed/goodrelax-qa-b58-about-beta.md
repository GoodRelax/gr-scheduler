BGQA58
# 紹介の頁（about）を β 版に合わせる（閉じた）

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 5（❓ で検索。問 4 つと自由欄）

作成 2026-12-13（JST）。材料は develop の `fbfc46c4`、紹介の頁 `docs/about/index.html`、ER 図の原稿 `docs/spec/_source/erd.json`、用語集 `docs/spec/_source/glossary.json`、α 版のコミット `34d6ee84`。

## 決まったこと

| 問 | 決まったこと | 裁定 |
|:---|:---|:---|
| （問わずに直した）デモの見本 | サーバー連携デモの見本 3 本のうち 2 本（`sample-medium-sfa-webapp.ja.json`・`sample-small-website-renewal.ja.json`）が α の形のままだった。β の GRS は α の形を断る（RS-91）ので、β のデモでは 2 本が開けない。変換ツールで β の形へ直した。名前は変えない | PR #83（develop 行き、draft） |
| （問わずに直す）データモデルの図の名前 | 図の名前を β の ER 図に合わせる。`schedule` → `scheduleData`、`Dependency` → `PredecessorLink`、`TaskOrigin` → `ImportOrigin`。β に無い `TaskGroupMember`・`TaskVisual`・`CarryElement` を消す | 事実の直し。問 1 の答えと一緒に当てる |
| （問わずに直す）数の測り直し | 頁の数（ユースケース・機能要求・非機能要求・CR・コミット・ソース・試験）と「本内容は…に基づく」の版を、β 版のコミットで測り直す。測るのは統合役 | 事実の直し。JDG-2960 と同じ数え方 |

## ✅ 問 1. データモデルの図に何を載せ、箱を何と呼ぶか

場面: 頁の「03 データモデル」の図。今の図は α 版（`34d6ee84`）の ER 図に合っていて、β の ER 図とは 3 つの名前と 3 つの箱がずれている（上の「決まったこと」で直す）。そのうえで、β にあって図に無いものが 2 種ある。

- 箱が無い: 文書の根の `changeLogEntries`（変更履歴）。
- 名前が無い: `WorkingTime`（稼働の時間帯）・`LeaderTarget`（コメントボックスの線先）。どちらも親の下に入れ子で持つ小さなエンティティ。

箱の見出しの今の言葉と、用語集（glossary.json）の言葉:

| 鍵 | 頁の今の言葉（ja / en） | 用語集の言葉（ja / en） |
|:---|:---|:---|
| `scheduleData` | 日程データ / Schedule data | スケジュールデータ / Schedule Data |
| `documentSettings` | 見せ方 / Presentation | 文書設定 / Document settings |
| `documentStamp` | 刻印 / Stamp | 文書刻印 / Document Stamp |
| `changeLogEntries` | （無い） | 変更履歴 / Change Log |

β の図の案（選択肢 a）:

```text
文書（GRS JSON の 1 ファイル）
+- スケジュールデータ scheduleData
|   +- MSPDI と往復する: Project・Task・PredecessorLink・Calendar・WeekDay・Exception・WorkingTime・Resource・Assignment
|   +- GRS だけが持つ: TaskGroup・BaselineTask・HighlightBox・CommentBox・LeaderTarget・ImportOrigin
+- 文書設定 documentSettings   例: 表示位置、ピン止め
+- 文書刻印 documentStamp      更新と保存の時刻、最後に書いた者
+- 変更履歴 changeLogEntries   人や AI が書いた変更の記録
```

| 選択肢 | 中身 |
|:---|:---|
| **a（推奨）** | 上の案のとおり。β のエンティティを全部載せ、変更履歴の箱を足し、箱の見出しを用語集の言葉にそろえる。en は Schedule Data / Document settings / Document Stamp / Change Log / "Notes on changes, written by people or AI" |
| b | エンティティは a と同じ。箱の見出しは今の言葉（日程データ・見せ方・刻印）のまま。変更履歴の箱は「変更履歴」で足す |
| c | 名前の直しだけをする。`WorkingTime`・`LeaderTarget`・変更履歴の箱は足さない（図は小さいまま。全部は ER 図へのリンクで見る） |

回答:a

## ✅ 問 2. 「規模と経過」の開発期間を α と β にどう分けるか

場面: 頁の「04 アーキ・保守・拡張性」の右下の表。今は「開発期間 2026-07-19 〜 10-19（3 か月）」の 1 行で、ほかの数も α 版（`34d6ee84`）で数えている。

日付の根拠: 最初のコミット 2026-07-19（`411685d2`）、α 版 2026-10-19（タグ `Alpha-20261019T022508Z`）、β 版は未リリース（計画の 234「β版リリース」）。β の終わりの日は、β 版のコミットの日を統合役が入れる。

参考に develop（`fbfc46c4`）で数えた値（α の数を同じ数え方で再現できることを確かめた）:

| 項目 | α 版（頁の今の値） | develop の今（β の目安） |
|:---|:---|:---|
| CR | 605 件 | 659 件 |
| ソース | 185 ファイル・59,605 LoC | 224 ファイル・65,960 LoC |
| 試験 | 746 ファイル | 1,055 ファイル |
| ユースケース・機能要求・非機能要求 | 15・123・13 | 24・158・13 |
| コミット | 3,496 | 統合役が手元の全履歴で測る（GitHub の develop は 1,620 で、履歴の長さが手元と違う） |

| 選択肢 | 中身 |
|:---|:---|
| **a（推奨）** | 開発期間を 2 行にする。「α 版 2026-07-19 〜 10-19（3 か月）」「β 版 2026-10-19 〜 12-xx（約 2 か月）」。ほかの数は β 版で測った値の 1 列にする |
| b | 表を 2 列（α 版・β 版）にし、期間と全部の数を並べる。α から β での伸びが見える。表が横に広くなる |
| c | 開発期間だけを 2 行にし、ほかの数は α 版のまま残す |

回答:a

## ✅ 問 3. サーバー連携デモの README に、α のファイルの断りを書くか

場面: デモの README（`demo/server-sync/README-ja.md` と `README.md`）の「2. 自分のデータ」。β のデモは α の形の GRS JSON を開かない（RS-91）。α 版で作ったファイルを `schedule-data` に置いた人は、開けない理由を README で知る手立てが無い。デモの見本は PR #83 で β の形に直した。頁の 05 のデモの札の文（3 つのステップ、API は 4 つ）は β でも合っている。

| 選択肢 | 中身 |
|:---|:---|
| **a（推奨）** | 「2. 自分のデータ」の 3 の後に 1 行足す。ja「α 版で作った GRS JSON は、変換ページで β の形にしてから `schedule-data` に置きます。」en "Convert a GRS JSON file made with the alpha on the converter page before you put the file in `schedule-data`." 変換ページへのリンクを付ける |
| b | README を変えない。GRS が断るときに変換ページを案内する（S-638）ので、それで足りるとする |

回答:a

## ✅ 問 4. 機能一覧に β の新しい機能を足すか

場面: 頁の「02 機能一覧」。β で入ったハイパーリンクと α のファイルの変換が、一覧に無い（β のリリースノートの下書きは、どちらも β の目玉に挙げている）。

| 選択肢 | 中身 |
|:---|:---|
| **a（推奨）** | 2 行足す。「つなぐ・追う」に ja「タスク・コメントボックス・タスクグループにリンクを付ける」en "Add links to tasks, comment boxes and task groups"。「やりとりする」に ja「α 版の GRS JSON を β の形に変換する」en "Convert alpha GRS JSON files to the beta format" |
| b | 足さない。機能一覧は今のまま |
| c | 言葉を持ち主が書く（下の回答の欄に） |

回答:a

## ❓ 自由欄

回答:
