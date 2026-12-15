# 詞庫資料來源與授權

本專案會把「原始詞彙資料」、「人工整理的繁體中文內容」及「例句」分開記錄。不同資料集的授權不可互相套用。

## JMdict / EDRDG

- 用途：日文詞頭、讀音、詞性及英文原始釋義。
- 來源：https://www.edrdg.org/jmdict/j_jmdict.html
- 下載：https://www.edrdg.org/pub/Nihongo/JMdict_e.gz
- 授權：CC BY-SA 4.0，依 EDRDG 授權頁及資料集要求標示來源並遵守相同方式分享。
- 授權說明：https://www.edrdg.org/edrdg/licence.html
- 注意：JMdict 英文 gloss 不會自動視為繁體中文翻譯；JLPT 等級也不由 JMdict 提供。

## Kotoba Battle 人工整理內容

`data/editorial-overrides.json` 存放本專案整理的繁體中文釋義、詞性及原創例句。每筆例句標示「Kotoba Battle 原創例句」。人工內容應持續校對，不應把未檢查的機器翻譯標成已人工審核。

## Tatoeba 例句語料（尚未匯入）

- 官方下載頁：https://tatoeba.org/en/downloads
- 一般句子資料依官方頁面以 CC BY 2.0 FR 發布；部分句子另有 CC0 1.0 子集，兩者必須分開處理。
- 官方說明：日文與英文句子中有一部分源自 Tanaka Corpus，該部分屬公有領域；不可因此推論整份 Tatoeba 都是公有領域。
- 若日後匯入，必須確認每筆句子的作者及授權／歸屬資訊，保留日文原句與翻譯句的連結；不可把不同授權的句子統一標成 CC0。
- 參考：https://tatoeba.org/en/downloads 及 https://en.wiki.tatoeba.org/articles/show/using-the-tatoeba-corpus

## JLPT 分級

JLPT 並未提供可直接作為完整官方詞表使用的公開清單。本專案的 N5～N1 分類如未有可靠依據，應標示為「暫定學習分類」；無法確認的詞條維持「未分級」。
