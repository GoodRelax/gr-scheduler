# キャッシュの地図

**UID**: DOC-FIG-CACHES
**Version**: 0.1

> ⭐ 本書は手で書く原稿であり、図 F-046 だけを持つ。  
> キャッシュの方針は `05-07-design.md` の 表 T-071 が、キャッシュの全数と 1 つずつの鍵・作る時・捨てる時・持ち主は同書の 表 T-071a が、キャッシュではない物は同書の 表 T-071b が持つ。  
> 本書は表の行をコピーせず、行 ID で指す。

## 1. キャッシュの全体

**Type**: SECTION

図 F-046 は、表 T-071a のキャッシュを持ち主の層ごとに囲み、キャッシュが読むものを矢印で結ぶ。  
赤の箱はフレームをまたいで持つキャッシュ、青の箱は 1 回の計算の中だけで作って捨てるキャッシュ、灰の箱はキャッシュではない物（表 T-071b）である。  
箱の番号は 表 T-071a の行 ID である。

**図 F-046 — キャッシュの地図**

traces: NFR-002, NFR-003, NFR-014, NFR-016

```mermaid
flowchart LR
    classDef cache fill:#fde2e2,stroke:#c0392b,color:#000
    classDef once fill:#e2f0fd,stroke:#2471a3,color:#000
    classDef notcache fill:#eeeeee,stroke:#888888,color:#000
    IN[入力 表 T-078] --> RUN
    subgraph SHELL[SingleHtmlShell]
        RUN[UF-240 フレームを走らせる]
        DOC[NC-1 文書 現在値]:::notcache
        C2[CE-2 全体表示の位置<br>UF-161]:::cache
        C3[CE-3 選んだ深さと文書設定<br>UF-161]:::cache
        C4[CE-4 縦ズームの上限<br>UF-167]:::cache
        C1[CE-1 割り付けと形<br>UF-230]:::cache
        C6[CE-6 ズームの入口が端か<br>UF-240]:::cache
        C5[CE-5 下の絵の断片と錨<br>UF-206]:::cache
        C7[CE-7 当たり判定の索引<br>UF-234]:::cache
        C8[CE-8 親タスクの解き<br>UF-197]:::cache
        C9[CE-9・CE-10 表の表示の列と作ったタスク<br>UF-198]:::cache
    end
    subgraph SURF[画面に載せる側]
        C11[CE-11 下の絵の断片の要素<br>UF-49]:::cache
        C12[CE-12 UI パーツの記述の鍵<br>UF-71]:::cache
        C13[CE-13〜CE-16 ツリーの行と表のウィンドウ<br>UF-105・UF-182・UF-250]:::cache
    end
    subgraph ENT[1 回の計算の中]
        C17[CE-17 割り付けと形の暦の索引<br>UF-128・UF-5]:::once
        C18[CE-18 遅延診断の索引と覚え<br>UF-184・UF-201]:::once
        C19[CE-19 検索の道筋の索引<br>UF-178]:::once
    end
    DOC --> RUN
    RUN --> C2 & C3 & C4 & C8 & C9
    C2 & C3 --> C1
    C8 --> C1
    C1 --> C6 & C5 & C7
    C1 -. 作る間だけ .-> C17
    C5 --> C11
    RUN --> C12 & C13
    DOC -. 診断と検索の間だけ .-> C18 & C19
```
