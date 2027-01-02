# GRS JSON Version Converter

[日本語は下にあります](#grs-json-バージョンコンバーター)

Converts a GRS JSON file of GoodRelax Scheduler (GRS) into the format of a newer version.

A GRS opens only a GRS JSON file in a format that the GRS can read. The current GRS does not open a file saved by the alpha GRS, a file saved by the early beta GRS, a file saved by a beta GRS before GRS JSON 2.0.0 (a GRS JSON 1.x file), or a GRS JSON 2.0.0 file without `scheduleData.taskGroupTree` (a file saved before the release of GRS JSON 2.0.0): convert the file to GRS JSON 2.0.0 on the converter page first, and then open the converted file in the GRS.

The converter knows four versions. The converter reads all four and writes only GRS JSON 2.0.0.

| Version name (`--to`, file names) | Name on the page | Recognized by the top-level key |
|---|---|---|
| `alpha` | alpha | `schemaVersion` |
| `beta` | early beta | `schemaVersionUtc` |
| `1.0.0` | GRS JSON 1.x (the version in the file) | `grsJsonVersion` 1.x.x |
| `2.0.0` | GRS JSON 2.x | `grsJsonVersion` 2.x.x |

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
   node tools/grs-json-converter/grs-json-convert.mjs --to 2.0.0 --out converted old-files
   ```

   The command converts every `.json` in `old-files` to GRS JSON 2.0.0 and writes the converted files into `converted`. The command does not change the original files.

```
node tools/grs-json-converter/grs-json-convert.mjs [--to <version>] --out <folder> [--overwrite] <input>...
```

| Option | Meaning |
|---|---|
| `--to <version>` | The version to convert to: `2.0.0`. Without `--to`, the newest version. `--to alpha`, `--to beta` and `--to 1.0.0` are wrong usage (exit code 2), because the converter only reads alpha, early beta and GRS JSON 1.x files |
| `--out <folder>` | Where the converted files are written. Required; created if missing |
| `--overwrite` | Replace a converted file that already exists. Without it, such an input fails and the existing file is kept |
| `<input>...` | One or more files or folders. For a folder, the `.json` files directly in it (not in subfolders) |
| `--help` | Show the usage |

The command prints one line for each input, the conversion notes under each converted file, and a total:

```
converted old-files/plan.json -> converted/plan.2.0.0.json (2 notes)
    <a note, in English>
skipped   old-files/new.json: already 2.0.0
failed    old-files/other.json: <the reason>
1 converted, 1 skipped, 1 failed
```

| Exit code | Meaning |
|---|---|
| 0 | Every input was converted or was already at the target version |
| 1 | At least one input failed; the others were converted |
| 2 | The command was used wrongly; nothing was written |

## The converted file

- The name is the original name without the final `.json`, then `.` and the version name, then `.json`: `plan.json` becomes `plan.2.0.0.json`. If the original name already ends in a version name before `.json`, the new version name replaces the old version name: `plan.1.0.0.json` (a file that the earlier converter page wrote) becomes `plan.2.0.0.json`.
- Only conversion to GRS JSON 2.0.0 is offered. For a file that has `scheduleData.taskGroupTree` and is a GRS JSON 2.0.0 file or a newer minor or patch version of the same major (such as 2.1.0), the command reports `skipped` with the file's own `grsJsonVersion`. The last GRS before the release of GRS JSON 2.0.0 wrote 2.0.0 files without `scheduleData.taskGroupTree`: the converter page and the command convert such a file to GRS JSON 2.0.0. Earlier test builds of the GRS wrote 2.0.0 files with keys that GRS JSON 2.0.0 no longer has (such as `mspdiImportCount`): the converter keeps the keys that GRS JSON 2.0.0 no longer has, and the GRS does not open the converted file.
- The converter reports changes in English. For alpha, early beta and GRS JSON 1.x inputs, the converter reports dropped task calendar values and retired task notes. A null alpha task calendar produces no note.

## What is in this folder

| File | What it is |
|---|---|
| `spec/grs-json-converter-spec-ja.md` | The specification of the page and the command (Japanese) |
| `alpha-to-beta.mjs` | The conversion from alpha to early beta (step JCS-1) |
| `MAPPING.md` | The rules of the alpha-to-early-beta conversion, key by key |
| `early-beta-to-semver.mjs` | The conversion from early beta to GRS JSON 1.0.0 (step JCS-2): renames the top-level key `schemaVersionUtc` to `grsJsonVersion` and drops `buildVersionUtc` |
| `semver-1-to-2.mjs` | The conversion from GRS JSON 1.x to GRS JSON 2.0.0 (step JCS-3): writes the slopes of a task in elapsed minutes (`startSlopeElapsedMinutes`, `finishSlopeElapsedMinutes`) instead of calendar days, 1440 minutes for each day; gives the actual dates of a task the GRS JSON 2.0.0 names (`stop` becomes `actualStop`), and fills an Actual Start or Actual Stop that the task does not have but GRS JSON 2.0.0 needs, with a note; and tells in a note every % Complete that differs from the Actual to Planned Duration GRS shows |
| `relocate-settings-in-2.mjs` | The last step to GRS JSON 2.0.0 (step JCS-4): writes the nesting and the order of the task groups as `scheduleData.taskGroupTree`, writes the tasks in the order of the task tree, and moves `showMode` and `minHeightPx` to `documentSettings.taskGroupDisplaySettings` and `delayDiagnosisSettings` to `scheduleData`. The step refuses a file whose task groups form no tree |
| `grs-json-versions.json`, `grs-json-versions.mjs` | The known versions, how a file's version is recognized, and how the steps are chained |
| `grs-json-convert.mjs` | The batch command |
| `mspdi-read-omissions.mjs`, `mspdi-omissions.mjs` | Generated rules from `docs/spec/_source/mspdi-read-omissions.json` and the converter code that applies them |
| `tests/unit/grs-json-converter/mspdi-omissions.test.ts` | Converter regression cases included in `npm test` |
| `build_converter_page.py` | Writes the converter page (`docs/grs-json-converter/index.html`) and `grs-json-versions.json` |
| `converter-page-template.html` | The source of the converter page (layout, look and behaviour) |
| `differential/alpha-beta-differential.mts` | For maintainers: opens files with the alpha GRS code and the beta GRS code side by side and checks that every file the alpha GRS opens still opens in the beta GRS after conversion (needs a checkout of the alpha source; see the head of the file) |
| `REVIEW-1.md`, `REVIEW-2.md` | Reviews of the conversion: the findings and how each was fixed |

## Report a problem

Open an issue at <https://github.com/GoodRelax/gr-scheduler/issues>. Say which version the file was and what the page or the command printed. Do not attach a schedule file that holds private data.

---

# GRS JSON バージョンコンバーター

GoodRelax Scheduler（GRS）の GRS JSON のファイルを、新しいバージョンの形式に変換します。

GRS は、GRS が読める形式の GRS JSON のファイルだけを開きます。今の GRS は、α 版と先行 β 版の GRS が保存したファイルと、GRS JSON 2.0.0 より前の β 版の GRS が保存したファイル（GRS JSON 1.x）と、`scheduleData.taskGroupTree` の無い GRS JSON 2.0.0 のファイル（GRS JSON 2.0.0 を公開する前に保存したファイル）を開けません。変換ページで GRS JSON 2.0.0 に変換してから、変換したファイルを GRS で開いてください。

コンバーターは 4 つのバージョンを知っています。コンバーターは 4 つのバージョンのすべてを読み、GRS JSON 2.0.0 だけを書きます。

| バージョンの名（`--to`、ファイル名） | ページでの名 | 見分けるキー（一番上のキー） |
|---|---|---|
| `alpha` | α 版 | `schemaVersion` |
| `beta` | 先行 β 版 | `schemaVersionUtc` |
| `1.0.0` | GRS JSON 1.x（ファイルの中のバージョン） | `grsJsonVersion` 1.x.x |
| `2.0.0` | GRS JSON 2.x | `grsJsonVersion` 2.x.x |

変換のしかたは 2 つあります。どちらも同じ変換を使い、同じ結果になります。

| しかた | 向いている場面 |
|---|---|
| ブラウザーで [変換ページ](https://goodrelax.github.io/gr-scheduler/grs-json-converter/?lang=ja) を使う | ファイルを 1 つずつ変換する |
| PC でバッチのコマンド（Node.js）を動かす | たくさんのファイルをまとめて変換する |

## ブラウザーで変換する

1. ブラウザーで <https://goodrelax.github.io/gr-scheduler/grs-json-converter/?lang=ja> を開きます。
2. GRS JSON のファイルをページにドロップするか、**ファイルを選ぶ** で選びます。
3. ページがファイルのバージョンを出します。変換先のバージョンを選びます（最新のバージョンが選ばれています）。
4. **変換してダウンロード** を押すと、変換したファイルがダウンロードされます。

ファイルはサーバーにアップロードしません。変換はすべてブラウザーの中で行い、ページはどのサーバーにも何も送りません。ページを保存して PC から開いても使えます。

## PC でまとめて変換する

[Node.js](https://nodejs.org/) のバージョン 20 以上が要ります。ほかには何もインストールしません（`npm install` も git もネットワークも要りません）。

1. <https://github.com/GoodRelax/gr-scheduler> で **Code** → **Download ZIP** を押し、ZIP を展開します（`tools/grs-json-converter` のフォルダだけを写して使ってもかまいません）。
2. 展開したフォルダでターミナルを開き、次を実行します:

   ```
   node tools/grs-json-converter/grs-json-convert.mjs --to 2.0.0 --out converted old-files
   ```

   コマンドは、`old-files` の中のすべての `.json` を GRS JSON 2.0.0 に変換し、`converted` に書きます。コマンドは元のファイルを変えません。

オプション・画面に出る行・終了コードは、上の英語の節の表のとおりです（コマンドが出す文は英語だけです）。

| オプション | 意味 |
|---|---|
| `--to <バージョンの名>` | 変換先のバージョン（`2.0.0`）。省けば最新のバージョン。`--to alpha`・`--to beta`・`--to 1.0.0` は使い方の誤り（終了コード 2）。コンバーターは α 版・先行 β 版・GRS JSON 1.x のファイルを読むだけで、書かない |
| `--out <フォルダ>` | 変換したファイルを書くフォルダ。必ず要る。無ければ作る |
| `--overwrite` | 変換したファイルの名のファイルが既にあれば置き換える。無ければ、その入力は失敗にし、既にあるファイルは残す |
| `<入力>...` | 1 つ以上のファイルかフォルダ。フォルダなら直下の `.json`（下のフォルダには入らない） |
| `--help` | 使い方を出す |

| 終了コード | 意味 |
|---|---|
| 0 | どの入力も変換したか、既に変換先のバージョンだった |
| 1 | 失敗した入力が 1 つ以上あった（ほかの入力は変換した） |
| 2 | コマンドの使い方の誤り。何も書いていない |

## 変換したファイル

- 名は、元の名から末尾の `.json` を除き、`.` とバージョンの名と `.json` を付けたものです（`plan.json` → `plan.2.0.0.json`）。元の名が `.json` の前にバージョンの名を持つときは、新しいバージョンの名に置き換えます（前の変換ページが書いたファイル `plan.1.0.0.json` → `plan.2.0.0.json`）。
- 変換先は GRS JSON 2.0.0 だけです。`scheduleData.taskGroupTree` を持つファイルのうち、GRS JSON 2.0.0 のファイルと、メジャーが同じでより新しいバージョン（2.1.0 など）のファイルは変換が要りません。コマンドは、変換が要らないファイルを `skipped` とし、ファイルの `grsJsonVersion` を出します。GRS JSON 2.0.0 を公開する直前の GRS は、`scheduleData.taskGroupTree` の無い 2.0.0 のファイルを書きました。変換ページとコマンドは、`scheduleData.taskGroupTree` の無い 2.0.0 のファイルを GRS JSON 2.0.0 に変換します。さらに前の試しの GRS は、GRS JSON 2.0.0 に今は無いキー（`mspdiImportCount` など）を持つ 2.0.0 のファイルを書きました。コンバーターは、GRS JSON 2.0.0 に今は無いキーを残すので、GRS は変換したファイルを開けません。
- 意味を変えた値や、新しいバージョンに移せなかった値は、変換の注として英語で並べます。

## 不具合を知らせる

<https://github.com/GoodRelax/gr-scheduler/issues> に issue を立ててください。ファイルのバージョンと、ページやコマンドが出した文を書いてください。私的なデータを含むスケジュールのファイルは添えないでください。
