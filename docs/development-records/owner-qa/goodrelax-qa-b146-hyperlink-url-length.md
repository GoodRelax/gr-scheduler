BGQA146
# ハイパーリンク URL の上限を何字にするか（BGQA143 の問 3 への再提案）

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0 ✅

裁定の正本: `docs/development-records/rulings.md` の JDG-5051（2026-12-31、統合役が記録した）。

作成 2026-12-30（JST）。Designer のスレッド（CR-951）が、BGQA143 の問 3 の回答（「512文字は短すぎるな。…1024文字でどうか？ 意見くれたし。」）を受けて書きました。

## 結論を先に

- ★ 推奨は **2048 字** です。オーナーの案の 1024 字より大きくします。
- 理由: 日本語のフォルダ名は、URL の中で **1 字が 9 字** に延びます。1024 字だと、フォルダ名とファイル名の合計が日本語で約 100 字を超える URL が入りません。実際の SharePoint では、この長さはよくあります（下の例）。
- 上げるのは **ハイパーリンク URL だけ** です。ハイパーリンクのタイトル（画面に見せる名前）は、今の 512 字のままにします。

## 調べたこと（2026-12-30 に調べた）

| 何 | 上限 | 出どころ |
|:---|:---|:---|
| SharePoint・OneDrive のファイルの場所（フォルダ名とファイル名の合計） | 400 字（日本語のままの字で数える） | Microsoft サポート「Restrictions and limitations in OneDrive and SharePoint」 https://support.microsoft.com/en-gb/office/restrictions-and-limitations-in-onedrive-and-sharepoint-64883a5d-228e-48f5-b3d2-eb39e07630fa |
| MS Project のハイパーリンク URL（MSPDI の `HyperlinkAddress`） | 512 字 | Microsoft Learn「HyperlinkAddress Element」（Project 2007 の資料。今は更新されていない） https://learn.microsoft.com/en-us/previous-versions/office/developer/office-2007/bb968561(v=office.12) |
| Excel のセルのハイパーリンク（［リンクの挿入］の画面） | 約 2083 字 | 公式の資料は見つからない。LibreOffice の不具合票で、Excel が 2084 字目から警告を出すと測った記録がある https://www.libreoffice.org/bugzilla/show_bug.cgi?id=150229 |
| Excel の HYPERLINK 関数 | 255 字 | 公式の資料は見つからない。Microsoft のコミュニティの回答 https://techcommunity.microsoft.com/discussions/excelgeneral/how-can-i-overcome-the-hyperlink-functions-255-character-limit/1305251/replies/4511013 |
| Access のハイパーリンクの列 | 2048 字 | Microsoft サポート「Create or delete a Hyperlink field」 https://support.microsoft.com/en-us/access/create-or-delete-a-hyperlink-field |
| Word・PowerPoint のハイパーリンク | **分からない**（公式の数は見つからない。Word は［リンクの挿入］の画面で 255 字前後で切れるという利用者の報告がある） | https://learn.microsoft.com/en-us/answers/questions/4890352/adding-a-hyperlink-cuts-off-the-link |
| Edge（旧 Internet Explorer の流れ）・Windows の古い仕組み | 2083 字 | Microsoft の IE チームのブログ「URL Length Limits」 https://learn.microsoft.com/en-us/archive/blogs/ieinternals/url-length-limits |
| Chrome・Firefox・Safari | 数万字以上で、GRS の上限には効かない | 公式の数は見つからない。まとめの記事 https://www.baeldung.com/cs/max-url-length |

- この席の環境は Microsoft のサイトを直接開けないので、上の Microsoft の行は検索で出た公式ページの要約で確かめました。Word・PowerPoint の数は分かりません。

## 実際の長い日本語のフォルダの例で数えた

