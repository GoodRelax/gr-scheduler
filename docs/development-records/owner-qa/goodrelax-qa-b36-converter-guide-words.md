🔄 *BGQA36*
# BGQA36 β 版が α 版の文書を断るときの案内文（変換のページへの案内）

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

🔄 *残 0（❓ で検索）。作成 2026-12-06（変換ツールのバグを全部直すスレッド、PR 41 の続き）。閉じた日: 2026-12-06（あなたは 2 問とも a と答えました）。当てたのは Designer の席（クラウドのスレッド「変換の案内文を直す」）。*

## 決まったこと

| 問 | 決まったこと | 裁定 |
|:---|:---|:---|
| 問 1. 画面の案内文（`RS-91` の次の一手） | 🔄 *a: 「{converterUrl} の変換のページで文書を変換してから、変換したファイルを開いてください」／"Convert the document on the converter page at {converterUrl}, then open the converted file."。1 行目は変えない* | 🔄 *BGQA36 問 1 a（`rulings.md` の番号は Integrator が付ける）* |
| 問 2. Agent API の `converterUrl` の説明 | 🔄 *a: 「α の文書を β の形に変換するページの URL（`formatTooOld` のとき）」。キーの名は変えない* | 🔄 *BGQA36 問 2 a（同上）* |

## ✅ 問 1. 画面の案内文（RS-91 の次の一手）

**場面**: β 版の GRS で α 版の文書を開こうとすると、GRS は開くのを断り、次の文を出します（表 T-233 の `RS-91`）。

| | 今の文 |
|:---|:---|
| 1 行目（何が起きたか） | この文書は古い形式（α 版）で書かれており、この版では開けません |
| 2 行目（次の一手、日本語） | 変換の HTML を {converterUrl} からダウンロードし、文書を変換してから開いてください |
| 2 行目（次の一手、英語） | Download the converter from {converterUrl}, convert the document, then open the converted file. |

`{converterUrl}` には `S-638` の URL `https://goodrelax.github.io/gr-scheduler/grs-json-converter/` が入ります。

**ずれ**: リンク先は、ブラウザでその場で変換する Web ページ（GRS JSON バージョンコンバーター）です。HTML をダウンロードする必要はありません。ところが 2 行目は「変換の HTML を…ダウンロードし」と言うので、読んだ人はダウンロードする物を探して迷います。英語の「Download the converter」も同じずれ方です。

1 行目は正しいので変えません。2 行目だけを問います。

| 選択肢 | 2 行目（日本語） | 2 行目（英語） | 何が変わるか |
|:---|:---|:---|:---|
| **a（推奨）** | **{converterUrl} の変換のページで文書を変換してから、変換したファイルを開いてください** | **Convert the document on the converter page at {converterUrl}, then open the converted file.** | **「ダウンロード」を消し、行き先が Web ページだと分かる。短い** |
| b | GRS JSON バージョンコンバーター（{converterUrl}）で文書を変換してから、変換したファイルを開いてください | Convert the document with the GRS JSON Version Converter ({converterUrl}), then open the converted file. | ページの正式な名で呼ぶ。長く、名を覚えていない人には硬い |
| c | 今のまま | 今のまま | ずれが残る |

推奨の理由: 案内を読んだ人がすることは「リンクを開いて変換する」だけです。a はその動きをそのまま書き、ページの名を覚えなくても読めます。「変換のページ」は README の日本語（「ブラウザで変換のページを使う」）と同じ言い方です。

回答:a

## ✅ 問 2. AI 向けの説明（Agent API の converterUrl）

**場面**: AI が Agent API で α 版の文書を開こうとして断られたとき、答えに `converterUrl` が付きます。その説明が「α の文書を β にする変換の HTML の所（`formatTooOld` のとき）」です（`docs/spec/_source/agent-api-members.json`）。キーの名 `converterUrl` は変えません。説明の文だけを問います。

| 選択肢 | 説明の文 | 何が変わるか |
|:---|:---|:---|
| **a（推奨）** | **α の文書を β の形に変換するページの URL（`formatTooOld` のとき）** | **問 1 と同じく、ダウンロードする物ではなくページだと分かる** |
| b | 今のまま | ずれが残る |

回答:a

## 直しの当て先（決まった後に当てる所）

数え方: `grep -c "変換の HTML" <file>`（2026-12-06、develop 2f77e9c5 + PR 41 の枝）。

| 何を | 原稿（ここを直す） | 原稿から作る物（生成器で作り直す） |
|:---|:---|:---|
| 問 1 の文 | `docs/spec/_source/display-words.json` の `RS-91` の `nextStep`（ja・en、1 か所） | `src/adapter/screen-renderer/display-words.json`（1 か所）。`dist/index.html`（1 か所）は Integrator が組み直す |
| 問 1 に合わせる仕様の文 | `docs/spec/_source/notice-reasons.json` の `RS-91` の `scene`（1 か所）、`docs/spec/spec-ch4-01.md` 512 行（1 か所） | `docs/spec/_assets/tbl-notice-reasons.md`（1 か所） |
| 問 2 の文 | `docs/spec/_source/agent-api-members.json` の `converterUrl` の `meaning`（1 か所） | `docs/spec/_assets/tbl-agent-api-members.md`（1 か所） |

仕様（`docs/spec`）に触れるので、Designer が仕様を先に直し、spec-graph-check を前後に走らせます。試験 `tests/fixtures/download-address.ts` は `{converterUrl}` の差し込み場所だけを見ていて、文は引いていません。

## 自由欄

回答:
