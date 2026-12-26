BGQA105

# GRS Relay が上書き保存に失敗したとき、断りの文にバックアップの場所を書くか

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0（❓ で検索）

> 記録用の版: 例の保存先の道（架空）を、commit する版だけ `<保存先フォルダ>\` に書き換えた（9 か所）。道のほかは、問いとオーナーの答えの文を変えていない。

作成 2026-12-26（JST）。CR-922（故障で操作を終えられなくても文書を失わない、PR 207）の残りの問いです。答えは、上書き保存を直す波（W1）に入れます。

## 決まったこと

まだありません。

## ✅ 問 1. 元の名へ戻すことにも失敗したとき、断りの文にバックアップの場所を書き足すか

### 場面

AI が GRS Relay に、GRS の文書を `plan.json` という名で保存するよう依頼します。GRS Relay の保存先のフォルダ（例 `<保存先フォルダ>\`）には、前に保存した `plan.json` が既にあります。AI は上書きを許しています。

GRS Relay は次の 3 つの手順で上書きします。

| 手順 | GRS Relay がすること | 手順の後に残るファイル |
|:---|:---|:---|
| 1 | 新しい中身を一時ファイル `.plan.json.<乱数>.tmp` に書く | `plan.json`（前の中身）と一時ファイル（新しい中身） |
| 2 | 前の `plan.json` の名を `plan.json.bak` に替える（前のバックアップは置き換わる） | `plan.json.bak`（前の中身）と一時ファイル |
| 3 | 一時ファイルの名を `plan.json` に替える | `plan.json`（新しい中身）と `plan.json.bak`（前の中身） |

手順 3 は、Windows のウイルス対策ソフトや同期のソフトが書いたばかりの一時ファイルを開いていると、まれに失敗します。

- **今のコード**: 手順 3 で失敗すると、GRS Relay は一時ファイルを消して断ります。`plan.json` という名のファイルは無くなり、前の中身は `plan.json.bak` にだけ残ります。断りの文は `plan.json.bak` のことを言いません。
- **CR-922 で決めた直し（W1）**: 手順 3 で失敗すると、GRS Relay は `plan.json.bak` の名を `plan.json` に戻してから一時ファイルを消して断ります。`plan.json` は前の中身のまま残るので、今の断りの文のままで正しく伝わります。
- **問 1 の場面**: 手順 3 に加えて、`plan.json.bak` を `plan.json` に戻す手順も OS に断られたときです。W1 の後も、`plan.json` という名のファイルは無く、前の中身は `plan.json.bak` にだけ残ります。新しい中身は保存されていません。めったに起きませんが、起きると、人は前に保存したファイルが消えたと思います。

### 今の断りの文

GRS Relay の断りの文は英語だけで、AI が読みます。日本語は、オーナーが読むための訳です。AI が人に伝えるときの言葉は、AI のアプリが選びます。

| | 文 |
|:---|:---|
| 英語（今の実物） | `<保存先フォルダ>\plan.json could not be written: Error: EPERM: operation not permitted, rename '<保存先フォルダ>\.plan.json.3f9a1c.tmp' -> '<保存先フォルダ>\plan.json'` |
| 日本語（訳） | <保存先フォルダ>\plan.json を書けませんでした: Error: EPERM: operation not permitted, rename …（OS が返した誤りの文） |

断りの理由の区分は `saveFolderUnavailable`（保存先のフォルダを作れない・書けない）で、今と変わりません。

### 選択肢

| 選択肢 | 中身 | 変わること |
|:---|:---|:---|
| **a（推奨）** | 元の名へ戻すことにも失敗したときだけ、断りの文の後ろに 3 文を足す。足す文は下の表の「a の文」 | AI が人に「前の中身は plan.json.bak にあり、名を plan.json に戻せば元に戻る」と伝えられる。断りの値の形は変わらない。足す文は GRS Relay の文の原稿（`agent-api-members.json` の `relayRefusalTexts`）に置き、生成器が GRS Relay へ刷る |
| b | a に加えて、断りの値に欄 `backupFilePath`（バックアップの場所）を足す。欄の名は、保存できたときの答えが既に使う名と同じにする | AI が文を読まずに場所を機械で取れる。断りの値の形が 1 つ増える（足すだけなので、今の AI のアプリは壊れない） |
| c | 足さない（今の文のまま） | 文も値も変わらない。人は `plan.json.bak` を自分で探すまで、前の中身が残っていることを知らない |

a の文（GRS Relay が断りの文の後ろに足す 3 文。`{…}` には実際の場所と名が入る）:

| | 文 |
|:---|:---|
| 英語（足す実物） | `GRS Relay could not put the earlier content back under the name {fileName}.` `The earlier content is in {backupFilePath}.` `Tell the person to rename {backupFilePath} to {fileName} to get the earlier file back.` |
| 英語（例） | GRS Relay could not put the earlier content back under the name plan.json. The earlier content is in <保存先フォルダ>\plan.json.bak. Tell the person to rename <保存先フォルダ>\plan.json.bak to plan.json to get the earlier file back. |
| 日本語（訳） | GRS Relay は、前の中身を plan.json という名に戻せませんでした。前の中身は <保存先フォルダ>\plan.json.bak にあります。<保存先フォルダ>\plan.json.bak の名を plan.json に替えれば前のファイルに戻ることを、人に伝えてください。 |

### 推奨の理由

- 前に保存した中身は消えていません。人が置き場を知れば、名を替えるだけで取り戻せます。置き場を伝える文が無いと、人は保存した版を失ったと思い、作り直します。
- 足す文は、めったに起きない場面でだけ出ます。ふだんの断りの文は変わりません。
- a は文だけを足すので、AI に見える値の形は変わりません。b の欄は、AI がバックアップの場所を機械で使う場面が見当たらないので、今は足さなくてよいと考えます。
- 文の書き方は、GRS Relay のほかの断りの文（例 `GRS Relay could not open {pageUrl} in the default browser of the person's computer.`、`Ask the person …`）にそろえました。代名詞を使わず、指すファイルの名と場所を毎回書いています。

回答:a

## 自由欄

回答:
