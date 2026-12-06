# GRS JSON Version Converter

[日本語は下にあります](#grs-json-バージョンコンバーター)

Converts a GRS JSON file of GoodRelax Scheduler (GRS) into the format of a newer version.

A GRS opens only the GRS JSON version it was made for. The beta GRS does not open a file saved by the alpha GRS: convert the file to the beta version first, then open it in the beta GRS.

There are two ways to convert. Both use the same conversion and give the same result.

| Way | For |
|---|---|
| [The converter page](https://goodrelax.github.io/gr-scheduler/grs-json-converter/) in your browser | One file at a time |
| The batch command on your PC (Node.js) | Many files at once |

## Convert in the browser

1. Open <https://goodrelax.github.io/gr-scheduler/grs-json-converter/> in your browser.
2. Drop your GRS JSON file on the page, or pick it with **Pick a file**.
3. The page shows the version of the file. Choose the version to convert to (the newest one is chosen for you).
4. Press **Convert and download**. The converted file is downloaded.

Your file is not uploaded. The conversion runs only inside your browser; the page sends nothing to any server. You can also save the page and open it from your PC: it works offline.

## Convert many files on your PC

You need [Node.js](https://nodejs.org/) version 20 or later. Nothing else is installed: no `npm install`, no git, no network.

1. On <https://github.com/GoodRelax/gr-scheduler>, press **Code** and then **Download ZIP**, and unpack the ZIP. (The folder `tools/grs-json-converter` alone is enough; you may copy only that folder.)
2. Open a terminal in the unpacked folder and run:

   ```
   node tools/grs-json-converter/grs-json-convert.mjs --to beta --out converted old-files
   ```

   Every `.json` file directly in `old-files` is converted to the beta version and written into `converted`. The original files are never changed.

```
node tools/grs-json-converter/grs-json-convert.mjs [--to <version>] --out <folder> [--overwrite] <input>...
```

| Option | Meaning |
|---|---|
| `--to <version>` | The version to convert to: `beta`. Without it, the newest version |
| `--out <folder>` | Where the converted files are written. Required; created if missing |
| `--overwrite` | Replace a converted file that already exists. Without it, such an input fails and the existing file is kept |
| `<input>...` | One or more files or folders. For a folder, the `.json` files directly in it (not in subfolders) |
| `--help` | Show the usage |

The command prints one line for each input, the conversion notes under each converted file, and a total:

```
converted old-files/plan.json -> converted/plan.beta.json (2 notes)
    <a note, in English>
skipped   old-files/new.json: already beta
failed    old-files/other.json: <the reason>
1 converted, 1 skipped, 1 failed
```

| Exit code | Meaning |
|---|---|
| 0 | Every input was converted or was already at the target version |
| 1 | At least one input failed; the others were converted |
| 2 | The command was used wrongly; nothing was written |

## The converted file

- The name is the original name without its `.json`, then `.` and the version name, then `.json`: `plan.json` becomes `plan.beta.json`.
- Only conversion to a newer version is offered. A file that is already the newest version needs no conversion.
- The conversion lists what it changed in meaning, or could not carry over, as notes in English.

## What is in this folder

| File | What it is |
|---|---|
| `spec/grs-json-converter-spec-ja.md` | The specification of the page and the command (Japanese) |
| `alpha-to-beta.mjs` | The conversion from alpha to beta |
| `MAPPING.md` | The rules of the alpha-to-beta conversion, key by key |
| `grs-json-versions.json`, `grs-json-versions.mjs` | The known versions, how a file's version is recognized, and how the steps are chained |
| `grs-json-convert.mjs` | The batch command |
| `build_converter_page.py` | Writes the converter page (`docs/grs-json-converter/index.html`) and `grs-json-versions.json` |
| `converter-page-template.html` | The source of the converter page (layout, look and behaviour) |
| `differential/alpha-beta-differential.mts` | For maintainers: opens files with the alpha GRS code and the beta GRS code side by side and checks that every file the alpha GRS opens still opens in the beta GRS after conversion (needs a checkout of the alpha source; see the head of the file) |
| `REVIEW-1.md`, `REVIEW-2.md` | Reviews of the conversion: the findings and how each was fixed |

## Report a problem

Open an issue at <https://github.com/GoodRelax/gr-scheduler/issues>. Say which version the file was and what the page or the command printed. Do not attach a schedule file that holds private data.

---

# GRS JSON バージョンコンバーター

GoodRelax Scheduler（GRS）の GRS JSON のファイルを、新しい版の形式に変換します。

GRS は、自分の版の GRS JSON だけを開きます。β 版の GRS は、α 版の GRS が保存したファイルを開けません。先に β 版に変換してから、β 版の GRS で開いてください。

変換のしかたは 2 つあります。どちらも同じ変換を使い、同じ結果になります。

| しかた | 向いている場面 |
|---|---|
| ブラウザで [変換のページ](https://goodrelax.github.io/gr-scheduler/grs-json-converter/?lang=ja) を使う | ファイルを 1 つずつ変換する |
| PC でバッチのコマンド（Node.js）を動かす | たくさんのファイルをまとめて変換する |

## ブラウザで変換する

1. ブラウザで <https://goodrelax.github.io/gr-scheduler/grs-json-converter/?lang=ja> を開きます。
2. GRS JSON のファイルをページにドロップするか、**ファイルを選ぶ** で選びます。
3. ページがファイルの版を出します。変換先の版を選びます（最新の版が選ばれています）。
4. **変換してダウンロード** を押すと、変換したファイルがダウンロードされます。

ファイルはサーバーにアップロードしません。変換はすべてブラウザの中で行い、ページはどのサーバーにも何も送りません。ページを保存して PC から開いても使えます。

## PC でまとめて変換する

[Node.js](https://nodejs.org/) の版 20 以上が要ります。ほかには何もインストールしません（`npm install` も git もネットワークも要りません）。

1. <https://github.com/GoodRelax/gr-scheduler> で **Code** → **Download ZIP** を押し、ZIP を展開します（`tools/grs-json-converter` のフォルダだけを写して使ってもかまいません）。
2. 展開したフォルダでターミナルを開き、次を実行します:

   ```
   node tools/grs-json-converter/grs-json-convert.mjs --to beta --out converted old-files
   ```

   `old-files` の直下のすべての `.json` を β 版に変換し、`converted` に書きます。元のファイルは変えません。

オプション・画面に出る行・終了コードは、上の英語の節の表のとおりです（コマンドが出す文は英語だけです）。

| オプション | 意味 |
|---|---|
| `--to <版の名>` | 変換先の版（`beta`）。省けば最新の版 |
| `--out <フォルダ>` | 変換したファイルを書くフォルダ。必ず要る。無ければ作る |
| `--overwrite` | 変換したファイルの名のファイルが既にあれば置き換える。無ければ、その入力は失敗にし、既にあるファイルは残す |
| `<入力>...` | 1 つ以上のファイルかフォルダ。フォルダなら直下の `.json`（下のフォルダには入らない） |
| `--help` | 使い方を出す |

| 終了コード | 意味 |
|---|---|
| 0 | どの入力も変換したか、既に変換先の版だった |
| 1 | 失敗した入力が 1 つ以上あった（ほかの入力は変換した） |
| 2 | コマンドの使い方の誤り。何も書いていない |

## 変換したファイル

- 名は、元の名から `.json` を除き、`.` と版の名と `.json` を付けたものです（`plan.json` → `plan.beta.json`）。
- 新しい版への変換だけを持ちます。もう最新の版のファイルは変換が要りません。
- 意味を変えた値や、新しい版に移せなかった値は、変換の注として英語で並べます。

## 不具合を知らせる

<https://github.com/GoodRelax/gr-scheduler/issues> に issue を立ててください。ファイルの版と、ページやコマンドが出した文を書いてください。私的なデータを含むスケジュールのファイルは添えないでください。