| 例 | 日本語のままの字数 | URL の字数（日本語が %XX の形に延びた後） | 512 字 | 1024 字 | 2048 字 |
|:---|---:|---:|:---:|:---:|:---:|
| 浅いフォルダ: `…/2026年度_基幹システム刷新/03_設計/詳細設計書/受注処理_v1.3.xlsx` | 102 | 272 | 入る | 入る | 入る |
| 深いフォルダ: `…/営業本部_第二営業部/Shared Documents/2026年度_基幹システム刷新プロジェクト/03_設計フェーズ/03-02_詳細設計書_販売管理サブシステム/レビュー記録_第3回_2026年11月/詳細設計書_販売管理_受注処理_v1.3_レビュー指摘反映版.xlsx` | 175 | 801 | 入らない | 入る（残り 223 字） | 入る |
| 上の深いフォルダを、ブラウザーのアドレス欄から写したリンク（`:x:` を挟む共有リンクの形） | — | 864 | 入らない | 入る（残り 160 字） | 入る |
| SharePoint が許す一番長い場所（日本語 400 字） | 400 | 約 3,700 | 入らない | 入らない | 入らない |

- 各上限に入る日本語のフォルダ名とファイル名の合計の字数（URL の頭の約 110 字を除く）: 512 字は約 44 字、**1024 字は約 100 字**、**2048 字は約 215 字** です。
- SharePoint の［リンクのコピー］で作る共有リンクは、フォルダ名を含まない短い形（100 字前後）なので、どの上限でも入ります。長くなるのは、アドレス欄から写した URL と、フォルダの場所を含む形のリンクです。

## ✅ 問 1. ハイパーリンク URL の上限を何字にするか

### 選択肢

| 選択肢 | 内容 | 変わること |
|:---|:---|:---|
| **a（推奨）** | **2048 字にする** | 日本語のフォルダ名とファイル名が合わせて約 215 字までの URL が入ります。Access（2048 字）や Excel のセル（約 2083 字）とほぼ同じ長さです。MS Project へ書き出すときは、MS Project が 512 字までしか持てないので、512 字を超える URL を書かずに外し、外したことを告げます（下の「上げたときに変わる所」） |
| b | 1024 字にする（オーナーの案） | 日本語で約 100 字までの URL が入ります。上の深いフォルダの例は入りますが、残りは 160〜223 字しかなく、フォルダが 1〜2 段深いだけで入りません。MS Project への書き出しは a と同じに扱います |
| c | 512 字のままにする | 日本語で約 44 字までしか入りません。上の深いフォルダの例が入りません。MS Project と同じ長さなので、書き出しで外す URL はありません |

推奨の理由: 1024 字は 512 字の 2 倍ですが、日本語のフォルダ名では約 100 字分にしかならず、ふだんの SharePoint の深いフォルダで足りなくなります。2048 字なら約 215 字分になり、Office のほかの製品が持てる長さともそろいます。SharePoint が許す一番長い場所（約 3,700 字）までは、Excel も Edge も開けないので、GRS がそこまで持つ意味は薄いと考えます。上限は欄ごとの数を 1 つ変えるだけなので、a と b で作る量は同じです。

### 上げたときに変わる所（a と b で同じ）

- 文書の形の決まり（GRS JSON のスキーマ）で、タスク・タスクグループ・コメントボックスのハイパーリンク URL の上限の数を変えます。2.0.0 はまだ公開していないので、2.0.0 の中で変えられます（版の番号の扱いは統合役が確かめます）。
- 画面の欄の守り、AI の命令を断る文、開くときの問い、変換のページが外す URL は、どれも上限の表を読むので、表を作り直せば新しい数に合います。
- MS Project への書き出し（MSPDI）: MS Project は 512 字までしか持てません。GRS は、512 字を超える URL を切らずに書き出しから外し、外したことを書き出しの知らせで告げます。切った URL は別のページを指すので切りません（CR-951 と同じ考え）。GRS の文書の中の URL は、そのまま残ります。この扱いを仕様に 1 行足し、コードを少し足します。
- ファイルの大きさ: URL 1 つにつき最大で数 KB 増えるだけで、ふつうは変わりません。
- β に間に合うか: 仕様は 1 日で書けます。コードは、上限の表を作り直すことと、MSPDI の書き出しで外す所を足すことです。CR-951 のコード（PR 318）と一緒に入れれば、β に間に合うと見ます。

回答:a

## 自由欄

回答:
